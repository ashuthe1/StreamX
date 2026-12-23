package chatbot

import (
	"context"
	"errors"
	"time"

	"github.com/google/generative-ai-go/genai"
)

func (b *Bot) askGemini(ctx context.Context, prompt string) (string, error) {
	if b.gemini == nil {
		return "", errNotConfigured
	}
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()

	res, err := b.gemini.GenerateContent(ctx, genai.Text(prompt+"\nAnswer in less than 30 words."))
	if err != nil {
		return "", err
	}
	for _, candidate := range res.Candidates {
		if candidate.Content == nil {
			continue
		}
		for _, part := range candidate.Content.Parts {
			if text, ok := part.(genai.Text); ok && text != "" {
				return string(text), nil
			}
		}
	}
	return "", errors.New("empty response")
}
