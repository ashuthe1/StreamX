package storage

import (
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"testing"
)

func TestLocalStore(t *testing.T) {
	ctx := context.Background()
	store, err := New("", "", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	want := []byte("ciphertext")
	if err := store.Save(ctx, "a", bytes.NewReader(want)); err != nil {
		t.Fatal(err)
	}
	file, err := store.Open(ctx, "a")
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	if got, _ := io.ReadAll(file); !bytes.Equal(got, want) {
		t.Errorf("got %q, want %q", got, want)
	}
	if _, err := store.Open(ctx, "missing"); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("missing file: got %v", err)
	}
}
