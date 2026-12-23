package handler

import (
	"errors"
	"log"

	"github.com/ashuthe1/streamx/config"
	"github.com/ashuthe1/streamx/database"
	"github.com/ashuthe1/streamx/presence"
	"github.com/ashuthe1/streamx/storage"
	"github.com/gofiber/fiber/v2"
)

type Handler struct {
	cfg      config.Config
	presence *presence.Service
	files    storage.Store
}

func New(cfg config.Config, presence *presence.Service, files storage.Store) *Handler {
	return &Handler{cfg: cfg, presence: presence, files: files}
}

// ErrorHandler hides the cause of anything that isn't a deliberate fiber.Error.
func ErrorHandler(c *fiber.Ctx, err error) error {
	var known *fiber.Error
	if errors.As(err, &known) {
		return c.Status(known.Code).JSON(fiber.Map{"message": known.Message})
	}
	log.Printf("%s %s: %v", c.Method(), c.Path(), err)
	return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"message": "internal server error"})
}

func (h *Handler) Health(c *fiber.Ctx) error {
	status, code := "ok", fiber.StatusOK
	if err := database.Ping(); err != nil {
		status, code = "database unavailable", fiber.StatusServiceUnavailable
	}
	return c.Status(code).JSON(fiber.Map{
		"status":        status,
		"server_region": h.cfg.ServerName,
		"trace_enabled": h.cfg.TraceEnabled,
	})
}

func requireUser(username string) error {
	exists, err := database.UserExists(username)
	if err != nil {
		return err
	}
	if !exists {
		return fiber.NewError(fiber.StatusNotFound, "user not found")
	}
	return nil
}
