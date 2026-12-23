package presence

import (
	"context"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"
)

const ttl = time.Minute

// Service tracks connections in Redis, one sorted set per user scored by
// expiry, so several tabs count once and a crashed server's entries age out.
type Service struct{ rdb *redis.Client }

func New(rdb *redis.Client) *Service { return &Service{rdb: rdb} }

func key(username string) string { return "presence:" + username }

// Join reports whether this is the user's first live connection.
func (s *Service) Join(ctx context.Context, username, connID string) (bool, error) {
	count, err := s.update(ctx, username, func(p redis.Pipeliner) { touch(ctx, p, username, connID) })
	return count == 1, err
}

func (s *Service) Refresh(ctx context.Context, username, connID string) error {
	_, err := s.update(ctx, username, func(p redis.Pipeliner) { touch(ctx, p, username, connID) })
	return err
}

// Leave reports whether the user has no live connections left.
func (s *Service) Leave(ctx context.Context, username, connID string) (bool, error) {
	count, err := s.update(ctx, username, func(p redis.Pipeliner) { p.ZRem(ctx, key(username), connID) })
	return err == nil && count == 0, err
}

func touch(ctx context.Context, p redis.Pipeliner, username, connID string) {
	p.ZAdd(ctx, key(username), redis.Z{Score: float64(time.Now().Add(ttl).Unix()), Member: connID})
	p.Expire(ctx, key(username), ttl)
}

func (s *Service) update(ctx context.Context, username string, change func(redis.Pipeliner)) (int64, error) {
	p := s.rdb.TxPipeline()
	p.ZRemRangeByScore(ctx, key(username), "-inf", strconv.FormatInt(time.Now().Unix(), 10))
	change(p)
	count := p.ZCard(ctx, key(username))
	if _, err := p.Exec(ctx); err != nil {
		return 0, err
	}
	return count.Val(), nil
}

func (s *Service) Online(ctx context.Context, usernames ...string) (map[string]bool, error) {
	online := make(map[string]bool, len(usernames))
	if len(usernames) == 0 {
		return online, nil
	}
	p := s.rdb.Pipeline()
	cmds := make([]*redis.IntCmd, len(usernames))
	for i, name := range usernames {
		cmds[i] = p.Exists(ctx, key(name))
	}
	if _, err := p.Exec(ctx); err != nil {
		return nil, err
	}
	for i, name := range usernames {
		online[name] = cmds[i].Val() == 1
	}
	return online, nil
}
