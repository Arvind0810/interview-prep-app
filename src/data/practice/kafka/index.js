import { KAFKA_GO_VERSION, KIT_GO } from "./kit.js";
import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";

const track = {
  id: "kafka",
  label: "Kafka",
  tagline: "Produce → Reliable pipelines",
  description:
    "Learn Apache Kafka by writing Go producers and consumers with segmentio/kafka-go. Four levels take you from topics, partitions and offsets through keys, acks and idempotent producers, consumer groups and commits, to retries, dead-letter topics, idempotent consumers and the outbox pattern. Every answer runs against a real Kafka broker.",
  icon: "kafka",
  runtime: {
    lang: "go",
    file: "main.go",
    exampleHint: "Save it as `main.go` next to `kit.go` (see the setup box), start Kafka, then run `go run .`.",
    run: { output: "go run .", vet: "go vet ./... && go run ." },
    setup: `# 1. A single-node Kafka broker (KRaft, no ZooKeeper) on localhost:9092
docker run -d --name kafka-practice -p 9092:9092 apache/kafka:3.9.1

# 2. A Go module with the client library
mkdir kafka-practice && cd kafka-practice
go mod init example.com/kafka-practice
go get github.com/segmentio/kafka-go@${KAFKA_GO_VERSION}

# 3. Save this helper as kit.go (every lesson uses it), then paste a lesson into main.go
#    and run: go run .
#    Set TOPIC_PREFIX=run2- to start over with fresh topics.

${KIT_GO}`,
  },
  levels: [level1, level2, level3, level4],
};

export default track;
