package httpserver

import (
	"strings"

	"github.com/ashuthe1/streamx/auth"
	"github.com/ashuthe1/streamx/chatbot"
	"github.com/ashuthe1/streamx/config"
	"github.com/ashuthe1/streamx/handler"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/recover"
)

func New(cfg config.Config, h *handler.Handler, bot *chatbot.Bot) *fiber.App {
	app := fiber.New(fiber.Config{
		ErrorHandler:          handler.ErrorHandler,
		BodyLimit:             handler.MaxUploadSize + 1<<20,
		DisableStartupMessage: true,
	})
	app.Use(recover.New())
	app.Use(cors.New(cors.Config{
		AllowOrigins:     strings.Join(cfg.AllowedOrigins, ","),
		AllowHeaders:     "Origin, Content-Type, Accept, Authorization",
		AllowCredentials: true,
	}))

	api := app.Group("/api")
	api.Get("/health", h.Health)
	api.Post("/register", h.Register)
	api.Post("/login", h.Login)
	api.Post("/logout", h.Logout)
	api.Post("/hook", bot.Webhook)

	private := api.Group("", auth.Middleware)
	private.Get("/me", h.Me)
	private.Put("/password", h.ChangePassword)
	private.Get("/ws-token", h.SocketToken)
	private.Get("/contacts", h.Contacts)
	private.Get("/history", h.History)
	private.Get("/public-key", h.GetPublicKey)
	private.Put("/public-key", h.SetPublicKey)
	private.Post("/files", h.Upload)
	private.Get("/files/:id", h.Download)
	return app
}
