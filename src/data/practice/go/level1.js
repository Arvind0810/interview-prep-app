// Go · Level 1 — Basics. Schema: see src/data/practice/index.js.
const level = {
  id: "basics",
  title: "Basics",
  summary: "Programs, types, control flow, functions and Go's built-in collections.",
  lessons: [
    {
      id: "hello-toolchain",
      title: "Hello, packages & the toolchain",
      summary: "How a Go program is laid out, how it runs, and the commands you will use every day.",
      minutes: 20,
      theory: [
        { type: "p", text: "Every Go file starts with a `package` clause. A program is the package named `main`, and it starts running at `func main()`. Code is organised into packages (a directory of files) and modules (a tree of packages with a `go.mod` file at the root)." },
        { type: "list", items: [
          "`go mod init example.com/hello` creates `go.mod`, which names your module and pins the Go version.",
          "`go run .` compiles and runs the package in the current directory. Nothing is left on disk.",
          "`go build` produces a single static binary. `go vet` catches suspicious code, and `gofmt -w .` formats it.",
          "`go test ./...` runs every test in the module.",
        ] },
        { type: "h", text: "Imports and exported names" },
        { type: "p", text: "You import packages by path (`\"fmt\"`, `\"strings\"`). A name is exported, meaning visible outside its package, only if it starts with a capital letter: `fmt.Println` is exported, while a function you write as `helper` stays private to its package." },
        { type: "code", label: "go.mod", code: "module example.com/hello\n\ngo 1.24" },
        { type: "tip", text: "Go refuses to compile with an unused import or an unused local variable. That is deliberate: it keeps code clean. While experimenting, assign to the blank identifier `_ = x` to silence it temporarily." },
        { type: "h", text: "Printing" },
        { type: "p", text: "`fmt.Println` prints its arguments separated by spaces and ends with a newline. `fmt.Printf` takes a format string: `%s` string, `%d` integer, `%v` any value, `%+v` struct with field names, `%T` the type, `%q` quoted string. `fmt.Sprintf` returns the string instead of printing it." },
      ],
      example: {
        title: "A program that greets and formats",
        code: `package main

import (
	"fmt"
	"strings"
)

func main() {
	name := "Gopher"
	fmt.Println("Hello,", name)

	langs := []string{"Go", "SQL", "React"}
	fmt.Printf("%s knows %d languages: %s\\n", name, len(langs), strings.Join(langs, ", "))

	summary := fmt.Sprintf("%v is a %T", len(langs), len(langs))
	fmt.Println(summary)
}`,
        output: `Hello, Gopher
Gopher knows 3 languages: Go, SQL, React
3 is a int`,
        notes: [
          "`:=` declares and assigns in one step. It is covered properly in the next lesson.",
          "The `\\n` in `Printf` is needed: unlike `Println`, `Printf` adds no newline.",
        ],
      },
      challenges: [
        {
          id: "first-run",
          title: "Set up and run",
          task: "Create a folder, run `go mod init example.com/practice`, save the starter as `main.go` and run it with `go run .`. Then change it so it prints exactly the expected output.",
          starter: `package main

import "fmt"

func main() {
	fmt.Println("Hello, world")
}`,
          expected: "Hello, Go!",
          hints: [
            "Only the string literal needs to change.",
            "Mind the punctuation: a comma after Hello and an exclamation mark at the end.",
          ],
          solution: `package main

import "fmt"

func main() {
	fmt.Println("Hello, Go!")
}`,
          explain: "`go run .` builds the `main` package in the current directory and executes it. If it fails with \"go.mod file not found\", you skipped `go mod init`.",
        },
        {
          id: "printf-card",
          title: "Format a profile card",
          task: "The first line is done for you. Finish the card with `fmt.Printf` using the variables provided. Do not hard-code the values inside the format strings.",
          starter: `package main

import "fmt"

func main() {
	name := "Arvind"
	years := 6
	stack := "Go + Next.js"

	fmt.Printf("Name:  %s\\n", name)
	// TODO: print the Years and Stack lines the same way.
	_, _ = years, stack
}`,
          expected: `Name:  Arvind
Years: 6
Stack: "Go + Next.js"`,
          hints: [
            "Use `%s` for the name, `%d` for years and `%q` to print the stack with quotes.",
            "Each `Printf` call needs its own `\\n`.",
          ],
          solution: `package main

import "fmt"

func main() {
	name := "Arvind"
	years := 6
	stack := "Go + Next.js"

	fmt.Printf("Name:  %s\\n", name)
	fmt.Printf("Years: %d\\n", years)
	fmt.Printf("Stack: %q\\n", stack)
}`,
          explain: "`%q` quotes and escapes a string. It is handy in logs because it makes leading and trailing whitespace visible. The `_, _ =` line in the starter only existed to make it compile; delete it once the variables are used.",
        },
        {
          id: "exported-helper",
          title: "Write a helper function",
          task: "Add a function `greeting(name string) string` that returns `\"Welcome, <name>!\"`, using `fmt.Sprintf`. Call it from `main` for each name in the slice and print the results.",
          starter: `package main

import "fmt"

// TODO: add greeting(name string) string

func main() {
	names := []string{"Asha", "Ravi", "Meera"}
	for _, n := range names {
		fmt.Println(n) // TODO: print greeting(n) instead
	}
}`,
          expected: `Welcome, Asha!
Welcome, Ravi!
Welcome, Meera!`,
          hints: [
            "Signature: `func greeting(name string) string { ... }`.",
            "`return fmt.Sprintf(\"Welcome, %s!\", name)`.",
            "Lower-case `greeting` is unexported, which is fine because only `main` in the same package calls it.",
          ],
          solution: `package main

import "fmt"

func greeting(name string) string {
	return fmt.Sprintf("Welcome, %s!", name)
}

func main() {
	names := []string{"Asha", "Ravi", "Meera"}
	for _, n := range names {
		fmt.Println(greeting(n))
	}
}`,
          explain: "Returning a string instead of printing inside the helper keeps it testable and reusable, a habit worth forming from day one.",
        },
      ],
      interview: [
        { q: "What is the difference between a package and a module?", a: "A package is a directory of .go files compiled together. A module is a versioned collection of packages defined by go.mod, which is the unit of dependency management." },
        { q: "How does Go decide what is exported?", a: "By capitalisation. Identifiers starting with an upper-case letter are visible to other packages; everything else is package-private." },
      ],
    },
    {
      id: "variables-types",
      title: "Variables, types & constants",
      summary: "Declarations, zero values, the basic types, iota enums and why Go never converts types for you.",
      minutes: 30,
      theory: [
        { type: "p", text: "Go is statically typed: every variable has one type, fixed at compile time. You declare with `var name type`, `var name = value` (type inferred) or the short form `name := value`, which only works inside functions." },
        { type: "list", items: [
          "`var count int` gives `0`. Every type has a zero value: `0` for numbers, `\"\"` for strings, `false` for bools, `nil` for pointers, slices, maps, channels, funcs and interfaces.",
          "`:=` must declare at least one new variable on its left. `a, b := 1, 2` declares both; `a, c := 3, 4` reuses `a` and declares `c`.",
          "Use `var` at package level, when you want the zero value, or when the type should be explicit (`var timeout time.Duration`).",
        ] },
        { type: "h", text: "Basic types" },
        { type: "p", text: "`int` and `uint` are 64-bit on every platform you will deploy to. Sized variants exist (`int8` … `int64`, `uint8` … `uint64`), plus `float32`/`float64`, `bool`, `string`, `byte` (alias for `uint8`) and `rune` (alias for `int32`, a Unicode code point). Prefer plain `int` and `float64` unless a protocol or memory layout demands otherwise." },
        { type: "warn", text: "There are no implicit conversions, not even `int` to `float64` or `int32` to `int64`. `float64(qty) * price` is required. Converting a float to an int truncates toward zero: `int(2.9)` is `2`. Integer division also truncates: `7 / 2` is `3`." },
        { type: "h", text: "Constants and iota" },
        { type: "p", text: "`const` values are computed at compile time. Untyped constants (`const Pi = 3.14159`) are high-precision and adapt to whatever type they are used with, which is why `float64(x) / GB` compiles even though `GB` looks like an integer." },
        { type: "code", label: "iota enums", code: "type Status int\n\nconst (\n\tPending Status = iota // 0\n\tActive                // 1, the expression repeats\n\tClosed                // 2\n)\n\nconst (\n\t_  = iota             // skip 0\n\tKB = 1 << (10 * iota) // 1024\n\tMB                    // 1048576\n)" },
        { type: "tip", text: "`iota` resets to 0 in every `const ( ... )` block and increments per line. Declaring a named type (`type Status int`) for the enum means the compiler stops you from passing a random `int` where a `Status` is expected." },
        { type: "h", text: "Shadowing" },
        { type: "warn", text: "`:=` inside a new block (if, for, `{ }`) creates a brand-new variable that hides the outer one. Assignments to it vanish when the block ends. This is the classic `err` bug in real code; linters such as golangci-lint's `govet` shadow check will flag it." },
      ],
      example: {
        title: "Zero values, conversions, iota and shadowing",
        code: `package main

import "fmt"

type Weekday int

const (
	Sunday Weekday = iota
	Monday
	Tuesday
)

const (
	_  = iota
	KB = 1 << (10 * iota)
	MB
)

func main() {
	var count int
	var ratio float64
	var label string
	var ok bool
	fmt.Printf("zero values: %d %v %q %v\\n", count, ratio, label, ok)

	price := 499.99
	qty := 3
	total := price * float64(qty)
	fmt.Printf("total: %.2f (%T)\\n", total, total)
	fmt.Println("truncated:", int(total))

	fmt.Println("Tuesday =", Tuesday, "and its type is", fmt.Sprintf("%T", Tuesday))
	fmt.Println("1 MB =", MB, "bytes")

	x := 1
	{
		x := 2
		fmt.Println("inner x:", x)
	}
	fmt.Println("outer x:", x)
}`,
        output: `zero values: 0 0 "" false
total: 1499.97 (float64)
truncated: 1499
Tuesday = 2 and its type is main.Weekday
1 MB = 1048576 bytes
inner x: 2
outer x: 1`,
        notes: [
          "`float64(qty)` is mandatory: `price * qty` does not compile because the operands are `float64` and `int`.",
          "`%T` prints `main.Weekday`, not `int`: a named type is a distinct type even though its underlying type is `int`.",
          "The inner `x := 2` is a new variable. The outer `x` is untouched.",
        ],
      },
      challenges: [
        {
          id: "temperature",
          title: "Convert a temperature",
          task: "Compute Fahrenheit from `celsius` with `F = C*9/5 + 32` and print it in the exact format shown, one decimal place each.",
          starter: `package main

import "fmt"

func main() {
	celsius := 37.5
	// TODO: compute fahrenheit and print "37.5°C = 99.5°F"
	_ = celsius
	fmt.Println("not done yet")
}`,
          expected: "37.5°C = 99.5°F",
          hints: [
            "`fahrenheit := celsius*9/5 + 32`. Because `celsius` is a `float64`, the untyped constants become `float64` too.",
            "`fmt.Printf(\"%.1f°C = %.1f°F\\n\", celsius, fahrenheit)`.",
          ],
          solution: `package main

import "fmt"

func main() {
	celsius := 37.5
	fahrenheit := celsius*9/5 + 32
	fmt.Printf("%.1f°C = %.1f°F\\n", celsius, fahrenheit)
}`,
          explain: "Untyped constants like `9`, `5` and `32` take the type of the other operand, so the whole expression is `float64` and no conversion is needed. Had `celsius` been an `int`, `9/5` would have been integer division (`1`) and silently wrong.",
        },
        {
          id: "integer-division",
          title: "Average without losing precision",
          task: "Print the average of the three scores twice: first with integer division (the bug you will see in real code), then correctly as a `float64` with two decimals.",
          starter: `package main

import "fmt"

func main() {
	a, b, c := 7, 8, 10
	// TODO: print "int division: 8" and "float average: 8.33"
	_, _, _ = a, b, c
	fmt.Println("not done yet")
}`,
          expected: `int division: 8
float average: 8.33`,
          hints: [
            "`(a + b + c) / 3` is `int` divided by `int`, which truncates.",
            "Convert before dividing: `float64(a+b+c) / 3`. Converting after (`float64((a+b+c)/3)`) is too late, the fraction is already gone.",
            "Print with `%.2f`.",
          ],
          solution: `package main

import "fmt"

func main() {
	a, b, c := 7, 8, 10
	sum := a + b + c
	fmt.Println("int division:", sum/3)
	fmt.Printf("float average: %.2f\\n", float64(sum)/3)
}`,
          explain: "Go never promotes `int` to `float64` for you. Where you put the conversion matters: it has to happen before the division, otherwise you just convert an already-truncated integer.",
        },
        {
          id: "iota-sizes",
          title: "Byte-size constants with iota",
          task: "Declare `KB`, `MB` and `GB` with `iota` and bit shifts (no literal 1024s). Then print the three lines shown, where the file is `3 GB + 512 MB`.",
          starter: `package main

import "fmt"

// TODO: declare KB, MB, GB using iota

func main() {
	// TODO: fileSize := 3*GB + 512*MB
	fmt.Println("1 KB = ? bytes")
}`,
          expected: `1 KB = 1024 bytes
1 GB = 1073741824 bytes
file: 3.50 GB`,
          hints: [
            "Skip zero with `_ = iota`, then `KB = 1 << (10 * iota)`; the following lines repeat the expression with `iota` 2 and 3.",
            "`fileSize := 3*GB + 512*MB` is an `int`.",
            "`float64(fileSize) / GB` works because `GB` is an untyped constant.",
          ],
          solution: `package main

import "fmt"

const (
	_  = iota
	KB = 1 << (10 * iota)
	MB
	GB
)

func main() {
	fileSize := 3*GB + 512*MB
	fmt.Println("1 KB =", KB, "bytes")
	fmt.Println("1 GB =", GB, "bytes")
	fmt.Printf("file: %.2f GB\\n", float64(fileSize)/GB)
}`,
          explain: "Inside a `const` block an omitted expression repeats the previous one with the next `iota`, so `MB` is `1 << 20` and `GB` is `1 << 30`. This is exactly how the standard library defines `time.Millisecond`, `time.Second` and friends.",
        },
        {
          id: "shadowing-bug",
          title: "Fix the shadowing bug",
          task: "This program greets the wrong user: it prints `hello, guest` even though the lookup succeeds. Find the shadowed variable and fix it so the output is exactly as expected. Keep `lookupName` unchanged.",
          starter: `package main

import "fmt"

func lookupName(id int) (string, bool) {
	if id == 42 {
		return "Asha", true
	}
	return "", false
}

func main() {
	name := "guest"
	id := 42
	if id > 0 {
		name, found := lookupName(id)
		if !found {
			name = "unknown"
		}
		fmt.Println("found user:", name)
	}
	fmt.Println("hello,", name)
}`,
          expected: `found user: Asha
hello, Asha`,
          hints: [
            "`name, found := ...` inside the `if` block declares a new `name`, because the block is a new scope.",
            "Declare only `found` in the block (`var found bool`), then use plain assignment `name, found = lookupName(id)`.",
          ],
          solution: `package main

import "fmt"

func lookupName(id int) (string, bool) {
	if id == 42 {
		return "Asha", true
	}
	return "", false
}

func main() {
	name := "guest"
	id := 42
	if id > 0 {
		var found bool
		name, found = lookupName(id)
		if !found {
			name = "unknown"
		}
		fmt.Println("found user:", name)
	}
	fmt.Println("hello,", name)
}`,
          explain: "`:=` reuses an existing variable only when it is declared in the same scope. In a nested block it shadows instead. The same bug shows up as `result, err := doThing()` inside an `if`, leaving the outer `err` nil and hiding a failure.",
        },
      ],
      interview: [
        { q: "What is a zero value and why does Go have them?", a: "Every variable is initialised to its type's zero value (0, \"\", false, nil). There is no uninitialised memory, and well-designed types are usable at their zero value, e.g. sync.Mutex, bytes.Buffer, strings.Builder." },
        { q: "Why doesn't Go allow implicit numeric conversions?", a: "To avoid silent precision loss and overflow bugs. Mixing int and float64, or int32 and int64, must be spelled out with a conversion, so the reader sees exactly where truncation or widening happens." },
        { q: "What is the difference between `var x = 1` and `x := 1`?", a: "Same result inside a function. := is only allowed in functions, must declare at least one new variable, and can shadow outer variables in nested scopes. var works at package level too." },
      ],
    },
    {
      id: "control-flow",
      title: "Control flow: if, for, switch",
      summary: "One loop keyword, if with an init statement, switch without fallthrough and labelled breaks.",
      minutes: 30,
      theory: [
        { type: "p", text: "Go has no parentheses around conditions and always requires braces. There is no ternary operator: write a short `if`/`else` or a tiny helper function instead." },
        { type: "h", text: "if with an init statement" },
        { type: "p", text: "`if v, ok := cache[key]; ok { ... }` runs the statement before the semicolon, and the variables it declares are scoped to the `if` and its `else` branches. This keeps temporary values out of the surrounding function and is the idiomatic shape for `if err := do(); err != nil { ... }`." },
        { type: "h", text: "for is the only loop" },
        { type: "list", items: [
          "Classic: `for i := 0; i < n; i++ { }`.",
          "While-style: `for n < 100 { }`. Infinite: `for { }`, leave with `break` or `return`.",
          "Range: `for i, v := range slice`, `for k, v := range m`, `for i, r := range str` (runes), `for v := range ch`.",
          "Range over an integer (Go 1.22+): `for i := range 5` yields 0 to 4. Since Go 1.22 each iteration also gets a fresh loop variable, so closures capturing `i` are safe.",
        ] },
        { type: "h", text: "switch" },
        { type: "p", text: "Cases break automatically, so there is no fall-through by accident; `fallthrough` exists but is rare. A case can list several values (`case \"sat\", \"sun\":`). A tagless `switch { case x > 10: ... }` is a cleaner `if/else if` chain, and cases are evaluated top to bottom." },
        { type: "code", label: "switch shapes", code: "switch status {\ncase 200, 201:\n\treturn \"ok\"\ncase 404:\n\treturn \"missing\"\ndefault:\n\treturn \"other\"\n}\n\nswitch {\ncase score >= 90:\n\treturn \"A\"\ncase score >= 75:\n\treturn \"B\"\n}" },
        { type: "h", text: "Labelled break and continue" },
        { type: "p", text: "Inside nested loops, `break` only exits the innermost loop. Put a label before the outer loop (`outer:`) and write `break outer` or `continue outer` to control it directly, instead of juggling a `found` flag." },
        { type: "warn", text: "A plain `break` inside a `switch` or `select` that sits in a loop breaks out of the switch, not the loop. This trips people up in event loops; use a labelled break there." },
      ],
      example: {
        title: "Every loop form, switch and a labelled break",
        code: `package main

import "fmt"

func classify(code int) string {
	switch {
	case code >= 500:
		return "server error"
	case code >= 400:
		return "client error"
	case code >= 300:
		return "redirect"
	default:
		return "ok"
	}
}

func main() {
	for i := range 3 {
		fmt.Print(i, " ")
	}
	fmt.Println()

	n := 1
	for n < 100 {
		n *= 3
	}
	fmt.Println("first power of 3 >= 100:", n)

	if code := 404; code >= 400 {
		fmt.Println(code, classify(code))
	}

	switch day := "sat"; day {
	case "sat", "sun":
		fmt.Println(day, "is weekend")
	default:
		fmt.Println(day, "is a weekday")
	}

	grid := [][]int{{1, 2, 3}, {4, -5, 6}, {7, 8, 9}}
outer:
	for r, row := range grid {
		for c, v := range row {
			if v < 0 {
				fmt.Printf("first negative at (%d,%d)\\n", r, c)
				break outer
			}
		}
	}
}`,
        output: `0 1 2
first power of 3 >= 100: 243
404 client error
sat is weekend
first negative at (1,1)`,
        notes: [
          "`code` only exists inside the `if`; referencing it after the closing brace is a compile error.",
          "Without the label, `break` would only leave the inner loop and the outer loop would keep scanning rows.",
        ],
      },
      challenges: [
        {
          id: "fizzbuzz",
          title: "FizzBuzz with a tagless switch",
          task: "For 1 to 15, print `FizzBuzz` for multiples of 15, `Fizz` for multiples of 3, `Buzz` for multiples of 5, otherwise the number. Use `for i := range` and a tagless `switch`.",
          starter: `package main

import "fmt"

func main() {
	for i := 1; i <= 15; i++ {
		// TODO: replace with a tagless switch
		fmt.Println(i)
	}
}`,
          expected: `1
2
Fizz
4
Buzz
Fizz
7
8
Fizz
Buzz
11
Fizz
13
14
FizzBuzz`,
          hints: [
            "`for i := range 15` gives 0 to 14, so use `n := i + 1` (or keep the classic loop).",
            "Order matters: check `n%15 == 0` first, because cases are evaluated top to bottom and the first match wins.",
          ],
          solution: `package main

import "fmt"

func main() {
	for i := range 15 {
		n := i + 1
		switch {
		case n%15 == 0:
			fmt.Println("FizzBuzz")
		case n%3 == 0:
			fmt.Println("Fizz")
		case n%5 == 0:
			fmt.Println("Buzz")
		default:
			fmt.Println(n)
		}
	}
}`,
          explain: "A tagless switch is just `switch true`: the first case whose condition holds runs, then the switch ends. No `break` is needed between cases.",
        },
        {
          id: "grades",
          title: "Grade a list of scores",
          task: "Write `grade(score int) string`: 90+ is `A`, 75+ is `B`, 60+ is `C`, anything else `F`. Print each score with its grade.",
          starter: `package main

import "fmt"

func grade(score int) string {
	// TODO: tagless switch
	_ = score
	return "?"
}

func main() {
	scores := []int{95, 82, 67, 45}
	for _, s := range scores {
		fmt.Println(s, "->", grade(s))
	}
}`,
          expected: `95 -> A
82 -> B
67 -> C
45 -> F`,
          hints: [
            "Use `switch { case score >= 90: return \"A\" ... }`.",
            "Put the `return \"F\"` in `default` or after the switch; the compiler needs every path to return.",
          ],
          solution: `package main

import "fmt"

func grade(score int) string {
	switch {
	case score >= 90:
		return "A"
	case score >= 75:
		return "B"
	case score >= 60:
		return "C"
	default:
		return "F"
	}
}

func main() {
	scores := []int{95, 82, 67, 45}
	for _, s := range scores {
		fmt.Println(s, "->", grade(s))
	}
}`,
          explain: "Because cases are checked in order, each one only needs a lower bound. A `switch` whose every branch returns, including `default`, counts as a terminating statement, so no trailing `return` is needed.",
        },
        {
          id: "collatz",
          title: "Collatz steps with a while-style loop",
          task: "Write `collatzSteps(n int) int`: while `n != 1`, halve it if even, otherwise set it to `3n+1`, and count the steps. Print the results for 6 and 27.",
          starter: `package main

import "fmt"

func collatzSteps(n int) int {
	steps := 0
	// TODO: loop until n == 1
	_ = n
	return steps
}

func main() {
	for _, n := range []int{6, 27} {
		fmt.Printf("collatz(%d) = %d steps\\n", n, collatzSteps(n))
	}
}`,
          expected: `collatz(6) = 8 steps
collatz(27) = 111 steps`,
          hints: [
            "`for n != 1 { ... }` is Go's while loop.",
            "An `if n%2 == 0 { n /= 2 } else { n = 3*n + 1 }` inside, then `steps++`.",
            "`n` is a copy of the caller's value, so modifying it inside the function is safe.",
          ],
          solution: `package main

import "fmt"

func collatzSteps(n int) int {
	steps := 0
	for n != 1 {
		if n%2 == 0 {
			n /= 2
		} else {
			n = 3*n + 1
		}
		steps++
	}
	return steps
}

func main() {
	for _, n := range []int{6, 27} {
		fmt.Printf("collatz(%d) = %d steps\\n", n, collatzSteps(n))
	}
}`,
          explain: "Go spells `while` as `for cond`. Arguments are passed by value, so reassigning `n` inside the function never affects the caller.",
        },
        {
          id: "labelled-pair",
          title: "Find a pair with labelled continue",
          task: "For each target, find the first pair of indices `i < j` with `nums[i]+nums[j] == target` using nested loops. Print the pair as shown, or `no pair`. Use a labelled `continue` to move to the next target as soon as a pair is found, without a `found` flag.",
          starter: `package main

import "fmt"

func main() {
	nums := []int{3, 8, 11, 4, 6}
	targets := []int{10, 19, 100}
	for _, t := range targets {
		// TODO: nested loops over nums; print the first pair and skip to the next target
		fmt.Printf("%d: no pair\\n", t)
	}
	_ = nums
}`,
          expected: `10: nums[3]+nums[4]
19: nums[1]+nums[2]
100: no pair`,
          hints: [
            "Put a label such as `next:` on the line before `for _, t := range targets`. Labels live in their own namespace, so they never clash with variable names.",
            "Inner loops: `for i := range nums { for j := i + 1; j < len(nums); j++ { ... } }`.",
            "On a match, print and `continue next`. If both inner loops finish, the `no pair` line after them runs.",
          ],
          solution: `package main

import "fmt"

func main() {
	nums := []int{3, 8, 11, 4, 6}
	targets := []int{10, 19, 100}
next:
	for _, t := range targets {
		for i := range nums {
			for j := i + 1; j < len(nums); j++ {
				if nums[i]+nums[j] == t {
					fmt.Printf("%d: nums[%d]+nums[%d]\\n", t, i, j)
					continue next
				}
			}
		}
		fmt.Printf("%d: no pair\\n", t)
	}
}`,
          explain: "`continue next` abandons both inner loops and starts the next iteration of the labelled outer loop, so the `no pair` line only runs when nothing matched. This is O(n²) per target; the map-based O(n) version is the classic Two Sum answer, which you will build in the maps lesson.",
          leetcode: "two-sum",
        },
      ],
      interview: [
        { q: "Does Go's switch fall through?", a: "No. Each case breaks automatically. You opt in with the fallthrough keyword, which transfers control to the next case body unconditionally, without testing its condition." },
        { q: "What changed about loop variables in Go 1.22?", a: "Each iteration now gets its own copy of the variables declared by the for clause. Before 1.22, goroutines or closures capturing i would all see the final value, a very common bug." },
        { q: "How do you break out of a for loop from inside a select or switch?", a: "A bare break only exits the switch/select. Label the loop and use break label, or return from the function." },
      ],
    },
    {
      id: "functions",
      title: "Functions",
      summary: "Multiple returns, named results, variadics, functions as values, closures and the (value, error) convention.",
      minutes: 35,
      theory: [
        { type: "p", text: "A function declares its parameter types after the names and its result types after the parameter list: `func area(w, h float64) float64`. Consecutive parameters of the same type can share one type (`w, h float64`). All arguments are passed by value: the function gets a copy." },
        { type: "h", text: "Multiple return values" },
        { type: "p", text: "Functions can return several values: `func divmod(a, b int) (int, int)`. The caller must accept all of them, using `_` for any it does not need. This is what replaces exceptions and out-parameters in Go." },
        { type: "h", text: "Named results" },
        { type: "p", text: "`func stats(nums []int) (minV, maxV int)` declares `minV` and `maxV` as variables initialised to their zero values. A bare `return` returns their current values. Names also document what each result means in `go doc` output." },
        { type: "tip", text: "Use bare returns only in short functions. In long ones they hide what is being returned. Named results are most valuable when they document two results of the same type, or when a deferred function needs to modify the result (covered in Level 2)." },
        { type: "h", text: "Variadic functions" },
        { type: "p", text: "`func sum(nums ...int) int` accepts any number of `int` arguments; inside, `nums` is a `[]int`. To pass an existing slice, spread it: `sum(scores...)`. `fmt.Println` and `append` are variadic." },
        { type: "h", text: "Functions as values and closures" },
        { type: "p", text: "Functions are first-class: you can store them in variables, pass them as arguments (`func(int) bool`) and return them. A function literal that references variables from its enclosing scope is a closure; it keeps those variables alive for as long as it exists." },
        { type: "code", label: "the (value, error) convention", code: "func parsePort(s string) (int, error) {\n\tport, err := strconv.Atoi(s)\n\tif err != nil {\n\t\treturn 0, fmt.Errorf(\"parse port %q: %w\", s, err)\n\t}\n\treturn port, nil\n}\n\nport, err := parsePort(\"80x\")\nif err != nil {\n\t// handle it: return it, log it, or fall back\n}" },
        { type: "warn", text: "The `error` is always the last result, and when it is non-nil the other results should be treated as meaningless. Check `err` immediately; never use the value first. Error handling gets a full lesson in Level 2." },
      ],
      example: {
        title: "Every function shape in one program",
        code: `package main

import (
	"errors"
	"fmt"
)

func divmod(a, b int) (int, int) {
	return a / b, a % b
}

func stats(nums ...int) (minV, maxV int) {
	if len(nums) == 0 {
		return
	}
	minV, maxV = nums[0], nums[0]
	for _, n := range nums[1:] {
		minV = min(minV, n)
		maxV = max(maxV, n)
	}
	return
}

func apply(nums []int, fn func(int) int) []int {
	out := make([]int, 0, len(nums))
	for _, n := range nums {
		out = append(out, fn(n))
	}
	return out
}

func counter() func() int {
	count := 0
	return func() int {
		count++
		return count
	}
}

func safeDivide(a, b int) (int, error) {
	if b == 0 {
		return 0, errors.New("division by zero")
	}
	return a / b, nil
}

func main() {
	q, r := divmod(17, 5)
	fmt.Println("17 / 5 =", q, "remainder", r)

	lo, hi := stats(4, 9, 1, 7)
	fmt.Println("min", lo, "max", hi)
	scores := []int{55, 80, 72}
	lo, hi = stats(scores...)
	fmt.Println("min", lo, "max", hi)

	double := func(n int) int { return n * 2 }
	fmt.Println(apply([]int{1, 2, 3}, double))

	next := counter()
	next()
	next()
	fmt.Println("counter:", next())

	if _, err := safeDivide(1, 0); err != nil {
		fmt.Println("error:", err)
	}
}`,
        output: `17 / 5 = 3 remainder 2
min 1 max 9
min 55 max 80
[2 4 6]
counter: 3
error: division by zero`,
        notes: [
          "`min` and `max` are built-in functions since Go 1.21.",
          "`make([]int, 0, len(nums))` pre-sizes the slice so `append` never reallocates; slices are the next lesson.",
          "Each call to `counter()` creates a new, independent `count` variable captured by the returned closure.",
        ],
      },
      challenges: [
        {
          id: "named-results",
          title: "Named results",
          task: "Implement `rectangle(w, h float64) (area, perimeter float64)` using the named results and a bare `return`.",
          starter: `package main

import "fmt"

func rectangle(w, h float64) (area, perimeter float64) {
	// TODO: set area and perimeter
	_, _ = w, h
	return
}

func main() {
	a, p := rectangle(3, 4)
	fmt.Printf("area=%.2f perimeter=%.2f\\n", a, p)
}`,
          expected: "area=12.00 perimeter=14.00",
          hints: [
            "Named results are ordinary variables: `area = w * h`.",
            "`perimeter = 2 * (w + h)`, then the bare `return` sends both back.",
          ],
          solution: `package main

import "fmt"

func rectangle(w, h float64) (area, perimeter float64) {
	area = w * h
	perimeter = 2 * (w + h)
	return
}

func main() {
	a, p := rectangle(3, 4)
	fmt.Printf("area=%.2f perimeter=%.2f\\n", a, p)
}`,
          explain: "Named results start at their zero values, which is why the starter compiled and printed zeros. Assigning to them and using a bare `return` is fine for a function this short.",
        },
        {
          id: "variadic-average",
          title: "A variadic average",
          task: "Implement `average(nums ...float64) float64`, returning `0` when called with no arguments. `main` calls it with nothing, with two literals, and with a spread slice.",
          starter: `package main

import "fmt"

func average(nums ...float64) float64 {
	// TODO
	_ = nums
	return -1
}

func main() {
	readings := []float64{1, 2, 3, 4, 5, 6}
	fmt.Printf("%.2f\\n", average())
	fmt.Printf("%.2f\\n", average(4, 8))
	fmt.Printf("%.2f\\n", average(readings...))
}`,
          expected: `0.00
6.00
3.50`,
          hints: [
            "Inside the function `nums` is a `[]float64`, so `len(nums)` works.",
            "Guard `len(nums) == 0` first: dividing a float by zero does not panic, it silently gives `NaN`.",
            "Divide by `float64(len(nums))`, since `len` returns an `int`.",
          ],
          solution: `package main

import "fmt"

func average(nums ...float64) float64 {
	if len(nums) == 0 {
		return 0
	}
	total := 0.0
	for _, n := range nums {
		total += n
	}
	return total / float64(len(nums))
}

func main() {
	readings := []float64{1, 2, 3, 4, 5, 6}
	fmt.Printf("%.2f\\n", average())
	fmt.Printf("%.2f\\n", average(4, 8))
	fmt.Printf("%.2f\\n", average(readings...))
}`,
          explain: "With zero arguments `nums` is a nil slice of length 0. Float division by zero yields `NaN` rather than panicking (integer division by zero does panic), so the explicit guard is what keeps the result meaningful.",
        },
        {
          id: "filter-closures",
          title: "Filter with function values",
          task: "Write `filter(nums []int, keep func(int) bool) []int` and `greaterThan(limit int) func(int) bool`, which returns a closure. Print the even numbers, then the numbers greater than 6.",
          starter: `package main

import "fmt"

func filter(nums []int, keep func(int) bool) []int {
	// TODO
	_ = keep
	return nums
}

// TODO: func greaterThan(limit int) func(int) bool

func isEven(n int) bool { return n%2 == 0 }

func main() {
	nums := []int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10}
	fmt.Println(filter(nums, isEven))
	// TODO: fmt.Println(filter(nums, greaterThan(6)))
}`,
          expected: `[2 4 6 8 10]
[7 8 9 10]`,
          hints: [
            "Build a new slice: `var out []int`, then `out = append(out, n)` when `keep(n)` is true.",
            "`greaterThan` returns `func(n int) bool { return n > limit }`; `limit` is captured by the closure.",
            "A named function like `isEven` and a closure are both values of type `func(int) bool`.",
          ],
          solution: `package main

import "fmt"

func filter(nums []int, keep func(int) bool) []int {
	var out []int
	for _, n := range nums {
		if keep(n) {
			out = append(out, n)
		}
	}
	return out
}

func greaterThan(limit int) func(int) bool {
	return func(n int) bool { return n > limit }
}

func isEven(n int) bool { return n%2 == 0 }

func main() {
	nums := []int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10}
	fmt.Println(filter(nums, isEven))
	fmt.Println(filter(nums, greaterThan(6)))
}`,
          explain: "A function type only cares about the signature, so a top-level function and a closure are interchangeable. `greaterThan` is a factory: each call captures its own `limit`. This is the same pattern as HTTP middleware (`func(http.Handler) http.Handler`).",
        },
        {
          id: "withdraw-errors",
          title: "Return (value, error)",
          task: "Implement `withdraw(balance, amount int) (int, error)`. Reject non-positive amounts with `invalid amount <n>` and amounts above the balance with `insufficient funds: need <n>, have <m>`. On error, return the balance unchanged. `main` is done for you.",
          starter: `package main

import "fmt"

func withdraw(balance, amount int) (int, error) {
	// TODO: validate, then subtract
	_ = amount
	return balance, nil
}

func main() {
	balance := 1000
	for _, amount := range []int{300, -5, 900, 700} {
		newBalance, err := withdraw(balance, amount)
		if err != nil {
			fmt.Printf("withdraw %d: error: %v\\n", amount, err)
			continue
		}
		balance = newBalance
		fmt.Printf("withdraw %d: ok, balance %d\\n", amount, balance)
	}
}`,
          expected: `withdraw 300: ok, balance 700
withdraw -5: error: invalid amount -5
withdraw 900: error: insufficient funds: need 900, have 700
withdraw 700: ok, balance 0`,
          hints: [
            "`fmt.Errorf` builds an error from a format string: `fmt.Errorf(\"invalid amount %d\", amount)`.",
            "Check `amount <= 0` first, then `amount > balance`.",
            "Return `balance, err` on failure and `balance - amount, nil` on success.",
          ],
          solution: `package main

import "fmt"

func withdraw(balance, amount int) (int, error) {
	if amount <= 0 {
		return balance, fmt.Errorf("invalid amount %d", amount)
	}
	if amount > balance {
		return balance, fmt.Errorf("insufficient funds: need %d, have %d", amount, balance)
	}
	return balance - amount, nil
}

func main() {
	balance := 1000
	for _, amount := range []int{300, -5, 900, 700} {
		newBalance, err := withdraw(balance, amount)
		if err != nil {
			fmt.Printf("withdraw %d: error: %v\\n", amount, err)
			continue
		}
		balance = newBalance
		fmt.Printf("withdraw %d: ok, balance %d\\n", amount, balance)
	}
}`,
          explain: "Guard clauses return early on each failure, so the happy path ends unindented at the bottom: the shape reviewers expect in Go. Error messages are lower-case without trailing punctuation because callers often wrap them (`withdraw: insufficient funds: ...`).",
        },
      ],
      interview: [
        { q: "Is Go pass-by-value or pass-by-reference?", a: "Always pass-by-value. Slices, maps, channels and pointers are small headers or pointers, so copying them still lets the callee reach the same underlying data, which is why they feel like references." },
        { q: "What is a closure, and what does it capture?", a: "A function literal that references variables from its enclosing scope. It captures the variables themselves, not a snapshot of their values, so changes are visible both ways and the variables live as long as the closure does." },
        { q: "Why does Go return errors instead of throwing exceptions?", a: "Errors are ordinary values in the function signature, so failure paths are explicit and visible at every call site. panic exists for truly unrecoverable programmer errors, not for expected failures like bad input or a missing row." },
      ],
    },
    {
      id: "arrays-slices",
      title: "Arrays & slices",
      summary: "Fixed arrays vs growable slices, len and cap, append, shared backing arrays and the slices package.",
      minutes: 40,
      theory: [
        { type: "p", text: "An array has a fixed length that is part of its type: `[3]int` and `[4]int` are different types. Arrays are values, so assigning or passing one copies every element. You will rarely use them directly; they mostly back slices." },
        { type: "h", text: "Slices" },
        { type: "p", text: "A slice `[]int` is a small header: a pointer into a backing array, a length and a capacity. `len(s)` is how many elements you can index; `cap(s)` is how many fit before a reallocation. Create one with a literal `[]int{1, 2}`, with `make([]int, len, cap)`, or start from a nil slice `var s []int`, which works with `len`, `range` and `append`." },
        { type: "h", text: "append and growth" },
        { type: "p", text: "`s = append(s, v)` writes into spare capacity if there is some; otherwise it allocates a bigger array (roughly doubling for small slices), copies, and returns a slice pointing at the new array. Always assign the result back. When you know the final size, pre-allocate with `make([]T, 0, n)` to avoid repeated copying." },
        { type: "h", text: "Slicing shares memory" },
        { type: "p", text: "`s[1:3]` creates a new header over the same backing array: writes through one are visible through the other, and the new slice's capacity runs to the end of the original array." },
        { type: "warn", text: "Because of that spare capacity, `append` on a sub-slice can overwrite elements of the original. Use `copy`, `slices.Clone` or a full slice expression `s[1:3:3]` (which caps the capacity) when a sub-slice must be independent. Also note that a tiny sub-slice keeps the whole large array alive for the garbage collector." },
        { type: "code", label: "copy and the slices package (Go 1.21+)", code: "dst := make([]int, len(src))\nn := copy(dst, src) // copies min(len(dst), len(src)) elements\n\nslices.Sort(names)\nslices.Contains(names, \"go\")\nslices.Index(names, \"go\")     // -1 if absent\nslices.Reverse(names)\nclone := slices.Clone(names)\nslices.Equal(a, b)" },
        { type: "h", text: "2D slices" },
        { type: "p", text: "A grid is a slice of slices, `[][]int`. Allocate the outer slice, then each row: `grid := make([][]int, rows)` followed by `grid[r] = make([]int, cols)` in a loop. Rows are independent and may even have different lengths." },
        { type: "tip", text: "`==` does not work on slices (only against `nil`). Use `slices.Equal`. Arrays are comparable with `==`, which is why `[2]int` can be a map key and `[]int` cannot." },
      ],
      example: {
        title: "Copies, shared arrays and the slices package",
        code: `package main

import (
	"fmt"
	"slices"
)

func main() {
	arr := [3]int{10, 20, 30}
	copyOfArr := arr
	copyOfArr[0] = 99
	fmt.Println("array:", arr, "copy:", copyOfArr)

	var s []int
	for i := range 5 {
		s = append(s, i)
	}
	fmt.Println("slice:", s, "len", len(s))

	base := []int{1, 2, 3, 4, 5}
	window := base[1:3]
	window[0] = 200
	fmt.Println("base after window write:", base)
	fmt.Println("window len/cap:", len(window), cap(window))

	clone := make([]int, len(base))
	n := copy(clone, base)
	clone[0] = -1
	fmt.Println("copied", n, "base:", base, "clone:", clone)

	names := []string{"ravi", "asha", "meera"}
	slices.Sort(names)
	fmt.Println(names, slices.Contains(names, "asha"), slices.Index(names, "meera"))

	grid := make([][]int, 2)
	for r := range grid {
		grid[r] = make([]int, 3)
		for c := range grid[r] {
			grid[r][c] = r*3 + c
		}
	}
	fmt.Println(grid)
}`,
        output: `array: [10 20 30] copy: [99 20 30]
slice: [0 1 2 3 4] len 5
base after window write: [1 200 3 4 5]
window len/cap: 2 4
copied 5 base: [1 200 3 4 5] clone: [-1 200 3 4 5]
[asha meera ravi] true 1
[[0 1 2] [3 4 5]]`,
        notes: [
          "Assigning an array copied it; writing through a sub-slice changed `base` because they share memory.",
          "`window` has capacity 4, not 2: it can see from index 1 to the end of `base`'s array.",
        ],
      },
      challenges: [
        {
          id: "sum-max",
          title: "Sum and max",
          task: "Write `sumMax(nums []int) (sum, maxV int)` with a single `range` loop and print the result. Assume the slice is non-empty.",
          starter: `package main

import "fmt"

func sumMax(nums []int) (sum, maxV int) {
	// TODO: one pass over nums
	return
}

func main() {
	sum, maxV := sumMax([]int{4, 17, 9, 23, 2})
	fmt.Printf("sum=%d maxV=%d\\n", sum, maxV)
}`,
          expected: "sum=55 maxV=23",
          hints: [
            "Start `maxV` at `nums[0]`, not `0`, or a slice of negative numbers would report `0`.",
            "`for _, n := range nums { sum += n; maxV = max(maxV, n) }`.",
          ],
          solution: `package main

import "fmt"

func sumMax(nums []int) (sum, maxV int) {
	maxV = nums[0]
	for _, n := range nums {
		sum += n
		maxV = max(maxV, n)
	}
	return
}

func main() {
	sum, maxV := sumMax([]int{4, 17, 9, 23, 2})
	fmt.Printf("sum=%d maxV=%d\\n", sum, maxV)
}`,
          explain: "Seeding the maximum from the first element is the habit interviewers look for. In production you would also guard `len(nums) == 0`, because `nums[0]` on an empty slice panics.",
        },
        {
          id: "remove-without-mutating",
          title: "Remove an element without corrupting the input",
          task: "Implement `without(s []int, i int) []int` that returns a new slice with index `i` removed and leaves `s` untouched. The tempting one-liner `append(s[:i], s[i+1:]...)` gets this wrong: try it first and see what happens to `original`.",
          starter: `package main

import "fmt"

func without(s []int, i int) []int {
	// TODO: return a NEW slice without index i
	_ = i
	return s
}

func main() {
	original := []int{1, 2, 3, 4, 5}
	result := without(original, 1)
	fmt.Println("original:", original)
	fmt.Println("without index 1:", result)
}`,
          expected: `original: [1 2 3 4 5]
without index 1: [1 3 4 5]`,
          hints: [
            "`append(s[:i], s[i+1:]...)` writes into `s`'s backing array, because `s[:i]` has spare capacity. `original` becomes `[1 3 4 5 5]`.",
            "Allocate a fresh slice: `out := make([]int, 0, len(s)-1)`.",
            "Then `out = append(out, s[:i]...)` and `out = append(out, s[i+1:]...)`. `slices.Concat(s[:i], s[i+1:])` does the same in one call.",
          ],
          solution: `package main

import "fmt"

func without(s []int, i int) []int {
	out := make([]int, 0, len(s)-1)
	out = append(out, s[:i]...)
	out = append(out, s[i+1:]...)
	return out
}

func main() {
	original := []int{1, 2, 3, 4, 5}
	result := without(original, 1)
	fmt.Println("original:", original)
	fmt.Println("without index 1:", result)
}`,
          explain: "`append` reuses the destination's backing array whenever capacity allows, and `s[:i]` has all of `s`'s capacity. In-place removal is fine when you own the slice (`slices.Delete` does exactly that), but a function that receives a caller's slice should not surprise them by rewriting it.",
        },
        {
          id: "chunk",
          title: "Split into batches",
          task: "Implement `chunk(items []int, size int) [][]int`, splitting into consecutive batches of at most `size` elements, the way you would batch rows for a bulk insert.",
          starter: `package main

import "fmt"

func chunk(items []int, size int) [][]int {
	// TODO
	_ = size
	return [][]int{items}
}

func main() {
	items := []int{1, 2, 3, 4, 5, 6, 7}
	fmt.Println(chunk(items, 3))
	fmt.Println(chunk(items, 2))
	fmt.Println(chunk(items, 10))
}`,
          expected: `[[1 2 3] [4 5 6] [7]]
[[1 2] [3 4] [5 6] [7]]
[[1 2 3 4 5 6 7]]`,
          hints: [
            "Step through with `for start := 0; start < len(items); start += size`.",
            "The end of each batch is `min(start+size, len(items))`.",
            "Pre-size the result: `make([][]int, 0, (len(items)+size-1)/size)`.",
          ],
          solution: `package main

import "fmt"

func chunk(items []int, size int) [][]int {
	batches := make([][]int, 0, (len(items)+size-1)/size)
	for start := 0; start < len(items); start += size {
		end := min(start+size, len(items))
		batches = append(batches, items[start:end:end])
	}
	return batches
}

func main() {
	items := []int{1, 2, 3, 4, 5, 6, 7}
	fmt.Println(chunk(items, 3))
	fmt.Println(chunk(items, 2))
	fmt.Println(chunk(items, 10))
}`,
          explain: "Each batch is a view into `items`, so no data is copied. The full slice expression `items[start:end:end]` caps each batch's capacity, so an `append` on one batch cannot overwrite the next. `(n+size-1)/size` is integer ceiling division. Go 1.23 also ships `slices.Chunk`, which returns an iterator.",
        },
        {
          id: "merge-sorted",
          title: "Merge two sorted slices",
          task: "Interview classic: implement `merge(a, b []int) []int` that merges two ascending slices into one ascending slice in O(n+m), without calling a sort function.",
          starter: `package main

import "fmt"

func merge(a, b []int) []int {
	// TODO: two pointers
	_ = b
	return a
}

func main() {
	fmt.Println(merge([]int{1, 4, 7, 10}, []int{2, 3, 8}))
	fmt.Println(merge(nil, []int{5, 6}))
	fmt.Println(merge([]int{1, 1}, []int{1}))
}`,
          expected: `[1 2 3 4 7 8 10]
[5 6]
[1 1 1]`,
          hints: [
            "Keep an index into each slice: `i, j := 0, 0`, and an output with capacity `len(a)+len(b)`.",
            "While both have elements left, append the smaller head and advance that index. Use `<=` to keep the merge stable.",
            "When one side runs out, append the remainder of the other in one go: `out = append(out, a[i:]...)`.",
          ],
          solution: `package main

import "fmt"

func merge(a, b []int) []int {
	out := make([]int, 0, len(a)+len(b))
	i, j := 0, 0
	for i < len(a) && j < len(b) {
		if a[i] <= b[j] {
			out = append(out, a[i])
			i++
		} else {
			out = append(out, b[j])
			j++
		}
	}
	out = append(out, a[i:]...)
	out = append(out, b[j:]...)
	return out
}

func main() {
	fmt.Println(merge([]int{1, 4, 7, 10}, []int{2, 3, 8}))
	fmt.Println(merge(nil, []int{5, 6}))
	fmt.Println(merge([]int{1, 1}, []int{1}))
}`,
          explain: "Two pointers walk both inputs once, so the cost is O(n+m) time and one allocation. After the loop at most one of `a[i:]` and `b[j:]` is non-empty, so appending both is safe and avoids extra branches. A nil slice behaves like an empty one throughout. This is the merge step of merge sort.",
          leetcode: "merge-sorted-array",
        },
      ],
      interview: [
        { q: "What is inside a slice header?", a: "A pointer to the backing array, the length and the capacity: three machine words. Passing a slice copies the header, not the elements." },
        { q: "Why must you write s = append(s, x)?", a: "append may allocate a new backing array when capacity runs out, and it returns a header pointing to it. Even when it doesn't reallocate, the length changes, and the caller's header only learns the new length through the returned value." },
        { q: "What is the difference between a nil slice and an empty slice?", a: "var s []int is nil; []int{} is empty but non-nil. Both have len 0 and work with range and append. They differ in s == nil checks and in JSON encoding: nil becomes null, empty becomes []." },
      ],
    },
    {
      id: "maps",
      title: "Maps",
      summary: "Hash maps: creating, the comma-ok idiom, deleting, random iteration order, sets and the maps package.",
      minutes: 35,
      theory: [
        { type: "p", text: "`map[K]V` is Go's built-in hash table. Keys must be comparable with `==`: strings, numbers, bools, pointers, arrays and structs of those. Slices, maps and functions cannot be keys." },
        { type: "list", items: [
          "Create with a literal `map[string]int{\"a\": 1}` or `make(map[string]int)`; `make(map[string]int, 1000)` pre-sizes it.",
          "Read: `v := m[k]` returns the zero value when the key is missing. Write: `m[k] = v`. Remove: `delete(m, k)`, a no-op if absent.",
          "`len(m)` is the number of entries. Maps are reference-like: passing one to a function lets it modify the caller's map.",
        ] },
        { type: "h", text: "The comma-ok idiom" },
        { type: "p", text: "Since a missing key returns the zero value, `m[\"mango\"] == 0` cannot tell \"stock is zero\" from \"not tracked\". Use `qty, ok := m[\"mango\"]`: `ok` is `false` only when the key is absent. The same comma-ok shape appears with type assertions and channel receives." },
        { type: "warn", text: "Writing to a nil map panics: `var m map[string]int; m[\"a\"] = 1` crashes. Reading from a nil map is fine and returns zero values. Always `make` (or use a literal) before writing." },
        { type: "h", text: "Iteration order is random" },
        { type: "p", text: "`for k, v := range m` visits entries in an unspecified order that deliberately changes between runs. For deterministic output (logs, tests, API responses), collect the keys, sort them, then iterate. `fmt.Println(m)` is the exception: it prints keys sorted." },
        { type: "code", label: "sorted keys with the maps and slices packages", code: "keys := slices.Sorted(maps.Keys(m)) // Go 1.23+: maps.Keys returns an iterator\nfor _, k := range keys {\n\tfmt.Println(k, m[k])\n}\n\nclone := maps.Clone(m)\nmaps.Equal(a, b)\nmaps.DeleteFunc(m, func(k string, v int) bool { return v == 0 })" },
        { type: "h", text: "Patterns: maps of slices and sets" },
        { type: "p", text: "Grouping: `groups[key] = append(groups[key], item)` works even for a new key, because the missing slice is `nil` and `append` handles `nil`. Sets: Go has no set type, so use `map[string]struct{}`. The empty struct takes zero bytes; `map[string]bool` also works and reads a little more naturally." },
        { type: "tip", text: "Maps are not safe for concurrent writes: two goroutines writing at once crash the program with `fatal error: concurrent map writes`. Guard with a `sync.Mutex` or use `sync.Map` for specific patterns (Level 3)." },
      ],
      example: {
        title: "Inventory, grouping and a set",
        code: `package main

import (
	"fmt"
	"maps"
	"slices"
	"strings"
)

func main() {
	stock := map[string]int{"apple": 5, "mango": 0}
	stock["banana"] = 12

	if qty, ok := stock["mango"]; ok {
		fmt.Println("mango tracked, qty", qty)
	}
	if _, ok := stock["kiwi"]; !ok {
		fmt.Println("kiwi not tracked, zero value:", stock["kiwi"])
	}

	delete(stock, "apple")
	for _, k := range slices.Sorted(maps.Keys(stock)) {
		fmt.Printf("%s=%d\\n", k, stock[k])
	}

	byLetter := map[string][]string{}
	for _, w := range []string{"go", "rust", "gleam", "ruby"} {
		first := w[:1]
		byLetter[first] = append(byLetter[first], w)
	}
	fmt.Println(byLetter)

	seen := map[string]struct{}{}
	for _, tag := range strings.Fields("go api go db api") {
		seen[tag] = struct{}{}
	}
	fmt.Println(len(seen), "unique tags:", slices.Sorted(maps.Keys(seen)))
}`,
        output: `mango tracked, qty 0
kiwi not tracked, zero value: 0
banana=12
mango=0
map[g:[go gleam] r:[rust ruby]]
3 unique tags: [api db go]`,
        notes: [
          "`stock[\"mango\"]` and `stock[\"kiwi\"]` both read as `0`; only `ok` tells them apart.",
          "`byLetter[first] = append(byLetter[first], w)` needs no \"does the key exist\" check.",
          "`strings.Fields` splits on any run of whitespace; strings get their own lesson next.",
        ],
      },
      challenges: [
        {
          id: "word-count",
          title: "Count words",
          task: "Count how often each word appears in `text` and print `word=count` lines in alphabetical order.",
          starter: `package main

import (
	"fmt"
	"strings"
)

func main() {
	text := "the quick fox jumps over the lazy dog the end"
	words := strings.Fields(text)
	// TODO: count into a map, then print sorted
	fmt.Println(len(words), "words")
}`,
          expected: `dog=1
end=1
fox=1
jumps=1
lazy=1
over=1
quick=1
the=3`,
          hints: [
            "`counts := make(map[string]int)` then `counts[w]++` for each word; a missing key starts at 0.",
            "Import `maps` and `slices`, then `for _, w := range slices.Sorted(maps.Keys(counts))`.",
          ],
          solution: `package main

import (
	"fmt"
	"maps"
	"slices"
	"strings"
)

func main() {
	text := "the quick fox jumps over the lazy dog the end"
	counts := make(map[string]int)
	for _, w := range strings.Fields(text) {
		counts[w]++
	}
	for _, w := range slices.Sorted(maps.Keys(counts)) {
		fmt.Printf("%s=%d\\n", w, counts[w])
	}
}`,
          explain: "`counts[w]++` relies on the zero value: reading a missing key gives `0`, so incrementing just works. Without sorting the keys, the line order would change from run to run.",
        },
        {
          id: "invert-map",
          title: "Invert a map into groups",
          task: "`userCity` maps users to cities. Build `map[string][]string` from city to users, sort each user list, and print cities in alphabetical order.",
          starter: `package main

import "fmt"

func main() {
	userCity := map[string]string{
		"asha":  "Pune",
		"ravi":  "Thane",
		"meera": "Pune",
		"kabir": "Mumbai",
		"dev":   "Thane",
	}
	// TODO: build cityUsers and print it sorted
	fmt.Println(len(userCity), "users")
}`,
          expected: `Mumbai: [kabir]
Pune: [asha meera]
Thane: [dev ravi]`,
          hints: [
            "`cityUsers := map[string][]string{}`, then `cityUsers[city] = append(cityUsers[city], user)` while ranging over `userCity`.",
            "The users are appended in random map order, so `slices.Sort` each group afterwards.",
            "Print with `slices.Sorted(maps.Keys(cityUsers))`; `fmt.Println(city+\":\", users)` prints the slice in brackets.",
          ],
          solution: `package main

import (
	"fmt"
	"maps"
	"slices"
)

func main() {
	userCity := map[string]string{
		"asha":  "Pune",
		"ravi":  "Thane",
		"meera": "Pune",
		"kabir": "Mumbai",
		"dev":   "Thane",
	}
	cityUsers := map[string][]string{}
	for user, city := range userCity {
		cityUsers[city] = append(cityUsers[city], user)
	}
	for _, city := range slices.Sorted(maps.Keys(cityUsers)) {
		users := cityUsers[city]
		slices.Sort(users)
		fmt.Println(city+":", users)
	}
}`,
          explain: "Two sources of randomness had to be removed: the order of cities and the order users were appended in each group. `slices.Sort(users)` sorts in place, and because `users` shares its backing array with the map's value, the map entry is sorted too.",
        },
        {
          id: "set-ops",
          title: "Set intersection and difference",
          task: "Using `map[string]struct{}` as a set, print the skills both candidates share and the skills only `a` has, each sorted.",
          starter: `package main

import "fmt"

func toSet(items []string) map[string]struct{} {
	// TODO
	_ = items
	return nil
}

func main() {
	a := []string{"go", "sql", "docker", "react", "go"}
	b := []string{"python", "sql", "go", "aws"}
	setB := toSet(b)
	// TODO: print "both: [...]" and "only a: [...]"
	fmt.Println(len(a), len(setB))
}`,
          expected: `both: [go sql]
only a: [docker react]`,
          hints: [
            "`toSet`: `s := make(map[string]struct{}, len(items))`, then `s[it] = struct{}{}` for each item.",
            "Range over `toSet(a)` (not `a`, which contains `go` twice) and check membership with `_, ok := setB[skill]`.",
            "Collect into two slices and `slices.Sort` them before printing.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func toSet(items []string) map[string]struct{} {
	s := make(map[string]struct{}, len(items))
	for _, it := range items {
		s[it] = struct{}{}
	}
	return s
}

func main() {
	a := []string{"go", "sql", "docker", "react", "go"}
	b := []string{"python", "sql", "go", "aws"}
	setB := toSet(b)

	var both, onlyA []string
	for skill := range toSet(a) {
		if _, ok := setB[skill]; ok {
			both = append(both, skill)
		} else {
			onlyA = append(onlyA, skill)
		}
	}
	slices.Sort(both)
	slices.Sort(onlyA)
	fmt.Println("both:", both)
	fmt.Println("only a:", onlyA)
}`,
          explain: "Membership checks are O(1), so the whole thing is O(n+m) instead of the O(n·m) of nested loops. Converting `a` to a set first also de-duplicates it, which is why `go` appears once.",
        },
        {
          id: "group-anagrams",
          title: "Group anagrams",
          task: "Interview classic: group words that are anagrams of each other. Use the word's letters, sorted, as the map key. Print groups ordered by key, each group's words sorted.",
          starter: `package main

import "fmt"

func signature(word string) string {
	// TODO: return the word's letters in sorted order
	return word
}

func main() {
	words := []string{"eat", "tea", "tan", "ate", "nat", "bat"}
	// TODO: group by signature and print "key: [words]"
	for _, w := range words {
		fmt.Println(signature(w))
	}
}`,
          expected: `abt: [bat]
aet: [ate eat tea]
ant: [nat tan]`,
          hints: [
            "`letters := []byte(word)`, `slices.Sort(letters)`, `return string(letters)`. Bytes are fine for ASCII; use `[]rune` for Unicode.",
            "`groups := map[string][]string{}` and `groups[signature(w)] = append(groups[signature(w)], w)`.",
            "Sort the keys for output and sort each group before printing.",
          ],
          solution: `package main

import (
	"fmt"
	"maps"
	"slices"
)

func signature(word string) string {
	letters := []byte(word)
	slices.Sort(letters)
	return string(letters)
}

func main() {
	words := []string{"eat", "tea", "tan", "ate", "nat", "bat"}
	groups := map[string][]string{}
	for _, w := range words {
		key := signature(w)
		groups[key] = append(groups[key], w)
	}
	for _, key := range slices.Sorted(maps.Keys(groups)) {
		group := groups[key]
		slices.Sort(group)
		fmt.Printf("%s: %v\\n", key, group)
	}
}`,
          explain: "Every anagram shares the same sorted-letter signature, so it collides into the same map bucket. Cost is O(n · k log k) for n words of length k. A faster key for lowercase ASCII is a `[26]int` letter-count array, which is comparable and so a valid map key.",
          leetcode: "group-anagrams",
        },
      ],
      interview: [
        { q: "Why is map iteration order random in Go?", a: "The runtime deliberately randomises the starting point so programs cannot depend on an order the implementation does not guarantee. This stopped code from breaking when the hash map internals changed (as they did with the Swiss-table map in Go 1.24)." },
        { q: "What happens if two goroutines write to the same map?", a: "The runtime detects it and crashes with fatal error: concurrent map writes, which cannot be recovered. Protect the map with a sync.Mutex/RWMutex, or use sync.Map for append-only or disjoint-key workloads." },
        { q: "How do you implement a set in Go?", a: "map[T]struct{} — the empty struct uses no memory for values. Add with s[k] = struct{}{}, test with _, ok := s[k], remove with delete(s, k)." },
      ],
    },
    {
      id: "strings-runes",
      title: "Strings, bytes & runes",
      summary: "UTF-8 under the hood, bytes vs runes, the strings package, efficient building and strconv.",
      minutes: 40,
      theory: [
        { type: "p", text: "A Go `string` is an immutable sequence of bytes, by convention UTF-8 encoded. `len(s)` counts bytes, not characters, and `s[i]` gives a `byte` (`uint8`). ASCII characters are one byte each, but `₹` is three bytes and most Devanagari letters are three bytes too." },
        { type: "list", items: [
          "`byte` is an alias for `uint8`: one raw byte.",
          "`rune` is an alias for `int32`: one Unicode code point. A rune literal uses single quotes, `'₹'`.",
          "`utf8.RuneCountInString(s)` counts code points; `[]rune(s)` converts to a slice of code points you can index.",
        ] },
        { type: "h", text: "Ranging over a string" },
        { type: "p", text: "`for i, r := range s` decodes UTF-8 as it goes: `r` is a `rune` and `i` is the byte offset where it starts, so indexes jump (0, 1, 2, 5 …) after a multi-byte character. A plain `for i := 0; i < len(s); i++` walks bytes instead." },
        { type: "warn", text: "Slicing (`s[:3]`) and indexing work on bytes, so they can cut a character in half and produce invalid UTF-8. Reversing a string byte by byte corrupts every non-ASCII character. Convert to `[]rune` first. Even runes are not the whole story: `नमस्ते` is 6 runes because combining marks are separate code points, although a reader sees 3 or 4 characters." },
        { type: "h", text: "The strings package" },
        { type: "code", label: "the functions you will reach for", code: "strings.Split(\"a,b,c\", \",\")       // [a b c]\nstrings.Fields(\"  a  b \")          // [a b], splits on any whitespace\nstrings.Join(parts, \", \")\nstrings.TrimSpace(s); strings.Trim(s, \"-\"); strings.TrimPrefix(s, \"v\")\nstrings.Contains(s, \"go\"); strings.HasPrefix(s, \"http\"); strings.Index(s, \":\")\nstrings.ToLower(s); strings.EqualFold(a, b) // case-insensitive compare\nstrings.ReplaceAll(s, \" \", \"-\")\nkey, value, ok := strings.Cut(\"port=8080\", \"=\")" },
        { type: "h", text: "Building strings efficiently" },
        { type: "p", text: "Strings are immutable, so `s += x` in a loop allocates a new string every time: O(n²) for large outputs. Use `strings.Builder`: `sb.WriteString`, `sb.WriteRune`, `sb.WriteByte`, or `fmt.Fprintf(&sb, ...)`, then `sb.String()` once at the end. Its zero value is ready to use." },
        { type: "h", text: "strconv: strings to numbers and back" },
        { type: "p", text: "`strconv.Atoi(\"42\")` returns `(int, error)`; `strconv.Itoa(42)` returns `\"42\"`. Use `ParseFloat(s, 64)`, `ParseBool`, `ParseInt(s, base, bits)` for other types and `FormatFloat` / `FormatInt` to go back." },
        { type: "warn", text: "`string(65)` is `\"A\"`, not `\"65\"`: converting an integer to a string treats it as a code point, and `go vet` warns about it. Use `strconv.Itoa` for numbers." },
      ],
      example: {
        title: "Rupees, Hindi text, building and parsing",
        code: `package main

import (
	"fmt"
	"strconv"
	"strings"
	"unicode/utf8"
)

func main() {
	price := "₹499"
	fmt.Println(len(price), "bytes,", utf8.RuneCountInString(price), "runes")
	fmt.Printf("price[0] = %d (a byte), first rune = %c\\n", price[0], []rune(price)[0])

	for i, r := range "Go₹!" {
		fmt.Printf("%d:%c ", i, r)
	}
	fmt.Println()

	hindi := "नमस्ते"
	fmt.Println(hindi, len(hindi), "bytes,", utf8.RuneCountInString(hindi), "runes")

	csv := " go, sql ,react "
	parts := strings.Split(strings.TrimSpace(csv), ",")
	for i, p := range parts {
		parts[i] = strings.ToUpper(strings.TrimSpace(p))
	}
	fmt.Println(strings.Join(parts, " | "))
	fmt.Println(strings.Contains(csv, "sql"), strings.Count("banana", "a"), strings.Repeat("=", 5))

	var sb strings.Builder
	for i := range 3 {
		fmt.Fprintf(&sb, "[%d]", i)
	}
	fmt.Println(sb.String())

	n, err := strconv.Atoi("42")
	fmt.Println(n+1, err)
	if _, err := strconv.Atoi("4x2"); err != nil {
		fmt.Println("error:", err)
	}
	fmt.Println(strconv.Itoa(7)+"7", strconv.FormatFloat(2.5, 'f', 2, 64))
}`,
        output: `6 bytes, 4 runes
price[0] = 226 (a byte), first rune = ₹
0:G 1:o 2:₹ 5:!
नमस्ते 18 bytes, 6 runes
GO | SQL | REACT
true 3 =====
[0][1][2]
43 <nil>
error: strconv.Atoi: parsing "4x2": invalid syntax
77 2.50`,
        notes: [
          "`₹` occupies bytes 2, 3 and 4, which is why the next index printed is 5.",
          "`price[0]` is 226, the first byte of the three-byte encoding of `₹`, not a character.",
          "`strconv.Itoa(7)+\"7\"` is string concatenation: `\"77\"`, not 14.",
        ],
      },
      challenges: [
        {
          id: "reverse-runes",
          title: "Reverse a string safely",
          task: "The starter reverses bytes, which mangles `₹` and `é`. Fix `reverse` so it reverses by rune and both lines print correctly.",
          starter: `package main

import "fmt"

func reverse(s string) string {
	b := []byte(s)
	for i, j := 0, len(b)-1; i < j; i, j = i+1, j-1 {
		b[i], b[j] = b[j], b[i]
	}
	return string(b)
}

func main() {
	fmt.Println(reverse("hello"))
	fmt.Println(reverse("Go ₹ caf\\u00e9"))
}`,
          expected: "olleh\néfac ₹ oG",
          hints: [
            "Run the starter: `hello` works because it is ASCII; the second line prints garbage because multi-byte characters get their bytes reversed.",
            "Change one conversion: `[]rune(s)` instead of `[]byte(s)`.",
          ],
          solution: `package main

import "fmt"

func reverse(s string) string {
	r := []rune(s)
	for i, j := 0, len(r)-1; i < j; i, j = i+1, j-1 {
		r[i], r[j] = r[j], r[i]
	}
	return string(r)
}

func main() {
	fmt.Println(reverse("hello"))
	fmt.Println(reverse("Go ₹ caf\\u00e9"))
}`,
          explain: "`[]rune(s)` decodes UTF-8 into code points, so each character moves as a unit; `string(r)` re-encodes it. Note the multiple assignment `i, j = i+1, j-1` and the swap `a, b = b, a`, which need no temporary variable.",
        },
        {
          id: "slugify",
          title: "Build a URL slug",
          task: "Implement `slugify` with a `strings.Builder`: lower-case the input, keep letters and digits, turn every run of other characters into a single `-`, and never start or end with `-`.",
          starter: `package main

import (
	"fmt"
	"strings"
)

func slugify(s string) string {
	var sb strings.Builder
	// TODO: walk the runes of strings.ToLower(s)
	sb.WriteString(s)
	return sb.String()
}

func main() {
	fmt.Println(slugify("  Hello World, Go 1.24!  "))
	fmt.Println(slugify("---Already--slugged---"))
	fmt.Println(slugify("C++ & Go"))
}`,
          expected: `hello-world-go-1-24
already-slugged
c-go`,
          hints: [
            "Import `unicode` and test each rune with `unicode.IsLetter(r) || unicode.IsDigit(r)`.",
            "Rather than writing `-` immediately, remember a `pendingDash` flag when you see a separator.",
            "When you next write a letter or digit, emit the dash first, but only if `sb.Len() > 0`. That handles leading, trailing and repeated separators in one rule.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
	"unicode"
)

func slugify(s string) string {
	var sb strings.Builder
	pendingDash := false
	for _, r := range strings.ToLower(s) {
		if !unicode.IsLetter(r) && !unicode.IsDigit(r) {
			pendingDash = true
			continue
		}
		if pendingDash && sb.Len() > 0 {
			sb.WriteByte('-')
		}
		pendingDash = false
		sb.WriteRune(r)
	}
	return sb.String()
}

func main() {
	fmt.Println(slugify("  Hello World, Go 1.24!  "))
	fmt.Println(slugify("---Already--slugged---"))
	fmt.Println(slugify("C++ & Go"))
}`,
          explain: "Deferring the dash until the next kept character collapses runs of separators and drops trailing ones; the `sb.Len() > 0` check drops leading ones. The builder grows one buffer instead of allocating a new string per character as `+=` would.",
        },
        {
          id: "parse-config",
          title: "Parse a typed config string",
          task: "Parse `key=value` pairs separated by `;`. Split each pair with `strings.Cut`; report a pair with no `=`. Convert `debug` with `ParseBool`, `timeout` with `ParseFloat` and everything else with `Atoi`, and pass the result to the `show` helper.",
          starter: `package main

import (
	"fmt"
	"strings"
)

// show prints a parsed value with its type, or the parse error.
// any accepts a value of any type; interfaces are covered in Level 2.
func show(key string, value any, err error) {
	if err != nil {
		fmt.Printf("%s: error: %v\\n", key, err)
		return
	}
	fmt.Printf("%s: %v (%T)\\n", key, value, value)
}

func main() {
	cfg := "port=8080;debug=true;timeout=2.5;retries=x;verbose"
	for _, pair := range strings.Split(cfg, ";") {
		// TODO: strings.Cut, then convert with strconv based on the key
		show(pair, pair, nil)
	}
}`,
          expected: `port: 8080 (int)
debug: true (bool)
timeout: 2.5 (float64)
retries: error: strconv.Atoi: parsing "x": invalid syntax
verbose: missing "="`,
          hints: [
            "`key, raw, ok := strings.Cut(pair, \"=\")`. When `ok` is false, print `<pair>: missing \"=\"` and `continue`.",
            "`switch key { case \"debug\": ... case \"timeout\": ... default: ... }`. Each case declares its own `v, err :=`; case bodies are separate scopes.",
            "`strconv.ParseFloat(raw, 64)` returns a `float64`. Use `%q` or escape the quotes to print `\"=\"`.",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
	"strings"
)

// show prints a parsed value with its type, or the parse error.
// any accepts a value of any type; interfaces are covered in Level 2.
func show(key string, value any, err error) {
	if err != nil {
		fmt.Printf("%s: error: %v\\n", key, err)
		return
	}
	fmt.Printf("%s: %v (%T)\\n", key, value, value)
}

func main() {
	cfg := "port=8080;debug=true;timeout=2.5;retries=x;verbose"
	for _, pair := range strings.Split(cfg, ";") {
		key, raw, ok := strings.Cut(pair, "=")
		if !ok {
			fmt.Printf("%s: missing %q\\n", pair, "=")
			continue
		}
		switch key {
		case "debug":
			v, err := strconv.ParseBool(raw)
			show(key, v, err)
		case "timeout":
			v, err := strconv.ParseFloat(raw, 64)
			show(key, v, err)
		default:
			v, err := strconv.Atoi(raw)
			show(key, v, err)
		}
	}
}`,
          explain: "`strings.Cut` (Go 1.18) replaces the old `strings.SplitN(s, \"=\", 2)` dance and tells you whether the separator was there. strconv errors carry the function name and the offending input, so they are good to surface as-is. This is a miniature version of how env and flag parsers work.",
        },
        {
          id: "valid-palindrome",
          title: "Valid palindrome",
          task: "Interview classic: `isPalindrome` should ignore case and anything that is not a letter or digit, and work on runes rather than bytes. Use two pointers.",
          starter: `package main

import "fmt"

func isPalindrome(s string) bool {
	// TODO: normalise, then compare from both ends
	return s == ""
}

func main() {
	inputs := []string{
		"A man, a plan, a canal: Panama",
		"race a car",
		"",
		"Was it a car or a cat I saw?",
	}
	for _, in := range inputs {
		fmt.Printf("%q: %v\\n", in, isPalindrome(in))
	}
}`,
          expected: `"A man, a plan, a canal: Panama": true
"race a car": false
"": true
"Was it a car or a cat I saw?": true`,
          hints: [
            "Build a cleaned `[]rune`: for each rune that passes `unicode.IsLetter(r) || unicode.IsDigit(r)`, append `unicode.ToLower(r)`.",
            "Two pointers: `for i, j := 0, len(cleaned)-1; i < j; i, j = i+1, j-1`; return false on the first mismatch.",
            "An empty input leaves `cleaned` empty, the loop never runs, and the function returns true.",
          ],
          solution: `package main

import (
	"fmt"
	"unicode"
)

func isPalindrome(s string) bool {
	cleaned := make([]rune, 0, len(s))
	for _, r := range s {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			cleaned = append(cleaned, unicode.ToLower(r))
		}
	}
	for i, j := 0, len(cleaned)-1; i < j; i, j = i+1, j-1 {
		if cleaned[i] != cleaned[j] {
			return false
		}
	}
	return true
}

func main() {
	inputs := []string{
		"A man, a plan, a canal: Panama",
		"race a car",
		"",
		"Was it a car or a cat I saw?",
	}
	for _, in := range inputs {
		fmt.Printf("%q: %v\\n", in, isPalindrome(in))
	}
}`,
          explain: "O(n) time and O(n) extra space for the cleaned runes. Interviewers often ask for O(1) space next: run the two pointers over the original string, skipping non-alphanumerics in place. With non-ASCII input that requires decoding runes from both ends (`utf8.DecodeRuneInString` and `utf8.DecodeLastRuneInString`), a nice follow-up to talk through.",
          leetcode: "valid-palindrome",
        },
      ],
      interview: [
        { q: "What does len return for a string, and how do you count characters?", a: "len returns the number of bytes. utf8.RuneCountInString counts code points. Even that differs from user-perceived characters (grapheme clusters) for combining marks and emoji, which need a package such as golang.org/x/text or rivo/uniseg." },
        { q: "Why use strings.Builder instead of += in a loop?", a: "Strings are immutable, so each += allocates and copies the whole string: O(n²) overall. Builder appends into a growing byte buffer and converts to a string once without an extra copy." },
        { q: "What is the difference between a byte and a rune?", a: "byte is uint8, one raw byte of the UTF-8 encoding. rune is int32, one Unicode code point. Indexing a string yields bytes; ranging over it yields runes." },
      ],
    },
  ],
};

export default level;
