package storage

import (
	"context"
	"io"
	"os"
	"path/filepath"

	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/awserr"
	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/s3"
)

type Store interface {
	Save(ctx context.Context, id string, body io.ReadSeeker) error
	Open(ctx context.Context, id string) (io.ReadCloser, error)
}

// New uses S3 when a bucket is configured and a local directory otherwise.
// Open returns os.ErrNotExist for unknown ids in both cases.
func New(bucket, region, dir string) (Store, error) {
	if bucket == "" {
		return localStore{dir}, os.MkdirAll(dir, 0o755)
	}
	sess, err := session.NewSession(&aws.Config{Region: aws.String(region)})
	if err != nil {
		return nil, err
	}
	return s3Store{s3.New(sess), bucket}, nil
}

type localStore struct{ dir string }

func (l localStore) Save(_ context.Context, id string, body io.ReadSeeker) error {
	path := filepath.Join(l.dir, id)
	file, err := os.Create(path)
	if err != nil {
		return err
	}
	_, err = io.Copy(file, body)
	if closeErr := file.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		os.Remove(path)
	}
	return err
}

func (l localStore) Open(_ context.Context, id string) (io.ReadCloser, error) {
	return os.Open(filepath.Join(l.dir, id))
}

type s3Store struct {
	client *s3.S3
	bucket string
}

func (s s3Store) Save(ctx context.Context, id string, body io.ReadSeeker) error {
	_, err := s.client.PutObjectWithContext(ctx, &s3.PutObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String("files/" + id),
		Body:   body,
	})
	return err
}

func (s s3Store) Open(ctx context.Context, id string) (io.ReadCloser, error) {
	out, err := s.client.GetObjectWithContext(ctx, &s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String("files/" + id),
	})
	if err != nil {
		if e, ok := err.(awserr.Error); ok && e.Code() == s3.ErrCodeNoSuchKey {
			return nil, os.ErrNotExist
		}
		return nil, err
	}
	return out.Body, nil
}
