// kit.go: the small helper every Kafka lesson uses. Learners save it once next to main.go; the verifier adds it to
// every program. It reads the broker address and a topic prefix from the environment, so the same code runs against
// a local broker and the verifier's throwaway one, and parallel checks never share topics.
export const KIT_GO = `package main

import (
	"context"
	"os"
	"time"

	"github.com/segmentio/kafka-go"
)

// broker is the bootstrap address, from KAFKA_BROKERS (default localhost:9092).
func broker() string {
	if b := os.Getenv("KAFKA_BROKERS"); b != "" {
		return b
	}
	return "localhost:9092"
}

// topic namespaces a name with TOPIC_PREFIX, so separate runs never read each other's messages.
func topic(name string) string { return os.Getenv("TOPIC_PREFIX") + name }

// timeout returns a context that cancels after d: every Kafka call in these lessons is bounded.
func timeout(d time.Duration) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), d)
}

// createTopic creates a topic with the given number of partitions (replication factor 1: a single broker) and waits
// until every partition has a leader. Topic creation is asynchronous: writing right after CreateTopics returns can
// still fail with "Unknown Topic Or Partition".
func createTopic(name string, partitions int) {
	conn, err := kafka.Dial("tcp", broker())
	if err != nil {
		panic(err)
	}
	defer conn.Close()
	if err := conn.CreateTopics(kafka.TopicConfig{Topic: name, NumPartitions: partitions, ReplicationFactor: 1}); err != nil {
		panic(err)
	}
	for deadline := time.Now().Add(15 * time.Second); time.Now().Before(deadline); time.Sleep(100 * time.Millisecond) {
		parts, err := conn.ReadPartitions(name)
		if err == nil && len(parts) == partitions && allLed(parts) {
			return
		}
	}
	panic("topic " + name + " did not become ready")
}

func allLed(parts []kafka.Partition) bool {
	for _, p := range parts {
		if p.Leader.Host == "" {
			return false
		}
	}
	return true
}

// groupReader is a consumer-group reader tuned to join and fetch quickly on a laptop. The defaults (10 s fetch wait,
// 30 s rebalance timeout) are right for production and painfully slow for exercises.
func groupReader(topicName, group string) *kafka.Reader {
	return kafka.NewReader(kafka.ReaderConfig{
		Brokers:           []string{broker()},
		Topic:             topicName,
		GroupID:           group,
		StartOffset:       kafka.FirstOffset,
		MaxWait:           250 * time.Millisecond,
		RebalanceTimeout:  2 * time.Second,
		HeartbeatInterval: 500 * time.Millisecond,
		SessionTimeout:    6 * time.Second,
	})
}
`;

export const KAFKA_GO_VERSION = "v0.4.51";
