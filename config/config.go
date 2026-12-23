package config

import (
	"log"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	ServerName     string
	HTTPPort       string
	WSPort         string
	DSN            string
	RedisAddr      string
	KafkaBrokers   []string
	JWTSecret      string
	CookieSecure   bool
	AllowedOrigins []string
	TraceEnabled   bool

	S3Bucket  string
	AWSRegion string
	UploadDir string

	BotPassword       string
	DialogflowProject string
	DialogflowCreds   string
	GeminiKey         string
	GeminiModel       string
	NewsKey           string
	WeatherKey        string
	WebhookSecret     string
}

func Load() Config {
	if err := godotenv.Load(); err != nil && !os.IsNotExist(err) {
		log.Fatalf("reading .env: %v", err)
	}

	return Config{
		ServerName:     get("SERVER_NAME", "local"),
		HTTPPort:       get("HTTP_PORT", "3000"),
		WSPort:         get("WS_PORT", "3001"),
		DSN:            must("DSN"),
		RedisAddr:      get("REDIS_ADDR", "localhost:6379"),
		KafkaBrokers:   list("KAFKA_ADDR", "localhost:9092"),
		JWTSecret:      must("JWT_SECRET"),
		CookieSecure:   os.Getenv("COOKIE_SECURE") == "true",
		AllowedOrigins: list("ALLOWED_ORIGINS", "http://localhost:4000"),
		TraceEnabled:   os.Getenv("TRACE_ENABLED") == "true",

		S3Bucket:  os.Getenv("S3_BUCKET_NAME"),
		AWSRegion: os.Getenv("AWS_REGION"),
		UploadDir: get("UPLOAD_DIR", "uploads"),

		BotPassword:       os.Getenv("BOT_PASSWORD"),
		DialogflowProject: os.Getenv("DIALOGFLOW_PROJECT_ID"),
		DialogflowCreds:   os.Getenv("CREDENTIAL_FILE_PATH"),
		GeminiKey:         os.Getenv("GEMINI_API_KEY"),
		GeminiModel:       get("GEMINI_MODEL", "gemini-flash-latest"),
		NewsKey:           os.Getenv("NEWSAPI_API_KEY"),
		WeatherKey:        os.Getenv("WEATHER_API_KEY"),
		WebhookSecret:     os.Getenv("WEBHOOK_SECRET"),
	}
}

func get(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func must(key string) string {
	v := os.Getenv(key)
	if v == "" {
		log.Fatalf("%s is required, see .env.example", key)
	}
	return v
}

func list(key, fallback string) []string {
	var out []string
	for _, item := range strings.Split(get(key, fallback), ",") {
		if item = strings.TrimSpace(item); item != "" {
			out = append(out, item)
		}
	}
	return out
}
