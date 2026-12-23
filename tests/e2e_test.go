//go:build e2e

package tests

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"testing"
	"time"

	"github.com/fasthttp/websocket"
	"github.com/google/uuid"
)

var (
	baseURL = env("BASE_URL", "http://localhost:3000/api")
	wsURL   = env("WS_URL", "ws://localhost:3001")
	origin  = env("ORIGIN", "http://localhost:4000")
)

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

type user struct{ name, token string }

type object = map[string]interface{}

func call(t *testing.T, method, path, token string, body interface{}) (int, object) {
	t.Helper()
	payload, _ := json.Marshal(body)
	req, err := http.NewRequest(method, baseURL+path, bytes.NewReader(payload))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	return send(t, req, token)
}

func send(t *testing.T, req *http.Request, token string) (int, object) {
	t.Helper()
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var out object
	json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func register(t *testing.T) user {
	t.Helper()
	name := "t-" + uuid.NewString()[:12]
	status, body := call(t, "POST", "/register", "", object{"username": name, "password": "secret1"})
	if status != 201 {
		t.Fatalf("register: %d %v", status, body)
	}
	return user{name, body["token"].(string)}
}

func dial(t *testing.T) *websocket.Conn {
	t.Helper()
	conn, _, err := websocket.DefaultDialer.Dial(wsURL, http.Header{"Origin": {origin}})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.Close() })
	return conn
}

func connect(t *testing.T, u user) *websocket.Conn {
	t.Helper()
	_, body := call(t, "GET", "/ws-token", u.token, nil)
	conn := dial(t)
	conn.WriteJSON(object{"type": "bootup", "token": body["token"]})
	next(t, conn, "ready")
	return conn
}

func next(t *testing.T, conn *websocket.Conn, eventType string) object {
	t.Helper()
	conn.SetReadDeadline(time.Now().Add(25 * time.Second))
	for {
		var event struct {
			Type string `json:"type"`
			Data object `json:"data"`
		}
		if err := conn.ReadJSON(&event); err != nil {
			t.Fatalf("waiting for %s: %v", eventType, err)
		}
		if event.Type == eventType {
			return event.Data
		}
	}
}

func encrypted(from, to string) object {
	blob := base64.StdEncoding.EncodeToString([]byte("opaque"))
	fields := func() object {
		return object{"encrypted_message": blob, "encapsulated_key": blob, "iv": blob}
	}
	chat := fields()
	chat["uid"], chat["to"], chat["from"] = uuid.NewString(), to, from
	return object{"type": "message", "chat": chat, "self_copy": fields()}
}

func history(t *testing.T, u user, with string, want int) []interface{} {
	t.Helper()
	var chats []interface{}
	for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(100 * time.Millisecond) {
		_, body := call(t, "GET", "/history?with="+with, u.token, nil)
		if chats, _ = body["chats"].([]interface{}); len(chats) >= want {
			break
		}
	}
	if len(chats) != want {
		t.Fatalf("history has %d messages, want %d", len(chats), want)
	}
	return chats
}

func TestRegisterAndLogin(t *testing.T) {
	t.Parallel()
	u := register(t)
	for _, tc := range []struct {
		name, path string
		body       object
		want       int
	}{
		{"duplicate", "/register", object{"username": u.name, "password": "secret1"}, 409},
		{"bot name", "/register", object{"username": "chatbot", "password": "secret1"}, 409},
		{"assistant name", "/register", object{"username": "Jarvis", "password": "secret1"}, 409},
		{"no username", "/register", object{"password": "secret1"}, 400},
		{"short password", "/register", object{"username": "someone", "password": "x"}, 400},
		{"bad characters", "/register", object{"username": "a b?c", "password": "secret1"}, 400},
		{"login", "/login", object{"username": u.name, "password": "secret1"}, 200},
		{"wrong password", "/login", object{"username": u.name, "password": "nope"}, 401},
		{"unknown user", "/login", object{"username": "nobody-here", "password": "secret1"}, 401},
	} {
		if got, body := call(t, "POST", tc.path, "", tc.body); got != tc.want {
			t.Errorf("%s: got %d %v, want %d", tc.name, got, body, tc.want)
		}
	}
}

func TestPrivateRoutesNeedASession(t *testing.T) {
	t.Parallel()
	for _, path := range []string{"/me", "/ws-token", "/contacts", "/history", "/public-key", "/files/x"} {
		if got, _ := call(t, "GET", path, "", nil); got != 401 {
			t.Errorf("%s: got %d", path, got)
		}
	}
}

func TestSocketRejectsBadTokens(t *testing.T) {
	t.Parallel()
	u := register(t)
	for name, token := range map[string]string{"none": "", "session token": u.token} {
		conn := dial(t)
		conn.WriteJSON(object{"type": "bootup", "user": u.name, "token": token})
		conn.SetReadDeadline(time.Now().Add(5 * time.Second))
		if _, _, err := conn.ReadMessage(); !websocket.IsCloseError(err, websocket.ClosePolicyViolation) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

func TestMessageIsDeliveredAndPersisted(t *testing.T) {
	t.Parallel()
	alice, bob, eve := register(t), register(t), register(t)
	a, b := connect(t, alice), connect(t, bob)

	msg := encrypted(eve.name, bob.name)
	uid := msg["chat"].(object)["uid"]
	if err := a.WriteJSON(msg); err != nil {
		t.Fatal(err)
	}
	if ack := next(t, a, "ack"); ack["uid"] != uid {
		t.Errorf("ack for %v, want %v", ack["uid"], uid)
	}
	got := next(t, b, "chat")
	if got["uid"] != uid {
		t.Errorf("received %v, want %v", got["uid"], uid)
	}
	if got["from"] != alice.name {
		t.Errorf("sender was spoofed as %v", got["from"])
	}

	history(t, alice, bob.name, 1)
	history(t, bob, alice.name, 1)
	history(t, eve, bob.name, 0)
}

func TestDuplicateMessageIsStoredOnce(t *testing.T) {
	t.Parallel()
	alice, bob := register(t), register(t)
	conn := connect(t, alice)
	first, second := encrypted("", bob.name), encrypted("", bob.name)
	for _, msg := range []object{first, first, second} {
		conn.WriteJSON(msg)
		next(t, conn, "ack")
	}
	history(t, bob, alice.name, 2)
}

func TestInvalidMessagesAreRefused(t *testing.T) {
	t.Parallel()
	alice, bob := register(t), register(t)
	conn := connect(t, alice)
	badUID := encrypted("", bob.name)
	badUID["chat"].(object)["uid"] = "1"
	for name, msg := range map[string]object{
		"plaintext":    {"type": "message", "chat": object{"uid": uuid.NewString(), "to": bob.name, "message": "hi"}},
		"unknown user": encrypted("", "nobody-here"),
		"bad uid":      badUID,
		"no chat":      {"type": "message"},
		"unknown type": {"type": "nope"},
	} {
		conn.WriteJSON(msg)
		if err := next(t, conn, "error"); err["message"] == "" {
			t.Errorf("%s: empty error", name)
		}
	}
}

func TestChatBotAnswersTheSender(t *testing.T) {
	t.Parallel()
	alice := register(t)
	history(t, alice, "ChatBot", 1)
	conn := connect(t, alice)
	conn.WriteJSON(object{"type": "message", "chat": object{"uid": uuid.NewString(), "to": "ChatBot", "message": "hello"}})
	reply := next(t, conn, "chat")
	if reply["from"] != "ChatBot" || reply["to"] != alice.name || reply["message"] == "" {
		t.Errorf("unexpected reply %v", reply)
	}
	history(t, alice, "ChatBot", 2)
}

func TestPresence(t *testing.T) {
	t.Parallel()
	alice, bob := register(t), register(t)
	online := func() bool {
		_, body := call(t, "GET", "/contacts", alice.token, nil)
		for _, c := range body["contacts"].([]interface{}) {
			if c.(object)["username"] == bob.name {
				return c.(object)["online"].(bool)
			}
		}
		t.Fatal("bob is missing from contacts")
		return false
	}
	eventually := func(want bool) {
		t.Helper()
		for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(50 * time.Millisecond) {
			if online() == want {
				return
			}
		}
		t.Fatalf("online never became %v", want)
	}
	first, second := connect(t, bob), connect(t, bob)
	eventually(true)
	first.Close()
	time.Sleep(300 * time.Millisecond)
	if !online() {
		t.Error("closing one of two tabs marked the user offline")
	}
	second.Close()
	eventually(false)
}

func TestContactsCarryTheLastMessage(t *testing.T) {
	t.Parallel()
	alice, bob := register(t), register(t)
	conn := connect(t, alice)
	first, second := encrypted("", bob.name), encrypted("", bob.name)
	for _, msg := range []object{first, second} {
		conn.WriteJSON(msg)
		next(t, conn, "ack")
	}
	history(t, bob, alice.name, 2)
	for viewer, peer := range map[user]user{alice: bob, bob: alice} {
		_, body := call(t, "GET", "/contacts", viewer.token, nil)
		for _, c := range body["contacts"].([]interface{}) {
			contact := c.(object)
			last, _ := contact["last_message"].(object)
			if contact["username"] == peer.name && last["uid"] != second["chat"].(object)["uid"] {
				t.Errorf("%s sees %v as the last message", viewer.name, last)
			}
			if contact["username"] != peer.name && last != nil {
				t.Errorf("%s sees a message from %v", viewer.name, contact["username"])
			}
		}
	}
}

func TestChangePassword(t *testing.T) {
	t.Parallel()
	u := register(t)
	change := func(current, next string) int {
		status, _ := call(t, "PUT", "/password", u.token, object{"current_password": current, "new_password": next})
		return status
	}
	login := func(password string) int {
		status, _ := call(t, "POST", "/login", "", object{"username": u.name, "password": password})
		return status
	}
	if got := change("wrong", "secret2"); got != 403 {
		t.Errorf("wrong current password: got %d", got)
	}
	if got := change("secret1", "x"); got != 400 {
		t.Errorf("short password: got %d", got)
	}
	if got := change("secret1", "secret2"); got != 200 {
		t.Errorf("change: got %d", got)
	}
	if old, updated := login("secret1"), login("secret2"); old != 401 || updated != 200 {
		t.Errorf("old password: %d, new password: %d", old, updated)
	}
}

func TestFileRoundTrip(t *testing.T) {
	t.Parallel()
	u := register(t)
	want := bytes.Repeat([]byte("blob"), 1000)

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	part, _ := writer.CreateFormFile("file", "../../etc/passwd")
	part.Write(want)
	writer.Close()
	req, _ := http.NewRequest("POST", baseURL+"/files", &form)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	status, body := send(t, req, u.token)
	if status != 201 {
		t.Fatalf("upload: %d %v", status, body)
	}

	// Both servers must be able to serve it, whichever one took the upload.
	for i := 0; i < 2; i++ {
		req, _ = http.NewRequest("GET", baseURL+"/files/"+body["id"].(string), nil)
		req.Header.Set("Authorization", "Bearer "+u.token)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		got, _ := io.ReadAll(res.Body)
		res.Body.Close()
		if !bytes.Equal(got, want) {
			t.Errorf("download %d: status %d, %d bytes", i, res.StatusCode, len(got))
		}
	}
}

func TestPublicKey(t *testing.T) {
	t.Parallel()
	alice, bob := register(t), register(t)
	key := base64.StdEncoding.EncodeToString(make([]byte, 1184))
	if got, _ := call(t, "PUT", "/public-key", alice.token, object{"public_key": "c2hvcnQ="}); got != 400 {
		t.Errorf("short key: got %d", got)
	}
	if got, _ := call(t, "PUT", "/public-key", alice.token, object{"public_key": key, "username": bob.name}); got != 200 {
		t.Errorf("valid key: got %d", got)
	}
	if got, _ := call(t, "GET", "/public-key?user="+bob.name, alice.token, nil); got != 404 {
		t.Errorf("alice was able to set bob's key, got %d", got)
	}
	if _, body := call(t, "GET", "/public-key?user="+alice.name, bob.token, nil); body["public_key"] != key {
		t.Error("bob got the wrong key for alice")
	}
}
