// Go · Level 3 — Intermediate. Schema: see src/data/practice/index.js.
const level = {
  id: "intermediate",
  title: "Intermediate",
  summary: "Generics, closures and defer, testing, JSON and streaming I/O, and HTTP handlers you can test without a server.",
  lessons: [
    {
      id: "generics",
      title: "Generics",
      summary: "Write type-safe reusable functions and containers with type parameters and constraints, and know when plain code is better.",
      minutes: 35,
      theory: [
        { type: "p", text: "Since Go 1.18, functions and types can take type parameters in square brackets. `func Map[T, U any](xs []T, f func(T) U) []U` works for any element types, and the compiler checks every call: no `any` casting, no reflection." },
        { type: "code", label: "Type parameters and inference", code: "func Map[T, U any](xs []T, f func(T) U) []U {\n\tout := make([]U, 0, len(xs))\n\tfor _, x := range xs {\n\t\tout = append(out, f(x))\n\t}\n\treturn out\n}\n\nlengths := Map([]string{\"go\", \"rust\"}, func(s string) int { return len(s) }) // T, U inferred\nexplicit := Map[string, int](nil, nil)                                      // rarely needed" },
        { type: "h", text: "Constraints" },
        { type: "list", items: [
          "A constraint is an interface that limits which types a parameter accepts.",
          "`any`: every type, but you can only do what every type supports (assign, pass around).",
          "`comparable`: types that support `==` and `!=`, required for map keys and `Contains`-style functions.",
          "`cmp.Ordered`: types that support `<` and `>` (integers, floats, strings). Use it for `Max`, sorting and binary search.",
          "Custom union constraints: `type Number interface { ~int | ~int64 | ~float64 }`. The `~` means \"any type whose underlying type is\", so a `type Cents int64` qualifies.",
        ] },
        { type: "h", text: "Generic types" },
        { type: "code", label: "A generic container", code: "type Stack[T any] struct{ items []T }\n\nfunc (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }\n\nvar ints Stack[int]      // instantiate with a concrete type\nnames := &Stack[string]{}" },
        { type: "warn", text: "Methods cannot declare their own type parameters: `func (s *Stack[T]) Map[U any](...)` does not compile. Write a top-level function `MapStack[T, U any](s *Stack[T], ...)` instead." },
        { type: "h", text: "When NOT to use generics" },
        { type: "p", text: "If the behaviour differs per type, you want an interface, not a type parameter. If a function only ever calls methods on its argument (`w.Write(...)`), take the interface (`io.Writer`) directly. Reach for generics when you write the same algorithm or container for several element types: collections, `Map`/`Filter`, caches, result types, pools." },
        { type: "tip", text: "Check the standard library first: `slices` (`Sort`, `Contains`, `Index`, `Max`, `Reverse`, `Compact`) and `maps` (`Keys`, `Values`, `Clone`) already cover most everyday helpers, and the built-in `min` and `max` work on any ordered type." },
      ],
      example: {
        title: "Map, Filter, Reduce, a union constraint and a generic stack",
        code: `package main

import (
	"cmp"
	"fmt"
	"strings"
)

func Map[T, U any](xs []T, f func(T) U) []U {
	out := make([]U, 0, len(xs))
	for _, x := range xs {
		out = append(out, f(x))
	}
	return out
}

func Filter[T any](xs []T, keep func(T) bool) []T {
	var out []T
	for _, x := range xs {
		if keep(x) {
			out = append(out, x)
		}
	}
	return out
}

func Reduce[T, A any](xs []T, acc A, f func(A, T) A) A {
	for _, x := range xs {
		acc = f(acc, x)
	}
	return acc
}

func MaxOf[T cmp.Ordered](xs []T) (T, bool) {
	var best T
	if len(xs) == 0 {
		return best, false
	}
	best = xs[0]
	for _, x := range xs[1:] {
		if x > best {
			best = x
		}
	}
	return best, true
}

type Number interface {
	~int | ~int64 | ~float64
}

func Sum[T Number](xs []T) T {
	var total T
	for _, x := range xs {
		total += x
	}
	return total
}

type Cents int64 // underlying type int64, so it satisfies ~int64

type Stack[T any] struct{ items []T }

func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }
func (s *Stack[T]) Len() int { return len(s.items) }

func (s *Stack[T]) Pop() (T, bool) {
	var zero T
	if len(s.items) == 0 {
		return zero, false
	}
	v := s.items[len(s.items)-1]
	s.items = s.items[:len(s.items)-1]
	return v, true
}

func main() {
	nums := []int{1, 2, 3, 4, 5, 6}
	evens := Filter(nums, func(n int) bool { return n%2 == 0 })
	squares := Map(evens, func(n int) int { return n * n })
	labels := Map(squares, func(n int) string { return fmt.Sprintf("#%d", n) })
	fmt.Println(evens, squares, strings.Join(labels, ","))
	fmt.Println("reduce sum:", Reduce(nums, 0, func(acc, n int) int { return acc + n }))
	fmt.Println("sum of cents:", Sum([]Cents{150, 250}))

	word, _ := MaxOf([]string{"pear", "apple", "zebra"})
	num, _ := MaxOf([]float64{2.5, 9.1, 3})
	fmt.Println("max:", word, num)

	var s Stack[string]
	s.Push("a")
	s.Push("b")
	v, _ := s.Pop()
	fmt.Println("popped", v, "len", s.Len())
	_, ok := (&Stack[int]{}).Pop()
	fmt.Println("pop on empty ok:", ok)
}`,
        output: `[2 4 6] [4 16 36] #4,#16,#36
reduce sum: 21
sum of cents: 400
max: zebra 9.1
popped b len 1
pop on empty ok: false`,
        notes: [
          "`var zero T` is how you produce the zero value of an unknown type, for example to return alongside `false`.",
          "`Sum([]Cents{...})` works only because the constraint says `~int64`. With plain `int64` it would be rejected.",
        ],
      },
      challenges: [
        {
          id: "max-contains",
          title: "Your first generic functions",
          task: "Implement `MaxOf`, which returns the largest element and `false` for an empty slice, and `Contains`. Both must work for every type used in `main`.",
          starter: `package main

import (
	"cmp"
	"fmt"
)

// TODO: return the largest element, or the zero value and false if xs is empty.
func MaxOf[T cmp.Ordered](xs []T) (T, bool) {
	var zero T
	return zero, false
}

// TODO: report whether v is in xs.
func Contains[T comparable](xs []T, v T) bool {
	return false
}

func main() {
	if m, ok := MaxOf([]int{3, 9, 2}); ok {
		fmt.Println("max int:", m)
	}
	if m, ok := MaxOf([]string{"go", "rust", "c"}); ok {
		fmt.Println("max string:", m)
	}
	if _, ok := MaxOf([]float64{}); !ok {
		fmt.Println("empty: no max")
	}
	fmt.Println("contains 9:", Contains([]int{3, 9, 2}, 9))
	fmt.Println("contains java:", Contains([]string{"go", "rust"}, "java"))
}`,
          expected: `max int: 9
max string: rust
empty: no max
contains 9: true
contains java: false`,
          hints: [
            "Guard the empty case first, then start from `xs[0]` and compare with `>`, which `cmp.Ordered` allows.",
            "`Contains` needs `==`, which is exactly what `comparable` provides.",
          ],
          solution: `package main

import (
	"cmp"
	"fmt"
)

func MaxOf[T cmp.Ordered](xs []T) (T, bool) {
	var best T
	if len(xs) == 0 {
		return best, false
	}
	best = xs[0]
	for _, x := range xs[1:] {
		if x > best {
			best = x
		}
	}
	return best, true
}

func Contains[T comparable](xs []T, v T) bool {
	for _, x := range xs {
		if x == v {
			return true
		}
	}
	return false
}

func main() {
	if m, ok := MaxOf([]int{3, 9, 2}); ok {
		fmt.Println("max int:", m)
	}
	if m, ok := MaxOf([]string{"go", "rust", "c"}); ok {
		fmt.Println("max string:", m)
	}
	if _, ok := MaxOf([]float64{}); !ok {
		fmt.Println("empty: no max")
	}
	fmt.Println("contains 9:", Contains([]int{3, 9, 2}, 9))
	fmt.Println("contains java:", Contains([]string{"go", "rust"}, "java"))
}`,
          explain: "Try calling `MaxOf` with a slice of structs: the compiler rejects it because structs are not ordered. In production code reach for `slices.Max` and `slices.Contains`, which are exactly these functions (note `slices.Max` panics on an empty slice, which is why returning `(T, bool)` can be friendlier).",
        },
        {
          id: "map-filter-reduce",
          title: "Map, Filter, Reduce",
          task: "Implement the three classic higher-order functions generically, then use them in `main` (already written) to list the paid customers in upper case, total their orders, and map strings to their lengths.",
          starter: `package main

import (
	"fmt"
	"strings"
)

type Order struct {
	Customer string
	Amount   float64
	Paid     bool
}

// TODO: apply f to every element.
func Map[T, U any](xs []T, f func(T) U) []U {
	return nil
}

// TODO: keep the elements for which keep returns true.
func Filter[T any](xs []T, keep func(T) bool) []T {
	return nil
}

// TODO: fold the slice into a single value, starting from acc.
func Reduce[T, A any](xs []T, acc A, f func(A, T) A) A {
	return acc
}

func main() {
	orders := []Order{
		{Customer: "asha", Amount: 120.5, Paid: true},
		{Customer: "ravi", Amount: 80, Paid: false},
		{Customer: "meera", Amount: 99.5, Paid: true},
	}
	paid := Filter(orders, func(o Order) bool { return o.Paid })
	names := Map(paid, func(o Order) string { return strings.ToUpper(o.Customer) })
	total := Reduce(paid, 0.0, func(acc float64, o Order) float64 { return acc + o.Amount })
	fmt.Println(names)
	fmt.Printf("paid total: %.2f\\n", total)
	fmt.Println(Map([]string{"go", "generics"}, func(s string) int { return len(s) }))
}`,
          expected: `[ASHA MEERA]
paid total: 220.00
[2 8]`,
          hints: [
            "`Map`: pre-size with `make([]U, 0, len(xs))` and `append` `f(x)` for each element.",
            "`Reduce`: loop and reassign `acc = f(acc, x)`, then return `acc`.",
            "`0.0` (not `0`) is what makes `A` infer as `float64` in the `Reduce` call.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
)

type Order struct {
	Customer string
	Amount   float64
	Paid     bool
}

func Map[T, U any](xs []T, f func(T) U) []U {
	out := make([]U, 0, len(xs))
	for _, x := range xs {
		out = append(out, f(x))
	}
	return out
}

func Filter[T any](xs []T, keep func(T) bool) []T {
	var out []T
	for _, x := range xs {
		if keep(x) {
			out = append(out, x)
		}
	}
	return out
}

func Reduce[T, A any](xs []T, acc A, f func(A, T) A) A {
	for _, x := range xs {
		acc = f(acc, x)
	}
	return acc
}

func main() {
	orders := []Order{
		{Customer: "asha", Amount: 120.5, Paid: true},
		{Customer: "ravi", Amount: 80, Paid: false},
		{Customer: "meera", Amount: 99.5, Paid: true},
	}
	paid := Filter(orders, func(o Order) bool { return o.Paid })
	names := Map(paid, func(o Order) string { return strings.ToUpper(o.Customer) })
	total := Reduce(paid, 0.0, func(acc float64, o Order) float64 { return acc + o.Amount })
	fmt.Println(names)
	fmt.Printf("paid total: %.2f\\n", total)
	fmt.Println(Map([]string{"go", "generics"}, func(s string) int { return len(s) }))
}`,
          explain: "These helpers read nicely, but idiomatic Go often prefers a plain `for` loop: it is just as short, allocates once, and is easier to debug. Use generic helpers when they remove real duplication, not to write JavaScript in Go. Also note `float64` for money is only acceptable in an exercise; real billing code uses integer cents.",
        },
        {
          id: "generic-stack",
          title: "A generic stack, used twice",
          task: "Implement `Stack[T]` (`Push`, `Pop`, `Peek`, `Len`), then use a `Stack[rune]` to write `balanced`, which checks that brackets `()[]{}` are properly nested. `main` also uses a `Stack[string]` as an undo history.",
          starter: `package main

import "fmt"

type Stack[T any] struct {
	items []T
}

// TODO: implement Push, Pop, Peek and Len.
func (s *Stack[T]) Push(v T) {}

func (s *Stack[T]) Pop() (T, bool) {
	var zero T
	return zero, false
}

func (s *Stack[T]) Peek() (T, bool) {
	var zero T
	return zero, false
}

func (s *Stack[T]) Len() int { return 0 }

// TODO: use a Stack[rune] of opening brackets.
func balanced(s string) bool {
	return false
}

func main() {
	for _, in := range []string{"([]{})", "([)]", "((", "", "{[()()]}"} {
		fmt.Printf("%q balanced=%v\\n", in, balanced(in))
	}

	var undo Stack[string]
	undo.Push("type a")
	undo.Push("type b")
	undo.Push("delete")
	for range 2 {
		if op, ok := undo.Pop(); ok {
			fmt.Println("undo:", op)
		}
	}
	fmt.Println("remaining:", undo.Len())
}`,
          expected: `"([]{})" balanced=true
"([)]" balanced=false
"((" balanced=false
"" balanced=true
"{[()()]}" balanced=true
undo: delete
undo: type b
remaining: 1`,
          hints: [
            "Pop: read `s.items[len(s.items)-1]`, then reslice `s.items = s.items[:len(s.items)-1]`.",
            "In `balanced`, keep a map from closer to opener: `pairs := map[rune]rune{')': '(', ']': '[', '}': '{'}`.",
            "On a closer, `Pop` must succeed and return the matching opener. At the end, the stack must be empty.",
          ],
          solution: `package main

import "fmt"

type Stack[T any] struct {
	items []T
}

func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }

func (s *Stack[T]) Pop() (T, bool) {
	v, ok := s.Peek()
	if ok {
		s.items = s.items[:len(s.items)-1]
	}
	return v, ok
}

func (s *Stack[T]) Peek() (T, bool) {
	var zero T
	if len(s.items) == 0 {
		return zero, false
	}
	return s.items[len(s.items)-1], true
}

func (s *Stack[T]) Len() int { return len(s.items) }

var pairs = map[rune]rune{')': '(', ']': '[', '}': '{'}

func balanced(s string) bool {
	var open Stack[rune]
	for _, r := range s {
		switch r {
		case '(', '[', '{':
			open.Push(r)
		case ')', ']', '}':
			top, ok := open.Pop()
			if !ok || top != pairs[r] {
				return false
			}
		}
	}
	return open.Len() == 0
}

func main() {
	for _, in := range []string{"([]{})", "([)]", "((", "", "{[()()]}"} {
		fmt.Printf("%q balanced=%v\\n", in, balanced(in))
	}

	var undo Stack[string]
	undo.Push("type a")
	undo.Push("type b")
	undo.Push("delete")
	for range 2 {
		if op, ok := undo.Pop(); ok {
			fmt.Println("undo:", op)
		}
	}
	fmt.Println("remaining:", undo.Len())
}`,
          explain: "One implementation, two element types, full type safety: this is the sweet spot for generics. Reusing `Peek` inside `Pop` avoids duplicating the bounds check. For a stack holding pointers you would also clear the popped slot (`var zero T; s.items[len-1] = zero`) so the garbage collector can reclaim it.",
          leetcode: "valid-parentheses",
        },
        {
          id: "group-by",
          title: "GroupBy and a numeric constraint",
          task: "Implement `GroupBy`, which buckets elements by a key function, and `SumBy`, which totals any `Number` extracted from each element. `main` groups sales by region and strings by length.",
          starter: `package main

import (
	"fmt"
	"maps"
	"slices"
)

type Number interface {
	~int | ~int64 | ~float64
}

// TODO: bucket xs by key(x), preserving input order inside each bucket.
func GroupBy[T any, K comparable](xs []T, key func(T) K) map[K][]T {
	return nil
}

// TODO: add up val(x) for every element.
func SumBy[T any, N Number](xs []T, val func(T) N) N {
	var total N
	return total
}

type Cents int64

func (c Cents) String() string { return fmt.Sprintf("Rs %d.%02d", int64(c)/100, int64(c)%100) }

type Sale struct {
	Region string
	Amount Cents
}

func main() {
	sales := []Sale{
		{Region: "north", Amount: 1250},
		{Region: "south", Amount: 999},
		{Region: "north", Amount: 250},
		{Region: "west", Amount: 5000},
		{Region: "south", Amount: 1},
	}
	byRegion := GroupBy(sales, func(s Sale) string { return s.Region })
	for _, region := range slices.Sorted(maps.Keys(byRegion)) {
		group := byRegion[region]
		total := SumBy(group, func(s Sale) Cents { return s.Amount })
		fmt.Printf("%s: %d sales, %v\\n", region, len(group), total)
	}

	byLen := GroupBy([]string{"go", "js", "rust", "c"}, func(s string) int { return len(s) })
	fmt.Println(byLen)
}`,
          expected: `north: 2 sales, Rs 15.00
south: 2 sales, Rs 10.00
west: 1 sales, Rs 50.00
map[1:[c] 2:[go js] 4:[rust]]`,
          hints: [
            "`out := make(map[K][]T)` then `out[k] = append(out[k], x)`: appending to a missing key's nil slice just works.",
            "`SumBy` is a loop with `total += val(x)`. The `Number` constraint is what makes `+=` legal on `N`.",
            "`fmt.Println` prints maps with sorted keys, so the last line is deterministic.",
          ],
          solution: `package main

import (
	"fmt"
	"maps"
	"slices"
)

type Number interface {
	~int | ~int64 | ~float64
}

func GroupBy[T any, K comparable](xs []T, key func(T) K) map[K][]T {
	out := make(map[K][]T)
	for _, x := range xs {
		k := key(x)
		out[k] = append(out[k], x)
	}
	return out
}

func SumBy[T any, N Number](xs []T, val func(T) N) N {
	var total N
	for _, x := range xs {
		total += val(x)
	}
	return total
}

type Cents int64

func (c Cents) String() string { return fmt.Sprintf("Rs %d.%02d", int64(c)/100, int64(c)%100) }

type Sale struct {
	Region string
	Amount Cents
}

func main() {
	sales := []Sale{
		{Region: "north", Amount: 1250},
		{Region: "south", Amount: 999},
		{Region: "north", Amount: 250},
		{Region: "west", Amount: 5000},
		{Region: "south", Amount: 1},
	}
	byRegion := GroupBy(sales, func(s Sale) string { return s.Region })
	for _, region := range slices.Sorted(maps.Keys(byRegion)) {
		group := byRegion[region]
		total := SumBy(group, func(s Sale) Cents { return s.Amount })
		fmt.Printf("%s: %d sales, %v\\n", region, len(group), total)
	}

	byLen := GroupBy([]string{"go", "js", "rust", "c"}, func(s string) int { return len(s) })
	fmt.Println(byLen)
}`,
          explain: "`SumBy` returns a `Cents`, not an `int64`, so the result keeps its `String` method: the `~` in the constraint preserves your domain type end to end. Try deleting the `~` before `int64`: the call with `Cents` stops compiling. That difference between a type and its underlying type is a favourite generics interview question.",
        },
      ],
      interview: [
        { q: "What does ~ mean in a constraint like ~int64?", a: "It matches every type whose underlying type is int64, including named types like `type Cents int64`. Without ~ only int64 itself is allowed." },
        { q: "What is the difference between any and comparable?", a: "any allows every type but only operations all types support. comparable restricts to types supporting == and !=, which you need for map keys or equality checks." },
        { q: "When would you choose an interface over a type parameter?", a: "When behaviour differs per type (polymorphism) or the code only calls methods on the value. Generics fit when the same algorithm or container is repeated for different element types." },
      ],
    },
    {
      id: "closures-defer",
      title: "Closures, defer & recover",
      summary: "Functions that capture state, the per-iteration loop variable, how defer really evaluates, and turning panics into errors at a boundary.",
      minutes: 30,
      theory: [
        { type: "p", text: "Functions are values in Go. A function literal that refers to variables from its surrounding scope is a closure: it captures the variables themselves (by reference), not a snapshot, and keeps them alive as long as the closure lives." },
        { type: "code", label: "A closure owns its state", code: "func counter() func() int {\n\tn := 0\n\treturn func() int { n++; return n }\n}\n\nnext := counter()\nnext(); next() // 1, 2 — n lives on inside the closure" },
        { type: "h", text: "Loop variables since Go 1.22" },
        { type: "p", text: "Before Go 1.22, a `for` loop had one variable shared by every iteration, so closures and goroutines created in the loop all saw its final value. Since 1.22, each iteration gets a fresh variable (when `go.mod` says `go 1.22` or later), and that whole class of bug is gone. You will still see `v := v` in older code: it was the workaround." },
        { type: "h", text: "defer" },
        { type: "list", items: [
          "`defer f()` schedules `f` to run when the surrounding function returns, whether it returns normally or panics.",
          "Deferred calls run last-in, first-out: open A, open B, then B closes before A.",
          "Arguments to a deferred call are evaluated immediately: `defer fmt.Println(x)` prints the value `x` had at the `defer` line. A deferred closure reads variables when it runs.",
          "A deferred closure can read and change named result parameters. That is how you add context to, or set, the returned error.",
        ] },
        { type: "warn", text: "`defer` runs at function exit, not at the end of a loop iteration. Deferring `f.Close()` inside a loop over 10,000 files keeps all of them open until the function returns. Move the loop body into its own function." },
        { type: "h", text: "panic and recover" },
        { type: "p", text: "`recover()` stops a panic, but only when called directly inside a deferred function, in the same goroutine that panicked. The usual place is a boundary: an HTTP middleware or job runner that converts a panic into a 500 or a failed job so one bad request does not crash the process." },
        { type: "tip", text: "The `defer trace(\"name\")()` idiom calls `trace` immediately (printing \"enter\") and defers the function it returns (printing \"exit\"). Handy for quick timing and tracing." },
      ],
      example: {
        title: "Captured state, LIFO defers and a safe division",
        code: `package main

import "fmt"

func counter() func() int {
	n := 0
	return func() int {
		n++
		return n
	}
}

func deferOrder() {
	for i := 1; i <= 3; i++ {
		defer fmt.Println("deferred", i)
	}
	fmt.Println("body done")
}

func argEvaluation() {
	x := 1
	defer fmt.Println("defer saw x =", x)                 // argument evaluated now
	defer func() { fmt.Println("closure sees x =", x) }() // reads x when it runs
	x = 2
}

func safeDivide(a, b int) (q int, err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("recovered: %v", r)
		}
	}()
	return a / b, nil
}

func main() {
	next := counter()
	next()
	next()
	fmt.Println("counter:", next())

	var funcs []func() int
	for i := range 3 {
		funcs = append(funcs, func() int { return i * 10 })
	}
	var results []int
	for _, f := range funcs {
		results = append(results, f())
	}
	fmt.Println("per-iteration i:", results)

	deferOrder()
	argEvaluation()
	fmt.Println(safeDivide(10, 2))
	fmt.Println(safeDivide(1, 0))
}`,
        output: `counter: 3
per-iteration i: [0 10 20]
body done
deferred 3
deferred 2
deferred 1
closure sees x = 2
defer saw x = 1
5 <nil>
0 recovered: runtime error: integer divide by zero`,
        notes: [
          "Before Go 1.22 the second line would have printed `[30 30 30]`: every closure shared one `i`.",
          "`safeDivide` uses named results so the deferred closure can set `err` after the panic.",
        ],
      },
      challenges: [
        {
          id: "counter-factory",
          title: "Independent counters",
          task: "Implement `makeCounter(step)`, which returns an increment function and a reset function sharing the same private state. Two counters must not affect each other.",
          starter: `package main

import "fmt"

// TODO: return inc (adds step, returns the new value) and reset (back to 0).
func makeCounter(step int) (func() int, func()) {
	return func() int { return 0 }, func() {}
}

func main() {
	incA, resetA := makeCounter(1)
	incB, _ := makeCounter(10)
	incA()
	incA()
	fmt.Println("a:", incA(), "b:", incB())
	resetA()
	fmt.Println("a after reset:", incA(), "b:", incB())
}`,
          expected: `a: 3 b: 10
a after reset: 1 b: 20`,
          hints: [
            "Declare `n := 0` inside `makeCounter`. Both returned closures refer to the same `n`.",
            "`inc` is `func() int { n += step; return n }`, and `reset` is `func() { n = 0 }`.",
          ],
          solution: `package main

import "fmt"

func makeCounter(step int) (func() int, func()) {
	n := 0
	inc := func() int {
		n += step
		return n
	}
	reset := func() { n = 0 }
	return inc, reset
}

func main() {
	incA, resetA := makeCounter(1)
	incB, _ := makeCounter(10)
	incA()
	incA()
	fmt.Println("a:", incA(), "b:", incB())
	resetA()
	fmt.Println("a after reset:", incA(), "b:", incB())
}`,
          explain: "Each call to `makeCounter` creates a new `n`, so A and B are isolated. This is encapsulation without a struct, and it is how middleware and option functions carry configuration. Closures are not goroutine-safe by themselves: calling `incA` from several goroutines would need a mutex or an atomic.",
        },
        {
          id: "trace-cleanup",
          title: "Trace calls and clean up in order",
          task: "Implement `trace` for the `defer trace(name)()` idiom, then make `handle` close the three resources it opens with `defer`, so they close in reverse order of opening, before `exit handle` is printed.",
          starter: `package main

import "fmt"

// TODO: print "enter <name>" now and return a func that prints "exit <name>".
func trace(name string) func() {
	return func() {}
}

type resource struct{ name string }

func open(name string) *resource {
	fmt.Println("  open", name)
	return &resource{name: name}
}

func (r *resource) Close() { fmt.Println("  close", r.name) }

func loadUser() {
	defer trace("loadUser")()
	fmt.Println("  querying users")
}

func handle() {
	defer trace("handle")()
	loadUser()
	for _, name := range []string{"db", "cache", "file"} {
		r := open(name)
		_ = r // TODO: make sure r is closed when handle returns
	}
}

func main() {
	handle()
}`,
          expected: `enter handle
enter loadUser
  querying users
exit loadUser
  open db
  open cache
  open file
  close file
  close cache
  close db
exit handle`,
          hints: [
            "`trace` prints right away and returns `func() { fmt.Println(\"exit\", name) }`.",
            "Replace `_ = r` with `defer r.Close()`.",
            "Why does `exit handle` come last? It was the first defer registered in `handle`, so it runs last.",
          ],
          solution: `package main

import "fmt"

func trace(name string) func() {
	fmt.Println("enter", name)
	return func() { fmt.Println("exit", name) }
}

type resource struct{ name string }

func open(name string) *resource {
	fmt.Println("  open", name)
	return &resource{name: name}
}

func (r *resource) Close() { fmt.Println("  close", r.name) }

func loadUser() {
	defer trace("loadUser")()
	fmt.Println("  querying users")
}

func handle() {
	defer trace("handle")()
	loadUser()
	for _, name := range []string{"db", "cache", "file"} {
		r := open(name)
		defer r.Close()
	}
}

func main() {
	handle()
}`,
          explain: "LIFO order is exactly what cleanup needs: a resource opened later may depend on one opened earlier, so it must be released first. Deferring inside this loop is fine because there are three iterations; for an unbounded loop, extract the body into a function so each resource closes at the end of its iteration.",
        },
        {
          id: "memoize",
          title: "Memoise with a closure",
          task: "Implement `memo`, which wraps a `func(int) int` with a cache held in a closure. Wire it so the recursive `fib` goes through the cache, then confirm with the call counter that each value is computed once.",
          starter: `package main

import "fmt"

// TODO: return a function that caches fn's results by input.
func memo(fn func(int) int) func(int) int {
	return fn
}

func main() {
	calls := 0
	var fib func(int) int
	slowFib := func(n int) int {
		calls++
		if n < 2 {
			return n
		}
		return fib(n-1) + fib(n-2)
	}
	fib = memo(slowFib)

	for _, n := range []int{30, 30, 35} {
		v := fib(n)
		fmt.Printf("fib(%d) = %d, computed %d times\\n", n, v, calls)
	}
}`,
          expected: `fib(30) = 832040, computed 31 times
fib(30) = 832040, computed 31 times
fib(35) = 9227465, computed 36 times`,
          hints: [
            "Inside `memo`, create `cache := map[int]int{}` and return a closure over it.",
            "In the closure: `if v, ok := cache[n]; ok { return v }`, otherwise compute `v := fn(n)`, store it and return it.",
            "The recursion hits the cache because `slowFib` calls `fib`, the variable that now holds the memoised function, not itself.",
          ],
          solution: `package main

import "fmt"

func memo(fn func(int) int) func(int) int {
	cache := map[int]int{}
	return func(n int) int {
		if v, ok := cache[n]; ok {
			return v
		}
		v := fn(n)
		cache[n] = v
		return v
	}
}

func main() {
	calls := 0
	var fib func(int) int
	slowFib := func(n int) int {
		calls++
		if n < 2 {
			return n
		}
		return fib(n-1) + fib(n-2)
	}
	fib = memo(slowFib)

	for _, n := range []int{30, 30, 35} {
		v := fib(n)
		fmt.Printf("fib(%d) = %d, computed %d times\\n", n, v, calls)
	}
}`,
          explain: "Without the cache, `fib(30)` makes 1.6 million calls; with it, 31. Declaring `var fib` before assigning lets the closure refer to itself. The program reads `v := fib(n)` before printing `calls` on purpose: Go does not specify the order in which a plain variable and a function call in the same argument list are evaluated.",
          leetcode: "fibonacci-number",
        },
        {
          id: "safe-runner",
          title: "Recover at the boundary",
          task: "A worker runs jobs written by other teams, and some of them panic. Implement `safeRun` with a named error result and a deferred `recover`, so a panic becomes the error `job <name> panicked: <value>` and the worker keeps going. Ordinary errors pass through unchanged.",
          starter: `package main

import (
	"errors"
	"fmt"
)

type Job struct {
	Name string
	Run  func() error
}

// TODO: convert a panic inside j.Run into an error.
func safeRun(j Job) (err error) {
	return j.Run()
}

func main() {
	jobs := []Job{
		{Name: "send-email", Run: func() error { return nil }},
		{Name: "charge-card", Run: func() error { return errors.New("card declined") }},
		{Name: "bad-index", Run: func() error {
			var ids []int
			return fmt.Errorf("id %d", ids[3])
		}},
		{Name: "nil-map", Run: func() error {
			var seen map[string]int
			seen["x"]++
			return nil
		}},
		{Name: "invariant", Run: func() error { panic("negative stock") }},
	}
	for _, j := range jobs {
		if err := safeRun(j); err != nil {
			fmt.Printf("%s: FAIL %v\\n", j.Name, err)
			continue
		}
		fmt.Printf("%s: ok\\n", j.Name)
	}
	fmt.Println("worker still alive")
}`,
          expected: `send-email: ok
charge-card: FAIL card declined
bad-index: FAIL job bad-index panicked: runtime error: index out of range [3] with length 0
nil-map: FAIL job nil-map panicked: assignment to entry in nil map
invariant: FAIL job invariant panicked: negative stock
worker still alive`,
          hints: [
            "Start `safeRun` with `defer func() { if r := recover(); r != nil { ... } }()`.",
            "Inside, assign to the named result: `err = fmt.Errorf(\"job %s panicked: %v\", j.Name, r)`.",
            "`return j.Run()` stays as it is. When it panics, the deferred function still runs and overwrites `err`.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
)

type Job struct {
	Name string
	Run  func() error
}

func safeRun(j Job) (err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("job %s panicked: %v", j.Name, r)
		}
	}()
	return j.Run()
}

func main() {
	jobs := []Job{
		{Name: "send-email", Run: func() error { return nil }},
		{Name: "charge-card", Run: func() error { return errors.New("card declined") }},
		{Name: "bad-index", Run: func() error {
			var ids []int
			return fmt.Errorf("id %d", ids[3])
		}},
		{Name: "nil-map", Run: func() error {
			var seen map[string]int
			seen["x"]++
			return nil
		}},
		{Name: "invariant", Run: func() error { panic("negative stock") }},
	}
	for _, j := range jobs {
		if err := safeRun(j); err != nil {
			fmt.Printf("%s: FAIL %v\\n", j.Name, err)
			continue
		}
		fmt.Printf("%s: ok\\n", j.Name)
	}
	fmt.Println("worker still alive")
}`,
          explain: "This is the shape of every recovery middleware (`net/http` does it per connection, and Fiber and Gin ship `Recover()` middleware). Two limits interviewers probe: `recover` only works in the goroutine that panicked, so a job that spawns its own goroutine must protect it separately; and a recovered panic still signals a bug, so production code should log the stack (`debug.Stack()`) before moving on.",
        },
      ],
      interview: [
        { q: "What changed about loop variables in Go 1.22?", a: "Each iteration now gets its own copy of the loop variable, so closures and goroutines created inside the loop capture that iteration's value. Previously one variable was shared and reused, a common source of bugs." },
        { q: "When are a deferred call's arguments evaluated?", a: "Immediately, when the defer statement executes. Only the call itself is delayed. A deferred closure, by contrast, reads variables when it runs at function exit." },
        { q: "Can recover catch a panic from another goroutine?", a: "No. recover only stops a panic in the same goroutine, and only when called directly from a deferred function. An unrecovered panic in any goroutine crashes the whole program." },
      ],
    },
    {
      id: "testing",
      title: "Testing",
      summary: "Table-driven tests, subtests, helpers, testable examples and coverage: the testing style every Go codebase expects.",
      minutes: 35,
      theory: [
        { type: "p", text: "Go's test runner is built in. Tests live next to the code in files ending in `_test.go`, in the same package (so they can reach unexported names). A test is any `func TestXxx(t *testing.T)`, and `go test ./...` finds and runs them all. No framework is required." },
        { type: "h", text: "Table-driven tests with subtests" },
        { type: "code", label: "slug_test.go", code: "func TestSlugify(t *testing.T) {\n\ttests := []struct {\n\t\tname, in, want string\n\t}{\n\t\t{\"simple\", \"Hello World\", \"hello-world\"},\n\t\t{\"punctuation\", \"Hello, Go World!\", \"hello-go-world\"},\n\t\t{\"empty\", \"\", \"\"},\n\t}\n\tfor _, tc := range tests {\n\t\tt.Run(tc.name, func(t *testing.T) {\n\t\t\tif got := Slugify(tc.in); got != tc.want {\n\t\t\t\tt.Errorf(\"Slugify(%q) = %q, want %q\", tc.in, got, tc.want)\n\t\t\t}\n\t\t})\n\t}\n}" },
        { type: "list", items: [
          "Each row is one case. Adding a case is one line, which is why this is the dominant style in Go.",
          "`t.Run(name, fn)` makes a named subtest: failures show `TestSlugify/punctuation`, and `go test -run 'TestSlugify/punctuation'` reruns just that one.",
          "Write failure messages as `Func(input) = got, want expected`. Future you will thank you.",
        ] },
        { type: "h", text: "Errorf vs Fatalf, and helpers" },
        { type: "list", items: [
          "`t.Errorf` records a failure and keeps going, so you see every broken assertion in one run.",
          "`t.Fatalf` records a failure and stops the current test (or subtest) immediately. Use it when continuing makes no sense, such as an unexpected `err` before you inspect the result.",
          "Call `t.Helper()` first thing in an assertion helper so failures are reported at the caller's line, not inside the helper.",
          "`t.Cleanup(fn)` registers teardown; `t.TempDir()` gives a directory deleted after the test; `t.Parallel()` lets subtests run concurrently.",
        ] },
        { type: "h", text: "Testable examples" },
        { type: "code", label: "Examples are documentation that is checked", code: "func ExampleSlugify() {\n\tfmt.Println(Slugify(\"Go Is Fun\"))\n\t// Output: go-is-fun\n}" },
        { type: "p", text: "`go test` runs every `ExampleXxx` function and compares its stdout with the `// Output:` comment. They also appear in `go doc` and on pkg.go.dev, so your documentation cannot silently rot." },
        { type: "h", text: "Running and measuring" },
        { type: "list", items: [
          "`go test ./... -count=1` bypasses the test cache. `-v` prints every test name. `-run Regexp` filters.",
          "`go test -race ./...` enables the race detector. Run it in CI for any concurrent code.",
          "`go test -cover` prints coverage; `-coverprofile=c.out` then `go tool cover -html=c.out` shows covered lines in a browser.",
        ] },
        { type: "tip", text: "Make code testable by injecting dependencies through small interfaces: a `Clock` instead of calling `time.Now()` directly, a `UserStore` instead of a concrete `*sql.DB`. In the test, pass a fake. No mocking framework needed." },
      ],
      example: {
        title: "A table of cases, run by hand",
        code: `package main

import (
	"fmt"
	"strings"
	"unicode"
)

// Slugify turns a title into a URL slug: "Hello, Go World!" -> "hello-go-world".
func Slugify(s string) string {
	var b strings.Builder
	dash := false
	for _, r := range strings.ToLower(s) {
		switch {
		case unicode.IsLetter(r) || unicode.IsDigit(r):
			b.WriteRune(r)
			dash = false
		case !dash && b.Len() > 0:
			b.WriteByte('-')
			dash = true
		}
	}
	return strings.TrimSuffix(b.String(), "-")
}

// This loop is what go test does with the table in slug_test.go (see the theory).
func main() {
	tests := []struct {
		name, in, want string
	}{
		{"simple", "Hello World", "hello-world"},
		{"punctuation", "Hello, Go World!", "hello-go-world"},
		{"extra spaces", "  many   spaces  ", "many-spaces"},
		{"digits", "Go 1.24 release", "go-1-24-release"},
		{"empty", "", ""},
	}
	failed := 0
	for _, tc := range tests {
		got := Slugify(tc.in)
		status := "PASS"
		if got != tc.want {
			status = "FAIL"
			failed++
		}
		fmt.Printf("--- %s: %s (%q -> %q)\\n", status, tc.name, tc.in, got)
	}
	fmt.Println("failed:", failed)
}`,
        output: `--- PASS: simple ("Hello World" -> "hello-world")
--- PASS: punctuation ("Hello, Go World!" -> "hello-go-world")
--- PASS: extra spaces ("  many   spaces  " -> "many-spaces")
--- PASS: digits ("Go 1.24 release" -> "go-1-24-release")
--- PASS: empty ("" -> "")
failed: 0`,
        notes: [
          "In a real project, the table moves into `slug_test.go` and the `if got != tc.want` becomes `t.Errorf(...)` inside `t.Run`.",
          "The challenges below use real `_test.go` files: save both files in one folder and run `go test ./...`.",
        ],
      },
      challenges: [
        {
          id: "make-tests-pass",
          title: "Make the table pass",
          check: "test",
          task: "You are given `main_test.go`. Save it next to `main.go`, run `go test ./...`, read the failures, and implement `IsPalindrome` until every subtest passes. Ignore case and anything that is not a letter or digit, and handle non-ASCII text correctly.",
          starter: `package main

import "fmt"

// IsPalindrome reports whether s reads the same backwards, ignoring case and
// any character that is not a letter or digit.
// TODO: implement.
func IsPalindrome(s string) bool {
	return false
}

func main() {
	fmt.Println(IsPalindrome("racecar"))
}`,
          tests: `package main

import "testing"

func TestIsPalindrome(t *testing.T) {
	tests := []struct {
		name string
		in   string
		want bool
	}{
		{"empty", "", true},
		{"single letter", "a", true},
		{"simple", "racecar", true},
		{"mixed case", "Level", true},
		{"phrase", "A man, a plan, a canal: Panama", true},
		{"not a palindrome", "golang", false},
		{"multi-byte runes", "été", true},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := IsPalindrome(tc.in); got != tc.want {
				t.Errorf("IsPalindrome(%q) = %v, want %v", tc.in, got, tc.want)
			}
		})
	}
}`,
          hints: [
            "First build a cleaned `[]rune`: loop `for _, r := range s`, keep `unicode.IsLetter(r) || unicode.IsDigit(r)`, store `unicode.ToLower(r)`.",
            "Then use two indexes, `i` from the start and `j` from the end, moving inwards and comparing.",
            "Why `[]rune` and not bytes? `é` is two bytes in UTF-8, and reversing bytes splits it. Run `go test -run 'TestIsPalindrome/multi'` to focus on that case.",
          ],
          solution: `package main

import (
	"fmt"
	"unicode"
)

// IsPalindrome reports whether s reads the same backwards, ignoring case and
// any character that is not a letter or digit.
func IsPalindrome(s string) bool {
	var clean []rune
	for _, r := range s {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			clean = append(clean, unicode.ToLower(r))
		}
	}
	for i, j := 0, len(clean)-1; i < j; i, j = i+1, j-1 {
		if clean[i] != clean[j] {
			return false
		}
	}
	return true
}

func main() {
	fmt.Println(IsPalindrome("racecar"))
}`,
          explain: "Reading the test table first is a good habit: it is the specification. `range` over a string yields runes, so the multi-byte case works for free once you compare runes instead of bytes. The two-pointer scan is O(n) time; building `clean` costs O(n) space, which you could avoid by skipping characters in place.",
          leetcode: "valid-palindrome",
        },
        {
          id: "write-table-test",
          title: "Write the test that finds the bug",
          check: "test",
          task: "`Discount` has two bugs at its boundaries. Write `main_test.go` with a table-driven `TestDiscount` using `t.Run` that covers: below 1000, exactly 1000, between, exactly 5000, above 5000, zero and a negative total. Watch it fail, then fix `Discount`.",
          starter: `package main

import "fmt"

// Discount returns the amount to pay after discount:
//   - totals of 1000 or more get 10% off
//   - totals of 5000 or more get 20% off
//   - a negative total is invalid and returns 0
func Discount(total int) int {
	switch {
	case total > 5000:
		return total * 80 / 100
	case total > 1000:
		return total * 90 / 100
	default:
		return total
	}
}

func main() {
	fmt.Println(Discount(1000))
}`,
          hints: [
            "Start the file with `package main` and `import \"testing\"`, then `func TestDiscount(t *testing.T)`.",
            "Your table: `[]struct{ name string; total, want int }`. Expected values: 999→999, 1000→900, 2000→1800, 5000→4000, 10000→8000, 0→0, -50→0.",
            "The fixes: `>` should be `>=` in both cases, and add a `case total < 0: return 0` first.",
          ],
          solution: `package main

import "fmt"

const (
	smallDiscountFrom = 1000
	bigDiscountFrom   = 5000
)

// Discount returns the amount to pay after discount:
//   - totals of 1000 or more get 10% off
//   - totals of 5000 or more get 20% off
//   - a negative total is invalid and returns 0
func Discount(total int) int {
	switch {
	case total < 0:
		return 0
	case total >= bigDiscountFrom:
		return total * 80 / 100
	case total >= smallDiscountFrom:
		return total * 90 / 100
	default:
		return total
	}
}

func main() {
	fmt.Println(Discount(1000))
}`,
          solutionTest: `package main

import "testing"

func TestDiscount(t *testing.T) {
	tests := []struct {
		name  string
		total int
		want  int
	}{
		{"below first threshold", 999, 999},
		{"exactly 1000", 1000, 900},
		{"between thresholds", 2000, 1800},
		{"exactly 5000", 5000, 4000},
		{"above 5000", 10000, 8000},
		{"zero", 0, 0},
		{"negative is invalid", -50, 0},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := Discount(tc.total); got != tc.want {
				t.Errorf("Discount(%d) = %d, want %d", tc.total, got, tc.want)
			}
		})
	}
}`,
          explain: "Off-by-one errors live at boundaries, so test exactly at each threshold and one step either side, plus zero and an invalid value. The starter's own `main` prints `1000` without complaint: only a test that encodes the rule catches it. Run `go test -cover` afterwards and you should see 100% of `Discount` covered.",
        },
        {
          id: "helper-fatal",
          title: "Satisfy a test with helpers and Fatalf",
          check: "test",
          task: "Implement `ParseKV`, which parses `\"host=db.local; port=5432\"` into a map. Pairs are separated by `;`, keys and values are trimmed, values may contain `=`, empty segments are ignored, and a segment without `=` or with an empty key is an error. Read the provided test to see how `t.Helper` and `t.Fatalf` are used.",
          starter: `package main

import "fmt"

// ParseKV parses "k1=v1; k2=v2" into a map.
// TODO: implement.
func ParseKV(s string) (map[string]string, error) {
	return nil, nil
}

func main() {
	fmt.Println(ParseKV("host=db.local; port=5432"))
}`,
          tests: `package main

import "testing"

func assertMap(t *testing.T, got, want map[string]string) {
	t.Helper()
	if len(got) != len(want) {
		t.Fatalf("got %d keys %v, want %d keys %v", len(got), got, len(want), want)
	}
	for k, v := range want {
		if got[k] != v {
			t.Errorf("key %q = %q, want %q", k, got[k], v)
		}
	}
}

func TestParseKV(t *testing.T) {
	t.Run("valid", func(t *testing.T) {
		got, err := ParseKV("host=db.local; port=5432 ;user = app; token=a=b")
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		assertMap(t, got, map[string]string{"host": "db.local", "port": "5432", "user": "app", "token": "a=b"})
	})

	t.Run("empty input", func(t *testing.T) {
		got, err := ParseKV("")
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got == nil {
			t.Fatal("want an empty, non-nil map")
		}
		assertMap(t, got, map[string]string{})
	})

	t.Run("trailing separator", func(t *testing.T) {
		got, err := ParseKV("a=1;")
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		assertMap(t, got, map[string]string{"a": "1"})
	})

	t.Run("invalid input", func(t *testing.T) {
		for _, in := range []string{"novalue", "=x", "a=1;oops"} {
			if _, err := ParseKV(in); err == nil {
				t.Errorf("ParseKV(%q): expected an error, got nil", in)
			}
		}
	})
}`,
          hints: [
            "Split with `strings.Split(s, \";\")`, trim each part with `strings.TrimSpace`, and `continue` on empty parts.",
            "`key, value, ok := strings.Cut(part, \"=\")` splits on the first `=` only, so `token=a=b` keeps `a=b` as the value.",
            "Initialise the map with `make` before the loop so empty input returns an empty, non-nil map. Errors look like `fmt.Errorf(\"invalid pair %q\", part)`.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
)

// ParseKV parses "k1=v1; k2=v2" into a map.
func ParseKV(s string) (map[string]string, error) {
	out := make(map[string]string)
	for _, part := range strings.Split(s, ";") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		key, value, ok := strings.Cut(part, "=")
		key = strings.TrimSpace(key)
		if !ok || key == "" {
			return nil, fmt.Errorf("invalid pair %q", part)
		}
		out[key] = strings.TrimSpace(value)
	}
	return out, nil
}

func main() {
	fmt.Println(ParseKV("host=db.local; port=5432"))
}`,
          explain: "In the test, a wrong key count triggers `t.Fatalf` because comparing individual keys would only add noise, while individual wrong values use `t.Errorf` so you see all of them. Thanks to `t.Helper()`, failures point at the `assertMap(...)` line in each subtest rather than inside the helper.",
        },
        {
          id: "fake-clock",
          title: "Test time-dependent code with a fake",
          check: "test",
          task: "`Greeter` depends on a `Clock` interface instead of calling `time.Now()` directly. Implement `Greet`: `Good morning` before 12:00, `Good afternoon` before 18:00, otherwise `Good evening`, followed by `, <name>` (use `stranger` for an empty name). The test injects a fake clock and also contains a testable example.",
          starter: `package main

import (
	"fmt"
	"time"
)

type Clock interface {
	Now() time.Time
}

type systemClock struct{}

func (systemClock) Now() time.Time { return time.Now() }

type Greeter struct {
	clock Clock
}

func NewGreeter(c Clock) *Greeter {
	return &Greeter{clock: c}
}

// Greet picks a greeting from the current hour.
// TODO: implement.
func (g *Greeter) Greet(name string) string {
	return ""
}

func main() {
	fmt.Println(NewGreeter(systemClock{}).Greet("Asha"))
}`,
          tests: `package main

import (
	"fmt"
	"testing"
	"time"
)

type fakeClock struct{ now time.Time }

func (f fakeClock) Now() time.Time { return f.now }

func at(hour, minute int) fakeClock {
	return fakeClock{now: time.Date(2026, time.January, 15, hour, minute, 0, 0, time.UTC)}
}

func TestGreet(t *testing.T) {
	tests := []struct {
		name  string
		clock fakeClock
		who   string
		want  string
	}{
		{"morning", at(9, 0), "Asha", "Good morning, Asha"},
		{"just before noon", at(11, 59), "Asha", "Good morning, Asha"},
		{"noon", at(12, 0), "Ravi", "Good afternoon, Ravi"},
		{"just before six", at(17, 59), "Ravi", "Good afternoon, Ravi"},
		{"six pm", at(18, 0), "Meera", "Good evening, Meera"},
		{"midnight", at(0, 0), "Kiran", "Good morning, Kiran"},
		{"no name", at(9, 0), "", "Good morning, stranger"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := NewGreeter(tc.clock).Greet(tc.who); got != tc.want {
				t.Errorf("Greet(%q) at %s = %q, want %q", tc.who, tc.clock.now.Format("15:04"), got, tc.want)
			}
		})
	}
}

func ExampleGreeter_Greet() {
	g := NewGreeter(at(20, 30))
	fmt.Println(g.Greet("Arvind"))
	// Output: Good evening, Arvind
}`,
          hints: [
            "Read the hour with `g.clock.Now().Hour()`, never `time.Now()`: the whole point is that the test controls the time.",
            "A tagless `switch { case h < noon: ... case h < sixPM: ... default: ... }` with named constants for 12 and 18.",
            "Default the name first: `if name == \"\" { name = \"stranger\" }`.",
          ],
          solution: `package main

import (
	"fmt"
	"time"
)

const (
	noonHour    = 12
	eveningHour = 18
)

type Clock interface {
	Now() time.Time
}

type systemClock struct{}

func (systemClock) Now() time.Time { return time.Now() }

type Greeter struct {
	clock Clock
}

func NewGreeter(c Clock) *Greeter {
	return &Greeter{clock: c}
}

// Greet picks a greeting from the current hour.
func (g *Greeter) Greet(name string) string {
	if name == "" {
		name = "stranger"
	}
	var part string
	switch h := g.clock.Now().Hour(); {
	case h < noonHour:
		part = "Good morning"
	case h < eveningHour:
		part = "Good afternoon"
	default:
		part = "Good evening"
	}
	return part + ", " + name
}

func main() {
	fmt.Println(NewGreeter(systemClock{}).Greet("Asha"))
}`,
          explain: "Dependency injection through a one-method interface makes time-, network- and database-dependent code deterministic in tests, without a mocking library. The production code uses `systemClock`; the test uses `fakeClock`. The `ExampleGreeter_Greet` function is run by `go test` too: if its printed output ever drifts from the `// Output:` comment, the test fails.",
        },
      ],
      interview: [
        { q: "What is a table-driven test and why is it idiomatic?", a: "A slice of test cases (inputs plus expected outputs) iterated in one loop, usually with t.Run per case. Adding cases is cheap, failures are named, and individual cases can be rerun with -run." },
        { q: "t.Errorf vs t.Fatalf?", a: "Errorf marks the test failed and continues, so you see all failures. Fatalf marks it failed and stops that test immediately, for when later checks would be meaningless (e.g. after an unexpected error)." },
        { q: "How do you test code that calls time.Now() or an external API?", a: "Inject the dependency through a small interface (Clock, HTTP client, store) and pass a fake in tests. For HTTP clients, net/http/httptest can also stand up a local test server." },
      ],
    },
    {
      id: "json-io",
      title: "JSON & streaming I/O",
      summary: "Encode and decode JSON with struct tags and custom marshalers, and process data as streams with io.Reader, json.Decoder and bufio.Scanner.",
      minutes: 35,
      theory: [
        { type: "p", text: "`encoding/json` maps Go values to JSON using reflection. Only exported fields are encoded; struct tags control names and behaviour. `json.Marshal(v)` returns `[]byte`; `json.Unmarshal(data, &v)` fills a value through a pointer." },
        { type: "code", label: "Struct tags", code: "type User struct {\n\tID       int      `json:\"id\"`\n\tEmail    string   `json:\"email,omitempty\"` // dropped when \"\"\n\tPassword string   `json:\"-\"`               // never encoded or decoded\n\tTags     []string `json:\"tags,omitempty\"`  // dropped when nil or empty\n\tinternal string   // unexported: invisible to encoding/json\n}" },
        { type: "list", items: [
          "`omitempty` drops zero values (`0`, `\"\"`, `false`, nil, empty slice or map). It does not drop a zero struct; Go 1.24 added `omitzero` for that, and for `time.Time`.",
          "Unknown JSON keys are silently ignored by default. Use a `json.Decoder` with `DisallowUnknownFields()` for strict config and API input.",
          "Decoding into `any` produces `map[string]any`, `[]any` and `float64` for every number. Prefer concrete structs.",
          "A nil slice encodes as `null`, an empty slice as `[]`. API clients usually want `[]`.",
        ] },
        { type: "h", text: "Custom encoding" },
        { type: "p", text: "Implement `MarshalJSON() ([]byte, error)` on a type to control its JSON form, and `UnmarshalJSON([]byte) error` on its pointer to parse it back. Typical uses are money as a decimal string, enums as names, and custom date formats." },
        { type: "h", text: "Streams: io.Reader and io.Writer" },
        { type: "p", text: "Files, HTTP bodies, network connections and `strings.NewReader` are all `io.Reader`s, so code written against the interface handles all of them without loading everything into memory. `json.NewDecoder(r)` reads JSON values one after another from a stream (perfect for NDJSON logs), and `json.NewEncoder(w)` writes to any writer." },
        { type: "code", label: "Readers compose", code: "f, err := os.Open(\"events.log.gz\")\nif err != nil { return err }\ndefer f.Close()\nzr, err := gzip.NewReader(f)                 // decompress...\nif err != nil { return err }\nsc := bufio.NewScanner(io.LimitReader(zr, 10<<20)) // ...cap at 10 MiB, split into lines" },
        { type: "warn", text: "`bufio.Scanner` has a default maximum token size of 64 KiB. A longer line stops the scan, and `sc.Err()` returns `bufio.ErrTooLong`. Always check `sc.Err()` after the loop, and call `sc.Buffer(...)` for long lines." },
        { type: "tip", text: "For HTTP handlers, decode the body with `json.NewDecoder(r.Body)` rather than `io.ReadAll` + `Unmarshal`, and wrap the body with `http.MaxBytesReader` so a client cannot send you a gigabyte." },
      ],
      example: {
        title: "Tags, decoding, streaming and composition",
        code: `package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
)

type User struct {
	ID       int      \`json:"id"\`
	Name     string   \`json:"name"\`
	Email    string   \`json:"email,omitempty"\`
	Password string   \`json:"-"\`
	Tags     []string \`json:"tags,omitempty"\`
}

func main() {
	b, err := json.Marshal(User{ID: 1, Name: "Asha", Password: "secret"})
	if err != nil {
		fmt.Println("marshal:", err)
		return
	}
	fmt.Println(string(b))

	var in User
	raw := \`{"id":2,"name":"Ravi","tags":["go","sql"],"unknown":true}\`
	if err := json.Unmarshal([]byte(raw), &in); err != nil {
		fmt.Println("unmarshal:", err)
		return
	}
	fmt.Printf("%+v\\n", in)

	stream := \`{"id":3,"name":"Meera"}
{"id":4,"name":"Kiran"}\`
	dec := json.NewDecoder(strings.NewReader(stream))
	for {
		var u User
		err := dec.Decode(&u)
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			fmt.Println("decode:", err)
			return
		}
		fmt.Println("streamed:", u.ID, u.Name)
	}

	sc := bufio.NewScanner(strings.NewReader("alpha\\nbeta\\ngamma"))
	for n := 1; sc.Scan(); n++ {
		fmt.Printf("line %d: %s\\n", n, sc.Text())
	}
	if err := sc.Err(); err != nil {
		fmt.Println("scan:", err)
	}

	var sb strings.Builder
	copied, err := io.Copy(&sb, io.LimitReader(strings.NewReader("streams compose"), 7))
	if err != nil {
		fmt.Println("copy:", err)
		return
	}
	fmt.Println(copied, sb.String())
}`,
        output: `{"id":1,"name":"Asha"}
{ID:2 Name:Ravi Email: Password: Tags:[go sql]}
streamed: 3 Meera
streamed: 4 Kiran
line 1: alpha
line 2: beta
line 3: gamma
7 streams`,
        notes: [
          "The password never reaches the JSON thanks to `json:\"-\"`, and the empty email and tags are omitted.",
          "The unknown key in `raw` was ignored silently. The strict-config challenge shows how to reject it.",
          "`io.Copy` reads from a `LimitReader` wrapped around a `strings.Reader`: three small pieces snapped together.",
        ],
      },
      challenges: [
        {
          id: "json-tags",
          title: "Shape the JSON with tags",
          task: "Add struct tags so `Product` encodes with snake_case keys, drops `DiscountPct` and `Tags` when empty, and never exposes `InternalNote`. Decoding the third product must also work with those keys.",
          starter: `package main

import (
	"encoding/json"
	"fmt"
)

// TODO: add json tags: id, name, price_cents, discount_pct (omit when 0),
// internal note never serialised, tags (omit when empty).
type Product struct {
	ID           int
	Name         string
	PriceCents   int
	DiscountPct  int
	InternalNote string
	Tags         []string
}

func main() {
	products := []Product{
		{ID: 1, Name: "Keyboard", PriceCents: 4999, InternalNote: "supplier: acme", Tags: []string{"hardware"}},
		{ID: 2, Name: "E-book", PriceCents: 999, DiscountPct: 10},
	}
	for _, p := range products {
		b, err := json.Marshal(p)
		if err != nil {
			fmt.Println("marshal:", err)
			return
		}
		fmt.Println(string(b))
	}

	var p Product
	if err := json.Unmarshal([]byte(\`{"id":3,"name":"Mouse","price_cents":1500}\`), &p); err != nil {
		fmt.Println("unmarshal:", err)
		return
	}
	fmt.Printf("%+v\\n", p)
}`,
          expected: `{"id":1,"name":"Keyboard","price_cents":4999,"tags":["hardware"]}
{"id":2,"name":"E-book","price_cents":999,"discount_pct":10}
{ID:3 Name:Mouse PriceCents:1500 DiscountPct:0 InternalNote: Tags:[]}`,
          hints: [
            "Tags go after the type in backticks: `PriceCents int \\`json:\"price_cents\"\\``.",
            "`json:\"discount_pct,omitempty\"` and `json:\"tags,omitempty\"`.",
            "`json:\"-\"` hides `InternalNote` completely.",
          ],
          solution: `package main

import (
	"encoding/json"
	"fmt"
)

type Product struct {
	ID           int      \`json:"id"\`
	Name         string   \`json:"name"\`
	PriceCents   int      \`json:"price_cents"\`
	DiscountPct  int      \`json:"discount_pct,omitempty"\`
	InternalNote string   \`json:"-"\`
	Tags         []string \`json:"tags,omitempty"\`
}

func main() {
	products := []Product{
		{ID: 1, Name: "Keyboard", PriceCents: 4999, InternalNote: "supplier: acme", Tags: []string{"hardware"}},
		{ID: 2, Name: "E-book", PriceCents: 999, DiscountPct: 10},
	}
	for _, p := range products {
		b, err := json.Marshal(p)
		if err != nil {
			fmt.Println("marshal:", err)
			return
		}
		fmt.Println(string(b))
	}

	var p Product
	if err := json.Unmarshal([]byte(\`{"id":3,"name":"Mouse","price_cents":1500}\`), &p); err != nil {
		fmt.Println("unmarshal:", err)
		return
	}
	fmt.Printf("%+v\\n", p)
}`,
          explain: "Without tags, Go uses the field names as keys (`PriceCents`) and leaks everything exported, including the internal note. Decoding matches keys case-insensitively as a fallback, but relying on that is fragile: always tag API types explicitly. Be careful with `omitempty` on numbers whose zero is meaningful, such as a price of 0.",
        },
        {
          id: "strict-config",
          title: "Load config strictly, with defaults",
          task: "Implement `loadConfig(r io.Reader)`: start from defaults (`addr` `:8080`, `max_conns` 10), decode with `DisallowUnknownFields` so typos fail loudly, require `db.dsn`, and wrap every failure as `load config: ...`. `main` already reports type errors using `errors.As`.",
          starter: `package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
)

type DBConfig struct {
	DSN      string \`json:"dsn"\`
	MaxConns int    \`json:"max_conns"\`
}

type Config struct {
	Addr  string   \`json:"addr"\`
	DB    DBConfig \`json:"db"\`
	Debug bool     \`json:"debug"\`
}

// TODO: defaults, strict decoding, validation and error wrapping.
func loadConfig(r io.Reader) (Config, error) {
	var cfg Config
	_ = r
	return cfg, nil
}

func main() {
	inputs := []string{
		\`{"db":{"dsn":"postgres://app@db/billing"}}\`,
		\`{"addr":":9090","db":{"dsn":"postgres://app@db/billing","max_conns":50},"debug":true}\`,
		\`{"adr":":9090","db":{"dsn":"postgres://app@db/billing"}}\`,
		\`{"addr":":9090"}\`,
		\`{"addr":9090,"db":{"dsn":"x"}}\`,
	}
	for i, in := range inputs {
		cfg, err := loadConfig(strings.NewReader(in))
		var typeErr *json.UnmarshalTypeError
		switch {
		case errors.As(err, &typeErr):
			fmt.Printf("#%d wrong type for %q: want %s\\n", i, typeErr.Field, typeErr.Type)
		case err != nil:
			fmt.Printf("#%d %v\\n", i, err)
		default:
			fmt.Printf("#%d %+v\\n", i, cfg)
		}
	}
}`,
          expected: `#0 {Addr::8080 DB:{DSN:postgres://app@db/billing MaxConns:10} Debug:false}
#1 {Addr::9090 DB:{DSN:postgres://app@db/billing MaxConns:50} Debug:true}
#2 load config: json: unknown field "adr"
#3 load config: db.dsn is required
#4 wrong type for "addr": want string`,
          hints: [
            "Initialise `cfg := Config{Addr: \":8080\", DB: DBConfig{MaxConns: 10}}` before decoding: JSON only overwrites the keys that are present.",
            "`dec := json.NewDecoder(r); dec.DisallowUnknownFields(); if err := dec.Decode(&cfg); err != nil { return Config{}, fmt.Errorf(\"load config: %w\", err) }`.",
            "Wrapping with `%w` is what lets `errors.As` in `main` still find the `*json.UnmarshalTypeError`.",
          ],
          solution: `package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
)

const (
	defaultAddr     = ":8080"
	defaultMaxConns = 10
)

var errNoDSN = errors.New("db.dsn is required")

type DBConfig struct {
	DSN      string \`json:"dsn"\`
	MaxConns int    \`json:"max_conns"\`
}

type Config struct {
	Addr  string   \`json:"addr"\`
	DB    DBConfig \`json:"db"\`
	Debug bool     \`json:"debug"\`
}

func loadConfig(r io.Reader) (Config, error) {
	cfg := Config{Addr: defaultAddr, DB: DBConfig{MaxConns: defaultMaxConns}}
	dec := json.NewDecoder(r)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&cfg); err != nil {
		return Config{}, fmt.Errorf("load config: %w", err)
	}
	if cfg.DB.DSN == "" {
		return Config{}, fmt.Errorf("load config: %w", errNoDSN)
	}
	return cfg, nil
}

func main() {
	inputs := []string{
		\`{"db":{"dsn":"postgres://app@db/billing"}}\`,
		\`{"addr":":9090","db":{"dsn":"postgres://app@db/billing","max_conns":50},"debug":true}\`,
		\`{"adr":":9090","db":{"dsn":"postgres://app@db/billing"}}\`,
		\`{"addr":":9090"}\`,
		\`{"addr":9090,"db":{"dsn":"x"}}\`,
	}
	for i, in := range inputs {
		cfg, err := loadConfig(strings.NewReader(in))
		var typeErr *json.UnmarshalTypeError
		switch {
		case errors.As(err, &typeErr):
			fmt.Printf("#%d wrong type for %q: want %s\\n", i, typeErr.Field, typeErr.Type)
		case err != nil:
			fmt.Printf("#%d %v\\n", i, err)
		default:
			fmt.Printf("#%d %+v\\n", i, cfg)
		}
	}
}`,
          explain: "Pre-filling defaults and decoding over them is the simplest defaults strategy in Go. Taking an `io.Reader` means the same function loads from a file (`os.Open`), an embedded asset, or a string in tests. Without `DisallowUnknownFields`, the `adr` typo would silently run your service on the default port, the kind of bug that only shows up in production.",
        },
        {
          id: "custom-marshal",
          title: "Custom MarshalJSON and UnmarshalJSON",
          task: "Make `Money` (integer paise) encode as a decimal string like `\"1250.50\"`, and make `Status` encode as its name and decode from it, rejecting unknown names with `unknown status \"lost\"`.",
          starter: `package main

import (
	"encoding/json"
	"fmt"
)

type Money int64 // amount in paise

type Status int

const (
	StatusPending Status = iota
	StatusPaid
	StatusRefunded
)

var statusNames = []string{"pending", "paid", "refunded"}

// TODO: func (m Money) MarshalJSON() ([]byte, error)
// TODO: func (s Status) MarshalJSON() ([]byte, error)
// TODO: func (s *Status) UnmarshalJSON(b []byte) error

type Invoice struct {
	ID     string \`json:"id"\`
	Total  Money  \`json:"total"\`
	Status Status \`json:"status"\`
}

func main() {
	b, err := json.Marshal(Invoice{ID: "INV-1", Total: 125050, Status: StatusPaid})
	if err != nil {
		fmt.Println("marshal:", err)
		return
	}
	fmt.Println(string(b))

	for _, raw := range []string{
		\`{"id":"INV-2","status":"refunded"}\`,
		\`{"id":"INV-3","status":"lost"}\`,
	} {
		var inv Invoice
		if err := json.Unmarshal([]byte(raw), &inv); err != nil {
			fmt.Println("error:", err)
			continue
		}
		fmt.Printf("%s is %s (%d)\\n", inv.ID, statusNames[inv.Status], inv.Status)
	}
}`,
          expected: `{"id":"INV-1","total":"1250.50","status":"paid"}
INV-2 is refunded (2)
error: unknown status "lost"`,
          hints: [
            "Let `json.Marshal` do the quoting: `return json.Marshal(fmt.Sprintf(\"%d.%02d\", int64(m)/100, int64(m)%100))`.",
            "For `Status`, bounds-check before indexing `statusNames`, then `return json.Marshal(statusNames[s])`.",
            "`UnmarshalJSON` needs a pointer receiver: decode into a `string`, find it with `slices.Index`, then assign `*s = Status(i)`.",
          ],
          solution: `package main

import (
	"encoding/json"
	"fmt"
	"slices"
)

type Money int64 // amount in paise

func (m Money) MarshalJSON() ([]byte, error) {
	return json.Marshal(fmt.Sprintf("%d.%02d", int64(m)/100, int64(m)%100))
}

type Status int

const (
	StatusPending Status = iota
	StatusPaid
	StatusRefunded
)

var statusNames = []string{"pending", "paid", "refunded"}

func (s Status) MarshalJSON() ([]byte, error) {
	if s < 0 || int(s) >= len(statusNames) {
		return nil, fmt.Errorf("invalid status %d", int(s))
	}
	return json.Marshal(statusNames[s])
}

func (s *Status) UnmarshalJSON(b []byte) error {
	var name string
	if err := json.Unmarshal(b, &name); err != nil {
		return err
	}
	i := slices.Index(statusNames, name)
	if i < 0 {
		return fmt.Errorf("unknown status %q", name)
	}
	*s = Status(i)
	return nil
}

type Invoice struct {
	ID     string \`json:"id"\`
	Total  Money  \`json:"total"\`
	Status Status \`json:"status"\`
}

func main() {
	b, err := json.Marshal(Invoice{ID: "INV-1", Total: 125050, Status: StatusPaid})
	if err != nil {
		fmt.Println("marshal:", err)
		return
	}
	fmt.Println(string(b))

	for _, raw := range []string{
		\`{"id":"INV-2","status":"refunded"}\`,
		\`{"id":"INV-3","status":"lost"}\`,
	} {
		var inv Invoice
		if err := json.Unmarshal([]byte(raw), &inv); err != nil {
			fmt.Println("error:", err)
			continue
		}
		fmt.Printf("%s is %s (%d)\\n", inv.ID, statusNames[inv.Status], inv.Status)
	}
}`,
          explain: "Encoding money as a string avoids JavaScript clients losing precision on large numbers, and enum names make the API readable and robust to reordering the constants. `MarshalJSON` uses a value receiver so it works for both values and pointers; `UnmarshalJSON` must use a pointer receiver to modify the target. Delegating to `json.Marshal`/`json.Unmarshal` for the string handles quoting and escaping correctly.",
        },
        {
          id: "log-stream",
          title: "Summarise an NDJSON log stream",
          task: "Implement `summarize(r io.Reader)` for newline-delimited JSON logs. Read line by line with `bufio.Scanner`, skip blank lines, record the 1-based line numbers of malformed lines instead of failing, count entries per level, and track the slowest entry by `ms`. Return scanner errors.",
          starter: `package main

import (
	"fmt"
	"io"
	"maps"
	"slices"
	"strings"
)

const logs = \`{"level":"info","msg":"started","ms":0}
{"level":"error","msg":"db timeout","ms":5000}
not json at all
{"level":"info","msg":"GET /users","ms":12}

{"level":"warn","msg":"slow query","ms":850}
{"level":"error","msg":"panic recovered","ms":3}\`

type Entry struct {
	Level string \`json:"level"\`
	Msg   string \`json:"msg"\`
	Ms    int    \`json:"ms"\`
}

type Summary struct {
	Counts    map[string]int
	Slowest   Entry
	Malformed []int
}

// TODO: scan r line by line and build the summary.
func summarize(r io.Reader) (Summary, error) {
	_ = r
	return Summary{}, nil
}

func main() {
	s, err := summarize(strings.NewReader(logs))
	if err != nil {
		fmt.Println("error:", err)
		return
	}
	for _, level := range slices.Sorted(maps.Keys(s.Counts)) {
		fmt.Printf("%s: %d\\n", level, s.Counts[level])
	}
	fmt.Printf("slowest: %s (%dms)\\n", s.Slowest.Msg, s.Slowest.Ms)
	fmt.Println("malformed lines:", s.Malformed)
}`,
          expected: `error: 2
info: 2
warn: 1
slowest: db timeout (5000ms)
malformed lines: [3]`,
          hints: [
            "`sc := bufio.NewScanner(r)` and keep your own `line` counter, incremented on every `sc.Scan()`, including blank lines.",
            "Per line: `strings.TrimSpace`, `continue` if empty, `json.Unmarshal` into an `Entry`; on error append the line number and `continue`.",
            "Initialise `Counts` with `make` before the loop, and after the loop `return s, sc.Err()`.",
          ],
          solution: `package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"maps"
	"slices"
	"strings"
)

const logs = \`{"level":"info","msg":"started","ms":0}
{"level":"error","msg":"db timeout","ms":5000}
not json at all
{"level":"info","msg":"GET /users","ms":12}

{"level":"warn","msg":"slow query","ms":850}
{"level":"error","msg":"panic recovered","ms":3}\`

type Entry struct {
	Level string \`json:"level"\`
	Msg   string \`json:"msg"\`
	Ms    int    \`json:"ms"\`
}

type Summary struct {
	Counts    map[string]int
	Slowest   Entry
	Malformed []int
}

func summarize(r io.Reader) (Summary, error) {
	s := Summary{Counts: make(map[string]int)}
	sc := bufio.NewScanner(r)
	line := 0
	for sc.Scan() {
		line++
		text := strings.TrimSpace(sc.Text())
		if text == "" {
			continue
		}
		var e Entry
		if err := json.Unmarshal([]byte(text), &e); err != nil {
			s.Malformed = append(s.Malformed, line)
			continue
		}
		s.Counts[e.Level]++
		if e.Ms > s.Slowest.Ms {
			s.Slowest = e
		}
	}
	if err := sc.Err(); err != nil {
		return Summary{}, fmt.Errorf("scan logs: %w", err)
	}
	return s, nil
}

func main() {
	s, err := summarize(strings.NewReader(logs))
	if err != nil {
		fmt.Println("error:", err)
		return
	}
	for _, level := range slices.Sorted(maps.Keys(s.Counts)) {
		fmt.Printf("%s: %d\\n", level, s.Counts[level])
	}
	fmt.Printf("slowest: %s (%dms)\\n", s.Slowest.Msg, s.Slowest.Ms)
	fmt.Println("malformed lines:", s.Malformed)
}`,
          explain: "Memory use is constant no matter how large the log is, because only one line is held at a time: pass an `*os.File` or an HTTP body instead of a `strings.Reader` and nothing else changes. Skipping and recording bad lines (instead of aborting) is the right call for logs; for a payment file you would probably fail fast instead. A `json.Decoder` could read the stream too, but it cannot resume after a malformed value, which is why scanning lines is more robust here.",
        },
      ],
      interview: [
        { q: "What does omitempty do, and what does it not do?", a: "It omits a field whose value is the zero value of its type (0, \"\", false, nil, empty slice/map). It does not omit zero structs such as time.Time; Go 1.24's omitzero handles those." },
        { q: "Why prefer json.NewDecoder over io.ReadAll + json.Unmarshal?", a: "The decoder streams from the reader without buffering the whole body, can decode multiple values in sequence, and supports options like DisallowUnknownFields and UseNumber." },
        { q: "Why do Go APIs take io.Reader instead of a filename or []byte?", a: "It decouples the logic from the data source: files, network bodies, compressed streams and in-memory strings all work, data can be processed incrementally, and tests can pass strings.NewReader." },
      ],
    },
    {
      id: "http-basics",
      title: "HTTP handlers",
      summary: "Build JSON endpoints with net/http and Go 1.22 routing patterns, and test them in-process with httptest.",
      minutes: 40,
      theory: [
        { type: "p", text: "A handler is anything with `ServeHTTP(http.ResponseWriter, *http.Request)`. `http.HandlerFunc` adapts a plain function to that interface, and `http.ServeMux` routes requests to handlers. Every request runs in its own goroutine, so shared state needs a mutex." },
        { type: "h", text: "Routing since Go 1.22" },
        { type: "code", label: "Method and wildcard patterns", code: "mux := http.NewServeMux()\nmux.HandleFunc(\"GET /users/{id}\", getUser)   // method + path wildcard\nmux.HandleFunc(\"POST /users\", createUser)\nmux.HandleFunc(\"GET /files/{path...}\", serve) // {path...} matches the rest\nmux.HandleFunc(\"GET /{$}\", home)              // exactly \"/\", not a catch-all\n\nfunc getUser(w http.ResponseWriter, r *http.Request) {\n\tid := r.PathValue(\"id\") // always a string: validate and convert it yourself\n}" },
        { type: "list", items: [
          "A wrong method on a known path gets `405 Method Not Allowed` with an `Allow` header automatically. An unknown path gets `404`.",
          "`GET` patterns also match `HEAD` requests.",
          "When two patterns overlap, the more specific one wins (`/users/new` beats `/users/{id}`).",
        ] },
        { type: "h", text: "Writing responses" },
        { type: "list", items: [
          "Order matters: set headers, then `w.WriteHeader(status)`, then write the body. Anything written before `WriteHeader` implies 200, and headers set afterwards are ignored.",
          "Encode JSON with `json.NewEncoder(w).Encode(v)` (it appends a newline) and set `Content-Type: application/json`.",
          "Use the named constants: `http.StatusCreated`, `http.StatusBadRequest`, `http.StatusUnprocessableEntity`.",
          "Always `return` after writing an error response, or the handler carries on and writes a second body.",
        ] },
        { type: "warn", text: "Never call `http.ListenAndServe` with the default server in production: it has no timeouts, which leaves you open to slow-client attacks. Build an `http.Server` with `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout` and `IdleTimeout`, and shut it down gracefully with `srv.Shutdown(ctx)`." },
        { type: "h", text: "Testing without a network" },
        { type: "p", text: "`httptest.NewRequest` builds a request, `httptest.NewRecorder` captures the response, and calling `handler.ServeHTTP(rec, req)` runs your full router in-process: fast, deterministic, no ports. `httptest.NewServer` exists when you need a real URL, for example to test an HTTP client." },
        { type: "tip", text: "Middleware is just a function `func(http.Handler) http.Handler` that wraps another handler. Logging, auth, request IDs, panic recovery and CORS are all built this way, and they compose by nesting." },
      ],
      example: {
        title: "A tiny JSON API, exercised with httptest",
        code: `package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
)

type User struct {
	ID   string \`json:"id"\`
	Name string \`json:"name"\`
}

var users = map[string]User{"1": {ID: "1", Name: "Asha"}}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

func getUser(w http.ResponseWriter, r *http.Request) {
	u, ok := users[r.PathValue("id")]
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "user not found"})
		return
	}
	writeJSON(w, http.StatusOK, u)
}

func newMux() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /users/{id}", getUser)
	return mux
}

func do(h http.Handler, method, target string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(method, target, nil))
	fmt.Printf("%s %s -> %d %s\\n", method, target, rec.Code, strings.TrimSpace(rec.Body.String()))
	return rec
}

func main() {
	mux := newMux()
	do(mux, http.MethodGet, "/health")
	do(mux, http.MethodGet, "/users/1")
	do(mux, http.MethodGet, "/users/9")
	rec := do(mux, http.MethodDelete, "/users/1")
	fmt.Println("Allow:", rec.Header().Get("Allow"))
	do(mux, http.MethodGet, "/nope")
}`,
        output: `GET /health -> 200 {"status":"ok"}
GET /users/1 -> 200 {"id":"1","name":"Asha"}
GET /users/9 -> 404 {"error":"user not found"}
DELETE /users/1 -> 405 Method Not Allowed
Allow: GET, HEAD
GET /nope -> 404 404 page not found`,
        notes: [
          "No port is opened: `ServeHTTP` is called directly, which is why this output is deterministic.",
          "To serve for real: `srv := &http.Server{Addr: \":8080\", Handler: newMux(), ReadHeaderTimeout: 5 * time.Second}` and `log.Fatal(srv.ListenAndServe())`.",
        ],
      },
      challenges: [
        {
          id: "health-endpoint",
          title: "A health endpoint",
          task: "Implement `health` so it returns `200` with `Content-Type: application/json` and the body `{\"status\":\"ok\",\"version\":\"1.4.0\"}`. Restrict the route to `GET` so a `POST` gets a `405`.",
          starter: `package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
)

const version = "1.4.0"

// TODO: respond with JSON {"status":"ok","version":"1.4.0"}.
func health(w http.ResponseWriter, r *http.Request) {}

func newMux() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", health) // TODO: only GET
	return mux
}

func main() {
	mux := newMux()

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
	fmt.Println("status:", rec.Code)
	fmt.Println("content-type:", rec.Header().Get("Content-Type"))
	fmt.Println("body:", strings.TrimSpace(rec.Body.String()))

	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/health", nil))
	fmt.Println("POST status:", rec.Code)
}`,
          expected: `status: 200
content-type: application/json
body: {"status":"ok","version":"1.4.0"}
POST status: 405`,
          hints: [
            "Define a response struct with tags so the key order is fixed: `Status string \\`json:\"status\"\\``, `Version string \\`json:\"version\"\\``.",
            "Set the header before writing: `w.Header().Set(\"Content-Type\", \"application/json\")`, then `json.NewEncoder(w).Encode(...)`.",
            "Change the pattern to `\"GET /health\"` and the mux answers other methods with 405 for you.",
          ],
          solution: `package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
)

const version = "1.4.0"

type healthResponse struct {
	Status  string \`json:"status"\`
	Version string \`json:"version"\`
}

func health(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(healthResponse{Status: "ok", Version: version}); err != nil {
		log.Printf("health: %v", err)
	}
}

func newMux() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", health)
	return mux
}

func main() {
	mux := newMux()

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
	fmt.Println("status:", rec.Code)
	fmt.Println("content-type:", rec.Header().Get("Content-Type"))
	fmt.Println("body:", strings.TrimSpace(rec.Body.String()))

	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/health", nil))
	fmt.Println("POST status:", rec.Code)
}`,
          explain: "Writing the body without calling `WriteHeader` implies `200`. A struct (rather than a map) gives a fixed key order and documents the response contract. Load balancers and Kubernetes probes hit endpoints like this every few seconds, so keep them cheap and dependency-free, with a separate readiness check if you need to verify the database.",
        },
        {
          id: "path-values",
          title: "Path values, validation and status codes",
          task: "Implement `getUser` for `GET /users/{id}` (400 for an id that is not a positive integer, 404 `user N not found`, 200 with the user) and `listOrders` for `GET /users/{id}/orders`, which must return `[]`, not `null`, when a user has no orders.",
          starter: `package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
)

type User struct {
	ID   int    \`json:"id"\`
	Name string \`json:"name"\`
}

type Order struct {
	ID    string \`json:"id"\`
	Total int    \`json:"total"\`
}

var users = map[int]User{1: {ID: 1, Name: "Asha"}, 2: {ID: 2, Name: "Ravi"}}

var orders = map[int][]Order{2: {{ID: "o-7", Total: 120}, {ID: "o-9", Total: 80}}}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// TODO: validate the id, then 404 or 200.
func getUser(w http.ResponseWriter, r *http.Request) {
	writeError(w, http.StatusNotImplemented, "todo")
}

// TODO: return the user's orders, [] when there are none.
func listOrders(w http.ResponseWriter, r *http.Request) {
	writeError(w, http.StatusNotImplemented, "todo")
}

func newMux() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /users/{id}", getUser)
	mux.HandleFunc("GET /users/{id}/orders", listOrders)
	return mux
}

func main() {
	mux := newMux()
	for _, target := range []string{"/users/1", "/users/abc", "/users/-4", "/users/9", "/users/2/orders", "/users/1/orders"} {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
		fmt.Printf("GET %s -> %d %s\\n", target, rec.Code, strings.TrimSpace(rec.Body.String()))
	}
}`,
          expected: `GET /users/1 -> 200 {"id":1,"name":"Asha"}
GET /users/abc -> 400 {"error":"id must be a positive integer"}
GET /users/-4 -> 400 {"error":"id must be a positive integer"}
GET /users/9 -> 404 {"error":"user 9 not found"}
GET /users/2/orders -> 200 [{"id":"o-7","total":120},{"id":"o-9","total":80}]
GET /users/1/orders -> 200 []`,
          hints: [
            "Write a helper `parseID(r *http.Request) (int, bool)` with `strconv.Atoi(r.PathValue(\"id\"))` that rejects errors and values < 1. Both handlers use it.",
            "In `getUser`: `u, ok := users[id]; if !ok { writeError(w, http.StatusNotFound, fmt.Sprintf(\"user %d not found\", id)); return }`.",
            "A missing map key yields a nil slice, which encodes as `null`. Replace it with `[]Order{}` before encoding.",
          ],
          solution: `package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
)

type User struct {
	ID   int    \`json:"id"\`
	Name string \`json:"name"\`
}

type Order struct {
	ID    string \`json:"id"\`
	Total int    \`json:"total"\`
}

var users = map[int]User{1: {ID: 1, Name: "Asha"}, 2: {ID: 2, Name: "Ravi"}}

var orders = map[int][]Order{2: {{ID: "o-7", Total: 120}, {ID: "o-9", Total: 80}}}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// parseID reads the {id} wildcard and writes a 400 response when it is invalid.
func parseID(w http.ResponseWriter, r *http.Request) (int, bool) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		writeError(w, http.StatusBadRequest, "id must be a positive integer")
		return 0, false
	}
	return id, true
}

func getUser(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(w, r)
	if !ok {
		return
	}
	u, found := users[id]
	if !found {
		writeError(w, http.StatusNotFound, fmt.Sprintf("user %d not found", id))
		return
	}
	writeJSON(w, http.StatusOK, u)
}

func listOrders(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(w, r)
	if !ok {
		return
	}
	list := orders[id]
	if list == nil {
		list = []Order{}
	}
	writeJSON(w, http.StatusOK, list)
}

func newMux() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /users/{id}", getUser)
	mux.HandleFunc("GET /users/{id}/orders", listOrders)
	return mux
}

func main() {
	mux := newMux()
	for _, target := range []string{"/users/1", "/users/abc", "/users/-4", "/users/9", "/users/2/orders", "/users/1/orders"} {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
		fmt.Printf("GET %s -> %d %s\\n", target, rec.Code, strings.TrimSpace(rec.Body.String()))
	}
}`,
          explain: "400 means the request itself is malformed; 404 means it was valid but nothing matches. Getting that distinction right is a common interview check. The `null` vs `[]` difference breaks frontends that call `.map()` on the result, so normalising nil slices at the edge is a good habit. (In this exercise `/users/1/orders` returns `[]` even though a real API might first check that the user exists.)",
        },
        {
          id: "create-todo",
          title: "Accept a JSON body safely",
          task: "Implement `POST /todos` on a mutex-protected store: decode the body strictly (unknown fields or bad JSON → 400 `invalid JSON body`), require a non-empty title (422 `title is required`), assign incrementing ids, and reply `201` with a `Location: /todos/<id>` header and the created todo.",
          starter: `package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
)

type Todo struct {
	ID    int    \`json:"id"\`
	Title string \`json:"title"\`
	Done  bool   \`json:"done"\`
}

type Store struct {
	mu     sync.Mutex
	nextID int
	todos  []Todo
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

func (s *Store) list(w http.ResponseWriter, _ *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	writeJSON(w, http.StatusOK, s.todos)
}

// TODO: decode, validate, store and respond 201 with a Location header.
func (s *Store) create(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusNotImplemented, map[string]string{"error": "todo"})
}

func newMux(s *Store) *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /todos", s.list)
	mux.HandleFunc("POST /todos", s.create)
	return mux
}

func main() {
	mux := newMux(&Store{})
	requests := []struct{ method, body string }{
		{http.MethodPost, \`{"title":"write tests"}\`},
		{http.MethodPost, \`{"title":"  "}\`},
		{http.MethodPost, \`{"title":"oops"\`},
		{http.MethodPost, \`{"title":"ship","priority":1}\`},
		{http.MethodPost, \`{"title":"deploy"}\`},
		{http.MethodGet, ""},
	}
	for _, req := range requests {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(req.method, "/todos", strings.NewReader(req.body)))
		line := fmt.Sprintf("%s %s -> %d %s", req.method, req.body, rec.Code, strings.TrimSpace(rec.Body.String()))
		if loc := rec.Header().Get("Location"); loc != "" {
			line += " location=" + loc
		}
		fmt.Println(line)
	}
}`,
          expected: `POST {"title":"write tests"} -> 201 {"id":1,"title":"write tests","done":false} location=/todos/1
POST {"title":"  "} -> 422 {"error":"title is required"}
POST {"title":"oops" -> 400 {"error":"invalid JSON body"}
POST {"title":"ship","priority":1} -> 400 {"error":"invalid JSON body"}
POST {"title":"deploy"} -> 201 {"id":2,"title":"deploy","done":false} location=/todos/2
GET  -> 200 [{"id":1,"title":"write tests","done":false},{"id":2,"title":"deploy","done":false}]`,
          hints: [
            "Decode into a small input struct: `var in struct{ Title string \\`json:\"title\"\\` }`. Use `json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody))` with `DisallowUnknownFields()`.",
            "Validate with `strings.TrimSpace(in.Title) == \"\"` and respond `http.StatusUnprocessableEntity`.",
            "Lock the mutex only around the id assignment and append; set `Location` before calling `writeJSON`, which calls `WriteHeader`.",
          ],
          solution: `package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
)

const maxBodyBytes = 1 << 20 // 1 MiB

type Todo struct {
	ID    int    \`json:"id"\`
	Title string \`json:"title"\`
	Done  bool   \`json:"done"\`
}

type Store struct {
	mu     sync.Mutex
	nextID int
	todos  []Todo
}

type createTodoInput struct {
	Title string \`json:"title"\`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func (s *Store) list(w http.ResponseWriter, _ *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	writeJSON(w, http.StatusOK, s.todos)
}

func (s *Store) add(title string) Todo {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.nextID++
	t := Todo{ID: s.nextID, Title: title}
	s.todos = append(s.todos, t)
	return t
}

func (s *Store) create(w http.ResponseWriter, r *http.Request) {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	dec.DisallowUnknownFields()
	var in createTodoInput
	if err := dec.Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	title := strings.TrimSpace(in.Title)
	if title == "" {
		writeError(w, http.StatusUnprocessableEntity, "title is required")
		return
	}
	t := s.add(title)
	w.Header().Set("Location", fmt.Sprintf("/todos/%d", t.ID))
	writeJSON(w, http.StatusCreated, t)
}

func newMux(s *Store) *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /todos", s.list)
	mux.HandleFunc("POST /todos", s.create)
	return mux
}

func main() {
	mux := newMux(&Store{})
	requests := []struct{ method, body string }{
		{http.MethodPost, \`{"title":"write tests"}\`},
		{http.MethodPost, \`{"title":"  "}\`},
		{http.MethodPost, \`{"title":"oops"\`},
		{http.MethodPost, \`{"title":"ship","priority":1}\`},
		{http.MethodPost, \`{"title":"deploy"}\`},
		{http.MethodGet, ""},
	}
	for _, req := range requests {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(req.method, "/todos", strings.NewReader(req.body)))
		line := fmt.Sprintf("%s %s -> %d %s", req.method, req.body, rec.Code, strings.TrimSpace(rec.Body.String()))
		if loc := rec.Header().Get("Location"); loc != "" {
			line += " location=" + loc
		}
		fmt.Println(line)
	}
}`,
          explain: "Handlers run concurrently, so the store's mutex is not optional; keeping the critical section inside `add` means encoding the response happens outside the lock. A dedicated input struct (instead of decoding into `Todo`) stops clients from setting `id` or `done` themselves, which is the mass-assignment vulnerability. `MaxBytesReader` caps the body size, and 422 vs 400 separates \"valid JSON, invalid data\" from \"not valid JSON at all\".",
        },
        {
          id: "middleware",
          title: "Middleware: auth and request IDs",
          check: "test",
          task: "Write two middlewares and make the provided tests pass. `requireAPIKey` rejects requests whose `X-API-Key` header does not match with `401 {\"error\":\"unauthorized\"}` (compare in constant time). `withRequestID` echoes an incoming `X-Request-ID` or generates `req-1`, `req-2`, ... per router, and sets it on the response, even for rejected requests.",
          starter: `package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"
)

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

func ping(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"pong": true})
}

func stats(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]int{"users": 2})
}

// TODO: 401 {"error":"unauthorized"} unless X-API-Key matches key.
func requireAPIKey(key string, next http.Handler) http.Handler {
	return next
}

// TODO: set X-Request-ID on the response: echo the request's value or generate req-<n>.
func withRequestID(next http.Handler) http.Handler {
	return next
}

func newRouter(apiKey string) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /public/ping", ping)
	mux.Handle("GET /admin/stats", requireAPIKey(apiKey, http.HandlerFunc(stats)))
	return withRequestID(mux)
}

func main() {
	srv := &http.Server{
		Addr:              ":8080",
		Handler:           newRouter(os.Getenv("API_KEY")),
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Fatal(srv.ListenAndServe())
}`,
          tests: `package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const testKey = "s3cret"

func serve(t *testing.T, h http.Handler, method, target string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, target, nil)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestRouter(t *testing.T) {
	tests := []struct {
		name     string
		method   string
		target   string
		headers  map[string]string
		wantCode int
		wantBody string
	}{
		{"public without key", http.MethodGet, "/public/ping", nil, http.StatusOK, \`{"pong":true}\`},
		{"admin without key", http.MethodGet, "/admin/stats", nil, http.StatusUnauthorized, \`{"error":"unauthorized"}\`},
		{"admin with wrong key", http.MethodGet, "/admin/stats", map[string]string{"X-API-Key": "nope"}, http.StatusUnauthorized, \`{"error":"unauthorized"}\`},
		{"admin with key", http.MethodGet, "/admin/stats", map[string]string{"X-API-Key": testKey}, http.StatusOK, \`{"users":2}\`},
		{"wrong method", http.MethodPost, "/public/ping", nil, http.StatusMethodNotAllowed, "Method Not Allowed"},
	}
	h := newRouter(testKey)
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			rec := serve(t, h, tc.method, tc.target, tc.headers)
			if rec.Code != tc.wantCode {
				t.Fatalf("status = %d, want %d (body %q)", rec.Code, tc.wantCode, rec.Body.String())
			}
			if got := strings.TrimSpace(rec.Body.String()); got != tc.wantBody {
				t.Errorf("body = %q, want %q", got, tc.wantBody)
			}
		})
	}
}

func TestRequestID(t *testing.T) {
	h := newRouter(testKey)
	first := serve(t, h, http.MethodGet, "/public/ping", nil).Header().Get("X-Request-ID")
	second := serve(t, h, http.MethodGet, "/public/ping", nil).Header().Get("X-Request-ID")
	if first != "req-1" || second != "req-2" {
		t.Errorf("generated ids = %q, %q; want req-1, req-2", first, second)
	}

	echoed := serve(t, h, http.MethodGet, "/public/ping", map[string]string{"X-Request-ID": "abc-123"})
	if got := echoed.Header().Get("X-Request-ID"); got != "abc-123" {
		t.Errorf("echoed id = %q, want abc-123", got)
	}

	denied := serve(t, h, http.MethodGet, "/admin/stats", nil)
	if denied.Header().Get("X-Request-ID") == "" {
		t.Error("rejected request has no X-Request-ID")
	}

	other := newRouter(testKey)
	if got := serve(t, other, http.MethodGet, "/public/ping", nil).Header().Get("X-Request-ID"); got != "req-1" {
		t.Errorf("a new router should start at req-1, got %q", got)
	}
}`,
          hints: [
            "Middleware shape: `return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { ...; next.ServeHTTP(w, r) })`.",
            "Auth: `subtle.ConstantTimeCompare([]byte(r.Header.Get(\"X-API-Key\")), []byte(key)) != 1` means reject; write the 401 and `return` without calling `next`.",
            "Request IDs: declare `var counter atomic.Int64` inside `withRequestID` (before returning the handler) so each router has its own sequence; set the header before calling `next`.",
          ],
          solution: `package main

import (
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"sync/atomic"
	"time"
)

const (
	apiKeyHeader    = "X-API-Key"
	requestIDHeader = "X-Request-ID"
)

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

func ping(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"pong": true})
}

func stats(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]int{"users": 2})
}

func requireAPIKey(key string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got := r.Header.Get(apiKeyHeader)
		if key == "" || subtle.ConstantTimeCompare([]byte(got), []byte(key)) != 1 {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func withRequestID(next http.Handler) http.Handler {
	var counter atomic.Int64
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := r.Header.Get(requestIDHeader)
		if id == "" {
			id = fmt.Sprintf("req-%d", counter.Add(1))
		}
		w.Header().Set(requestIDHeader, id)
		next.ServeHTTP(w, r)
	})
}

func newRouter(apiKey string) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /public/ping", ping)
	mux.Handle("GET /admin/stats", requireAPIKey(apiKey, http.HandlerFunc(stats)))
	return withRequestID(mux)
}

func main() {
	srv := &http.Server{
		Addr:              ":8080",
		Handler:           newRouter(os.Getenv("API_KEY")),
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Fatal(srv.ListenAndServe())
}`,
          explain: "Because `withRequestID` wraps the whole mux, it runs before routing and auth, so even 401s and 405s carry an ID you can find in the logs. The counter is captured by the closure, one per router, and is atomic because handlers run concurrently. `subtle.ConstantTimeCompare` prevents timing attacks that guess a key byte by byte, and rejecting an empty configured key avoids accidentally opening the admin API when `API_KEY` is unset. In a real service you would also pass the ID downstream via `context.WithValue`, which the concurrency level covers.",
        },
      ],
      interview: [
        { q: "How do you route by method and path parameter with only the standard library?", a: "Since Go 1.22, ServeMux patterns accept a method and wildcards: mux.HandleFunc(\"GET /users/{id}\", h), and the handler reads r.PathValue(\"id\"). Wrong methods get 405 automatically." },
        { q: "How do you unit test an HTTP handler?", a: "Build a request with httptest.NewRequest, a recorder with httptest.NewRecorder, call handler.ServeHTTP(rec, req), then assert rec.Code, headers and body. No network or ports involved." },
        { q: "What is middleware in net/http?", a: "A function that takes an http.Handler and returns a new http.Handler wrapping it, running code before and/or after calling next.ServeHTTP. Auth, logging, recovery and request IDs are typical, and they compose by nesting." },
      ],
    },
  ],
};

export default level;
