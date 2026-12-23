package auth

import (
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

const (
	CookieName = "jwt"
	SessionTTL = 24 * time.Hour

	audienceAPI = "api"
	audienceWS  = "ws"
	wsTokenTTL  = time.Minute
)

var secret []byte

func Init(key string) { secret = []byte(key) }

func SessionToken(username string) (string, error) {
	return sign(username, audienceAPI, SessionTTL)
}

func SocketToken(username string) (string, error) {
	return sign(username, audienceWS, wsTokenTTL)
}

func ParseSession(token string) (string, error) { return parse(token, audienceAPI) }

func ParseSocket(token string) (string, error) { return parse(token, audienceWS) }

func sign(username, audience string, ttl time.Duration) (string, error) {
	now := time.Now()
	return jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.RegisteredClaims{
		Subject:   username,
		Audience:  jwt.ClaimStrings{audience},
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
	}).SignedString(secret)
}

func parse(token, audience string) (string, error) {
	var claims jwt.RegisteredClaims
	_, err := jwt.ParseWithClaims(token, &claims,
		func(*jwt.Token) (interface{}, error) { return secret, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Name}),
		jwt.WithAudience(audience),
		jwt.WithExpirationRequired(),
	)
	if err != nil {
		return "", err
	}
	if claims.Subject == "" {
		return "", errors.New("token has no subject")
	}
	return claims.Subject, nil
}

func Middleware(c *fiber.Ctx) error {
	token, ok := strings.CutPrefix(c.Get(fiber.HeaderAuthorization), "Bearer ")
	if !ok {
		token = c.Cookies(CookieName)
	}
	username, err := ParseSession(token)
	if err != nil {
		return fiber.NewError(fiber.StatusUnauthorized, "unauthenticated")
	}
	c.Locals("username", username)
	return c.Next()
}

func Username(c *fiber.Ctx) string {
	username, _ := c.Locals("username").(string)
	return username
}
