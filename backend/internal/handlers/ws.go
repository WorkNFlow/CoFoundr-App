package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/cofoundr/backend/internal/auth"
	"github.com/cofoundr/backend/internal/models"
	"github.com/cofoundr/backend/internal/ws"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	wsWriteWait      = 10 * time.Second
	wsPongWait       = 60 * time.Second
	wsPingPeriod     = 30 * time.Second
	wsMaxMessageSize = 8192
)

// WSHandler upgrades HTTP requests to WebSocket connections for real-time chat.
type WSHandler struct {
	pool           *pgxpool.Pool
	jwtMgr         *auth.JWTManager
	hub            *ws.Hub
	allowedOrigins map[string]struct{}
	autoDemoReply  bool
}

// NewWSHandler creates a new WSHandler.
func NewWSHandler(pool *pgxpool.Pool, jwtMgr *auth.JWTManager, hub *ws.Hub, origins []string, autoDemoReply bool) *WSHandler {
	allowed := make(map[string]struct{}, len(origins))
	for _, o := range origins {
		allowed[strings.TrimRight(strings.TrimSpace(o), "/")] = struct{}{}
	}
	return &WSHandler{
		pool:           pool,
		jwtMgr:         jwtMgr,
		hub:            hub,
		allowedOrigins: allowed,
		autoDemoReply:  autoDemoReply,
	}
}

type wsIncoming struct {
	Type    string `json:"type"`
	MatchID string `json:"match_id"`
	Content string `json:"content"`
}

// ServeWS authenticates the client via ?token= or Authorization header and upgrades to WebSocket.
func (h *WSHandler) ServeWS(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(r.URL.Query().Get("token"))
	if token == "" {
		header := strings.TrimSpace(r.Header.Get("Authorization"))
		if parts := strings.SplitN(header, " ", 2); len(parts) == 2 && strings.EqualFold(parts[0], "Bearer") {
			token = strings.TrimSpace(parts[1])
		}
	}
	if token == "" {
		writeError(w, http.StatusUnauthorized, "missing token")
		return
	}

	claims, err := h.jwtMgr.Verify(token)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid or expired token")
		return
	}

	upgrader := websocket.Upgrader{
		ReadBufferSize:  1024,
		WriteBufferSize: 1024,
		CheckOrigin: func(req *http.Request) bool {
			origin := strings.TrimRight(strings.TrimSpace(req.Header.Get("Origin")), "/")
			if origin == "" {
				return true
			}
			if _, ok := h.allowedOrigins["*"]; ok {
				return true
			}
			_, ok := h.allowedOrigins[origin]
			return ok
		},
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	client := &ws.Client{
		UserID: claims.UserID,
		Send:   make(chan []byte, 64),
	}
	h.hub.Register(client)

	go h.writePump(conn, client)
	h.readPump(conn, client)
}

func (h *WSHandler) readPump(conn *websocket.Conn, client *ws.Client) {
	defer func() {
		h.hub.Unregister(client)
		_ = conn.Close()
	}()

	conn.SetReadLimit(wsMaxMessageSize)
	_ = conn.SetReadDeadline(time.Now().Add(wsPongWait))
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(wsPongWait))
	})

	for {
		_, raw, err := conn.ReadMessage()
		if err != nil {
			break
		}

		var in wsIncoming
		if err := json.Unmarshal(raw, &in); err != nil {
			h.sendError(client, "invalid JSON message")
			continue
		}

		if in.Type == "ping" {
			if pong, err := json.Marshal(ws.OutgoingMessage{Type: "pong"}); err == nil {
				select {
				case client.Send <- pong:
				default:
				}
			}
			continue
		}

		if in.Type != "" && in.Type != "message" {
			h.sendError(client, "unsupported message type")
			continue
		}

		matchID, err := uuid.Parse(strings.TrimSpace(in.MatchID))
		if err != nil {
			h.sendError(client, "invalid match_id")
			continue
		}

		content := strings.TrimSpace(in.Content)
		if content == "" || len(content) > 2000 {
			h.sendError(client, "content must be between 1 and 2000 characters")
			continue
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		u1, u2, msg, err := h.persistMessage(ctx, matchID, client.UserID, content)
		cancel()
		if err != nil {
			h.sendError(client, err.Error())
			continue
		}

		h.hub.BroadcastMessage(u1, u2, msg)
		if h.autoDemoReply {
			scheduleDemoReply(h.pool, h.hub, matchID, client.UserID, u1, u2)
		}
	}
}

func (h *WSHandler) writePump(conn *websocket.Conn, client *ws.Client) {
	ticker := time.NewTicker(wsPingPeriod)
	defer func() {
		ticker.Stop()
		_ = conn.Close()
	}()

	for {
		select {
		case payload, ok := <-client.Send:
			_ = conn.SetWriteDeadline(time.Now().Add(wsWriteWait))
			if !ok {
				_ = conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := conn.WriteMessage(websocket.TextMessage, payload); err != nil {
				return
			}
		case <-ticker.C:
			_ = conn.SetWriteDeadline(time.Now().Add(wsWriteWait))
			if err := conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func (h *WSHandler) persistMessage(ctx context.Context, matchID, senderID uuid.UUID, content string) (uuid.UUID, uuid.UUID, models.Message, error) {
	var u1, u2 uuid.UUID
	err := h.pool.QueryRow(ctx, `
		SELECT user1_id, user2_id FROM matches WHERE id = $1
	`, matchID).Scan(&u1, &u2)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return uuid.Nil, uuid.Nil, models.Message{}, errors.New("match not found")
		}
		return uuid.Nil, uuid.Nil, models.Message{}, errors.New("failed to verify match")
	}

	if u1 != senderID && u2 != senderID {
		return uuid.Nil, uuid.Nil, models.Message{}, errors.New("access denied to this match")
	}

	var msg models.Message
	err = h.pool.QueryRow(ctx, `
		INSERT INTO messages (match_id, sender_id, content)
		VALUES ($1, $2, $3)
		RETURNING id, match_id, sender_id, content, created_at
	`, matchID, senderID, content).Scan(&msg.ID, &msg.MatchID, &msg.SenderID, &msg.Content, &msg.CreatedAt)
	if err != nil {
		return uuid.Nil, uuid.Nil, models.Message{}, errors.New("failed to save message")
	}

	return u1, u2, msg, nil
}

func (h *WSHandler) sendError(client *ws.Client, msg string) {
	payload, err := json.Marshal(ws.OutgoingMessage{
		Type:  "error",
		Error: msg,
	})
	if err != nil {
		return
	}
	select {
	case client.Send <- payload:
	default:
	}
}
