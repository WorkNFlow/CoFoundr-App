package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

// Config holds all runtime configuration loaded from environment variables.
type Config struct {
	Port               string
	Env                string
	DatabaseURL        string
	JWTSecret          string
	JWTTTL             time.Duration
	CORSAllowedOrigins []string
	EnableDemoBots     bool
}

// Load reads .env (if present) and parses required environment variables.
func Load() (*Config, error) {
	// Ignore error if .env does not exist (e.g. in production on Render).
	_ = godotenv.Load()

	port := getEnv("PORT", "8080")
	env := getEnv("ENV", "development")

	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL == "" {
		return nil, fmt.Errorf("DATABASE_URL environment variable is required")
	}

	jwtSecret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	if jwtSecret == "" {
		return nil, fmt.Errorf("JWT_SECRET environment variable is required")
	}
	if len(jwtSecret) < 16 {
		return nil, fmt.Errorf("JWT_SECRET must be at least 16 characters")
	}

	ttlHours := 168
	if raw := strings.TrimSpace(os.Getenv("JWT_TTL_HOURS")); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed <= 0 {
			return nil, fmt.Errorf("JWT_TTL_HOURS must be a positive integer")
		}
		ttlHours = parsed
	}

	rawOrigins := getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000")
	var origins []string
	for _, o := range strings.Split(rawOrigins, ",") {
		trimmed := strings.TrimRight(strings.TrimSpace(o), "/")
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	enableDemoBots := true
	if raw := strings.TrimSpace(os.Getenv("ENABLE_DEMO_BOTS")); raw != "" {
		parsed, err := strconv.ParseBool(raw)
		if err != nil {
			return nil, fmt.Errorf("ENABLE_DEMO_BOTS must be a boolean")
		}
		enableDemoBots = parsed
	}

	return &Config{
		Port:               port,
		Env:                env,
		DatabaseURL:        dbURL,
		JWTSecret:          jwtSecret,
		JWTTTL:             time.Duration(ttlHours) * time.Hour,
		CORSAllowedOrigins: origins,
		EnableDemoBots:     enableDemoBots,
	}, nil
}

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
