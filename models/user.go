package models

import "golang.org/x/crypto/bcrypt"

type User struct {
	Id             uint   `json:"-"`
	Username       string `json:"username" gorm:"uniqueIndex"`
	LastActivity   int64  `json:"last_activity"`
	HashedPassword []byte `json:"-"`
	PublicKey      []byte `json:"-"`
}

func (u *User) SetPassword(password string) error {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	u.HashedPassword = hash
	return nil
}

func (u *User) ComparePassword(password string) error {
	return bcrypt.CompareHashAndPassword(u.HashedPassword, []byte(password))
}
