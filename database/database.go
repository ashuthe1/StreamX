package database

import (
	"fmt"
	"log"
	"time"

	"github.com/ashuthe1/streamx/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

const migrationLock = 7283401

var db *gorm.DB

func Connect(dsn string) error {
	var err error
	delay := time.Second
	for attempt := 1; attempt <= 7; attempt++ {
		db, err = gorm.Open(postgres.Open(dsn), &gorm.Config{
			Logger:         logger.Default.LogMode(logger.Silent),
			TranslateError: true,
		})
		if err == nil {
			return migrate()
		}
		log.Printf("postgres attempt %d failed: %v", attempt, err)
		time.Sleep(delay)
		delay *= 2
	}
	return fmt.Errorf("connect to postgres: %w", err)
}

// Every replica migrates on boot, so the lock keeps them from racing.
func migrate() error {
	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(?)", migrationLock).Error; err != nil {
			return err
		}
		return tx.AutoMigrate(&models.User{}, &models.Chat{}, &models.MyMessage{}, &models.ActivityEvent{})
	})
}

func Ping() error {
	conn, err := db.DB()
	if err != nil {
		return err
	}
	return conn.Ping()
}
