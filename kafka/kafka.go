package kafka

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/IBM/sarama"
)

const (
	ChatTopic       = "chat_topic"
	ActivityTopic   = "activity_topic"
	DeadLetterTopic = "dead_letter_topic"

	partitions = 3
)

func newConfig() *sarama.Config {
	config := sarama.NewConfig()
	config.Version = sarama.V2_8_0_0
	config.Producer.RequiredAcks = sarama.WaitForAll
	config.Producer.Return.Successes = true
	config.Consumer.Offsets.Initial = sarama.OffsetOldest
	config.Consumer.Group.Rebalance.GroupStrategies = []sarama.BalanceStrategy{sarama.NewBalanceStrategyRoundRobin()}
	return config
}

type Producer struct{ sync sarama.SyncProducer }

func Connect(brokers []string) (*Producer, error) {
	var err error
	delay := time.Second
	for attempt := 1; attempt <= 7; attempt++ {
		if err = createTopics(brokers); err == nil {
			var p sarama.SyncProducer
			if p, err = sarama.NewSyncProducer(brokers, newConfig()); err == nil {
				return &Producer{p}, nil
			}
		}
		log.Printf("kafka attempt %d failed: %v", attempt, err)
		time.Sleep(delay)
		delay *= 2
	}
	return nil, fmt.Errorf("connect to kafka: %w", err)
}

func createTopics(brokers []string) error {
	admin, err := sarama.NewClusterAdmin(brokers, newConfig())
	if err != nil {
		return err
	}
	defer admin.Close()
	for _, topic := range []string{ChatTopic, ActivityTopic, DeadLetterTopic} {
		err := admin.CreateTopic(topic, &sarama.TopicDetail{NumPartitions: partitions, ReplicationFactor: 1}, false)
		if err != nil && !errors.Is(err, sarama.ErrTopicAlreadyExists) {
			return err
		}
	}
	return nil
}

// Send keeps events with the same key in order.
func (p *Producer) Send(topic, key string, value interface{}) (partition int32, offset int64, err error) {
	payload, err := json.Marshal(value)
	if err != nil {
		return 0, 0, err
	}
	return p.sendRaw(topic, []byte(key), payload)
}

func (p *Producer) sendRaw(topic string, key, value []byte) (int32, int64, error) {
	return p.sync.SendMessage(&sarama.ProducerMessage{
		Topic: topic,
		Key:   sarama.ByteEncoder(key),
		Value: sarama.ByteEncoder(value),
	})
}

func (p *Producer) Close() error { return p.sync.Close() }
