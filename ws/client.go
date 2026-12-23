package ws

import (
	"context"
	"encoding/json"
	"log"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gofiber/websocket/v2"
)

const (
	maxFrameSize = 256 << 10
	sendBuffer   = 512
	writeTimeout = 10 * time.Second
	pingInterval = 20 * time.Second
	pongTimeout  = 50 * time.Second
	authTimeout  = 10 * time.Second
)

type client struct {
	id       string
	username string
	conn     *websocket.Conn
	send     chan []byte
	watching atomic.Bool
	botBusy  atomic.Bool

	done      chan struct{}
	closeOnce sync.Once
}

func (c *client) close() {
	c.closeOnce.Do(func() {
		close(c.done)
		c.conn.Close()
	})
}

// push never blocks. A client too slow to drain its buffer is dropped and
// catches up from history when it reconnects.
func (c *client) push(frame []byte) bool {
	select {
	case <-c.done:
		return false
	default:
	}
	select {
	case c.send <- frame:
		return true
	default:
		log.Printf("dropping slow client %s", c.username)
		c.close()
		return false
	}
}

func (c *client) pushJSON(eventType string, data interface{}) {
	frame, err := json.Marshal(map[string]interface{}{"type": eventType, "data": data})
	if err != nil {
		log.Printf("encode %s: %v", eventType, err)
		return
	}
	c.push(frame)
}

// writeLoop is the only writer, as websocket connections allow just one.
func (c *client) writeLoop(refresh func(context.Context) error) {
	defer c.close()
	ticker := time.NewTicker(pingInterval)
	defer ticker.Stop()
	for {
		select {
		case <-c.done:
			return
		case frame := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(writeTimeout))
			if c.conn.WriteMessage(websocket.TextMessage, frame) != nil {
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(writeTimeout))
			if c.conn.WriteMessage(websocket.PingMessage, nil) != nil {
				return
			}
			ctx, cancel := context.WithTimeout(context.Background(), writeTimeout)
			if err := refresh(ctx); err != nil {
				log.Printf("refresh presence of %s: %v", c.username, err)
			}
			cancel()
		}
	}
}
