package handlers

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/cofoundr/backend/internal/auth"
	"github.com/cofoundr/backend/internal/models"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// FeedHandler serves the interest-ranked discovery feed.
type FeedHandler struct {
	pool *pgxpool.Pool
}

// NewFeedHandler creates a new FeedHandler.
func NewFeedHandler(pool *pgxpool.Pool) *FeedHandler {
	return &FeedHandler{pool: pool}
}

// GetFeed returns unswiped onboarded profiles sorted by overlapping interest tags.
func (h *FeedHandler) GetFeed(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	limit := 20
	if rawLimit := r.URL.Query().Get("limit"); rawLimit != "" {
		if parsed, err := strconv.Atoi(rawLimit); err == nil && parsed > 0 && parsed <= 50 {
			limit = parsed
		}
	}

	var myInterests []string
	err := h.pool.QueryRow(r.Context(), `SELECT interests FROM users WHERE id = $1`, userID).Scan(&myInterests)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "user not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to load user interests")
		return
	}
	if myInterests == nil {
		myInterests = []string{}
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT
			u.id,
			u.name,
			u.role,
			u.project_title,
			u.project_description,
			u.interests,
			COALESCE(
				ARRAY(
					SELECT unnest(u.interests)
					INTERSECT
					SELECT unnest($2::text[])
				),
				'{}'::text[]
			) AS shared_interests,
			COALESCE(
				cardinality(
					ARRAY(
						SELECT unnest(u.interests)
						INTERSECT
						SELECT unnest($2::text[])
					)
				),
				0
			) AS overlap_count,
			u.avatar_url,
			u.city
		FROM users u
		WHERE u.id <> $1
		  AND u.is_onboarded = TRUE
		  AND NOT EXISTS (
			  SELECT 1
			  FROM swipes s
			  WHERE s.swiper_id = $1 AND s.target_id = u.id
		  )
		ORDER BY overlap_count DESC, (u.email NOT LIKE '%@cofoundr.dev') DESC, (u.interests && $2::text[]) DESC, u.created_at DESC
		LIMIT $3
	`, userID, myInterests, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load feed")
		return
	}
	defer rows.Close()

	cards := make([]models.FeedCard, 0)
	for rows.Next() {
		var c models.FeedCard
		if err := rows.Scan(
			&c.ID,
			&c.Name,
			&c.Role,
			&c.ProjectTitle,
			&c.ProjectDescription,
			&c.Interests,
			&c.SharedInterests,
			&c.OverlapCount,
			&c.AvatarURL,
			&c.City,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to parse feed")
			return
		}
		if c.Interests == nil {
			c.Interests = []string{}
		}
		if c.SharedInterests == nil {
			c.SharedInterests = []string{}
		}
		cards = append(cards, c)
	}

	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to iterate feed")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"profiles": cards})
}
