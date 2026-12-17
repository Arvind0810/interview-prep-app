// Go · Level 5 — Advanced. Schema: see src/data/practice/index.js.
const level = {
  id: "advanced",
  title: "Advanced",
  summary: "Pipelines, rate limiting, the race detector, benchmarks, profiling and how Go manages memory.",
  lessons: [
    // ─────────────────────────────────────────────────────────────── pipelines
    {
      id: "pipelines",
      title: "Pipelines, fan-out & fan-in",
      summary: "Compose goroutines into stages connected by channels, cancel them cleanly and bound the parallelism.",
      minutes: 45,
      theory: [
        { type: "p", text: "A pipeline is a series of stages connected by channels. Each stage is a function that takes an inbound channel, starts a goroutine, and returns an outbound channel that it owns and closes. Because every stage has the same shape (`<-chan In` → `<-chan Out`), stages compose like Unix pipes." },
        { type: "list", items: [
          "The goroutine that sends on a channel is the one that closes it, and it does so with `defer close(out)` so every exit path closes it.",
          "Return receive-only channels (`<-chan T`) so callers cannot send or close by mistake.",
          "Every blocking send must also select on `ctx.Done()`. Otherwise a consumer that stops reading leaves the producer blocked forever: a goroutine leak.",
        ] },
        { type: "code", label: "the canonical stage", code: "func square(ctx context.Context, in <-chan int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor n := range in {\n\t\t\tselect {\n\t\t\tcase out <- n * n:\n\t\t\tcase <-ctx.Done():\n\t\t\t\treturn\n\t\t\t}\n\t\t}\n\t}()\n\treturn out\n}" },
        { type: "h", text: "Fan-out and fan-in" },
        { type: "p", text: "Fan-out means several goroutines read from the same channel, so slow work (an HTTP call, a DB query, image resizing) runs in parallel. Fan-in (merge) multiplexes many channels back into one: one forwarding goroutine per input plus a `sync.WaitGroup`, and a final goroutine that closes the output once all forwarders are done." },
        { type: "warn", text: "Fan-out destroys ordering: results arrive in completion order. If the caller needs input order, carry the index with each job and write results into a pre-sized slice (`results[i] = ...`), or reorder downstream with a small buffer keyed by sequence number." },
        { type: "h", text: "Cancellation through every stage" },
        { type: "p", text: "Pass the same `context.Context` to every stage. When the consumer has what it needs (first match found, client disconnected, a stage failed) it calls `cancel()`; every stage unblocks from its select, returns, and closes its output, so the whole pipeline unwinds without leaks." },
        { type: "tip", text: "`cancel()` only asks goroutines to stop. If your function promises that nothing is still running when it returns (important in tests and during shutdown), also wait: `cancel(); wg.Wait()`. `goleak` (uber-go/goleak) checks this in tests." },
        { type: "h", text: "Bounded parallelism" },
        { type: "p", text: "Unbounded fan-out (one goroutine per item) is fine for 100 items and a disaster for 10 million rows or for a downstream API with a connection limit. Bound it either with a fixed pool of N workers reading from a jobs channel, or with a semaphore (`sem := make(chan struct{}, n)`). In production code `golang.org/x/sync/errgroup` with `g.SetLimit(n)` gives you bounded workers, first-error capture and context cancellation in a few lines." },
        { type: "code", label: "errgroup (x/sync) — the production shorthand", code: "g, ctx := errgroup.WithContext(ctx)\ng.SetLimit(8)\nfor i, url := range urls {\n\tg.Go(func() error {\n\t\tbody, err := fetch(ctx, url)\n\t\tif err != nil {\n\t\t\treturn err // cancels ctx for the others\n\t\t}\n\t\tresults[i] = body // each goroutine owns its own index: no lock needed\n\t\treturn nil\n\t})\n}\nif err := g.Wait(); err != nil {\n\treturn nil, err\n}" },
      ],
      example: {
        title: "Generator → fan-out to 3 squarers → fan-in → sum",
        code: `package main

import (
	"context"
	"fmt"
	"sync"
)

func gen(ctx context.Context, nums ...int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for _, n := range nums {
			select {
			case out <- n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			select {
			case out <- n * n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func merge(ctx context.Context, inputs ...<-chan int) <-chan int {
	out := make(chan int)
	var wg sync.WaitGroup
	wg.Add(len(inputs))
	for _, in := range inputs {
		go func() {
			defer wg.Done()
			for v := range in {
				select {
				case out <- v:
				case <-ctx.Done():
					return
				}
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
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	src := gen(ctx, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
	// Fan-out: three workers read from the same source channel.
	workers := []<-chan int{square(ctx, src), square(ctx, src), square(ctx, src)}

	count, sum := 0, 0
	for v := range merge(ctx, workers...) { // fan-in
		count++
		sum += v
	}
	fmt.Println("results:", count)
	fmt.Println("sum of squares:", sum)
}`,
        output: `results: 10
sum of squares: 385`,
        notes: [
          "The order in which squares arrive differs between runs; only order-independent facts (count, sum) are printed. Keep that in mind when you test concurrent code.",
          "Since Go 1.22 each loop iteration has its own `in` variable, so the closure in `merge` captures the right channel without passing it as an argument.",
        ],
      },
      challenges: [
        {
          id: "gen-square",
          title: "Write a stage and chain it",
          task: "Implement `square` as a proper pipeline stage: own and close its output, and select on `ctx.Done()` for every send. `main` already chains it, including `square(square(...))` for fourth powers.",
          starter: `package main

import (
	"context"
	"fmt"
)

func gen(ctx context.Context, nums ...int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for _, n := range nums {
			select {
			case out <- n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
	out := make(chan int)
	close(out) // TODO: start a goroutine that squares every value from in
	return out
}

func collect(in <-chan int) []int {
	var all []int
	for v := range in {
		all = append(all, v)
	}
	return all
}

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	fmt.Println("squares:", collect(square(ctx, gen(ctx, 1, 2, 3, 4, 5))))
	fmt.Println("fourth powers:", collect(square(ctx, square(ctx, gen(ctx, 1, 2, 3)))))
}`,
          expected: `squares: [1 4 9 16 25]
fourth powers: [1 16 81]`,
          hints: [
            "Copy the shape of `gen`: make the channel, start a goroutine with `defer close(out)`, return the channel immediately.",
            "Inside the goroutine: `for n := range in { select { case out <- n * n: case <-ctx.Done(): return } }`.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
)

func gen(ctx context.Context, nums ...int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for _, n := range nums {
			select {
			case out <- n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			select {
			case out <- n * n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func collect(in <-chan int) []int {
	var all []int
	for v := range in {
		all = append(all, v)
	}
	return all
}

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	fmt.Println("squares:", collect(square(ctx, gen(ctx, 1, 2, 3, 4, 5))))
	fmt.Println("fourth powers:", collect(square(ctx, square(ctx, gen(ctx, 1, 2, 3)))))
}`,
          explain: "A single chain of stages keeps order because each stage processes values one at a time. The stage returns before any work happens; the goroutine does the work lazily as the consumer pulls. `defer close(out)` is what lets `range` in the next stage terminate.",
        },
        {
          id: "fan-in-merge",
          title: "Fan out to 4 workers and merge",
          task: "Implement `merge` (fan-in): forward every value from every input channel to one output channel, and close the output only after all inputs are drained. `main` fans out `gen(1..100)` to 4 squarers.",
          starter: `package main

import (
	"context"
	"fmt"
	"slices"
)

func gen(ctx context.Context, n int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := 1; i <= n; i++ {
			select {
			case out <- i:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			select {
			case out <- n * n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func merge(ctx context.Context, inputs ...<-chan int) <-chan int {
	out := make(chan int)
	// TODO: one forwarding goroutine per input, a WaitGroup, and a closer goroutine.
	close(out)
	return out
}

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	src := gen(ctx, 100)
	var workers []<-chan int
	for range 4 {
		workers = append(workers, square(ctx, src))
	}

	var all []int
	sum := 0
	for v := range merge(ctx, workers...) {
		all = append(all, v)
		sum += v
	}
	slices.Sort(all)
	fmt.Println("count:", len(all))
	fmt.Println("sum:", sum)
	fmt.Println("smallest:", all[:min(5, len(all))])
}`,
          expected: `count: 100
sum: 338350
smallest: [1 4 9 16 25]`,
          hints: [
            "`var wg sync.WaitGroup; wg.Add(len(inputs))` before starting the forwarders.",
            "Each forwarder: `defer wg.Done()`, then range over its input and send to `out` inside a select with `ctx.Done()`.",
            "Close `out` from a separate goroutine: `go func() { wg.Wait(); close(out) }()`. Calling `wg.Wait()` directly in `merge` would deadlock, because nobody is reading `out` yet.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
	"slices"
	"sync"
)

func gen(ctx context.Context, n int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := 1; i <= n; i++ {
			select {
			case out <- i:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			select {
			case out <- n * n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func merge(ctx context.Context, inputs ...<-chan int) <-chan int {
	out := make(chan int)
	var wg sync.WaitGroup
	wg.Add(len(inputs))
	for _, in := range inputs {
		go func() {
			defer wg.Done()
			for v := range in {
				select {
				case out <- v:
				case <-ctx.Done():
					return
				}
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
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	src := gen(ctx, 100)
	var workers []<-chan int
	for range 4 {
		workers = append(workers, square(ctx, src))
	}

	var all []int
	sum := 0
	for v := range merge(ctx, workers...) {
		all = append(all, v)
		sum += v
	}
	slices.Sort(all)
	fmt.Println("count:", len(all))
	fmt.Println("sum:", sum)
	fmt.Println("smallest:", all[:min(5, len(all))])
}`,
          explain: "Closing `out` is the merge's job and must happen exactly once, after every forwarder finished: that is what the WaitGroup plus the separate closer goroutine guarantees. Sorting before printing turns a nondeterministic arrival order into a deterministic result, which is the same trick you use when asserting on concurrent output in tests.",
        },
        {
          id: "cancel-early",
          title: "Stop an infinite pipeline without leaking",
          task: "`firstSquares(n)` reads the first `n` values from an infinite pipeline (`naturals` → `square`). Today it returns the right values but leaves both stage goroutines blocked forever. Make every stage cancellable and make `firstSquares` cancel and wait until every stage goroutine has exited before it returns. The test checks `running` right after the call.",
          check: "test",
          starter: `package main

import (
	"context"
	"fmt"
	"sync/atomic"
)

// running counts live stage goroutines. Stages increment it before starting
// their goroutine and decrement it when the goroutine exits.
var running atomic.Int64

func naturals(ctx context.Context) <-chan int {
	out := make(chan int)
	running.Add(1)
	go func() {
		defer running.Add(-1)
		defer close(out)
		for i := 1; ; i++ {
			out <- i // TODO: never blocks forever once ctx is cancelled
		}
	}()
	return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
	out := make(chan int)
	running.Add(1)
	go func() {
		defer running.Add(-1)
		defer close(out)
		for n := range in {
			out <- n * n // TODO: same here
		}
	}()
	return out
}

// firstSquares returns the first n squares of 1, 2, 3, ...
// TODO: cancel the pipeline and wait for every stage to exit before returning.
func firstSquares(n int) []int {
	ctx := context.Background()
	results := square(ctx, naturals(ctx))
	got := make([]int, 0, n)
	for range n {
		got = append(got, <-results)
	}
	return got
}

func main() {
	fmt.Println(firstSquares(5), "running stages:", running.Load())
}`,
          tests: `package main

import (
	"slices"
	"testing"
)

func TestFirstSquares(t *testing.T) {
	got := firstSquares(5)
	if want := []int{1, 4, 9, 16, 25}; !slices.Equal(got, want) {
		t.Fatalf("firstSquares(5) = %v, want %v", got, want)
	}
	if n := running.Load(); n != 0 {
		t.Fatalf("%d stage goroutine(s) still running after firstSquares returned: goroutine leak", n)
	}
}

func TestFirstSquaresRepeated(t *testing.T) {
	for range 50 {
		firstSquares(3)
	}
	if n := running.Load(); n != 0 {
		t.Fatalf("%d stage goroutine(s) leaked over 50 calls", n)
	}
}`,
          hints: [
            "In both stages, turn the bare send into `select { case out <- v: case <-ctx.Done(): return }`.",
            "Use `ctx, cancel := context.WithCancel(context.Background())` in `firstSquares` and call `cancel()` once you have n values.",
            "Cancelling is not waiting. Pass a `*sync.WaitGroup` to the stages (`wg.Add(1)` before `go`, `defer wg.Done()` inside), then `cancel(); wg.Wait()`. Draining `results` until it closes is a valid alternative only if *every* stage is guaranteed to exit before its downstream closes.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
	"sync"
	"sync/atomic"
)

// running counts live stage goroutines. Stages increment it before starting
// their goroutine and decrement it when the goroutine exits.
var running atomic.Int64

func naturals(ctx context.Context, wg *sync.WaitGroup) <-chan int {
	out := make(chan int)
	running.Add(1)
	wg.Add(1)
	go func() {
		defer wg.Done()
		defer running.Add(-1)
		defer close(out)
		for i := 1; ; i++ {
			select {
			case out <- i:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func square(ctx context.Context, wg *sync.WaitGroup, in <-chan int) <-chan int {
	out := make(chan int)
	running.Add(1)
	wg.Add(1)
	go func() {
		defer wg.Done()
		defer running.Add(-1)
		defer close(out)
		for n := range in {
			select {
			case out <- n * n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

// firstSquares returns the first n squares of 1, 2, 3, ...
// Every stage has exited by the time it returns.
func firstSquares(n int) []int {
	ctx, cancel := context.WithCancel(context.Background())
	var wg sync.WaitGroup
	defer func() {
		cancel()
		wg.Wait()
	}()

	results := square(ctx, &wg, naturals(ctx, &wg))
	got := make([]int, 0, n)
	for range n {
		got = append(got, <-results)
	}
	return got
}

func main() {
	fmt.Println(firstSquares(5), "running stages:", running.Load())
}`,
          explain: "The leak in the starter is the classic one: the consumer stops reading, so the producer blocks on `out <- v` forever and its memory is never reclaimed. Selecting on `ctx.Done()` makes every send interruptible, and `cancel(); wg.Wait()` in a defer turns \"please stop\" into \"has stopped\". The order of the defers matters: `running.Add(-1)` runs before `wg.Done()`, so the counter is already zero when `Wait` returns.",
        },
        {
          id: "ordered-bounded",
          title: "Bounded, ordered, fail-fast map",
          task: "Implement `mapOrdered`: apply `fn` to every input with at most `workers` calls in flight, return results in input order, and on the first error cancel the remaining work and return that error. A cancelled parent context must also stop the work. This is what you would write to enrich 10k rows by calling a rate-limited API.",
          check: "test",
          starter: `package main

import (
	"context"
	"fmt"
	"strings"
)

// mapOrdered applies fn to every input with at most workers calls in flight.
// Results are returned in input order. The first error cancels the rest and is returned.
func mapOrdered(ctx context.Context, inputs []string, workers int,
	fn func(context.Context, string) (string, error)) ([]string, error) {
	_, _, _, _ = ctx, inputs, workers, fn
	return nil, nil // TODO
}

func main() {
	out, err := mapOrdered(context.Background(), []string{"go", "pg", "k8s"}, 2,
		func(_ context.Context, s string) (string, error) { return strings.ToUpper(s), nil })
	fmt.Println(out, err)
}`,
          tests: `package main

import (
	"context"
	"errors"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestOrderAndBound(t *testing.T) {
	inputs := []string{"a", "b", "c", "d", "e", "f", "g", "h", "i", "j"}
	var inFlight, peak atomic.Int64
	fn := func(_ context.Context, s string) (string, error) {
		now := inFlight.Add(1)
		for {
			old := peak.Load()
			if now <= old || peak.CompareAndSwap(old, now) {
				break
			}
		}
		time.Sleep(2 * time.Millisecond)
		inFlight.Add(-1)
		return strings.ToUpper(s), nil
	}
	got, err := mapOrdered(context.Background(), inputs, 3, fn)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	want := []string{"A", "B", "C", "D", "E", "F", "G", "H", "I", "J"}
	if !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v (input order)", got, want)
	}
	if p := peak.Load(); p > 3 {
		t.Fatalf("%d calls in flight, limit is 3", p)
	}
}

var errBoom = errors.New("boom")

func TestFirstErrorWins(t *testing.T) {
	inputs := []string{"ok", "ok", "boom", "ok", "ok", "ok"}
	got, err := mapOrdered(context.Background(), inputs, 2, func(ctx context.Context, s string) (string, error) {
		if s == "boom" {
			return "", errBoom
		}
		return s, ctx.Err()
	})
	if !errors.Is(err, errBoom) {
		t.Fatalf("err = %v, want errBoom", err)
	}
	if got != nil {
		t.Fatalf("results should be nil on error, got %v", got)
	}
}

func TestCancelledParent(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, err := mapOrdered(ctx, []string{"a", "b", "c"}, 2, func(ctx context.Context, s string) (string, error) {
		return s, ctx.Err()
	})
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("err = %v, want context.Canceled", err)
	}
}

func TestZeroWorkersMeansOne(t *testing.T) {
	got, err := mapOrdered(context.Background(), []string{"x", "y"}, 0, func(_ context.Context, s string) (string, error) {
		return s + s, nil
	})
	if err != nil || !slices.Equal(got, []string{"xx", "yy"}) {
		t.Fatalf("got %v, %v", got, err)
	}
}`,
          hints: [
            "Pre-size `results := make([]string, len(inputs))` and send indices on a jobs channel. Each worker writes `results[i]`; distinct indices mean no lock is needed.",
            "Derive `ctx, cancel := context.WithCancel(ctx)` and record the first error with `sync.Once` (or a mutex), calling `cancel()` at the same time.",
            "The feeder loop must stop when the context is done: `select { case jobs <- i: case <-ctx.Done(): break feed }`, then `close(jobs)` and `wg.Wait()`. After waiting, return the first error, else `ctx.Err()` (parent cancelled), else the results.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
	"strings"
	"sync"
)

// mapOrdered applies fn to every input with at most workers calls in flight.
// Results are returned in input order. The first error cancels the rest and is returned.
func mapOrdered(ctx context.Context, inputs []string, workers int,
	fn func(context.Context, string) (string, error)) ([]string, error) {
	if workers < 1 {
		workers = 1
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	results := make([]string, len(inputs))
	jobs := make(chan int)
	var (
		wg       sync.WaitGroup
		errOnce  sync.Once
		firstErr error
	)

	wg.Add(workers)
	for range workers {
		go func() {
			defer wg.Done()
			for i := range jobs {
				out, err := fn(ctx, inputs[i])
				if err != nil {
					errOnce.Do(func() {
						firstErr = err
						cancel()
					})
					continue
				}
				results[i] = out
			}
		}()
	}

feed:
	for i := range inputs {
		select {
		case jobs <- i:
		case <-ctx.Done():
			break feed
		}
	}
	close(jobs)
	wg.Wait()

	if firstErr != nil {
		return nil, firstErr
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return results, nil
}

func main() {
	out, err := mapOrdered(context.Background(), []string{"go", "pg", "k8s"}, 2,
		func(_ context.Context, s string) (string, error) { return strings.ToUpper(s), nil })
	fmt.Println(out, err)
}`,
          explain: "Ordering is solved by *where* results are written, not by when they arrive: each job carries its index into a pre-sized slice. The bound is the number of workers, not a semaphore around goroutine creation, so memory stays flat no matter how many inputs there are. `wg.Wait()` before reading `firstErr` and `results` is what makes those reads race-free: WaitGroup establishes the happens-before edge. This is exactly `errgroup.WithContext` + `SetLimit`, written by hand.",
        },
      ],
      interview: [
        { q: "How do you find and prevent goroutine leaks in a pipeline?", a: "Every blocking send or receive must also select on a done/ctx channel, and the function that starts goroutines should wait for them (WaitGroup or errgroup) before returning. Detect leaks with goleak in tests, the goroutine count in metrics, and /debug/pprof/goroutine?debug=2 in production, which shows thousands of goroutines parked on the same chan send." },
        { q: "Fan-out to N workers: how do you choose N?", a: "By the bottleneck, not by CPU count alone. CPU-bound work: around GOMAXPROCS. I/O-bound work: whatever the downstream tolerates (DB pool size, API rate limit, file descriptors), measured under load. Always bound it; unbounded goroutines turn a slow dependency into an out-of-memory crash." },
        { q: "How do you preserve order when processing concurrently?", a: "Attach a sequence number to every job and write results by index into a pre-sized slice, or reorder in a final stage that buffers out-of-order results until the next expected sequence arrives. The second works for unbounded streams but needs a bound on the reorder buffer." },
      ],
    },

    // ─────────────────────────────────────────────────────────── rate-limiting
    {
      id: "rate-limiting",
      title: "Rate limiting: token & leaky buckets",
      summary: "Build token-bucket and leaky-bucket limiters with an injectable clock, per-key limiters and a 429 middleware.",
      minutes: 45,
      theory: [
        { type: "p", text: "Rate limiters protect your service (and the services you call) from bursts. The algorithm decides how bursts are treated, so it is a product decision as much as a technical one." },
        { type: "list", items: [
          "Fixed window: count requests per calendar second/minute. Simplest, but allows 2× the limit across a window boundary.",
          "Sliding window log / counter: smooths the boundary at the cost of more memory or an approximation.",
          "Token bucket: a bucket of capacity `b` refilled at `r` tokens/sec; each request takes a token. Allows bursts up to `b`, sustained rate `r`. This is what `golang.org/x/time/rate`, AWS API Gateway and most API limits use.",
          "Leaky bucket / GCRA: requests drain at a fixed interval; a burst is either queued (shaping) or rejected (policing). Gives the smoothest output, used by NGINX `limit_req` and Redis-cell.",
        ] },
        { type: "h", text: "Make time injectable" },
        { type: "p", text: "A limiter that calls `time.Now()` directly can only be tested with `time.Sleep`, which makes tests slow and flaky. Depend on a tiny `Clock` interface instead and use a fake clock that you advance by hand. Refill is computed lazily from elapsed time on each call; no background goroutine or `time.Ticker` is needed, so there is nothing to leak or stop." },
        { type: "code", label: "clock.go", code: "type Clock interface{ Now() time.Time }\n\ntype realClock struct{}\n\nfunc (realClock) Now() time.Time { return time.Now() }\n\ntype fakeClock struct{ t time.Time }\n\nfunc (c *fakeClock) Now() time.Time          { return c.t }\nfunc (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }" },
        { type: "tip", text: "A ticker-based refill (`time.NewTicker` adding one token per tick) works, but costs a goroutine per limiter and makes per-key limiters (one per user/IP) expensive. Lazy refill from elapsed time is O(1) memory and zero goroutines." },
        { type: "h", text: "In production: x/time/rate" },
        { type: "code", label: "golang.org/x/time/rate (not run here)", code: "lim := rate.NewLimiter(rate.Limit(10), 20) // 10 req/s, burst 20\n\nif !lim.Allow() { // non-blocking: reject\n\treturn errTooMany\n}\nif err := lim.Wait(ctx); err != nil { // blocking: shape outgoing calls\n\treturn err\n}\nr := lim.Reserve() // know the delay up front\ndelay := r.Delay()" },
        { type: "h", text: "Per-key limiting and distributed limits" },
        { type: "p", text: "Limiting per API key or IP needs a `map[string]*bucket` behind a mutex, plus eviction of idle keys or the map grows forever (a memory leak an attacker can trigger by rotating IPs). With several replicas behind a load balancer an in-memory limiter enforces `limit × replicas`; for a global limit move the state to Redis (a Lua script or `CL.THROTTLE`) or accept the approximation and divide the limit by the replica count." },
        { type: "warn", text: "Return `429 Too Many Requests` with a `Retry-After` header so well-behaved clients back off. Without it they retry immediately, which turns a rate limit into a self-inflicted DDoS. Clients should retry with exponential backoff and jitter." },
      ],
      example: {
        title: "Why fixed windows are not enough",
        code: `package main

import (
	"fmt"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

// FixedWindow allows limit requests per window, counting from the window start.
type FixedWindow struct {
	clock  Clock
	limit  int
	window time.Duration
	start  time.Time
	count  int
}

func (f *FixedWindow) Allow() bool {
	now := f.clock.Now()
	if now.Sub(f.start) >= f.window {
		f.start = now.Truncate(f.window)
		f.count = 0
	}
	if f.count < f.limit {
		f.count++
		return true
	}
	return false
}

func burst(l *FixedWindow, n int) int {
	allowed := 0
	for range n {
		if l.Allow() {
			allowed++
		}
	}
	return allowed
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	lim := &FixedWindow{clock: clock, limit: 5, window: time.Second, start: clock.Now()}

	clock.Advance(900 * time.Millisecond)
	fmt.Println("t=0.9s allowed:", burst(lim, 5))
	clock.Advance(100 * time.Millisecond)
	fmt.Println("t=1.0s allowed:", burst(lim, 5))
	fmt.Println("t=1.0s extra:  ", burst(lim, 1))
	fmt.Println("=> 10 requests passed within 100ms under a 5/s limit")
}`,
        output: `t=0.9s allowed: 5
t=1.0s allowed: 5
t=1.0s extra:   0
=> 10 requests passed within 100ms under a 5/s limit`,
        notes: [
          "The fake clock makes the scenario exact: no sleeps, no flakiness, runs in microseconds.",
          "A token bucket with capacity 5 and rate 5/s would have allowed only about 5 of those 10 requests.",
        ],
      },
      challenges: [
        {
          id: "token-bucket",
          title: "Token bucket with lazy refill",
          task: "Finish `Allow`: before taking a token, refill the bucket by `elapsed seconds × rate`, capped at `capacity`, and remember when you last refilled. Capacity is 3, rate is 2 tokens/s.",
          starter: `package main

import (
	"fmt"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

type TokenBucket struct {
	clock    Clock
	capacity float64
	rate     float64 // tokens per second
	tokens   float64
	last     time.Time
}

func NewTokenBucket(clock Clock, capacity int, perSecond float64) *TokenBucket {
	return &TokenBucket{clock: clock, capacity: float64(capacity), rate: perSecond,
		tokens: float64(capacity), last: clock.Now()}
}

func (b *TokenBucket) Allow() bool {
	// TODO: refill from the time elapsed since b.last (capped at capacity), then update b.last.
	if b.tokens >= 1 {
		b.tokens--
		return true
	}
	return false
}

func attempt(b *TokenBucket, label string, n int) {
	allowed := 0
	for range n {
		if b.Allow() {
			allowed++
		}
	}
	fmt.Printf("%s: %d of %d allowed\\n", label, allowed, n)
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	b := NewTokenBucket(clock, 3, 2)

	attempt(b, "t=0.0s", 5)
	clock.Advance(500 * time.Millisecond)
	attempt(b, "t=0.5s", 2)
	clock.Advance(2 * time.Second)
	attempt(b, "t=2.5s", 5)
}`,
          expected: `t=0.0s: 3 of 5 allowed
t=0.5s: 1 of 2 allowed
t=2.5s: 3 of 5 allowed`,
          hints: [
            "`now := b.clock.Now(); elapsed := now.Sub(b.last).Seconds()`.",
            "`b.tokens = min(b.capacity, b.tokens+elapsed*b.rate)`, then `b.last = now`.",
            "At t=2.5s two seconds have passed (4 tokens) but the bucket holds at most 3: that cap is what bounds bursts.",
          ],
          solution: `package main

import (
	"fmt"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

type TokenBucket struct {
	clock    Clock
	capacity float64
	rate     float64 // tokens per second
	tokens   float64
	last     time.Time
}

func NewTokenBucket(clock Clock, capacity int, perSecond float64) *TokenBucket {
	return &TokenBucket{clock: clock, capacity: float64(capacity), rate: perSecond,
		tokens: float64(capacity), last: clock.Now()}
}

func (b *TokenBucket) refill() {
	now := b.clock.Now()
	elapsed := now.Sub(b.last).Seconds()
	b.tokens = min(b.capacity, b.tokens+elapsed*b.rate)
	b.last = now
}

func (b *TokenBucket) Allow() bool {
	b.refill()
	if b.tokens >= 1 {
		b.tokens--
		return true
	}
	return false
}

func attempt(b *TokenBucket, label string, n int) {
	allowed := 0
	for range n {
		if b.Allow() {
			allowed++
		}
	}
	fmt.Printf("%s: %d of %d allowed\\n", label, allowed, n)
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	b := NewTokenBucket(clock, 3, 2)

	attempt(b, "t=0.0s", 5)
	clock.Advance(500 * time.Millisecond)
	attempt(b, "t=0.5s", 2)
	clock.Advance(2 * time.Second)
	attempt(b, "t=2.5s", 5)
}`,
          explain: "The bucket stores only two numbers (tokens, last refill), so it is cheap enough to keep one per user. Fractional tokens are fine: after 0.5s at 2/s you have exactly one. Capacity is the burst size, rate is the sustained throughput; tune them separately. This type is not safe for concurrent use yet, which the per-key challenge fixes with a mutex.",
        },
        {
          id: "leaky-bucket",
          title: "Leaky bucket as a scheduler (GCRA)",
          task: "Implement `Schedule`, a leaky bucket in its \"virtual scheduling\" form (GCRA). Requests are let through one per `interval`. Each call returns how long the caller must wait for its slot, or `ok=false` if that wait would exceed `maxDelay`. Interval is 250ms and maxDelay is 500ms.",
          starter: `package main

import (
	"fmt"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

type Leaky struct {
	clock    Clock
	interval time.Duration // one request per interval
	maxDelay time.Duration // reject when the wait would be longer
	next     time.Time     // earliest time the next request may run
}

// Schedule reserves the next slot and returns how long to wait for it.
func (l *Leaky) Schedule() (wait time.Duration, ok bool) {
	return 0, true // TODO
}

func report(l *Leaky, label string) {
	if wait, ok := l.Schedule(); ok {
		fmt.Printf("%s: wait %v\\n", label, wait)
	} else {
		fmt.Printf("%s: rejected\\n", label)
	}
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	l := &Leaky{clock: clock, interval: 250 * time.Millisecond, maxDelay: 500 * time.Millisecond}

	for range 5 {
		report(l, "t=0ms")
	}
	clock.Advance(600 * time.Millisecond)
	for range 3 {
		report(l, "t=600ms")
	}
}`,
          expected: `t=0ms: wait 0s
t=0ms: wait 250ms
t=0ms: wait 500ms
t=0ms: rejected
t=0ms: rejected
t=600ms: wait 150ms
t=600ms: wait 400ms
t=600ms: rejected`,
          hints: [
            "If `l.next` is in the past (or zero), the next slot is now: `if l.next.Before(now) { l.next = now }`.",
            "`wait := l.next.Sub(now)`. If `wait > l.maxDelay`, reject without reserving the slot.",
            "Otherwise reserve it: `l.next = l.next.Add(l.interval)` and return `wait, true`.",
          ],
          solution: `package main

import (
	"fmt"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

type Leaky struct {
	clock    Clock
	interval time.Duration // one request per interval
	maxDelay time.Duration // reject when the wait would be longer
	next     time.Time     // earliest time the next request may run
}

// Schedule reserves the next slot and returns how long to wait for it.
func (l *Leaky) Schedule() (wait time.Duration, ok bool) {
	now := l.clock.Now()
	if l.next.Before(now) {
		l.next = now
	}
	wait = l.next.Sub(now)
	if wait > l.maxDelay {
		return 0, false
	}
	l.next = l.next.Add(l.interval)
	return wait, true
}

func report(l *Leaky, label string) {
	if wait, ok := l.Schedule(); ok {
		fmt.Printf("%s: wait %v\\n", label, wait)
	} else {
		fmt.Printf("%s: rejected\\n", label)
	}
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	l := &Leaky{clock: clock, interval: 250 * time.Millisecond, maxDelay: 500 * time.Millisecond}

	for range 5 {
		report(l, "t=0ms")
	}
	clock.Advance(600 * time.Millisecond)
	for range 3 {
		report(l, "t=600ms")
	}
}`,
          explain: "GCRA stores a single timestamp (the theoretical arrival time of the next request) instead of a queue, yet behaves exactly like a leaky bucket: output is perfectly smooth at one per interval, and `maxDelay / interval` is the burst you are willing to queue. Returning the wait instead of sleeping lets the caller decide: sleep (shaping outgoing calls to a partner API) or reject with `Retry-After` (policing incoming traffic).",
        },
        {
          id: "per-key",
          title: "Per-key limiters with eviction",
          task: "Implement `Limiters`: one token bucket per key (API key, user ID, IP), safe for concurrent use, plus `Cleanup(idle)` that removes keys not seen for at least `idle` and returns how many were removed. The bucket itself is done; it is guarded by `Limiters.mu`.",
          check: "test",
          starter: `package main

import (
	"fmt"
	"sync"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

// bucket is a token bucket. It is not goroutine-safe: Limiters.mu guards it.
type bucket struct {
	tokens, capacity, rate float64
	last                   time.Time
}

func (b *bucket) allow(now time.Time) bool {
	b.tokens = min(b.capacity, b.tokens+now.Sub(b.last).Seconds()*b.rate)
	b.last = now
	if b.tokens >= 1 {
		b.tokens--
		return true
	}
	return false
}

type Limiters struct {
	mu       sync.Mutex
	clock    Clock
	capacity float64
	rate     float64
	buckets  map[string]*bucket
}

func NewLimiters(clock Clock, capacity int, perSecond float64) *Limiters {
	return &Limiters{clock: clock, capacity: float64(capacity), rate: perSecond}
}

// Allow reports whether the request for key may proceed.
func (l *Limiters) Allow(key string) bool {
	_ = key
	return false // TODO
}

// Cleanup removes keys idle for at least idle and returns how many were removed.
func (l *Limiters) Cleanup(idle time.Duration) int {
	_ = idle
	return 0 // TODO
}

func (l *Limiters) Len() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.buckets)
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	l := NewLimiters(clock, 2, 1)
	fmt.Println(l.Allow("alice"), l.Allow("alice"), l.Allow("alice"), l.Allow("bob"))
}`,
          tests: `package main

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func newClock() *fakeClock { return &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)} }

func TestKeysAreIndependent(t *testing.T) {
	l := NewLimiters(newClock(), 2, 1)
	got := []bool{l.Allow("alice"), l.Allow("alice"), l.Allow("alice"), l.Allow("bob")}
	want := []bool{true, true, false, true}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("call %d: got %v, want %v (all: %v)", i, got[i], want[i], got)
		}
	}
}

func TestRefillPerKey(t *testing.T) {
	clock := newClock()
	l := NewLimiters(clock, 1, 1)
	if !l.Allow("k") || l.Allow("k") {
		t.Fatal("capacity 1: first call allowed, second denied")
	}
	clock.Advance(time.Second)
	if !l.Allow("k") {
		t.Fatal("one token should have been refilled after 1s")
	}
}

func TestConcurrentHotKey(t *testing.T) {
	l := NewLimiters(newClock(), 10, 1)
	var allowed atomic.Int64
	var wg sync.WaitGroup
	for range 50 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if l.Allow("hot") {
				allowed.Add(1)
			}
		}()
	}
	wg.Wait()
	if n := allowed.Load(); n != 10 {
		t.Fatalf("allowed %d of 50 concurrent requests, want exactly 10", n)
	}
}

func TestCleanup(t *testing.T) {
	clock := newClock()
	l := NewLimiters(clock, 5, 1)
	l.Allow("a")
	l.Allow("b")
	clock.Advance(30 * time.Second)
	l.Allow("b") // b is active again
	if n := l.Cleanup(time.Minute); n != 0 {
		t.Fatalf("nothing is idle for a minute yet, removed %d", n)
	}
	clock.Advance(40 * time.Second) // a idle 70s, b idle 40s
	if n := l.Cleanup(time.Minute); n != 1 {
		t.Fatalf("removed %d keys, want 1 (only a)", n)
	}
	if n := l.Len(); n != 1 {
		t.Fatalf("Len() = %d after cleanup, want 1", n)
	}
}`,
          hints: [
            "Lazily create the map and the bucket for a new key inside the lock: a fresh bucket starts full (`tokens: capacity`) with `last: now`.",
            "Hold `l.mu` for the whole check-and-take in `Allow`; locking only around the map lookup would let two goroutines take the same token.",
            "In `Cleanup`, deleting from a map while ranging over it is allowed in Go. Compare `now.Sub(b.last) >= idle`.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

// bucket is a token bucket. It is not goroutine-safe: Limiters.mu guards it.
type bucket struct {
	tokens, capacity, rate float64
	last                   time.Time
}

func (b *bucket) allow(now time.Time) bool {
	b.tokens = min(b.capacity, b.tokens+now.Sub(b.last).Seconds()*b.rate)
	b.last = now
	if b.tokens >= 1 {
		b.tokens--
		return true
	}
	return false
}

type Limiters struct {
	mu       sync.Mutex
	clock    Clock
	capacity float64
	rate     float64
	buckets  map[string]*bucket
}

func NewLimiters(clock Clock, capacity int, perSecond float64) *Limiters {
	return &Limiters{clock: clock, capacity: float64(capacity), rate: perSecond,
		buckets: make(map[string]*bucket)}
}

// Allow reports whether the request for key may proceed.
func (l *Limiters) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.clock.Now()
	b, ok := l.buckets[key]
	if !ok {
		b = &bucket{tokens: l.capacity, capacity: l.capacity, rate: l.rate, last: now}
		l.buckets[key] = b
	}
	return b.allow(now)
}

// Cleanup removes keys idle for at least idle and returns how many were removed.
func (l *Limiters) Cleanup(idle time.Duration) int {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.clock.Now()
	removed := 0
	for key, b := range l.buckets {
		if now.Sub(b.last) >= idle {
			delete(l.buckets, key)
			removed++
		}
	}
	return removed
}

func (l *Limiters) Len() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.buckets)
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	l := NewLimiters(clock, 2, 1)
	fmt.Println(l.Allow("alice"), l.Allow("alice"), l.Allow("alice"), l.Allow("bob"))
}`,
          explain: "The mutex must cover the whole read-modify-write of a bucket; the concurrent test fails with a lock only around the map lookup. Evicting idle keys is safe because a deleted key simply gets a fresh, full bucket, which is exactly the state it would have refilled to anyway (pick `idle` ≥ capacity/rate). In production run `Cleanup` from a ticker goroutine tied to the server's context. For very hot services, shard the map into N maps with N mutexes (hash the key) to reduce lock contention.",
        },
        {
          id: "http-429",
          title: "429 middleware with Retry-After",
          task: "Add `TryTake` to the bucket (take a token, or report how long until one is available) and write `RateLimit` middleware: over the limit it must answer `429` with `Content-Type: application/json`, body `{\"error\":\"rate_limited\"}` and a `Retry-After` header in whole seconds, rounded up.",
          check: "test",
          starter: `package main

import (
	"fmt"
	"net/http"
	"sync"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

type TokenBucket struct {
	mu                     sync.Mutex
	clock                  Clock
	tokens, capacity, rate float64
	last                   time.Time
}

func NewTokenBucket(clock Clock, capacity int, perSecond float64) *TokenBucket {
	return &TokenBucket{clock: clock, tokens: float64(capacity), capacity: float64(capacity),
		rate: perSecond, last: clock.Now()}
}

// TryTake takes a token if one is available. Otherwise it returns false and
// how long until the next token is available.
func (b *TokenBucket) TryTake() (ok bool, retryAfter time.Duration) {
	return true, 0 // TODO
}

// RateLimit rejects requests over the limit with 429 and a Retry-After header.
func RateLimit(b *TokenBucket, next http.Handler) http.Handler {
	_ = b
	return next // TODO
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	h := RateLimit(NewTokenBucket(clock, 2, 0.5), http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprintln(w, "ok")
	}))
	_ = h
}`,
          tests: `package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestRateLimit(t *testing.T) {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	h := RateLimit(NewTokenBucket(clock, 2, 0.5), http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprint(w, "ok")
	}))
	call := func() *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/quotes", nil))
		return rec
	}

	for i := range 2 {
		if rec := call(); rec.Code != http.StatusOK || rec.Body.String() != "ok" {
			t.Fatalf("request %d: got %d %q, want 200 ok", i+1, rec.Code, rec.Body.String())
		}
	}

	rec := call()
	if rec.Code != http.StatusTooManyRequests {
		t.Fatalf("3rd request: got %d, want 429", rec.Code)
	}
	if got := rec.Header().Get("Retry-After"); got != "2" {
		t.Fatalf("Retry-After = %q, want \\"2\\" (1 token at 0.5/s)", got)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Fatalf("Content-Type = %q, want application/json", ct)
	}
	if body := strings.TrimSpace(rec.Body.String()); body != \`{"error":"rate_limited"}\` {
		t.Fatalf("body = %s", body)
	}

	clock.Advance(time.Second) // half a token
	if rec := call(); rec.Code != http.StatusTooManyRequests || rec.Header().Get("Retry-After") != "1" {
		t.Fatalf("after 1s: got %d Retry-After=%q, want 429 and 1", rec.Code, rec.Header().Get("Retry-After"))
	}

	clock.Advance(time.Second)
	if rec := call(); rec.Code != http.StatusOK {
		t.Fatalf("after 2s: got %d, want 200", rec.Code)
	}
}

func TestRetryAfterRoundsUp(t *testing.T) {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	b := NewTokenBucket(clock, 1, 0.4) // 2.5s per token
	b.TryTake()
	ok, wait := b.TryTake()
	if ok || wait != 2500*time.Millisecond {
		t.Fatalf("got ok=%v wait=%v, want false 2.5s", ok, wait)
	}
	h := RateLimit(b, http.NotFoundHandler())
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))
	if got := rec.Header().Get("Retry-After"); got != "3" {
		t.Fatalf("Retry-After = %q, want \\"3\\" (2.5s rounded up)", got)
	}
}`,
          hints: [
            "TryTake: lock, refill like before, and if `tokens >= 1` take one. Otherwise the wait is `(1 - tokens) / rate` seconds: `time.Duration((1 - b.tokens) / b.rate * float64(time.Second))`.",
            "In the middleware, set headers before `WriteHeader`: `w.Header().Set(\"Retry-After\", strconv.Itoa(secs))` with `secs := int(math.Ceil(wait.Seconds()))`.",
            "Write the JSON with `w.Header().Set(\"Content-Type\", \"application/json\")`, `w.WriteHeader(http.StatusTooManyRequests)` and `io.WriteString(w, \`{\"error\":\"rate_limited\"}\`)`.",
          ],
          solution: `package main

import (
	"fmt"
	"io"
	"math"
	"net/http"
	"strconv"
	"sync"
	"time"
)

type Clock interface{ Now() time.Time }

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

type TokenBucket struct {
	mu                     sync.Mutex
	clock                  Clock
	tokens, capacity, rate float64
	last                   time.Time
}

func NewTokenBucket(clock Clock, capacity int, perSecond float64) *TokenBucket {
	return &TokenBucket{clock: clock, tokens: float64(capacity), capacity: float64(capacity),
		rate: perSecond, last: clock.Now()}
}

// TryTake takes a token if one is available. Otherwise it returns false and
// how long until the next token is available.
func (b *TokenBucket) TryTake() (ok bool, retryAfter time.Duration) {
	b.mu.Lock()
	defer b.mu.Unlock()
	now := b.clock.Now()
	b.tokens = min(b.capacity, b.tokens+now.Sub(b.last).Seconds()*b.rate)
	b.last = now
	if b.tokens >= 1 {
		b.tokens--
		return true, 0
	}
	return false, time.Duration((1 - b.tokens) / b.rate * float64(time.Second))
}

const rateLimitedBody = \`{"error":"rate_limited"}\`

// RateLimit rejects requests over the limit with 429 and a Retry-After header.
func RateLimit(b *TokenBucket, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ok, wait := b.TryTake()
		if !ok {
			secs := int(math.Ceil(wait.Seconds()))
			w.Header().Set("Retry-After", strconv.Itoa(secs))
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = io.WriteString(w, rateLimitedBody)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	clock := &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	h := RateLimit(NewTokenBucket(clock, 2, 0.5), http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprintln(w, "ok")
	}))
	_ = h
}`,
          explain: "`Retry-After` must be rounded up: rounding 2.5s down to 2 sends clients back half a second too early, where they are rejected again and burn another round-trip. Headers must be set before `WriteHeader`; afterwards they are silently ignored, a bug that tests with `httptest.ResponseRecorder` catch immediately. In a real service the bucket would come from the per-key `Limiters` (keyed by API key or authenticated user, rarely raw IP behind a proxy), and you would expose `X-RateLimit-Remaining` too.",
        },
      ],
      interview: [
        { q: "Token bucket or leaky bucket for a public API?", a: "Token bucket for incoming API traffic: it allows short bursts (page loads fire several calls at once) while enforcing the average. Leaky bucket/GCRA when you must smooth output, e.g. calling a partner API that rejects anything over N/s, or a queue consumer feeding a fragile downstream." },
        { q: "You run 6 replicas. How do you enforce 100 req/min per customer?", a: "Either a shared store (Redis with an atomic Lua script or Redis-cell implementing GCRA, accepting a network hop per request), or local limiters at 100/6 each with sticky routing by customer, accepting inaccuracy when traffic is unevenly balanced. Many systems layer both: a cheap local limiter to absorb floods and a global one for the contractual limit." },
        { q: "How do you test time-dependent code like limiters and retries?", a: "Inject time: a Clock interface (or a now func) and a fake clock advanced by the test, never time.Sleep. For timers and tickers, inject a factory or use the testing/synctest package (Go 1.24 experiment, stable in 1.25), which runs goroutines in a bubble with a fake clock that advances when everything is blocked." },
      ],
    },

    // ──────────────────────────────────────────────────────── race-benchmarks
    {
      id: "race-benchmarks",
      title: "The race detector & benchmarks",
      summary: "Find data races with `-race`, fix them with the right primitive, and measure with `testing.B`, `b.Loop` and benchstat.",
      minutes: 40,
      theory: [
        { type: "p", text: "A data race happens when two goroutines access the same memory at the same time, at least one access is a write, and nothing orders them (no mutex, channel operation, atomic or WaitGroup between them). The Go memory model gives racy programs almost no guarantees: you can see torn values, stale values, or corrupt a map badly enough that the runtime aborts with `fatal error: concurrent map writes`." },
        { type: "h", text: "The race detector" },
        { type: "list", items: [
          "`go test -race ./...` or `go run -race .` builds with ThreadSanitizer instrumentation. Every memory access is tracked, and a race prints both stacks (the read and the write) plus where the goroutines were created.",
          "It only finds races that actually execute during the run, so it needs tests that exercise concurrent paths: spin up goroutines in tests on purpose.",
          "Cost: roughly 2–20× CPU and 5–10× memory. Run it in CI on every PR; some teams also run one canary replica with `-race` in staging.",
          "A clean `-race` run is evidence, not proof. Zero reports with no concurrent test coverage means nothing.",
        ] },
        { type: "code", label: "a race report (abridged)", code: "WARNING: DATA RACE\nWrite at 0x00c0000180a8 by goroutine 8:\n  main.(*Stats).Record()\n      /app/main.go:14 +0x44\nPrevious read at 0x00c0000180a8 by goroutine 7:\n  main.(*Stats).Record()\n      /app/main.go:14 +0x30\nGoroutine 8 (running) created at:\n  main.TestStats()\n      /app/main_test.go:12 +0x84" },
        { type: "h", text: "Picking the fix" },
        { type: "list", items: [
          "`sync.Mutex` / `sync.RWMutex`: protect an invariant spanning several fields or a map. RWMutex only pays off for read-heavy workloads with non-trivial critical sections.",
          "`sync/atomic` typed values (`atomic.Int64`, `atomic.Pointer[T]`): a single counter or flag, or swapping an immutable config snapshot.",
          "Channels: transfer ownership of data between goroutines. Do not use them as a slow mutex.",
          "`sync.Once` / `sync.OnceValue` / `sync.OnceValues`: lazy one-time initialisation. Check-then-act (`if x == nil { x = load() }`) is always a race.",
        ] },
        { type: "warn", text: "Returning an internal map or slice from a locked method leaks the data out of the lock: the caller reads it while another goroutine writes. Return a copy (`maps.Clone`, `slices.Clone`) or an immutable value." },
        { type: "h", text: "Benchmarks with b.Loop (Go 1.24)" },
        { type: "code", label: "main_test.go", code: "func BenchmarkJoin(b *testing.B) {\n\tparts := makeParts(100) // setup is excluded from the timing automatically\n\tb.ReportAllocs()\n\tfor b.Loop() {\n\t\tjoin(parts) // results are kept alive: no dead-code elimination\n\t}\n}\n\nfunc BenchmarkSum(b *testing.B) {\n\tfor _, w := range []int{1, 4, 8} {\n\t\tb.Run(fmt.Sprintf(\"workers=%d\", w), func(b *testing.B) {\n\t\t\tfor b.Loop() {\n\t\t\t\tparallelSum(nums, w)\n\t\t\t}\n\t\t})\n\t}\n}" },
        { type: "p", text: "`for b.Loop()` replaces `for i := 0; i < b.N; i++`. It runs setup before the loop only once, resets the timer for you, and stops the compiler from optimising away calls whose results are unused, a classic source of impossibly fast old-style benchmarks. Run with `go test -bench=. -benchmem -run=^$` (the `-run=^$` skips unit tests). `b.RunParallel` measures throughput under contention." },
        { type: "tip", text: "One benchmark run is noise. Use `go test -bench=Join -count=10 > old.txt`, change the code, write `new.txt`, then `benchstat old.txt new.txt` (golang.org/x/perf/cmd/benchstat). It reports the delta with a confidence interval and says `~` when the difference is not statistically significant. Never claim a speedup from a single run on a laptop with a browser open." },
      ],
      example: {
        title: "Two race-free counters under contention",
        code: `package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

type Counter interface {
	Inc()
	Value() int64
}

// MutexCounter: the lock orders every access to n.
type MutexCounter struct {
	mu sync.Mutex
	n  int64
}

func (c *MutexCounter) Inc() {
	c.mu.Lock()
	c.n++
	c.mu.Unlock()
}

func (c *MutexCounter) Value() int64 {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.n
}

// AtomicCounter: a single hardware-atomic add, no lock.
type AtomicCounter struct{ n atomic.Int64 }

func (c *AtomicCounter) Inc()         { c.n.Add(1) }
func (c *AtomicCounter) Value() int64 { return c.n.Load() }

func hammer(c Counter, goroutines, each int) int64 {
	var wg sync.WaitGroup
	wg.Add(goroutines)
	for range goroutines {
		go func() {
			defer wg.Done()
			for range each {
				c.Inc()
			}
		}()
	}
	wg.Wait()
	return c.Value()
}

func main() {
	fmt.Println("mutex: ", hammer(&MutexCounter{}, 8, 10_000))
	fmt.Println("atomic:", hammer(&AtomicCounter{}, 8, 10_000))
	// A plain "n++" from 8 goroutines would print a random number below 80000,
	// and "go run -race ." would report the race.
}`,
        output: `mutex:  80000
atomic: 80000`,
        notes: [
          "Run it yourself with `go run -race .`: no warnings. Then replace the mutex body with a bare `c.n++` and run again to see a real race report.",
          "Atomics are faster for a single counter, but they cannot keep two fields consistent with each other; the moment an invariant spans fields, use a mutex.",
        ],
      },
      challenges: [
        {
          id: "fix-stats-race",
          title: "Fix a racy stats collector",
          task: "`Stats` is called from every HTTP handler goroutine. Run the tests with `go test -race` and watch them crash or report races. Make it safe: protect both fields with one mutex, and make `Snapshot` return data the caller can use without holding the lock.",
          check: "test",
          starter: `package main

import "fmt"

type Stats struct {
	hits   int
	byPath map[string]int
}

func NewStats() *Stats {
	return &Stats{byPath: make(map[string]int)}
}

func (s *Stats) Record(path string) {
	s.hits++
	s.byPath[path]++
}

// Snapshot returns the total and the per-path counts.
func (s *Stats) Snapshot() (int, map[string]int) {
	return s.hits, s.byPath
}

func main() {
	s := NewStats()
	s.Record("/orders")
	s.Record("/orders")
	s.Record("/health")
	fmt.Println(s.Snapshot())
}`,
          tests: `package main

import (
	"sync"
	"testing"
)

func TestConcurrentRecord(t *testing.T) {
	s := NewStats()
	var wg sync.WaitGroup
	for g := range 20 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			path := "/orders"
			if g%2 == 0 {
				path = "/health"
			}
			for range 500 {
				s.Record(path)
				if g == 0 {
					s.Snapshot() // readers run alongside writers
				}
			}
		}()
	}
	wg.Wait()
	hits, byPath := s.Snapshot()
	if hits != 10_000 || byPath["/orders"] != 5_000 || byPath["/health"] != 5_000 {
		t.Fatalf("hits=%d byPath=%v, want 10000 split evenly", hits, byPath)
	}
}

func TestSnapshotIsACopy(t *testing.T) {
	s := NewStats()
	s.Record("/a")
	_, snap := s.Snapshot()
	snap["/a"] = 999
	if _, again := s.Snapshot(); again["/a"] != 1 {
		t.Fatalf("mutating the snapshot changed internal state: %v", again)
	}
}`,
          hints: [
            "Add `mu sync.Mutex` to the struct and lock it in both methods (`s.mu.Lock(); defer s.mu.Unlock()`).",
            "`hits` and `byPath` must change together, so one mutex for both: two atomics could not keep them consistent.",
            "Return `maps.Clone(s.byPath)` from `Snapshot`; otherwise the caller ranges over the live map while `Record` writes to it.",
          ],
          solution: `package main

import (
	"fmt"
	"maps"
	"sync"
)

type Stats struct {
	mu     sync.Mutex
	hits   int
	byPath map[string]int
}

func NewStats() *Stats {
	return &Stats{byPath: make(map[string]int)}
}

func (s *Stats) Record(path string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.hits++
	s.byPath[path]++
}

// Snapshot returns the total and a copy of the per-path counts.
func (s *Stats) Snapshot() (int, map[string]int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.hits, maps.Clone(s.byPath)
}

func main() {
	s := NewStats()
	s.Record("/orders")
	s.Record("/orders")
	s.Record("/health")
	fmt.Println(s.Snapshot())
}`,
          explain: "Without the lock the runtime itself detects concurrent map writes and aborts the whole process, even without `-race`: in production that is a crash loop, not a wrong number. The copy in `Snapshot` matters as much as the lock: a lock protects data only while it is held, so anything returned must be detached from the guarded state. Note the mutex is a value field, so `Stats` must never be copied after use; `go vet`'s copylocks check catches that.",
        },
        {
          id: "once-config",
          title: "Lazy config without check-then-act",
          task: "`lazyConfig.Get` loads the config on first use. Under concurrent first calls it loads several times (each load opens connections in real life) and races on `cfg`. Make `load` run exactly once and every caller get the same `*Config`, using `sync.OnceValue`.",
          check: "test",
          starter: `package main

import "fmt"

type Config struct{ DSN string }

type lazyConfig struct {
	load func() *Config
	cfg  *Config
}

func newLazyConfig(load func() *Config) *lazyConfig {
	return &lazyConfig{load: load}
}

func (l *lazyConfig) Get() *Config {
	if l.cfg == nil { // check-then-act: two goroutines can both see nil
		l.cfg = l.load()
	}
	return l.cfg
}

func main() {
	lc := newLazyConfig(func() *Config { return &Config{DSN: "postgres://localhost/app"} })
	fmt.Println(lc.Get().DSN)
}`,
          tests: `package main

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestLoadsOnce(t *testing.T) {
	var loads atomic.Int32
	lc := newLazyConfig(func() *Config {
		loads.Add(1)
		time.Sleep(10 * time.Millisecond) // slow, like reading a secret store
		return &Config{DSN: "postgres://db/app"}
	})

	start := make(chan struct{})
	got := make([]*Config, 50)
	var wg sync.WaitGroup
	for i := range got {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			got[i] = lc.Get()
		}()
	}
	close(start) // release all goroutines at once
	wg.Wait()

	if n := loads.Load(); n != 1 {
		t.Fatalf("load ran %d times, want exactly 1", n)
	}
	for i, c := range got {
		if c != got[0] || c.DSN != "postgres://db/app" {
			t.Fatalf("caller %d got %p %+v, want the same *Config for everyone", i, c, c)
		}
	}
}`,
          hints: [
            "`sync.OnceValue(f)` returns a function that calls `f` once and caches its result for every later (and concurrent) caller.",
            "Store that function in the struct instead of `cfg`: `type lazyConfig struct { get func() *Config }`.",
            "Callers blocked while the first load is in flight wait for it and then get the same value: that is the guarantee check-then-act lacks.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

type Config struct{ DSN string }

type lazyConfig struct {
	get func() *Config
}

func newLazyConfig(load func() *Config) *lazyConfig {
	return &lazyConfig{get: sync.OnceValue(load)}
}

func (l *lazyConfig) Get() *Config {
	return l.get()
}

func main() {
	lc := newLazyConfig(func() *Config { return &Config{DSN: "postgres://localhost/app"} })
	fmt.Println(lc.Get().DSN)
}`,
          explain: "Check-then-act is a race even when it \"usually works\": both goroutines read nil before either writes. `sync.Once` provides a happens-before edge from the single `load` to every `Get`, so no reader sees a half-built config. When loading can fail, use `sync.OnceValues(func() (*Config, error))`; note that the error is cached too, so for retryable failures you need a mutex-based loader instead.",
        },
        {
          id: "parallel-sum",
          title: "Parallel sum, race-free, with a benchmark",
          task: "Implement `parallelSum(nums, workers)`: split the slice into `workers` contiguous chunks, sum each chunk in its own goroutine and combine. No shared writes, no mutex in the hot loop. `workers < 1` means 1, and never start more goroutines than there are numbers. The test file also contains a `b.Loop` benchmark; run it with `go test -bench=. -benchmem -run=^$`.",
          check: "test",
          starter: `package main

import "fmt"

// parallelSum sums nums using up to workers goroutines.
func parallelSum(nums []int, workers int) int {
	_, _ = nums, workers
	return 0 // TODO
}

func main() {
	nums := make([]int, 1000)
	for i := range nums {
		nums[i] = i + 1
	}
	fmt.Println(parallelSum(nums, 4))
}`,
          tests: `package main

import (
	"fmt"
	"testing"
)

func seq(n int) []int {
	nums := make([]int, n)
	for i := range nums {
		nums[i] = i + 1
	}
	return nums
}

func TestParallelSum(t *testing.T) {
	cases := []struct {
		n, workers, want int
	}{
		{0, 4, 0},
		{1, 4, 1},
		{10, 3, 55},
		{1000, 4, 500500},
		{1001, 8, 501501},
		{5, 0, 15},
		{7, 100, 28},
	}
	for _, c := range cases {
		if got := parallelSum(seq(c.n), c.workers); got != c.want {
			t.Errorf("parallelSum(1..%d, %d) = %d, want %d", c.n, c.workers, got, c.want)
		}
	}
}

func BenchmarkParallelSum(b *testing.B) {
	nums := seq(1 << 20)
	for _, w := range []int{1, 4, 8} {
		b.Run(fmt.Sprintf("workers=%d", w), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				parallelSum(nums, w)
			}
		})
	}
}`,
          hints: [
            "Clamp first: `workers = max(1, min(workers, len(nums)))`, and return 0 early for an empty slice.",
            "Give each goroutine its own slot: `partial := make([]int, workers)`; goroutine `w` sums `nums[lo:hi]` into a local variable and writes `partial[w]` once at the end.",
            "Chunk bounds that cover remainders: `lo := w * len(nums) / workers`, `hi := (w + 1) * len(nums) / workers`. Sum `partial` after `wg.Wait()`.",
          ],
          solution: `package main

import (
	"fmt"
	"sync"
)

// parallelSum sums nums using up to workers goroutines.
func parallelSum(nums []int, workers int) int {
	if len(nums) == 0 {
		return 0
	}
	workers = max(1, min(workers, len(nums)))

	partial := make([]int, workers)
	var wg sync.WaitGroup
	wg.Add(workers)
	for w := range workers {
		lo := w * len(nums) / workers
		hi := (w + 1) * len(nums) / workers
		go func() {
			defer wg.Done()
			sum := 0 // accumulate locally, write the shared slot once
			for _, n := range nums[lo:hi] {
				sum += n
			}
			partial[w] = sum
		}()
	}
	wg.Wait()

	total := 0
	for _, s := range partial {
		total += s
	}
	return total
}

func main() {
	nums := make([]int, 1000)
	for i := range nums {
		nums[i] = i + 1
	}
	fmt.Println(parallelSum(nums, 4))
}`,
          explain: "Each goroutine writes a different element of `partial`, so there is no race, and reading `partial` after `wg.Wait()` is ordered by the WaitGroup. Accumulating into a local `sum` instead of `partial[w] += n` matters for speed: adjacent slots of `partial` share a CPU cache line, and hammering them from different cores causes false sharing that can make the parallel version slower than the sequential one. Run the benchmark: for a simple sum, memory bandwidth caps the speedup well below the number of cores.",
        },
      ],
      interview: [
        { q: "The race detector reports nothing in CI. Are you race-free?", a: "No. It only reports races on code paths that executed concurrently during that run. You need tests that deliberately exercise concurrency (parallel subtests, many goroutines hitting shared objects), and you should still reason about ownership: who may read and write each piece of shared state, under which lock." },
        { q: "Mutex vs atomic vs channel: how do you choose?", a: "Atomic for a single independent word (counter, flag, pointer swap of an immutable snapshot). Mutex when an invariant spans several fields or a map. Channel to hand ownership of data to another goroutine or to signal events. Using a channel as a lock works but is slower and obscures intent." },
        { q: "Why did b.Loop get added in Go 1.24?", a: "Old-style `for i := 0; i < b.N; i++` benchmarks had two traps: setup inside the function ran once per b.N ramp-up and had to be excluded with b.ResetTimer, and the compiler could inline the call and drop unused results, producing a meaningless 0.3ns/op. b.Loop runs the function body's setup once, manages the timer, and keeps call arguments and results alive." },
      ],
    },

    // ─────────────────────────────────────────────────────────────── profiling
    {
      id: "profiling",
      title: "Profiling with pprof & allocation tuning",
      summary: "Capture CPU, heap and goroutine profiles, read flame graphs, trace latency, and cut allocations in hot paths.",
      minutes: 50,
      theory: [
        { type: "p", text: "Do not guess where time goes: measure. The workflow is always the same: reproduce the load, capture a profile, find the widest frames, change one thing, re-measure with a benchmark plus benchstat." },
        { type: "h", text: "Kinds of profile" },
        { type: "list", items: [
          "CPU (`profile`): samples the stack 100 times per second while the program runs. Answers \"which code burns CPU\".",
          "Heap (`heap` / `allocs`): sampled allocations. `inuse_space` shows what is live now (leaks, big caches); `alloc_space` / `alloc_objects` shows allocation churn that drives GC cost.",
          "Goroutine: every goroutine's stack. Thousands parked on the same line is a leak or a blocked dependency.",
          "Block and Mutex: where goroutines wait on channels and locks (enable with `runtime.SetBlockProfileRate` / `SetMutexProfileFraction`).",
          "Execution trace (`runtime/trace`): a timeline of scheduler events, GC pauses and syscalls. Use it for latency problems where CPU profiles look innocent.",
        ] },
        { type: "h", text: "Capturing profiles" },
        { type: "code", label: "from tests and benchmarks", code: "go test -bench=Encode -run=^$ -cpuprofile=cpu.out -memprofile=mem.out\ngo tool pprof -http=:8081 cpu.out      # web UI with flame graph\ngo tool pprof -top -cum cpu.out         # text: sorted by cumulative time\ngo test -bench=. -trace=trace.out && go tool trace trace.out" },
        { type: "code", label: "from a running service (net/http/pprof)", code: "import _ \"net/http/pprof\" // registers /debug/pprof/* on http.DefaultServeMux\n\n// Serve it on a separate, internal-only port, never on the public listener.\ngo func() { log.Println(http.ListenAndServe(\"127.0.0.1:6060\", nil)) }()\n\n// then, from your laptop through a tunnel:\n// go tool pprof -http=:8081 http://localhost:6060/debug/pprof/profile?seconds=30\n// go tool pprof http://localhost:6060/debug/pprof/heap\n// curl 'localhost:6060/debug/pprof/goroutine?debug=2' | less" },
        { type: "warn", text: "`/debug/pprof` exposes stack traces, memory contents in some profiles, and lets anyone trigger a 30-second CPU profile. Bind it to localhost or an admin port behind auth. With Fiber, use its `pprof` middleware on an internal group, or run a separate `net/http` server for it." },
        { type: "h", text: "Reading a flame graph" },
        { type: "p", text: "Each box is a function; width is the share of samples where it was on the stack; children sit on top of their callers. Look for wide plateaus: wide boxes with little on top are where CPU is spent directly. Colour and left-to-right order mean nothing. In a heap flame graph width is bytes or objects allocated. Typical findings in Go services: `encoding/json` reflection, `fmt.Sprintf` in logging, `runtime.mallocgc` and `gcBgMarkWorker` (allocation pressure), `regexp` compiled per request." },
        { type: "h", text: "Allocation-focused fixes" },
        { type: "list", items: [
          "Pre-size slices and maps when the size is known: `make([]T, 0, n)`, `make(map[K]V, n)`.",
          "Build strings with `strings.Builder` plus `Grow`, not `+=` in a loop (each `+=` copies everything so far).",
          "Avoid `fmt` in hot paths: `strconv.AppendInt` / `AppendQuote` into a byte buffer; `fmt` boxes every argument into an interface, which usually allocates.",
          "Lock the win in with a test: `testing.AllocsPerRun(100, f)` returns the average allocations per call, so a regression fails CI.",
        ] },
        { type: "tip", text: "PGO: drop a representative CPU profile at `default.pgo` in the main package and `go build` uses it for profile-guided inlining and devirtualisation, typically 2–7% CPU for free. Refresh it from production every release or two." },
      ],
      example: {
        title: "Measure allocations and capture a heap profile in-process",
        code: `package main

import (
	"bytes"
	"fmt"
	"runtime/pprof"
	"strings"
	"testing"
)

var sink string

func concat(parts []string) string {
	s := ""
	for _, p := range parts {
		s += p // copies everything built so far
	}
	return s
}

func build(parts []string) string {
	n := 0
	for _, p := range parts {
		n += len(p)
	}
	var b strings.Builder
	b.Grow(n) // one allocation of exactly the right size
	for _, p := range parts {
		b.WriteString(p)
	}
	return b.String() // no copy: Builder hands over its buffer
}

func main() {
	parts := make([]string, 100)
	for i := range parts {
		parts[i] = "chunk-"
	}

	concatAllocs := testing.AllocsPerRun(100, func() { sink = concat(parts) })
	buildAllocs := testing.AllocsPerRun(100, func() { sink = build(parts) })
	fmt.Println("same result:", concat(parts) == build(parts))
	fmt.Println("builder allocs per call:", buildAllocs)
	fmt.Println("concat allocs per call > 50:", concatAllocs > 50)

	var heap bytes.Buffer
	if err := pprof.Lookup("heap").WriteTo(&heap, 0); err != nil {
		fmt.Println("heap profile:", err)
		return
	}
	fmt.Println("heap profile is gzipped protobuf:", bytes.HasPrefix(heap.Bytes(), []byte{0x1f, 0x8b}))
}`,
        output: `same result: true
builder allocs per call: 1
concat allocs per call > 50: true
heap profile is gzipped protobuf: true`,
        notes: [
          "Assigning to the package-level `sink` forces the result to escape, as it would in real code; otherwise the compiler may optimise allocations away and the measurement lies.",
          "The profile written here is the same format `go tool pprof` reads, so `pprof.WriteHeapProfile(f)` on SIGUSR1 or an admin endpoint is a cheap way to grab heap snapshots from a service.",
        ],
      },
      challenges: [
        {
          id: "prealloc-slice",
          title: "Pre-size a slice",
          task: "`squares(n)` returns `[1, 4, 9, ..., n²]`. It is correct but grows its slice about a dozen times for n=1000. Make it allocate at most once per call; the test asserts it with `testing.AllocsPerRun`.",
          check: "test",
          starter: `package main

import "fmt"

func squares(n int) []int {
	var out []int
	for i := 1; i <= n; i++ {
		out = append(out, i*i)
	}
	return out
}

func main() {
	fmt.Println(squares(5))
}`,
          tests: `package main

import (
	"slices"
	"testing"
)

var sinkInts []int

func TestSquares(t *testing.T) {
	if got := squares(5); !slices.Equal(got, []int{1, 4, 9, 16, 25}) {
		t.Fatalf("squares(5) = %v", got)
	}
	if got := squares(0); len(got) != 0 {
		t.Fatalf("squares(0) = %v, want empty", got)
	}
	allocs := testing.AllocsPerRun(100, func() { sinkInts = squares(1000) })
	if allocs > 1 {
		t.Fatalf("squares(1000) made %.0f allocations per call, want at most 1", allocs)
	}
}

func BenchmarkSquares(b *testing.B) {
	b.ReportAllocs()
	for b.Loop() {
		sinkInts = squares(1000)
	}
}`,
          hints: [
            "You know the final length up front.",
            "`out := make([]int, 0, n)` keeps the `append` loop, or `out := make([]int, n)` and assign `out[i-1] = i * i`.",
          ],
          solution: `package main

import "fmt"

func squares(n int) []int {
	out := make([]int, 0, n)
	for i := 1; i <= n; i++ {
		out = append(out, i*i)
	}
	return out
}

func main() {
	fmt.Println(squares(5))
}`,
          explain: "Each time `append` runs out of capacity it allocates a bigger array (doubling for small slices, ~1.25× for large ones) and copies everything, so an unsized slice of 1000 ints allocates about 11 times and copies ~2000 elements. Pre-sizing does it once. The same applies to `make(map[K]V, n)`: maps also rehash as they grow. Benchmark before and after with `-benchmem` to see both ns/op and allocs/op move.",
        },
        {
          id: "builder-join",
          title: "Build a path without += ",
          task: "`joinPath([\"v1\", \"orders\", \"42\"])` returns `\"/v1/orders/42\"` (and `\"/\"` for no segments). Rewrite it with `strings.Builder` so it allocates at most once per call.",
          check: "test",
          starter: `package main

import "fmt"

func joinPath(segments []string) string {
	if len(segments) == 0 {
		return "/"
	}
	path := ""
	for _, s := range segments {
		path += "/" + s
	}
	return path
}

func main() {
	fmt.Println(joinPath([]string{"v1", "orders", "42"}))
}`,
          tests: `package main

import "testing"

var sinkStr string

func TestJoinPath(t *testing.T) {
	cases := map[string][]string{
		"/":                           nil,
		"/v1":                         {"v1"},
		"/v1/orders/42":               {"v1", "orders", "42"},
		"/api/v2/customers/77/orders": {"api", "v2", "customers", "77", "orders"},
	}
	for want, in := range cases {
		if got := joinPath(in); got != want {
			t.Errorf("joinPath(%q) = %q, want %q", in, got, want)
		}
	}
	segs := []string{"api", "v2", "customers", "77", "orders"}
	if allocs := testing.AllocsPerRun(100, func() { sinkStr = joinPath(segs) }); allocs > 1 {
		t.Fatalf("joinPath made %.0f allocations per call, want at most 1", allocs)
	}
}`,
          hints: [
            "First compute the final length: one `/` plus `len(s)` per segment.",
            "`var b strings.Builder; b.Grow(n)`, then `b.WriteByte('/')` and `b.WriteString(s)` for each segment.",
            "`b.String()` does not copy, so the `Grow` is the only allocation.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
)

func joinPath(segments []string) string {
	if len(segments) == 0 {
		return "/"
	}
	n := 0
	for _, s := range segments {
		n += 1 + len(s)
	}
	var b strings.Builder
	b.Grow(n)
	for _, s := range segments {
		b.WriteByte('/')
		b.WriteString(s)
	}
	return b.String()
}

func main() {
	fmt.Println(joinPath([]string{"v1", "orders", "42"}))
}`,
          explain: "Strings are immutable, so `path += \"/\" + s` allocates a new string and copies the whole prefix every iteration: O(n²) bytes copied and one allocation per segment. `strings.Builder` appends into one growing buffer and `String()` returns it without copying. For a fixed small number of pieces, a single `a + \"/\" + b` expression is fine: the compiler turns it into one allocation.",
        },
        {
          id: "no-fmt-hot-path",
          title: "Cache keys without fmt",
          task: "`cacheKey` runs on every request and shows up in the heap profile. Replace `fmt.Sprintf` with `append` and `strconv.AppendInt` into a stack buffer so it allocates at most once (the returned string). Output format must not change: `tenant:acme:user:1234567:page:3`.",
          check: "test",
          starter: `package main

import "fmt"

func cacheKey(tenant string, userID int64, page int) string {
	return fmt.Sprintf("tenant:%s:user:%d:page:%d", tenant, userID, page)
}

func main() {
	fmt.Println(cacheKey("acme", 1234567, 3))
}`,
          tests: `package main

import "testing"

var sinkKey string

func TestCacheKey(t *testing.T) {
	cases := []struct {
		tenant string
		user   int64
		page   int
		want   string
	}{
		{"acme", 1234567, 3, "tenant:acme:user:1234567:page:3"},
		{"globex", -1, 0, "tenant:globex:user:-1:page:0"},
		{"", 42, 12, "tenant::user:42:page:12"},
	}
	for _, c := range cases {
		if got := cacheKey(c.tenant, c.user, c.page); got != c.want {
			t.Errorf("cacheKey(%q, %d, %d) = %q, want %q", c.tenant, c.user, c.page, got, c.want)
		}
	}
	allocs := testing.AllocsPerRun(200, func() { sinkKey = cacheKey("acme", 1234567, 300) })
	if allocs > 1 {
		t.Fatalf("cacheKey made %.0f allocations per call, want at most 1", allocs)
	}
}

func BenchmarkCacheKey(b *testing.B) {
	b.ReportAllocs()
	for b.Loop() {
		sinkKey = cacheKey("acme", 1234567, 300)
	}
}`,
          hints: [
            "Start from a fixed-size array on the stack: `var buf [64]byte; b := buf[:0]`.",
            "`b = append(b, \"tenant:\"...)`, `b = append(b, tenant...)`, `b = strconv.AppendInt(b, userID, 10)`, and `strconv.AppendInt(b, int64(page), 10)` for the page.",
            "`return string(b)` copies the bytes once into the result: that is the single allocation.",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
)

func cacheKey(tenant string, userID int64, page int) string {
	var buf [64]byte // lives on the stack; only grows to the heap for very long tenants
	b := buf[:0]
	b = append(b, "tenant:"...)
	b = append(b, tenant...)
	b = append(b, ":user:"...)
	b = strconv.AppendInt(b, userID, 10)
	b = append(b, ":page:"...)
	b = strconv.AppendInt(b, int64(page), 10)
	return string(b)
}

func main() {
	fmt.Println(cacheKey("acme", 1234567, 3))
}`,
          explain: "`fmt.Sprintf` takes `...any`: every argument is boxed into an interface, and boxing a string or an int64 ≥ 256 allocates, before formatting even starts, plus reflection-driven formatting. The `Append*` family writes into a caller-owned buffer, and because `buf` has a constant size and never escapes it lives on the stack. Only do this in measured hot paths: `Sprintf` is far more readable and fine everywhere else.",
        },
        {
          id: "capture-profiles",
          title: "Capture CPU and heap profiles safely",
          task: "Write `captureProfiles(cpu, heap, work)`: run `work` under the CPU profiler writing to `cpu`, always stop the profiler (even if `work` panics), then write a heap profile to `heap`. Return wrapped errors and never swallow them: starting a second CPU profile while one is running fails, and the test checks you report it.",
          check: "test",
          starter: `package main

import (
	"fmt"
	"io"
)

// captureProfiles runs work under the CPU profiler, then writes a heap profile.
func captureProfiles(cpu, heap io.Writer, work func()) error {
	_, _ = cpu, heap
	work()
	return nil // TODO
}

func main() {
	fmt.Println(captureProfiles(io.Discard, io.Discard, func() {}))
}`,
          tests: `package main

import (
	"bytes"
	"io"
	"testing"
)

func isGzip(b []byte) bool { return bytes.HasPrefix(b, []byte{0x1f, 0x8b}) }

var sinkN int

func TestCaptureProfiles(t *testing.T) {
	var cpu, heap bytes.Buffer
	calls := 0
	err := captureProfiles(&cpu, &heap, func() {
		calls++
		for i := range 2_000_000 {
			sinkN += i % 7
		}
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if calls != 1 {
		t.Fatalf("work ran %d times, want 1", calls)
	}
	if !isGzip(cpu.Bytes()) {
		t.Fatalf("cpu profile is not a pprof file (%d bytes)", cpu.Len())
	}
	if !isGzip(heap.Bytes()) {
		t.Fatalf("heap profile is not a pprof file (%d bytes)", heap.Len())
	}
}

func TestNestedCPUProfileIsAnError(t *testing.T) {
	var innerErr error
	err := captureProfiles(io.Discard, io.Discard, func() {
		innerErr = captureProfiles(io.Discard, io.Discard, func() {})
	})
	if err != nil {
		t.Fatalf("outer capture failed: %v", err)
	}
	if innerErr == nil {
		t.Fatal("starting a CPU profile while one is running must return an error")
	}
}

func TestProfilerStoppedAfterPanic(t *testing.T) {
	func() {
		defer func() { _ = recover() }()
		_ = captureProfiles(io.Discard, io.Discard, func() { panic("work failed") })
	}()
	if err := captureProfiles(io.Discard, io.Discard, func() {}); err != nil {
		t.Fatalf("profiler was left running after a panic: %v", err)
	}
}`,
          hints: [
            "`pprof.StartCPUProfile(cpu)` returns an error if profiling is already enabled; return it wrapped with `fmt.Errorf(\"start cpu profile: %w\", err)`.",
            "Put `defer pprof.StopCPUProfile()` immediately after a successful start, inside a small helper or closure that runs `work`, so it runs even on panic.",
            "After stopping, `runtime.GC()` makes the heap profile reflect the latest live data; then `pprof.WriteHeapProfile(heap)`.",
          ],
          solution: `package main

import (
	"fmt"
	"io"
	"runtime"
	"runtime/pprof"
)

// captureProfiles runs work under the CPU profiler, then writes a heap profile.
func captureProfiles(cpu, heap io.Writer, work func()) error {
	if err := profileCPU(cpu, work); err != nil {
		return err
	}
	runtime.GC() // heap profiles report as of the last GC
	if err := pprof.WriteHeapProfile(heap); err != nil {
		return fmt.Errorf("write heap profile: %w", err)
	}
	return nil
}

func profileCPU(w io.Writer, work func()) error {
	if err := pprof.StartCPUProfile(w); err != nil {
		return fmt.Errorf("start cpu profile: %w", err)
	}
	defer pprof.StopCPUProfile() // runs even if work panics
	work()
	return nil
}

func main() {
	fmt.Println(captureProfiles(io.Discard, io.Discard, func() {}))
}`,
          explain: "Only one CPU profile can run per process, which is why a service exposing `/debug/pprof/profile` returns an error to a second concurrent caller. Stopping in a `defer` right after a successful start is the standard resource pattern; without it one panicking request leaves the profiler on forever, sampling at 100 Hz and blocking every future profile. The heap profile is cheap to take at any time because allocation sampling (`runtime.MemProfileRate`, one sample per 512 KiB) is always on.",
        },
      ],
      interview: [
        { q: "p99 latency doubled after a release but CPU looks the same. How do you investigate?", a: "Compare before/after profiles with `pprof -diff_base`. If CPU is flat, look at what makes requests wait: block and mutex profiles for lock contention, goroutine profile for pile-ups, an execution trace for GC pauses and scheduler latency, and allocation profiles, because more garbage means more GC assist time charged to request goroutines. Correlate with dependency latency from traces." },
        { q: "What is the difference between inuse_space and alloc_space?", a: "inuse_space is memory still live at the last GC: use it for leaks and RSS. alloc_space is everything allocated since start, including garbage already collected: use it for allocation churn, which drives GC CPU. A service can have a tiny inuse heap and still spend 30% CPU in GC because of huge alloc_space." },
        { q: "Is it safe to enable net/http/pprof in production?", a: "Yes, with care: the overhead of an idle endpoint is zero, and a CPU profile costs a few percent while it runs. But it must not be publicly reachable: serve it on a localhost or admin port behind auth, and expose block/mutex profiling rates deliberately since they add overhead when enabled." },
      ],
    },

    // ─────────────────────────────────────────────────────────── memory-escape
    {
      id: "memory-escape",
      title: "Memory: escape analysis, GC & layout",
      summary: "Stack vs heap, reading escape analysis, tuning the GC with GOGC/GOMEMLIMIT, sync.Pool, struct padding and slices that retain memory.",
      minutes: 50,
      theory: [
        { type: "p", text: "Go decides where a value lives at compile time. If the compiler can prove a value is not referenced after the function returns, it goes on the goroutine's stack: allocation is a pointer bump and freeing is free. Otherwise it escapes to the heap, where the garbage collector must find and free it. Fewer heap allocations means less GC work and better cache locality." },
        { type: "h", text: "What makes a value escape" },
        { type: "list", items: [
          "Returning a pointer to a local (`return &User{}`) or storing it somewhere that outlives the call (a global, a struct field of a heap object, a channel).",
          "Converting to an interface (`any`, `error`, `fmt.Println(x)`) when the compiler cannot see through the call: the value is boxed.",
          "Closures capturing variables that outlive the function (goroutines, returned funcs).",
          "Slices or maps whose size is not a compile-time constant (`make([]byte, n)`), or that are too large for the stack (> 64 KiB).",
        ] },
        { type: "code", label: "ask the compiler", code: "$ go build -gcflags='-m' ./...\n./main.go:12:9: &User{...} escapes to heap\n./main.go:20:13: make([]byte, n) escapes to heap\n./main.go:31:14: ... argument does not escape\n./main.go:35:2: moved to heap: buf\n\n# -m=2 explains why; combine with a benchmark before changing anything." },
        { type: "tip", text: "Returning pointers is not automatically faster than returning values. A 64-byte struct returned by value is copied on the stack, while `&T{}` forces a heap allocation plus GC work. Use pointers for identity, mutation, or big structs, not as a premature optimisation." },
        { type: "h", text: "The garbage collector, GOGC and GOMEMLIMIT" },
        { type: "p", text: "Go's GC is concurrent, non-moving and non-generational: it marks live objects while your code runs (pausing for well under a millisecond) and sweeps the rest. `GOGC=100` (default) starts the next cycle when the heap has grown 100% over the live heap after the last cycle. Higher GOGC means fewer GCs and more memory; lower means the opposite." },
        { type: "list", items: [
          "`GOMEMLIMIT=900MiB` (Go 1.19+) is a soft limit: the GC runs more often as the total approaches it. In containers, set it to ~90% of the memory limit so the GC works harder instead of the kernel OOM-killing the pod.",
          "`GOGC=off` with `GOMEMLIMIT` set means: collect only when near the limit. Great for batch jobs, dangerous if the live heap can approach the limit (GC death spiral).",
          "`GODEBUG=gctrace=1` prints one line per GC with heap sizes and pause times; `runtime/metrics` exposes the same for dashboards.",
        ] },
        { type: "h", text: "Struct layout, sync.Pool and retained memory" },
        { type: "p", text: "Fields are aligned to their size (on 64-bit: int64/pointers to 8 bytes, int32 to 4), so the compiler inserts padding. Ordering fields from largest to smallest alignment removes most of it. It matters for structs you hold millions of (cache entries, rows in memory, event buffers), not for a config struct. `unsafe.Sizeof` shows the size; the `fieldalignment` analyzer (golang.org/x/tools) suggests orderings." },
        { type: "p", text: "`sync.Pool` recycles temporary objects (buffers, encoders) between GCs to cut allocation churn. Always `Reset` before reuse, do not pool huge objects (one 10 MB response pins 10 MB per P), and never assume an object survives: the pool may drop everything at any GC." },
        { type: "warn", text: "A small slice of a big array keeps the whole array alive: `header := body[:16]` retains all of `body`. Copy what you keep (`bytes.Clone`, `strings.Clone`). The same trap exists with buffers that get reused: `bufio.Scanner.Bytes()` returns memory that the next `Scan` overwrites." },
      ],
      example: {
        title: "Padding, retained arrays and a buffer pool",
        code: `package main

import (
	"bytes"
	"fmt"
	"sync"
	"unsafe"
)

type Padded struct {
	Active bool  // 1 byte + 7 padding
	ID     int64 // 8
	Admin  bool  // 1 byte + 7 padding
}

type Packed struct {
	ID     int64 // 8
	Active bool  // 1
	Admin  bool  // 1 + 6 padding
}

var bufPool = sync.Pool{New: func() any { return new(bytes.Buffer) }}

func greet(name string) string {
	buf := bufPool.Get().(*bytes.Buffer)
	buf.Reset()
	defer bufPool.Put(buf)
	buf.WriteString("hello, ")
	buf.WriteString(name)
	return buf.String() // String copies, so returning after Put is safe
}

func main() {
	fmt.Println("Padded:", unsafe.Sizeof(Padded{}), "bytes")
	fmt.Println("Packed:", unsafe.Sizeof(Packed{}), "bytes")

	body := make([]byte, 1<<20) // a 1 MiB request body
	header := body[:16]
	fmt.Println("header retains cap:", cap(header))
	owned := make([]byte, len(header))
	copy(owned, header)
	fmt.Println("owned copy cap:", cap(owned))

	fmt.Println(greet("pool"))
	fmt.Println(greet("again"))
}`,
        output: `Padded: 24 bytes
Packed: 16 bytes
header retains cap: 1048576
owned copy cap: 16
hello, pool
hello, again`,
        notes: [
          "Sizes are for 64-bit platforms (amd64, arm64), which is what you deploy to.",
          "As long as `header` is reachable, the GC cannot free the 1 MiB array behind it. Once only `owned` is kept, it can.",
        ],
      },
      challenges: [
        {
          id: "reorder-fields",
          title: "Shrink a struct by reordering",
          task: "An in-memory order book holds millions of `Order` values. Reorder the fields (do not change their types) so the struct is as small as possible on 64-bit platforms.",
          starter: `package main

import (
	"fmt"
	"unsafe"
)

type Order struct {
	Paid     bool
	ID       int64
	Express  bool
	Amount   int64
	Items    int32
	Refunded bool
	Region   int16
}

func main() {
	size := unsafe.Sizeof(Order{})
	fmt.Printf("Order: %d bytes\\n", size)
	fmt.Printf("10M orders: %d MB\\n", size*10_000_000/1_000_000)
}`,
          expected: `Order: 32 bytes
10M orders: 320 MB`,
          hints: [
            "Write down each field's size and alignment: int64 = 8, int32 = 4, int16 = 2, bool = 1.",
            "Put the 8-byte fields first, then the 4-byte, then the 2-byte, then the bools.",
            "8 + 8 + 4 + 2 + 1 + 1 + 1 = 25 bytes of data, rounded up to the struct's 8-byte alignment = 32.",
          ],
          solution: `package main

import (
	"fmt"
	"unsafe"
)

type Order struct {
	ID       int64
	Amount   int64
	Items    int32
	Region   int16
	Paid     bool
	Express  bool
	Refunded bool
}

func main() {
	size := unsafe.Sizeof(Order{})
	fmt.Printf("Order: %d bytes\\n", size)
	fmt.Printf("10M orders: %d MB\\n", size*10_000_000/1_000_000)
}`,
          explain: "The original layout was 40 bytes: each lone `bool` before an `int64` wastes 7 bytes of padding. Sorting by alignment saves 20% of memory and fits more orders per cache line, with no code change elsewhere. Do this for hot, numerous structs only; for everything else, group fields by meaning for readability.",
        },
        {
          id: "stop-aliasing",
          title: "Keep IDs from a reused buffer",
          task: "A consumer reads batches into one reused buffer (like `bufio.Scanner` or a network read loop) and keeps the IDs of each batch. `keepIDs` returns sub-slices of the buffer, so the first batch's IDs get overwritten by the second batch. Fix `keepIDs` so every ID it returns owns its memory.",
          starter: `package main

import (
	"bytes"
	"fmt"
)

// keepIDs splits a comma-separated batch. The caller REUSES batch's memory afterwards.
func keepIDs(batch []byte) [][]byte {
	return bytes.Split(batch, []byte(","))
}

func show(ids [][]byte) string {
	out := make([]string, len(ids))
	for i, id := range ids {
		out[i] = string(id)
	}
	return fmt.Sprint(out)
}

func main() {
	buf := make([]byte, 0, 64)

	buf = append(buf[:0], "a1,b2,c3"...)
	first := keepIDs(buf)

	buf = append(buf[:0], "x9,y8,z7"...) // the next read reuses the buffer
	second := keepIDs(buf)

	fmt.Println("first: ", show(first))
	fmt.Println("second:", show(second))
}`,
          expected: `first:  [a1 b2 c3]
second: [x9 y8 z7]`,
          hints: [
            "`bytes.Split` returns sub-slices that point into `batch`; nothing is copied.",
            "Copy each piece: `ids[i] = bytes.Clone(p)`.",
            "Bonus: copying also lets the GC free a large batch buffer, since the small IDs no longer point into it.",
          ],
          solution: `package main

import (
	"bytes"
	"fmt"
)

// keepIDs splits a comma-separated batch. The caller REUSES batch's memory afterwards,
// so every returned ID is a copy.
func keepIDs(batch []byte) [][]byte {
	parts := bytes.Split(batch, []byte(","))
	for i, p := range parts {
		parts[i] = bytes.Clone(p)
	}
	return parts
}

func show(ids [][]byte) string {
	out := make([]string, len(ids))
	for i, id := range ids {
		out[i] = string(id)
	}
	return fmt.Sprint(out)
}

func main() {
	buf := make([]byte, 0, 64)

	buf = append(buf[:0], "a1,b2,c3"...)
	first := keepIDs(buf)

	buf = append(buf[:0], "x9,y8,z7"...) // the next read reuses the buffer
	second := keepIDs(buf)

	fmt.Println("first: ", show(first))
	fmt.Println("second:", show(second))
}`,
          explain: "Slices are views: pointer, length and capacity over a shared array. Any API that reuses a buffer (`bufio.Scanner.Bytes`, `bufio.Reader.ReadSlice`, `sql.RawBytes`, fasthttp/Fiber's `c.Body()` and `c.Params()`, which are only valid during the handler) gives you a view that becomes garbage on the next call. Copy what you keep. Converting to `string` also copies, which is why Fiber's docs tell you to `utils.CopyString` values you store.",
        },
        {
          id: "buffer-pool",
          title: "A correct sync.Pool",
          task: "`render` uses a pooled `*bytes.Buffer` but has two production bugs: a reused buffer still contains the previous output, and a buffer that grew huge for one big response is put back and pinned forever. Fix both: reset before use, and drop buffers whose capacity is above `maxPooledCap` instead of returning them to the pool.",
          check: "test",
          starter: `package main

import (
	"bytes"
	"fmt"
	"sync"
)

const maxPooledCap = 64 << 10 // 64 KiB

var bufPool = sync.Pool{New: func() any { return new(bytes.Buffer) }}

// render returns "Hello <name>: a, b, c".
func render(name string, items []string) string {
	buf := bufPool.Get().(*bytes.Buffer)
	defer bufPool.Put(buf)

	buf.WriteString("Hello ")
	buf.WriteString(name)
	buf.WriteString(": ")
	for i, it := range items {
		if i > 0 {
			buf.WriteString(", ")
		}
		buf.WriteString(it)
	}
	return buf.String()
}

func main() {
	fmt.Println(render("Asha", []string{"tea", "toast"}))
	fmt.Println(render("Ravi", []string{"coffee"}))
}`,
          tests: `package main

import (
	"bytes"
	"fmt"
	"strings"
	"sync"
	"testing"
)

func TestRenderSequential(t *testing.T) {
	if got := render("Asha", []string{"tea", "toast"}); got != "Hello Asha: tea, toast" {
		t.Fatalf("got %q", got)
	}
	if got := render("Ravi", []string{"coffee"}); got != "Hello Ravi: coffee" {
		t.Fatalf("second call got %q: the pooled buffer was not reset", got)
	}
}

func TestRenderConcurrent(t *testing.T) {
	var wg sync.WaitGroup
	errs := make(chan string, 64)
	for g := range 32 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			name := fmt.Sprintf("user%d", g)
			for range 50 {
				if got, want := render(name, []string{"x"}), "Hello "+name+": x"; got != want {
					errs <- got
					return
				}
			}
		}()
	}
	wg.Wait()
	close(errs)
	for e := range errs {
		t.Fatalf("corrupted output under concurrency: %q", e)
	}
}

func TestHugeBuffersAreNotPooled(t *testing.T) {
	big := []string{strings.Repeat("x", 1<<20)} // a 1 MiB response
	for range 4 {
		render("big", big)
	}
	for range 8 {
		buf := bufPool.Get().(*bytes.Buffer)
		if buf.Cap() > maxPooledCap {
			t.Fatalf("pool returned a %d-byte buffer; buffers over %d must be dropped", buf.Cap(), maxPooledCap)
		}
	}
}`,
          hints: [
            "Call `buf.Reset()` right after `Get`: it keeps the capacity but sets the length to 0.",
            "Replace the deferred `Put` with a small helper: `func putBuf(b *bytes.Buffer) { if b.Cap() > maxPooledCap { return }; bufPool.Put(b) }`.",
            "`buf.String()` copies the bytes, so it is safe to return its result after the buffer goes back to the pool. Returning `buf.Bytes()` would not be.",
          ],
          solution: `package main

import (
	"bytes"
	"fmt"
	"sync"
)

const maxPooledCap = 64 << 10 // 64 KiB

var bufPool = sync.Pool{New: func() any { return new(bytes.Buffer) }}

func getBuf() *bytes.Buffer {
	buf := bufPool.Get().(*bytes.Buffer)
	buf.Reset()
	return buf
}

// putBuf returns small buffers to the pool and lets the GC reclaim big ones.
func putBuf(buf *bytes.Buffer) {
	if buf.Cap() > maxPooledCap {
		return
	}
	bufPool.Put(buf)
}

// render returns "Hello <name>: a, b, c".
func render(name string, items []string) string {
	buf := getBuf()
	defer putBuf(buf)

	buf.WriteString("Hello ")
	buf.WriteString(name)
	buf.WriteString(": ")
	for i, it := range items {
		if i > 0 {
			buf.WriteString(", ")
		}
		buf.WriteString(it)
	}
	return buf.String()
}

func main() {
	fmt.Println(render("Asha", []string{"tea", "toast"}))
	fmt.Println(render("Ravi", []string{"coffee"}))
}`,
          explain: "Pools are per-P caches of objects that the GC may clear at any time; they cut allocation churn but never make an object's content trustworthy, hence `Reset` on every `Get`. Capping the size follows the same reasoning as `encoding/json` and `fmt`, which drop oversized buffers: one rare 1 MiB response must not turn into permanent memory held by every P. And `String()` copying is what makes returning after `Put` safe.",
        },
        {
          id: "zero-alloc-parse",
          title: "Zero-allocation CSV sum",
          task: "`sumCSV(\"10,20,30\")` returns 60. It is on a hot ingest path and `strings.Split` allocates a slice per call. Rewrite it to make zero allocations on valid input, keeping the behaviour: an empty line sums to 0, and any field that is not an integer (including an empty field) returns an error mentioning the field.",
          check: "test",
          starter: `package main

import (
	"fmt"
	"strconv"
	"strings"
)

func sumCSV(line string) (int, error) {
	if line == "" {
		return 0, nil
	}
	total := 0
	for _, field := range strings.Split(line, ",") {
		n, err := strconv.Atoi(field)
		if err != nil {
			return 0, fmt.Errorf("sumCSV: field %q: %w", field, err)
		}
		total += n
	}
	return total, nil
}

func main() {
	fmt.Println(sumCSV("10,20,30"))
}`,
          tests: `package main

import (
	"strings"
	"testing"
)

var sinkSum int

func TestSumCSV(t *testing.T) {
	ok := map[string]int{"": 0, "7": 7, "10,20,30": 60, "-5,5,100": 100}
	for in, want := range ok {
		got, err := sumCSV(in)
		if err != nil || got != want {
			t.Errorf("sumCSV(%q) = %d, %v; want %d", in, got, err, want)
		}
	}
	for _, in := range []string{"1,x,3", "1,,3", "4,", "abc"} {
		if _, err := sumCSV(in); err == nil {
			t.Errorf("sumCSV(%q) should fail", in)
		}
	}
	if _, err := sumCSV("1,oops"); err == nil || !strings.Contains(err.Error(), "oops") {
		t.Errorf("error should mention the bad field, got %v", err)
	}
}

func TestSumCSVZeroAllocs(t *testing.T) {
	line := "101,202,303,404,505,606,707,808"
	allocs := testing.AllocsPerRun(200, func() {
		n, err := sumCSV(line)
		if err != nil {
			panic(err)
		}
		sinkSum = n
	})
	if allocs != 0 {
		t.Fatalf("sumCSV made %.0f allocations per call on valid input, want 0", allocs)
	}
}`,
          hints: [
            "Walk the string instead of splitting it: `field, rest, found := strings.Cut(line, \",\")` returns sub-strings, which never allocate.",
            "Loop: parse `field`, add it, stop when `!found`, otherwise continue with `line = rest`.",
            "`strconv.Atoi` on a sub-string does not allocate on success. The error path may allocate, which is fine: errors are rare and not hot.",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
	"strings"
)

func sumCSV(line string) (int, error) {
	if line == "" {
		return 0, nil
	}
	total := 0
	for {
		field, rest, found := strings.Cut(line, ",")
		n, err := strconv.Atoi(field)
		if err != nil {
			return 0, fmt.Errorf("sumCSV: field %q: %w", field, err)
		}
		total += n
		if !found {
			return total, nil
		}
		line = rest
	}
}

func main() {
	fmt.Println(sumCSV("10,20,30"))
}`,
          explain: "Sub-strings share the original's bytes, so `strings.Cut` costs nothing but two words of stack per field. The `[]string` from `Split` has a size known only at run time, so it must go to the heap. Since Go 1.24 you could also write `for field := range strings.SplitSeq(line, \",\")`, an iterator that does not build a slice. Asserting `allocs == 0` in a test is how teams like Cloudflare and Uber keep hot paths from regressing silently.",
        },
      ],
      interview: [
        { q: "How do you find out why a value escapes to the heap, and when should you care?", a: "go build -gcflags='-m -m' prints each escape decision with the reason (returned pointer, interface conversion, captured by closure, unknown size). Care only when a profile shows mallocgc or GC as significant in a hot path; then fix the specific allocation and lock it in with a benchmark or AllocsPerRun test." },
        { q: "Your pod keeps getting OOM-killed at 1 GiB while the Go heap is only 400 MiB live. What do you do?", a: "With GOGC=100 the heap can grow to ~2× live before the next GC, plus stacks, runtime overhead and non-heap memory. Set GOMEMLIMIT to about 900MiB so the GC tightens near the limit, check for goroutine leaks (stack memory) and cgo/mmap usage, and use inuse_space heap profiles to see what is live. If the live heap really approaches the limit, the fix is less data in memory, not GC tuning." },
        { q: "When is sync.Pool the right tool?", a: "For short-lived, frequently allocated, same-shaped temporary objects (byte buffers, encoders, scratch slices) in measured hot paths. Not as a connection pool or cache: the GC may empty it at any time. Reset on Get, cap the size of what you Put back, and never keep references to a pooled object after Put." },
      ],
    },
  ],
};

export default level;
