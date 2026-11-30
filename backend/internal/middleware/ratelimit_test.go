package middleware

import (
	"testing"
	"time"
)

func TestRateLimiter(t *testing.T) {
	rl := NewRateLimiter(3, time.Minute)
	ip := "127.0.0.1"

	for i := 0; i < 3; i++ {
		if !rl.Allow(ip) {
			t.Fatalf("request %d should be allowed", i+1)
		}
	}
	if rl.Allow(ip) {
		t.Fatal("4th request should be rate limited")
	}
	if !rl.Allow("10.0.0.1") {
		t.Fatal("different IP should have its own quota")
	}
}
