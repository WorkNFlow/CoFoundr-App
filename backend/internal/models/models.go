package models

import (
	"time"

	"github.com/google/uuid"
)

// User represents a CoFoundr user profile.
// PasswordHash is never serialized to JSON.
type User struct {
	ID                 uuid.UUID `json:"id"`
	Email              string    `json:"email,omitempty"`
	PasswordHash       string    `json:"-"`
	Name               string    `json:"name"`
	Role               string    `json:"role"`
	ProjectTitle       string    `json:"project_title"`
	ProjectDescription string    `json:"project_description"`
	Interests          []string  `json:"interests"`
	AvatarURL          string    `json:"avatar_url"`
	City               string    `json:"city"`
	IsOnboarded        bool      `json:"is_onboarded"`
	CreatedAt          time.Time `json:"created_at"`
	UpdatedAt          time.Time `json:"updated_at"`
}

// FeedCard represents a candidate profile in the discovery feed with tag overlap metadata.
type FeedCard struct {
	ID                 uuid.UUID `json:"id"`
	Name               string    `json:"name"`
	Role               string    `json:"role"`
	ProjectTitle       string    `json:"project_title"`
	ProjectDescription string    `json:"project_description"`
	Interests          []string  `json:"interests"`
	SharedInterests    []string  `json:"shared_interests"`
	OverlapCount       int       `json:"overlap_count"`
	AvatarURL          string    `json:"avatar_url"`
	City               string    `json:"city"`
}

// PublicUser is the non-sensitive user projection returned in matches and cards.
type PublicUser struct {
	ID                 uuid.UUID `json:"id"`
	Name               string    `json:"name"`
	Role               string    `json:"role"`
	ProjectTitle       string    `json:"project_title"`
	ProjectDescription string    `json:"project_description"`
	Interests          []string  `json:"interests"`
	AvatarURL          string    `json:"avatar_url"`
	City               string    `json:"city"`
}

// Match represents a mutual right-swipe between two users.
type Match struct {
	ID          uuid.UUID  `json:"id"`
	User        PublicUser `json:"user"`
	LastMessage *Message   `json:"last_message,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
}

// Message represents a chat message inside a match.
type Message struct {
	ID        uuid.UUID `json:"id"`
	MatchID   uuid.UUID `json:"match_id"`
	SenderID  uuid.UUID `json:"sender_id"`
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"created_at"`
}
