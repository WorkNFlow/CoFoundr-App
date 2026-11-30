package server

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/cofoundr/backend/internal/auth"
	"github.com/cofoundr/backend/internal/config"
	"github.com/cofoundr/backend/internal/handlers"
	"github.com/cofoundr/backend/internal/middleware"
	"github.com/cofoundr/backend/internal/ws"
	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5/pgxpool"
)

// NewRouter wires all HTTP and WebSocket routes with security, CORS, and auth middleware.
func NewRouter(cfg *config.Config, pool *pgxpool.Pool) http.Handler {
	r := chi.NewRouter()

	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Logger)
	r.Use(chimw.Recoverer)
	r.Use(middleware.SecurityHeaders)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   cfg.CORSAllowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	jwtMgr := auth.NewJWTManager(cfg.JWTSecret, cfg.JWTTTL)
	hub := ws.NewHub()

	authHandler := handlers.NewAuthHandler(pool, jwtMgr)
	profileHandler := handlers.NewProfileHandler(pool)
	feedHandler := handlers.NewFeedHandler(pool)
	swipeHandler := handlers.NewSwipeHandler(pool, cfg.EnableDemoBots)
	matchHandler := handlers.NewMatchHandler(pool, hub, cfg.EnableDemoBots)
	wsHandler := handlers.NewWSHandler(pool, jwtMgr, hub, cfg.CORSAllowedOrigins, cfg.EnableDemoBots)

	authLimiter := middleware.NewRateLimiter(20, time.Minute)

	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	})

	// WebSocket endpoint (authenticates via ?token= or Authorization header).
	r.Get("/ws", wsHandler.ServeWS)

	r.Route("/api", func(api chi.Router) {
		api.Group(func(pub chi.Router) {
			pub.Use(authLimiter.Middleware)
			pub.Get("/stats", authHandler.GetStats)
			pub.Post("/auth/register", authHandler.Register)
			pub.Post("/auth/login", authHandler.Login)
		})

		api.Group(func(priv chi.Router) {
			priv.Use(auth.Middleware(jwtMgr))
			priv.Get("/me", profileHandler.GetMe)
			priv.Put("/me", profileHandler.UpdateMe)
			priv.Get("/feed", feedHandler.GetFeed)
			priv.Post("/swipe", swipeHandler.Swipe)
			priv.Get("/matches", matchHandler.ListMatches)
			priv.Get("/matches/{matchId}/messages", matchHandler.GetMessages)
			priv.Post("/matches/{matchId}/messages", matchHandler.SendMessage)
		})
	})

	return r
}
