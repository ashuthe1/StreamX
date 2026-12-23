package chatbot

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"

	"github.com/gofiber/fiber/v2"
)

type webhookRequest struct {
	QueryResult struct {
		QueryText  string `json:"queryText"`
		Parameters struct {
			City    string `json:"city"`
			Country struct {
				Alpha2 string `json:"alpha-2"`
			} `json:"geo-country-code"`
		} `json:"parameters"`
		Intent struct {
			DisplayName string `json:"displayName"`
		} `json:"intent"`
	} `json:"queryResult"`
}

// Webhook fulfils Dialogflow intents. Dialogflow drops non-200 responses, so
// failures are answered as text.
func (b *Bot) Webhook(c *fiber.Ctx) error {
	if want := b.cfg.WebhookSecret; want != "" &&
		subtle.ConstantTimeCompare([]byte(c.Get("X-Webhook-Secret")), []byte(want)) != 1 {
		return fiber.NewError(fiber.StatusUnauthorized, "invalid webhook secret")
	}

	var req webhookRequest
	if err := c.BodyParser(&req); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
	}
	query := req.QueryResult

	var reply string
	var err error
	switch query.Intent.DisplayName {
	case "get-country-news":
		reply, err = b.news(c.Context(), query.Parameters.Country.Alpha2)
	case "get-weather":
		reply, err = b.weather(c.Context(), query.Parameters.City, query.QueryText)
	case "Default Fallback Intent":
		reply, err = b.askGemini(c.Context(), query.QueryText)
	default:
		return fiber.NewError(fiber.StatusBadRequest, "unknown intent")
	}
	if err != nil {
		log.Printf("webhook %q: %v", query.Intent.DisplayName, err)
		reply = unavailable
	}
	return c.JSON(fiber.Map{
		"fulfillmentMessages": []fiber.Map{{"text": fiber.Map{"text": []string{reply}}}},
	})
}

func (b *Bot) weather(ctx context.Context, city, question string) (string, error) {
	if city == "" {
		return "Which city would you like the weather for?", nil
	}
	var data map[string]interface{}
	err := b.getJSON(ctx, "https://api.openweathermap.org/data/2.5/weather", url.Values{
		"q": {city}, "appid": {b.cfg.WeatherKey}, "units": {"metric"},
	}, &data)
	if err != nil {
		return "", err
	}
	return b.askGemini(ctx, fmt.Sprintf("Answer the weather question using the data.\nQuestion: %s\nData: %v", question, data))
}

func (b *Bot) news(ctx context.Context, country string) (string, error) {
	if country == "" {
		return "Which country would you like the news for?", nil
	}
	var data struct {
		Articles []struct {
			Title       string `json:"title"`
			Description string `json:"description"`
		} `json:"articles"`
	}
	err := b.getJSON(ctx, "https://newsapi.org/v2/top-headlines", url.Values{
		"country": {country}, "apiKey": {b.cfg.NewsKey},
	}, &data)
	if err != nil {
		return "", err
	}
	if len(data.Articles) == 0 {
		return "Sorry, I couldn't find any news for that country.", nil
	}
	articles, err := json.Marshal(data.Articles)
	if err != nil {
		return "", err
	}
	return b.askGemini(ctx, fmt.Sprintf("Summarise the news for country code %s.\nData: %s", country, articles))
}

func (b *Bot) getJSON(ctx context.Context, endpoint string, params url.Values, out interface{}) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint+"?"+params.Encode(), nil)
	if err != nil {
		return err
	}
	res, err := b.http.Do(req)
	if err != nil {
		// url.Error prints the full URL, which would put the API key in the logs.
		var urlErr *url.Error
		if errors.As(err, &urlErr) {
			err = urlErr.Err
		}
		return fmt.Errorf("%s: %w", endpoint, err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("%s: %s", endpoint, res.Status)
	}
	return json.NewDecoder(res.Body).Decode(out)
}
