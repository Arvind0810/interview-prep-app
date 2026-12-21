// Kafka · Level 2 — Producers & message design. Schema: see src/data/practice/index.js.
// Writers here are synchronous with RequiredAcks: kafka.RequireAll, so every write is confirmed before the program moves on.
const level = {
  id: "kafka-producers",
  title: "Producers & message design",
  summary: "Writer settings that decide durability and throughput, JSON event payloads, and headers for type and version.",
  lessons: [
    {
      id: "writer-settings",
      title: "Acks, batching & compression",
      summary: "How strongly a write is confirmed, how messages are batched, and what async writes hide from you.",
      minutes: 30,
      theory: [
        { type: "h", text: "Acknowledgements" },
        { type: "list", items: [
          "`RequireNone` (acks=0): the producer does not wait at all. Fastest, and messages are lost silently if the broker is down. **kafka-go's default.**",
          "`RequireOne` (acks=1): the partition leader has written it. Lost if the leader dies before followers copy it.",
          "`RequireAll` (acks=all): every in-sync replica has it. With the topic setting `min.insync.replicas=2` and three replicas, an acknowledged write survives a broker failure. Use it for anything you cannot lose.",
        ] },
        { type: "h", text: "Batching and compression" },
        { type: "code", label: "throughput settings", code: `w := &kafka.Writer{
	Addr:         kafka.TCP(broker()),
	Topic:        topic("clicks"),
	RequiredAcks: kafka.RequireAll,
	BatchSize:    500,                     // send when this many messages are buffered...
	BatchTimeout: 20 * time.Millisecond,   // ...or after this long, whichever comes first
	Compression:  kafka.Snappy,            // compress whole batches (Snappy, LZ4, Zstd, Gzip)
}` },
        { type: "p", text: "Kafka's throughput comes from batching: many messages per request, compressed together. `WriteMessages` with a slice sends them as one batch; a loop of single-message calls on a synchronous writer waits for each batch timeout in turn, which is why one-at-a-time producers look mysteriously slow." },
        { type: "warn", text: "`Async: true` makes `WriteMessages` return immediately and reports failures only to the `Completion` callback. If you do not set `Completion`, failed writes vanish without a trace. Use async only where losing messages is acceptable, and always handle `Completion`." },
        { type: "tip", text: "kafka-go has no idempotent producer (no producer id and sequence numbers), so a retried write can create a duplicate. Design consumers to be idempotent (Level 4), or use a client that supports it, such as franz-go, when you need exactly-once production." },
      ],
      example: {
        title: "One batch, compressed, fully acknowledged",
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
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll, Compression: kafka.Snappy}
	batch := make([]kafka.Message, 50)
	for i := range batch {
		batch[i] = kafka.Message{Value: []byte(fmt.Sprintf("click-%d", i))}
	}
	if err := w.WriteMessages(ctx, batch...); err != nil {
		panic(err)
	}
	w.Close()
	conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, 0)
	if err != nil {
		panic(err)
	}
	defer conn.Close()
	last, _ := conn.ReadLastOffset()
	fmt.Println("stored:", last)
}`,
        output: `stored: 50`,
        notes: ["Fifty messages went in one request. Compression is transparent to readers: they get the original bytes back."],
      },
      challenges: [
        {
          id: "durable-writer",
          title: "Make writes durable and confirmed",
          task: "The starter's writer uses kafka-go's defaults. Configure it to wait for all in-sync replicas and to compress batches with LZ4, then print the writer's acks setting and codec name as `acks=-1 codec=lz4`.",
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
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("paid")}); err != nil {
		panic(err)
	}
	w.Close()
	codec := "none"
	if w.Compression != 0 {
		codec = w.Compression.Codec().Name()
	}
	fmt.Printf("acks=%d codec=%s\\n", w.RequiredAcks, codec)
}`,
          expected: `acks=-1 codec=lz4`,
          hints: ["`RequiredAcks: kafka.RequireAll` is acks=-1 (\"all\").", "`Compression: kafka.Lz4`."],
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
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll, Compression: kafka.Lz4}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("paid")}); err != nil {
		panic(err)
	}
	w.Close()
	codec := "none"
	if w.Compression != 0 {
		codec = w.Compression.Codec().Name()
	}
	fmt.Printf("acks=%d codec=%s\\n", w.RequiredAcks, codec)
}`,
          explain: "The starter printed `acks=0`: kafka-go's default is fire-and-forget, so a payment could be lost without `WriteMessages` ever returning an error. `RequireAll` (-1) waits for every in-sync replica.",
        },
      ],
      interview: [
        { q: "What does acks=all mean, and is it enough on its own?", a: "The leader acknowledges only after all in-sync replicas have the write. On its own, if the in-sync set shrinks to just the leader, acks=all is satisfied by one copy; combine it with min.insync.replicas=2 (and replication factor 3) so writes fail rather than become under-replicated." },
        { q: "Why are batching and compression so important for Kafka throughput?", a: "Each request carries many messages, amortising network and disk overhead, and compression works on whole batches, so repetitive payloads shrink a lot. Producers trade a few milliseconds of latency (linger or batch timeout) for much higher throughput." },
        { q: "What is an idempotent producer?", a: "A producer that gets a producer id and attaches sequence numbers to each partition's batches, so the broker discards duplicates caused by retries. It gives exactly-once writes per partition per producer session. The Java client enables it by default; kafka-go does not support it." },
      ],
    },
    {
      id: "events-json-headers",
      title: "Event payloads: JSON, headers & versions",
      summary: "Encode events as JSON, describe them with headers, and evolve their schema without breaking consumers.",
      minutes: 30,
      theory: [
        { type: "p", text: "Kafka stores bytes; what they mean is a contract between producers and consumers. A good event is **self-describing** and **evolvable**: its value carries the data, and its headers say what kind of event it is and which version of the schema it follows." },
        { type: "code", label: "an event with metadata", code: `type OrderCreated struct {
	OrderID string \`json:"orderId"\`
	Total   int    \`json:"total"\`
}

value, _ := json.Marshal(OrderCreated{OrderID: "o1", Total: 250})
msg := kafka.Message{
	Key:   []byte("o1"),                          // partition by order: events for one order stay in order
	Value: value,
	Headers: []kafka.Header{
		{Key: "type", Value: []byte("order.created")},
		{Key: "version", Value: []byte("2")},
	},
}` },
        { type: "list", items: [
          "**Headers** are key/value metadata outside the payload: event type, schema version, trace id, the producing service. Consumers can route on them without parsing the body.",
          "**Backward-compatible changes**: add optional fields, never remove or rename one that consumers read, never change a field's type. Old consumers ignore new fields; new consumers default missing ones.",
          "For strict contracts across teams, a **schema registry** (Avro, Protobuf or JSON Schema) rejects incompatible changes at produce time.",
        ] },
        { type: "warn", text: "Do not put secrets or large blobs in events. Every consumer, and everyone with access to the topic, can read them for the whole retention period. Store large data elsewhere and send a reference." },
        { type: "tip", text: "Pick the event key from the entity whose events must stay ordered (the order id, the account id), not from the event type. Ordering per type is rarely what you need." },
      ],
      example: {
        title: "Headers travel with the message",
        code: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("orders")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{
		Key:     []byte("o1"),
		Value:   []byte("{}"),
		Headers: []kafka.Header{{Key: "type", Value: []byte("order.created")}, {Key: "version", Value: []byte("2")}},
	}); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	m, err := r.ReadMessage(ctx)
	if err != nil {
		panic(err)
	}
	for _, h := range m.Headers {
		fmt.Printf("%s=%s\\n", h.Key, h.Value)
	}
}`,
        output: `type=order.created
version=2`,
        notes: ["Headers arrive in the order they were written."],
      },
      challenges: [
        {
          id: "json-round-trip",
          title: "Produce and decode a JSON event",
          task: "Encode `OrderCreated{OrderID: \"o7\", Total: 1299}` as JSON, produce it with key `o7`, then read it back, decode it into the struct and print `o7 1299`.",
          starter: `package main

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

type OrderCreated struct {
	OrderID string \`json:"orderId"\`
	Total   int    \`json:"total"\`
}

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("orders")
	createTopic(name, 1)
	// TODO: marshal the event and write it with key "o7"
	_ = json.Marshal
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	var got OrderCreated
	fmt.Println(got.OrderID, got.Total, ctx.Err())
}`,
          expected: `o7 1299`,
          hints: ["`json.Marshal(OrderCreated{...})` gives the value bytes; write it with a `kafka.Writer` using `RequiredAcks: kafka.RequireAll`.", "Read with `r.ReadMessage(ctx)`, then `json.Unmarshal(m.Value, &got)`."],
          solution: `package main

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

type OrderCreated struct {
	OrderID string \`json:"orderId"\`
	Total   int    \`json:"total"\`
}

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("orders")
	createTopic(name, 1)
	value, err := json.Marshal(OrderCreated{OrderID: "o7", Total: 1299})
	if err != nil {
		panic(err)
	}
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{Key: []byte("o7"), Value: value}); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	m, err := r.ReadMessage(ctx)
	if err != nil {
		panic(err)
	}
	var got OrderCreated
	if err := json.Unmarshal(m.Value, &got); err != nil {
		panic(err)
	}
	fmt.Println(got.OrderID, got.Total)
}`,
          explain: "The struct tags define the wire format (`orderId`, `total`), so the Go field names can change without breaking other services. Keying by order id keeps every event of one order in one partition, in order.",
        },
        {
          id: "route-by-header",
          title: "Route events by their type header",
          task: "Three events are produced with a `type` header: `order.created`, `order.paid`, `order.created`. Read all three and count them **by the header**, without parsing the bodies. Print `order.created=2 order.paid=1`.",
          starter: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("order-events")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	var msgs []kafka.Message
	for _, t := range []string{"order.created", "order.paid", "order.created"} {
		msgs = append(msgs, kafka.Message{Value: []byte("{}"), Headers: []kafka.Header{{Key: "type", Value: []byte(t)}}})
	}
	if err := w.WriteMessages(ctx, msgs...); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	counts := map[string]int{}
	for i := 0; i < 3; i++ {
		if _, err := r.ReadMessage(ctx); err != nil {
			panic(err)
		}
		counts["unknown"]++
	}
	fmt.Printf("order.created=%d order.paid=%d\\n", counts["order.created"], counts["order.paid"])
}`,
          expected: `order.created=2 order.paid=1`,
          hints: ["Keep the message: `m, err := r.ReadMessage(ctx)`.", "Loop over `m.Headers` and count `string(h.Value)` where `h.Key == \"type\"`."],
          solution: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("order-events")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	var msgs []kafka.Message
	for _, t := range []string{"order.created", "order.paid", "order.created"} {
		msgs = append(msgs, kafka.Message{Value: []byte("{}"), Headers: []kafka.Header{{Key: "type", Value: []byte(t)}}})
	}
	if err := w.WriteMessages(ctx, msgs...); err != nil {
		panic(err)
	}
	w.Close()
	r := kafka.NewReader(kafka.ReaderConfig{Brokers: []string{broker()}, Topic: name, Partition: 0})
	defer r.Close()
	counts := map[string]int{}
	for i := 0; i < 3; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		for _, h := range m.Headers {
			if h.Key == "type" {
				counts[string(h.Value)]++
			}
		}
	}
	fmt.Printf("order.created=%d order.paid=%d\\n", counts["order.created"], counts["order.paid"])
}`,
          explain: "A consumer that only cares about `order.paid` can skip everything else by looking at a header, without unmarshalling every payload. Many teams put several related event types on one topic and dispatch on a type header like this.",
        },
      ],
      interview: [
        { q: "How do you evolve an event schema without breaking consumers?", a: "Make backward-compatible changes only: add optional fields with defaults, never remove, rename or retype fields that consumers depend on, and version the schema (a header or field). For breaking changes, publish a new event type or topic and migrate consumers. A schema registry can enforce compatibility rules automatically." },
        { q: "What are Kafka message headers used for?", a: "Metadata outside the payload: event type, schema version, correlation or trace ids, source service, content type. Consumers and infrastructure (routing, tracing, filtering) can act on them without deserializing the body." },
        { q: "How should you choose the message key?", a: "By the entity whose events must stay ordered and that you want co-located: order id, account id, user id. It must have enough distinct, evenly used values to spread load across partitions. Avoid keys like event type or a constant, which create hot partitions." },
      ],
    },
  ],
};

export default level;
