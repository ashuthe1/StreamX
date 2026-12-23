package chatbot

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/ashuthe1/streamx/config"
	"github.com/ashuthe1/streamx/database"
	"github.com/ashuthe1/streamx/models"
	"github.com/google/generative-ai-go/genai"
	"google.golang.org/api/option"
)

const (
	Username = "ChatBot"
	Name     = "Jarvis"

	Greeting = `Hello! I'm Jarvis, StreamX's AI assistant. I can:

- Get real-time weather for any city
- Share the latest headlines for a country
- Answer general knowledge questions

How can I help you today?`

	unavailable = "I can't reach my AI service right now. Please try again in a bit."
)

var errNotConfigured = errors.New("not configured")

type Bot struct {
	cfg    config.Config
	gemini *genai.GenerativeModel
	http   *http.Client
}

func New(ctx context.Context, cfg config.Config) *Bot {
	bot := &Bot{cfg: cfg, http: &http.Client{Timeout: 5 * time.Second}}

	if cfg.GeminiKey != "" {
		client, err := genai.NewClient(ctx, option.WithAPIKey(cfg.GeminiKey))
		if err != nil {
			log.Printf("gemini disabled: %v", err)
		} else {
			bot.gemini = client.GenerativeModel(cfg.GeminiModel)
		}
	}
	if info, err := os.Stat(cfg.DialogflowCreds); err != nil || !info.Mode().IsRegular() {
		bot.cfg.DialogflowProject = ""
	}
	if cfg.WebhookSecret == "" {
		log.Print("WEBHOOK_SECRET is not set, /api/hook accepts anyone")
	}
	return bot
}

func (b *Bot) EnsureUser() error {
	exists, err := database.UserExists(Username)
	if err != nil || exists {
		return err
	}
	user := models.User{Username: Username}
	if err := user.SetPassword(b.cfg.BotPassword); err != nil {
		return err
	}
	if err := database.CreateUser(&user); err != nil && !errors.Is(err, database.ErrDuplicate) {
		return err
	}
	return nil
}

// Reply asks Dialogflow first since it routes weather and news, and falls back
// to Gemini directly.
func (b *Bot) Reply(ctx context.Context, text, sessionID string) string {
	reply, err := b.detectIntent(ctx, sessionID, text)
	if err == nil {
		return reply
	}
	if !errors.Is(err, errNotConfigured) {
		log.Printf("dialogflow: %v", err)
	}
	if reply, err = b.askGemini(ctx, text); err == nil {
		return reply
	}
	if !errors.Is(err, errNotConfigured) {
		log.Printf("gemini: %v", err)
	}
	return unavailable
}
