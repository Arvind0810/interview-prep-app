// Kafka · Level 3 — Consumer groups. Schema: see src/data/practice/index.js.
// Group readers come from kit.go's groupReader(), tuned to join quickly. A "restart" is simulated by closing a reader
// and opening a new one in the same group, which is exactly what happens when a consumer process restarts.
const level = {
  id: "kafka-consumers",
  title: "Consumer groups",
  summary: "Share partitions across a group, commit progress, resume after a restart, process at least once, and measure lag.",
  lessons: [
    {
      id: "groups-and-commits",
      title: "Consumer groups & committing offsets",
      summary: "How a group divides partitions, why commits matter, and what a restarted consumer reads next.",
      minutes: 30,
      theory: [
        { type: "p", text: "A **consumer group** is a set of consumers sharing a `GroupID`. Kafka assigns each partition to exactly one member, so the group processes a topic in parallel while each partition is still read in order. Different groups are completely independent: each gets every message." },
        { type: "p", text: "The group remembers its position by **committing offsets** to Kafka (the internal `__consumer_offsets` topic). When a consumer restarts, or a partition moves to another member, reading resumes after the last committed offset. What you commit, and when, decides whether messages can be lost or processed twice." },
        { type: "code", label: "fetch, process, commit", code: `r := groupReader(topic("jobs"), topic("workers"))   // kafka.ReaderConfig{GroupID: ...}
defer r.Close()
m, err := r.FetchMessage(ctx)      // does NOT commit
process(m)
err = r.CommitMessages(ctx, m)     // commit only after the work is done` },
        { type: "list", items: [
          "`ReadMessage` on a group reader **commits automatically** (immediately, or every `CommitInterval`). Convenient, but the commit can happen before your processing finishes.",
          "`FetchMessage` + `CommitMessages` puts you in control: commit after processing for **at-least-once** delivery.",
          "A group can use at most as many active consumers as the topic has partitions; extra members sit idle.",
          "When members join or leave, the group **rebalances**: partitions are reassigned, and uncommitted work on a moved partition is redelivered to its new owner.",
        ] },
        { type: "warn", text: "A consumer that commits *before* processing gives at-most-once delivery: crash in between and that message is skipped forever. Commit after the side effect, and make the side effect idempotent (Level 4)." },
        { type: "tip", text: "Inspect groups from the CLI: `kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group workers` shows each partition's committed offset, end offset and lag." },
      ],
      example: {
        title: "A restart resumes after the commit",
        code: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(40 * time.Second)
	defer cancel()
	name, group := topic("jobs"), topic("workers")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	defer w.Close()
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("a")}, kafka.Message{Value: []byte("b")}); err != nil {
		panic(err)
	}

	r := groupReader(name, group)
	for i := 0; i < 2; i++ {
		m, err := r.FetchMessage(ctx)
		if err != nil {
			panic(err)
		}
		fmt.Println("processed", string(m.Value))
		if err := r.CommitMessages(ctx, m); err != nil {
			panic(err)
		}
	}
	r.Close()

	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("c")}); err != nil {
		panic(err)
	}
	restarted := groupReader(name, group)
	defer restarted.Close()
	m, err := restarted.FetchMessage(ctx)
	if err != nil {
		panic(err)
	}
	fmt.Println("after restart", string(m.Value))
}`,
        output: `processed a
processed b
after restart c`,
        notes: ["The restarted consumer did not see `a` or `b` again, because their offsets were committed."],
      },
      challenges: [
        {
          id: "independent-groups",
          title: "Two groups, two full copies",
          task: "Write three messages. Read them all with a group called `billing`, then with a group called `analytics`. Print each group's values as `billing: a b c` and `analytics: a b c`.",
          starter: `package main

import (
	"fmt"
	"strings"
	"time"

	"github.com/segmentio/kafka-go"
)

func readAll(name, group string, n int) string {
	ctx, cancel := timeout(40 * time.Second)
	defer cancel()
	r := groupReader(name, group)
	defer r.Close()
	var got []string
	for i := 0; i < n; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		got = append(got, string(m.Value))
	}
	return strings.Join(got, " ")
}

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("invoices")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("a")}, kafka.Message{Value: []byte("b")}, kafka.Message{Value: []byte("c")}); err != nil {
		panic(err)
	}
	w.Close()
	fmt.Println("billing:", readAll(name, topic("billing"), 3))
	// TODO: the analytics group
}`,
          expected: `billing: a b c
analytics: a b c`,
          hints: ["Another group starts from its own position, the beginning here.", "`fmt.Println(\"analytics:\", readAll(name, topic(\"analytics\"), 3))`."],
          solution: `package main

import (
	"fmt"
	"strings"
	"time"

	"github.com/segmentio/kafka-go"
)

func readAll(name, group string, n int) string {
	ctx, cancel := timeout(40 * time.Second)
	defer cancel()
	r := groupReader(name, group)
	defer r.Close()
	var got []string
	for i := 0; i < n; i++ {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			panic(err)
		}
		got = append(got, string(m.Value))
	}
	return strings.Join(got, " ")
}

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("invoices")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("a")}, kafka.Message{Value: []byte("b")}, kafka.Message{Value: []byte("c")}); err != nil {
		panic(err)
	}
	w.Close()
	fmt.Println("billing:", readAll(name, topic("billing"), 3))
	fmt.Println("analytics:", readAll(name, topic("analytics"), 3))
}`,
          explain: "Billing having read and committed everything does not affect analytics: each group has its own committed offsets. This fan-out to independent consumers is what a queue cannot do without copying messages.",
        },
        {
          id: "commit-after-processing",
          title: "Do not lose work on a crash",
          task: "The consumer commits each message **before** processing it, then crashes while processing `b`. After the restart, `b` is gone forever. Change it to commit after processing, so the restarted consumer processes `b` again. Print what each run processed.",
          starter: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(40 * time.Second)
	defer cancel()
	name, group := topic("tasks"), topic("worker")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("a")}, kafka.Message{Value: []byte("b")}); err != nil {
		panic(err)
	}
	w.Close()

	r := groupReader(name, group)
	for i := 0; i < 2; i++ {
		m, err := r.FetchMessage(ctx)
		if err != nil {
			panic(err)
		}
		if err := r.CommitMessages(ctx, m); err != nil {
			panic(err)
		}
		if string(m.Value) == "b" {
			break // crash while processing b
		}
		fmt.Println("run 1 processed", string(m.Value))
	}
	r.Close()

	restarted := groupReader(name, group)
	defer restarted.Close()
	short, stop := timeout(10 * time.Second)
	defer stop()
	if m, err := restarted.FetchMessage(short); err == nil {
		fmt.Println("run 2 processed", string(m.Value))
	} else {
		fmt.Println("run 2 found nothing to do")
	}
}`,
          expected: `run 1 processed a
run 2 processed b`,
          hints: ["Move the `CommitMessages` call after the processing (the `Println`), and do not commit `b` when the run crashes on it.", "The crash `break` must come before the commit."],
          solution: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(40 * time.Second)
	defer cancel()
	name, group := topic("tasks"), topic("worker")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	if err := w.WriteMessages(ctx, kafka.Message{Value: []byte("a")}, kafka.Message{Value: []byte("b")}); err != nil {
		panic(err)
	}
	w.Close()

	r := groupReader(name, group)
	for i := 0; i < 2; i++ {
		m, err := r.FetchMessage(ctx)
		if err != nil {
			panic(err)
		}
		if string(m.Value) == "b" {
			break // crash while processing b
		}
		fmt.Println("run 1 processed", string(m.Value))
		if err := r.CommitMessages(ctx, m); err != nil {
			panic(err)
		}
	}
	r.Close()

	restarted := groupReader(name, group)
	defer restarted.Close()
	short, stop := timeout(10 * time.Second)
	defer stop()
	if m, err := restarted.FetchMessage(short); err == nil {
		fmt.Println("run 2 processed", string(m.Value))
	} else {
		fmt.Println("run 2 found nothing to do")
	}
}`,
          explain: "Committing first is at-most-once: the commit records `b` as done although its processing never finished, so the restart skips it. Committing after processing is at-least-once: `b` is redelivered. The price is that a crash after the work but before the commit processes a message twice, which Level 4 handles with idempotent consumers.",
        },
      ],
      interview: [
        { q: "How does a consumer group distribute work?", a: "Each partition of the subscribed topics is assigned to exactly one member of the group, so members consume in parallel while per-partition order is preserved. Membership changes trigger a rebalance that reassigns partitions. Parallelism is capped at the number of partitions." },
        { q: "What is the difference between at-most-once, at-least-once and exactly-once consumption?", a: "At-most-once commits before processing, so a crash loses messages. At-least-once commits after processing, so a crash causes reprocessing (duplicates). Exactly-once needs the processing result and the offset commit to be atomic, via Kafka transactions for Kafka-to-Kafka flows or an idempotent or transactional sink that stores offsets with the data." },
        { q: "What happens to in-flight messages during a rebalance?", a: "Partitions can be revoked from a consumer and assigned to another. Anything processed but not yet committed will be redelivered to the new owner, so consumers should commit before giving up partitions (on revoke) and be idempotent to tolerate the duplicates." },
      ],
    },
    {
      id: "consumer-lag",
      title: "Measuring consumer lag",
      summary: "Lag is how far a group is behind the end of the log: the number to alert on.",
      minutes: 20,
      theory: [
        { type: "p", text: "**Consumer lag** for a partition is the end (high-water) offset minus the group's committed offset: how many messages are waiting. Lag that keeps growing means consumers cannot keep up; it is the single most useful Kafka health metric." },
        { type: "code", label: "the two numbers", code: `end, _ := conn.ReadLastOffset()             // next offset to be written
committed := ...                            // from the group's committed offsets (OffsetFetch)
lag := end - committed` },
        { type: "list", items: [
          "Rising lag: scale consumers (up to the partition count), make processing faster, or add partitions (with care for key ordering).",
          "Lag on one partition only: a hot key or a stuck consumer on that partition.",
          "Tools such as Burrow, Kafka exporters for Prometheus, or your cloud provider's metrics track lag continuously.",
        ] },
        { type: "warn", text: "Committed offsets are the *next* offset to read, not the last one processed. A group that has processed offsets 0 to 9 commits 10, and its lag is `end - 10`." },
        { type: "tip", text: "kafka-go's group reader exposes `r.Stats().Lag`, but it is a sampled, per-reader estimate. For alerting, compare committed offsets with end offsets from the broker, as the CLI does." },
      ],
      example: {
        title: "Lag before anyone consumes",
        code: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(20 * time.Second)
	defer cancel()
	name := topic("backlog")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	msgs := make([]kafka.Message, 7)
	for i := range msgs {
		msgs[i] = kafka.Message{Value: []byte("job")}
	}
	if err := w.WriteMessages(ctx, msgs...); err != nil {
		panic(err)
	}
	w.Close()
	conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, 0)
	if err != nil {
		panic(err)
	}
	defer conn.Close()
	end, _ := conn.ReadLastOffset()
	fmt.Println("waiting:", end-0)
}`,
        output: `waiting: 7`,
        notes: ["A new group has committed nothing (position 0), so all seven messages are lag."],
      },
      challenges: [
        {
          id: "lag-after-processing",
          title: "Compute a group's lag",
          task: "Seven jobs are written and a group processes and commits the first four. Fetch the group's committed offset from the broker and print `committed=4 end=7 lag=3`.",
          starter: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(40 * time.Second)
	defer cancel()
	name, group := topic("backlog"), topic("processors")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	msgs := make([]kafka.Message, 7)
	for i := range msgs {
		msgs[i] = kafka.Message{Value: []byte("job")}
	}
	if err := w.WriteMessages(ctx, msgs...); err != nil {
		panic(err)
	}
	w.Close()
	r := groupReader(name, group)
	for i := 0; i < 4; i++ {
		m, err := r.FetchMessage(ctx)
		if err != nil {
			panic(err)
		}
		if err := r.CommitMessages(ctx, m); err != nil {
			panic(err)
		}
	}
	r.Close()

	conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, 0)
	if err != nil {
		panic(err)
	}
	end, _ := conn.ReadLastOffset()
	conn.Close()
	var committed int64 // TODO: ask the broker for the group's committed offset on partition 0
	fmt.Printf("committed=%d end=%d lag=%d\\n", committed, end, end-committed)
}`,
          expected: `committed=4 end=7 lag=3`,
          hints: ["`client := &kafka.Client{Addr: kafka.TCP(broker())}` then `client.OffsetFetch(ctx, &kafka.OffsetFetchRequest{GroupID: group, Topics: map[string][]int{name: {0}}})`.", "The answer is in `resp.Topics[name][0].CommittedOffset`."],
          solution: `package main

import (
	"fmt"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	ctx, cancel := timeout(40 * time.Second)
	defer cancel()
	name, group := topic("backlog"), topic("processors")
	createTopic(name, 1)
	w := &kafka.Writer{Addr: kafka.TCP(broker()), Topic: name, RequiredAcks: kafka.RequireAll}
	msgs := make([]kafka.Message, 7)
	for i := range msgs {
		msgs[i] = kafka.Message{Value: []byte("job")}
	}
	if err := w.WriteMessages(ctx, msgs...); err != nil {
		panic(err)
	}
	w.Close()
	r := groupReader(name, group)
	for i := 0; i < 4; i++ {
		m, err := r.FetchMessage(ctx)
		if err != nil {
			panic(err)
		}
		if err := r.CommitMessages(ctx, m); err != nil {
			panic(err)
		}
	}
	r.Close()

	conn, err := kafka.DialLeader(ctx, "tcp", broker(), name, 0)
	if err != nil {
		panic(err)
	}
	end, _ := conn.ReadLastOffset()
	conn.Close()
	client := &kafka.Client{Addr: kafka.TCP(broker())}
	resp, err := client.OffsetFetch(ctx, &kafka.OffsetFetchRequest{GroupID: group, Topics: map[string][]int{name: {0}}})
	if err != nil {
		panic(err)
	}
	committed := resp.Topics[name][0].CommittedOffset
	fmt.Printf("committed=%d end=%d lag=%d\\n", committed, end, end-committed)
}`,
          explain: "The group processed offsets 0 to 3 and committed 4, the next offset to read. Three messages (4, 5, 6) are still waiting. Exactly this calculation, per partition and group, is what lag exporters run every few seconds.",
        },
      ],
      interview: [
        { q: "What is consumer lag and why monitor it?", a: "The difference between a partition's end offset and the group's committed offset: messages produced but not yet processed. Steadily growing lag means consumers cannot keep up, leading to stale data and eventually to data aging out of retention before it is processed. It is the primary alerting signal for consumers." },
        { q: "Consumer lag is growing. What do you do?", a: "Find out where: all partitions (throughput problem: scale consumers up to the partition count, speed up processing, batch work, fix slow downstream calls) or a few partitions (hot keys or a stuck consumer). If consumers already equal partitions, add partitions with care for key ordering, or optimise processing." },
        { q: "Does a committed offset point at the last processed message?", a: "No, by convention the committed offset is the next offset to consume, so after processing offset N a consumer commits N+1. kafka-go's CommitMessages does this for you when you pass the processed message." },
      ],
    },
  ],
};

export default level;
