// Go · Level 2 — Core. Schema: see src/data/practice/index.js.
const level = {
  id: "core",
  title: "Core",
  summary: "Structs, methods, pointers, interfaces, errors as values and how packages and modules fit together.",
  lessons: [
    {
      id: "structs-methods",
      title: "Structs & methods",
      summary: "Model data with structs, attach behaviour with methods, and compose types with embedding instead of inheritance.",
      minutes: 30,
      theory: [
        { type: "p", text: "A `struct` is a typed collection of fields. Go has no classes: you declare a struct, then attach methods to it. A method is just a function with a receiver, written before the name: `func (u User) FullName() string`." },
        { type: "code", label: "Struct literals", code: "type User struct {\n\tID    int\n\tName  string\n\tEmail string\n}\n\nu1 := User{ID: 1, Name: \"Asha\"}   // keyed: missing fields get their zero value\nu2 := User{2, \"Ravi\", \"r@x.io\"}     // positional: fragile, avoid outside tiny types\nvar u3 User                         // zero value: {0 \"\" \"\"} — ready to use\np := &User{Name: \"Meera\"}           // pointer to a new struct" },
        { type: "h", text: "Value vs pointer receivers" },
        { type: "list", items: [
          "A value receiver `(c Counter)` gets a copy. Changes inside the method are lost when it returns.",
          "A pointer receiver `(c *Counter)` can mutate the original and avoids copying large structs.",
          "Go auto-takes the address for you: `c.Inc()` works on an addressable `Counter` even when `Inc` has a pointer receiver.",
          "Rule of thumb: if any method needs a pointer receiver, give all methods of that type pointer receivers for consistency.",
        ] },
        { type: "warn", text: "A value receiver that \"modifies\" a field compiles fine and silently does nothing. It is one of the most common bugs for people coming from PHP or JavaScript, where objects are always passed by reference." },
        { type: "h", text: "Constructors and encapsulation" },
        { type: "p", text: "Go has no constructors. By convention you write a `NewX` function that validates input and returns `*X` (often with an `error`). Unexported (lower-case) fields cannot be touched outside the package, so the constructor and methods become the only way in." },
        { type: "h", text: "Embedding: composition, not inheritance" },
        { type: "p", text: "Put a type inside a struct without a field name and its fields and methods are promoted: `svc.Log(...)` calls `svc.Logger.Log(...)`. The outer type can define a method with the same name to shadow it, and still reach the inner one explicitly. There is no `super` and no virtual dispatch: the embedded value does not know it is embedded." },
        { type: "code", label: "Struct tags (preview)", code: "type User struct {\n\tID       int    `json:\"id\"`\n\tPassword string `json:\"-\"`\n}\n// Tags are metadata read via reflection by encoding/json, database libraries and validators.\n// You will use them heavily in the JSON lesson." },
        { type: "tip", text: "`fmt.Printf(\"%+v\", s)` prints a struct with its field names. Reach for it when debugging instead of printing fields one by one." },
      ],
      example: {
        title: "A customer with an embedded address",
        code: `package main

import "fmt"

type Address struct {
	City    string
	Country string
}

func (a Address) Label() string {
	return a.City + ", " + a.Country
}

type Customer struct {
	ID      int
	Name    string
	Address       // embedded: City, Country and Label() are promoted
	balance int64 // unexported: only this package can touch it
}

func NewCustomer(id int, name, city string) *Customer {
	return &Customer{ID: id, Name: name, Address: Address{City: city, Country: "IN"}}
}

// Value receiver: only reads.
func (c Customer) Balance() int64 { return c.balance }

// Pointer receiver: mutates the original.
func (c *Customer) Deposit(amount int64) { c.balance += amount }

func main() {
	c := NewCustomer(1, "Asha", "Pune")
	c.Deposit(500)
	c.Deposit(250)
	fmt.Println(c.Name, "balance:", c.Balance())
	fmt.Println("lives in", c.City, "->", c.Label())

	clone := *c // copies every field
	clone.Deposit(1000)
	fmt.Println("original:", c.Balance(), "clone:", clone.Balance())

	fmt.Printf("%+v\\n", Address{City: "Thane", Country: "IN"})
}`,
        output: `Asha balance: 750
lives in Pune -> Pune, IN
original: 750 clone: 1750
{City:Thane Country:IN}`,
        notes: [
          "`c.City` reaches into the embedded `Address`. You could also write `c.Address.City`.",
          "`clone := *c` dereferences the pointer, producing an independent copy. Mutating the clone leaves the original alone.",
        ],
      },
      challenges: [
        {
          id: "rect-methods",
          title: "Your first methods",
          task: "Implement `Area` and `Perimeter` on `Rect` with value receivers so the program prints the expected output.",
          starter: `package main

import "fmt"

type Rect struct {
	Width, Height float64
}

// TODO: return the area.
func (r Rect) Area() float64 {
	return 0
}

// TODO: return the perimeter.
func (r Rect) Perimeter() float64 {
	return 0
}

func main() {
	r := Rect{Width: 3, Height: 4}
	fmt.Printf("Area: %.2f\\n", r.Area())
	fmt.Printf("Perimeter: %.2f\\n", r.Perimeter())

	sq := Rect{Width: 5, Height: 5}
	fmt.Printf("Square area: %.2f\\n", sq.Area())
}`,
          expected: `Area: 12.00
Perimeter: 14.00
Square area: 25.00`,
          hints: [
            "Inside the method, the receiver `r` is just a variable: use `r.Width` and `r.Height`.",
            "Perimeter is `2 * (r.Width + r.Height)`.",
          ],
          solution: `package main

import "fmt"

type Rect struct {
	Width, Height float64
}

func (r Rect) Area() float64 {
	return r.Width * r.Height
}

func (r Rect) Perimeter() float64 {
	return 2 * (r.Width + r.Height)
}

func main() {
	r := Rect{Width: 3, Height: 4}
	fmt.Printf("Area: %.2f\\n", r.Area())
	fmt.Printf("Perimeter: %.2f\\n", r.Perimeter())

	sq := Rect{Width: 5, Height: 5}
	fmt.Printf("Square area: %.2f\\n", sq.Area())
}`,
          explain: "These methods only read the struct, so value receivers are right: the copy is cheap (two floats) and the method cannot accidentally change the caller's value.",
        },
        {
          id: "pointer-receiver-fix",
          title: "Fix the counter that never counts",
          task: "The counter prints zero. Fix the receivers so `Inc` and `Add` mutate the original, then count page visits into a `map[string]*Counter` and print them in sorted order.",
          starter: `package main

import (
	"fmt"
	"sort"
)

type Counter struct {
	hits int
}

func (c Counter) Inc()      { c.hits++ }
func (c Counter) Add(n int) { c.hits += n }
func (c Counter) Hits() int { return c.hits }

func main() {
	var total Counter
	total.Inc()
	total.Inc()
	total.Inc()
	total.Add(10)
	fmt.Println("total hits:", total.Hits())

	visits := []string{"/home", "/about", "/home", "/pricing", "/home"}
	byPage := map[string]*Counter{}
	for _, page := range visits {
		// TODO: create the counter for a page the first time you see it, then Inc it.
		_ = page
	}

	pages := make([]string, 0, len(byPage))
	for p := range byPage {
		pages = append(pages, p)
	}
	sort.Strings(pages)
	for _, p := range pages {
		fmt.Printf("%s %d\\n", p, byPage[p].Hits())
	}
}`,
          expected: `total hits: 13
/about 1
/home 3
/pricing 1`,
          hints: [
            "Change `(c Counter)` to `(c *Counter)` on the methods that write to `c.hits`. Keep all three consistent.",
            "A missing map key returns the zero value, which for `*Counter` is `nil`. Check for it and store `&Counter{}`.",
            "Map iteration order is random, which is why the starter sorts the keys before printing.",
          ],
          solution: `package main

import (
	"fmt"
	"sort"
)

type Counter struct {
	hits int
}

func (c *Counter) Inc()      { c.hits++ }
func (c *Counter) Add(n int) { c.hits += n }
func (c *Counter) Hits() int { return c.hits }

func main() {
	var total Counter
	total.Inc()
	total.Inc()
	total.Inc()
	total.Add(10)
	fmt.Println("total hits:", total.Hits())

	visits := []string{"/home", "/about", "/home", "/pricing", "/home"}
	byPage := map[string]*Counter{}
	for _, page := range visits {
		c, ok := byPage[page]
		if !ok {
			c = &Counter{}
			byPage[page] = c
		}
		c.Inc()
	}

	pages := make([]string, 0, len(byPage))
	for p := range byPage {
		pages = append(pages, p)
	}
	sort.Strings(pages)
	for _, p := range pages {
		fmt.Printf("%s %d\\n", p, byPage[p].Hits())
	}
}`,
          explain: "`total.Inc()` still compiles with a pointer receiver because `total` is addressable, so Go rewrites it as `(&total).Inc()`. Storing pointers in the map matters too: `map[string]Counter` values are not addressable, so `byPage[p].Inc()` would not even compile with a pointer receiver.",
        },
        {
          id: "embedding-logger",
          title: "Compose with embedding",
          task: "`OrderService` embeds `Logger`. Implement `Place` so it increments the order count and logs `placed <item> (#n)`. Then shadow `Log` on `*OrderService` so every message gets an `[orders]` prefix while still using the embedded logger to print.",
          starter: `package main

import "fmt"

type Logger struct {
	Prefix string
}

func (l Logger) Log(msg string) {
	fmt.Println(l.Prefix + " " + msg)
}

type OrderService struct {
	Logger
	orders int
}

// TODO: increment orders and log "placed <item> (#<orders>)".
func (s *OrderService) Place(item string) {
	_ = item
}

// TODO: add a Log method on *OrderService that prefixes "[orders] "
// and delegates to the embedded Logger.

func main() {
	svc := &OrderService{Logger: Logger{Prefix: "svc:"}}
	svc.Place("book")
	svc.Place("pen")
	svc.Log(fmt.Sprintf("total %d", svc.orders))
}`,
          expected: `svc: [orders] placed book (#1)
svc: [orders] placed pen (#2)
svc: [orders] total 2`,
          hints: [
            "In `Place`, call `s.Log(...)`, not `s.Logger.Log(...)`, so your shadowing method is used.",
            "The shadowing method is `func (s *OrderService) Log(msg string) { s.Logger.Log(\"[orders] \" + msg) }`.",
            "Calling `s.Log` inside your own `Log` would recurse forever: reach the inner one through the field name `s.Logger`.",
          ],
          solution: `package main

import "fmt"

type Logger struct {
	Prefix string
}

func (l Logger) Log(msg string) {
	fmt.Println(l.Prefix + " " + msg)
}

type OrderService struct {
	Logger
	orders int
}

func (s *OrderService) Place(item string) {
	s.orders++
	s.Log(fmt.Sprintf("placed %s (#%d)", item, s.orders))
}

// Log shadows the promoted Logger.Log.
func (s *OrderService) Log(msg string) {
	s.Logger.Log("[orders] " + msg)
}

func main() {
	svc := &OrderService{Logger: Logger{Prefix: "svc:"}}
	svc.Place("book")
	svc.Place("pen")
	svc.Log(fmt.Sprintf("total %d", svc.orders))
}`,
          explain: "The outer method wins when names collide, and the embedded one is still reachable as `s.Logger.Log`. This is how you \"override\" in Go, but note what is missing: if `Logger` had a method that called `Log` internally, it would call its own `Log`, never yours. Embedding is delegation, not inheritance.",
        },
        {
          id: "bank-account",
          title: "Constructor with invariants",
          task: "Build a small `Account` that can never hold an invalid state. `NewAccount` rejects an empty owner and a negative opening balance. `Deposit` rejects non-positive amounts. `Withdraw` rejects amounts over the balance with `insufficient funds: have X, need Y`. Keep `balance` unexported.",
          starter: `package main

import (
	"errors"
	"fmt"
)

type Account struct {
	owner   string
	balance int64
}

// TODO: validate owner (non-empty) and opening (>= 0).
func NewAccount(owner string, opening int64) (*Account, error) {
	return &Account{owner: owner, balance: opening}, nil
}

// TODO: reject amount <= 0.
func (a *Account) Deposit(amount int64) error {
	return nil
}

// TODO: reject amount <= 0 and amount > balance.
func (a *Account) Withdraw(amount int64) error {
	return nil
}

func (a *Account) String() string {
	return fmt.Sprintf("%s: %d", a.owner, a.balance)
}

var _ = errors.New // remove once you use the errors package

func main() {
	if _, err := NewAccount("", 100); err != nil {
		fmt.Println("error:", err)
	}
	acc, err := NewAccount("Asha", 1000)
	if err != nil {
		fmt.Println("error:", err)
		return
	}
	fmt.Println(acc)
	if err := acc.Deposit(-50); err != nil {
		fmt.Println("deposit -50:", err)
	}
	if err := acc.Withdraw(2000); err != nil {
		fmt.Println("withdraw 2000:", err)
	}
	if err := acc.Withdraw(300); err != nil {
		fmt.Println("withdraw 300:", err)
	}
	fmt.Println(acc)
}`,
          expected: `error: owner is required
Asha: 1000
deposit -50: amount must be positive
withdraw 2000: insufficient funds: have 1000, need 2000
Asha: 700`,
          hints: [
            "Declare reusable messages once: `var errNonPositive = errors.New(\"amount must be positive\")`.",
            "The insufficient-funds message carries data, so build it with `fmt.Errorf(\"insufficient funds: have %d, need %d\", a.balance, amount)`.",
            "Return `nil, err` from the constructor on failure so callers cannot use a half-built account.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
)

var (
	errNoOwner      = errors.New("owner is required")
	errNegativeOpen = errors.New("opening balance cannot be negative")
	errNonPositive  = errors.New("amount must be positive")
)

type Account struct {
	owner   string
	balance int64
}

func NewAccount(owner string, opening int64) (*Account, error) {
	if owner == "" {
		return nil, errNoOwner
	}
	if opening < 0 {
		return nil, errNegativeOpen
	}
	return &Account{owner: owner, balance: opening}, nil
}

func (a *Account) Deposit(amount int64) error {
	if amount <= 0 {
		return errNonPositive
	}
	a.balance += amount
	return nil
}

func (a *Account) Withdraw(amount int64) error {
	if amount <= 0 {
		return errNonPositive
	}
	if amount > a.balance {
		return fmt.Errorf("insufficient funds: have %d, need %d", a.balance, amount)
	}
	a.balance -= amount
	return nil
}

func (a *Account) String() string {
	return fmt.Sprintf("%s: %d", a.owner, a.balance)
}

func main() {
	if _, err := NewAccount("", 100); err != nil {
		fmt.Println("error:", err)
	}
	acc, err := NewAccount("Asha", 1000)
	if err != nil {
		fmt.Println("error:", err)
		return
	}
	fmt.Println(acc)
	if err := acc.Deposit(-50); err != nil {
		fmt.Println("deposit -50:", err)
	}
	if err := acc.Withdraw(2000); err != nil {
		fmt.Println("withdraw 2000:", err)
	}
	if err := acc.Withdraw(300); err != nil {
		fmt.Println("withdraw 300:", err)
	}
	fmt.Println(acc)
}`,
          explain: "Because `balance` is unexported and every mutation goes through a validating method, no caller outside the package can create an overdrawn account. `fmt.Println(acc)` uses `String()` because `*Account` implements `fmt.Stringer`. That is the next lesson but one, and it is why the method has a pointer receiver here.",
        },
      ],
      interview: [
        { q: "When do you choose a pointer receiver over a value receiver?", a: "When the method must mutate the receiver, when the struct is large enough that copying matters, or when it contains something that must not be copied (like a sync.Mutex). Keep receivers consistent across a type's methods." },
        { q: "Does Go have inheritance?", a: "No. It has embedding, which promotes the inner type's fields and methods to the outer type. It is composition with automatic delegation: there is no super call and no virtual dispatch back into the outer type." },
        { q: "How do you enforce invariants on a struct in Go?", a: "Unexport the fields, provide a NewX constructor that validates input, and make every mutation go through methods that check the rules and return errors." },
      ],
    },
    {
      id: "pointers",
      title: "Pointers without fear",
      summary: "What `&` and `*` really do, when a pointer is the right tool, and the copy-vs-share bugs that catch everyone.",
      minutes: 25,
      theory: [
        { type: "p", text: "A pointer holds the address of a value. `&x` gives you a pointer to `x` (type `*int` if `x` is an `int`), and `*p` reads or writes the value it points to. Go passes everything by value: a function receives a copy of the argument, so if you want the function to change the caller's variable, pass a pointer." },
        { type: "code", label: "The two operators", code: "x := 10\np := &x      // p is *int, holding x's address\n*p = 20      // write through the pointer\nfmt.Println(x) // 20\n\nn := new(int) // *int pointing at a fresh zero int\nu := &User{}  // the idiomatic way to get a pointer to a new struct" },
        { type: "h", text: "When to use a pointer" },
        { type: "list", items: [
          "The callee must mutate the caller's value (`func reset(u *User)`).",
          "The struct is large and copied often, or must not be copied (contains a `sync.Mutex`).",
          "You need to express \"absent\" distinctly from the zero value: `*int` can be `nil`, an `int` cannot. Handy for PATCH requests and nullable DB columns.",
          "Do not use pointers to small values just for \"performance\": copying a few words is cheap, and pointers can push values onto the heap.",
        ] },
        { type: "h", text: "Auto-dereference and no arithmetic" },
        { type: "p", text: "With a struct pointer you write `p.Name`, not `(*p).Name`: Go dereferences for you. There is no pointer arithmetic (`p++` does not compile) outside the `unsafe` package, which is why Go pointers are much safer than C's." },
        { type: "warn", text: "Dereferencing a `nil` pointer panics with \"invalid memory address or nil pointer dereference\". Any function that receives a pointer it did not create should decide what `nil` means, and check for it." },
        { type: "h", text: "Slices, maps and the range copy" },
        { type: "p", text: "Slices and maps are small headers that point to shared data, so passing a slice lets the callee modify its elements without an explicit pointer. But `for _, v := range items` gives you a copy of each element: writing to `v` changes nothing. Use the index, `items[i].Field = ...`, or a slice of pointers." },
        { type: "tip", text: "Go's escape analysis decides whether a value lives on the stack or the heap. Returning `&localVar` from a function is perfectly safe in Go, unlike C: the compiler moves it to the heap. Run `go build -gcflags=-m` to see those decisions." },
      ],
      example: {
        title: "Copy vs share",
        code: `package main

import "fmt"

type User struct {
	Name  string
	Score int
}

func bumpCopy(u User)     { u.Score += 10 } // changes a copy
func bumpPointer(u *User) { u.Score += 10 } // u.Score means (*u).Score

func main() {
	x := 42
	p := &x
	*p = 7
	fmt.Println("x =", x, "| *p =", *p)

	u := User{Name: "Ravi", Score: 50}
	bumpCopy(u)
	fmt.Println("after bumpCopy:", u.Score)
	bumpPointer(&u)
	fmt.Println("after bumpPointer:", u.Score)

	var missing *User
	fmt.Println("missing == nil:", missing == nil)

	n := new(int)
	*n++
	fmt.Println("new(int) after ++:", *n)

	users := []User{{Name: "A", Score: 1}, {Name: "B", Score: 2}}
	for _, v := range users {
		v.Score *= 100 // v is a copy: no effect
	}
	fmt.Println(users)
	for i := range users {
		users[i].Score *= 100
	}
	fmt.Println(users)
}`,
        output: `x = 7 | *p = 7
after bumpCopy: 50
after bumpPointer: 60
missing == nil: true
new(int) after ++: 1
[{A 1} {B 2}]
[{A 100} {B 200}]`,
        notes: [
          "`bumpPointer(&u)` passes the address, so the function edits the caller's `u`.",
          "The first range loop compiles and runs without complaint, which is exactly why this bug is so common.",
        ],
      },
      challenges: [
        {
          id: "swap-increment",
          title: "Swap through pointers",
          task: "Implement `swap` so it exchanges the two values its pointers point to, and `increment` so it adds `by` to the value `n` points to.",
          starter: `package main

import "fmt"

// TODO: exchange the values a and b point to.
func swap(a, b *int) {}

// TODO: add by to the value n points to.
func increment(n *int, by int) {}

func main() {
	x, y := 1, 2
	swap(&x, &y)
	fmt.Printf("x=%d y=%d\\n", x, y)

	counter := 5
	increment(&counter, 10)
	fmt.Printf("counter=%d\\n", counter)
}`,
          expected: `x=2 y=1
counter=15`,
          hints: [
            "Read and write through the pointer with `*a`.",
            "Go's tuple assignment makes swapping a one-liner: `*a, *b = *b, *a`.",
          ],
          solution: `package main

import "fmt"

func swap(a, b *int) {
	*a, *b = *b, *a
}

func increment(n *int, by int) {
	*n += by
}

func main() {
	x, y := 1, 2
	swap(&x, &y)
	fmt.Printf("x=%d y=%d\\n", x, y)

	counter := 5
	increment(&counter, 10)
	fmt.Printf("counter=%d\\n", counter)
}`,
          explain: "The right-hand side of a tuple assignment is fully evaluated before anything is assigned, so no temporary variable is needed. In real code you would usually return values instead (`x, y = y, x`); pointers shine when the value is a struct you want to mutate in place.",
        },
        {
          id: "range-copy-bug",
          title: "Hunt the copy bugs",
          task: "Two functions are broken in the same way. `completeAll` should mark every task done, and `findTask` should return a pointer that lets the caller rename the task inside the slice. Fix both without changing `main`.",
          starter: `package main

import "fmt"

type Task struct {
	Title string
	Done  bool
}

func completeAll(tasks []Task) {
	for _, t := range tasks {
		t.Done = true
	}
}

func findTask(tasks []Task, title string) *Task {
	for _, t := range tasks {
		if t.Title == title {
			return &t
		}
	}
	return nil
}

func main() {
	tasks := []Task{{Title: "write"}, {Title: "test"}, {Title: "ship"}}
	if t := findTask(tasks, "test"); t != nil {
		t.Title = "test (renamed)"
	}
	completeAll(tasks)
	for _, t := range tasks {
		fmt.Printf("%s done=%v\\n", t.Title, t.Done)
	}
	if findTask(tasks, "deploy") == nil {
		fmt.Println("deploy: not found")
	}
}`,
          expected: `write done=true
test (renamed) done=true
ship done=true
deploy: not found`,
          hints: [
            "In both loops `t` is a copy of the element, and `&t` is the address of that copy.",
            "Loop with the index: `for i := range tasks { tasks[i].Done = true }`.",
            "Return `&tasks[i]`: the address of the element inside the slice's backing array.",
          ],
          solution: `package main

import "fmt"

type Task struct {
	Title string
	Done  bool
}

func completeAll(tasks []Task) {
	for i := range tasks {
		tasks[i].Done = true
	}
}

func findTask(tasks []Task, title string) *Task {
	for i := range tasks {
		if tasks[i].Title == title {
			return &tasks[i]
		}
	}
	return nil
}

func main() {
	tasks := []Task{{Title: "write"}, {Title: "test"}, {Title: "ship"}}
	if t := findTask(tasks, "test"); t != nil {
		t.Title = "test (renamed)"
	}
	completeAll(tasks)
	for _, t := range tasks {
		fmt.Printf("%s done=%v\\n", t.Title, t.Done)
	}
	if findTask(tasks, "deploy") == nil {
		fmt.Println("deploy: not found")
	}
}`,
          explain: "The slice header is copied into `completeAll`, but it still points at the same backing array, so `tasks[i]` writes reach the caller. Be careful though: a pointer into a slice can go stale if the slice is later `append`ed past its capacity, because the data moves to a new array.",
        },
        {
          id: "optional-patch",
          title: "Optional fields for a PATCH",
          task: "A PATCH request may set any field, including to its zero value (age 0 is a valid update). Implement `apply` so it only changes fields whose pointer is non-nil.",
          starter: `package main

import "fmt"

type User struct {
	Name  string
	Age   int
	Email string
}

// UpdateUser uses pointers so "not sent" (nil) differs from "set to zero".
type UpdateUser struct {
	Name  *string
	Age   *int
	Email *string
}

func strPtr(s string) *string { return &s }
func intPtr(n int) *int       { return &n }

// TODO: copy every non-nil field of req into u.
func apply(u *User, req UpdateUser) {}

func main() {
	u := User{Name: "Asha", Age: 30, Email: "asha@old.io"}

	apply(&u, UpdateUser{Age: intPtr(0)})
	fmt.Printf("%+v\\n", u)

	apply(&u, UpdateUser{Email: strPtr("asha@new.io")})
	fmt.Printf("%+v\\n", u)

	apply(&u, UpdateUser{})
	fmt.Printf("%+v\\n", u)
}`,
          expected: `{Name:Asha Age:0 Email:asha@old.io}
{Name:Asha Age:0 Email:asha@new.io}
{Name:Asha Age:0 Email:asha@new.io}`,
          hints: [
            "One `if` per field: `if req.Age != nil { u.Age = *req.Age }`.",
            "`strPtr` returns the address of its parameter. That is safe in Go: the value escapes to the heap.",
          ],
          solution: `package main

import "fmt"

type User struct {
	Name  string
	Age   int
	Email string
}

type UpdateUser struct {
	Name  *string
	Age   *int
	Email *string
}

func strPtr(s string) *string { return &s }
func intPtr(n int) *int       { return &n }

func apply(u *User, req UpdateUser) {
	if req.Name != nil {
		u.Name = *req.Name
	}
	if req.Age != nil {
		u.Age = *req.Age
	}
	if req.Email != nil {
		u.Email = *req.Email
	}
}

func main() {
	u := User{Name: "Asha", Age: 30, Email: "asha@old.io"}

	apply(&u, UpdateUser{Age: intPtr(0)})
	fmt.Printf("%+v\\n", u)

	apply(&u, UpdateUser{Email: strPtr("asha@new.io")})
	fmt.Printf("%+v\\n", u)

	apply(&u, UpdateUser{})
	fmt.Printf("%+v\\n", u)
}`,
          explain: "This is exactly how JSON PATCH bodies are usually modelled: `encoding/json` leaves a pointer field `nil` when the key is missing and points it at the value when present, even if that value is `0` or `\"\"`. With plain `int` you could not tell \"not sent\" from \"set to 0\".",
        },
        {
          id: "linked-list",
          title: "Build and reverse a linked list",
          task: "Implement `PushFront` (O(1), keeps `size` in sync) and an in-place `Reverse` for this singly linked list. Reversing a linked list by re-pointing `Next` is a classic interview question.",
          starter: `package main

import (
	"fmt"
	"strings"
)

type Node struct {
	Val  int
	Next *Node
}

type List struct {
	head *Node
	size int
}

// TODO: insert v at the front.
func (l *List) PushFront(v int) {}

// TODO: reverse the list in place by re-pointing Next.
func (l *List) Reverse() {}

func (l *List) String() string {
	if l.head == nil {
		return "(empty)"
	}
	var b strings.Builder
	for n := l.head; n != nil; n = n.Next {
		if n != l.head {
			b.WriteString(" -> ")
		}
		fmt.Fprintf(&b, "%d", n.Val)
	}
	return b.String()
}

func main() {
	var l List
	fmt.Println(l.String())
	for i := 1; i <= 4; i++ {
		l.PushFront(i)
	}
	fmt.Println(l.String(), "| size", l.size)
	l.Reverse()
	fmt.Println(l.String())
}`,
          expected: `(empty)
4 -> 3 -> 2 -> 1 | size 4
1 -> 2 -> 3 -> 4`,
          hints: [
            "PushFront: the new node's `Next` is the old head, then the new node becomes the head.",
            "Reverse with three pointers: `prev` (starts nil), `cur` (starts at head) and `next` saved before you overwrite `cur.Next`.",
            "Loop: `next := cur.Next; cur.Next = prev; prev = cur; cur = next`. When `cur` is nil, `prev` is the new head.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
)

type Node struct {
	Val  int
	Next *Node
}

type List struct {
	head *Node
	size int
}

func (l *List) PushFront(v int) {
	l.head = &Node{Val: v, Next: l.head}
	l.size++
}

func (l *List) Reverse() {
	var prev *Node
	cur := l.head
	for cur != nil {
		next := cur.Next
		cur.Next = prev
		prev = cur
		cur = next
	}
	l.head = prev
}

func (l *List) String() string {
	if l.head == nil {
		return "(empty)"
	}
	var b strings.Builder
	for n := l.head; n != nil; n = n.Next {
		if n != l.head {
			b.WriteString(" -> ")
		}
		fmt.Fprintf(&b, "%d", n.Val)
	}
	return b.String()
}

func main() {
	var l List
	fmt.Println(l.String())
	for i := 1; i <= 4; i++ {
		l.PushFront(i)
	}
	fmt.Println(l.String(), "| size", l.size)
	l.Reverse()
	fmt.Println(l.String())
}`,
          explain: "Reverse is O(n) time and O(1) extra space. The zero value `List{}` is a valid empty list, so callers never need a constructor: designing types whose zero value is useful is very idiomatic Go (think `sync.Mutex` and `bytes.Buffer`).",
          leetcode: "reverse-linked-list",
        },
      ],
      interview: [
        { q: "Is Go pass-by-value or pass-by-reference?", a: "Always pass-by-value. Slices, maps, channels and pointers are small values that happen to refer to shared data, which is why changes through them are visible to the caller." },
        { q: "Is it safe to return a pointer to a local variable?", a: "Yes. Escape analysis notices the value outlives the function and allocates it on the heap. It is idiomatic, for example in NewX constructors." },
        { q: "Why would a struct field be *int instead of int?", a: "To distinguish absent (nil) from the zero value, for example optional JSON fields in a PATCH request or nullable database columns." },
      ],
    },
    {
      id: "interfaces",
      title: "Interfaces",
      summary: "Implicit satisfaction, small interfaces, type switches and the nil-interface trap interviewers love.",
      minutes: 35,
      theory: [
        { type: "p", text: "An interface is a set of method signatures. A type satisfies it simply by having those methods: there is no `implements` keyword. That means you can define an interface after the fact, in the package that uses it, for types you do not own." },
        { type: "code", label: "The most important interfaces in the standard library", code: "type Reader interface { Read(p []byte) (n int, err error) }   // io.Reader\ntype Writer interface { Write(p []byte) (n int, err error) }  // io.Writer\ntype Stringer interface { String() string }                   // fmt.Stringer\ntype error interface { Error() string }                       // built in" },
        { type: "h", text: "Small interfaces compose" },
        { type: "p", text: "Idiomatic interfaces have one or two methods. Files, network connections, gzip streams, HTTP bodies and `strings.Builder` all satisfy `io.Reader` or `io.Writer`, so one function that takes an `io.Writer` works with all of them. Bigger interfaces are built by embedding small ones: `io.ReadWriter`." },
        { type: "h", text: "Type assertions and type switches" },
        { type: "list", items: [
          "`s, ok := v.(Rect)` checks whether the dynamic value is a `Rect`. Without `, ok` a failed assertion panics.",
          "`v.(fmt.Stringer)` can also assert to another interface: \"does this value also have a String method?\"",
          "`switch x := v.(type) { case int: ... case string: ... }` branches on the dynamic type, with `x` typed per case.",
          "`any` is an alias for `interface{}`: it accepts every value, but you have to assert before you can do anything useful with it.",
        ] },
        { type: "h", text: "An interface value is a (type, value) pair" },
        { type: "p", text: "An interface is `nil` only when both its type and its value are nil. Assign a nil `*MyError` to an `error` and you get an interface whose type is `*MyError` and whose value is nil, so `err != nil` is true." },
        { type: "code", label: "The classic trap", code: "func find() error {\n\tvar e *NotFoundError // nil pointer\n\treturn e             // non-nil error! type=*NotFoundError, value=nil\n}\n\nif err := find(); err != nil { // true\n\tfmt.Println(\"oops\")\n}" },
        { type: "warn", text: "Never return a typed nil pointer through an `error` (or any interface) return. Return a literal `nil` on the success path. Interviewers ask this constantly." },
        { type: "tip", text: "\"Accept interfaces, return structs.\" Take the smallest interface you need as a parameter, so callers can pass fakes in tests, and return concrete types, so callers get the full API. Define interfaces in the consuming package, not next to the implementation." },
      ],
      example: {
        title: "Shapes, a writer wrapper and a type switch",
        code: `package main

import (
	"errors"
	"fmt"
	"io"
	"math"
	"strings"
)

type Shape interface {
	Area() float64
}

type Rect struct{ W, H float64 }
type Circle struct{ R float64 }

func (r Rect) Area() float64   { return r.W * r.H }
func (c Circle) Area() float64 { return math.Pi * c.R * c.R }
func (r Rect) String() string  { return fmt.Sprintf("Rect(%gx%g)", r.W, r.H) }

// upper wraps any io.Writer and upper-cases what passes through it.
type upper struct{ w io.Writer }

func (u upper) Write(p []byte) (int, error) {
	return u.w.Write([]byte(strings.ToUpper(string(p))))
}

func describe(v any) string {
	switch x := v.(type) {
	case nil:
		return "nil"
	case int:
		return fmt.Sprintf("int %d", x)
	case string:
		return fmt.Sprintf("string %q", x)
	case error:
		return "error: " + x.Error()
	case fmt.Stringer:
		return "stringer " + x.String()
	default:
		return fmt.Sprintf("other %T", x)
	}
}

func main() {
	shapes := []Shape{Rect{W: 3, H: 4}, Circle{R: 1}}
	for _, s := range shapes {
		fmt.Printf("%v area=%.2f\\n", s, s.Area())
	}
	if r, ok := shapes[0].(Rect); ok {
		fmt.Println("first is a Rect, width", r.W)
	}

	var sb strings.Builder
	fmt.Fprintf(upper{w: &sb}, "hello %s", "writer")
	fmt.Println(sb.String())

	for _, v := range []any{nil, 7, "go", errors.New("boom"), Rect{W: 1, H: 2}, 2.5} {
		fmt.Println(describe(v))
	}
}`,
        output: `Rect(3x4) area=12.00
{1} area=3.14
first is a Rect, width 3
HELLO WRITER
nil
int 7
string "go"
error: boom
stringer Rect(1x2)
other float64`,
        notes: [
          "`Rect` satisfies both `Shape` and `fmt.Stringer` without declaring either. `Circle` has no `String`, so `%v` prints its fields.",
          "`fmt.Fprintf` accepts any `io.Writer`, so our 6-line `upper` type plugs straight into the standard library.",
          "Case order matters in a type switch: the first match wins, so `error` is checked before `fmt.Stringer`.",
        ],
      },
      challenges: [
        {
          id: "stringer",
          title: "Teach your types to print",
          task: "Implement `fmt.Stringer` for `Celsius` (one decimal place plus `°C`) and for the `Status` enum (`active`, `suspended`, or `Status(n)` for unknown values).",
          starter: `package main

import "fmt"

type Celsius float64

type Status int

const (
	Active Status = iota + 1
	Suspended
)

// TODO: func (c Celsius) String() string
// TODO: func (s Status) String() string

func main() {
	fmt.Println("Temperature:", Celsius(21.5))
	fmt.Println("Status:", Active)
	fmt.Println("Status:", Suspended)
	fmt.Println("Status:", Status(9))
}`,
          expected: `Temperature: 21.5°C
Status: active
Status: suspended
Status: Status(9)`,
          hints: [
            "`fmt.Sprintf(\"%.1f°C\", float64(c))`: convert to the underlying type first.",
            "Use a `switch s { case Active: ... }` with a `default` for unknown values.",
            "In the default case print `int(s)`, not `s`: formatting `s` with `%v` would call `String()` again and recurse forever.",
          ],
          solution: `package main

import "fmt"

type Celsius float64

type Status int

const (
	Active Status = iota + 1
	Suspended
)

func (c Celsius) String() string {
	return fmt.Sprintf("%.1f°C", float64(c))
}

func (s Status) String() string {
	switch s {
	case Active:
		return "active"
	case Suspended:
		return "suspended"
	default:
		return fmt.Sprintf("Status(%d)", int(s))
	}
}

func main() {
	fmt.Println("Temperature:", Celsius(21.5))
	fmt.Println("Status:", Active)
	fmt.Println("Status:", Suspended)
	fmt.Println("Status:", Status(9))
}`,
          explain: "Starting the enum at `iota + 1` leaves `0` as an obviously invalid zero value, which catches uninitialised fields. For large enums, `go generate` with the `stringer` tool writes these methods for you.",
        },
        {
          id: "notifier",
          title: "One interface, many senders",
          task: "Finish the `SMS` notifier (truncate the message to `MaxLen` bytes) and make `Multi`, a slice of notifiers, satisfy `Notifier` too by joining each result with ` | `.",
          starter: `package main

import "fmt"

type Notifier interface {
	Notify(to, msg string) string
}

type Email struct{ From string }

func (e Email) Notify(to, msg string) string {
	return fmt.Sprintf("email %s -> %s: %s", e.From, to, msg)
}

type SMS struct{ MaxLen int }

// TODO: "sms -> <to>: <msg truncated to MaxLen>"
func (s SMS) Notify(to, msg string) string {
	return ""
}

// Multi fans out to every notifier it holds.
type Multi []Notifier

// TODO: call each notifier and join the results with " | ".
func (m Multi) Notify(to, msg string) string {
	return ""
}

func alert(n Notifier, to string) {
	fmt.Println(n.Notify(to, "disk usage at 91 percent"))
}

func main() {
	alert(Email{From: "ops@x.io"}, "asha")
	alert(SMS{MaxLen: 10}, "+91-98")
	alert(Multi{Email{From: "ops@x.io"}, SMS{MaxLen: 4}}, "ravi")
}`,
          expected: `email ops@x.io -> asha: disk usage at 91 percent
sms -> +91-98: disk usage
email ops@x.io -> ravi: disk usage at 91 percent | sms -> ravi: disk`,
          hints: [
            "Truncate with slicing, but only when needed: `if len(msg) > s.MaxLen { msg = msg[:s.MaxLen] }`.",
            "Collect results in a `[]string` and use `strings.Join(parts, \" | \")`. Remember to import `strings`.",
            "`Multi` is a named slice type, so you can `range` over the receiver directly.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
)

type Notifier interface {
	Notify(to, msg string) string
}

type Email struct{ From string }

func (e Email) Notify(to, msg string) string {
	return fmt.Sprintf("email %s -> %s: %s", e.From, to, msg)
}

type SMS struct{ MaxLen int }

func (s SMS) Notify(to, msg string) string {
	if len(msg) > s.MaxLen {
		msg = msg[:s.MaxLen]
	}
	return fmt.Sprintf("sms -> %s: %s", to, msg)
}

type Multi []Notifier

func (m Multi) Notify(to, msg string) string {
	parts := make([]string, 0, len(m))
	for _, n := range m {
		parts = append(parts, n.Notify(to, msg))
	}
	return strings.Join(parts, " | ")
}

func alert(n Notifier, to string) {
	fmt.Println(n.Notify(to, "disk usage at 91 percent"))
}

func main() {
	alert(Email{From: "ops@x.io"}, "asha")
	alert(SMS{MaxLen: 10}, "+91-98")
	alert(Multi{Email{From: "ops@x.io"}, SMS{MaxLen: 4}}, "ravi")
}`,
          explain: "`Multi` is the composite pattern: a collection of notifiers that is itself a notifier, so `alert` needs no changes. `io.MultiWriter` in the standard library is exactly this idea. Note that slicing a string cuts bytes, not characters: for user-facing text with non-ASCII runes, convert to `[]rune` first.",
        },
        {
          id: "type-switch",
          title: "Normalise untyped data",
          task: "Values decoded from JSON, CSV or config files often arrive as `any`. Implement `toFloat` with a type switch: accept `int`, `int64`, `float64` and numeric strings; return `not a number: \"abc\"` for bad strings and `unsupported type T` for anything else.",
          starter: `package main

import "fmt"

// TODO: use a type switch.
func toFloat(v any) (float64, error) {
	return 0, fmt.Errorf("unsupported type %T", v)
}

func main() {
	values := []any{1, int64(2), 2.5, "3.25", "abc", true, nil}
	sum := 0.0
	for _, v := range values {
		f, err := toFloat(v)
		if err != nil {
			fmt.Printf("%#v -> error: %v\\n", v, err)
			continue
		}
		sum += f
		fmt.Printf("%#v -> %g\\n", v, f)
	}
	fmt.Printf("sum = %g\\n", sum)
}`,
          expected: `1 -> 1
2 -> 2
2.5 -> 2.5
"3.25" -> 3.25
"abc" -> error: not a number: "abc"
true -> error: unsupported type bool
<nil> -> error: unsupported type <nil>
sum = 8.75`,
          hints: [
            "`switch x := v.(type) { case int: return float64(x), nil ... }`.",
            "For strings, `strconv.ParseFloat(x, 64)` and return `fmt.Errorf(\"not a number: %q\", x)` on failure.",
            "The `default` case can keep the starter's `unsupported type %T` error. `%T` of a nil interface prints `<nil>`.",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
)

func toFloat(v any) (float64, error) {
	switch x := v.(type) {
	case int:
		return float64(x), nil
	case int64:
		return float64(x), nil
	case float64:
		return x, nil
	case string:
		f, err := strconv.ParseFloat(x, 64)
		if err != nil {
			return 0, fmt.Errorf("not a number: %q", x)
		}
		return f, nil
	default:
		return 0, fmt.Errorf("unsupported type %T", v)
	}
}

func main() {
	values := []any{1, int64(2), 2.5, "3.25", "abc", true, nil}
	sum := 0.0
	for _, v := range values {
		f, err := toFloat(v)
		if err != nil {
			fmt.Printf("%#v -> error: %v\\n", v, err)
			continue
		}
		sum += f
		fmt.Printf("%#v -> %g\\n", v, f)
	}
	fmt.Printf("sum = %g\\n", sum)
}`,
          explain: "Each case gives `x` the concrete type, so `float64(x)` compiles. `int` and `int64` need separate cases: if you list them together (`case int, int64:`) then `x` stays `any` and the conversion will not compile. When unmarshalling JSON into `any`, every number becomes a `float64`, which is worth remembering.",
        },
        {
          id: "nil-interface",
          title: "The non-nil nil error",
          task: "User 1 exists, yet the program reports an error for it. Explain why, then fix `findUser` (and ideally `lookup`) so a missing user is the only error.",
          starter: `package main

import "fmt"

type NotFoundError struct{ ID int }

func (e *NotFoundError) Error() string {
	return fmt.Sprintf("user %d not found", e.ID)
}

var users = map[int]string{1: "Asha", 2: "Ravi"}

func lookup(id int) (string, *NotFoundError) {
	name, ok := users[id]
	if !ok {
		return "", &NotFoundError{ID: id}
	}
	return name, nil
}

func findUser(id int) (string, error) {
	name, nf := lookup(id)
	return name, nf
}

func main() {
	for _, id := range []int{1, 3} {
		name, err := findUser(id)
		if err != nil {
			fmt.Println("error:", err)
			continue
		}
		fmt.Println("found:", name)
	}
}`,
          expected: `found: Asha
error: user 3 not found`,
          hints: [
            "Print `fmt.Printf(\"%T %v\\n\", err, err == nil)` for id 1. What is the dynamic type?",
            "`nf` is a nil `*NotFoundError`. Converting it to `error` produces an interface with a type and a nil value, which is not equal to `nil`.",
            "Best fix: make `lookup` return `error`, and return a literal `nil` on success.",
          ],
          solution: `package main

import "fmt"

type NotFoundError struct{ ID int }

func (e *NotFoundError) Error() string {
	return fmt.Sprintf("user %d not found", e.ID)
}

var users = map[int]string{1: "Asha", 2: "Ravi"}

func lookup(id int) (string, error) {
	name, ok := users[id]
	if !ok {
		return "", &NotFoundError{ID: id}
	}
	return name, nil
}

func findUser(id int) (string, error) {
	name, err := lookup(id)
	if err != nil {
		return "", err
	}
	return name, nil
}

func main() {
	for _, id := range []int{1, 3} {
		name, err := findUser(id)
		if err != nil {
			fmt.Println("error:", err)
			continue
		}
		fmt.Println("found:", name)
	}
}`,
          explain: "In the starter, `return name, nf` converts a nil `*NotFoundError` into an `error` holding (type `*NotFoundError`, value nil), which is non-nil. `fmt` then calls `Error()` on a nil pointer, and it printed `<nil>` only because `fmt` recovers from that panic for you. The rule: functions return the `error` interface, never a concrete error pointer, and the success path returns a literal `nil`.",
        },
      ],
      interview: [
        { q: "How does a type implement an interface in Go?", a: "Implicitly: if it has all the methods with matching signatures, it satisfies the interface. No declaration is needed, so interfaces can be defined by the consumer after the fact." },
        { q: "When is an interface value nil?", a: "Only when both its dynamic type and its value are nil. An interface holding a nil pointer of a concrete type is non-nil, the classic source of 'err != nil' bugs." },
        { q: "What does 'accept interfaces, return structs' mean?", a: "Parameters should be the smallest interface the function needs (easy to fake in tests and flexible for callers); return values should be concrete types so callers get the full API and you avoid premature abstraction." },
      ],
    },
    {
      id: "error-handling",
      title: "Errors as values",
      summary: "Return, wrap, inspect and combine errors the idiomatic way, and know when a panic is actually justified.",
      minutes: 35,
      theory: [
        { type: "p", text: "Go has no exceptions for ordinary failures. A function that can fail returns an `error` as its last result, and the caller checks it right away. It is verbose, but every failure path is visible in the code, which is why Go services are easy to reason about at 3 a.m." },
        { type: "code", label: "The shape you will write a thousand times", code: "user, err := repo.Find(ctx, id)\nif err != nil {\n\treturn nil, fmt.Errorf(\"load user %d: %w\", id, err)\n}" },
        { type: "h", text: "Wrapping with %w" },
        { type: "p", text: "`fmt.Errorf` with `%w` wraps an error: the message gains context (`load user 7: not found`) while the original stays reachable for inspection. Use `%v` instead when you deliberately want to hide the cause from callers, for example at an API boundary." },
        { type: "h", text: "Inspecting: errors.Is and errors.As" },
        { type: "list", items: [
          "Sentinel errors are package-level values: `var ErrNotFound = errors.New(\"not found\")`. Check them with `errors.Is(err, ErrNotFound)`, which walks the whole wrap chain. `err == ErrNotFound` breaks as soon as anyone wraps.",
          "Custom error types carry data: `type ValidationError struct{ Field string }`. Extract them with `var ve *ValidationError; if errors.As(err, &ve) { ... ve.Field ... }`.",
          "`errors.Join(err1, err2)` combines several errors into one. `Is` and `As` match any of them, which is ideal for validation.",
        ] },
        { type: "tip", text: "Add context once per layer, and describe what that layer was doing, not \"failed to\": `create order 42: reserve stock: connection refused` reads like a stack trace without the noise." },
        { type: "warn", text: "Do not log and return the same error. Each error should be handled exactly once: either wrap and return it, or log it (and degrade or respond). Doing both produces duplicate log lines all the way up the stack." },
        { type: "h", text: "panic is not for control flow" },
        { type: "p", text: "`panic` is for programmer errors and impossible states: a nil map you forgot to `make`, an index out of range, a broken invariant during start-up (`regexp.MustCompile`). Expected failures, like bad input, a missing row or a network timeout, are `error` values. HTTP servers recover panics per request so one bug does not kill the process, but that is a safety net, not a design." },
      ],
      example: {
        title: "Sentinels, custom types, wrapping and joining",
        code: `package main

import (
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("not found")

type ValidationError struct {
	Field, Reason string
}

func (e *ValidationError) Error() string { return e.Field + ": " + e.Reason }

func getUser(id int) (string, error) {
	if id <= 0 {
		return "", &ValidationError{Field: "id", Reason: "must be positive"}
	}
	if id != 1 {
		return "", fmt.Errorf("getUser(%d): %w", id, ErrNotFound)
	}
	return "Asha", nil
}

func main() {
	for _, id := range []int{1, 42, -1} {
		name, err := getUser(id)
		var ve *ValidationError
		switch {
		case err == nil:
			fmt.Println("200 ->", name)
		case errors.Is(err, ErrNotFound):
			fmt.Println("404 ->", err)
		case errors.As(err, &ve):
			fmt.Println("400 -> field", ve.Field, "-", ve.Reason)
		default:
			fmt.Println("500 ->", err)
		}
	}

	joined := errors.Join(errors.New("name is required"), errors.New("email is invalid"))
	fmt.Println(joined)

	deep := fmt.Errorf("handler: %w", fmt.Errorf("service: %w", ErrNotFound))
	fmt.Println(deep, "| is ErrNotFound:", errors.Is(deep, ErrNotFound))
}`,
        output: `200 -> Asha
404 -> getUser(42): not found
400 -> field id - must be positive
name is required
email is invalid
handler: service: not found | is ErrNotFound: true`,
        notes: [
          "`errors.As` needs a pointer to a variable of the target type: here `&ve`, where `ve` is a `*ValidationError`.",
          "A joined error prints each error on its own line.",
        ],
      },
      challenges: [
        {
          id: "parse-port",
          title: "Return errors with context",
          task: "Implement `parsePort`. Wrap the `strconv.Atoi` error as `invalid port \"<s>\": <cause>` using `%w`, and reject numbers outside 1–65535 with `port N out of range 1-65535`.",
          starter: `package main

import "fmt"

// TODO: parse s with strconv.Atoi and validate the range.
func parsePort(s string) (int, error) {
	return 0, nil
}

func main() {
	for _, s := range []string{"8080", "abc", "70000", ""} {
		port, err := parsePort(s)
		if err != nil {
			fmt.Printf("%q -> error: %v\\n", s, err)
			continue
		}
		fmt.Printf("%q -> %d\\n", s, port)
	}
}`,
          expected: `"8080" -> 8080
"abc" -> error: invalid port "abc": strconv.Atoi: parsing "abc": invalid syntax
"70000" -> error: port 70000 out of range 1-65535
"" -> error: invalid port "": strconv.Atoi: parsing "": invalid syntax`,
          hints: [
            "Import `strconv` and call `n, err := strconv.Atoi(s)`.",
            "`return 0, fmt.Errorf(\"invalid port %q: %w\", s, err)`.",
            "Declare `const minPort, maxPort = 1, 65535` rather than scattering magic numbers.",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
)

const (
	minPort = 1
	maxPort = 65535
)

func parsePort(s string) (int, error) {
	n, err := strconv.Atoi(s)
	if err != nil {
		return 0, fmt.Errorf("invalid port %q: %w", s, err)
	}
	if n < minPort || n > maxPort {
		return 0, fmt.Errorf("port %d out of range %d-%d", n, minPort, maxPort)
	}
	return n, nil
}

func main() {
	for _, s := range []string{"8080", "abc", "70000", ""} {
		port, err := parsePort(s)
		if err != nil {
			fmt.Printf("%q -> error: %v\\n", s, err)
			continue
		}
		fmt.Printf("%q -> %d\\n", s, port)
	}
}`,
          explain: "Because the cause is wrapped with `%w`, a caller can still do `errors.Is(err, strconv.ErrSyntax)` to tell \"not a number\" apart from \"out of range\". Returning the zero value alongside a non-nil error is the convention: callers must not use the first result when `err != nil`.",
        },
        {
          id: "wrap-and-is",
          title: "Wrap in the service, inspect in the handler",
          task: "Three layers: a repository returns sentinel errors, the service adds context with `%w` (`register <email>: ...`, `login <email>: ...`), and `status` maps errors to HTTP codes with `errors.Is`: not found → 404, conflict → 409, anything else → 500, nil → 200.",
          starter: `package main

import (
	"errors"
	"fmt"
)

var (
	ErrNotFound = errors.New("not found")
	ErrConflict = errors.New("conflict")
)

type Repo struct{ emails map[string]int }

func (r *Repo) FindByEmail(email string) (int, error) {
	if id, ok := r.emails[email]; ok {
		return id, nil
	}
	return 0, ErrNotFound
}

func (r *Repo) Insert(email string) (int, error) {
	if _, ok := r.emails[email]; ok {
		return 0, ErrConflict
	}
	id := len(r.emails) + 1
	r.emails[email] = id
	return id, nil
}

// TODO: wrap errors as "register <email>: <err>".
func Register(r *Repo, email string) (int, error) {
	return r.Insert(email)
}

// TODO: wrap errors as "login <email>: <err>".
func Login(r *Repo, email string) (int, error) {
	return r.FindByEmail(email)
}

// TODO: map errors to status codes with errors.Is.
func status(err error) int {
	if err == nil {
		return 200
	}
	return 500
}

func main() {
	r := &Repo{emails: map[string]int{"asha@x.io": 1}}
	report := func(op string, id int, err error) {
		fmt.Printf("%-8s status=%d id=%d err=%v\\n", op, status(err), id, err)
	}

	id, err := Register(r, "ravi@x.io")
	report("register", id, err)
	id, err = Register(r, "asha@x.io")
	report("register", id, err)
	id, err = Login(r, "meera@x.io")
	report("login", id, err)
	id, err = Login(r, "ravi@x.io")
	report("login", id, err)
}`,
          expected: `register status=200 id=2 err=<nil>
register status=409 id=0 err=register asha@x.io: conflict
login    status=404 id=0 err=login meera@x.io: not found
login    status=200 id=2 err=<nil>`,
          hints: [
            "In `Register`: `id, err := r.Insert(email); if err != nil { return 0, fmt.Errorf(\"register %s: %w\", email, err) }`.",
            "`status` is a tagless `switch` with cases like `errors.Is(err, ErrNotFound)`.",
            "Try replacing `errors.Is` with `==` after wrapping: the 404 and 409 turn into 500s. That is why `errors.Is` exists.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"net/http"
)

var (
	ErrNotFound = errors.New("not found")
	ErrConflict = errors.New("conflict")
)

type Repo struct{ emails map[string]int }

func (r *Repo) FindByEmail(email string) (int, error) {
	if id, ok := r.emails[email]; ok {
		return id, nil
	}
	return 0, ErrNotFound
}

func (r *Repo) Insert(email string) (int, error) {
	if _, ok := r.emails[email]; ok {
		return 0, ErrConflict
	}
	id := len(r.emails) + 1
	r.emails[email] = id
	return id, nil
}

func Register(r *Repo, email string) (int, error) {
	id, err := r.Insert(email)
	if err != nil {
		return 0, fmt.Errorf("register %s: %w", email, err)
	}
	return id, nil
}

func Login(r *Repo, email string) (int, error) {
	id, err := r.FindByEmail(email)
	if err != nil {
		return 0, fmt.Errorf("login %s: %w", email, err)
	}
	return id, nil
}

func status(err error) int {
	switch {
	case err == nil:
		return http.StatusOK
	case errors.Is(err, ErrNotFound):
		return http.StatusNotFound
	case errors.Is(err, ErrConflict):
		return http.StatusConflict
	default:
		return http.StatusInternalServerError
	}
}

func main() {
	r := &Repo{emails: map[string]int{"asha@x.io": 1}}
	report := func(op string, id int, err error) {
		fmt.Printf("%-8s status=%d id=%d err=%v\\n", op, status(err), id, err)
	}

	id, err := Register(r, "ravi@x.io")
	report("register", id, err)
	id, err = Register(r, "asha@x.io")
	report("register", id, err)
	id, err = Login(r, "meera@x.io")
	report("login", id, err)
	id, err = Login(r, "ravi@x.io")
	report("login", id, err)
}`,
          explain: "This is the layering used in real Go services: the repository speaks in domain sentinels, the service adds \"what was I doing\" context, and only the transport layer turns errors into status codes. Using `net/http`'s named constants instead of raw numbers keeps the mapping self-documenting.",
        },
        {
          id: "validation-join",
          title: "Collect every validation error",
          task: "Implement `validate` so it reports all problems at once: `name is required`, `email must contain @`, `age must be at least 18`. Return each as a `*FieldError` combined with `errors.Join`, or `nil` when the input is valid.",
          starter: `package main

import (
	"errors"
	"fmt"
)

type FieldError struct {
	Field, Msg string
}

func (e *FieldError) Error() string { return e.Field + " " + e.Msg }

type Signup struct {
	Name, Email string
	Age         int
}

// TODO: collect a *FieldError per problem and combine them with errors.Join.
func validate(s Signup) error {
	return nil
}

func main() {
	inputs := []Signup{
		{Name: "Asha", Email: "asha@x.io", Age: 30},
		{Name: "", Email: "nope", Age: 15},
		{Name: "Ravi", Email: "ravi@x.io", Age: -1},
	}
	for i, in := range inputs {
		err := validate(in)
		if err == nil {
			fmt.Printf("#%d ok\\n", i)
			continue
		}
		var fe *FieldError
		if errors.As(err, &fe) {
			fmt.Printf("#%d first invalid field: %s\\n", i, fe.Field)
		}
		fmt.Printf("#%d all errors:\\n%v\\n", i, err)
	}
}`,
          expected: `#0 ok
#1 first invalid field: name
#1 all errors:
name is required
email must contain @
age must be at least 18
#2 first invalid field: age
#2 all errors:
age must be at least 18`,
          hints: [
            "Start with `var errs []error` and `append` a `&FieldError{Field: \"name\", Msg: \"is required\"}` for each failed rule.",
            "`errors.Join(errs...)` returns `nil` when the slice is empty, so you can return it unconditionally.",
            "`strings.Contains(s.Email, \"@\")` is enough for this exercise. Name the minimum age as a constant.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"strings"
)

const minAge = 18

type FieldError struct {
	Field, Msg string
}

func (e *FieldError) Error() string { return e.Field + " " + e.Msg }

type Signup struct {
	Name, Email string
	Age         int
}

func validate(s Signup) error {
	var errs []error
	if s.Name == "" {
		errs = append(errs, &FieldError{Field: "name", Msg: "is required"})
	}
	if !strings.Contains(s.Email, "@") {
		errs = append(errs, &FieldError{Field: "email", Msg: "must contain @"})
	}
	if s.Age < minAge {
		errs = append(errs, &FieldError{Field: "age", Msg: fmt.Sprintf("must be at least %d", minAge)})
	}
	return errors.Join(errs...)
}

func main() {
	inputs := []Signup{
		{Name: "Asha", Email: "asha@x.io", Age: 30},
		{Name: "", Email: "nope", Age: 15},
		{Name: "Ravi", Email: "ravi@x.io", Age: -1},
	}
	for i, in := range inputs {
		err := validate(in)
		if err == nil {
			fmt.Printf("#%d ok\\n", i)
			continue
		}
		var fe *FieldError
		if errors.As(err, &fe) {
			fmt.Printf("#%d first invalid field: %s\\n", i, fe.Field)
		}
		fmt.Printf("#%d all errors:\\n%v\\n", i, err)
	}
}`,
          explain: "Returning every problem at once is far friendlier for API clients than failing on the first one. `errors.As` on a joined error finds the first match. To get all of them, type-assert the joined error to `interface{ Unwrap() []error }` and loop, which is how you would build a `{\"errors\": {...}}` JSON response.",
        },
        {
          id: "retry-transient",
          title: "Retry only what is retryable",
          task: "Implement `retry(attempts, op)`. Retry only while `op` returns a `*TemporaryError` (it may be wrapped, so use `errors.As`). Return `nil` on success, return non-temporary errors immediately, and after the last attempt return `giving up after N attempts: <last error>`, wrapped so callers can still inspect it.",
          starter: `package main

import (
	"errors"
	"fmt"
)

type TemporaryError struct{ Op string }

func (e *TemporaryError) Error() string { return e.Op + ": temporarily unavailable" }

var ErrPermanent = errors.New("invalid credentials")

// TODO: implement the retry policy described in the task.
func retry(attempts int, op func(attempt int) error) error {
	return op(1)
}

func main() {
	flaky := func(attempt int) error {
		fmt.Println("  flaky attempt", attempt)
		if attempt < 3 {
			return fmt.Errorf("call payments: %w", &TemporaryError{Op: "payments"})
		}
		return nil
	}
	down := func(attempt int) error {
		fmt.Println("  down attempt", attempt)
		return &TemporaryError{Op: "ledger"}
	}
	denied := func(attempt int) error {
		fmt.Println("  denied attempt", attempt)
		return fmt.Errorf("auth: %w", ErrPermanent)
	}

	cases := []struct {
		name string
		op   func(int) error
	}{{"flaky", flaky}, {"down", down}, {"denied", denied}}

	for _, c := range cases {
		fmt.Println(c.name + ":")
		err := retry(3, c.op)
		var te *TemporaryError
		fmt.Printf("  result: %v | temporary=%v permanent=%v\\n", err, errors.As(err, &te), errors.Is(err, ErrPermanent))
	}
}`,
          expected: `flaky:
  flaky attempt 1
  flaky attempt 2
  flaky attempt 3
  result: <nil> | temporary=false permanent=false
down:
  down attempt 1
  down attempt 2
  down attempt 3
  result: giving up after 3 attempts: ledger: temporarily unavailable | temporary=true permanent=false
denied:
  denied attempt 1
  result: auth: invalid credentials | temporary=false permanent=true`,
          hints: [
            "Loop `for attempt := 1; attempt <= attempts; attempt++`, keeping the last error in a variable declared before the loop.",
            "Inside the loop: success → `return nil`; `!errors.As(err, &te)` → `return err` immediately.",
            "After the loop: `return fmt.Errorf(\"giving up after %d attempts: %w\", attempts, lastErr)`.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
)

type TemporaryError struct{ Op string }

func (e *TemporaryError) Error() string { return e.Op + ": temporarily unavailable" }

var ErrPermanent = errors.New("invalid credentials")

func retry(attempts int, op func(attempt int) error) error {
	var lastErr error
	for attempt := 1; attempt <= attempts; attempt++ {
		err := op(attempt)
		if err == nil {
			return nil
		}
		var te *TemporaryError
		if !errors.As(err, &te) {
			return err
		}
		lastErr = err
	}
	return fmt.Errorf("giving up after %d attempts: %w", attempts, lastErr)
}

func main() {
	flaky := func(attempt int) error {
		fmt.Println("  flaky attempt", attempt)
		if attempt < 3 {
			return fmt.Errorf("call payments: %w", &TemporaryError{Op: "payments"})
		}
		return nil
	}
	down := func(attempt int) error {
		fmt.Println("  down attempt", attempt)
		return &TemporaryError{Op: "ledger"}
	}
	denied := func(attempt int) error {
		fmt.Println("  denied attempt", attempt)
		return fmt.Errorf("auth: %w", ErrPermanent)
	}

	cases := []struct {
		name string
		op   func(int) error
	}{{"flaky", flaky}, {"down", down}, {"denied", denied}}

	for _, c := range cases {
		fmt.Println(c.name + ":")
		err := retry(3, c.op)
		var te *TemporaryError
		fmt.Printf("  result: %v | temporary=%v permanent=%v\\n", err, errors.As(err, &te), errors.Is(err, ErrPermanent))
	}
}`,
          explain: "Classifying errors by type rather than by message string is what makes this robust: the payments call wrapped its temporary error and `errors.As` still found it. A production version would also sleep with exponential backoff and jitter between attempts and stop early when a `context.Context` is cancelled, which you will add in the concurrency level.",
        },
      ],
      interview: [
        { q: "What is the difference between errors.Is and errors.As?", a: "errors.Is compares against a specific value (a sentinel like io.EOF) anywhere in the wrap chain. errors.As finds the first error in the chain of a given type and assigns it to your variable, so you can read its fields." },
        { q: "%w vs %v in fmt.Errorf?", a: "%w wraps the cause so errors.Is/As can see it; %v only copies its text. Use %v when you intentionally don't want callers to depend on an internal error." },
        { q: "When is panic appropriate in Go?", a: "For unrecoverable programmer errors or broken invariants, typically during initialisation (Must* helpers). Never for expected failures like bad input or I/O errors; those are returned as error values." },
      ],
    },
    {
      id: "packages-modules",
      title: "Packages & modules",
      summary: "Lay out a real project, control visibility with `internal/`, understand init order, and manage dependencies with go.mod.",
      minutes: 30,
      theory: [
        { type: "p", text: "A package is one directory of `.go` files that share a `package` name. A module is a tree of packages with a `go.mod` at its root, and the module path (`github.com/you/billing`) is the prefix of every import path inside it. Package names are short, lower-case, and describe what the package provides: `user`, `payment`, `httpapi`, never `utils` or `common`." },
        { type: "code", label: "A typical service layout", code: "billing/\n├── go.mod                  module github.com/you/billing\n├── go.sum\n├── cmd/\n│   ├── api/main.go         package main: wiring only (config, DB, router)\n│   └── worker/main.go\n├── internal/               importable only from inside billing/\n│   ├── invoice/            package invoice: domain types + service\n│   ├── postgres/           package postgres: repository implementations\n│   └── httpapi/            package httpapi: handlers, middleware\n└── pkg/                    (optional) code you intend others to import" },
        { type: "h", text: "Visibility" },
        { type: "list", items: [
          "Capitalised identifiers are exported from a package; lower-case ones are private to it. There is no `protected`.",
          "A package under `internal/` can only be imported by code rooted at the parent of `internal`. The compiler enforces it, which makes it the best way to keep implementation details out of other teams' hands.",
          "Import cycles are a compile error. If two packages need each other, extract the shared types into a third package or introduce an interface on the consumer side.",
        ] },
        { type: "h", text: "Initialisation order" },
        { type: "p", text: "Before `main` runs, Go initialises every imported package depth-first, each exactly once. Within a package, package-level variables are initialised in dependency order (not file order), then every `init()` function runs, in the order they appear. A file may have several `init` functions." },
        { type: "warn", text: "Keep `init()` small and side-effect free: registering a driver is fine, but opening DB connections or reading env vars there makes code untestable and start-up order surprising. Prefer explicit setup in `main`." },
        { type: "h", text: "go.mod, go.sum and versions" },
        { type: "list", items: [
          "`go get github.com/gofiber/fiber/v2@v2.52.5` adds or upgrades a dependency; `go get pkg@none` removes it. `go mod tidy` adds what is missing and drops what is unused.",
          "`go.sum` holds cryptographic hashes of every module version used. Commit it: it makes builds reproducible and tamper-evident.",
          "Semantic import versioning: from v2 onwards, the major version is part of the import path (`/v2`), so v1 and v2 of the same module can coexist.",
          "Minimal version selection (MVS): Go picks, for each module, the highest of the minimum versions anyone requires, not the newest available. Builds do not change just because a new release came out.",
          "`replace` points a module at a local directory or a fork; `go mod vendor` copies dependencies into `vendor/`; `go work` (a `go.work` file) lets you develop several modules side by side without `replace`.",
        ] },
        { type: "tip", text: "These challenges run as a single `main` package, so each \"package\" is simulated with a comment banner. Imagine each banner is a separate directory: the design rules are the same." },
      ],
      example: {
        title: "Who runs first?",
        code: `package main

import "fmt"

var config = loadConfig()
var greeting = "hello from " + appName // depends on appName...
var appName = "practice"               // ...so this is initialised first

func loadConfig() map[string]string {
	fmt.Println("1. package var config initialised")
	return map[string]string{"env": "dev"}
}

func init() {
	fmt.Println("2. first init()")
}

func init() {
	fmt.Println("3. second init(), env =", config["env"])
}

func main() {
	fmt.Println("4. main():", greeting)
}`,
        output: `1. package var config initialised
2. first init()
3. second init(), env = dev
4. main(): hello from practice`,
        notes: [
          "`greeting` is declared before `appName` yet sees its value, because package-level variables are initialised in dependency order.",
          "In a multi-package program, every imported package would finish all of these steps before this package even starts.",
        ],
      },
      challenges: [
        {
          id: "init-order",
          title: "Control start-up order",
          task: "Make the program print the expected lines in this exact order. Initialise `settings` from `buildDefaults()` as a package-level variable, and add two `init` functions that register `health` and then `users` (each printing `init: registered <name>`). Do not touch `main`.",
          starter: `package main

import (
	"fmt"
	"maps"
	"slices"
)

var registry = map[string]bool{}

// TODO: initialise settings with buildDefaults() at package level.
var settings map[string]string

func buildDefaults() map[string]string {
	fmt.Println("var: building defaults")
	return map[string]string{"mode": "strict"}
}

func register(name string) {
	registry[name] = true
	fmt.Println("init: registered", name)
}

// TODO: two init functions: register "health", then "users".

func main() {
	names := slices.Sorted(maps.Keys(registry))
	fmt.Println("main: mode =", settings["mode"])
	fmt.Println("main: starting with", len(names), "handlers", names)
}`,
          expected: `var: building defaults
init: registered health
init: registered users
main: mode = strict
main: starting with 2 handlers [health users]`,
          hints: [
            "`var settings = buildDefaults()` runs before any `init`.",
            "You can declare `func init()` more than once in the same file. They run top to bottom.",
          ],
          solution: `package main

import (
	"fmt"
	"maps"
	"slices"
)

var registry = map[string]bool{}

var settings = buildDefaults()

func buildDefaults() map[string]string {
	fmt.Println("var: building defaults")
	return map[string]string{"mode": "strict"}
}

func register(name string) {
	registry[name] = true
	fmt.Println("init: registered", name)
}

func init() {
	register("health")
}

func init() {
	register("users")
}

func main() {
	names := slices.Sorted(maps.Keys(registry))
	fmt.Println("main: mode =", settings["mode"])
	fmt.Println("main: starting with", len(names), "handlers", names)
}`,
          explain: "Variables first, then `init` functions in source order, then `main`. Within a multi-file package, files are presented to the compiler in file-name order, so relying on `init` order across files is fragile. That is another reason to keep `init` independent.",
        },
        {
          id: "driver-registry",
          title: "The database/sql registry pattern",
          task: "`database/sql` lets drivers register themselves from `init()` (that is why you write `import _ \"github.com/lib/pq\"`). Implement the registry: `Register` panics on a nil driver or a duplicate name (`driver: Register called twice for <name>`), `Open` returns `unknown driver \"<name>\" (forgotten import?)` for unknown names, and `Drivers` returns the sorted names.",
          starter: `package main

import "fmt"

// ---- package driver (internal/driver/driver.go) ----

type Driver interface {
	Open(dsn string) (string, error)
}

var drivers = map[string]Driver{}

// TODO: panic on nil or duplicate, otherwise store.
func Register(name string, d Driver) {}

// TODO: look the driver up and call its Open.
func Open(name, dsn string) (string, error) {
	return "", nil
}

// TODO: return the registered names, sorted.
func Drivers() []string {
	return nil
}

// ---- package postgres (internal/postgres/driver.go) ----

type pgDriver struct{}

func (pgDriver) Open(dsn string) (string, error) { return "pg conn to " + dsn, nil }

func init() { Register("postgres", pgDriver{}) }

// ---- package sqlite (internal/sqlite/driver.go) ----

type liteDriver struct{}

func (liteDriver) Open(dsn string) (string, error) { return "sqlite file " + dsn, nil }

func init() { Register("sqlite", liteDriver{}) }

// ---- package main (cmd/app/main.go) ----

func main() {
	fmt.Println("drivers:", Drivers())
	for _, name := range []string{"postgres", "sqlite", "mysql"} {
		conn, err := Open(name, "app.db")
		if err != nil {
			fmt.Println("error:", err)
			continue
		}
		fmt.Println(conn)
	}

	func() {
		defer func() {
			if r := recover(); r != nil {
				fmt.Println("recovered:", r)
			}
		}()
		Register("postgres", pgDriver{})
	}()
}`,
          expected: `drivers: [postgres sqlite]
pg conn to app.db
sqlite file app.db
error: unknown driver "mysql" (forgotten import?)
recovered: driver: Register called twice for postgres`,
          hints: [
            "`if _, dup := drivers[name]; dup { panic(\"driver: Register called twice for \" + name) }`.",
            "`Open`: `d, ok := drivers[name]; if !ok { return \"\", fmt.Errorf(\"unknown driver %q (forgotten import?)\", name) }`.",
            "`slices.Sorted(maps.Keys(drivers))` returns sorted keys in one line (Go 1.23+).",
          ],
          solution: `package main

import (
	"fmt"
	"maps"
	"slices"
)

// ---- package driver (internal/driver/driver.go) ----

type Driver interface {
	Open(dsn string) (string, error)
}

var drivers = map[string]Driver{}

func Register(name string, d Driver) {
	if d == nil {
		panic("driver: Register driver is nil")
	}
	if _, dup := drivers[name]; dup {
		panic("driver: Register called twice for " + name)
	}
	drivers[name] = d
}

func Open(name, dsn string) (string, error) {
	d, ok := drivers[name]
	if !ok {
		return "", fmt.Errorf("unknown driver %q (forgotten import?)", name)
	}
	return d.Open(dsn)
}

func Drivers() []string {
	return slices.Sorted(maps.Keys(drivers))
}

// ---- package postgres (internal/postgres/driver.go) ----

type pgDriver struct{}

func (pgDriver) Open(dsn string) (string, error) { return "pg conn to " + dsn, nil }

func init() { Register("postgres", pgDriver{}) }

// ---- package sqlite (internal/sqlite/driver.go) ----

type liteDriver struct{}

func (liteDriver) Open(dsn string) (string, error) { return "sqlite file " + dsn, nil }

func init() { Register("sqlite", liteDriver{}) }

// ---- package main (cmd/app/main.go) ----

func main() {
	fmt.Println("drivers:", Drivers())
	for _, name := range []string{"postgres", "sqlite", "mysql"} {
		conn, err := Open(name, "app.db")
		if err != nil {
			fmt.Println("error:", err)
			continue
		}
		fmt.Println(conn)
	}

	func() {
		defer func() {
			if r := recover(); r != nil {
				fmt.Println("recovered:", r)
			}
		}()
		Register("postgres", pgDriver{})
	}()
}`,
          explain: "Registering twice is a programming mistake made at start-up, so panicking is the right call, exactly what `database/sql` and `image` do. A missing driver at `Open` time depends on runtime input, so it is an error. In a real project, `main` would `import _ \"example.com/app/internal/postgres\"` purely for its `init` side effect. The real `database/sql` also guards the map with a mutex.",
        },
        {
          id: "parse-go-mod",
          title: "Read a go.mod file",
          task: "Parse the embedded `go.mod` into a `Mod`. Support the `module` and `go` directives, single-line `require` and `require ( ... )` blocks, and mark requirements ending in `// indirect`. Use `bufio.Scanner` and `strings.Fields`.",
          starter: `package main

import "fmt"

const src = \`module github.com/arvind/billing

go 1.24

require github.com/google/uuid v1.6.0

require (
	github.com/gofiber/fiber/v2 v2.52.5
	golang.org/x/sync v0.8.0 // indirect
)
\`

type Req struct {
	Path, Version string
	Indirect      bool
}

type Mod struct {
	Module, Go string
	Require    []Req
}

// TODO: scan line by line; track whether you are inside a require ( ... ) block.
func parseGoMod(text string) Mod {
	return Mod{}
}

func main() {
	m := parseGoMod(src)
	fmt.Println("module:", m.Module)
	fmt.Println("go:", m.Go)
	direct := 0
	for _, r := range m.Require {
		suffix := ""
		if r.Indirect {
			suffix = " (indirect)"
		} else {
			direct++
		}
		fmt.Printf("require %s %s%s\\n", r.Path, r.Version, suffix)
	}
	fmt.Println("direct deps:", direct)
}`,
          expected: `module: github.com/arvind/billing
go: 1.24
require github.com/google/uuid v1.6.0
require github.com/gofiber/fiber/v2 v2.52.5
require golang.org/x/sync v0.8.0 (indirect)
direct deps: 2`,
          hints: [
            "`sc := bufio.NewScanner(strings.NewReader(text)); for sc.Scan() { f := strings.Fields(sc.Text()) ... }` and skip empty lines.",
            "Keep an `inBlock bool`: `require (` sets it, `)` clears it. Inside the block, `f[0]` and `f[1]` are path and version.",
            "A requirement is indirect when its fields end with `\"//\", \"indirect\"`. Extract a helper `parseReq(fields []string) Req` to avoid duplicating it for both require forms.",
          ],
          solution: `package main

import (
	"bufio"
	"fmt"
	"strings"
)

const src = \`module github.com/arvind/billing

go 1.24

require github.com/google/uuid v1.6.0

require (
	github.com/gofiber/fiber/v2 v2.52.5
	golang.org/x/sync v0.8.0 // indirect
)
\`

type Req struct {
	Path, Version string
	Indirect      bool
}

type Mod struct {
	Module, Go string
	Require    []Req
}

func parseReq(f []string) Req {
	return Req{Path: f[0], Version: f[1], Indirect: len(f) >= 4 && f[2] == "//" && f[3] == "indirect"}
}

func parseGoMod(text string) Mod {
	var m Mod
	inBlock := false
	sc := bufio.NewScanner(strings.NewReader(text))
	for sc.Scan() {
		f := strings.Fields(sc.Text())
		switch {
		case len(f) == 0:
			continue
		case inBlock && f[0] == ")":
			inBlock = false
		case inBlock && len(f) >= 2:
			m.Require = append(m.Require, parseReq(f))
		case f[0] == "module" && len(f) == 2:
			m.Module = f[1]
		case f[0] == "go" && len(f) == 2:
			m.Go = f[1]
		case f[0] == "require" && len(f) == 2 && f[1] == "(":
			inBlock = true
		case f[0] == "require" && len(f) >= 3:
			m.Require = append(m.Require, parseReq(f[1:]))
		}
	}
	return m
}

func main() {
	m := parseGoMod(src)
	fmt.Println("module:", m.Module)
	fmt.Println("go:", m.Go)
	direct := 0
	for _, r := range m.Require {
		suffix := ""
		if r.Indirect {
			suffix = " (indirect)"
		} else {
			direct++
		}
		fmt.Printf("require %s %s%s\\n", r.Path, r.Version, suffix)
	}
	fmt.Println("direct deps:", direct)
}`,
          explain: "An `// indirect` dependency is one your module does not import directly; it is listed so the build is reproducible. In real tooling you would use `golang.org/x/mod/modfile` rather than hand-parsing, but a tagless `switch` over line shapes is a pattern you will reuse for every small line-oriented format.",
        },
        {
          id: "mvs-select",
          title: "Minimal version selection",
          task: "Several modules in your build require different minimum versions of the same dependency. Implement `compareSemver` (numeric, not lexical: `v0.10.0` is newer than `v0.8.0`) and `selectVersions`, which picks the highest required version per module, the core of Go's MVS. Print the result sorted by module path.",
          starter: `package main

import (
	"fmt"
	"strings"
)

type Requirement struct {
	Module, Version string
}

// TODO: compare "vMAJOR.MINOR.PATCH" numerically; return -1, 0 or 1.
func compareSemver(a, b string) int {
	return strings.Compare(a, b)
}

// TODO: for each module keep the highest required version (use compareSemver).
func selectVersions(reqs []Requirement) map[string]string {
	return nil
}

func main() {
	reqs := []Requirement{
		{"github.com/gofiber/fiber/v2", "v2.50.0"},
		{"golang.org/x/sync", "v0.8.0"},
		{"github.com/gofiber/fiber/v2", "v2.52.5"},
		{"golang.org/x/sync", "v0.10.0"},
		{"github.com/google/uuid", "v1.6.0"},
	}
	selected := selectVersions(reqs)
	mods := make([]string, 0, len(selected))
	for m := range selected {
		mods = append(mods, m)
	}
	// TODO: sort mods
	for _, m := range mods {
		fmt.Println(m, selected[m])
	}
	fmt.Println("compare v1.9.0 v1.10.0 =", compareSemver("v1.9.0", "v1.10.0"))
}`,
          expected: `github.com/gofiber/fiber/v2 v2.52.5
github.com/google/uuid v1.6.0
golang.org/x/sync v0.10.0
compare v1.9.0 v1.10.0 = -1`,
          hints: [
            "Parse with `strings.Split(strings.TrimPrefix(v, \"v\"), \".\")` and `strconv.Atoi` into `[3]int`.",
            "Compare component by component with `cmp.Compare(x[i], y[i])` and return the first non-zero result.",
            "`selectVersions`: `if cur, ok := out[r.Module]; !ok || compareSemver(r.Version, cur) > 0 { out[r.Module] = r.Version }`. Then `sort.Strings(mods)` in `main`.",
          ],
          solution: `package main

import (
	"cmp"
	"fmt"
	"sort"
	"strconv"
	"strings"
)

type Requirement struct {
	Module, Version string
}

// parseSemver turns "v1.2.3" into [1 2 3]. Missing or malformed parts count as 0,
// which is good enough here; real tooling uses golang.org/x/mod/semver.
func parseSemver(v string) [3]int {
	var out [3]int
	parts := strings.SplitN(strings.TrimPrefix(v, "v"), ".", 3)
	for i, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil {
			continue
		}
		out[i] = n
	}
	return out
}

func compareSemver(a, b string) int {
	x, y := parseSemver(a), parseSemver(b)
	for i := range x {
		if c := cmp.Compare(x[i], y[i]); c != 0 {
			return c
		}
	}
	return 0
}

func selectVersions(reqs []Requirement) map[string]string {
	out := make(map[string]string, len(reqs))
	for _, r := range reqs {
		if cur, ok := out[r.Module]; !ok || compareSemver(r.Version, cur) > 0 {
			out[r.Module] = r.Version
		}
	}
	return out
}

func main() {
	reqs := []Requirement{
		{"github.com/gofiber/fiber/v2", "v2.50.0"},
		{"golang.org/x/sync", "v0.8.0"},
		{"github.com/gofiber/fiber/v2", "v2.52.5"},
		{"golang.org/x/sync", "v0.10.0"},
		{"github.com/google/uuid", "v1.6.0"},
	}
	selected := selectVersions(reqs)
	mods := make([]string, 0, len(selected))
	for m := range selected {
		mods = append(mods, m)
	}
	sort.Strings(mods)
	for _, m := range mods {
		fmt.Println(m, selected[m])
	}
	fmt.Println("compare v1.9.0 v1.10.0 =", compareSemver("v1.9.0", "v1.10.0"))
}`,
          explain: "String comparison says `\"v0.8.0\" > \"v0.10.0\"` because `'8' > '1'`, the trap the starter falls into. MVS takes the maximum of the minimums, so a build only changes when someone edits a `go.mod`, never because a new version was published. That is the opposite of npm's \"newest matching\" ranges, and the reason Go needs no lock file beyond `go.sum`.",
        },
      ],
      interview: [
        { q: "What does the internal/ directory do?", a: "The compiler only allows packages rooted at internal's parent to import it. It is how you share code across your own packages without making it public API." },
        { q: "In what order does Go initialise a program?", a: "Imported packages first, depth-first and once each; then within each package, package-level variables in dependency order, then init() functions in source order; finally main.main." },
        { q: "How does Go choose dependency versions?", a: "Minimal version selection: for each module it picks the highest of the minimum versions required anywhere in the build graph. It is deterministic without a lock file; go.sum only verifies content hashes." },
      ],
    },
  ],
};

export default level;
