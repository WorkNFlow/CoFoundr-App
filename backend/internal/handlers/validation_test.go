package handlers

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/google/uuid"
)

func TestValidateEmail(t *testing.T) {
	email, err := validateEmail("  Founder@CoFoundr.DEV ")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if email != "founder@cofoundr.dev" {
		t.Fatalf("expected normalized email, got %q", email)
	}

	if _, err := validateEmail("invalid-email"); err == nil {
		t.Fatal("expected invalid email to fail")
	}
}

func TestValidatePassword(t *testing.T) {
	if err := validatePassword("12345"); err == nil {
		t.Fatal("expected short password to fail")
	}
	if err := validatePassword("123456"); err != nil {
		t.Fatalf("expected valid password, got %v", err)
	}
}

func TestSanitizeInterests(t *testing.T) {
	out := sanitizeInterests([]string{" SaaS ", "saas", "", "AI/ML", "  Go  ", "AI/ML"})
	if len(out) != 3 {
		t.Fatalf("expected 3 unique tags, got %v", out)
	}
	if out[0] != "SaaS" || out[1] != "AI/ML" || out[2] != "Go" {
		t.Fatalf("unexpected sanitized tags: %v", out)
	}
}

func TestOrderUserPair(t *testing.T) {
	a := uuid.MustParse("00000000-0000-0000-0000-000000000001")
	b := uuid.MustParse("00000000-0000-0000-0000-000000000002")

	u1, u2 := OrderUserPair(b, a)
	if u1 != a || u2 != b {
		t.Fatalf("expected (%s, %s), got (%s, %s)", a, b, u1, u2)
	}

	u1, u2 = OrderUserPair(a, b)
	if u1 != a || u2 != b {
		t.Fatalf("expected (%s, %s), got (%s, %s)", a, b, u1, u2)
	}
}

func TestDecodeJSONRejectsUnknownFields(t *testing.T) {
	body := bytes.NewBufferString(`{"email":"a@b.com","password":"secret","extra":true}`)
	req := httptest.NewRequest(http.MethodPost, "/api/auth/login", body)
	rec := httptest.NewRecorder()

	var dst authRequest
	if err := decodeJSON(rec, req, &dst); err == nil {
		t.Fatal("expected unknown field to be rejected")
	}
}

func TestIsDemoUserEmail(t *testing.T) {
	if !isDemoUserEmail("alex.volkov@cofoundr.dev") {
		t.Fatal("expected seeded @cofoundr.dev email to be detected as demo user")
	}
	if !isDemoUserEmail("  ALINA@COFOUNDR.DEV ") {
		t.Fatal("expected case-insensitive @cofoundr.dev email to be detected")
	}
	if isDemoUserEmail("founder@gmail.com") {
		t.Fatal("expected regular email not to be detected as demo user")
	}
}
