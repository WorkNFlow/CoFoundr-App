package auth

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestPasswordHashAndCheck(t *testing.T) {
	hash, err := HashPassword("supersecret123")
	if err != nil {
		t.Fatalf("HashPassword failed: %v", err)
	}
	if hash == "supersecret123" {
		t.Fatal("password hash must not equal plaintext")
	}
	if !CheckPassword("supersecret123", hash) {
		t.Fatal("expected CheckPassword to return true for valid password")
	}
	if CheckPassword("wrongpassword", hash) {
		t.Fatal("expected CheckPassword to return false for invalid password")
	}
}

func TestJWTGenerateAndVerify(t *testing.T) {
	mgr := NewJWTManager("this-is-a-test-secret-key-32-chars", time.Hour)
	uid := uuid.New()

	token, err := mgr.Generate(uid, "founder@cofoundr.dev")
	if err != nil {
		t.Fatalf("Generate failed: %v", err)
	}

	claims, err := mgr.Verify(token)
	if err != nil {
		t.Fatalf("Verify failed: %v", err)
	}
	if claims.UserID != uid {
		t.Fatalf("expected user ID %s, got %s", uid, claims.UserID)
	}
	if claims.Email != "founder@cofoundr.dev" {
		t.Fatalf("expected email founder@cofoundr.dev, got %s", claims.Email)
	}
}

func TestJWTExpiredOrInvalid(t *testing.T) {
	mgr := NewJWTManager("this-is-a-test-secret-key-32-chars", -time.Minute)
	token, err := mgr.Generate(uuid.New(), "founder@cofoundr.dev")
	if err != nil {
		t.Fatalf("Generate failed: %v", err)
	}
	if _, err := mgr.Verify(token); err == nil {
		t.Fatal("expected expired token verification to fail")
	}
	if _, err := mgr.Verify("not.a.valid.token"); err == nil {
		t.Fatal("expected malformed token verification to fail")
	}
}

func TestAuthMiddleware(t *testing.T) {
	mgr := NewJWTManager("this-is-a-test-secret-key-32-chars", time.Hour)
	uid := uuid.New()
	token, err := mgr.Generate(uid, "founder@cofoundr.dev")
	if err != nil {
		t.Fatalf("Generate failed: %v", err)
	}

	protected := Middleware(mgr)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotID, ok := UserIDFromContext(r.Context())
		if !ok || gotID != uid {
			t.Fatalf("expected user ID %s in context, got %s (ok=%v)", uid, gotID, ok)
		}
		w.WriteHeader(http.StatusOK)
	}))

	// Missing header -> 401
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/me", nil)
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for missing header, got %d", rec.Code)
	}

	// Valid Bearer token -> 200
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/api/me", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid token, got %d", rec.Code)
	}
}
