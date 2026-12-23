package models

type Chat struct {
	Id               uint   `json:"id"`
	Uid              string `json:"uid" gorm:"uniqueIndex"`
	From             string `json:"from" gorm:"index:idx_chats_pair"`
	To               string `json:"to" gorm:"index:idx_chats_pair;index:idx_chats_to"`
	Msg              string `json:"message,omitempty"`
	EncryptedMessage []byte `json:"encrypted_message,omitempty"`
	EncapsulatedKey  []byte `json:"encapsulated_key,omitempty"`
	IV               []byte `json:"iv,omitempty"`
	Timestamp        int64  `json:"timestamp,omitempty"`
}

// MyMessage is the sender's own copy of a chat, encrypted with the sender's
// public key because the recipient's copy is unreadable to them.
type MyMessage struct {
	Id               uint   `json:"id"`
	Uid              string `json:"uid" gorm:"uniqueIndex"`
	From             string `json:"from" gorm:"index:idx_my_messages_pair"`
	To               string `json:"to" gorm:"index:idx_my_messages_pair"`
	Msg              string `json:"message,omitempty"`
	EncryptedMessage []byte `json:"encrypted_message,omitempty"`
	EncapsulatedKey  []byte `json:"encapsulated_key,omitempty"`
	IV               []byte `json:"iv,omitempty"`
	Timestamp        int64  `json:"timestamp,omitempty"`
}

type ChatEvent struct {
	Chat     *Chat      `json:"chat"`
	SelfCopy *MyMessage `json:"self_copy,omitempty"`
}
