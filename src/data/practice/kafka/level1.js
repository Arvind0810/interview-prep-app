// Kafka · Level 1 — Basics. Schema: see src/data/practice/index.js.
// Every program sits next to kit.go (broker(), topic(), timeout(), createTopic(), groupReader()) and creates its own
// topics with an explicit partition count, so its output never depends on broker defaults or timing.
const level = {
  id: "kafka-basics",
  title: "Basics",
  summary: "Topics, partitions and offsets: producing and consuming with kafka-go, reading from a position, and replaying with consumer groups.",
  lessons: [
    {
      id: "produce-and-consume",
      title: "Producing & consuming",
      summary: "Write messages to a topic with kafka.Writer and read them back in order with kafka.Reader.",
      minutes: 25,
      theory: [
        { type: "p", text: "Kafka is a **distributed, append-only log**. Producers append **messages** (a key, a value, headers and a timestamp) to a **topic**; consumers read them in order, at their own pace, and the messages stay in the log after they are read (until retention removes them). That last point is what separates Kafka from a classic queue: many independent consumers can read the same data, and any of them can re-read it." },
        { type: "code", label: "the two core types in kafka-go", code: `w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: topic("orders"), RequiredAcks: kafka.RequireAll}
err := w.WriteMessages(ctx, kafka.Message{Key: []byte("o1"), Value: []byte("created")})
w.Close()

r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: topic("orders"), Partition: 0})
m, err := r.ReadMessage(ctx)   // blocks until a message arrives or ctx ends
fmt.Println(m.Offset, string(m.Value))
r.Close()` },
        { type: "list", items: [
          "Every message in a partition gets a sequential **offset**: 0, 1, 2 ... It is the message's position, and it never changes.",
          "`WriteMessages` returns once the broker has acknowledged the batch, **but only if you ask for acknowledgements**: kafka-go's default is `RequiredAcks: kafka.RequireNone` (fire and forget). These lessons always set `kafka.RequireAll`; Level 2 explains the trade-off.",
          "A `Reader` without a `GroupID` reads one partition directly, starting at the first offset. With a `GroupID` it joins a consumer group (Level 3).",
          "Always bound calls with a context timeout. A `ReadMessage` with no deadline waits forever on an empty topic.",
        ] },
        { type: "warn", text: "Close every Writer and Reader (`defer w.Close()`). An unclosed Writer can drop its last buffered batch, and an unclosed group Reader leaves the group only when its session times out." },
        { type: "tip", text: "The CLI equivalents ship inside the Kafka container: `docker exec kafka-practice /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --from-beginning`." },
      ],
      example: {
        title: "Three messages in, three messages out",
        code: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("greetings")
	createTopic(name, 1)

	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx,
		kafka.Message{Value: []byte("hello")},
		kafka.Message{Value: []byte("kafka")},
		kafka.Message{Value: []byte("go")},
	); err != nil {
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
		fmt.Printf("%d:%s\\n", m.Offset, m.Value)
	}
}`,
        output: `0:hello
1:kafka
2:go`,
        notes: [
          "The offsets start at 0 and increase by one per message, in the order they were written.",
          "`createTopic` makes the topic explicitly with one partition, instead of relying on the broker's auto-creation defaults.",
        ],
      },
      challenges: [
        {
          id: "read-from-offset",
          title: "Start reading from an offset",
          task: "Five messages `a` to `e` are written. Read only the last two, starting at offset 3, and print them as `offset:value`.",
          starter: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("letters")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	for _, v := range []string{"a", "b", "c", "d", "e"} {
		if err := w.WriteMessages(ctx, kafka.Message{Value: []byte(v)}); err != nil {
			panic(err)
		}
	}
	w.Close()

	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	// TODO: start at offset 3
	for i := 0; i < 2; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		fmt.Printf("%d:%s\\n", m.Offset, m.Value)
	}
}`,
          expected: `3:d
4:e`,
          hints: ["A partition Reader can be moved before it reads: `r.SetOffset(n)`.", "Call it before the loop, and check its error."],
          solution: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("letters")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	for _, v := range []string{"a", "b", "c", "d", "e"} {
		if err := w.WriteMessages(ctx, kafka.Message{Value: []byte(v)}); err != nil {
			panic(err)
		}
	}
	w.Close()

	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	if err := r.SetOffset(3); err != nil {
		panic(err)
	}
	for i := 0; i < 2; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		fmt.Printf("%d:%s\\n", m.Offset, m.Value)
	}
}`,
          explain: "Because the log keeps every message, a consumer can start anywhere: from the beginning to rebuild state, from an offset it saved, or from the end to see only new data. `SetOffset` works on a partition reader; group readers manage offsets through commits instead.",
        },
        {
          id: "count-with-last-offset",
          title: "How many messages are in the partition?",
          task: "Write four messages, then print how many messages partition 0 holds **without reading them**, using the partition's last offset.",
          starter: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("events")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx,
		kafka.Message{Value: []byte("1")}, kafka.Message{Value: []byte("2")},
		kafka.Message{Value: []byte("3")}, kafka.Message{Value: []byte("4")},
	); err != nil {
		panic(err)
	}
	w.Close()
	// TODO: dial the partition leader and read its last offset
	fmt.Println(0)
}`,
          expected: `4`,
          hints: ["`kafka.DialLeader(ctx, \"tcp\", broker(), name, 0)` connects to partition 0's leader.", "`conn.ReadLastOffset()` returns the offset the *next* message will get, which equals the count when the log starts at 0."],
          solution: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("events")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx,
		kafka.Message{Value: []byte("1")}, kafka.Message{Value: []byte("2")},
		kafka.Message{Value: []byte("3")}, kafka.Message{Value: []byte("4")},
	); err != nil {
		panic(err)
	}
	w.Close()
	conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, 0)
	if err != nil {
		panic(err)
	}
	defer conn.Close()
	last, err := conn.ReadLastOffset()
	if err != nil {
		panic(err)
	}
	fmt.Println(last)
}`,
          explain: "The last (high-water) offset is where the next message will land, so it is the message count only while the log still starts at 0. Once retention deletes old segments the first offset moves up, and the count is `last - first` (`conn.ReadFirstOffset()`). The same two numbers, per group, give **consumer lag**.",
        },
      ],
      interview: [
        { q: "How is Kafka different from a traditional message queue?", a: "Kafka is a durable, append-only log: messages are not deleted when consumed but kept for a retention period, each consumer group tracks its own position (offset), so many independent consumers can read the same data and replay it. Queues typically deliver each message to one consumer and delete it once acknowledged." },
        { q: "What is an offset?", a: "A message's sequential position within a partition, assigned by the broker when the message is appended. Offsets only increase, are never reused within a partition, and are what consumers commit to remember how far they have read." },
        { q: "How would you replay a topic from the beginning?", a: "Start a consumer in a new consumer group with the start offset set to earliest, reset an existing group's offsets to earliest with kafka-consumer-groups.sh --reset-offsets (while it is stopped), or seek a partition reader to its first offset." },
      ],
    },
    {
      id: "partitions-and-keys",
      title: "Partitions, keys & ordering",
      summary: "How a topic is split into partitions, how keys choose a partition, and what ordering Kafka guarantees.",
      minutes: 30,
      theory: [
        { type: "p", text: "A topic is split into **partitions**: independent logs that can live on different brokers and be consumed in parallel. Partitions are Kafka's unit of scale. Ordering is guaranteed **only within a partition**, never across a whole topic with several partitions." },
        { type: "p", text: "A message's **key** decides its partition: the producer hashes the key and takes it modulo the partition count. Every message with the same key goes to the same partition, so all events for one order, one user or one account stay in order relative to each other. Messages without a key are spread across partitions." },
        { type: "code", label: "choosing the balancer", code: `w := &kafka.Writer{
	Addr:     kafka.TCP(broker()),
	Topic:    topic("orders"),
	Balancer: &kafka.Murmur2Balancer{}, // same partitioning as the Java client
}` },
        { type: "list", items: [
          "`kafka.Hash` (FNV-1a) and `kafka.Murmur2Balancer` both send equal keys to equal partitions, but to **different** partitions from each other. Use `Murmur2Balancer` when services in other languages produce to the same topic.",
          "The default `kafka.RoundRobin` ignores keys entirely, so it is wrong whenever per-key ordering matters.",
          "Adding partitions later changes `hash % partitions`, so existing keys move to new partitions and per-key ordering breaks across the change. Choose the partition count up front.",
        ] },
        { type: "warn", text: "A hot key (one customer producing most of the traffic) lands on a single partition no matter how many you have, and that partition's consumer becomes the bottleneck. Pick keys with many, evenly used values." },
        { type: "tip", text: "Partition count caps consumer parallelism: a group can have at most one active consumer per partition. Size it for the throughput you expect in a year, not today." },
      ],
      example: {
        title: "A topic with three partitions",
        code: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("clicks")
	createTopic(name, 3)
	conn, err := kafka.DialContext(ctx, "tcp", broker())
	if err != nil {
		panic(err)
	}
	defer conn.Close()
	parts, err := conn.ReadPartitions(name)
	if err != nil {
		panic(err)
	}
	fmt.Println("partitions:", len(parts))
}`,
        output: `partitions: 3`,
        notes: ["`ReadPartitions` returns metadata for each partition: its id, leader broker and replicas."],
      },
      challenges: [
        {
          id: "same-key-same-partition",
          title: "Keep each customer's events together",
          task: "Write six events for three customers (`c1`, `c2`, `c3`, two each) to a 3-partition topic so that **both events of each customer land in the same partition**. Then read every partition and print, per customer, whether its events shared a partition, as `c1 true`.",
          starter: `package main

import (
	"fmt"
	"sort"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(30 * time.Second)
	defer cancel()
	name := topic("customer-events")
	createTopic(name, 3)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll, BatchSize: 1}
	for _, c := range []string{"c1", "c2", "c3", "c1", "c2", "c3"} {
		if err := w.WriteMessages(ctx, kafka.Message{Key: []byte(c), Value: []byte("event")}); err != nil {
			panic(err)
		}
	}
	w.Close()

	seen := map[string]map[int]bool{}
	for p := 0; p < 3; p++ {
		conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, p)
		if err != nil {
			panic(err)
		}
		last, _ := conn.ReadLastOffset()
		conn.Close()
		r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: p})
		for i := int64(0); i < last; i++ {
			m, err := r.ReadMessage(ctx)
			if err != nil {
				panic(err)
			}
			if seen[string(m.Key)] == nil {
				seen[string(m.Key)] = map[int]bool{}
			}
			seen[string(m.Key)][m.Partition] = true
		}
		r.Close()
	}
	keys := make([]string, 0, len(seen))
	for k := range seen {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		fmt.Println(k, len(seen[k]) == 1)
	}
}`,
          expected: `c1 true
c2 true
c3 true`,
          hints: ["The Writer's default balancer, round robin, ignores keys.", "Set `Balancer: &kafka.Murmur2Balancer{}` (or `&kafka.Hash{}`) on the Writer."],
          solution: `package main

import (
	"fmt"
	"sort"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(30 * time.Second)
	defer cancel()
	name := topic("customer-events")
	createTopic(name, 3)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll, BatchSize: 1, Balancer: &kafka.Murmur2Balancer{}}
	for _, c := range []string{"c1", "c2", "c3", "c1", "c2", "c3"} {
		if err := w.WriteMessages(ctx, kafka.Message{Key: []byte(c), Value: []byte("event")}); err != nil {
			panic(err)
		}
	}
	w.Close()

	seen := map[string]map[int]bool{}
	for p := 0; p < 3; p++ {
		conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, p)
		if err != nil {
			panic(err)
		}
		last, _ := conn.ReadLastOffset()
		conn.Close()
		r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: p})
		for i := int64(0); i < last; i++ {
			m, err := r.ReadMessage(ctx)
			if err != nil {
				panic(err)
			}
			if seen[string(m.Key)] == nil {
				seen[string(m.Key)] = map[int]bool{}
			}
			seen[string(m.Key)][m.Partition] = true
		}
		r.Close()
	}
	keys := make([]string, 0, len(seen))
	for k := range seen {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		fmt.Println(k, len(seen[k]) == 1)
	}
}`,
          explain: "With round robin, consecutive writes go to partitions 0, 1, 2, 0, 1, 2, so each customer's two events landed in different partitions and could be processed out of order by different consumers. A key-hashing balancer sends every message with the same key to the same partition, which is the only ordering Kafka guarantees.",
        },
        {
          id: "write-to-partition",
          title: "Write straight to one partition",
          task: "Write two messages directly to **partition 2** of a 3-partition topic using a connection to that partition's leader. Print the last offset of partitions 0, 1 and 2 as `0 0 2`.",
          starter: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("pinned")
	createTopic(name, 3)
	// TODO: write two messages to partition 2
	for p := 0; p < 3; p++ {
		conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, p)
		if err != nil {
			panic(err)
		}
		last, _ := conn.ReadLastOffset()
		conn.Close()
		fmt.Print(last)
		if p < 2 {
			fmt.Print(" ")
		}
	}
	fmt.Println()
}`,
          expected: `0 0 2`,
          hints: ["`kafka.DialLeader(ctx, \"tcp\", broker(), name, 2)` connects to partition 2.", "`conn.WriteMessages(kafka.Message{...}, kafka.Message{...})` appends to exactly that partition."],
          solution: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("pinned")
	createTopic(name, 3)
	leader, err := kafka.DialLeader(ctx, "tcp", broker(), name, 2)
	if err != nil {
		panic(err)
	}
	if _, err := leader.WriteMessages(kafka.Message{Value: []byte("x")}, kafka.Message{Value: []byte("y")}); err != nil {
		panic(err)
	}
	leader.Close()
	for p := 0; p < 3; p++ {
		conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, p)
		if err != nil {
			panic(err)
		}
		last, _ := conn.ReadLastOffset()
		conn.Close()
		fmt.Print(last)
		if p < 2 {
			fmt.Print(" ")
		}
	}
	fmt.Println()
}`,
          explain: "Each partition has its own offsets, so partition 2 is at 2 while the others are empty. Writing to an explicit partition is a low-level tool (tests, rebalancing tools); applications let the key and balancer decide.",
        },
      ],
      interview: [
        { q: "What ordering guarantees does Kafka provide?", a: "Messages are strictly ordered within a single partition. There is no ordering across partitions of a topic. To keep related events in order, give them the same key so they land in the same partition, and process each partition sequentially." },
        { q: "How does a producer choose a partition?", a: "If the message has an explicit partition it uses it; otherwise, if it has a key, it hashes the key (murmur2 in the Java client) modulo the number of partitions; with no key it spreads messages (sticky or round-robin). kafka-go's balancer setting controls this, and Murmur2Balancer matches the Java client." },
        { q: "What happens to key ordering if you add partitions to a topic?", a: "The key-to-partition mapping is hash modulo partition count, so increasing the count moves many keys to different partitions. New events for a key can then be consumed before older ones still in its old partition. Plan partition counts up front, or migrate to a new topic." },
      ],
    },
  ],
};

export default level;
