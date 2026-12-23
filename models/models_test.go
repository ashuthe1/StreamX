package models

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestPassword(t *testing.T) {
	var u User
	if err := u.SetPassword("secret1"); err != nil {
		t.Fatal(err)
	}
	if u.ComparePassword("secret1") != nil {
		t.Error("correct password was rejected")
	}
	if u.ComparePassword("wrong") == nil {
		t.Error("wrong password was accepted")
	}
	if u.SetPassword(strings.Repeat("x", 73)) == nil {
		t.Error("bcrypt truncates past 72 bytes, expected an error")
	}
}

func TestUserJSONHasNoSecrets(t *testing.T) {
	out, err := json.Marshal(User{Id: 7, Username: "alice", HashedPassword: []byte("hash"), PublicKey: []byte("key")})
	if err != nil {
		t.Fatal(err)
	}
	if got, want := string(out), `{"username":"alice","last_activity":0}`; got != want {
		t.Errorf("got %s, want %s", got, want)
	}
}
