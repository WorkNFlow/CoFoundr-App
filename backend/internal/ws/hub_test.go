package ws

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/cofoundr/backend/internal/models"
	"github.com/google/uuid"
)

func TestHubBroadcastMessage(t *testing.T) {
	hub := NewHub()
	u1 := uuid.New()
	u2 := uuid.New()
	u3 := uuid.New()

	c1 := &Client{UserID: u1, Send: make(chan []byte, 4)}
	c2 := &Client{UserID: u2, Send: make(chan []byte, 4)}
	c3 := &Client{UserID: u3, Send: make(chan []byte, 4)}

	hub.Register(c1)
	hub.Register(c2)
	hub.Register(c3)
	defer func() {
		hub.Unregister(c1)
		hub.Unregister(c2)
		hub.Unregister(c3)
	}()

	msg := models.Message{
		ID:        uuid.New(),
		MatchID:   uuid.New(),
		SenderID:  u1,
		Content:   "Привет! Давай обсудим проект.",
		CreatedAt: time.Now().UTC(),
	}

	hub.BroadcastMessage(u1, u2, msg)

	for _, c := range []*Client{c1, c2} {
		select {
		case raw := <-c.Send:
			var out OutgoingMessage
			if err := json.Unmarshal(raw, &out); err != nil {
				t.Fatalf("failed to unmarshal ws message: %v", err)
			}
			if out.Type != "message" || out.Content != msg.Content || out.MatchID != msg.MatchID {
				t.Fatalf("unexpected ws payload: %+v", out)
			}
		case <-time.After(time.Second):
			t.Fatalf("timed out waiting for message on user %s", c.UserID)
		}
	}

	select {
	case raw := <-c3.Send:
		t.Fatalf("unrelated user u3 should not receive message, got %s", string(raw))
	default:
	}
}
