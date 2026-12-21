// Kafka · Level 4 — Reliability & patterns. Schema: see src/data/practice/index.js.
// Failures and duplicates are simulated in-process (a crash is a `break`, a redelivery is a message written twice),
// so every outcome is deterministic.
const level = {
  id: "kafka-reliability",
  title: "Reliability & patterns",
  summary: "Idempotent consumers, retries with a dead-letter topic, and rebuilding state from the log.",
  lessons: [
    {
      id: "idempotent-consumer",
      title: "Idempotent consumers",
      summary: "At-least-once delivery means duplicates. Make processing the same event twice harmless.",
      minutes: 30,
      theory: [
        { type: "p", text: "With at-least-once delivery, duplicates are not a bug, they are the contract: a crash between processing and committing, a rebalance, or a producer retry all deliver a message again. The fix belongs in the consumer: make processing **idempotent**, so applying an event twice has the same effect as once." },
        { type: "list", items: [
          "Give every event a unique **event id** (a UUID set by the producer, or topic + partition + offset).",
          "Record processed ids where the side effect lives, **in the same transaction**: a `processed_events` table with a unique key, inserted together with the business change. A duplicate insert fails, and the change is skipped.",
          "Or make the operation naturally idempotent: `SET status = 'paid'` instead of `balance = balance + 50`, upserts keyed by the event id.",
        ] },
        { type: "code", label: "dedupe in the consumer", code: `seen := map[string]bool{}            // in production: a DB table with a unique key
for {
	m, _ := r.FetchMessage(ctx)
	id := header(m, "event-id")
	if !seen[id] {
		apply(m)                          // the side effect
		seen[id] = true                   // recorded atomically with it, in a real system
	}
	r.CommitMessages(ctx, m)            // commit duplicates too, or they come back forever
}` },
        { type: "warn", text: "An in-memory set of seen ids forgets everything on restart, exactly when redeliveries happen. It is fine for an exercise; in production the dedupe record must be durable and committed with the side effect." },
        { type: "tip", text: "Kafka's own exactly-once (idempotent producers plus transactions) covers read-from-Kafka, write-to-Kafka pipelines. The moment a consumer writes to a database or calls an API, idempotency is your job." },
      ],
      example: {
        title: "A redelivered event",
        code: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("payments")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	pay := func(id string) kafka.Message {
		return kafka.Message{Value: []byte("50"), Headers: []kafka.Header{{Key: "event-id", Value: []byte(id)}}}
	}
	if err := w.WriteMessages(ctx, pay("evt-1"), pay("evt-1"), pay("evt-2")); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	for i := 0; i < 3; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		fmt.Println(m.Offset, string(m.Headers[0].Value))
	}
}`,
        output: `0 evt-1
1 evt-1
2 evt-2`,
        notes: ["Offsets 0 and 1 carry the same event id: the same payment, delivered twice (as a producer retry or a redelivery would)."],
      },
      challenges: [
        {
          id: "credit-once",
          title: "Credit each payment once",
          task: "The topic holds `evt-1` twice and `evt-2` once, each crediting 50. Skip events whose `event-id` was already applied, starting from a balance of 100, and print the final balance (`200`).",
          starter: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("payments")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	pay := func(id string) kafka.Message {
		return kafka.Message{Value: []byte("50"), Headers: []kafka.Header{{Key: "event-id", Value: []byte(id)}}}
	}
	if err := w.WriteMessages(ctx, pay("evt-1"), pay("evt-1"), pay("evt-2")); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	balance := 100
	for i := 0; i < 3; i++ {
		if _, err := r.ReadMessage(ctx); err != nil {
			panic(err)
		}
		balance += 50
	}
	fmt.Println(balance)
}`,
          expected: `200`,
          hints: ["Keep a `map[string]bool` of applied event ids.", "Read `m.Headers[0].Value` (the `event-id`), and only add 50 when it is new."],
          solution: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("payments")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	pay := func(id string) kafka.Message {
		return kafka.Message{Value: []byte("50"), Headers: []kafka.Header{{Key: "event-id", Value: []byte(id)}}}
	}
	if err := w.WriteMessages(ctx, pay("evt-1"), pay("evt-1"), pay("evt-2")); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	balance := 100
	applied := map[string]bool{}
	for i := 0; i < 3; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		id := string(m.Headers[0].Value)
		if applied[id] {
			continue
		}
		balance += 50
		applied[id] = true
	}
	fmt.Println(balance)
}`,
          explain: "The starter credited three times (250) because it trusted delivery to be exactly once. Keying the side effect by event id makes the duplicate a no-op. In a real service the `applied` set is a table with a unique constraint, written in the same database transaction as the balance change.",
        },
      ],
      interview: [
        { q: "Why do Kafka consumers need to be idempotent?", a: "Kafka's common delivery mode is at-least-once: producer retries, consumer crashes before committing and rebalances can all deliver a message more than once. If processing is not idempotent, duplicates cause double charges, double emails or wrong counts." },
        { q: "How do you implement an idempotent consumer?", a: "Give events a unique id and record processed ids durably, atomically with the side effect (a processed-events table with a unique key in the same database transaction), skipping ids already present; or make the operation naturally idempotent (upserts, setting state rather than incrementing). Commit offsets for duplicates too." },
        { q: "Does Kafka exactly-once semantics remove the need for idempotent consumers?", a: "Only for Kafka-to-Kafka processing: transactions make the consumed offsets and produced messages atomic. As soon as the consumer writes to an external system (a database, an API, email), Kafka cannot make that atomic, so the consumer must still deduplicate or use an idempotent sink." },
      ],
    },
    {
      id: "retries-and-dlq",
      title: "Retries & dead-letter topics",
      summary: "Retry transient failures, park poison messages on a dead-letter topic, and keep the partition moving.",
      minutes: 30,
      theory: [
        { type: "p", text: "A consumer that cannot process a message has three choices: retry it, skip it, or block. Blocking is the worst: one malformed message (a **poison pill**) stops its whole partition. The standard answer is a bounded number of retries, then moving the message to a **dead-letter topic (DLQ)** with enough context to investigate, and committing so the partition continues." },
        { type: "code", label: "retry, then dead-letter", code: `for attempt := 1; ; attempt++ {
	err := process(m)
	if err == nil { break }
	if attempt == maxAttempts || !isTransient(err) {
		dlq.WriteMessages(ctx, kafka.Message{
			Key: m.Key, Value: m.Value,
			Headers: append(m.Headers, kafka.Header{Key: "error", Value: []byte(err.Error())}),
		})
		break
	}
	time.Sleep(backoff(attempt))
}
r.CommitMessages(ctx, m)` },
        { type: "list", items: [
          "Retry only **transient** errors (timeouts, unavailable dependencies) with backoff. A validation error will fail the same way every time: dead-letter it immediately.",
          "Put the original key, value and headers on the DLQ message, plus the error, the source topic, partition and offset, so it can be inspected and replayed.",
          "Long retry delays belong in separate **retry topics** (consumed later), not in a sleep that blocks the partition and risks the group's session timeout.",
        ] },
        { type: "warn", text: "A DLQ nobody watches is a silent data-loss mechanism. Alert on DLQ growth and have a replay procedure." },
        { type: "tip", text: "Since dead-lettering moves a message out of order, it suits independent events. If later events for the same key depend on the failed one, consider pausing that key or routing all of its events to the retry path." },
      ],
      example: {
        title: "Classifying failures",
        code: `package main

import (
	"errors"
	"fmt"
)

var errTimeout = errors.New("timeout")
var errInvalid = errors.New("invalid payload")

func transient(err error) bool { return errors.Is(err, errTimeout) }

func main() {
	for _, err := range []error{errTimeout, errInvalid} {
		fmt.Printf("%v: retry=%v\\n", err, transient(err))
	}
}`,
        output: `timeout: retry=true
invalid payload: retry=false`,
        notes: ["Deciding what is worth retrying is the first design step; the Kafka mechanics come after."],
      },
      challenges: [
        {
          id: "park-the-poison",
          title: "Dead-letter the poison message",
          task: "The `orders` topic has `ok-1`, `bad`, `ok-2`. Processing fails for `bad` every time. Try each message up to 3 times; after the third failure, write it to the `orders-dlq` topic with an `error` header, and carry on. Print what was processed, then the DLQ's contents as `dlq: bad (invalid payload)`.",
          starter: `package main

import (
	"errors"
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func process(v string) error {
	if v == "bad" {
		return errors.New("invalid payload")
	}
	fmt.Println("processed", v)
	return nil
}

func main() {
	ctx, cancel := timeout(30 * time.Second)
	defer cancel()
	orders, dlqTopic := topic("orders"), topic("orders-dlq")
	createTopic(orders, 1)
	createTopic(dlqTopic, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: orders, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("ok-1")}, kafka.Message{Value: []byte("bad")}, kafka.Message{Value: []byte("ok-2")}); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: orders, Partition: 0})
	defer r.Close()
	for i := 0; i < 3; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		if err := process(string(m.Value)); err != nil {
			fmt.Println("stuck on", string(m.Value))
			return
		}
	}
	// TODO: print the DLQ contents
	_ = dlqTopic
}`,
          expected: `processed ok-1
processed ok-2
dlq: bad (invalid payload)`,
          hints: ["Wrap `process` in a loop of up to 3 attempts; on the last failure, write the message to the DLQ with a writer for `dlqTopic` and a header `{Key: \"error\", Value: []byte(err.Error())}`.", "Afterwards read one message from `dlqTopic` partition 0 and print its value and error header."],
          solution: `package main

import (
	"errors"
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func process(v string) error {
	if v == "bad" {
		return errors.New("invalid payload")
	}
	fmt.Println("processed", v)
	return nil
}

func main() {
	ctx, cancel := timeout(30 * time.Second)
	defer cancel()
	orders, dlqTopic := topic("orders"), topic("orders-dlq")
	createTopic(orders, 1)
	createTopic(dlqTopic, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: orders, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("ok-1")}, kafka.Message{Value: []byte("bad")}, kafka.Message{Value: []byte("ok-2")}); err != nil {
		panic(err)
	}
	w.Close()
	dlq := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: dlqTopic, RequiredAcks: kafka.RequireAll}
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: orders, Partition: 0})
	for i := 0; i < 3; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		for attempt := 1; attempt <= 3; attempt++ {
			err := process(string(m.Value))
			if err == nil {
				break
			}
			if attempt == 3 {
				headers := append(m.Headers, kafka.Header{Key: "error", Value: []byte(err.Error())})
				if werr := dlq.WriteMessages(ctx, kafka.Message{Key: m.Key, Value: m.Value, Headers: headers}); werr != nil {
					panic(werr)
				}
			}
		}
	}
	r.Close()
	dlq.Close()

	dr := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: dlqTopic, Partition: 0})
	defer dr.Close()
	m, err := dr.ReadMessage(ctx)
	if err != nil {
		panic(err)
	}
	fmt.Printf("dlq: %s (%s)\\n", m.Value, m.Headers[len(m.Headers)-1].Value)
}`,
          explain: "The starter stopped at the poison message, so `ok-2` never ran: one bad record blocked the partition. Now it gets three attempts and is parked with its error, and the consumer moves on. (The retries here are immediate because the failure is permanent; transient errors deserve a backoff.)",
        },
      ],
      interview: [
        { q: "What is a poison message and how do you handle it?", a: "A message that fails processing every time (malformed, violates a rule), so retrying it forever blocks the partition. Retry a bounded number of times (only for transient errors), then publish it to a dead-letter topic with error context and commit so the consumer continues; monitor and replay the DLQ." },
        { q: "Why use retry topics instead of sleeping and retrying in the consumer?", a: "Sleeping blocks the whole partition and can exceed the group's poll or session timeout, triggering rebalances. Retry topics (for example retry-1m, retry-10m) move the message aside with a scheduled delay, so the main partition keeps flowing." },
        { q: "What should a dead-letter message contain?", a: "The original key, value and headers, plus the error message and type, the source topic, partition and offset, the number of attempts and a timestamp, so someone can diagnose the failure and replay or discard it." },
      ],
    },
    {
      id: "state-from-the-log",
      title: "State from the log & compaction",
      summary: "Rebuild the current state by replaying events per key, the idea behind compacted topics and event sourcing.",
      minutes: 25,
      theory: [
        { type: "p", text: "Because a topic keeps an ordered history per key, the **current state** of each entity is just the last value written for its key. Replaying the topic into a map rebuilds that state anywhere: a cache warming up, a new service bootstrapping, a read model being rebuilt from scratch." },
        { type: "p", text: "A **compacted topic** (`cleanup.policy=compact`) keeps this cheap: Kafka eventually deletes older messages for a key and keeps at least the latest one, so the topic stays proportional to the number of keys, not to the number of updates. A message with a `nil` value is a **tombstone**: it deletes the key (and is itself removed later)." },
        { type: "code", label: "a compacted topic", code: `kafka.TopicConfig{
	Topic: "customer-profiles", NumPartitions: 3, ReplicationFactor: 3,
	ConfigEntries: []kafka.ConfigEntry{{ConfigName: "cleanup.policy", ConfigValue: "compact"}},
}` },
        { type: "list", items: [
          "Compaction runs in the background on closed segments, so a consumer may still see older values for a key. Code must apply them in order and keep the last one, never assume one message per key.",
          "Compacted topics hold *state* (profiles, configuration, the latest price); normal topics with time retention hold *events* (what happened).",
          "Kafka's own `__consumer_offsets` is a compacted topic: the latest committed offset per group and partition.",
        ] },
        { type: "warn", text: "Rebuilding state from a topic only works if every update for a key went to the same partition, in order. That is another reason the key must be the entity id." },
        { type: "tip", text: "Event sourcing goes one step further: the log of events is the source of truth, and every view (balances, dashboards, search indexes) is derived by replaying it." },
      ],
      example: {
        title: "Last write wins per key",
        code: `package main

import (
	"fmt"
	"sort"
)

func main() {
	events := [][2]string{{"u1", "Mumbai"}, {"u2", "Delhi"}, {"u1", "Pune"}}
	state := map[string]string{}
	for _, e := range events {
		state[e[0]] = e[1]
	}
	keys := []string{}
	for k := range state {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		fmt.Println(k, state[k])
	}
}`,
        output: `u1 Pune
u2 Delhi`,
        notes: ["The same fold works whether the events come from a slice or from a Kafka topic."],
      },
      challenges: [
        {
          id: "rebuild-profiles",
          title: "Rebuild profiles, honouring tombstones",
          task: "The `profiles` topic receives `u1=Mumbai`, `u2=Delhi`, `u1=Pune`, `u3=Chennai`, then a tombstone (nil value) for `u2`. Replay all five messages into a map, deleting keys on tombstones, and print the final state sorted by key.",
          starter: `package main

import (
	"fmt"
	"sort"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("profiles")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx,
		kafka.Message{Key: []byte("u1"), Value: []byte("Mumbai")},
		kafka.Message{Key: []byte("u2"), Value: []byte("Delhi")},
		kafka.Message{Key: []byte("u1"), Value: []byte("Pune")},
		kafka.Message{Key: []byte("u3"), Value: []byte("Chennai")},
		kafka.Message{Key: []byte("u2"), Value: nil},
	); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	state := map[string]string{}
	for i := 0; i < 5; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		state[string(m.Key)] = string(m.Value)
	}
	keys := []string{}
	for k := range state {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		fmt.Printf("%s=%q\\n", k, state[k])
	}
}`,
          expected: `u1="Pune"
u3="Chennai"`,
          hints: ["A tombstone is a message whose `Value` is nil.", "`if m.Value == nil { delete(state, string(m.Key)); continue }`."],
          solution: `package main

import (
	"fmt"
	"sort"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("profiles")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx,
		kafka.Message{Key: []byte("u1"), Value: []byte("Mumbai")},
		kafka.Message{Key: []byte("u2"), Value: []byte("Delhi")},
		kafka.Message{Key: []byte("u1"), Value: []byte("Pune")},
		kafka.Message{Key: []byte("u3"), Value: []byte("Chennai")},
		kafka.Message{Key: []byte("u2"), Value: nil},
	); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	state := map[string]string{}
	for i := 0; i < 5; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		if m.Value == nil {
			delete(state, string(m.Key))
			continue
		}
		state[string(m.Key)] = string(m.Value)
	}
	keys := []string{}
	for k := range state {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		fmt.Printf("%s=%q\\n", k, state[k])
	}
}`,
          explain: "The starter kept `u2` with an empty value: it treated the tombstone as data. Deleting on a nil value is how consumers of compacted topics learn that an entity is gone, and it is the same rule Kafka's compaction applies when it cleans the log.",
        },
      ],
      interview: [
        { q: "What is log compaction?", a: "A retention policy (cleanup.policy=compact) where Kafka keeps at least the latest message for every key and removes older ones in the background, instead of deleting by age. It turns a topic into a durable, replayable snapshot of the latest state per key." },
        { q: "What is a tombstone in Kafka?", a: "A message with a key and a null value on a compacted topic. It tells consumers the key was deleted, and lets compaction remove earlier values for that key; the tombstone itself is removed after delete.retention.ms." },
        { q: "When would you use a compacted topic?", a: "For state rather than history: the latest profile, configuration or price per id, change-data-capture tables, or caches that services rebuild on start-up by replaying the topic. Kafka itself stores committed consumer offsets in a compacted topic." },
      ],
    },
  ],
};

export default level;
