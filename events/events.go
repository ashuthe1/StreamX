package events

import (
	"context"
	"encoding/json"
	"log"
	"time"

	"github.com/redis/go-redis/v9"
)

const channel = "streamx_events"

const (
	TypeChat     = "chat"
	TypeSelfCopy = "self_copy"
	TypeActivity = "activity"
	TypePresence = "presence"
	TypeTrace    = "trace"
)

// Event is fanned out to every server over Redis. An empty To means everyone.
type Event struct {
	Type string          `json:"type"`
	To   string          `json:"to,omitempty"`
	Data json.RawMessage `json:"data"`
}

type Trace struct {
	Uid    string `json:"uid"`
	Stage  string `json:"stage"`
	Server string `json:"server"`
	From   string `json:"from,omitempty"`
	To     string `json:"to,omitempty"`
	Detail string `json:"detail,omitempty"`
	At     int64  `json:"at"`
}

type Bus struct {
	rdb          *redis.Client
	server       string
	traceEnabled bool
}

func NewBus(rdb *redis.Client, server string, traceEnabled bool) *Bus {
	return &Bus{rdb: rdb, server: server, traceEnabled: traceEnabled}
}

func (b *Bus) Publish(eventType, to string, data interface{}) error {
	raw, err := json.Marshal(data)
	if err != nil {
		return err
	}
	payload, err := json.Marshal(Event{Type: eventType, To: to, Data: raw})
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return b.rdb.Publish(ctx, channel, payload).Err()
}

func (b *Bus) TraceEnabled() bool { return b.traceEnabled }

func (b *Bus) Trace(t Trace) {
	if !b.traceEnabled {
		return
	}
	t.Server = b.server
	t.At = time.Now().UnixMilli()
	if err := b.Publish(TypeTrace, "", t); err != nil {
		log.Printf("publish trace: %v", err)
	}
}

func (b *Bus) Subscribe(ctx context.Context, handle func(Event)) error {
	sub := b.rdb.Subscribe(ctx, channel)
	if _, err := sub.Receive(ctx); err != nil {
		sub.Close()
		return err
	}
	go func() {
		defer sub.Close()
		messages := sub.Channel(redis.WithChannelSize(1000))
		for {
			select {
			case <-ctx.Done():
				return
			case msg, ok := <-messages:
				if !ok {
					return
				}
				var event Event
				if err := json.Unmarshal([]byte(msg.Payload), &event); err != nil {
					log.Printf("bad event on redis: %v", err)
					continue
				}
				handle(event)
			}
		}
	}()
	return nil
}
