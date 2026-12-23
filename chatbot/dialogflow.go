package chatbot

import (
	"context"
	"errors"
	"fmt"
	"time"

	dialogflow "cloud.google.com/go/dialogflow/apiv2"
	"cloud.google.com/go/dialogflow/apiv2/dialogflowpb"
	"google.golang.org/api/option"
)

func (b *Bot) detectIntent(ctx context.Context, sessionID, text string) (string, error) {
	if b.cfg.DialogflowProject == "" {
		return "", errNotConfigured
	}
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()

	client, err := dialogflow.NewSessionsClient(ctx, option.WithCredentialsFile(b.cfg.DialogflowCreds))
	if err != nil {
		return "", err
	}
	defer client.Close()

	res, err := client.DetectIntent(ctx, &dialogflowpb.DetectIntentRequest{
		Session: fmt.Sprintf("projects/%s/agent/sessions/%s", b.cfg.DialogflowProject, sessionID),
		QueryInput: &dialogflowpb.QueryInput{
			Input: &dialogflowpb.QueryInput_Text{
				Text: &dialogflowpb.TextInput{Text: text, LanguageCode: "en"},
			},
		},
	})
	if err != nil {
		return "", err
	}
	for _, msg := range res.GetQueryResult().GetFulfillmentMessages() {
		for _, line := range msg.GetText().GetText() {
			if line != "" {
				return line, nil
			}
		}
	}
	return "", errors.New("empty response")
}
