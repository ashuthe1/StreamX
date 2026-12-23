package kafka

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/IBM/sarama"
	"github.com/ashuthe1/streamx/database"
	"github.com/ashuthe1/streamx/events"
	"github.com/ashuthe1/streamx/models"
)

const (
	groupID     = "user_event_group"
	maxAttempts = 5
)

type Consumer struct {
	producer *Producer
	bus      *events.Bus
}

func NewConsumer(producer *Producer, bus *events.Bus) *Consumer {
	return &Consumer{producer: producer, bus: bus}
}

func (c *Consumer) Run(ctx context.Context, brokers []string) error {
	group, err := sarama.NewConsumerGroup(brokers, groupID, newConfig())
	if err != nil {
		return err
	}
	defer group.Close()

	for ctx.Err() == nil {
		err := group.Consume(ctx, []string{ChatTopic, ActivityTopic}, c)
		if errors.Is(err, sarama.ErrClosedConsumerGroup) {
			return err
		}
		if err != nil {
			log.Printf("kafka consume: %v", err)
			wait(ctx, 2*time.Second)
		}
	}
	return nil
}

func (c *Consumer) Setup(sarama.ConsumerGroupSession) error   { return nil }
func (c *Consumer) Cleanup(sarama.ConsumerGroupSession) error { return nil }

func (c *Consumer) ConsumeClaim(sess sarama.ConsumerGroupSession, claim sarama.ConsumerGroupClaim) error {
	for {
		select {
		case <-sess.Context().Done():
			return nil
		case msg, ok := <-claim.Messages():
			if !ok {
				return nil
			}
			if err := c.process(sess.Context(), msg); err != nil {
				return err
			}
			sess.MarkMessage(msg, "")
		}
	}
}

// process retries, then parks the event on the dead letter topic so one bad
// event cannot block its partition. An error means the event must be redelivered.
func (c *Consumer) process(ctx context.Context, msg *sarama.ConsumerMessage) error {
	var err error
	for attempt := 1; attempt <= maxAttempts; attempt++ {
		if err = c.handle(msg); err == nil {
			return nil
		}
		log.Printf("%s/%d@%d attempt %d: %v", msg.Topic, msg.Partition, msg.Offset, attempt, err)
		if !wait(ctx, time.Duration(attempt)*500*time.Millisecond) {
			return ctx.Err()
		}
	}
	_, _, err = c.producer.sendRaw(DeadLetterTopic, msg.Key, msg.Value)
	return err
}

func (c *Consumer) handle(msg *sarama.ConsumerMessage) error {
	switch msg.Topic {
	case ChatTopic:
		var event models.ChatEvent
		if err := json.Unmarshal(msg.Value, &event); err != nil {
			return err
		}
		if event.Chat == nil {
			return errors.New("chat event without a chat")
		}
		if err := database.SaveChat(&event); err != nil {
			return err
		}
		c.bus.Trace(events.Trace{
			Uid: event.Chat.Uid, Stage: "persisted", From: event.Chat.From, To: event.Chat.To,
			Detail: fmt.Sprintf("postgres, from partition %d offset %d", msg.Partition, msg.Offset),
		})
	case ActivityTopic:
		var activity models.ActivityEvent
		if err := json.Unmarshal(msg.Value, &activity); err != nil {
			return err
		}
		if err := database.SaveActivity(&activity); err != nil {
			return err
		}
		if err := c.bus.Publish(events.TypeActivity, "", activity); err != nil {
			log.Printf("broadcast activity: %v", err)
		}
	}
	return nil
}

func wait(ctx context.Context, d time.Duration) bool {
	select {
	case <-ctx.Done():
		return false
	case <-time.After(d):
		return true
	}
}
