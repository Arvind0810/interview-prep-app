// DSA · Level 3 — Linear structures. Schema: see src/data/practice/index.js.
const level = {
  id: "linear",
  title: "Linear structures",
  summary: "Stacks, monotonic stacks, queues and deques, linked lists and recursion: the building blocks for trees and graphs.",
  lessons: [
    {
      id: "stacks",
      title: "Stacks",
      summary: "Last in, first out: a slice-backed stack for matching brackets, undo-style processing and expression evaluation.",
      minutes: 40,
      theory: [
        { type: "p", text: "A stack is last-in, first-out (LIFO): you push onto the top and pop from the top. In Go a slice is the stack. `append` pushes, `s[len(s)-1]` peeks and `s = s[:len(s)-1]` pops, all O(1) (append amortised)." },
        { type: "code", label: "Slice-backed stack", code: `stack := []int{}
stack = append(stack, x)       // push
top := stack[len(stack)-1]     // peek (check len > 0 first!)
stack = stack[:len(stack)-1]   // pop
empty := len(stack) == 0` },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "Matching pairs that nest: brackets, tags, `if`/`end`.",
          "\"Process the most recent unfinished thing first\": undo, backspace, removing adjacent duplicates.",
          "Evaluating expressions (postfix / RPN, calculators) or parsing nested structures.",
          "Turning recursion into iteration: an explicit stack replaces the call stack (DFS).",
        ] },
        { type: "h", text: "Augmenting a stack" },
        { type: "p", text: "You can store extra information per entry. A min-stack keeps, alongside each value, the minimum of everything at or below it, so `GetMin` is O(1) and still correct after any pop." },
        { type: "warn", text: "Popping or peeking an empty slice panics with an index out of range. Every pop in an interview solution should be guarded by a length check, or justified by the problem's guarantees." },
        { type: "tip", text: "A generic stack type (`type Stack[T any] []T` with `Push`/`Pop` methods) is nice in production code, but in an interview a bare slice is faster to write and easier to read." },
        { type: "p", text: "Complexity: each element is pushed and popped at most once, so a stack-based scan is O(n) time and O(n) space in the worst case." },
      ],
      example: {
        title: "Remove all adjacent duplicates",
        code: `package main

import "fmt"

// removeDuplicates repeatedly deletes pairs of equal adjacent letters.
func removeDuplicates(s string) string {
	stack := make([]byte, 0, len(s))
	for i := 0; i < len(s); i++ {
		if len(stack) > 0 && stack[len(stack)-1] == s[i] {
			stack = stack[:len(stack)-1] // the pair cancels out
		} else {
			stack = append(stack, s[i])
		}
	}
	return string(stack)
}

func main() {
	for _, s := range []string{"abbaca", "azxxzy", "aa", "abc", ""} {
		fmt.Printf("%q -> %q\\n", s, removeDuplicates(s))
	}
}`,
        output: `"abbaca" -> "ca"
"azxxzy" -> "ay"
"aa" -> ""
"abc" -> "abc"
"" -> ""`,
        notes: [
          "Removing `bb` makes the two `a`s adjacent. The stack handles that cascade for free because the new top is exactly the letter that is now next to the incoming one.",
          "The `[]byte` stack doubles as the output buffer: no `strings.Builder` needed.",
        ],
      },
      challenges: [
        {
          id: "baseball-game",
          title: "Baseball game",
          task: "Process `ops`: an integer string records that score; `\"+\"` records the sum of the previous two scores; `\"D\"` records double the previous score; `\"C\"` removes the previous score. Return the sum of the scores left. Inputs are always valid.",
          starter: `package main

import "fmt"

func calPoints(ops []string) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(calPoints([]string{"5", "2", "C", "D", "+"}))
	fmt.Println(calPoints([]string{"5", "-2", "4", "C", "D", "9", "+", "+"}))
	fmt.Println(calPoints([]string{"1", "C"}))
	fmt.Println(calPoints([]string{"7"}))
	fmt.Println(calPoints([]string{}))
}`,
          expected: `30
27
0
7
0`,
          hints: [
            "Keep the recorded scores in a `[]int` stack.",
            "Use a `switch op` for `\"+\"`, `\"D\"` and `\"C\"`; the `default` case parses the number with `strconv.Atoi`.",
            "Sum the stack at the end. Handle the `Atoi` error even though inputs are valid.",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
)

func calPoints(ops []string) int {
	var scores []int
	for _, op := range ops {
		n := len(scores)
		switch op {
		case "+":
			scores = append(scores, scores[n-1]+scores[n-2])
		case "D":
			scores = append(scores, 2*scores[n-1])
		case "C":
			scores = scores[:n-1]
		default:
			v, err := strconv.Atoi(op)
			if err != nil {
				return 0
			}
			scores = append(scores, v)
		}
	}
	total := 0
	for _, s := range scores {
		total += s
	}
	return total
}

func main() {
	fmt.Println(calPoints([]string{"5", "2", "C", "D", "+"}))
	fmt.Println(calPoints([]string{"5", "-2", "4", "C", "D", "9", "+", "+"}))
	fmt.Println(calPoints([]string{"1", "C"}))
	fmt.Println(calPoints([]string{"7"}))
	fmt.Println(calPoints([]string{}))
}`,
          explain: "O(n) time, O(n) space. The warm-up isolates the mechanics: push, peek at the top one or two, pop. `\"C\"` is an undo, the canonical reason to reach for a stack.",
          leetcode: "baseball-game",
        },
        {
          id: "valid-parentheses",
          title: "Valid parentheses",
          task: "Return true if every bracket in `s` (`()[]{}`) is closed by the same type in the correct order.",
          starter: `package main

import "fmt"

func isValid(s string) bool {
	// TODO
	return false
}

func main() {
	for _, s := range []string{"()", "()[]{}", "{[]}", "(]", "([)]", "", "(", "]"} {
		fmt.Printf("%q %v\\n", s, isValid(s))
	}
}`,
          expected: `"()" true
"()[]{}" true
"{[]}" true
"(]" false
"([)]" false
"" true
"(" false
"]" false`,
          hints: [
            "Push opening brackets. A closing bracket must match the most recent unmatched opener: the top of the stack.",
            "A map from closer to opener keeps it short: `pairs := map[byte]byte{')': '(', ']': '[', '}': '{'}`.",
            "Fail on a closer with an empty stack or the wrong top; at the end the stack must be empty.",
          ],
          solution: `package main

import "fmt"

func isValid(s string) bool {
	pairs := map[byte]byte{')': '(', ']': '[', '}': '{'}
	stack := make([]byte, 0, len(s))
	for i := 0; i < len(s); i++ {
		c := s[i]
		opener, isCloser := pairs[c]
		if !isCloser {
			stack = append(stack, c)
			continue
		}
		if len(stack) == 0 || stack[len(stack)-1] != opener {
			return false
		}
		stack = stack[:len(stack)-1]
	}
	return len(stack) == 0
}

func main() {
	for _, s := range []string{"()", "()[]{}", "{[]}", "(]", "([)]", "", "(", "]"} {
		fmt.Printf("%q %v\\n", s, isValid(s))
	}
}`,
          explain: "O(n) time, O(n) space. The three ways to fail map to three test cases: wrong type (`\"(]\"`), closer with nothing open (`\"]\"`), and leftovers at the end (`\"(\"`). An early `len(s)%2 == 1` return is a free optimisation.",
          leetcode: "valid-parentheses",
        },
        {
          id: "min-stack",
          title: "Min stack",
          task: "Implement `MinStack` with `Push`, `Pop`, `Top` and `GetMin`, all O(1). Callers never pop or read an empty stack.",
          starter: `package main

import "fmt"

type MinStack struct {
	// TODO: add fields
}

func (s *MinStack) Push(x int) {
	// TODO
}

func (s *MinStack) Pop() {
	// TODO
}

func (s *MinStack) Top() int {
	// TODO
	return 0
}

func (s *MinStack) GetMin() int {
	// TODO
	return 0
}

func main() {
	var s MinStack
	s.Push(3)
	s.Push(5)
	fmt.Println(s.GetMin())
	s.Push(2)
	s.Push(2)
	fmt.Println(s.GetMin())
	s.Pop()
	fmt.Println(s.GetMin())
	s.Pop()
	fmt.Println(s.GetMin())
	fmt.Println(s.Top())
	s.Push(-1)
	fmt.Println(s.Top(), s.GetMin())
}`,
          expected: `3
2
2
3
5
-1 -1`,
          hints: [
            "A single \"current min\" variable breaks after you pop the minimum: what was the min before it?",
            "Store the answer with each entry: push `{val, min(val, previous min)}`.",
            "Then `Top` and `GetMin` just read the top entry, and `Pop` is a slice truncation.",
          ],
          solution: `package main

import "fmt"

type entry struct {
	val, min int
}

type MinStack struct {
	items []entry
}

func (s *MinStack) Push(x int) {
	m := x
	if len(s.items) > 0 {
		m = min(m, s.items[len(s.items)-1].min)
	}
	s.items = append(s.items, entry{val: x, min: m})
}

func (s *MinStack) Pop() {
	s.items = s.items[:len(s.items)-1]
}

func (s *MinStack) Top() int {
	return s.items[len(s.items)-1].val
}

func (s *MinStack) GetMin() int {
	return s.items[len(s.items)-1].min
}

func main() {
	var s MinStack
	s.Push(3)
	s.Push(5)
	fmt.Println(s.GetMin())
	s.Push(2)
	s.Push(2)
	fmt.Println(s.GetMin())
	s.Pop()
	fmt.Println(s.GetMin())
	s.Pop()
	fmt.Println(s.GetMin())
	fmt.Println(s.Top())
	s.Push(-1)
	fmt.Println(s.Top(), s.GetMin())
}`,
          explain: "Every operation is O(1); space is O(n). Each entry remembers the minimum of the stack *as it was* when that entry was on top, so popping restores the previous minimum automatically. Pushing the duplicate `2` twice is the case that breaks a \"min stack only on strictly smaller\" variant.",
          leetcode: "min-stack",
        },
        {
          id: "evaluate-rpn",
          title: "Evaluate reverse Polish notation",
          task: "Evaluate an expression in postfix notation, e.g. `[\"2\" \"1\" \"+\" \"3\" \"*\"]` = `(2 + 1) * 3`. Operators are `+ - * /`; division truncates toward zero. The expression is always valid.",
          starter: `package main

import "fmt"

func evalRPN(tokens []string) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(evalRPN([]string{"2", "1", "+", "3", "*"}))
	fmt.Println(evalRPN([]string{"4", "13", "5", "/", "+"}))
	fmt.Println(evalRPN([]string{"10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"}))
	fmt.Println(evalRPN([]string{"3", "4", "-"}))
	fmt.Println(evalRPN([]string{"7"}))
}`,
          expected: `9
6
22
-1
7`,
          hints: [
            "Numbers are pushed. An operator pops two operands, applies itself and pushes the result.",
            "Order matters for `-` and `/`: the first pop is the *right* operand, the second the left.",
            "Go's integer `/` already truncates toward zero. Parse numbers with `strconv.Atoi` (it handles `-11`).",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
)

func evalRPN(tokens []string) int {
	var stack []int
	for _, tok := range tokens {
		switch tok {
		case "+", "-", "*", "/":
			n := len(stack)
			a, b := stack[n-2], stack[n-1]
			stack = stack[:n-2]
			var r int
			switch tok {
			case "+":
				r = a + b
			case "-":
				r = a - b
			case "*":
				r = a * b
			default:
				r = a / b
			}
			stack = append(stack, r)
		default:
			v, err := strconv.Atoi(tok)
			if err != nil {
				return 0
			}
			stack = append(stack, v)
		}
	}
	return stack[len(stack)-1]
}

func main() {
	fmt.Println(evalRPN([]string{"2", "1", "+", "3", "*"}))
	fmt.Println(evalRPN([]string{"4", "13", "5", "/", "+"}))
	fmt.Println(evalRPN([]string{"10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"}))
	fmt.Println(evalRPN([]string{"3", "4", "-"}))
	fmt.Println(evalRPN([]string{"7"}))
}`,
          explain: "O(n) time, O(n) space. Postfix needs no precedence rules or parentheses: the stack order *is* the evaluation order. Matching on the whole token (not its first byte) avoids treating `\"-11\"` as an operator.",
          leetcode: "evaluate-reverse-polish-notation",
        },
      ],
      interview: [
        { q: "How do you implement a stack in Go?", a: "With a slice: append to push, s[len(s)-1] to peek, s = s[:len(s)-1] to pop. All O(1) (append amortised). Guard against popping an empty slice, which panics." },
        { q: "How would you implement a queue using two stacks?", a: "Push onto an in-stack. To dequeue, if the out-stack is empty, pop everything from the in-stack onto it (reversing the order), then pop the out-stack. Each element moves at most twice, so operations are amortised O(1)." },
      ],
    },
    {
      id: "monotonic-stack",
      title: "Monotonic stack",
      summary: "Keep a stack sorted as you scan to answer \"next greater / previous smaller\" questions for every element in O(n).",
      minutes: 45,
      theory: [
        { type: "p", text: "A monotonic stack is a stack whose contents stay sorted (increasing or decreasing) from bottom to top. Before pushing a new element you pop everything that would break the order, and the moment an element is popped is exactly when you learn its answer." },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "\"Next greater / next smaller element\" or \"previous greater / smaller\" for every position.",
          "\"How many days until a warmer temperature\", \"stock span\", \"how far can I see\".",
          "\"Largest rectangle\" or \"trapped water\": each bar needs the nearest smaller (or taller) bar on each side.",
          "A brute force that, for each element, scans left or right until some condition: that is O(n²) and a monotonic stack makes it O(n).",
        ] },
        { type: "h", text: "Next greater element template" },
        { type: "code", label: "Stack of indices, values decreasing", code: `ans := make([]int, len(nums))
for i := range ans {
	ans[i] = -1
}
var stack []int // indices still waiting for a greater element
for i, x := range nums {
	for len(stack) > 0 && nums[stack[len(stack)-1]] < x {
		top := stack[len(stack)-1]
		stack = stack[:len(stack)-1]
		ans[top] = x // x is the first greater element to the right of top
	}
	stack = append(stack, i)
}` },
        { type: "p", text: "Store **indices**, not values: you can always read the value through the index, and you often need the distance (`i - top`) or a position to write into." },
        { type: "h", text: "Choosing the direction" },
        { type: "list", items: [
          "Next *greater*: keep values decreasing; pop while the top is smaller than the incoming value.",
          "Next *smaller*: keep values increasing; pop while the top is larger.",
          "*Previous* smaller/greater: after popping, whatever is left on top is the answer for the incoming element.",
          "Circular arrays: loop `i` from `0` to `2n-1` and use `i % n`.",
        ] },
        { type: "p", text: "Complexity: O(n) time even with the inner loop, because each index is pushed once and popped at most once. O(n) space for the stack." },
        { type: "warn", text: "Strict vs non-strict comparison (`<` vs `<=`) decides how equal values are treated. Write down what should happen with duplicates (e.g. `[70, 70]`) before you choose." },
      ],
      example: {
        title: "Next greater element for every position",
        code: `package main

import "fmt"

func nextGreater(nums []int) []int {
	ans := make([]int, len(nums))
	for i := range ans {
		ans[i] = -1
	}
	var stack []int // indices, values decreasing from bottom to top
	for i, x := range nums {
		for len(stack) > 0 && nums[stack[len(stack)-1]] < x {
			top := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			ans[top] = x
		}
		stack = append(stack, i)
	}
	return ans
}

func main() {
	fmt.Println(nextGreater([]int{2, 1, 2, 4, 3}))
	fmt.Println(nextGreater([]int{1, 2, 3}))
	fmt.Println(nextGreater([]int{3, 2, 1}))
	fmt.Println(nextGreater([]int{}))
}`,
        output: `[4 2 4 -1 -1]
[2 3 -1]
[-1 -1 -1]
[]`,
        notes: [
          "Elements still on the stack at the end never found a greater element, so they keep the default -1.",
          "Trace `[2 1 2 4 3]`: the second `2` pops the `1` (answer 2); then `4` pops both `2`s (answer 4); `4` and `3` are never popped.",
        ],
      },
      challenges: [
        {
          id: "previous-smaller",
          title: "Previous smaller element",
          task: "For each position return the nearest value to its **left** that is strictly smaller, or -1 if there is none.",
          starter: `package main

import "fmt"

func previousSmaller(nums []int) []int {
	// TODO
	return nil
}

func main() {
	fmt.Println(previousSmaller([]int{3, 7, 8, 4}))
	fmt.Println(previousSmaller([]int{4, 5, 2, 10, 8}))
	fmt.Println(previousSmaller([]int{1, 1, 1}))
	fmt.Println(previousSmaller([]int{9}))
	fmt.Println(previousSmaller([]int{}))
}`,
          expected: `[-1 3 7 3]
[-1 4 -1 2 2]
[-1 -1 -1]
[-1]
[]`,
          hints: [
            "Keep the stack increasing. Values that are `>=` the incoming one can never be anyone's previous smaller again, so pop them.",
            "After popping, the top (if any) is the previous smaller element of the incoming value.",
            "Then push the incoming value. Here you can store values directly since only the value is needed.",
          ],
          solution: `package main

import "fmt"

func previousSmaller(nums []int) []int {
	ans := make([]int, len(nums))
	var stack []int // values, strictly increasing
	for i, x := range nums {
		for len(stack) > 0 && stack[len(stack)-1] >= x {
			stack = stack[:len(stack)-1]
		}
		ans[i] = -1
		if len(stack) > 0 {
			ans[i] = stack[len(stack)-1]
		}
		stack = append(stack, x)
	}
	return ans
}

func main() {
	fmt.Println(previousSmaller([]int{3, 7, 8, 4}))
	fmt.Println(previousSmaller([]int{4, 5, 2, 10, 8}))
	fmt.Println(previousSmaller([]int{1, 1, 1}))
	fmt.Println(previousSmaller([]int{9}))
	fmt.Println(previousSmaller([]int{}))
}`,
          explain: "O(n) time, O(n) space. This is the \"answer from what remains\" flavour: the answer is read from the top after popping, rather than assigned to what gets popped. Popping on `>=` is what makes `[1 1 1]` give all -1 (strictly smaller).",
        },
        {
          id: "daily-temperatures",
          title: "Daily temperatures",
          task: "For each day return how many days you must wait for a strictly warmer temperature, or 0 if it never comes.",
          starter: `package main

import "fmt"

func dailyTemperatures(temps []int) []int {
	// TODO
	return nil
}

func main() {
	fmt.Println(dailyTemperatures([]int{73, 74, 75, 71, 69, 72, 76, 73}))
	fmt.Println(dailyTemperatures([]int{30, 40, 50, 60}))
	fmt.Println(dailyTemperatures([]int{30, 60, 90}))
	fmt.Println(dailyTemperatures([]int{70, 70}))
	fmt.Println(dailyTemperatures([]int{50}))
}`,
          expected: `[1 1 4 2 1 1 0 0]
[1 1 1 0]
[1 1 0]
[0 0]
[0]`,
          hints: [
            "This is next greater element, but the answer is a distance, so store indices.",
            "Pop while `temps[top] < temps[i]`, setting `ans[top] = i - top`.",
            "`make([]int, n)` already fills with 0, which is the right default here.",
          ],
          solution: `package main

import "fmt"

func dailyTemperatures(temps []int) []int {
	ans := make([]int, len(temps))
	var stack []int // indices of days still waiting for a warmer one
	for i, t := range temps {
		for len(stack) > 0 && temps[stack[len(stack)-1]] < t {
			top := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			ans[top] = i - top
		}
		stack = append(stack, i)
	}
	return ans
}

func main() {
	fmt.Println(dailyTemperatures([]int{73, 74, 75, 71, 69, 72, 76, 73}))
	fmt.Println(dailyTemperatures([]int{30, 40, 50, 60}))
	fmt.Println(dailyTemperatures([]int{30, 60, 90}))
	fmt.Println(dailyTemperatures([]int{70, 70}))
	fmt.Println(dailyTemperatures([]int{50}))
}`,
          explain: "O(n) time, O(n) space. The stack holds a decreasing run of days with no warmer day yet; a warm day resolves several of them at once. Using `<` (strict) makes `[70 70]` correctly give `[0 0]`.",
          leetcode: "daily-temperatures",
        },
        {
          id: "next-greater-circular",
          title: "Next greater element II (circular)",
          task: "The array is circular: after the last element comes the first. For each element return the next greater value searching forward (wrapping around), or -1.",
          starter: `package main

import "fmt"

func nextGreaterElements(nums []int) []int {
	// TODO
	return nil
}

func main() {
	fmt.Println(nextGreaterElements([]int{1, 2, 1}))
	fmt.Println(nextGreaterElements([]int{1, 2, 3, 4, 3}))
	fmt.Println(nextGreaterElements([]int{5, 4, 3, 2, 1}))
	fmt.Println(nextGreaterElements([]int{3, 3}))
	fmt.Println(nextGreaterElements([]int{}))
}`,
          expected: `[2 -1 2]
[2 3 4 -1 4]
[-1 5 5 5 5]
[-1 -1]
[]`,
          hints: [
            "Pretend the array is written twice in a row: loop `i` from `0` to `2n-1` and read `nums[i%n]`.",
            "Same pop rule as before; only push indices during the first pass (`i < n`).",
            "Initialise every answer to -1.",
          ],
          solution: `package main

import "fmt"

func nextGreaterElements(nums []int) []int {
	n := len(nums)
	ans := make([]int, n)
	for i := range ans {
		ans[i] = -1
	}
	var stack []int
	for i := 0; i < 2*n; i++ {
		x := nums[i%n]
		for len(stack) > 0 && nums[stack[len(stack)-1]] < x {
			top := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			ans[top] = x
		}
		if i < n {
			stack = append(stack, i)
		}
	}
	return ans
}

func main() {
	fmt.Println(nextGreaterElements([]int{1, 2, 1}))
	fmt.Println(nextGreaterElements([]int{1, 2, 3, 4, 3}))
	fmt.Println(nextGreaterElements([]int{5, 4, 3, 2, 1}))
	fmt.Println(nextGreaterElements([]int{3, 3}))
	fmt.Println(nextGreaterElements([]int{}))
}`,
          explain: "O(n) time (2n iterations, each index pushed once), O(n) space. The second pass only resolves elements left over from the first, which is exactly \"wrapping around\". The maximum element always stays at -1.",
          leetcode: "next-greater-element-ii",
        },
        {
          id: "largest-rectangle",
          title: "Largest rectangle in histogram",
          task: "`heights` are bar heights of width 1. Return the area of the largest rectangle that fits entirely under the bars.",
          starter: `package main

import "fmt"

func largestRectangleArea(heights []int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(largestRectangleArea([]int{2, 1, 5, 6, 2, 3}))
	fmt.Println(largestRectangleArea([]int{2, 4}))
	fmt.Println(largestRectangleArea([]int{6, 2, 5, 4, 5, 1, 6}))
	fmt.Println(largestRectangleArea([]int{2, 2, 2}))
	fmt.Println(largestRectangleArea([]int{1}))
	fmt.Println(largestRectangleArea([]int{}))
}`,
          expected: `10
4
12
6
1
0`,
          hints: [
            "For each bar, the widest rectangle of exactly its height stretches until the nearest *smaller* bar on each side.",
            "Keep an increasing stack of indices. When a shorter bar arrives at `i`, pop `top`: its right limit is `i` and its left limit is the new top of the stack (or -1).",
            "Width = `i - left - 1`. Process a sentinel height 0 at `i == n` to flush the stack at the end.",
          ],
          solution: `package main

import "fmt"

func largestRectangleArea(heights []int) int {
	best := 0
	var stack []int // indices with increasing heights
	for i := 0; i <= len(heights); i++ {
		h := 0 // sentinel bar after the end flushes the stack
		if i < len(heights) {
			h = heights[i]
		}
		for len(stack) > 0 && heights[stack[len(stack)-1]] >= h {
			top := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			left := -1
			if len(stack) > 0 {
				left = stack[len(stack)-1]
			}
			best = max(best, heights[top]*(i-left-1))
		}
		stack = append(stack, i)
	}
	return best
}

func main() {
	fmt.Println(largestRectangleArea([]int{2, 1, 5, 6, 2, 3}))
	fmt.Println(largestRectangleArea([]int{2, 4}))
	fmt.Println(largestRectangleArea([]int{6, 2, 5, 4, 5, 1, 6}))
	fmt.Println(largestRectangleArea([]int{2, 2, 2}))
	fmt.Println(largestRectangleArea([]int{1}))
	fmt.Println(largestRectangleArea([]int{}))
}`,
          explain: "O(n) time, O(n) space, versus O(n²) for expanding around every bar. When a bar is popped, both of its boundaries are known at once: the incoming bar is its next smaller on the right and the bar beneath it in the stack is its previous smaller on the left. This is the hardest classic monotonic-stack problem; explain the two boundaries out loud before coding.",
          leetcode: "largest-rectangle-in-histogram",
        },
      ],
      interview: [
        { q: "Why is a monotonic stack O(n) despite the nested loop?", a: "Each index is pushed exactly once and popped at most once, so the total work of all inner loops combined is O(n). The cost is amortised over the whole scan." },
        { q: "Why store indices instead of values on the stack?", a: "The index gives you both the value (nums[i]) and the position, which you need for distances (daily temperatures), widths (histogram) or to write the answer into the right slot." },
      ],
    },
    {
      id: "queues-deques",
      title: "Queues & deques",
      summary: "First in, first out with slices and ring buffers, double-ended queues, the sliding window maximum and a first look at BFS.",
      minutes: 45,
      theory: [
        { type: "p", text: "A queue is first-in, first-out (FIFO): enqueue at the back, dequeue from the front. A deque (double-ended queue) allows push and pop at both ends. Go has no built-in queue type, so you choose a representation." },
        { type: "h", text: "Options in Go" },
        { type: "list", items: [
          "Slice: `q = append(q, x)` to enqueue, `x, q = q[0], q[1:]` to dequeue. Simple and fast; the default for BFS in interviews. The consumed prefix is only reclaimed when `append` reallocates.",
          "Ring buffer: a fixed array with `head` and `size`, indexing with `% cap`. O(1) both ends, no garbage. What you would use for a bounded production queue.",
          "`container/list`: a doubly linked list with `PushFront`, `PushBack`, `Remove`. A true O(1) deque, but values are `any` and every node allocates.",
          "Buffered channels are queues too, but they are for goroutine communication, not algorithms.",
        ] },
        { type: "code", label: "Slice as a queue", code: `queue := []int{start}
for len(queue) > 0 {
	cur := queue[0]
	queue = queue[1:]
	for _, next := range neighbours(cur) {
		queue = append(queue, next)
	}
}` },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "\"Process in arrival order\", \"recent requests within a time window\", task scheduling.",
          "Shortest path in an unweighted grid or graph: breadth-first search (BFS) explores in rings of increasing distance.",
          "\"Maximum/minimum of every window of size k\" → a monotonic deque.",
        ] },
        { type: "h", text: "Monotonic deque" },
        { type: "p", text: "For the sliding window maximum, keep a deque of indices whose values are decreasing. Pop from the back while the incoming value is larger (they can never be the max again), pop from the front when the index falls out of the window, and the front is always the current maximum. O(n) total." },
        { type: "h", text: "BFS preview" },
        { type: "p", text: "BFS from a source visits all nodes at distance 1, then distance 2, and so on, so the first time you reach the target is via a shortest path. Mark nodes visited when you **enqueue** them, not when you dequeue, or the same cell is added many times." },
        { type: "warn", text: "In a grid, check bounds before indexing (`r >= 0 && r < rows && c >= 0 && c < cols`), and treat a blocked start or an empty grid as \"unreachable\" up front." },
      ],
      example: {
        title: "A ring-buffer queue and a container/list deque",
        code: `package main

import (
	"container/list"
	"fmt"
)

type RingQueue struct {
	buf        []int
	head, size int
}

func NewRingQueue(capacity int) *RingQueue {
	return &RingQueue{buf: make([]int, capacity)}
}

// Enqueue adds x at the back; it reports false when the queue is full.
func (q *RingQueue) Enqueue(x int) bool {
	if q.size == len(q.buf) {
		return false
	}
	q.buf[(q.head+q.size)%len(q.buf)] = x
	q.size++
	return true
}

// Dequeue removes the front element; ok is false when the queue is empty.
func (q *RingQueue) Dequeue() (x int, ok bool) {
	if q.size == 0 {
		return 0, false
	}
	x = q.buf[q.head]
	q.head = (q.head + 1) % len(q.buf)
	q.size--
	return x, true
}

func main() {
	q := NewRingQueue(3)
	for _, x := range []int{1, 2, 3, 4} {
		fmt.Println("enqueue", x, q.Enqueue(x))
	}
	x, ok := q.Dequeue()
	fmt.Println("dequeue", x, ok)
	fmt.Println("enqueue 5", q.Enqueue(5)) // wraps around to slot 0
	var drained []int
	for q.size > 0 {
		v, _ := q.Dequeue()
		drained = append(drained, v)
	}
	fmt.Println("drained", drained)
	_, ok = q.Dequeue()
	fmt.Println("dequeue on empty:", ok)

	d := list.New()
	d.PushBack(1)
	d.PushBack(2)
	d.PushFront(0)
	var items []any
	for e := d.Front(); e != nil; e = e.Next() {
		items = append(items, e.Value)
	}
	fmt.Println("deque", items)
	d.Remove(d.Back())
	d.Remove(d.Front())
	fmt.Println("after popping both ends:", d.Front().Value)
}`,
        output: `enqueue 1 true
enqueue 2 true
enqueue 3 true
enqueue 4 false
dequeue 1 true
enqueue 5 true
drained [2 3 5]
dequeue on empty: false
deque [0 1 2]
after popping both ends: 1`,
        notes: [
          "The ring buffer never moves elements: `head` advances and indexes wrap with `%`.",
          "`container/list` stores `any`, so reading a value back as an `int` needs a type assertion: `e.Value.(int)`.",
        ],
      },
      challenges: [
        {
          id: "slice-queue",
          title: "A slice-backed queue",
          task: "Implement `Queue` with `Push(x)`, `Pop() (int, bool)` (false when empty) and `Len()`, backed by a slice.",
          starter: `package main

import "fmt"

type Queue struct {
	items []int
}

func (q *Queue) Push(x int) {
	// TODO
}

func (q *Queue) Pop() (int, bool) {
	// TODO
	return 0, false
}

func (q *Queue) Len() int {
	// TODO
	return 0
}

func main() {
	var q Queue
	q.Push(1)
	q.Push(2)
	q.Push(3)
	fmt.Println(q.Pop())
	fmt.Println(q.Len())
	q.Push(4)
	for q.Len() > 0 {
		fmt.Println(q.Pop())
	}
	fmt.Println(q.Pop())
}`,
          expected: `1 true
2
2 true
3 true
4 true
0 false`,
          hints: [
            "`Push` appends to `q.items`.",
            "`Pop` checks `len(q.items) == 0` first, then takes `q.items[0]` and re-slices `q.items = q.items[1:]`.",
            "`Len` is `len(q.items)`. Methods need pointer receivers so changes stick.",
          ],
          solution: `package main

import "fmt"

type Queue struct {
	items []int
}

func (q *Queue) Push(x int) {
	q.items = append(q.items, x)
}

func (q *Queue) Pop() (int, bool) {
	if len(q.items) == 0 {
		return 0, false
	}
	x := q.items[0]
	q.items = q.items[1:]
	return x, true
}

func (q *Queue) Len() int {
	return len(q.items)
}

func main() {
	var q Queue
	q.Push(1)
	q.Push(2)
	q.Push(3)
	fmt.Println(q.Pop())
	fmt.Println(q.Len())
	q.Push(4)
	for q.Len() > 0 {
		fmt.Println(q.Pop())
	}
	fmt.Println(q.Pop())
}`,
          explain: "All operations are O(1) (push amortised). `fmt.Println(q.Pop())` prints both return values because Go passes a multi-value call straight through as arguments. Returning `(value, ok)` instead of panicking mirrors how maps and channels report absence.",
        },
        {
          id: "recent-calls",
          title: "Number of recent calls",
          task: "`Ping(t)` records a request at time `t` (strictly increasing) and returns how many requests happened in the inclusive range `[t-3000, t]`.",
          starter: `package main

import "fmt"

type RecentCounter struct {
	// TODO: add fields
}

func (rc *RecentCounter) Ping(t int) int {
	// TODO
	return 0
}

func main() {
	var rc RecentCounter
	for _, t := range []int{1, 100, 3001, 3002, 7000, 7001} {
		fmt.Println(t, rc.Ping(t))
	}
}`,
          expected: `1 1
100 2
3001 3
3002 3
7000 1
7001 2`,
          hints: [
            "Keep the timestamps in a queue. Times arrive in order, so the oldest is always at the front.",
            "On each ping, enqueue `t`, then dequeue from the front while it is `< t-3000`.",
            "The answer is the queue length.",
          ],
          solution: `package main

import "fmt"

const windowMs = 3000

type RecentCounter struct {
	pings []int
}

func (rc *RecentCounter) Ping(t int) int {
	rc.pings = append(rc.pings, t)
	for rc.pings[0] < t-windowMs {
		rc.pings = rc.pings[1:]
	}
	return len(rc.pings)
}

func main() {
	var rc RecentCounter
	for _, t := range []int{1, 100, 3001, 3002, 7000, 7001} {
		fmt.Println(t, rc.Ping(t))
	}
}`,
          explain: "Amortised O(1) per ping: each timestamp is enqueued and dequeued once. The queue never holds more than the pings in one window. This is the core of a sliding-window rate limiter, a design you may well have built in a backend service.",
          leetcode: "number-of-recent-calls",
        },
        {
          id: "sliding-window-max",
          title: "Sliding window maximum",
          task: "Return the maximum of every contiguous window of size `k` (`1 ≤ k`), in O(n).",
          starter: `package main

import "fmt"

func maxSlidingWindow(nums []int, k int) []int {
	// TODO
	return nil
}

func main() {
	fmt.Println(maxSlidingWindow([]int{1, 3, -1, -3, 5, 3, 6, 7}, 3))
	fmt.Println(maxSlidingWindow([]int{9, 8, 7, 6}, 2))
	fmt.Println(maxSlidingWindow([]int{1, 2, 3, 4}, 4))
	fmt.Println(maxSlidingWindow([]int{4, 4, 4}, 1))
	fmt.Println(maxSlidingWindow([]int{}, 2))
}`,
          expected: `[3 3 5 5 6 7]
[9 8 7]
[4]
[4 4 4]
[]`,
          hints: [
            "A heap gives O(n log k). For O(n), keep a deque of indices whose values are decreasing.",
            "For each `i`: drop the front if it is `<= i-k` (out of the window); pop the back while its value is `<= nums[i]`; push `i`.",
            "Once `i >= k-1`, the front index holds the window's maximum.",
          ],
          solution: `package main

import "fmt"

func maxSlidingWindow(nums []int, k int) []int {
	var out []int
	var dq []int // indices; nums[dq[...]] is decreasing
	for i, x := range nums {
		if len(dq) > 0 && dq[0] <= i-k {
			dq = dq[1:]
		}
		for len(dq) > 0 && nums[dq[len(dq)-1]] <= x {
			dq = dq[:len(dq)-1]
		}
		dq = append(dq, i)
		if i >= k-1 {
			out = append(out, nums[dq[0]])
		}
	}
	return out
}

func main() {
	fmt.Println(maxSlidingWindow([]int{1, 3, -1, -3, 5, 3, 6, 7}, 3))
	fmt.Println(maxSlidingWindow([]int{9, 8, 7, 6}, 2))
	fmt.Println(maxSlidingWindow([]int{1, 2, 3, 4}, 4))
	fmt.Println(maxSlidingWindow([]int{4, 4, 4}, 1))
	fmt.Println(maxSlidingWindow([]int{}, 2))
}`,
          explain: "O(n) time, O(k) space. It combines a sliding window with a monotonic stack: the back of the deque behaves like a monotonic stack, and the front expires old indices. A smaller element to the left of a bigger one can never be a window maximum again, so discarding it is safe.",
          leetcode: "sliding-window-maximum",
        },
        {
          id: "grid-bfs",
          title: "Shortest path in a grid (BFS)",
          task: "`grid` rows use `.` for open cells and `#` for walls. Moving up/down/left/right costs 1 step. Return the fewest steps from the top-left to the bottom-right cell, or -1 if it cannot be reached (including a blocked start or an empty grid).",
          starter: `package main

import "fmt"

func shortestPath(grid []string) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(shortestPath([]string{
		"..#",
		".##",
		"...",
	}))
	fmt.Println(shortestPath([]string{
		".....",
		"####.",
		".....",
		".####",
		".....",
	}))
	fmt.Println(shortestPath([]string{".#", "#."}))
	fmt.Println(shortestPath([]string{"."}))
	fmt.Println(shortestPath([]string{"#.", ".."}))
	fmt.Println(shortestPath([]string{}))
}`,
          expected: `4
16
-1
0
-1
-1`,
          hints: [
            "BFS from `(0, 0)`. The queue holds cells; a `dist` grid (or a level counter) records steps.",
            "Use direction vectors `[][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}` and skip neighbours that are out of bounds, walls or already visited.",
            "Mark a cell visited (set its distance) when you enqueue it. Return the distance as soon as you dequeue the target.",
          ],
          solution: `package main

import "fmt"

type cell struct{ r, c int }

var directions = []cell{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}

func shortestPath(grid []string) int {
	if len(grid) == 0 || len(grid[0]) == 0 || grid[0][0] == '#' {
		return -1
	}
	rows, cols := len(grid), len(grid[0])
	dist := make([][]int, rows)
	for r := range dist {
		dist[r] = make([]int, cols)
		for c := range dist[r] {
			dist[r][c] = -1
		}
	}
	dist[0][0] = 0
	queue := []cell{{0, 0}}
	for len(queue) > 0 {
		cur := queue[0]
		queue = queue[1:]
		if cur.r == rows-1 && cur.c == cols-1 {
			return dist[cur.r][cur.c]
		}
		for _, d := range directions {
			nr, nc := cur.r+d.r, cur.c+d.c
			if nr < 0 || nr >= rows || nc < 0 || nc >= cols {
				continue
			}
			if grid[nr][nc] == '#' || dist[nr][nc] != -1 {
				continue
			}
			dist[nr][nc] = dist[cur.r][cur.c] + 1
			queue = append(queue, cell{nr, nc})
		}
	}
	return -1
}

func main() {
	fmt.Println(shortestPath([]string{
		"..#",
		".##",
		"...",
	}))
	fmt.Println(shortestPath([]string{
		".....",
		"####.",
		".....",
		".####",
		".....",
	}))
	fmt.Println(shortestPath([]string{".#", "#."}))
	fmt.Println(shortestPath([]string{"."}))
	fmt.Println(shortestPath([]string{"#.", ".."}))
	fmt.Println(shortestPath([]string{}))
}`,
          explain: "O(R·C) time and space: every cell is enqueued at most once. The `dist` grid doubles as the visited set. BFS gives the shortest path only because every move costs the same; weighted edges need Dijkstra, which you will meet in the graphs level.",
        },
      ],
      interview: [
        { q: "What are the trade-offs of using a slice as a queue in Go?", a: "It is simple and cache-friendly, and dequeue (q = q[1:]) is O(1). But the consumed prefix stays in the backing array until append reallocates, so a long-lived queue can hold memory. A ring buffer avoids that." },
        { q: "Why must BFS mark nodes visited when enqueuing rather than when dequeuing?", a: "Otherwise a node can be enqueued many times by different neighbours before it is processed, which blows up time and memory. Marking on enqueue guarantees each node enters the queue once." },
      ],
    },
    {
      id: "linked-lists",
      title: "Linked lists",
      summary: "Node structs, pointer rewiring, the dummy-head trick and fast/slow pointers for cycles and middles.",
      minutes: 50,
      theory: [
        { type: "p", text: "A singly linked list is a chain of nodes, each holding a value and a pointer to the next node; the last points to `nil`. Inserting or removing after a known node is O(1), but reaching the k-th node is O(k). In Go a list is just `*ListNode`, and an empty list is `nil`." },
        { type: "code", label: "Node and helpers", code: `type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}` },
        { type: "h", text: "Recognise the techniques" },
        { type: "list", items: [
          "**Dummy head**: whenever the head itself might change (insert at front, delete the head, merge), start from `dummy := &ListNode{Next: head}` and return `dummy.Next`. It removes every head special case.",
          "**Three-pointer reversal**: `prev`, `cur`, `next`; reverse one arrow per step.",
          "**Fast/slow pointers** (Floyd): `fast` moves two steps, `slow` one. They meet iff there is a cycle, and when `fast` reaches the end `slow` is at the middle.",
          "**Gap pointers**: move one pointer `n` steps ahead, then move both; when the leader hits the end, the follower is `n` from the end.",
        ] },
        { type: "code", label: "Reverse in place", code: `var prev *ListNode
for cur := head; cur != nil; {
	next := cur.Next // save before overwriting
	cur.Next = prev
	prev, cur = cur, next
}
return prev` },
        { type: "warn", text: "Dereferencing `nil` panics. Before reading `n.Next.Next`, check `n != nil && n.Next != nil`. Fast/slow loops should test `fast != nil && fast.Next != nil`." },
        { type: "tip", text: "Draw it. Three boxes and arrows on paper (or in comments) catch most pointer bugs. In an interview, narrate which arrow you change at each line." },
        { type: "p", text: "Most list algorithms are O(n) time and O(1) extra space; that O(1) space (no copying into a slice) is usually what the interviewer wants to see." },
      ],
      example: {
        title: "Build, print and find the middle with fast/slow pointers",
        code: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

// middleNode returns the middle node (the second middle for even lengths).
func middleNode(head *ListNode) *ListNode {
	slow, fast := head, head
	for fast != nil && fast.Next != nil {
		slow = slow.Next
		fast = fast.Next.Next
	}
	return slow
}

func main() {
	for _, vals := range [][]int{{1, 2, 3, 4, 5}, {1, 2, 3, 4, 5, 6}, {1}, {}} {
		head := fromSlice(vals)
		fmt.Println(toSlice(head), "-> middle onwards:", toSlice(middleNode(head)))
	}
}`,
        output: `[1 2 3 4 5] -> middle onwards: [3 4 5]
[1 2 3 4 5 6] -> middle onwards: [4 5 6]
[1] -> middle onwards: [1]
[] -> middle onwards: []`,
        notes: [
          "`fromSlice` already uses the dummy-head trick: no special case for the first node.",
          "When `fast` has moved 2k steps, `slow` has moved k, so it sits halfway. One pass, O(1) space.",
        ],
      },
      challenges: [
        {
          id: "reverse-list",
          title: "Reverse a linked list",
          task: "Reverse the list in place and return the new head.",
          starter: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func reverseList(head *ListNode) *ListNode {
	// TODO
	return nil
}

func main() {
	for _, vals := range [][]int{{1, 2, 3, 4, 5}, {1, 2}, {7}, {}} {
		fmt.Println(toSlice(reverseList(fromSlice(vals))))
	}
}`,
          expected: `[5 4 3 2 1]
[2 1]
[7]
[]`,
          hints: [
            "Walk the list once, flipping each `Next` pointer to point backwards.",
            "You need `prev` (starts `nil`), `cur` and a saved `next` so you do not lose the rest of the list.",
            "When `cur` becomes `nil`, `prev` is the new head.",
          ],
          solution: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func reverseList(head *ListNode) *ListNode {
	var prev *ListNode
	cur := head
	for cur != nil {
		next := cur.Next
		cur.Next = prev
		prev, cur = cur, next
	}
	return prev
}

func main() {
	for _, vals := range [][]int{{1, 2, 3, 4, 5}, {1, 2}, {7}, {}} {
		fmt.Println(toSlice(reverseList(fromSlice(vals))))
	}
}`,
          explain: "O(n) time, O(1) space. Be ready for the follow-up \"do it recursively\": `newHead := reverseList(head.Next); head.Next.Next = head; head.Next = nil`, which is O(n) stack space. Reversal is a building block for palindrome lists and reverse-in-k-groups.",
          leetcode: "reverse-linked-list",
        },
        {
          id: "list-cycle",
          title: "Detect a cycle (Floyd)",
          task: "Return true if the list contains a cycle. The helper `withCycle(vals, pos)` links the tail back to node `pos` (-1 means no cycle). Use O(1) extra space, not a visited set.",
          starter: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

// withCycle builds a list and links the tail to the node at index pos (-1: no cycle).
func withCycle(vals []int, pos int) *ListNode {
	var head, tail, target *ListNode
	for i, v := range vals {
		n := &ListNode{Val: v}
		if head == nil {
			head = n
		} else {
			tail.Next = n
		}
		tail = n
		if i == pos {
			target = n
		}
	}
	if tail != nil {
		tail.Next = target
	}
	return head
}

func hasCycle(head *ListNode) bool {
	// TODO
	return false
}

func main() {
	fmt.Println(hasCycle(withCycle([]int{3, 2, 0, -4}, 1)))
	fmt.Println(hasCycle(withCycle([]int{1, 2}, 0)))
	fmt.Println(hasCycle(withCycle([]int{1}, 0)))
	fmt.Println(hasCycle(withCycle([]int{1, 2, 3}, -1)))
	fmt.Println(hasCycle(withCycle([]int{1}, -1)))
	fmt.Println(hasCycle(withCycle([]int{}, -1)))
}`,
          expected: `true
true
true
false
false
false`,
          hints: [
            "Two runners on a circular track: the faster one eventually laps the slower one.",
            "`slow` moves one step, `fast` two. If `fast` reaches `nil`, there is no cycle.",
            "Loop while `fast != nil && fast.Next != nil`; return true when `slow == fast` (compare pointers, not values).",
          ],
          solution: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

// withCycle builds a list and links the tail to the node at index pos (-1: no cycle).
func withCycle(vals []int, pos int) *ListNode {
	var head, tail, target *ListNode
	for i, v := range vals {
		n := &ListNode{Val: v}
		if head == nil {
			head = n
		} else {
			tail.Next = n
		}
		tail = n
		if i == pos {
			target = n
		}
	}
	if tail != nil {
		tail.Next = target
	}
	return head
}

func hasCycle(head *ListNode) bool {
	slow, fast := head, head
	for fast != nil && fast.Next != nil {
		slow = slow.Next
		fast = fast.Next.Next
		if slow == fast {
			return true
		}
	}
	return false
}

func main() {
	fmt.Println(hasCycle(withCycle([]int{3, 2, 0, -4}, 1)))
	fmt.Println(hasCycle(withCycle([]int{1, 2}, 0)))
	fmt.Println(hasCycle(withCycle([]int{1}, 0)))
	fmt.Println(hasCycle(withCycle([]int{1, 2, 3}, -1)))
	fmt.Println(hasCycle(withCycle([]int{1}, -1)))
	fmt.Println(hasCycle(withCycle([]int{}, -1)))
}`,
          explain: "O(n) time, O(1) space. Inside the cycle the gap between the runners shrinks by one every step, so they must meet. Comparing values instead of pointers would give false positives with duplicate values. Follow-up: to find where the cycle starts, reset one pointer to `head` after they meet and move both one step at a time.",
          leetcode: "linked-list-cycle",
        },
        {
          id: "merge-sorted-lists",
          title: "Merge two sorted lists",
          task: "Merge two sorted lists into one sorted list by splicing the existing nodes together, and return its head.",
          starter: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func mergeTwoLists(a, b *ListNode) *ListNode {
	// TODO
	return nil
}

func main() {
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{1, 2, 4}), fromSlice([]int{1, 3, 4}))))
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{5}), fromSlice([]int{1, 2, 3}))))
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{}), fromSlice([]int{0}))))
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{}), fromSlice([]int{}))))
}`,
          expected: `[1 1 2 3 4 4]
[1 2 3 5]
[0]
[]`,
          hints: [
            "Use a dummy head and a `tail` pointer so you never special-case the first node.",
            "While both lists are non-empty, attach the smaller head to `tail.Next` and advance that list.",
            "When one list runs out, attach the rest of the other in one step: `tail.Next = a` (or `b`).",
          ],
          solution: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func mergeTwoLists(a, b *ListNode) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for a != nil && b != nil {
		if a.Val <= b.Val {
			tail.Next, a = a, a.Next
		} else {
			tail.Next, b = b, b.Next
		}
		tail = tail.Next
	}
	if a != nil {
		tail.Next = a
	} else {
		tail.Next = b
	}
	return dummy.Next
}

func main() {
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{1, 2, 4}), fromSlice([]int{1, 3, 4}))))
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{5}), fromSlice([]int{1, 2, 3}))))
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{}), fromSlice([]int{0}))))
	fmt.Println(toSlice(mergeTwoLists(fromSlice([]int{}), fromSlice([]int{}))))
}`,
          explain: "O(n + m) time, O(1) extra space: nodes are re-linked, not copied. The dummy head is what keeps this short; without it you need an extra branch to choose the real head. This merge step is the heart of merge sort on lists and of \"merge k sorted lists\".",
          leetcode: "merge-two-sorted-lists",
        },
        {
          id: "remove-nth-from-end",
          title: "Remove Nth node from end",
          task: "Remove the `n`-th node from the end (1-based, `1 ≤ n ≤ length`) in one pass and return the head.",
          starter: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func removeNthFromEnd(head *ListNode, n int) *ListNode {
	// TODO
	return nil
}

func main() {
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2, 3, 4, 5}), 2)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2, 3, 4, 5}), 5)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2}), 1)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2}), 2)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1}), 1)))
}`,
          expected: `[1 2 3 5]
[2 3 4 5]
[1]
[2]
[]`,
          hints: [
            "Removing the head is possible (`n == length`), so start from a dummy node pointing at `head`.",
            "Move a `lead` pointer `n` steps ahead of a `trail` pointer, both starting at the dummy.",
            "Advance both until `lead.Next == nil`; now `trail.Next` is the node to remove: `trail.Next = trail.Next.Next`.",
          ],
          solution: `package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func fromSlice(vals []int) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for _, v := range vals {
		tail.Next = &ListNode{Val: v}
		tail = tail.Next
	}
	return dummy.Next
}

func toSlice(head *ListNode) []int {
	out := []int{}
	for n := head; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func removeNthFromEnd(head *ListNode, n int) *ListNode {
	dummy := &ListNode{Next: head}
	lead, trail := dummy, dummy
	for range n {
		lead = lead.Next
	}
	for lead.Next != nil {
		lead = lead.Next
		trail = trail.Next
	}
	trail.Next = trail.Next.Next
	return dummy.Next
}

func main() {
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2, 3, 4, 5}), 2)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2, 3, 4, 5}), 5)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2}), 1)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1, 2}), 2)))
	fmt.Println(toSlice(removeNthFromEnd(fromSlice([]int{1}), 1)))
}`,
          explain: "O(L) time in a single pass, O(1) space. The fixed gap of `n` nodes means that when `lead` is on the last node, `trail` sits just *before* the target, which is where you must be to unlink it. The dummy is what makes removing the head (`n == 5` above) work with no special case.",
          leetcode: "remove-nth-node-from-end-of-list",
        },
      ],
      interview: [
        { q: "When would you use a dummy head node?", a: "Whenever the head of the result may differ from the input head: deleting the head, inserting before it, merging or partitioning. It gives every real node a predecessor, so insertion and deletion need no special case." },
        { q: "How does Floyd's algorithm find where a cycle starts?", a: "After slow and fast meet, move one pointer back to head and advance both one step at a time. The distance from head to the cycle start equals the distance from the meeting point to the start (modulo the cycle length), so they meet exactly at the start." },
        { q: "Linked list vs slice: when is a list actually better?", a: "When you need O(1) insertion/removal at a known position, e.g. an LRU cache (map + doubly linked list). For most other work slices win thanks to cache locality and O(1) indexing." },
      ],
    },
    {
      id: "recursion",
      title: "Recursion",
      summary: "Base case and recursive case, the call stack, memoisation and the include/exclude pattern for subsets and permutations.",
      minutes: 50,
      theory: [
        { type: "p", text: "A recursive function solves a problem by calling itself on a smaller version of it. Every recursive function needs a **base case** that answers directly, and a **recursive case** that makes progress toward it. Trust the recursive call to solve the smaller problem; your job is only to combine its answer." },
        { type: "code", label: "Shape of a recursive function", code: `func sum(nums []int) int {
	if len(nums) == 0 { // base case
		return 0
	}
	return nums[0] + sum(nums[1:]) // smaller problem + combine
}` },
        { type: "h", text: "The call stack" },
        { type: "p", text: "Each call gets its own stack frame with its own locals. `sum([1 2 3])` waits for `sum([2 3])`, which waits for `sum([3])`, which waits for `sum([])`. The answers unwind in reverse. Recursion depth `d` costs O(d) stack space. Go grows goroutine stacks dynamically, so depth in the tens of thousands is fine, but infinite recursion still crashes." },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "The input is itself recursive: trees, nested lists, linked lists, directories.",
          "\"Generate all\" subsets, permutations or combinations (backtracking).",
          "The answer for `n` is defined in terms of answers for smaller `n` (Fibonacci, climbing stairs): recursion first, then memoise.",
        ] },
        { type: "h", text: "Memoisation preview" },
        { type: "p", text: "Naive recursive Fibonacci recomputes the same subproblems exponentially many times: O(2^n). Caching each result in a map (or slice) the first time it is computed makes it O(n). That cache-the-recursion idea is top-down dynamic programming, covered properly in a later level." },
        { type: "h", text: "Include / exclude and choose / unchoose" },
        { type: "code", label: "Backtracking template", code: `var path []int
var dfs func(i int)
dfs = func(i int) {
	if i == len(nums) {
		out = append(out, slices.Clone(path)) // copy! path keeps changing
		return
	}
	path = append(path, nums[i]) // choose
	dfs(i + 1)
	path = path[:len(path)-1]    // unchoose
	dfs(i + 1)                   // skip
}` },
        { type: "warn", text: "Appending `path` itself to the results stores a slice that shares its backing array with every later change. Always store a copy (`slices.Clone(path)`). This is the single most common Go backtracking bug." },
        { type: "tip", text: "Recursion vs iteration: anything recursive can be rewritten with an explicit stack. Prefer recursion when it mirrors the problem's structure (trees, backtracking); prefer a loop when the recursion is a simple chain (sum of a list) to avoid O(n) stack." },
      ],
      example: {
        title: "Fibonacci: naive vs memoised, counting calls",
        code: `package main

import "fmt"

type counter struct{ calls int }

func (c *counter) fibNaive(n int) int {
	c.calls++
	if n < 2 {
		return n
	}
	return c.fibNaive(n-1) + c.fibNaive(n-2)
}

func (c *counter) fibMemo(n int, memo map[int]int) int {
	c.calls++
	if n < 2 {
		return n
	}
	if v, ok := memo[n]; ok {
		return v
	}
	v := c.fibMemo(n-1, memo) + c.fibMemo(n-2, memo)
	memo[n] = v
	return v
}

func main() {
	naive := &counter{}
	fmt.Println("naive fib(20) =", naive.fibNaive(20), "calls:", naive.calls)

	memo := &counter{}
	fmt.Println("memo  fib(20) =", memo.fibMemo(20, map[int]int{}), "calls:", memo.calls)

	big := &counter{}
	fmt.Println("memo  fib(50) =", big.fibMemo(50, map[int]int{}), "calls:", big.calls)
}`,
        output: `naive fib(20) = 6765 calls: 21891
memo  fib(20) = 6765 calls: 39
memo  fib(50) = 12586269025 calls: 99`,
        notes: [
          "21,891 calls vs 39 for the same answer. Naive fib(50) would need about 40 billion calls; memoised it needs 99.",
          "The memoised version still recurses `n` levels deep, so it uses O(n) stack plus O(n) for the map.",
        ],
      },
      challenges: [
        {
          id: "reverse-recursive",
          title: "Reverse a string recursively",
          task: "Write `reverse(s)` recursively, with no loops. Input is ASCII.",
          starter: `package main

import "fmt"

func reverse(s string) string {
	// TODO
	return ""
}

func main() {
	for _, s := range []string{"hello", "ab", "a", "", "racecar"} {
		fmt.Printf("%q\\n", reverse(s))
	}
}`,
          expected: `"olleh"
"ba"
"a"
""
"racecar"`,
          hints: [
            "Base case: a string of length 0 or 1 is its own reverse.",
            "Recursive case: the reverse of `s` is the reverse of `s[1:]` followed by `s[0]`.",
            "`return reverse(s[1:]) + s[:1]`.",
          ],
          solution: `package main

import "fmt"

func reverse(s string) string {
	if len(s) <= 1 {
		return s
	}
	return reverse(s[1:]) + s[:1]
}

func main() {
	for _, s := range []string{"hello", "ab", "a", "", "racecar"} {
		fmt.Printf("%q\\n", reverse(s))
	}
}`,
          explain: "Correct but O(n²) time (each concatenation copies) and O(n) stack. That is the point of the warm-up: recursion is elegant for expressing an idea, and you should be able to say why the iterative two-pointer version is better here.",
        },
        {
          id: "climbing-stairs",
          title: "Climbing stairs (memoised)",
          task: "You climb 1 or 2 steps at a time. Return the number of distinct ways to reach step `n` (n ≥ 1). `n = 45` must finish instantly, so memoise.",
          starter: `package main

import "fmt"

func climbStairs(n int) int {
	// TODO
	return 0
}

func main() {
	for _, n := range []int{1, 2, 3, 5, 10, 45} {
		fmt.Println(n, climbStairs(n))
	}
}`,
          expected: `1 1
2 2
3 3
5 8
10 89
45 1836311903`,
          hints: [
            "The last move onto step `n` was either a 1-step from `n-1` or a 2-step from `n-2`: `ways(n) = ways(n-1) + ways(n-2)`.",
            "Base cases: `ways(1) = 1`, `ways(2) = 2`.",
            "Plain recursion is O(2^n) and too slow for 45. Cache results in a `map[int]int` (or slice) passed to a helper.",
          ],
          solution: `package main

import "fmt"

func climbStairs(n int) int {
	memo := make(map[int]int)
	var ways func(k int) int
	ways = func(k int) int {
		if k <= 2 {
			return k
		}
		if v, ok := memo[k]; ok {
			return v
		}
		v := ways(k-1) + ways(k-2)
		memo[k] = v
		return v
	}
	return ways(n)
}

func main() {
	for _, n := range []int{1, 2, 3, 5, 10, 45} {
		fmt.Println(n, climbStairs(n))
	}
}`,
          explain: "O(n) time, O(n) space for the memo and stack. It is Fibonacci in disguise. A recursive closure needs `var ways func(int) int` declared first so it can refer to itself. Next step (dynamic programming level): replace the recursion with two variables for O(1) space.",
          leetcode: "climbing-stairs",
        },
        {
          id: "subsets",
          title: "Subsets (power set)",
          task: "Return every subset of `nums` (distinct values), including the empty set. `main` sorts the result for stable output.",
          starter: `package main

import (
	"fmt"
	"slices"
)

func subsets(nums []int) [][]int {
	// TODO
	return nil
}

func canonical(sets [][]int) [][]int {
	slices.SortFunc(sets, slices.Compare[[]int])
	return sets
}

func main() {
	fmt.Println(canonical(subsets([]int{1, 2, 3})))
	fmt.Println(canonical(subsets([]int{0})))
	fmt.Println(canonical(subsets([]int{})))
}`,
          expected: `[[] [1] [1 2] [1 2 3] [1 3] [2] [2 3] [3]]
[[] [0]]
[[]]`,
          hints: [
            "Each element is either in the subset or not: two recursive branches per index, 2^n leaves.",
            "Recurse with index `i` and a shared `path`. At `i == len(nums)` record the path.",
            "Choose (append, recurse, truncate) then skip (recurse). Record `slices.Clone(path)`, never `path` itself.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func subsets(nums []int) [][]int {
	var out [][]int
	var path []int
	var dfs func(i int)
	dfs = func(i int) {
		if i == len(nums) {
			out = append(out, slices.Clone(path))
			return
		}
		path = append(path, nums[i])
		dfs(i + 1)
		path = path[:len(path)-1]
		dfs(i + 1)
	}
	dfs(0)
	return out
}

func canonical(sets [][]int) [][]int {
	slices.SortFunc(sets, slices.Compare[[]int])
	return sets
}

func main() {
	fmt.Println(canonical(subsets([]int{1, 2, 3})))
	fmt.Println(canonical(subsets([]int{0})))
	fmt.Println(canonical(subsets([]int{})))
}`,
          explain: "O(n · 2^n) time and output space; O(n) recursion depth. Note `slices.Clone` of an empty path returns a nil slice, which prints as `[]`. Try removing the clone to see the aliasing bug: several subsets end up with the same contents.",
          leetcode: "subsets",
        },
        {
          id: "permutations",
          title: "Permutations",
          task: "Return every ordering of `nums` (distinct values). `main` sorts the result for stable output.",
          starter: `package main

import (
	"fmt"
	"slices"
)

func permute(nums []int) [][]int {
	// TODO
	return nil
}

func canonical(perms [][]int) [][]int {
	slices.SortFunc(perms, slices.Compare[[]int])
	return perms
}

func main() {
	fmt.Println(canonical(permute([]int{1, 2, 3})))
	fmt.Println(canonical(permute([]int{0, 1})))
	fmt.Println(canonical(permute([]int{7})))
	fmt.Println(len(permute([]int{1, 2, 3, 4, 5})))
}`,
          expected: `[[1 2 3] [1 3 2] [2 1 3] [2 3 1] [3 1 2] [3 2 1]]
[[0 1] [1 0]]
[[7]]
120`,
          hints: [
            "Build the permutation one position at a time; at each level, try every element not used yet.",
            "Track usage with `used := make([]bool, len(nums))`.",
            "When `len(path) == len(nums)` record a clone. Otherwise for each unused `i`: mark, append, recurse, then truncate and unmark.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func permute(nums []int) [][]int {
	var out [][]int
	path := make([]int, 0, len(nums))
	used := make([]bool, len(nums))
	var dfs func()
	dfs = func() {
		if len(path) == len(nums) {
			out = append(out, slices.Clone(path))
			return
		}
		for i, x := range nums {
			if used[i] {
				continue
			}
			used[i] = true
			path = append(path, x)
			dfs()
			path = path[:len(path)-1]
			used[i] = false
		}
	}
	dfs()
	return out
}

func canonical(perms [][]int) [][]int {
	slices.SortFunc(perms, slices.Compare[[]int])
	return perms
}

func main() {
	fmt.Println(canonical(permute([]int{1, 2, 3})))
	fmt.Println(canonical(permute([]int{0, 1})))
	fmt.Println(canonical(permute([]int{7})))
	fmt.Println(len(permute([]int{1, 2, 3, 4, 5})))
}`,
          explain: "O(n · n!) time and output space, O(n) depth. Choose → recurse → unchoose is the backtracking skeleton you will reuse for combinations, N-Queens and word search. Restoring state (`used[i] = false`, truncating `path`) after the call is what lets sibling branches start clean.",
          leetcode: "permutations",
        },
      ],
      interview: [
        { q: "What happens if a recursive function has no reachable base case?", a: "It recurses until the stack is exhausted. In Go the runtime grows goroutine stacks up to a limit (1 GB on 64-bit by default) and then aborts with \"goroutine stack exceeds limit\", a fatal error you cannot recover from." },
        { q: "When does memoisation help, and when does it not?", a: "It helps when the recursion has overlapping subproblems (the same arguments recur, as in Fibonacci). It does not help pure divide-and-conquer like merge sort, where every subproblem is distinct." },
        { q: "Why do you need to copy the path when collecting results in Go backtracking?", a: "The path slice is reused and mutated as recursion continues. Appending it directly stores a header pointing at the same backing array, so later changes overwrite earlier results. slices.Clone makes an independent copy." },
      ],
    },
  ],
};

export default level;
