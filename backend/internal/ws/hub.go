package ws

import (
	"encoding/json"
	"sync"

	"github.com/cofoundr/backend/internal/models"
	"github.com/google/uuid"
)

// OutgoingMessage is the WebSocket frame pushed to connected clients.
type OutgoingMessage struct {
	Type      string    `json:"type"`
	ID        uuid.UUID `json:"id,omitempty"`
	MatchID   uuid.UUID `json:"match_id,omitempty"`
	SenderID  uuid.UUID `json:"sender_id,omitempty"`
	Content   string    `json:"content,omitempty"`
	CreatedAt string    `json:"created_at,omitempty"`
	Error     string    `json:"error,omitempty"`
}

// Client represents a single active WebSocket connection for a user.
type Client struct {
	UserID uuid.UUID
	Send   chan []byte
}

// Hub maintains active WebSocket clients indexed by user ID.
type Hub struct {
	mu      sync.RWMutex
	clients map[uuid.UUID]map[*Client]struct{}
}

// NewHub creates an initialized WebSocket Hub.
func NewHub() *Hub {
	return &Hub{
		clients: make(map[uuid.UUID]map[*Client]struct{}),
	}
}

// Register adds a client connection to the hub.
func (h *Hub) Register(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.clients[c.UserID] == nil {
		h.clients[c.UserID] = make(map[*Client]struct{})
	}
	h.clients[c.UserID][c] = struct{}{}
}

// Unregister removes a client connection and closes its send channel.
func (h *Hub) Unregister(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	conns, ok := h.clients[c.UserID]
	if !ok {
		return
	}
	if _, exists := conns[c]; exists {
		delete(conns, c)
		close(c.Send)
	}
	if len(conns) == 0 {
		delete(h.clients, c.UserID)
	}
}

// BroadcastMessage pushes a persisted chat message to both match participants.
func (h *Hub) BroadcastMessage(user1, user2 uuid.UUID, msg models.Message) {
	payload, err := json.Marshal(OutgoingMessage{
		Type:      "message",
		ID:        msg.ID,
		MatchID:   msg.MatchID,
		SenderID:  msg.SenderID,
		Content:   msg.Content,
		CreatedAt: msg.CreatedAt.UTC().Format("2006-01-02T15:04:05.999999Z07:00"),
	})
	if err != nil {
		return
	}

	h.sendToUser(user1, payload)
	if user2 != user1 {
		h.sendToUser(user2, payload)
	}
}

func (h *Hub) sendToUser(userID uuid.UUID, payload []byte) {
	h.mu.RLock()
	conns := h.clients[userID]
	targets := make([]*Client, 0, len(conns))
	for c := range conns {
		targets = append(targets, c)
	}
	h.mu.RUnlock()

	for _, c := range targets {
		select {
		case c.Send <- payload:
		default:
			// Slow consumer: drop message rather than blocking the hub.
		}
	}
}
