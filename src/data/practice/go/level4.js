// Go · Level 4 — Concurrency. Schema: see src/data/practice/index.js.
// Every program here is deterministic: results are collected (index-addressed or sorted)
// before printing, sleeps are tiny, and timeouts leave a wide margin.
const level = {
  id: "concurrency",
  title: "Concurrency",
  summary: "Goroutines, channels, select, locks, worker pools and context: the parts of Go interviews probe hardest.",
  lessons: [
    {
      id: "goroutines",
      title: "Goroutines & WaitGroup",
      summary: "Start concurrent work with `go`, wait for it with `sync.WaitGroup`, and avoid the leaks that take services down.",
      minutes: 30,
      theory: [
        { type: "p", text: "A goroutine is a function running concurrently with the rest of the program. You start one with the `go` keyword: `go send(email)`. The arguments are evaluated immediately in the calling goroutine; only the call itself runs concurrently. Goroutines start with a stack of a few KB that grows on demand, so running tens of thousands of them is normal, unlike OS threads." },
        { type: "h", text: "The scheduler: G, M and P" },
        { type: "list", items: [
          "G is a goroutine: its stack and instruction pointer.",
          "M is an OS thread (machine) that actually executes code.",
          "P is a processor: a scheduling context with a local run queue of Gs. An M must hold a P to run Go code. There are `GOMAXPROCS` Ps, which defaults to the number of CPU cores.",
          "When a goroutine blocks on a channel or mutex, the scheduler parks it and runs another G on the same M. When it blocks in a syscall, the P is handed to another M so other goroutines keep running.",
          "Idle Ps steal work from busy Ps' run queues, and since Go 1.14 long-running loops are preempted asynchronously, so one hot loop cannot starve the rest.",
        ] },
        { type: "h", text: "main does not wait" },
        { type: "p", text: "When `main` returns the program exits, killing every other goroutine mid-flight. `sync.WaitGroup` is the standard way to wait for a known set of goroutines: `Add(n)` before starting them, `Done()` when each finishes (usually deferred), and `Wait()` blocks until the counter reaches zero." },
        { type: "code", label: "the WaitGroup shape", code: "var wg sync.WaitGroup\nfor _, url := range urls {\n\twg.Add(1) // before the go statement, never inside the goroutine\n\tgo func() {\n\t\tdefer wg.Done()\n\t\tfetch(url) // Go 1.22+: url is a fresh variable each iteration\n\t}()\n}\nwg.Wait()" },
        { type: "warn", text: "Calling `wg.Add(1)` inside the goroutine is a classic bug: `Wait` can run before the goroutine has incremented the counter and return immediately. Also pass a WaitGroup by pointer; copying one copies its counter (`go vet` flags this)." },
        { type: "warn", text: "`time.Sleep` is never a way to wait for goroutines. It is either too long (slow) or too short (flaky), and it hides data races rather than fixing them." },
        { type: "h", text: "Sharing results safely" },
        { type: "p", text: "Goroutines writing to different elements of a pre-sized slice do not race, because each element is a separate memory location. Writing to the same variable, appending to a shared slice or writing to a shared map from several goroutines does race. Preallocating `results := make([]T, len(inputs))` and writing `results[i]` is the simplest race-free way to fan out and keep input order." },
        { type: "h", text: "Goroutine leaks" },
        { type: "p", text: "A goroutine that blocks forever, for example sending on a channel nobody will ever read, is never garbage-collected. Its stack and everything it references stay alive. In a long-running server, a leak per request slowly eats memory until the pod is OOM-killed. Every goroutine you start needs a clear answer to: how does it exit?" },
        { type: "tip", text: "`runtime.NumGoroutine()` reports live goroutines. Exposing it as a metric (or using `go.uber.org/goleak` in tests) is how teams catch leaks before production does." },
      ],
      example: {
        title: "Fan out, write by index, wait",
        code: `package main

import (
	"fmt"
	"strings"
	"sync"
)

func wordCount(text string) int {
	return len(strings.Fields(text))
}

func main() {
	docs := []string{
		"the quick brown fox",
		"go is fun",
		"concurrency is not parallelism",
	}
	counts := make([]int, len(docs))

	var wg sync.WaitGroup
	for i, doc := range docs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			counts[i] = wordCount(doc) // each goroutine owns one index: no data race
		}()
	}
	wg.Wait() // after this, every write above is visible to main

	total := 0
	for i, c := range counts {
		fmt.Printf("doc %d: %d words\\n", i, c)
		total += c
	}
	fmt.Println("total:", total)
}`,
        output: `doc 0: 4 words
doc 1: 3 words
doc 2: 4 words
total: 11`,
        notes: [
          "The goroutines may finish in any order, but because each writes its own index the printed output is always in input order.",
          "`wg.Wait()` also creates a happens-before edge: everything the goroutines wrote before `Done()` is safely visible after `Wait()` returns.",
        ],
      },
      challenges: [
        {
          id: "wait-for-them",
          title: "Wait before you read",
          task: "The starter launches five goroutines but prints before they finish, so you see zeros (and `go run -race .` reports a data race). Use a `sync.WaitGroup` so `main` waits for all of them.",
          starter: `package main

import "fmt"

func main() {
	squares := make([]int, 5)
	for i := range 5 {
		go func() {
			squares[i] = i * i
		}()
	}
	// TODO: wait for every goroutine before reading squares.
	fmt.Println("squares:", squares)
}`,
          expected: "squares: [0 1 4 9 16]",
          hints: [
            "Import `sync` and declare `var wg sync.WaitGroup` before the loop.",
            "Call `wg.Add(1)` before each `go`, `defer wg.Done()` as the first line inside the goroutine, and `wg.Wait()` before printing.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

func main() {
	squares := make([]int, 5)
	var wg sync.WaitGroup
	for i := range 5 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			squares[i] = i * i
		}()
	}
	wg.Wait()
	fmt.Println("squares:", squares)
}`,
          explain: "Without the wait, `main` reads `squares` while goroutines may still be writing it: wrong output and a data race. `Wait` both blocks until the counter is zero and guarantees the writes are visible. Since Go 1.22 each loop iteration has its own `i`, so capturing it in the closure is safe.",
        },
        {
          id: "sum-chunks",
          title: "Parallel sum in chunks",
          task: "Sum the numbers 1..100 by splitting them into 4 equal chunks and summing each chunk in its own goroutine. Store each chunk's sum in `partials[i]`, then add the partials together in `main`.",
          starter: `package main

import "fmt"

func sum(nums []int) int {
	total := 0
	for _, n := range nums {
		total += n
	}
	return total
}

func main() {
	nums := make([]int, 100)
	for i := range nums {
		nums[i] = i + 1
	}
	const chunks = 4
	partials := make([]int, chunks)
	// TODO: start one goroutine per chunk that stores sum(chunk) in partials[i], then wait.

	total := 0
	for _, p := range partials {
		total += p
	}
	fmt.Println("partials:", partials)
	fmt.Println("total:", total)
}`,
          expected: `partials: [325 950 1575 2200]
total: 5050`,
          hints: [
            "Chunk size is `len(nums) / chunks`; chunk `i` is `nums[i*size : (i+1)*size]`.",
            "Compute the sub-slice before the `go` statement so each goroutine gets its own slice header.",
            "Only `main` adds up `partials`, after `wg.Wait()`, so no lock is needed.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

func sum(nums []int) int {
	total := 0
	for _, n := range nums {
		total += n
	}
	return total
}

func main() {
	nums := make([]int, 100)
	for i := range nums {
		nums[i] = i + 1
	}
	const chunks = 4
	partials := make([]int, chunks)
	size := len(nums) / chunks

	var wg sync.WaitGroup
	for i := range chunks {
		chunk := nums[i*size : (i+1)*size]
		wg.Add(1)
		go func() {
			defer wg.Done()
			partials[i] = sum(chunk)
		}()
	}
	wg.Wait()

	total := 0
	for _, p := range partials {
		total += p
	}
	fmt.Println("partials:", partials)
	fmt.Println("total:", total)
}`,
          explain: "This is map-reduce in miniature: the goroutines only read their own chunk and write their own slot, and the reduce step runs after the barrier. In real code, handle a remainder when the length does not divide evenly (give the last chunk `nums[i*size:]`).",
        },
        {
          id: "fix-leak",
          title: "Fix a goroutine leak",
          task: "`firstAnswer` asks three replicas the same question and returns the first answer. It works, but the two slower replicas block forever on the send, so they leak. Fix it so every replica goroutine can finish.",
          starter: `package main

import (
	"fmt"
	"runtime"
	"time"
)

const pollLimit = 200

func queryReplica(id int) int {
	time.Sleep(time.Duration(id) * time.Millisecond)
	return 42
}

// firstAnswer asks every replica and returns whichever answers first.
func firstAnswer(replicas int) int {
	answers := make(chan int)
	for id := range replicas {
		go func() { answers <- queryReplica(id) }()
	}
	return <-answers
}

// settledGoroutines gives finished goroutines a moment to exit, then counts what is left.
func settledGoroutines() int {
	for range pollLimit {
		if runtime.NumGoroutine() == 1 {
			break
		}
		time.Sleep(time.Millisecond)
	}
	return runtime.NumGoroutine()
}

func main() {
	fmt.Println("answer:", firstAnswer(3))
	fmt.Println("goroutines left:", settledGoroutines())
}`,
          expected: `answer: 42
goroutines left: 1`,
          hints: [
            "Ask: after `firstAnswer` returns, who will ever receive from `answers`? Nobody, so the losers' sends block forever.",
            "A send on a buffered channel with free space does not block.",
            "Give the channel room for every replica: `make(chan int, replicas)`.",
          ],
          solution: `package main

import (
	"fmt"
	"runtime"
	"time"
)

const pollLimit = 200

func queryReplica(id int) int {
	time.Sleep(time.Duration(id) * time.Millisecond)
	return 42
}

// firstAnswer asks every replica and returns whichever answers first.
// The buffer has room for every replica, so the losers can send and exit.
func firstAnswer(replicas int) int {
	answers := make(chan int, replicas)
	for id := range replicas {
		go func() { answers <- queryReplica(id) }()
	}
	return <-answers
}

// settledGoroutines gives finished goroutines a moment to exit, then counts what is left.
func settledGoroutines() int {
	for range pollLimit {
		if runtime.NumGoroutine() == 1 {
			break
		}
		time.Sleep(time.Millisecond)
	}
	return runtime.NumGoroutine()
}

func main() {
	fmt.Println("answer:", firstAnswer(3))
	fmt.Println("goroutines left:", settledGoroutines())
}`,
          explain: "This exact bug appears in the Go blog's \"timeout\" example and in countless services. Sizing the buffer to the number of senders guarantees no sender blocks; the unread values are garbage-collected with the channel. The other fix is a `done` channel the senders `select` on, covered in the select lesson.",
        },
        {
          id: "parallel-validate",
          title: "Validate concurrently, report every error",
          task: "Implement `validateAll` so it validates each user in its own goroutine and returns all failures, in input order, joined with `errors.Join`. Return `nil` if every user is valid.",
          starter: `package main

import (
	"fmt"
	"strings"
)

type user struct {
	name  string
	email string
	age   int
}

func validate(u user) error {
	if !strings.Contains(u.email, "@") {
		return fmt.Errorf("%s: invalid email %q", u.name, u.email)
	}
	if u.age < 18 {
		return fmt.Errorf("%s: must be 18+, got %d", u.name, u.age)
	}
	return nil
}

// validateAll checks every user concurrently and returns all failures in input order.
func validateAll(users []user) error {
	// TODO: one goroutine per user, store each error by index, then errors.Join them.
	_ = users
	return nil
}

func main() {
	users := []user{
		{"asha", "asha@example.com", 29},
		{"ravi", "ravi.example.com", 34},
		{"meera", "meera@example.com", 16},
		{"kabir", "kabir@example.com", 41},
	}
	if err := validateAll(users); err != nil {
		fmt.Println("validation failed:")
		fmt.Println(err)
		return
	}
	fmt.Println("all valid")
}`,
          expected: `validation failed:
ravi: invalid email "ravi.example.com"
meera: must be 18+, got 16`,
          hints: [
            "Preallocate `errs := make([]error, len(users))` and let goroutine `i` write `errs[i]`.",
            "`errors.Join` skips nil errors and returns nil if they are all nil, so you can pass the whole slice: `errors.Join(errs...)`.",
            "The joined error prints each wrapped error on its own line.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"strings"
	"sync"
)

type user struct {
	name  string
	email string
	age   int
}

func validate(u user) error {
	if !strings.Contains(u.email, "@") {
		return fmt.Errorf("%s: invalid email %q", u.name, u.email)
	}
	if u.age < 18 {
		return fmt.Errorf("%s: must be 18+, got %d", u.name, u.age)
	}
	return nil
}

// validateAll checks every user concurrently and returns all failures in input order.
func validateAll(users []user) error {
	errs := make([]error, len(users))
	var wg sync.WaitGroup
	for i, u := range users {
		wg.Add(1)
		go func() {
			defer wg.Done()
			errs[i] = validate(u)
		}()
	}
	wg.Wait()
	return errors.Join(errs...)
}

func main() {
	users := []user{
		{"asha", "asha@example.com", 29},
		{"ravi", "ravi.example.com", 34},
		{"meera", "meera@example.com", 16},
		{"kabir", "kabir@example.com", 41},
	}
	if err := validateAll(users); err != nil {
		fmt.Println("validation failed:")
		fmt.Println(err)
		return
	}
	fmt.Println("all valid")
}`,
          explain: "Goroutines cannot return values, so the idiom is to give each one a slot to write its result or error into. An index-addressed error slice keeps the report deterministic regardless of finish order, and `errors.Join` (Go 1.20) turns it into one error that still works with `errors.Is` and `errors.As`.",
        },
      ],
      interview: [
        { q: "What happens to running goroutines when main returns?", a: "They are terminated immediately without running deferred functions. The program exits as soon as main returns, so you must explicitly wait (WaitGroup, channels) for work you care about." },
        { q: "Explain the G-M-P model briefly.", a: "G is a goroutine, M an OS thread, P a logical processor holding a run queue. An M needs a P to run Gs; there are GOMAXPROCS Ps. Blocked goroutines are parked cheaply, syscalls hand the P to another M, and idle Ps steal work, which is how Go multiplexes many goroutines onto few threads." },
        { q: "How do goroutine leaks happen and how do you prevent them?", a: "A goroutine blocks forever, typically on a channel send/receive nobody will complete, or loops without an exit condition. Prevent them by giving every goroutine an exit path: buffered result channels, done channels or context cancellation, and by checking runtime.NumGoroutine or goleak in tests." },
      ],
    },
    {
      id: "channels",
      title: "Channels",
      summary: "Typed pipes between goroutines: blocking semantics, buffering, closing, ranging and directional types.",
      minutes: 35,
      theory: [
        { type: "p", text: "A channel is a typed conduit: `ch <- v` sends, `v := <-ch` receives. Channels both move data and synchronise goroutines, which is the idea behind Go's motto \"Don't communicate by sharing memory; share memory by communicating.\"" },
        { type: "h", text: "Unbuffered vs buffered" },
        { type: "list", items: [
          "`make(chan int)` is unbuffered: a send blocks until a receiver takes the value, and vice versa. It is a synchronous hand-off, so both sides meet.",
          "`make(chan int, 3)` is buffered: sends block only when the buffer is full, receives only when it is empty. `len(ch)` is the number queued, `cap(ch)` the capacity.",
          "A buffer decouples bursts between producer and consumer; it does not make a slow consumer faster. Pick a size for a reason (number of senders, a known batch), not to make a deadlock go away.",
        ] },
        { type: "h", text: "Closing, ranging and comma-ok" },
        { type: "p", text: "`close(ch)` says no more values will be sent. Receivers drain any buffered values first, then receive the zero value immediately. `for v := range ch` loops until the channel is closed and drained. `v, ok := <-ch` gives `ok == false` once the channel is closed and empty." },
        { type: "list", items: [
          "Sending on a closed channel panics. Closing a closed channel panics. Closing a nil channel panics.",
          "The rule: only the sender closes, and only when no more sends can happen. With several senders, wait for all of them (WaitGroup) and close from one place.",
          "You do not have to close a channel to free it; close only when receivers need to know the stream has ended (for example to end a `range`).",
        ] },
        { type: "h", text: "Directional types" },
        { type: "p", text: "`chan<- int` is send-only and `<-chan int` is receive-only. A bidirectional `chan int` converts implicitly to either. Use them in signatures: a generator returns `<-chan T` so callers cannot send or close, and a stage takes `in <-chan T` so it cannot close its input by mistake. The compiler enforces it." },
        { type: "h", text: "nil channels" },
        { type: "p", text: "Sends and receives on a nil channel block forever. That sounds useless, but inside `select` it is a feature: setting a channel variable to `nil` disables its case. You will use that in the next lesson." },
        { type: "warn", text: "\"fatal error: all goroutines are asleep - deadlock!\" means every goroutine is blocked on channels or locks. The runtime only detects a global deadlock; if any other goroutine is alive (a server, a ticker), a blocked goroutine just leaks silently." },
      ],
      example: {
        title: "A two-stage pipeline and a buffered channel",
        code: `package main

import "fmt"

// gen sends nums on a channel and closes it when done. Only the sender closes.
func gen(nums ...int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for _, n := range nums {
			out <- n
		}
	}()
	return out
}

// square reads until in is closed, then closes its own output.
func square(in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			out <- n * n
		}
	}()
	return out
}

func main() {
	for v := range square(gen(1, 2, 3, 4)) {
		fmt.Println(v)
	}

	buf := make(chan string, 2)
	buf <- "a"
	buf <- "b" // a third send would block: the buffer is full
	fmt.Println("len:", len(buf), "cap:", cap(buf))
	close(buf)
	for s := range buf {
		fmt.Println("drained", s)
	}
	v, ok := <-buf
	fmt.Printf("after close: %q %v\\n", v, ok)
}`,
        output: `1
4
9
16
len: 2 cap: 2
drained a
drained b
after close: "" false`,
        notes: [
          "One producer feeding one consumer through unbuffered channels preserves order, so this output is deterministic.",
          "Closing ripples down the pipeline: `gen` closes, `square`'s range ends and it closes, then `main`'s range ends.",
        ],
      },
      challenges: [
        {
          id: "unblock-mailbox",
          title: "Unblock the mailbox",
          task: "Run the starter: it crashes with \"all goroutines are asleep - deadlock!\". Change only the channel creation so the program runs and prints every message.",
          starter: `package main

import "fmt"

func main() {
	mailbox := make(chan string) // TODO: why does the first send block forever?
	mailbox <- "welcome"
	mailbox <- "invoice"
	mailbox <- "reminder"
	close(mailbox)

	for msg := range mailbox {
		fmt.Println("read:", msg)
	}
}`,
          expected: `read: welcome
read: invoice
read: reminder`,
          hints: [
            "An unbuffered send waits for a receiver, and the only receiver is the same goroutine, further down.",
            "Give the channel enough buffer for all three messages.",
          ],
          solution: `package main

import "fmt"

func main() {
	mailbox := make(chan string, 3)
	mailbox <- "welcome"
	mailbox <- "invoice"
	mailbox <- "reminder"
	close(mailbox)

	for msg := range mailbox {
		fmt.Println("read:", msg)
	}
}`,
          explain: "With capacity 3 all sends complete without a receiver. Closing a buffered channel does not discard queued values: `range` drains them, then stops. The alternative fix is to send from a separate goroutine, which is what you do when the count is not known in advance.",
        },
        {
          id: "countdown",
          title: "A closing generator",
          task: "Implement `countdown(n int) <-chan int` so it sends `n, n-1, ..., 1` from a goroutine and then closes the channel, letting `main`'s `range` end.",
          starter: `package main

import "fmt"

func countdown(n int) <-chan int {
	out := make(chan int)
	// TODO: send n down to 1 from a goroutine, then close out.
	_ = n
	close(out)
	return out
}

func main() {
	for v := range countdown(3) {
		fmt.Println(v)
	}
	fmt.Println("liftoff!")
}`,
          expected: `3
2
1
liftoff!`,
          hints: [
            "The sends must happen in a goroutine; otherwise `countdown` blocks on the first send before it can even return the channel.",
            "Put `defer close(out)` as the first line of the goroutine so the channel is closed however the loop ends.",
          ],
          solution: `package main

import "fmt"

func countdown(n int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := n; i > 0; i-- {
			out <- i
		}
	}()
	return out
}

func main() {
	for v := range countdown(3) {
		fmt.Println(v)
	}
	fmt.Println("liftoff!")
}`,
          explain: "Returning `<-chan int` makes the contract explicit: callers can only receive. The generator owns the channel, so it is the one that closes it. Forgetting the close would make `range` wait forever after `1`.",
        },
        {
          id: "filter-stage",
          title: "Add a pipeline stage",
          task: "Build the pipeline `gen(1..10) → filter(even) → square → sum`. Implement `filter`, which forwards only the values `keep` accepts, and `sum`, which drains a channel and returns the total.",
          starter: `package main

import "fmt"

func gen(from, to int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := from; i <= to; i++ {
			out <- i
		}
	}()
	return out
}

func square(in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			out <- n * n
		}
	}()
	return out
}

func filter(in <-chan int, keep func(int) bool) <-chan int {
	// TODO: forward only values where keep(v) is true; close the output when in is drained.
	_ = keep
	return in
}

func sum(in <-chan int) int {
	// TODO: drain in and return the total.
	_ = in
	return 0
}

func main() {
	isEven := func(n int) bool { return n%2 == 0 }
	total := sum(square(filter(gen(1, 10), isEven)))
	fmt.Println("sum of squares of evens in 1..10:", total)
}`,
          expected: "sum of squares of evens in 1..10: 220",
          hints: [
            "`filter` has the same shape as `square`: make `out`, start a goroutine that ranges over `in`, `defer close(out)`.",
            "`sum` needs no goroutine; it simply ranges over its input in the caller's goroutine.",
            "2² + 4² + 6² + 8² + 10² = 220.",
          ],
          solution: `package main

import "fmt"

func gen(from, to int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := from; i <= to; i++ {
			out <- i
		}
	}()
	return out
}

func square(in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			out <- n * n
		}
	}()
	return out
}

func filter(in <-chan int, keep func(int) bool) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for v := range in {
			if keep(v) {
				out <- v
			}
		}
	}()
	return out
}

func sum(in <-chan int) int {
	total := 0
	for v := range in {
		total += v
	}
	return total
}

func main() {
	isEven := func(n int) bool { return n%2 == 0 }
	total := sum(square(filter(gen(1, 10), isEven)))
	fmt.Println("sum of squares of evens in 1..10:", total)
}`,
          explain: "Every stage follows the same contract: receive from an inbound `<-chan`, send on an outbound channel it owns, and close that outbound channel when the input is exhausted. Stages compose like Unix pipes, and the closes propagate to shut the whole pipeline down.",
        },
        {
          id: "fan-in",
          title: "Fan-in: merge many channels",
          task: "Implement `merge(chans ...<-chan string) <-chan string`, which forwards every value from every input onto one output and closes the output only after all inputs are drained. This is the classic multiple-senders closing problem.",
          starter: `package main

import (
	"fmt"
	"slices"
)

func producer(name string, n int) <-chan string {
	out := make(chan string)
	go func() {
		defer close(out)
		for i := 1; i <= n; i++ {
			out <- fmt.Sprintf("%s-%d", name, i)
		}
	}()
	return out
}

func merge(chans ...<-chan string) <-chan string {
	out := make(chan string)
	// TODO: one forwarding goroutine per input; close out once all of them are done.
	_ = chans
	close(out)
	return out
}

func main() {
	var all []string
	for s := range merge(producer("a", 2), producer("b", 3), producer("c", 1)) {
		all = append(all, s)
	}
	slices.Sort(all) // arrival order is nondeterministic; sort before printing
	fmt.Printf("received %d: %v\\n", len(all), all)
}`,
          expected: "received 6: [a-1 a-2 b-1 b-2 b-3 c-1]",
          hints: [
            "Start one goroutine per input channel that ranges over it and sends each value to `out`.",
            "None of those goroutines can close `out`, because the others may still be sending. Track them with a `sync.WaitGroup`.",
            "Start one more goroutine that does `wg.Wait()` then `close(out)`, and return `out` immediately.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
	"sync"
)

func producer(name string, n int) <-chan string {
	out := make(chan string)
	go func() {
		defer close(out)
		for i := 1; i <= n; i++ {
			out <- fmt.Sprintf("%s-%d", name, i)
		}
	}()
	return out
}

func merge(chans ...<-chan string) <-chan string {
	out := make(chan string)
	var wg sync.WaitGroup
	for _, ch := range chans {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for v := range ch {
				out <- v
			}
		}()
	}
	go func() {
		wg.Wait()
		close(out)
	}()
	return out
}

func main() {
	var all []string
	for s := range merge(producer("a", 2), producer("b", 3), producer("c", 1)) {
		all = append(all, s)
	}
	slices.Sort(all) // arrival order is nondeterministic; sort before printing
	fmt.Printf("received %d: %v\\n", len(all), all)
}`,
          explain: "With many senders, no single sender knows when the stream is over, so a coordinator closes the channel after a WaitGroup barrier. The `wg.Wait()` must run in its own goroutine: if `merge` waited inline, it would block before returning `out`, and nobody would be reading, which is a deadlock.",
        },
      ],
      interview: [
        { q: "Unbuffered vs buffered channels: what is the difference in guarantees?", a: "An unbuffered send completes only when a receiver takes the value, so it synchronises both goroutines. A buffered send completes as soon as there is room, so the sender learns nothing about when (or whether) the value is received. Buffering trades synchronisation for throughput." },
        { q: "Who should close a channel, and what happens if you get it wrong?", a: "The sender, once it knows there will be no more sends. Sending on or closing an already-closed channel panics. With multiple senders, coordinate with a WaitGroup and close from one goroutine after all senders finish. Receivers should never close." },
        { q: "What does receiving from a closed channel return? From a nil channel?", a: "A closed channel returns any buffered values, then the zero value immediately with ok == false. A nil channel blocks forever on both send and receive, which is useful to disable a case in select." },
      ],
    },
    {
      id: "select-timeouts",
      title: "select, timeouts & done channels",
      summary: "Wait on several channels at once, add timeouts and non-blocking operations, and tell goroutines to stop.",
      minutes: 35,
      theory: [
        { type: "p", text: "`select` is like a `switch` whose cases are channel operations. It blocks until one case can proceed and runs it. If several are ready at once it picks one uniformly at random, so never rely on case order for priority." },
        { type: "code", label: "select shapes", code: "select {\ncase msg := <-inbox:\n\thandle(msg)\ncase out <- next: // sends work too\n\tadvance()\ncase <-time.After(500 * time.Millisecond):\n\treturn errTimeout\n}" },
        { type: "h", text: "Non-blocking with default" },
        { type: "p", text: "A `default` case runs when no other case is ready, so the `select` never blocks. Use it for try-send (drop or shed load when a queue is full) and try-receive (poll without waiting). A `for` loop around a `select` with `default` and nothing else is a busy loop that burns a CPU; avoid it." },
        { type: "h", text: "Timeouts and tickers" },
        { type: "list", items: [
          "`time.After(d)` returns a channel that receives once after `d`. Racing it against a result channel is the simplest timeout.",
          "`time.NewTimer(d)` gives you a timer you can `Stop` or `Reset`; prefer it inside long loops. Since Go 1.23 unreferenced timers are garbage-collected even if not stopped, but older code (and older interviewers) will expect you to stop them.",
          "`time.NewTicker(d)` delivers on `ticker.C` every `d`. Always `defer ticker.Stop()`. A ticker drops ticks if the receiver is slow rather than queueing them.",
        ] },
        { type: "warn", text: "When you time out waiting for a goroutine, that goroutine is still running. If its result channel is unbuffered, its eventual send blocks forever: a leak. Give the result channel a buffer of 1, or let the worker also watch a done channel." },
        { type: "h", text: "Done channels: telling goroutines to stop" },
        { type: "p", text: "A `done chan struct{}` that is closed broadcasts to every receiver at once, because a receive on a closed channel succeeds immediately. Workers `select` on `<-done` alongside their real work, and return when it fires. `context.Context` (the last lesson in this level) is this pattern standardised, with deadlines and values added." },
        { type: "code", label: "for-select worker", code: "for {\n\tselect {\n\tcase <-done:\n\t\treturn\n\tcase job := <-jobs:\n\t\tprocess(job)\n\t}\n}" },
        { type: "tip", text: "To stop reading from a channel inside a `for`-`select` once it closes, set the variable to `nil`; its case can never fire again. Loop until all the channels you merge are nil." },
      ],
      example: {
        title: "Timeouts and merging with nil channels",
        code: `package main

import (
	"errors"
	"fmt"
	"slices"
	"time"
)

var errTimeout = errors.New("timed out")

// fetch simulates slow I/O. The buffer of 1 means the goroutine can always
// deliver and exit, even if the caller has already given up.
func fetch(name string, work time.Duration) <-chan string {
	out := make(chan string, 1)
	go func() {
		time.Sleep(work)
		out <- name + " data"
	}()
	return out
}

func fetchWithTimeout(name string, work, limit time.Duration) (string, error) {
	select {
	case v := <-fetch(name, work):
		return v, nil
	case <-time.After(limit):
		return "", fmt.Errorf("%s: %w", name, errTimeout)
	}
}

func words(ws ...string) <-chan string {
	out := make(chan string)
	go func() {
		defer close(out)
		for _, w := range ws {
			out <- w
		}
	}()
	return out
}

func main() {
	v, err := fetchWithTimeout("users", time.Millisecond, time.Second)
	fmt.Println("ok:", v, err)

	_, err = fetchWithTimeout("reports", 300*time.Millisecond, 20*time.Millisecond)
	fmt.Println("error:", err, "| is timeout:", errors.Is(err, errTimeout))

	letters, digits := words("a", "b", "c"), words("1", "2")
	var got []string
	for letters != nil || digits != nil {
		select {
		case w, ok := <-letters:
			if !ok {
				letters = nil // closed: disable this case
				continue
			}
			got = append(got, w)
		case w, ok := <-digits:
			if !ok {
				digits = nil
				continue
			}
			got = append(got, w)
		}
	}
	slices.Sort(got)
	fmt.Println("merged:", got)
}`,
        output: `ok: users data <nil>
error: reports: timed out | is timeout: true
merged: [1 2 a b c]`,
        notes: [
          "The timeouts have wide margins (1ms of work against a 1s limit, 300ms against 20ms), so the outcome never flips.",
          "`select` picks randomly between ready cases, so the merge order varies run to run; sorting makes the output stable.",
        ],
      },
      challenges: [
        {
          id: "try-send",
          title: "Shed load with a non-blocking send",
          task: "Implement `trySend` so it queues the message if the channel has room and returns `true`, or returns `false` immediately when the queue is full, without blocking.",
          starter: `package main

import "fmt"

// trySend queues msg if there is room and reports whether it did. It never blocks.
func trySend(queue chan<- string, msg string) bool {
	// TODO: use select with a default case.
	_, _ = queue, msg
	return false
}

func main() {
	queue := make(chan string, 2)
	for _, msg := range []string{"a", "b", "c"} {
		if trySend(queue, msg) {
			fmt.Println("queued", msg)
		} else {
			fmt.Println("dropped", msg)
		}
	}
	fmt.Println("queue length:", len(queue))
}`,
          expected: `queued a
queued b
dropped c
queue length: 2`,
          hints: [
            "A `select` with a send case and a `default` case tries the send and falls through to `default` if it would block.",
            "`case queue <- msg: return true` and `default: return false`.",
          ],
          solution: `package main

import "fmt"

// trySend queues msg if there is room and reports whether it did. It never blocks.
func trySend(queue chan<- string, msg string) bool {
	select {
	case queue <- msg:
		return true
	default:
		return false
	}
}

func main() {
	queue := make(chan string, 2)
	for _, msg := range []string{"a", "b", "c"} {
		if trySend(queue, msg) {
			fmt.Println("queued", msg)
		} else {
			fmt.Println("dropped", msg)
		}
	}
	fmt.Println("queue length:", len(queue))
}`,
          explain: "This is how you build load shedding: when a bounded queue is full, reject (HTTP 429/503) instead of letting callers pile up. Checking `len(queue) < cap(queue)` before sending would be a race between the check and the send; `select` with `default` is atomic.",
        },
        {
          id: "quit-loop",
          title: "A worker with a quit channel",
          task: "Write `worker`, a `for`-`select` loop that upper-cases each job it receives and records it, until `quit` is closed. Then it must send everything it processed on `report` and return.",
          starter: `package main

import (
	"fmt"
	"strings"
)

func worker(jobs <-chan string, quit <-chan struct{}, report chan<- []string) {
	var done []string
	// TODO: loop: on a job, append strings.ToUpper(job) to done; when quit closes, send done on report and return.
	_, _ = jobs, quit
	_ = strings.ToUpper
	report <- done
}

func main() {
	jobs := make(chan string)
	quit := make(chan struct{})
	report := make(chan []string)
	go worker(jobs, quit, report)

	for _, j := range []string{"invoice", "receipt", "refund"} {
		select {
		case jobs <- j: // unbuffered: returns once the worker has taken the job
		case processed := <-report:
			fmt.Println("worker stopped early with:", processed)
			return
		}
	}
	close(quit)
	fmt.Println("processed:", <-report)
}`,
          expected: "processed: [INVOICE RECEIPT REFUND]",
          hints: [
            "Wrap a `select` in `for { ... }` with two cases: `case job := <-jobs:` and `case <-quit:`.",
            "In the quit case, send `done` on `report` and `return`.",
            "Every job is handed over on an unbuffered channel before `quit` is closed, so the worker always sees all three before the quit signal.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
)

func worker(jobs <-chan string, quit <-chan struct{}, report chan<- []string) {
	var done []string
	for {
		select {
		case job := <-jobs:
			done = append(done, strings.ToUpper(job))
		case <-quit:
			report <- done
			return
		}
	}
}

func main() {
	jobs := make(chan string)
	quit := make(chan struct{})
	report := make(chan []string)
	go worker(jobs, quit, report)

	for _, j := range []string{"invoice", "receipt", "refund"} {
		select {
		case jobs <- j: // unbuffered: returns once the worker has taken the job
		case processed := <-report:
			fmt.Println("worker stopped early with:", processed)
			return
		}
	}
	close(quit)
	fmt.Println("processed:", <-report)
}`,
          explain: "`close(quit)` is a broadcast: it would stop any number of workers at once, which a single value send could not. Because `jobs` is unbuffered, each send completes only when the worker has received it, so all jobs are handled before quit; with a buffered `jobs`, the worker could see quit first and drop queued work.",
        },
        {
          id: "poll-until-ready",
          title: "Poll with a ticker and a deadline",
          task: "Implement `waitReady`: call `check()` immediately, then once per tick, until it returns `true` (return the number of calls) or the overall `limit` passes (return `errNotReady`). Stop the ticker when you are done.",
          starter: `package main

import (
	"errors"
	"fmt"
	"time"
)

var errNotReady = errors.New("service not ready")

// waitReady polls check on every tick until it reports true or limit elapses.
func waitReady(check func() bool, every, limit time.Duration) (int, error) {
	// TODO: time.NewTicker(every) + time.After(limit) inside a for-select loop.
	_, _, _ = check, every, limit
	return 0, errNotReady
}

func main() {
	calls := 0
	readyOnThird := func() bool {
		calls++
		return calls >= 3
	}
	if polls, err := waitReady(readyOnThird, 2*time.Millisecond, time.Second); err == nil {
		fmt.Println("ready after", polls, "polls")
	} else {
		fmt.Println("unexpected:", err)
	}

	never := func() bool { return false }
	if _, err := waitReady(never, 5*time.Millisecond, 20*time.Millisecond); err != nil {
		fmt.Println("gave up:", err)
	}
}`,
          expected: `ready after 3 polls
gave up: service not ready`,
          hints: [
            "Create the ticker with `ticker := time.NewTicker(every)` and `defer ticker.Stop()`. Create `deadline := time.After(limit)` once, outside the loop.",
            "Loop: call `check()`; if true return. Otherwise `select` on `<-ticker.C` (poll again) or `<-deadline` (give up).",
            "If you call `time.After(limit)` inside the loop, the deadline restarts every iteration and never fires.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"time"
)

var errNotReady = errors.New("service not ready")

// waitReady polls check on every tick until it reports true or limit elapses.
func waitReady(check func() bool, every, limit time.Duration) (int, error) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	deadline := time.After(limit)

	for polls := 1; ; polls++ {
		if check() {
			return polls, nil
		}
		select {
		case <-ticker.C:
		case <-deadline:
			return polls, errNotReady
		}
	}
}

func main() {
	calls := 0
	readyOnThird := func() bool {
		calls++
		return calls >= 3
	}
	if polls, err := waitReady(readyOnThird, 2*time.Millisecond, time.Second); err == nil {
		fmt.Println("ready after", polls, "polls")
	} else {
		fmt.Println("unexpected:", err)
	}

	never := func() bool { return false }
	if _, err := waitReady(never, 5*time.Millisecond, 20*time.Millisecond); err != nil {
		fmt.Println("gave up:", err)
	}
}`,
          explain: "This is the shape of every readiness probe, migration wait and \"wait for the DB container\" helper. The key detail is creating the deadline once: a `time.After` inside the loop is a fresh 20ms timer each time, so a check that keeps failing would poll forever.",
        },
        {
          id: "stop-the-losers",
          title: "First result wins, the rest stop",
          task: "`firstOf` queries several replicas and returns the first result. Make the losing replicas give up instead of blocking: `replica` must `select` on `done`, `firstOf` must close `done` after the first result and wait for every replica to return. `main` prints how many replicas gave up.",
          starter: `package main

import (
	"fmt"
	"sync"
)

// replica tries to deliver its result and reports whether it was delivered.
func replica(done <-chan struct{}, out chan<- string) bool {
	// TODO: give up (return false) if done is closed before anyone receives.
	_ = done
	out <- "go.dev"
	return true
}

func firstOf(replicas int) (string, int) {
	out := make(chan string)
	done := make(chan struct{})
	delivered := make([]bool, replicas)

	var wg sync.WaitGroup
	for i := range replicas {
		wg.Add(1)
		go func() {
			defer wg.Done()
			delivered[i] = replica(done, out)
		}()
	}
	result := <-out
	// TODO: tell the other replicas to stop, then wait for all of them.

	gaveUp := 0
	for _, ok := range delivered {
		if !ok {
			gaveUp++
		}
	}
	return result, gaveUp
}

func main() {
	result, gaveUp := firstOf(3)
	fmt.Println("result:", result)
	fmt.Println("replicas that gave up:", gaveUp)
}`,
          expected: `result: go.dev
replicas that gave up: 2`,
          hints: [
            "In `replica`: `select { case out <- \"go.dev\": return true; case <-done: return false }`.",
            "In `firstOf`, after receiving `result`: `close(done)` then `wg.Wait()`. Only then is it safe to read `delivered`.",
            "Exactly one send can succeed, because `firstOf` receives exactly once.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

// replica tries to deliver its result and reports whether it was delivered.
func replica(done <-chan struct{}, out chan<- string) bool {
	select {
	case out <- "go.dev":
		return true
	case <-done:
		return false
	}
}

func firstOf(replicas int) (string, int) {
	out := make(chan string)
	done := make(chan struct{})
	delivered := make([]bool, replicas)

	var wg sync.WaitGroup
	for i := range replicas {
		wg.Add(1)
		go func() {
			defer wg.Done()
			delivered[i] = replica(done, out)
		}()
	}
	result := <-out
	close(done)
	wg.Wait()

	gaveUp := 0
	for _, ok := range delivered {
		if !ok {
			gaveUp++
		}
	}
	return result, gaveUp
}

func main() {
	result, gaveUp := firstOf(3)
	fmt.Println("result:", result)
	fmt.Println("replicas that gave up:", gaveUp)
}`,
          explain: "This is the \"hedged request\" pattern (query replicas, keep the fastest) done without leaks. Closing `done` wakes every blocked replica at once. Waiting on the WaitGroup proves they have all exited, which is what a leak-free API should guarantee before returning. In the starter, the two losers block forever and `delivered` is read while they are still running, which is a data race.",
        },
      ],
      interview: [
        { q: "What does select do when several cases are ready?", a: "It chooses one pseudo-randomly. This prevents starvation but means you cannot encode priority with case order; for priority, check the high-priority channel first in its own non-blocking select." },
        { q: "How do you implement a timeout on a channel operation, and what can leak?", a: "select on the operation and time.After (or a timer/context). If you time out, the goroutine producing the result keeps running; if it sends on an unbuffered channel nobody reads, it leaks. Use a buffer of 1 or make the producer watch a done channel or context." },
        { q: "Why close a done channel instead of sending a value on it?", a: "A send wakes exactly one receiver; a close is observed by every current and future receiver. Closing is a broadcast, so one close stops any number of goroutines." },
      ],
    },
    {
      id: "sync-primitives",
      title: "Mutexes, atomics & sync.Once",
      summary: "Data races and how to prevent them with `sync.Mutex`, `RWMutex`, `sync/atomic` and `sync.Once`, and when to reach for a lock instead of a channel.",
      minutes: 35,
      theory: [
        { type: "p", text: "A data race happens when two goroutines access the same memory concurrently and at least one access is a write, with no synchronisation ordering them. The result is undefined: lost updates, torn reads, and corrupted maps (Go deliberately crashes with \"concurrent map writes\" when it notices)." },
        { type: "code", label: "racy (do not ship)", code: "count := 0\nvar wg sync.WaitGroup\nfor range 1000 {\n\twg.Add(1)\n\tgo func() {\n\t\tdefer wg.Done()\n\t\tcount++ // read, add, write: three steps that interleave\n\t}()\n}\nwg.Wait()\nfmt.Println(count) // often less than 1000" },
        { type: "tip", text: "Run tests and local programs with `-race` (`go test -race ./...`, `go run -race .`). The race detector instruments memory accesses and reports races that actually happen during the run, with both stack traces. Put it in CI." },
        { type: "h", text: "sync.Mutex and sync.RWMutex" },
        { type: "list", items: [
          "`mu.Lock()` / `mu.Unlock()` guard a critical section; follow `Lock` with `defer mu.Unlock()` so panics and early returns cannot leave it locked.",
          "Keep the mutex next to the data it protects, usually as an unexported struct field, and use pointer receivers. Copying a struct copies its mutex; `go vet` reports this (copylocks).",
          "`sync.RWMutex` allows many concurrent readers (`RLock`/`RUnlock`) or one writer (`Lock`). It only pays off for read-heavy data with non-trivial read sections; for tiny critical sections a plain `Mutex` is often faster.",
          "Go mutexes are not reentrant: locking a mutex you already hold deadlocks.",
        ] },
        { type: "warn", text: "When a goroutine needs two locks, every goroutine must take them in the same global order (for example by ID). Two goroutines taking A-then-B and B-then-A will eventually deadlock." },
        { type: "h", text: "sync/atomic" },
        { type: "p", text: "For a single counter or flag, the typed atomics (`atomic.Int64`, `atomic.Int32`, `atomic.Bool`, `atomic.Pointer[T]`, Go 1.19+) are lock-free and hard to misuse: `hits.Add(1)`, `hits.Load()`, `flag.CompareAndSwap(false, true)`. Atomics make one operation indivisible; they do not make a sequence of operations atomic, so use a mutex when several fields must change together." },
        { type: "h", text: "sync.Once and friends" },
        { type: "p", text: "`once.Do(f)` runs `f` exactly once even if many goroutines call it at the same time; the others wait until it has finished. Go 1.21 added `sync.OnceValue(f)` and `sync.OnceValues(f)`, which wrap a function so the first call computes the result and every later call returns the cached value. They are the idiomatic lazy singleton." },
        { type: "h", text: "sync.Map vs map + mutex" },
        { type: "p", text: "`sync.Map` is optimised for two cases: keys written once and read many times (caches that only grow), or goroutines working on disjoint key sets. For everything else a plain `map` guarded by a `Mutex` or `RWMutex` is simpler, type-safe and usually as fast." },
        { type: "h", text: "Channels or mutexes?" },
        { type: "list", items: [
          "Channels: transferring ownership of data, distributing work, signalling events, pipelines.",
          "Mutexes: protecting shared state such as caches, counters and connection pools, where goroutines take turns touching the same structure.",
          "Rule of thumb from the Go wiki: use whichever is most expressive and simplest. A mutex around a map is not un-Go-like.",
        ] },
      ],
      example: {
        title: "A mutex-guarded map, an atomic counter and Once",
        code: `package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

// SafeCounter is safe for concurrent use. The mutex guards counts.
type SafeCounter struct {
	mu     sync.Mutex
	counts map[string]int
}

func (c *SafeCounter) Inc(key string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.counts[key]++
}

func (c *SafeCounter) Value(key string) int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.counts[key]
}

func main() {
	c := SafeCounter{counts: map[string]int{}}
	var hits atomic.Int64

	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			key := "even"
			if i%2 == 1 {
				key = "odd"
			}
			c.Inc(key)
			hits.Add(1)
		}()
	}
	wg.Wait()
	fmt.Println("even:", c.Value("even"), "odd:", c.Value("odd"))
	fmt.Println("hits:", hits.Load())

	var once sync.Once
	for range 3 {
		once.Do(func() { fmt.Println("init runs once") })
	}
}`,
        output: `even: 50 odd: 50
hits: 100
init runs once`,
        notes: [
          "Remove the `Lock`/`Unlock` calls and run with `go run -race .` to see the detector report the map access, or the runtime crash with \"concurrent map writes\".",
          "`SafeCounter` is used through a pointer (`c.Inc` takes `&c` automatically because `c` is addressable). Passing it by value would copy the mutex.",
        ],
      },
      challenges: [
        {
          id: "fix-racy-counter",
          title: "Fix the racy counter",
          task: "Fifty goroutines each record 1000 hits, but the total comes out wrong (try `go run -race .`). Protect `hits` with a `sync.Mutex` so the count is always exact.",
          starter: `package main

import (
	"fmt"
	"sync"
)

type stats struct {
	hits int
	// TODO: add a mutex that guards hits
}

func (s *stats) record() {
	s.hits++ // TODO: data race
}

func main() {
	var s stats
	var wg sync.WaitGroup
	for range 50 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for range 1000 {
				s.record()
			}
		}()
	}
	wg.Wait()
	fmt.Println("hits:", s.hits)
}`,
          expected: "hits: 50000",
          hints: [
            "Add `mu sync.Mutex` as a field of `stats`.",
            "In `record`: `s.mu.Lock()`, `defer s.mu.Unlock()`, then `s.hits++`.",
            "Reading `s.hits` in `main` after `wg.Wait()` is safe: Wait orders it after every write.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

type stats struct {
	mu   sync.Mutex
	hits int
}

func (s *stats) record() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.hits++
}

func main() {
	var s stats
	var wg sync.WaitGroup
	for range 50 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for range 1000 {
				s.record()
			}
		}()
	}
	wg.Wait()
	fmt.Println("hits:", s.hits)
}`,
          explain: "`hits++` is a read-modify-write; two goroutines can read the same old value and both write old+1, losing an update. The mutex makes the three steps a critical section. `record` must have a pointer receiver; with a value receiver each call would lock a copy of the mutex and protect nothing.",
        },
        {
          id: "atomic-metrics",
          title: "Lock-free request metrics",
          task: "Replace the racy `int64` fields with `atomic.Int64` so concurrent handlers can count requests and failures without a mutex. Every tenth request fails.",
          starter: `package main

import (
	"fmt"
	"sync"
)

type metrics struct {
	requests int64 // TODO: make these atomic
	failures int64
}

func handle(m *metrics, id int) {
	m.requests++
	if id%10 == 0 {
		m.failures++
	}
}

func main() {
	var m metrics
	var wg sync.WaitGroup
	for id := range 200 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			handle(&m, id)
		}()
	}
	wg.Wait()
	fmt.Println("requests:", m.requests)
	fmt.Println("failures:", m.failures)
}`,
          expected: `requests: 200
failures: 20`,
          hints: [
            "Import `sync/atomic` and change the fields to `atomic.Int64`.",
            "Increment with `m.requests.Add(1)` and read with `m.requests.Load()`.",
            "The typed atomics must not be copied after first use, so keep passing `*metrics`.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

type metrics struct {
	requests atomic.Int64
	failures atomic.Int64
}

func handle(m *metrics, id int) {
	m.requests.Add(1)
	if id%10 == 0 {
		m.failures.Add(1)
	}
}

func main() {
	var m metrics
	var wg sync.WaitGroup
	for id := range 200 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			handle(&m, id)
		}()
	}
	wg.Wait()
	fmt.Println("requests:", m.requests.Load())
	fmt.Println("failures:", m.failures.Load())
}`,
          explain: "Independent counters are the ideal atomic use case: each update is one indivisible operation and no invariant ties the two fields together. If you needed \"failures never exceeds requests\" to hold for every reader at every instant, you would need a mutex around both updates.",
        },
        {
          id: "load-once",
          title: "Load config exactly once",
          task: "Ten goroutines need the config at startup, and loading it is expensive. Make `getConfig` load it only once, however many goroutines call it at the same time, using `sync.OnceValue`.",
          starter: `package main

import (
	"fmt"
	"sync"
)

type config struct {
	env     string
	workers int
}

var loads int

func loadConfig() config {
	loads++ // stands in for reading files, env vars, secrets
	return config{env: "prod", workers: 8}
}

// TODO: make this load only once, safely, using sync.OnceValue.
func getConfig() config {
	return loadConfig()
}

func main() {
	cfgs := make([]config, 10)
	var wg sync.WaitGroup
	for i := range cfgs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			cfgs[i] = getConfig()
		}()
	}
	wg.Wait()
	fmt.Println("loads:", loads)
	fmt.Printf("env: %s, workers: %d\\n", cfgs[9].env, cfgs[9].workers)
}`,
          expected: `loads: 1
env: prod, workers: 8`,
          hints: [
            "`sync.OnceValue(f)` returns a new function; calling it runs `f` the first time and returns the cached result after that.",
            "Replace the `getConfig` function with a package-level variable: `var getConfig = sync.OnceValue(loadConfig)`. Call sites do not change.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

type config struct {
	env     string
	workers int
}

var loads int

func loadConfig() config {
	loads++ // stands in for reading files, env vars, secrets
	return config{env: "prod", workers: 8}
}

// getConfig loads the config on first use; concurrent callers wait for that one load.
var getConfig = sync.OnceValue(loadConfig)

func main() {
	cfgs := make([]config, 10)
	var wg sync.WaitGroup
	for i := range cfgs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			cfgs[i] = getConfig()
		}()
	}
	wg.Wait()
	fmt.Println("loads:", loads)
	fmt.Printf("env: %s, workers: %d\\n", cfgs[9].env, cfgs[9].workers)
}`,
          explain: "Once guarantees both \"exactly one call\" and that every caller sees the fully initialised result: the other nine block until the first finishes. A hand-rolled `if cfg == nil { cfg = load() }` races and can load several times. Use `sync.OnceValues` when the loader also returns an error.",
        },
        {
          id: "bank-transfer",
          title: "Deadlock-free transfers",
          task: "Implement `transfer` so it locks both accounts while moving money. Transfers run concurrently in both directions, so a naive \"lock from, then lock to\" will eventually deadlock. Lock in a consistent order (by account ID) instead.",
          starter: `package main

import (
	"fmt"
	"sync"
)

type account struct {
	id      int
	mu      sync.Mutex
	balance int
}

// transfer moves amount from one account to another, holding both locks.
func transfer(from, to *account, amount int) {
	// TODO: lock both accounts, lower id first, and unlock both when done.
	from.balance -= amount
	to.balance += amount
}

func main() {
	a := &account{id: 1, balance: 100}
	b := &account{id: 2, balance: 100}

	var wg sync.WaitGroup
	for i := range 150 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if i < 100 {
				transfer(a, b, 1)
			} else {
				transfer(b, a, 1)
			}
		}()
	}
	wg.Wait()
	fmt.Println("A:", a.balance)
	fmt.Println("B:", b.balance)
	fmt.Println("total:", a.balance+b.balance)
}`,
          expected: `A: 50
B: 150
total: 200`,
          hints: [
            "Pick `first, second := from, to` and swap them if `to.id < from.id`.",
            "`first.mu.Lock(); defer first.mu.Unlock(); second.mu.Lock(); defer second.mu.Unlock()`.",
            "With a fixed order no goroutine can hold the higher lock while waiting for the lower one, so the wait-for cycle that causes deadlock cannot form.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

type account struct {
	id      int
	mu      sync.Mutex
	balance int
}

// transfer moves amount from one account to another, holding both locks.
// Locks are always taken in id order, so opposite transfers cannot deadlock.
func transfer(from, to *account, amount int) {
	first, second := from, to
	if to.id < from.id {
		first, second = to, from
	}
	first.mu.Lock()
	defer first.mu.Unlock()
	second.mu.Lock()
	defer second.mu.Unlock()

	from.balance -= amount
	to.balance += amount
}

func main() {
	a := &account{id: 1, balance: 100}
	b := &account{id: 2, balance: 100}

	var wg sync.WaitGroup
	for i := range 150 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if i < 100 {
				transfer(a, b, 1)
			} else {
				transfer(b, a, 1)
			}
		}()
	}
	wg.Wait()
	fmt.Println("A:", a.balance)
	fmt.Println("B:", b.balance)
	fmt.Println("total:", a.balance+b.balance)
}`,
          explain: "Deadlock needs four conditions (Coffman): mutual exclusion, hold-and-wait, no preemption and a circular wait. Global lock ordering removes the circular wait. Databases do the same thing, and it is why \"lock rows in primary-key order\" is a standard fix for transaction deadlocks.",
        },
      ],
      interview: [
        { q: "What is a data race and how do you find one in Go?", a: "Two goroutines accessing the same memory concurrently, at least one writing, without synchronisation. Run go test -race / go run -race: the race detector reports races that occur during execution, with stack traces for both accesses. It only finds races your tests exercise, so run it in CI." },
        { q: "When would you use a mutex instead of a channel?", a: "When goroutines share state that they take turns modifying (caches, counters, pools). Channels fit transferring ownership, distributing work and signalling. Pick whichever expresses the design most simply." },
        { q: "When is sync.Map a better choice than map + RWMutex?", a: "For append-only/read-mostly caches where keys are written once and read many times, or when goroutines touch disjoint key sets. Otherwise a typed map with a mutex is simpler and comparably fast." },
      ],
    },
    {
      id: "worker-pools",
      title: "Worker pools & bounded concurrency",
      summary: "Process many jobs with a fixed number of goroutines, keep results in order, cap in-flight work with a semaphore and stop on the first error.",
      minutes: 40,
      theory: [
        { type: "p", text: "Starting one goroutine per item is fine for ten items and dangerous for a million: each goroutine is cheap, but the work it does (open sockets, DB connections, memory buffers, API rate limits) is not. Bounded concurrency means at most N pieces of work run at once." },
        { type: "h", text: "The worker pool" },
        { type: "list", items: [
          "A `jobs` channel feeds work, and N worker goroutines `range` over it.",
          "Workers send to a `results` channel. A separate goroutine waits for all workers (WaitGroup) and then closes `results`.",
          "The producer closes `jobs` when it has sent everything, which ends every worker's `range`.",
          "Results arrive in completion order. To restore input order, send the index with each job and write `out[index]`.",
        ] },
        { type: "code", label: "pool skeleton", code: "jobs := make(chan job)\nresults := make(chan result)\nvar wg sync.WaitGroup\nfor range workers {\n\twg.Add(1)\n\tgo func() {\n\t\tdefer wg.Done()\n\t\tfor j := range jobs {\n\t\t\tresults <- process(j)\n\t\t}\n\t}()\n}\ngo func() { feed(jobs); close(jobs) }()\ngo func() { wg.Wait(); close(results) }()\nfor r := range results { collect(r) }" },
        { type: "h", text: "A semaphore from a buffered channel" },
        { type: "p", text: "When you already have a goroutine per item and only need to cap how many do the expensive part at once, a buffered channel is a counting semaphore: `sem := make(chan struct{}, limit)`; acquire with `sem <- struct{}{}`, release with `<-sem` (deferred). The send blocks once `limit` slots are taken." },
        { type: "h", text: "Errors: the errgroup pattern" },
        { type: "p", text: "`golang.org/x/sync/errgroup` is the production tool: `g.Go(func() error)` starts a task, `g.Wait()` returns the first non-nil error, `errgroup.WithContext` cancels the others when one fails, and `g.SetLimit(n)` bounds concurrency. Its core is about fifteen lines (a WaitGroup, a `sync.Once` to keep the first error, and an optional cancel), which is why interviewers like asking you to write it." },
        { type: "tip", text: "Decide up front whether you want fail-fast (first error wins, cancel the rest, as errgroup does) or collect-all (process everything and report every failure, as a batch import does). They are different APIs." },
        { type: "warn", text: "Each worker must keep draining `jobs` or exit through a cancellation path. If a worker returns early on error while the producer is still sending on an unbuffered `jobs`, the producer blocks forever." },
      ],
      example: {
        title: "Three workers, eight jobs, results in input order",
        code: `package main

import (
	"fmt"
	"sync"
)

type job struct {
	index int
	n     int
}

type result struct {
	index int
	value int
}

func worker(jobs <-chan job, results chan<- result, wg *sync.WaitGroup) {
	defer wg.Done()
	for j := range jobs {
		results <- result{index: j.index, value: j.n * j.n}
	}
}

func main() {
	inputs := []int{3, 1, 4, 1, 5, 9, 2, 6}
	const workers = 3

	jobs := make(chan job)
	results := make(chan result)
	var wg sync.WaitGroup
	for range workers {
		wg.Add(1)
		go worker(jobs, results, &wg)
	}

	go func() {
		for i, n := range inputs {
			jobs <- job{index: i, n: n}
		}
		close(jobs) // ends every worker's range
	}()
	go func() {
		wg.Wait()
		close(results) // ends main's range below
	}()

	out := make([]int, len(inputs))
	for r := range results {
		out[r.index] = r.value // completion order varies; the index restores input order
	}
	fmt.Println("inputs: ", inputs)
	fmt.Println("squares:", out)
}`,
        output: `inputs:  [3 1 4 1 5 9 2 6]
squares: [9 1 16 1 25 81 4 36]`,
        notes: [
          "Three goroutines do all the work no matter how long `inputs` is. Change `workers` and the output stays the same.",
          "`main` is the only goroutine that touches `out`, so it needs no lock.",
        ],
      },
      challenges: [
        {
          id: "semaphore",
          title: "Cap downloads with a semaphore",
          task: "Six downloads start at once, but the server allows at most two concurrent connections. Add a buffered-channel semaphore so no more than `limit` downloads run at the same time. The `gauge` records the peak.",
          starter: `package main

import (
	"fmt"
	"sync"
	"time"
)

// gauge tracks how many downloads are in flight and the highest that number reached.
type gauge struct {
	mu      sync.Mutex
	current int
	peak    int
}

func (g *gauge) enter() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.current++
	g.peak = max(g.peak, g.current)
}

func (g *gauge) leave() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.current--
}

func download(id int, g *gauge) string {
	g.enter()
	defer g.leave()
	time.Sleep(5 * time.Millisecond)
	return fmt.Sprintf("file-%d", id)
}

func main() {
	const limit = 2
	var g gauge
	files := make([]string, 6)

	var wg sync.WaitGroup
	for i := range files {
		wg.Add(1)
		go func() {
			defer wg.Done()
			// TODO: acquire a semaphore slot before downloading, release it after.
			files[i] = download(i, &g)
		}()
	}
	wg.Wait()
	fmt.Println(files)
	fmt.Println("peak within limit:", g.peak <= limit)
}`,
          expected: `[file-0 file-1 file-2 file-3 file-4 file-5]
peak within limit: true`,
          hints: [
            "Create `sem := make(chan struct{}, limit)` before the loop.",
            "Inside the goroutine: `sem <- struct{}{}` to acquire and `defer func() { <-sem }()` to release.",
            "`struct{}` takes zero bytes, so the channel carries pure permission, no data.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
	"time"
)

// gauge tracks how many downloads are in flight and the highest that number reached.
type gauge struct {
	mu      sync.Mutex
	current int
	peak    int
}

func (g *gauge) enter() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.current++
	g.peak = max(g.peak, g.current)
}

func (g *gauge) leave() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.current--
}

func download(id int, g *gauge) string {
	g.enter()
	defer g.leave()
	time.Sleep(5 * time.Millisecond)
	return fmt.Sprintf("file-%d", id)
}

func main() {
	const limit = 2
	var g gauge
	files := make([]string, 6)
	sem := make(chan struct{}, limit)

	var wg sync.WaitGroup
	for i := range files {
		wg.Add(1)
		go func() {
			defer wg.Done()
			sem <- struct{}{}        // acquire: blocks while limit downloads are running
			defer func() { <-sem }() // release
			files[i] = download(i, &g)
		}()
	}
	wg.Wait()
	fmt.Println(files)
	fmt.Println("peak within limit:", g.peak <= limit)
}`,
          explain: "The buffer size is the number of permits. This is the lightest way to bound concurrency when work arrives as goroutines rather than jobs on a queue. For weighted permits (\"this job needs 3 slots\") use `golang.org/x/sync/semaphore`.",
        },
        {
          id: "ordered-map",
          title: "A generic, ordered parallel map",
          task: "Implement `parallelMap(workers, in, fn)`, which applies `fn` to every element using exactly `workers` goroutines and returns the results in input order.",
          starter: `package main

import (
	"fmt"
	"strings"
)

// parallelMap applies fn to every element of in using a fixed pool of workers.
// The output has the same order as the input.
func parallelMap[T, R any](workers int, in []T, fn func(T) R) []R {
	out := make([]R, len(in))
	// TODO: start workers goroutines that read indexes from a channel and fill out[i].
	_, _ = workers, fn
	return out
}

func main() {
	names := []string{"ada", "grace", "linus", "rob", "ken", "russ"}
	upper := parallelMap(3, names, strings.ToUpper)
	lengths := parallelMap(2, names, func(s string) int { return len(s) })
	fmt.Println(upper)
	fmt.Println(lengths)
}`,
          expected: `[ADA GRACE LINUS ROB KEN RUSS]
[3 5 5 3 3 4]`,
          hints: [
            "You only need to send indexes: `idx := make(chan int)`. A worker does `for i := range idx { out[i] = fn(in[i]) }`.",
            "Feed the indexes from the calling goroutine after starting the workers, then `close(idx)` and `wg.Wait()`.",
            "No results channel is needed: each index is written by exactly one worker.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
	"sync"
)

// parallelMap applies fn to every element of in using a fixed pool of workers.
// The output has the same order as the input.
func parallelMap[T, R any](workers int, in []T, fn func(T) R) []R {
	out := make([]R, len(in))
	idx := make(chan int)

	var wg sync.WaitGroup
	for range workers {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := range idx {
				out[i] = fn(in[i])
			}
		}()
	}
	for i := range in {
		idx <- i
	}
	close(idx)
	wg.Wait()
	return out
}

func main() {
	names := []string{"ada", "grace", "linus", "rob", "ken", "russ"}
	upper := parallelMap(3, names, strings.ToUpper)
	lengths := parallelMap(2, names, func(s string) int { return len(s) })
	fmt.Println(upper)
	fmt.Println(lengths)
}`,
          explain: "Sending indexes instead of values avoids a results channel and an ordering step entirely. Each `out[i]` is written by exactly one worker and read only after `wg.Wait()`, so the code is race-free. Generics make this a reusable utility for any element and result types.",
        },
        {
          id: "first-error-group",
          title: "Write a mini errgroup",
          task: "Implement `Group`: `Go` runs a task in a goroutine, and `Wait` blocks until every task has returned, then returns the first error any task produced (or nil). Use only the standard library.",
          starter: `package main

import (
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
)

// Group runs tasks concurrently and reports the first error.
type Group struct {
	wg      sync.WaitGroup
	errOnce sync.Once
	err     error
}

func (g *Group) Go(task func() error) {
	// TODO: run task in a goroutine and record its error if it is the first one.
	_ = task()
}

func (g *Group) Wait() error {
	// TODO: wait for every task, then return the first error.
	return nil
}

var errBadInput = errors.New("bad input")

func main() {
	var g Group
	var succeeded atomic.Int32
	for id := 1; id <= 5; id++ {
		g.Go(func() error {
			if id == 3 {
				return fmt.Errorf("task %d: %w", id, errBadInput)
			}
			succeeded.Add(1)
			return nil
		})
	}
	err := g.Wait()
	fmt.Println("succeeded:", succeeded.Load())
	fmt.Println("error:", err)
	fmt.Println("is bad input:", errors.Is(err, errBadInput))
}`,
          expected: `succeeded: 4
error: task 3: bad input
is bad input: true`,
          hints: [
            "In `Go`: `g.wg.Add(1)`, then a goroutine that defers `g.wg.Done()` and, if `task()` fails, does `g.errOnce.Do(func() { g.err = err })`.",
            "`Wait` is `g.wg.Wait(); return g.err`. Reading `g.err` after `Wait` is safe because `Wait` orders it after every write.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
)

// Group runs tasks concurrently and reports the first error.
type Group struct {
	wg      sync.WaitGroup
	errOnce sync.Once
	err     error
}

func (g *Group) Go(task func() error) {
	g.wg.Add(1)
	go func() {
		defer g.wg.Done()
		if err := task(); err != nil {
			g.errOnce.Do(func() { g.err = err })
		}
	}()
}

func (g *Group) Wait() error {
	g.wg.Wait()
	return g.err
}

var errBadInput = errors.New("bad input")

func main() {
	var g Group
	var succeeded atomic.Int32
	for id := 1; id <= 5; id++ {
		g.Go(func() error {
			if id == 3 {
				return fmt.Errorf("task %d: %w", id, errBadInput)
			}
			succeeded.Add(1)
			return nil
		})
	}
	err := g.Wait()
	fmt.Println("succeeded:", succeeded.Load())
	fmt.Println("error:", err)
	fmt.Println("is bad input:", errors.Is(err, errBadInput))
}`,
          explain: "This is essentially the real `errgroup.Group` minus context cancellation and `SetLimit`. `sync.Once` makes \"keep only the first error\" race-free without a mutex. To add fail-fast, create a `context.WithCancelCause` in a constructor and call the cancel function inside the `Once` (the next lesson covers contexts).",
        },
        {
          id: "batch-with-errors",
          title: "Batch processing that reports every failure",
          task: "Implement `processAll(orders, workers)` with a pool of `workers` goroutines. Return the receipts of successful orders in input order, plus every failure in input order joined with `errors.Join`. One bad order must not stop the rest.",
          starter: `package main

import (
	"errors"
	"fmt"
)

type order struct {
	id  string
	qty int
}

func process(o order) (string, error) {
	if o.qty <= 0 {
		return "", fmt.Errorf("order %s: quantity must be positive", o.id)
	}
	return fmt.Sprintf("%s x%d", o.id, o.qty), nil
}

// processAll processes orders with a fixed pool of workers. It returns the receipts
// of successful orders and all failures, both in input order.
func processAll(orders []order, workers int) ([]string, error) {
	// TODO: worker pool over indexes, index-addressed receipts and errors.
	_, _ = orders, workers
	return nil, errors.New("not implemented")
}

func main() {
	orders := []order{{"A-1", 2}, {"A-2", 0}, {"A-3", 1}, {"A-4", -1}, {"A-5", 4}}
	receipts, err := processAll(orders, 3)
	fmt.Println("receipts:", receipts)
	if err != nil {
		fmt.Println("errors:")
		fmt.Println(err)
	}
}`,
          expected: `receipts: [A-1 x2 A-3 x1 A-5 x4]
errors:
order A-2: quantity must be positive
order A-4: quantity must be positive`,
          hints: [
            "Preallocate `receipts := make([]string, len(orders))` and `errs := make([]error, len(orders))`; worker handling index `i` writes only slot `i`.",
            "After `wg.Wait()`, build the final receipts by keeping the slots whose `errs[i] == nil`.",
            "`errors.Join(errs...)` ignores the nil entries.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"sync"
)

type order struct {
	id  string
	qty int
}

func process(o order) (string, error) {
	if o.qty <= 0 {
		return "", fmt.Errorf("order %s: quantity must be positive", o.id)
	}
	return fmt.Sprintf("%s x%d", o.id, o.qty), nil
}

// processAll processes orders with a fixed pool of workers. It returns the receipts
// of successful orders and all failures, both in input order.
func processAll(orders []order, workers int) ([]string, error) {
	receipts := make([]string, len(orders))
	errs := make([]error, len(orders))
	idx := make(chan int)

	var wg sync.WaitGroup
	for range workers {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := range idx {
				receipts[i], errs[i] = process(orders[i])
			}
		}()
	}
	for i := range orders {
		idx <- i
	}
	close(idx)
	wg.Wait()

	var ok []string
	for i, r := range receipts {
		if errs[i] == nil {
			ok = append(ok, r)
		}
	}
	return ok, errors.Join(errs...)
}

func main() {
	orders := []order{{"A-1", 2}, {"A-2", 0}, {"A-3", 1}, {"A-4", -1}, {"A-5", 4}}
	receipts, err := processAll(orders, 3)
	fmt.Println("receipts:", receipts)
	if err != nil {
		fmt.Println("errors:")
		fmt.Println(err)
	}
}`,
          explain: "This is the collect-all counterpart to errgroup's fail-fast: right for imports, notifications and reconciliation jobs where one bad row should be reported, not abort the batch. Index-addressed slots keep both outputs deterministic, and a partial result plus a joined error is a common, honest return shape.",
        },
      ],
      interview: [
        { q: "How do you limit the number of goroutines doing work at once?", a: "Either a fixed worker pool (N goroutines ranging over a jobs channel) or a semaphore (buffered channel of size N acquired before the expensive part). errgroup's SetLimit and x/sync/semaphore are library versions." },
        { q: "How do you keep results in input order when workers finish in random order?", a: "Carry the input index with each job and write results into a preallocated slice at that index (or sort by index afterwards). Each slot is written by exactly one goroutine, so no lock is needed." },
        { q: "How would you implement errgroup yourself?", a: "A WaitGroup to wait for tasks, a sync.Once to record the first error, and optionally a context cancel func called inside the Once so the remaining tasks stop. Wait() waits and returns the stored error." },
      ],
    },
    {
      id: "context",
      title: "context: cancellation, deadlines & values",
      summary: "Propagate cancellation and deadlines through call chains and goroutines, and use request-scoped values without abusing them.",
      minutes: 35,
      theory: [
        { type: "p", text: "`context.Context` carries a cancellation signal, an optional deadline and request-scoped values across API boundaries. By convention it is the first parameter, named `ctx`, of any function that does I/O or may block: `func (s *Store) Get(ctx context.Context, id string)`. Never store it in a struct; pass it down." },
        { type: "h", text: "Creating contexts" },
        { type: "list", items: [
          "`context.Background()` is the root, used in `main`, tests and at the top of a request. `context.TODO()` marks code that should get a real context later.",
          "`ctx, cancel := context.WithCancel(parent)` returns a child you cancel manually.",
          "`context.WithTimeout(parent, d)` and `WithDeadline(parent, t)` cancel automatically. A child can only shorten its parent's deadline, never extend it.",
          "Every `With*` returns a `cancel` func; always `defer cancel()` to release the timer and the parent's reference. `go vet` warns (lostcancel) if you drop it.",
        ] },
        { type: "h", text: "Listening for cancellation" },
        { type: "p", text: "`ctx.Done()` returns a channel that closes when the context is cancelled or its deadline passes; `select` on it next to your real work. Afterwards `ctx.Err()` returns `context.Canceled` or `context.DeadlineExceeded` (check with `errors.Is`). Cancelling a parent cancels every descendant, so one `cancel()` at the top of a request stops all the goroutines and queries it spawned." },
        { type: "code", label: "the standard shape", code: "select {\ncase <-ctx.Done():\n\treturn ctx.Err()\ncase res := <-resultCh:\n\treturn handle(res)\n}" },
        { type: "h", text: "Values, and how not to misuse them" },
        { type: "p", text: "`context.WithValue(ctx, key, val)` attaches request-scoped data that crosses API boundaries: request IDs, trace spans, the authenticated user. Use an unexported key type (`type ctxKey struct{}`) so other packages cannot collide with your key, and expose typed helpers like `WithUser(ctx, u)` and `UserFrom(ctx)`." },
        { type: "warn", text: "Do not pass optional parameters, loggers, DB handles or config through context values. They become invisible dependencies with no type checking. If a function needs something to do its job, make it a parameter or a struct field." },
        { type: "h", text: "Causes and AfterFunc (Go 1.20+)" },
        { type: "list", items: [
          "`WithCancelCause` / `WithTimeoutCause` let you record why a context ended. `ctx.Err()` stays `Canceled` / `DeadlineExceeded` for compatibility, while `context.Cause(ctx)` returns your specific error.",
          "`context.AfterFunc(ctx, f)` runs `f` in its own goroutine once `ctx` is done, which is handy for cleanup such as releasing a reservation or closing a connection. It returns a `stop` func to unregister it.",
          "`context.WithoutCancel(ctx)` keeps the values but drops cancellation, for work that must outlive the request (for example an audit write).",
        ] },
        { type: "tip", text: "`net/http` gives every request a context (`r.Context()`) that is cancelled when the client disconnects. `database/sql` (`QueryContext`) and `http.NewRequestWithContext` honour it, so passing `ctx` all the way down means abandoned requests stop using your database." },
      ],
      example: {
        title: "Timeouts, cancellation and propagation",
        code: `package main

import (
	"context"
	"errors"
	"fmt"
	"time"
)

// slowOp simulates I/O that respects cancellation.
func slowOp(ctx context.Context, work time.Duration) (string, error) {
	select {
	case <-time.After(work):
		return "done", nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

func main() {
	ctx := context.Background()

	v, err := slowOp(ctx, time.Millisecond)
	fmt.Println("1:", v, err)

	tctx, cancel := context.WithTimeout(ctx, 20*time.Millisecond)
	defer cancel()
	_, err = slowOp(tctx, 300*time.Millisecond)
	fmt.Println("2:", err, "| deadline?", errors.Is(err, context.DeadlineExceeded))

	cctx, cancelNow := context.WithCancel(ctx)
	cancelNow() // already cancelled before the call
	_, err = slowOp(cctx, 300*time.Millisecond)
	fmt.Println("3:", err)

	parent, cancelParent := context.WithCancel(ctx)
	child, cancelChild := context.WithTimeout(parent, time.Hour)
	defer cancelChild()
	cancelParent() // cancelling the parent cancels the child too
	<-child.Done()
	fmt.Println("4: child:", child.Err())
}`,
        output: `1: done <nil>
2: context deadline exceeded | deadline? true
3: context canceled
4: child: context canceled`,
        notes: [
          "`context.Background().Done()` returns nil, and a receive from a nil channel blocks forever, so case 1 simply waits for the work.",
          "Case 4 shows propagation: the child's one-hour timeout is irrelevant once its parent is cancelled.",
        ],
      },
      challenges: [
        {
          id: "respect-cancel",
          title: "Make a slow function cancellable",
          task: "`slowSquare` ignores its context, so the second call waits the full 300ms even though its deadline is 20ms. Make it return `ctx.Err()` as soon as the context is done.",
          starter: `package main

import (
	"context"
	"fmt"
	"time"
)

func slowSquare(ctx context.Context, n int, work time.Duration) (int, error) {
	// TODO: race the work against ctx.Done() instead of sleeping blindly.
	_ = ctx
	time.Sleep(work)
	return n * n, nil
}

func main() {
	if v, err := slowSquare(context.Background(), 7, time.Millisecond); err == nil {
		fmt.Println("ok:", v)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	if _, err := slowSquare(ctx, 9, 300*time.Millisecond); err != nil {
		fmt.Println("error:", err)
	} else {
		fmt.Println("error: none, the deadline was ignored")
	}
}`,
          expected: `ok: 49
error: context deadline exceeded`,
          hints: [
            "Replace `time.Sleep` with a `select` over `time.After(work)` and `ctx.Done()`.",
            "In the `ctx.Done()` case return `0, ctx.Err()`.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
	"time"
)

func slowSquare(ctx context.Context, n int, work time.Duration) (int, error) {
	select {
	case <-time.After(work):
		return n * n, nil
	case <-ctx.Done():
		return 0, ctx.Err()
	}
}

func main() {
	if v, err := slowSquare(context.Background(), 7, time.Millisecond); err == nil {
		fmt.Println("ok:", v)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	if _, err := slowSquare(ctx, 9, 300*time.Millisecond); err != nil {
		fmt.Println("error:", err)
	} else {
		fmt.Println("error: none, the deadline was ignored")
	}
}`,
          explain: "Accepting a `ctx` is a promise to honour it. A context does not stop anything by itself; it is cooperative, so code must check `Done()` at blocking points. Library calls such as `QueryContext` do that for you, which is why you pass `ctx` through instead of dropping it.",
        },
        {
          id: "request-id",
          title: "Request IDs with typed context keys",
          task: "Implement `WithRequestID` and `RequestID` using `context.WithValue` and an unexported key type, so every log line in the request's call chain carries its ID and code outside a request logs `none`.",
          starter: `package main

import (
	"context"
	"fmt"
)

type requestIDKey struct{}

// WithRequestID returns a copy of ctx carrying id.
func WithRequestID(ctx context.Context, id string) context.Context {
	// TODO: store id under requestIDKey{}.
	_ = id
	return ctx
}

// RequestID returns the request ID stored in ctx, if any.
func RequestID(ctx context.Context) (string, bool) {
	// TODO: read it back with a type assertion.
	_ = ctx
	return "", false
}

func logf(ctx context.Context, msg string) {
	id, ok := RequestID(ctx)
	if !ok {
		id = "none"
	}
	fmt.Printf("[%s] %s\\n", id, msg)
}

func chargeCard(ctx context.Context) { logf(ctx, "charging card") }

func handle(ctx context.Context, path string) {
	logf(ctx, "handling "+path)
	chargeCard(ctx)
}

func main() {
	handle(WithRequestID(context.Background(), "req-42"), "/orders")
	logf(context.Background(), "background job")
}`,
          expected: `[req-42] handling /orders
[req-42] charging card
[none] background job`,
          hints: [
            "`return context.WithValue(ctx, requestIDKey{}, id)`.",
            "`id, ok := ctx.Value(requestIDKey{}).(string)` returns ok == false when the key is missing (Value returns nil).",
          ],
          solution: `package main

import (
	"context"
	"fmt"
)

type requestIDKey struct{}

// WithRequestID returns a copy of ctx carrying id.
func WithRequestID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, requestIDKey{}, id)
}

// RequestID returns the request ID stored in ctx, if any.
func RequestID(ctx context.Context) (string, bool) {
	id, ok := ctx.Value(requestIDKey{}).(string)
	return id, ok
}

func logf(ctx context.Context, msg string) {
	id, ok := RequestID(ctx)
	if !ok {
		id = "none"
	}
	fmt.Printf("[%s] %s\\n", id, msg)
}

func chargeCard(ctx context.Context) { logf(ctx, "charging card") }

func handle(ctx context.Context, path string) {
	logf(ctx, "handling "+path)
	chargeCard(ctx)
}

func main() {
	handle(WithRequestID(context.Background(), "req-42"), "/orders")
	logf(context.Background(), "background job")
}`,
          explain: "The unexported struct key means no other package can read or overwrite this value by accident (a plain string key like \"requestID\" could collide). Typed accessors hide the `interface{}` plumbing. A request ID is a good value: it is request-scoped, optional for correctness and needed everywhere for observability.",
        },
        {
          id: "cancel-generator",
          title: "Stop a generator with cancel",
          task: "`counter` produces 0, 1, 2, ... forever. Make it stop when `ctx` is cancelled and report why on `errc`. `main` takes five numbers, then cancels.",
          starter: `package main

import (
	"context"
	"fmt"
	"time"
)

// counter emits 0, 1, 2, ... until ctx is cancelled, then sends ctx.Err() on errc.
func counter(ctx context.Context) (<-chan int, <-chan error) {
	out := make(chan int)
	errc := make(chan error, 1)
	go func() {
		defer close(out)
		for i := 0; ; i++ {
			out <- i // TODO: also watch ctx.Done(); on cancel send ctx.Err() on errc and return
		}
	}()
	_ = ctx
	return out, errc
}

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	nums, errc := counter(ctx)
	var taken []int
	for n := range nums {
		taken = append(taken, n)
		if len(taken) == 5 {
			cancel()
			break
		}
	}
	fmt.Println("taken:", taken)

	select {
	case err := <-errc:
		fmt.Println("generator stopped:", err)
	case <-time.After(time.Second):
		fmt.Println("generator leaked: still running")
	}
}`,
          expected: `taken: [0 1 2 3 4]
generator stopped: context canceled`,
          hints: [
            "Turn the send into a `select` with two cases: `case out <- i:` and `case <-ctx.Done():`.",
            "In the Done case: `errc <- ctx.Err()` then `return`. `errc` has a buffer of 1, so this never blocks.",
            "After `main` stops reading, the generator is parked on the send; cancellation is the only thing that can wake it.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
	"time"
)

// counter emits 0, 1, 2, ... until ctx is cancelled, then sends ctx.Err() on errc.
func counter(ctx context.Context) (<-chan int, <-chan error) {
	out := make(chan int)
	errc := make(chan error, 1)
	go func() {
		defer close(out)
		for i := 0; ; i++ {
			select {
			case out <- i:
			case <-ctx.Done():
				errc <- ctx.Err()
				return
			}
		}
	}()
	return out, errc
}

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	nums, errc := counter(ctx)
	var taken []int
	for n := range nums {
		taken = append(taken, n)
		if len(taken) == 5 {
			cancel()
			break
		}
	}
	fmt.Println("taken:", taken)

	select {
	case err := <-errc:
		fmt.Println("generator stopped:", err)
	case <-time.After(time.Second):
		fmt.Println("generator leaked: still running")
	}
}`,
          explain: "Breaking out of a `range` does not stop the producer; without the context it would sit on `out <- 5` forever. Every send in a long-lived goroutine should be a `select` with `ctx.Done()`. Calling `cancel` twice (once in the loop, once deferred) is fine: cancel is idempotent.",
        },
        {
          id: "cause-and-cleanup",
          title: "Explain the timeout and clean up after it",
          task: "Give the payment call a deadline whose cause is `errBudget`, so logs say why it was cancelled, and register a `context.AfterFunc` that releases the stock reservation by sending `\"reservation released\"` on `released` when the context ends.",
          starter: `package main

import (
	"context"
	"errors"
	"fmt"
	"time"
)

var errBudget = errors.New("payment service: latency budget exceeded")

func charge(ctx context.Context, work time.Duration) error {
	select {
	case <-time.After(work):
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func main() {
	// TODO: use context.WithTimeoutCause so the cause is errBudget.
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()

	released := make(chan string, 1)
	// TODO: register context.AfterFunc(ctx, ...) that sends "reservation released" on released.

	err := charge(ctx, 300*time.Millisecond)
	fmt.Println("err:", err)
	fmt.Println("cause:", context.Cause(ctx))

	select {
	case msg := <-released:
		fmt.Println("cleanup:", msg)
	case <-time.After(time.Second):
		fmt.Println("cleanup: never ran")
	}
}`,
          expected: `err: context deadline exceeded
cause: payment service: latency budget exceeded
cleanup: reservation released`,
          hints: [
            "`context.WithTimeoutCause(parent, 20*time.Millisecond, errBudget)` has the same return values as `WithTimeout`.",
            "`stop := context.AfterFunc(ctx, func() { released <- \"reservation released\" })` then `defer stop()`.",
            "`ctx.Err()` deliberately stays `context.DeadlineExceeded`; only `context.Cause(ctx)` returns your error.",
          ],
          solution: `package main

import (
	"context"
	"errors"
	"fmt"
	"time"
)

var errBudget = errors.New("payment service: latency budget exceeded")

func charge(ctx context.Context, work time.Duration) error {
	select {
	case <-time.After(work):
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func main() {
	ctx, cancel := context.WithTimeoutCause(context.Background(), 20*time.Millisecond, errBudget)
	defer cancel()

	released := make(chan string, 1)
	stop := context.AfterFunc(ctx, func() { released <- "reservation released" })
	defer stop()

	err := charge(ctx, 300*time.Millisecond)
	fmt.Println("err:", err)
	fmt.Println("cause:", context.Cause(ctx))

	select {
	case msg := <-released:
		fmt.Println("cleanup:", msg)
	case <-time.After(time.Second):
		fmt.Println("cleanup: never ran")
	}
}`,
          explain: "\"context deadline exceeded\" in a log tells you nothing about which budget fired; a cause does. Keeping `Err()` unchanged means existing `errors.Is(err, context.DeadlineExceeded)` checks still work. `AfterFunc` runs in its own goroutine, which is why the example hands the result back through a channel instead of printing from it.",
        },
      ],
      interview: [
        { q: "Why must you always call the cancel function returned by WithTimeout?", a: "Until it is called (or the deadline passes) the child holds a timer and stays registered with its parent, so resources leak until the parent ends. defer cancel() right after creation releases them promptly; go vet's lostcancel check flags missing calls." },
        { q: "What should and should not go in context values?", a: "Request-scoped data that crosses API boundaries: request/trace IDs, auth identity, deadlines-related metadata. Not optional parameters, loggers, DB connections or config; those should be explicit parameters or struct fields. Use unexported key types to avoid collisions." },
        { q: "Does cancelling a context stop a goroutine?", a: "No. Cancellation is cooperative: it closes the Done channel and sets Err. The goroutine stops only if it checks ctx.Done() (directly or via context-aware calls like QueryContext). Code that ignores ctx keeps running." },
      ],
    },
  ],
};

export default level;
