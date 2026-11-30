package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/cofoundr/backend/internal/auth"
	"github.com/cofoundr/backend/internal/models"
	"github.com/cofoundr/backend/internal/ws"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// MatchHandler handles listing matches and reading/sending chat messages.
type MatchHandler struct {
	pool          *pgxpool.Pool
	hub           *ws.Hub
	autoDemoReply bool
}

// NewMatchHandler creates a new MatchHandler.
func NewMatchHandler(pool *pgxpool.Pool, hub *ws.Hub, autoDemoReply bool) *MatchHandler {
	return &MatchHandler{pool: pool, hub: hub, autoDemoReply: autoDemoReply}
}

// ListMatches returns all mutual matches for the authenticated user.
func (h *MatchHandler) ListMatches(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT
			m.id,
			m.created_at,
			u.id,
			u.name,
			u.role,
			u.project_title,
			u.project_description,
			u.interests,
			u.avatar_url,
			u.city,
			lm.id,
			lm.sender_id,
			lm.content,
			lm.created_at
		FROM matches m
		JOIN users u ON u.id = CASE
			WHEN m.user1_id = $1 THEN m.user2_id
			ELSE m.user1_id
		END
		LEFT JOIN LATERAL (
			SELECT id, sender_id, content, created_at
			FROM messages
			WHERE match_id = m.id
			ORDER BY created_at DESC
			LIMIT 1
		) lm ON TRUE
		WHERE m.user1_id = $1 OR m.user2_id = $1
		ORDER BY COALESCE(lm.created_at, m.created_at) DESC
	`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load matches")
		return
	}
	defer rows.Close()

	matches := make([]models.Match, 0)
	for rows.Next() {
		var m models.Match
		var msgID, msgSenderID *uuid.UUID
		var msgContent *string
		var msgCreatedAt *time.Time

		if err := rows.Scan(
			&m.ID,
			&m.CreatedAt,
			&m.User.ID,
			&m.User.Name,
			&m.User.Role,
			&m.User.ProjectTitle,
			&m.User.ProjectDescription,
			&m.User.Interests,
			&m.User.AvatarURL,
			&m.User.City,
			&msgID,
			&msgSenderID,
			&msgContent,
			&msgCreatedAt,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to parse matches")
			return
		}

		if m.User.Interests == nil {
			m.User.Interests = []string{}
		}
		if msgID != nil && msgSenderID != nil && msgContent != nil && msgCreatedAt != nil {
			m.LastMessage = &models.Message{
				ID:        *msgID,
				MatchID:   m.ID,
				SenderID:  *msgSenderID,
				Content:   *msgContent,
				CreatedAt: *msgCreatedAt,
			}
		}

		matches = append(matches, m)
	}

	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to iterate matches")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"matches": matches})
}

// GetMessages returns chat history for a match after verifying user membership.
func (h *MatchHandler) GetMessages(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	matchID, err := uuid.Parse(chi.URLParam(r, "matchId"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid matchId")
		return
	}

	if _, _, allowed, err := h.verifyMatchAccess(r, matchID, userID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "match not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to verify match access")
		return
	} else if !allowed {
		writeError(w, http.StatusForbidden, "access denied to this match")
		return
	}

	limit := 100
	if rawLimit := r.URL.Query().Get("limit"); rawLimit != "" {
		if parsed, err := strconv.Atoi(rawLimit); err == nil && parsed > 0 && parsed <= 200 {
			limit = parsed
		}
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT id, match_id, sender_id, content, created_at
		FROM messages
		WHERE match_id = $1
		ORDER BY created_at ASC
		LIMIT $2
	`, matchID, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load messages")
		return
	}
	defer rows.Close()

	messages := make([]models.Message, 0)
	for rows.Next() {
		var msg models.Message
		if err := rows.Scan(&msg.ID, &msg.MatchID, &msg.SenderID, &msg.Content, &msg.CreatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to parse messages")
			return
		}
		messages = append(messages, msg)
	}

	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to iterate messages")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"messages": messages})
}

type sendMessageRequest struct {
	Content string `json:"content"`
}

// SendMessage persists a new chat message over HTTP and broadcasts it via WebSocket.
func (h *MatchHandler) SendMessage(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	matchID, err := uuid.Parse(chi.URLParam(r, "matchId"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid matchId")
		return
	}

	var req sendMessageRequest
	if err := decodeJSON(w, r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	content := strings.TrimSpace(req.Content)
	if content == "" || len(content) > 2000 {
		writeError(w, http.StatusBadRequest, "content must be between 1 and 2000 characters")
		return
	}

	u1, u2, allowed, err := h.verifyMatchAccess(r, matchID, userID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "match not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to verify match access")
		return
	}
	if !allowed {
		writeError(w, http.StatusForbidden, "access denied to this match")
		return
	}

	var msg models.Message
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO messages (match_id, sender_id, content)
		VALUES ($1, $2, $3)
		RETURNING id, match_id, sender_id, content, created_at
	`, matchID, userID, content).Scan(&msg.ID, &msg.MatchID, &msg.SenderID, &msg.Content, &msg.CreatedAt)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save message")
		return
	}

	if h.hub != nil {
		h.hub.BroadcastMessage(u1, u2, msg)
	}
	if h.autoDemoReply {
		scheduleDemoReply(h.pool, h.hub, matchID, userID, u1, u2)
	}

	writeJSON(w, http.StatusCreated, msg)
}

func (h *MatchHandler) verifyMatchAccess(r *http.Request, matchID, userID uuid.UUID) (uuid.UUID, uuid.UUID, bool, error) {
	var u1, u2 uuid.UUID
	err := h.pool.QueryRow(r.Context(), `
		SELECT user1_id, user2_id FROM matches WHERE id = $1
	`, matchID).Scan(&u1, &u2)
	if err != nil {
		return uuid.Nil, uuid.Nil, false, err
	}
	return u1, u2, (u1 == userID || u2 == userID), nil
}
