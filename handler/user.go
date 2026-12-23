package handler

import (
	"encoding/base64"
	"errors"
	"regexp"
	"strings"
	"time"

	"github.com/ashuthe1/streamx/auth"
	"github.com/ashuthe1/streamx/chatbot"
	"github.com/ashuthe1/streamx/database"
	"github.com/ashuthe1/streamx/models"
	"github.com/gofiber/fiber/v2"
)

const mlKem768PublicKeySize = 1184

var usernamePattern = regexp.MustCompile(`^[\p{L}\p{N}_.-]{2,32}$`)

type credentials struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// bcrypt ignores everything past 72 bytes.
func validPassword(password string) bool { return len(password) >= 6 && len(password) <= 72 }

func (h *Handler) Register(c *fiber.Ctx) error {
	var body credentials
	if err := c.BodyParser(&body); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
	}
	body.Username = strings.TrimSpace(body.Username)
	if !usernamePattern.MatchString(body.Username) || !validPassword(body.Password) {
		return fiber.NewError(fiber.StatusBadRequest,
			"username must be 2-32 letters, digits, '_', '-' or '.', and password 6-72 characters")
	}
	if strings.EqualFold(body.Username, chatbot.Username) || strings.EqualFold(body.Username, chatbot.Name) {
		return fiber.NewError(fiber.StatusConflict, "username is already taken")
	}

	user := models.User{Username: body.Username, LastActivity: time.Now().Unix()}
	if err := user.SetPassword(body.Password); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "password is too long")
	}
	if err := database.CreateUser(&user); err != nil {
		if errors.Is(err, database.ErrDuplicate) {
			return fiber.NewError(fiber.StatusConflict, "username is already taken")
		}
		return err
	}
	return h.startSession(c, fiber.StatusCreated, user.Username)
}

func (h *Handler) Login(c *fiber.Ctx) error {
	var body credentials
	if err := c.BodyParser(&body); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
	}
	invalid := fiber.NewError(fiber.StatusUnauthorized, "invalid username or password")
	if body.Username == chatbot.Username {
		return invalid
	}
	user, err := database.FindUser(body.Username)
	if errors.Is(err, database.ErrNotFound) {
		return invalid
	}
	if err != nil {
		return err
	}
	if user.ComparePassword(body.Password) != nil {
		return invalid
	}
	return h.startSession(c, fiber.StatusOK, user.Username)
}

func (h *Handler) startSession(c *fiber.Ctx, status int, username string) error {
	token, err := auth.SessionToken(username)
	if err != nil {
		return err
	}
	c.Cookie(h.sessionCookie(token, time.Now().Add(auth.SessionTTL)))
	return c.Status(status).JSON(fiber.Map{"username": username, "token": token})
}

func (h *Handler) Logout(c *fiber.Ctx) error {
	c.Cookie(h.sessionCookie("", time.Unix(0, 0)))
	return c.JSON(fiber.Map{"message": "logged out"})
}

func (h *Handler) sessionCookie(value string, expires time.Time) *fiber.Cookie {
	return &fiber.Cookie{
		Name:     auth.CookieName,
		Value:    value,
		Expires:  expires,
		HTTPOnly: true,
		Secure:   h.cfg.CookieSecure,
		SameSite: fiber.CookieSameSiteLaxMode,
	}
}

func (h *Handler) Me(c *fiber.Ctx) error {
	user, err := database.FindUser(auth.Username(c))
	if errors.Is(err, database.ErrNotFound) {
		return fiber.NewError(fiber.StatusUnauthorized, "unauthenticated")
	}
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{
		"username":   user.Username,
		"public_key": base64.StdEncoding.EncodeToString(user.PublicKey),
	})
}

func (h *Handler) ChangePassword(c *fiber.Ctx) error {
	var body struct {
		Current string `json:"current_password"`
		New     string `json:"new_password"`
	}
	if err := c.BodyParser(&body); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
	}
	if !validPassword(body.New) {
		return fiber.NewError(fiber.StatusBadRequest, "password must be 6-72 characters")
	}
	user, err := database.FindUser(auth.Username(c))
	if err != nil {
		return err
	}
	if user.ComparePassword(body.Current) != nil {
		return fiber.NewError(fiber.StatusForbidden, "current password is incorrect")
	}
	if err := user.SetPassword(body.New); err != nil {
		return err
	}
	if err := database.SetPassword(user); err != nil {
		return err
	}
	return c.JSON(fiber.Map{"message": "password changed"})
}

func (h *Handler) SocketToken(c *fiber.Ctx) error {
	token, err := auth.SocketToken(auth.Username(c))
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"token": token})
}

func (h *Handler) SetPublicKey(c *fiber.Ctx) error {
	var body struct {
		PublicKey string `json:"public_key"`
	}
	if err := c.BodyParser(&body); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
	}
	key, err := base64.StdEncoding.DecodeString(body.PublicKey)
	if err != nil || len(key) != mlKem768PublicKeySize {
		return fiber.NewError(fiber.StatusBadRequest, "public_key must be a base64 ML-KEM-768 key")
	}
	if err := database.SetPublicKey(auth.Username(c), key); err != nil {
		return err
	}
	return c.JSON(fiber.Map{"message": "public key registered"})
}

func (h *Handler) GetPublicKey(c *fiber.Ctx) error {
	user, err := database.FindUser(c.Query("user"))
	if errors.Is(err, database.ErrNotFound) {
		return fiber.NewError(fiber.StatusNotFound, "user not found")
	}
	if err != nil {
		return err
	}
	if len(user.PublicKey) == 0 {
		return fiber.NewError(fiber.StatusNotFound, "user has no public key yet")
	}
	return c.JSON(fiber.Map{"public_key": base64.StdEncoding.EncodeToString(user.PublicKey)})
}
