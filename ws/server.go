package ws

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"sync"
	"time"

	"github.com/ashuthe1/streamx/auth"
	"github.com/ashuthe1/streamx/chatbot"
	"github.com/ashuthe1/streamx/config"
	"github.com/ashuthe1/streamx/database"
	"github.com/ashuthe1/streamx/events"
	"github.com/ashuthe1/streamx/handler"
	"github.com/ashuthe1/streamx/kafka"
	"github.com/ashuthe1/streamx/models"
	"github.com/ashuthe1/streamx/presence"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/websocket/v2"
	"github.com/google/uuid"
)

type Server struct {
	cfg      config.Config
	bus      *events.Bus
	producer *kafka.Producer
	presence *presence.Service
	bot      *chatbot.Bot

	mu      sync.RWMutex
	clients map[string]map[*client]struct{}
}

type inbound struct {
	Type     string            `json:"type"`
	Token    string            `json:"token"`
	Chat     *models.Chat      `json:"chat"`
	SelfCopy *models.MyMessage `json:"self_copy"`
}

func New(cfg config.Config, bus *events.Bus, producer *kafka.Producer, presence *presence.Service, bot *chatbot.Bot) *Server {
	return &Server{
		cfg: cfg, bus: bus, producer: producer, presence: presence, bot: bot,
		clients: map[string]map[*client]struct{}{},
	}
}

func (s *Server) App(health fiber.Handler) *fiber.App {
	app := fiber.New(fiber.Config{ErrorHandler: handler.ErrorHandler, DisableStartupMessage: true})
	app.Get("/api/health", health)
	app.Get("/", websocket.New(s.serve, websocket.Config{Origins: s.cfg.AllowedOrigins}))
	return app
}

func (s *Server) serve(conn *websocket.Conn) {
	conn.SetReadLimit(maxFrameSize)
	username, err := authenticate(conn)
	if err != nil {
		conn.WriteControl(websocket.CloseMessage,
			websocket.FormatCloseMessage(websocket.ClosePolicyViolation, "unauthenticated"),
			time.Now().Add(writeTimeout))
		return
	}

	c := &client{
		id: uuid.NewString(), username: username, conn: conn,
		send: make(chan []byte, sendBuffer), done: make(chan struct{}),
	}
	s.add(c)
	s.joined(c)

	var writer sync.WaitGroup
	writer.Add(1)
	go func() {
		defer writer.Done()
		c.writeLoop(func(ctx context.Context) error { return s.presence.Refresh(ctx, c.username, c.id) })
	}()

	c.pushJSON("ready", fiber.Map{"username": username, "server": s.cfg.ServerName})
	s.readLoop(c)

	c.close()
	writer.Wait()
	s.remove(c)
	s.left(c)
}

func authenticate(conn *websocket.Conn) (string, error) {
	conn.SetReadDeadline(time.Now().Add(authTimeout))
	var msg inbound
	if err := conn.ReadJSON(&msg); err != nil {
		return "", err
	}
	if msg.Type != "bootup" {
		return "", errors.New("expected bootup")
	}
	return auth.ParseSocket(msg.Token)
}

func (s *Server) readLoop(c *client) {
	extend := func(string) error { return c.conn.SetReadDeadline(time.Now().Add(pongTimeout)) }
	extend("")
	c.conn.SetPongHandler(extend)
	for {
		_, payload, err := c.conn.ReadMessage()
		if err != nil {
			return
		}
		var msg inbound
		if err := json.Unmarshal(payload, &msg); err != nil {
			c.pushJSON("error", fiber.Map{"message": "invalid json"})
			continue
		}
		switch msg.Type {
		case "message":
			if err := s.handleChat(c, msg); err != nil {
				uid := ""
				if msg.Chat != nil {
					uid = msg.Chat.Uid
				}
				c.pushJSON("error", fiber.Map{"uid": uid, "message": err.Error()})
			}
		case "watch":
			if !s.bus.TraceEnabled() {
				c.pushJSON("error", fiber.Map{"message": "tracing is disabled on this server"})
				continue
			}
			c.watching.Store(true)
		default:
			c.pushJSON("error", fiber.Map{"message": "unknown message type"})
		}
	}
}

func (s *Server) handleChat(c *client, msg inbound) error {
	chat := msg.Chat
	if chat == nil || chat.To == "" {
		return errors.New("recipient is required")
	}
	if _, err := uuid.Parse(chat.Uid); err != nil {
		return errors.New("uid must be a uuid")
	}
	toBot := chat.To == chatbot.Username
	encrypted := len(chat.EncryptedMessage) > 0 && len(chat.EncapsulatedKey) > 0 && len(chat.IV) > 0
	if toBot && strings.TrimSpace(chat.Msg) == "" {
		return errors.New("message is empty")
	}
	if !toBot && (!encrypted || chat.Msg != "") {
		return errors.New("messages to users must be end-to-end encrypted")
	}
	if toBot && c.botBusy.Load() {
		return errors.New("ChatBot is still answering your last message")
	}
	exists, err := database.UserExists(chat.To)
	if err != nil {
		log.Printf("look up %s: %v", chat.To, err)
		return errors.New("could not send, try again")
	}
	if !exists {
		return errors.New("recipient does not exist")
	}

	chat.Id = 0
	chat.From = c.username
	chat.Timestamp = time.Now().UnixMilli()
	event := models.ChatEvent{Chat: chat}
	if own := msg.SelfCopy; own != nil {
		own.Id, own.Uid, own.From, own.To, own.Timestamp = 0, chat.Uid, chat.From, chat.To, chat.Timestamp
		event.SelfCopy = own
	}

	detail := "plain text for the bot"
	if encrypted {
		detail = fmt.Sprintf("%d bytes of ciphertext", len(chat.EncryptedMessage))
	}
	s.trace(chat, "received", detail)
	if err := s.dispatch(&event); err != nil {
		log.Printf("dispatch %s: %v", chat.Uid, err)
		return errors.New("could not send, try again")
	}
	c.pushJSON("ack", fiber.Map{"uid": chat.Uid, "timestamp": chat.Timestamp})

	if toBot {
		c.botBusy.Store(true)
		go func() {
			defer c.botBusy.Store(false)
			s.answer(chat, c.id)
		}()
	}
	return nil
}

func (s *Server) answer(question *models.Chat, sessionID string) {
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	reply := &models.Chat{
		Uid:  uuid.NewString(),
		From: chatbot.Username,
		To:   question.From,
		Msg:  s.bot.Reply(ctx, question.Msg, sessionID),
	}
	reply.Timestamp = time.Now().UnixMilli()
	s.trace(reply, "received", "generated by the bot")
	if err := s.dispatch(&models.ChatEvent{Chat: reply}); err != nil {
		log.Printf("dispatch bot reply: %v", err)
	}
}

// dispatch succeeds once Kafka has the event. Live delivery is best effort,
// since an undelivered message still shows up in history.
func (s *Server) dispatch(event *models.ChatEvent) error {
	chat := event.Chat
	partition, offset, err := s.producer.Send(kafka.ChatTopic, chat.From+"|"+chat.To, event)
	if err != nil {
		return err
	}
	s.trace(chat, "kafka", fmt.Sprintf("partition %d offset %d", partition, offset))

	if chat.To != chatbot.Username {
		if err := s.bus.Publish(events.TypeChat, chat.To, chat); err != nil {
			log.Printf("publish chat: %v", err)
		} else {
			s.trace(chat, "redis", "fanned out to all servers")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		if online, err := s.presence.Online(ctx, chat.To); err == nil && !online[chat.To] {
			s.trace(chat, "offline", "recipient will read it from history")
		}
	}
	if event.SelfCopy != nil {
		if err := s.bus.Publish(events.TypeSelfCopy, chat.From, event.SelfCopy); err != nil {
			log.Printf("publish self copy: %v", err)
		}
	}
	return nil
}

// Deliver pushes an event from Redis to the matching clients on this server.
func (s *Server) Deliver(event events.Event) {
	frame, err := json.Marshal(map[string]interface{}{"type": event.Type, "data": event.Data})
	if err != nil {
		log.Printf("encode %s: %v", event.Type, err)
		return
	}

	delivered := 0
	for _, c := range s.targets(event) {
		if c.push(frame) {
			delivered++
		}
	}
	if event.Type == events.TypeChat && delivered > 0 {
		var chat models.Chat
		if json.Unmarshal(event.Data, &chat) == nil {
			s.trace(&chat, "delivered", fmt.Sprintf("open connections: %d", delivered))
		}
	}
}

func (s *Server) targets(event events.Event) []*client {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var out []*client
	if event.To != "" {
		for c := range s.clients[event.To] {
			out = append(out, c)
		}
		return out
	}
	for _, conns := range s.clients {
		for c := range conns {
			if event.Type != events.TypeTrace || c.watching.Load() {
				out = append(out, c)
			}
		}
	}
	return out
}

func (s *Server) trace(chat *models.Chat, stage, detail string) {
	s.bus.Trace(events.Trace{Uid: chat.Uid, Stage: stage, From: chat.From, To: chat.To, Detail: detail})
}

func (s *Server) add(c *client) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.clients[c.username] == nil {
		s.clients[c.username] = map[*client]struct{}{}
	}
	s.clients[c.username][c] = struct{}{}
}

func (s *Server) remove(c *client) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.clients[c.username], c)
	if len(s.clients[c.username]) == 0 {
		delete(s.clients, c.username)
	}
}

func (s *Server) joined(c *client) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	first, err := s.presence.Join(ctx, c.username, c.id)
	if err != nil {
		log.Printf("join presence: %v", err)
	}
	if first {
		s.announce(c.username, true)
	}
}

func (s *Server) left(c *client) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	last, err := s.presence.Leave(ctx, c.username, c.id)
	if err != nil {
		log.Printf("leave presence: %v", err)
	}
	if last {
		s.announce(c.username, false)
	}
}

func (s *Server) announce(username string, online bool) {
	now := time.Now().Unix()
	action := "offline"
	if online {
		action = "online"
	}
	if err := s.bus.Publish(events.TypePresence, "", fiber.Map{
		"username": username, "online": online, "last_activity": now,
	}); err != nil {
		log.Printf("publish presence: %v", err)
	}
	if err := database.TouchUser(username, now); err != nil {
		log.Printf("touch user: %v", err)
	}
	if _, _, err := s.producer.Send(kafka.ActivityTopic, username, models.ActivityEvent{
		Type: "activity", Username: username, Action: action, Timestamp: now,
		Details: fmt.Sprintf("%s is %s via %s", username, action, s.cfg.ServerName),
	}); err != nil {
		log.Printf("produce activity: %v", err)
	}
}

// CloseAll disconnects everyone and waits briefly for their cleanup, so
// presence is right before Redis and Kafka go away.
func (s *Server) CloseAll() {
	s.mu.RLock()
	for _, conns := range s.clients {
		for c := range conns {
			c.close()
		}
	}
	s.mu.RUnlock()

	for deadline := time.Now().Add(3 * time.Second); time.Now().Before(deadline); time.Sleep(50 * time.Millisecond) {
		s.mu.RLock()
		remaining := len(s.clients)
		s.mu.RUnlock()
		if remaining == 0 {
			return
		}
	}
}
