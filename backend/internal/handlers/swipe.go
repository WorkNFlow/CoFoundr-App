package handlers

import (
	"bytes"
	"errors"
	"net/http"
	"time"

	"github.com/cofoundr/backend/internal/auth"
	"github.com/cofoundr/backend/internal/models"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// SwipeHandler handles swipe actions and mutual match creation.
type SwipeHandler struct {
	pool          *pgxpool.Pool
	autoDemoMatch bool
}

// NewSwipeHandler creates a new SwipeHandler.
func NewSwipeHandler(pool *pgxpool.Pool, autoDemoMatch bool) *SwipeHandler {
	return &SwipeHandler{
		pool:          pool,
		autoDemoMatch: autoDemoMatch,
	}
}

type swipeRequest struct {
	TargetID  string `json:"target_id"`
	Direction string `json:"direction"`
}

type swipeResponse struct {
	Matched bool          `json:"matched"`
	Match   *models.Match `json:"match,omitempty"`
}

// OrderUserPair returns (u1, u2) sorted deterministically to satisfy matches_ordered_users.
func OrderUserPair(a, b uuid.UUID) (uuid.UUID, uuid.UUID) {
	if bytes.Compare(a[:], b[:]) < 0 {
		return a, b
	}
	return b, a
}

// Swipe records a left or right swipe and creates a match if mutual.
func (h *SwipeHandler) Swipe(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	var req swipeRequest
	if err := decodeJSON(w, r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	targetID, err := uuid.Parse(req.TargetID)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid target_id")
		return
	}
	if targetID == userID {
		writeError(w, http.StatusBadRequest, "cannot swipe on yourself")
		return
	}
	if req.Direction != "left" && req.Direction != "right" {
		writeError(w, http.StatusBadRequest, "direction must be 'left' or 'right'")
		return
	}

	tx, err := h.pool.Begin(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to start transaction")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()

	// Ensure target user exists.
	var target models.PublicUser
	var targetEmail string
	err = tx.QueryRow(r.Context(), `
		SELECT id, email, name, role, project_title, project_description, interests, avatar_url, city
		FROM users
		WHERE id = $1
	`, targetID).Scan(
		&target.ID, &targetEmail, &target.Name, &target.Role, &target.ProjectTitle,
		&target.ProjectDescription, &target.Interests, &target.AvatarURL, &target.City,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "target user not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to verify target user")
		return
	}
	if target.Interests == nil {
		target.Interests = []string{}
	}

	// Idempotent insert: protects against double-click / duplicate swipes.
	_, err = tx.Exec(r.Context(), `
		INSERT INTO swipes (swiper_id, target_id, direction)
		VALUES ($1, $2, $3)
		ON CONFLICT (swiper_id, target_id) DO NOTHING
	`, userID, targetID, req.Direction)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to record swipe")
		return
	}

	resp := swipeResponse{Matched: false}

	if req.Direction == "right" {
		var mutual bool
		err = tx.QueryRow(r.Context(), `
			SELECT EXISTS (
				SELECT 1 FROM swipes
				WHERE swiper_id = $1 AND target_id = $2 AND direction = 'right'
			)
		`, targetID, userID).Scan(&mutual)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to check mutual swipe")
			return
		}

		if !mutual && h.autoDemoMatch && isDemoUserEmail(targetEmail) {
			_, err = tx.Exec(r.Context(), `
				INSERT INTO swipes (swiper_id, target_id, direction)
				VALUES ($1, $2, 'right')
				ON CONFLICT (swiper_id, target_id) DO NOTHING
			`, targetID, userID)
			if err != nil {
				writeError(w, http.StatusInternalServerError, "failed to record demo reciprocal swipe")
				return
			}
			mutual = true
		}

		if mutual {
			u1, u2 := OrderUserPair(userID, targetID)
			var matchID uuid.UUID
			var createdAt time.Time
			err = tx.QueryRow(r.Context(), `
				INSERT INTO matches (user1_id, user2_id)
				VALUES ($1, $2)
				ON CONFLICT (user1_id, user2_id) DO UPDATE SET user1_id = matches.user1_id
				RETURNING id, created_at
			`, u1, u2).Scan(&matchID, &createdAt)
			if err != nil {
				writeError(w, http.StatusInternalServerError, "failed to create match")
				return
			}

			resp.Matched = true
			resp.Match = &models.Match{
				ID:        matchID,
				User:      target,
				CreatedAt: createdAt,
			}
		}
	}

	if err := tx.Commit(r.Context()); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to commit swipe")
		return
	}

	writeJSON(w, http.StatusOK, resp)
}
