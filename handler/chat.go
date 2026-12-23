package handler

import (
	"time"

	"github.com/ashuthe1/streamx/auth"
	"github.com/ashuthe1/streamx/chatbot"
	"github.com/ashuthe1/streamx/database"
	"github.com/ashuthe1/streamx/models"
	"github.com/gofiber/fiber/v2"
)

func (h *Handler) History(c *fiber.Ctx) error {
	me, peer := auth.Username(c), c.Query("with")
	if err := requireUser(peer); err != nil {
		return err
	}
	chats, err := database.Conversation(me, peer)
	if err != nil {
		return err
	}
	if peer == chatbot.Username && len(chats) == 0 {
		greeting := models.Chat{
			Uid:       "greeting:" + me,
			From:      chatbot.Username,
			To:        me,
			Msg:       chatbot.Greeting,
			Timestamp: time.Now().UnixMilli(),
		}
		if err := database.SaveChat(&models.ChatEvent{Chat: &greeting}); err != nil {
			return err
		}
		chats = append(chats, greeting)
	}
	return c.JSON(fiber.Map{"chats": chats})
}

func (h *Handler) Contacts(c *fiber.Ctx) error {
	users, err := database.ListUsers()
	if err != nil {
		return err
	}
	names := make([]string, len(users))
	for i, u := range users {
		names[i] = u.Username
	}
	online, err := h.presence.Online(c.Context(), names...)
	if err != nil {
		return err
	}

	me := auth.Username(c)
	contacts := make([]fiber.Map, 0, len(users))
	for _, u := range users {
		if u.Username == me {
			continue
		}
		contacts = append(contacts, fiber.Map{
			"username":      u.Username,
			"last_activity": u.LastActivity,
			"online":        online[u.Username] || u.Username == chatbot.Username,
		})
	}
	return c.JSON(fiber.Map{"contacts": contacts})
}

func (h *Handler) Activities(c *fiber.Ctx) error {
	activities, err := database.RecentActivities(20)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"activities": activities})
}
