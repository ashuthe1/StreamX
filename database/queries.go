package database

import (
	"errors"
	"sort"

	"github.com/ashuthe1/streamx/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	ErrNotFound  = gorm.ErrRecordNotFound
	ErrDuplicate = gorm.ErrDuplicatedKey
)

func CreateUser(user *models.User) error { return db.Create(user).Error }

func FindUser(username string) (*models.User, error) {
	var user models.User
	if err := db.Where("username = ?", username).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func UserExists(username string) (bool, error) {
	_, err := FindUser(username)
	if errors.Is(err, ErrNotFound) {
		return false, nil
	}
	return err == nil, err
}

func ListUsers() ([]models.User, error) {
	var users []models.User
	err := db.Select("username", "last_activity").Order("username").Find(&users).Error
	return users, err
}

func SetPublicKey(username string, key []byte) error {
	return db.Model(&models.User{}).Where("username = ?", username).Update("public_key", key).Error
}

func TouchUser(username string, at int64) error {
	return db.Model(&models.User{}).Where("username = ?", username).Update("last_activity", at).Error
}

// SaveChat is idempotent on uid because Kafka may deliver an event twice.
func SaveChat(event *models.ChatEvent) error {
	return db.Transaction(func(tx *gorm.DB) error {
		ignoreDuplicates := clause.OnConflict{DoNothing: true}
		if err := tx.Clauses(ignoreDuplicates).Create(event.Chat).Error; err != nil {
			return err
		}
		if event.SelfCopy == nil {
			return nil
		}
		return tx.Clauses(ignoreDuplicates).Create(event.SelfCopy).Error
	})
}

// Conversation returns what `me` can read: their own copies of what they sent
// plus everything `peer` sent them.
func Conversation(me, peer string) ([]models.Chat, error) {
	var sent []models.MyMessage
	if err := db.Where(`"from" = ? AND "to" = ?`, me, peer).Order("id").Find(&sent).Error; err != nil {
		return nil, err
	}
	chats := []models.Chat{}
	if me != peer {
		if err := db.Where(`"from" = ? AND "to" = ?`, peer, me).Order("id").Find(&chats).Error; err != nil {
			return nil, err
		}
	}
	for _, m := range sent {
		chats = append(chats, models.Chat(m))
	}
	sort.SliceStable(chats, func(i, j int) bool { return chats[i].Timestamp < chats[j].Timestamp })
	return chats, nil
}

func SaveActivity(activity *models.ActivityEvent) error { return db.Create(activity).Error }

func RecentActivities(limit int) ([]models.ActivityEvent, error) {
	activities := []models.ActivityEvent{}
	err := db.Order("timestamp desc, id desc").Limit(limit).Find(&activities).Error
	return activities, err
}
