package handlers

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"github.com/cofoundr/backend/internal/auth"
	"github.com/cofoundr/backend/internal/models"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ProfileHandler handles reading and updating the authenticated user's profile.
type ProfileHandler struct {
	pool *pgxpool.Pool
}

// NewProfileHandler creates a new ProfileHandler.
func NewProfileHandler(pool *pgxpool.Pool) *ProfileHandler {
	return &ProfileHandler{pool: pool}
}

type updateProfileRequest struct {
	Name               string   `json:"name"`
	Role               string   `json:"role"`
	ProjectTitle       string   `json:"project_title"`
	ProjectDescription string   `json:"project_description"`
	Interests          []string `json:"interests"`
	AvatarURL          string   `json:"avatar_url"`
	City               string   `json:"city"`
}

// GetMe returns the authenticated user's full profile.
func (h *ProfileHandler) GetMe(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	var u models.User
	err := h.pool.QueryRow(r.Context(), `
		SELECT id, email, name, role, project_title, project_description,
		       interests, avatar_url, city, is_onboarded, created_at, updated_at
		FROM users
		WHERE id = $1
	`, userID).Scan(
		&u.ID, &u.Email, &u.Name, &u.Role, &u.ProjectTitle, &u.ProjectDescription,
		&u.Interests, &u.AvatarURL, &u.City, &u.IsOnboarded, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "user not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to load profile")
		return
	}

	if u.Interests == nil {
		u.Interests = []string{}
	}

	writeJSON(w, http.StatusOK, u)
}

// UpdateMe updates the authenticated user's profile and marks them as onboarded.
func (h *ProfileHandler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	var req updateProfileRequest
	if err := decodeJSON(w, r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	name := strings.TrimSpace(req.Name)
	role := strings.TrimSpace(req.Role)
	projectTitle := strings.TrimSpace(req.ProjectTitle)
	projectDesc := strings.TrimSpace(req.ProjectDescription)
	city := strings.TrimSpace(req.City)
	avatarURL := strings.TrimSpace(req.AvatarURL)

	if len(name) < 2 || len(name) > 80 {
		writeError(w, http.StatusBadRequest, "name must be between 2 and 80 characters")
		return
	}
	if len(role) < 2 || len(role) > 80 {
		writeError(w, http.StatusBadRequest, "role must be between 2 and 80 characters")
		return
	}
	if len(projectTitle) > 100 {
		writeError(w, http.StatusBadRequest, "project_title must be at most 100 characters")
		return
	}
	if len(projectDesc) < 10 || len(projectDesc) > 1000 {
		writeError(w, http.StatusBadRequest, "project_description must be between 10 and 1000 characters")
		return
	}
	if len(city) > 80 {
		writeError(w, http.StatusBadRequest, "city must be at most 80 characters")
		return
	}

	interests := sanitizeInterests(req.Interests)
	if len(interests) == 0 {
		writeError(w, http.StatusBadRequest, "at least 1 interest tag is required")
		return
	}
	if len(interests) > 15 {
		writeError(w, http.StatusBadRequest, "at most 15 interest tags are allowed")
		return
	}

	if avatarURL == "" {
		avatarURL = fmt.Sprintf("https://api.dicebear.com/9.x/avataaars/svg?seed=%s", url.QueryEscape(name))
	} else if !isValidHTTPURL(avatarURL) {
		writeError(w, http.StatusBadRequest, "avatar_url must be a valid http/https URL")
		return
	}

	var u models.User
	err := h.pool.QueryRow(r.Context(), `
		UPDATE users
		SET name = $2,
		    role = $3,
		    project_title = $4,
		    project_description = $5,
		    interests = $6,
		    avatar_url = $7,
		    city = $8,
		    is_onboarded = TRUE,
		    updated_at = NOW()
		WHERE id = $1
		RETURNING id, email, name, role, project_title, project_description,
		          interests, avatar_url, city, is_onboarded, created_at, updated_at
	`, userID, name, role, projectTitle, projectDesc, interests, avatarURL, city).Scan(
		&u.ID, &u.Email, &u.Name, &u.Role, &u.ProjectTitle, &u.ProjectDescription,
		&u.Interests, &u.AvatarURL, &u.City, &u.IsOnboarded, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "user not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to update profile")
		return
	}

	if u.Interests == nil {
		u.Interests = []string{}
	}

	writeJSON(w, http.StatusOK, u)
}

func sanitizeInterests(raw []string) []string {
	seen := make(map[string]struct{}, len(raw))
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		tag := strings.TrimSpace(item)
		if tag == "" || len(tag) > 40 {
			continue
		}
		lower := strings.ToLower(tag)
		if _, exists := seen[lower]; exists {
			continue
		}
		seen[lower] = struct{}{}
		out = append(out, tag)
	}
	return out
}

func isValidHTTPURL(raw string) bool {
	u, err := url.ParseRequestURI(raw)
	if err != nil {
		return false
	}
	return u.Scheme == "http" || u.Scheme == "https"
}
