package auth

import (
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func TestTokensOnlyWorkForTheirAudience(t *testing.T) {
	Init("test-secret")
	session, _ := SessionToken("alice")
	socket, _ := SocketToken("alice")

	if name, err := ParseSession(session); err != nil || name != "alice" {
		t.Fatalf("session token: got %q, %v", name, err)
	}
	if name, err := ParseSocket(socket); err != nil || name != "alice" {
		t.Fatalf("socket token: got %q, %v", name, err)
	}
	if _, err := ParseSession(socket); err == nil {
		t.Error("socket token was accepted as a session")
	}
	if _, err := ParseSocket(session); err == nil {
		t.Error("session token was accepted on the socket")
	}
}

func TestParseRejectsForgedTokens(t *testing.T) {
	Init("test-secret")
	claims := func(expires time.Time) jwt.RegisteredClaims {
		return jwt.RegisteredClaims{
			Subject: "alice", Audience: jwt.ClaimStrings{audienceAPI}, ExpiresAt: jwt.NewNumericDate(expires),
		}
	}
	later := time.Now().Add(time.Hour)
	emptyKey, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, claims(later)).SignedString([]byte(""))
	unsigned, _ := jwt.NewWithClaims(jwt.SigningMethodNone, claims(later)).SignedString(jwt.UnsafeAllowNoneSignatureType)
	expired, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, claims(time.Now().Add(-time.Hour))).SignedString(secret)

	for name, token := range map[string]string{
		"empty key": emptyKey, "unsigned": unsigned, "expired": expired, "garbage": "nope", "blank": "",
	} {
		if _, err := ParseSession(token); err == nil {
			t.Errorf("%s token was accepted", name)
		}
	}
}
