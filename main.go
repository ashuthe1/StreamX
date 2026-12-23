package main

import (
	"context"
	"log"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"github.com/ashuthe1/streamx/auth"
	"github.com/ashuthe1/streamx/chatbot"
	"github.com/ashuthe1/streamx/config"
	"github.com/ashuthe1/streamx/database"
	"github.com/ashuthe1/streamx/events"
	"github.com/ashuthe1/streamx/handler"
	"github.com/ashuthe1/streamx/httpserver"
	"github.com/ashuthe1/streamx/kafka"
	"github.com/ashuthe1/streamx/presence"
	"github.com/ashuthe1/streamx/storage"
	"github.com/ashuthe1/streamx/ws"
	"github.com/redis/go-redis/v9"
)

func main() {
	cfg := config.Load()
	auth.Init(cfg.JWTSecret)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	if err := database.Connect(cfg.DSN); err != nil {
		log.Fatal(err)
	}
	rdb := redis.NewClient(&redis.Options{Addr: cfg.RedisAddr})
	defer rdb.Close()
	if err := rdb.Ping(ctx).Err(); err != nil {
		log.Fatalf("connect to redis: %v", err)
	}
	producer, err := kafka.Connect(cfg.KafkaBrokers)
	if err != nil {
		log.Fatal(err)
	}
	defer producer.Close()
	files, err := storage.New(cfg.S3Bucket, cfg.AWSRegion, cfg.UploadDir)
	if err != nil {
		log.Fatalf("set up file storage: %v", err)
	}
	bot := chatbot.New(ctx, cfg)
	if err := bot.EnsureUser(); err != nil {
		log.Fatalf("create chatbot user: %v", err)
	}

	bus := events.NewBus(rdb, cfg.ServerName, cfg.TraceEnabled)
	online := presence.New(rdb)
	h := handler.New(cfg, online, files)
	sockets := ws.New(cfg, bus, producer, online, bot)
	httpApp := httpserver.New(cfg, h, bot)
	wsApp := sockets.App(h.Health)

	// Cancelled after the sockets close so their last events still get through.
	background, cancel := context.WithCancel(context.Background())
	defer cancel()
	if err := bus.Subscribe(background, sockets.Deliver); err != nil {
		log.Fatalf("subscribe to redis: %v", err)
	}

	var consumer sync.WaitGroup
	consumer.Add(1)
	go func() {
		defer consumer.Done()
		if err := kafka.NewConsumer(producer, bus).Run(background, cfg.KafkaBrokers); err != nil {
			log.Printf("kafka consumer: %v", err)
			stop()
		}
	}()
	go func() {
		if err := httpApp.Listen(":" + cfg.HTTPPort); err != nil {
			log.Printf("http server: %v", err)
			stop()
		}
	}()
	go func() {
		if err := wsApp.Listen(":" + cfg.WSPort); err != nil {
			log.Printf("ws server: %v", err)
			stop()
		}
	}()
	log.Printf("%s: http on :%s, ws on :%s", cfg.ServerName, cfg.HTTPPort, cfg.WSPort)

	<-ctx.Done()
	log.Print("shutting down")
	httpApp.ShutdownWithTimeout(5 * time.Second)
	sockets.CloseAll()
	wsApp.ShutdownWithTimeout(2 * time.Second)
	cancel()
	consumer.Wait()
}
