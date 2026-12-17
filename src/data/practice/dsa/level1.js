// DSA · Level 1 — Foundations. Schema: see src/data/practice/index.js.
const level = {
  id: "foundations",
  title: "Foundations",
  summary: "Complexity, arrays, hash maps and strings: the toolkit every later pattern is built from.",
  lessons: [
    {
      id: "big-o",
      title: "Big-O: time & space complexity",
      summary: "Count what grows with the input, name the class, and state it confidently in an interview.",
      minutes: 30,
      theory: [
        { type: "p", text: "Big-O describes how the work (time) or memory (space) of an algorithm grows as the input size `n` grows. You drop constants and lower-order terms: `3n + 5` is `O(n)`, `n²/2 + n` is `O(n²)`. It answers \"what happens when the input is 100x bigger?\", not \"how many milliseconds does it take?\"." },
        { type: "h", text: "Counting operations" },
        { type: "p", text: "Look at the loops. A single loop over the input is `O(n)`. A loop nested inside another loop over the same input is `O(n²)`. A loop that halves the remaining range each step (binary search) is `O(log n)`. Calls to library functions count too: `sort.Ints` is `O(n log n)`, a map lookup is `O(1)` on average, `strings.Contains` is `O(n·m)` in the worst case." },
        { type: "list", items: [
          "`O(1)` constant: index a slice, map lookup, push onto a stack.",
          "`O(log n)` logarithmic: binary search, a balanced-tree operation, a heap push/pop.",
          "`O(n)` linear: one pass over the input.",
          "`O(n log n)`: sorting, or `n` heap operations.",
          "`O(n²)` quadratic: all pairs. Fine for `n ≈ 10³`, too slow for `n ≈ 10⁵`.",
          "`O(2^n)` / `O(n!)`: all subsets / all orderings. Only for `n` up to ~20 / ~10.",
        ] },
        { type: "code", label: "Reading complexity off the code", code: `for i := 0; i < n; i++ {        // n iterations
	for j := i + 1; j < n; j++ { // n-1, n-2, ... 1 → n(n-1)/2 in total
		_ = nums[i] + nums[j]    // O(1) work
	}
}
// total: O(n²) time, O(1) extra space

seen := make(map[int]bool) // grows up to n entries → O(n) space
for _, x := range nums {   // n iterations of O(1) average work → O(n) time
	seen[x] = true
}` },
        { type: "h", text: "Amortised append" },
        { type: "p", text: "`append` is `O(1)` amortised. When a slice runs out of capacity Go allocates a bigger backing array (roughly doubling for small slices) and copies, which costs `O(n)` that one time. Because the doublings are rare, `n` appends cost `O(n)` in total, so each one is `O(1)` on average. If you know the final size, `make([]int, 0, n)` skips the copies entirely." },
        { type: "tip", text: "Use the constraints to guess the target. `n ≤ 10⁵` almost always means `O(n)` or `O(n log n)` is expected; `n ≤ 20` hints at exponential backtracking; `n ≤ 10⁹` means you cannot even loop over it, so think `O(log n)` or a formula." },
        { type: "h", text: "Stating complexity in an interview" },
        { type: "p", text: "Say both time and space, name what `n` (and `m`, `k`) stands for, and mention the trade-off. For example: \"This is O(n) time and O(n) extra space for the map, where n is the length of nums. The brute force was O(n²) time and O(1) space; I'm trading memory for speed.\"" },
        { type: "warn", text: "Space complexity usually means *extra* space, beyond the input. Recursion counts: a recursion that goes `n` levels deep uses `O(n)` stack space even if it allocates nothing." },
      ],
      example: {
        title: "Counting the work: O(n²) vs O(n) duplicate check",
        code: `package main

import "fmt"

// hasDupQuadratic compares every pair: n(n-1)/2 comparisons in the worst case.
func hasDupQuadratic(nums []int) (bool, int) {
	ops := 0
	for i := 0; i < len(nums); i++ {
		for j := i + 1; j < len(nums); j++ {
			ops++
			if nums[i] == nums[j] {
				return true, ops
			}
		}
	}
	return false, ops
}

// hasDupLinear remembers what it has seen: one map lookup per element.
func hasDupLinear(nums []int) (bool, int) {
	ops := 0
	seen := make(map[int]bool, len(nums))
	for _, n := range nums {
		ops++
		if seen[n] {
			return true, ops
		}
		seen[n] = true
	}
	return false, ops
}

func main() {
	for _, n := range []int{10, 100, 1000} {
		nums := make([]int, n)
		for i := range nums {
			nums[i] = i // all distinct: the worst case for both
		}
		_, quadratic := hasDupQuadratic(nums)
		_, linear := hasDupLinear(nums)
		fmt.Println("n =", n, "quadratic ops =", quadratic, "linear ops =", linear)
	}
}`,
        output: `n = 10 quadratic ops = 45 linear ops = 10
n = 100 quadratic ops = 4950 linear ops = 100
n = 1000 quadratic ops = 499500 linear ops = 1000`,
        notes: [
          "Multiplying `n` by 10 multiplies the quadratic work by ~100 but the linear work by only 10. That is what the O-class predicts.",
          "The linear version pays for its speed with `O(n)` memory for the map.",
        ],
      },
      challenges: [
        {
          id: "sum-formula",
          title: "From O(n) to O(1)",
          task: "`slowSumTo` adds `1 + 2 + … + n` with a loop, which is `O(n)`. Implement `sumTo(n)` in `O(1)` using a formula. Each line prints `n`, your result, and whether it matches the slow version.",
          starter: `package main

import "fmt"

func slowSumTo(n int) int {
	total := 0
	for i := 1; i <= n; i++ {
		total += i
	}
	return total
}

// sumTo returns 1 + 2 + ... + n in O(1) time.
func sumTo(n int) int {
	// TODO
	return 0
}

func main() {
	for _, n := range []int{0, 1, 10, 100000} {
		fmt.Println(n, sumTo(n), sumTo(n) == slowSumTo(n))
	}
}`,
          expected: `0 0 true
1 1 true
10 55 true
100000 5000050000 true`,
          hints: [
            "Pair the first and last terms: `1 + n`, `2 + (n-1)`, … every pair sums to `n + 1`.",
            "There are `n / 2` such pairs, so the sum is `n * (n + 1) / 2`.",
            "Multiply before dividing so odd `n` is exact: `n * (n + 1)` is always even.",
          ],
          solution: `package main

import "fmt"

func slowSumTo(n int) int {
	total := 0
	for i := 1; i <= n; i++ {
		total += i
	}
	return total
}

// sumTo returns 1 + 2 + ... + n in O(1) time.
func sumTo(n int) int {
	return n * (n + 1) / 2
}

func main() {
	for _, n := range []int{0, 1, 10, 100000} {
		fmt.Println(n, sumTo(n), sumTo(n) == slowSumTo(n))
	}
}`,
          explain: "O(1) time and O(1) space: the work no longer depends on `n` at all. Spotting a closed-form formula is the biggest possible win, and the next challenge uses this exact trick.",
        },
        {
          id: "missing-number",
          title: "Missing number",
          task: "`nums` holds `n` distinct numbers taken from `0..n`, so exactly one is missing. Return it in `O(n)` time and `O(1)` extra space (no map, no sorting).",
          starter: `package main

import "fmt"

func missingNumber(nums []int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(missingNumber([]int{3, 0, 1}))
	fmt.Println(missingNumber([]int{0, 1}))
	fmt.Println(missingNumber([]int{9, 6, 4, 2, 3, 5, 7, 0, 1}))
	fmt.Println(missingNumber([]int{0}))
	fmt.Println(missingNumber([]int{}))
}`,
          expected: `2
2
8
1
0`,
          hints: [
            "Brute force checks each of `0..n` against the slice: O(n²). A set makes it O(n) but uses O(n) space. Can you do better on space?",
            "You know what the numbers *should* add up to: `0 + 1 + … + n`.",
            "Answer = `n*(n+1)/2 - sum(nums)`, where `n = len(nums)`.",
          ],
          solution: `package main

import "fmt"

func missingNumber(nums []int) int {
	n := len(nums)
	expected := n * (n + 1) / 2
	for _, x := range nums {
		expected -= x
	}
	return expected
}

func main() {
	fmt.Println(missingNumber([]int{3, 0, 1}))
	fmt.Println(missingNumber([]int{0, 1}))
	fmt.Println(missingNumber([]int{9, 6, 4, 2, 3, 5, 7, 0, 1}))
	fmt.Println(missingNumber([]int{0}))
	fmt.Println(missingNumber([]int{}))
}`,
          explain: "O(n) time, O(1) space. Walk the interviewer through the progression: O(n²) brute force → O(n log n) sort-and-scan → O(n) with a set → O(n)/O(1) with the formula. An XOR of all indices and values works too and cannot overflow.",
          leetcode: "missing-number",
        },
        {
          id: "best-time-stock",
          title: "Best time to buy and sell stock",
          task: "`prices[i]` is the price on day `i`. Buy on one day and sell on a later day; return the maximum profit, or 0 if no profit is possible. The obvious solution tries every pair (O(n²)); write an O(n) one.",
          starter: `package main

import "fmt"

func maxProfit(prices []int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(maxProfit([]int{7, 1, 5, 3, 6, 4}))
	fmt.Println(maxProfit([]int{7, 6, 4, 3, 1}))
	fmt.Println(maxProfit([]int{2, 4, 1, 7}))
	fmt.Println(maxProfit([]int{5}))
	fmt.Println(maxProfit([]int{}))
}`,
          expected: `5
0
6
0
0`,
          hints: [
            "For each sell day, the best buy day is the cheapest day *before* it.",
            "Keep a running minimum price as you scan left to right.",
            "At each day: `best = max(best, price - minSoFar)`, then `minSoFar = min(minSoFar, price)`.",
          ],
          solution: `package main

import "fmt"

func maxProfit(prices []int) int {
	if len(prices) == 0 {
		return 0
	}
	minSoFar, best := prices[0], 0
	for _, p := range prices[1:] {
		best = max(best, p-minSoFar)
		minSoFar = min(minSoFar, p)
	}
	return best
}

func main() {
	fmt.Println(maxProfit([]int{7, 1, 5, 3, 6, 4}))
	fmt.Println(maxProfit([]int{7, 6, 4, 3, 1}))
	fmt.Println(maxProfit([]int{2, 4, 1, 7}))
	fmt.Println(maxProfit([]int{5}))
	fmt.Println(maxProfit([]int{}))
}`,
          explain: "O(n) time, O(1) space. The trick is to stop thinking in pairs and instead carry the one piece of history that matters (the minimum so far). \"What do I need to remember from the left?\" is a question you will ask in many problems.",
          leetcode: "best-time-to-buy-and-sell-stock",
        },
      ],
      interview: [
        { q: "Why is appending to a Go slice O(1) if it sometimes copies the whole array?", a: "It is O(1) amortised. Capacity grows geometrically, so a copy of size k only happens after roughly k cheap appends. Spread over all appends, the total copying is O(n), which is O(1) per append." },
        { q: "Is O(n log n) always slower than O(n)?", a: "Asymptotically yes, but for small n constants dominate: a tight sort over 50 items may beat a map-based O(n) solution. Big-O tells you how it scales, not which is faster on a given input." },
        { q: "What is the space complexity of a recursive DFS on a tree of height h?", a: "O(h) for the call stack: O(log n) for a balanced tree and O(n) for a degenerate (linked-list-shaped) one." },
      ],
    },
    {
      id: "arrays-in-place",
      title: "Arrays & in-place tricks",
      summary: "Slices as arrays, write pointers, reversal-based rotation and Kadane's maximum subarray.",
      minutes: 40,
      theory: [
        { type: "p", text: "In Go, interview \"arrays\" are slices: a pointer to a backing array plus a length and capacity. Indexing is `O(1)`, appending is amortised `O(1)`, but inserting or deleting in the middle is `O(n)` because elements must shift. Passing a slice to a function shares the backing array, so the function can modify elements in place." },
        { type: "h", text: "When to think \"in place\"" },
        { type: "list", items: [
          "The statement says \"modify the array in place\" or \"O(1) extra space\".",
          "It asks you to return a length `k` and says the first `k` elements must hold the answer.",
          "You are rotating, reversing, partitioning or compacting.",
        ] },
        { type: "h", text: "The read/write pointer template" },
        { type: "p", text: "To filter in place, walk a *read* index over every element and a *write* index that only advances when you keep something. Everything before `write` is the answer." },
        { type: "code", label: "Compact in place", code: `write := 0
for read := 0; read < len(nums); read++ {
	if keep(nums[read]) {
		nums[write] = nums[read]
		write++
	}
}
return write // nums[:write] is the result` },
        { type: "h", text: "Reversal and rotation" },
        { type: "p", text: "Reverse with two indices swapping toward the middle: `nums[i], nums[j] = nums[j], nums[i]`. Rotating right by `k` is three reversals: reverse everything, then reverse the first `k`, then the rest. Always reduce `k %= len(nums)` first, and guard the empty slice." },
        { type: "h", text: "Kadane's algorithm" },
        { type: "p", text: "For the maximum-sum contiguous subarray, keep the best sum of a subarray *ending here*. At each element you either extend the previous run or start fresh: `cur = max(x, cur + x)`. The answer is the max `cur` ever seen. One pass, O(1) space." },
        { type: "warn", text: "`for _, v := range nums { v = 0 }` does not modify the slice: `v` is a copy. Assign through the index: `nums[i] = 0`. Also remember that `append` on a slice you received may or may not write into the caller's array, depending on capacity." },
      ],
      example: {
        title: "Move zeroes with a write pointer",
        code: `package main

import "fmt"

// moveZeroes keeps the order of non-zero values and pushes zeros to the end, in place.
func moveZeroes(nums []int) {
	write := 0
	for read := 0; read < len(nums); read++ {
		if nums[read] != 0 {
			nums[write], nums[read] = nums[read], nums[write]
			write++
		}
	}
}

func main() {
	inputs := [][]int{
		{0, 1, 0, 3, 12},
		{0},
		{1, 2, 3},
		{0, 0, 1},
		{},
	}
	for _, nums := range inputs {
		moveZeroes(nums)
		fmt.Println(nums)
	}
}`,
        output: `[1 3 12 0 0]
[0]
[1 2 3]
[1 0 0]
[]`,
        notes: [
          "Swapping (rather than copying and zero-filling afterwards) does it in a single pass.",
          "`moveZeroes` returns nothing: the caller sees the change because both share the backing array.",
        ],
      },
      challenges: [
        {
          id: "reverse-in-place",
          title: "Reverse in place",
          task: "Reverse `nums` in place using two indices that move toward each other. Do not allocate a new slice.",
          starter: `package main

import "fmt"

func reverse(nums []int) {
	// TODO
}

func main() {
	for _, nums := range [][]int{{1, 2, 3, 4, 5}, {1, 2}, {7}, {}} {
		reverse(nums)
		fmt.Println(nums)
	}
}`,
          expected: `[5 4 3 2 1]
[2 1]
[7]
[]`,
          hints: [
            "Start with `i := 0` and `j := len(nums) - 1`.",
            "Loop while `i < j`, swapping and moving both inward.",
            "Go's parallel assignment swaps without a temp: `nums[i], nums[j] = nums[j], nums[i]`.",
          ],
          solution: `package main

import "fmt"

func reverse(nums []int) {
	for i, j := 0, len(nums)-1; i < j; i, j = i+1, j-1 {
		nums[i], nums[j] = nums[j], nums[i]
	}
}

func main() {
	for _, nums := range [][]int{{1, 2, 3, 4, 5}, {1, 2}, {7}, {}} {
		reverse(nums)
		fmt.Println(nums)
	}
}`,
          explain: "O(n) time, O(1) space. The empty slice works without a special case because `j` starts at -1 and the loop never runs. `slices.Reverse` does the same thing, but interviewers want to see you write it.",
        },
        {
          id: "remove-element",
          title: "Remove element",
          task: "Remove every occurrence of `val` from `nums` in place and return the count `k` of remaining elements. The first `k` elements must hold the kept values in their original order.",
          starter: `package main

import "fmt"

func removeElement(nums []int, val int) int {
	// TODO
	return 0
}

func main() {
	cases := []struct {
		nums []int
		val  int
	}{
		{[]int{3, 2, 2, 3}, 3},
		{[]int{0, 1, 2, 2, 3, 0, 4, 2}, 2},
		{[]int{1, 1, 1}, 1},
		{[]int{}, 5},
	}
	for _, c := range cases {
		k := removeElement(c.nums, c.val)
		fmt.Println(k, c.nums[:k])
	}
}`,
          expected: `2 [2 2]
5 [0 1 3 0 4]
0 []
0 []`,
          hints: [
            "This is the read/write pointer template from the theory.",
            "Keep an element when `nums[read] != val`.",
            "Copy it to `nums[write]`, bump `write`, and return `write` at the end.",
          ],
          solution: `package main

import "fmt"

func removeElement(nums []int, val int) int {
	write := 0
	for _, x := range nums {
		if x != val {
			nums[write] = x
			write++
		}
	}
	return write
}

func main() {
	cases := []struct {
		nums []int
		val  int
	}{
		{[]int{3, 2, 2, 3}, 3},
		{[]int{0, 1, 2, 2, 3, 0, 4, 2}, 2},
		{[]int{1, 1, 1}, 1},
		{[]int{}, 5},
	}
	for _, c := range cases {
		k := removeElement(c.nums, c.val)
		fmt.Println(k, c.nums[:k])
	}
}`,
          explain: "O(n) time, O(1) space. Ranging over `nums` while writing into it is safe here because `write` never overtakes the read position. Contrast with `append(nums[:i], nums[i+1:]...)` inside a loop, which is O(n²).",
          leetcode: "remove-element",
        },
        {
          id: "rotate-array",
          title: "Rotate array",
          task: "Rotate `nums` to the right by `k` steps, in place with O(1) extra space. `k` may be larger than the length.",
          starter: `package main

import "fmt"

func rotate(nums []int, k int) {
	// TODO
}

func main() {
	cases := []struct {
		nums []int
		k    int
	}{
		{[]int{1, 2, 3, 4, 5, 6, 7}, 3},
		{[]int{-1, -100, 3, 99}, 2},
		{[]int{1, 2}, 5},
		{[]int{4}, 0},
		{[]int{}, 3},
	}
	for _, c := range cases {
		rotate(c.nums, c.k)
		fmt.Println(c.nums)
	}
}`,
          expected: `[5 6 7 1 2 3 4]
[3 99 -1 -100]
[2 1]
[4]
[]`,
          hints: [
            "Rotating by `len(nums)` changes nothing, so reduce `k %= len(nums)` (after guarding the empty slice, or you divide by zero).",
            "Reverse the whole slice, then reverse `nums[:k]`, then reverse `nums[k:]`.",
            "Write a small `reverse(nums []int)` helper and call it on sub-slices; they share the backing array.",
          ],
          solution: `package main

import "fmt"

func reverse(nums []int) {
	for i, j := 0, len(nums)-1; i < j; i, j = i+1, j-1 {
		nums[i], nums[j] = nums[j], nums[i]
	}
}

func rotate(nums []int, k int) {
	if len(nums) == 0 {
		return
	}
	k %= len(nums)
	reverse(nums)
	reverse(nums[:k])
	reverse(nums[k:])
}

func main() {
	cases := []struct {
		nums []int
		k    int
	}{
		{[]int{1, 2, 3, 4, 5, 6, 7}, 3},
		{[]int{-1, -100, 3, 99}, 2},
		{[]int{1, 2}, 5},
		{[]int{4}, 0},
		{[]int{}, 3},
	}
	for _, c := range cases {
		rotate(c.nums, c.k)
		fmt.Println(c.nums)
	}
}`,
          explain: "O(n) time, O(1) space. After the full reversal the last `k` elements are at the front but backwards; the two partial reversals fix the order of each half. A copy into a new slice is simpler (O(n) space) and is a fine first answer to mention.",
          leetcode: "rotate-array",
        },
        {
          id: "max-subarray",
          title: "Maximum subarray (Kadane)",
          task: "Return the largest sum of any non-empty contiguous subarray. For an empty slice return 0. All-negative input must return the largest (least negative) element.",
          starter: `package main

import "fmt"

func maxSubArray(nums []int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(maxSubArray([]int{-2, 1, -3, 4, -1, 2, 1, -5, 4}))
	fmt.Println(maxSubArray([]int{1}))
	fmt.Println(maxSubArray([]int{5, 4, -1, 7, 8}))
	fmt.Println(maxSubArray([]int{-3, -1, -2}))
	fmt.Println(maxSubArray([]int{}))
}`,
          expected: `6
1
23
-1
0`,
          hints: [
            "Think about the best subarray that *ends* at index `i`.",
            "It is either `nums[i]` alone or `nums[i]` added to the best subarray ending at `i-1`.",
            "Initialise both `cur` and `best` to `nums[0]` (not 0), otherwise all-negative input returns 0.",
          ],
          solution: `package main

import "fmt"

func maxSubArray(nums []int) int {
	if len(nums) == 0 {
		return 0
	}
	cur, best := nums[0], nums[0]
	for _, x := range nums[1:] {
		cur = max(x, cur+x)
		best = max(best, cur)
	}
	return best
}

func main() {
	fmt.Println(maxSubArray([]int{-2, 1, -3, 4, -1, 2, 1, -5, 4}))
	fmt.Println(maxSubArray([]int{1}))
	fmt.Println(maxSubArray([]int{5, 4, -1, 7, 8}))
	fmt.Println(maxSubArray([]int{-3, -1, -2}))
	fmt.Println(maxSubArray([]int{}))
}`,
          explain: "O(n) time, O(1) space. Kadane's is really a tiny dynamic programme: `cur` is `dp[i]`, and you only keep the previous value. A negative running sum can never help a later subarray, which is why you restart.",
          leetcode: "maximum-subarray",
        },
      ],
      interview: [
        { q: "How do you delete index i from a Go slice, and what does it cost?", a: "`nums = append(nums[:i], nums[i+1:]...)` or `slices.Delete(nums, i, i+1)`. It shifts every later element left, so it is O(n). If order does not matter, swap with the last element and truncate for O(1)." },
        { q: "Why does Kadane's algorithm reset when the running sum goes negative?", a: "A subarray with a negative sum only lowers any sum it is prefixed to, so the best subarray ending at the next index is better off starting fresh. `cur = max(x, cur+x)` encodes exactly that choice." },
      ],
    },
    {
      id: "hashing",
      title: "Hash maps & sets",
      summary: "Trade O(n) memory for O(1) lookups: frequency counts, seen-sets, grouping and two-sum.",
      minutes: 40,
      theory: [
        { type: "p", text: "A hash map gives average `O(1)` insert and lookup. Whenever a brute force asks \"have I seen X before?\" or \"how many X are there?\" inside a loop, a map usually turns the inner loop into a single lookup and an `O(n²)` solution into `O(n)`." },
        { type: "h", text: "Signals in the problem statement" },
        { type: "list", items: [
          "\"Find a pair / complement that sums to …\" → store what you have seen, look up `target - x`.",
          "\"Count\", \"frequency\", \"most common\", \"first unique\" → `map[T]int` counter.",
          "\"Duplicate\", \"distinct\", \"already visited\" → set (`map[T]struct{}` or `map[T]bool`).",
          "\"Group things that are equivalent\" → map from a canonical key to a list.",
        ] },
        { type: "h", text: "Go templates" },
        { type: "code", label: "Counter, set, grouping", code: `counts := make(map[string]int)
for _, w := range words {
	counts[w]++ // missing keys read as 0, so no init needed
}

seen := make(map[int]struct{})
if _, ok := seen[x]; ok { /* duplicate */ }
seen[x] = struct{}{}

groups := make(map[string][]string)
groups[key] = append(groups[key], word) // nil slice appends fine` },
        { type: "p", text: "Map keys must be comparable. Strings, ints, structs and **arrays** work; slices do not. That makes `[26]int` (letter counts) a perfect key for grouping anagrams, with no sorting needed." },
        { type: "warn", text: "Go map iteration order is randomised on purpose. Never print a map by ranging over it if the output must be stable: collect the keys, sort them with `slices.Sort`, then print. (`fmt.Println(m)` itself sorts keys, but your own loops do not.)" },
        { type: "tip", text: "Two-sum style: check for the complement *before* inserting the current element. That way an element is never paired with itself, and duplicates like `[3, 3]` still work." },
        { type: "p", text: "Complexity: O(n) time on average, O(n) extra space. Mention that the worst case for a hash map is O(n) per operation under heavy collisions, and that sorting (O(n log n), O(1) extra space) is the alternative when memory is tight." },
      ],
      example: {
        title: "Word frequency, printed deterministically",
        code: `package main

import (
	"cmp"
	"fmt"
	"slices"
	"strings"
)

type wordCount struct {
	word  string
	count int
}

func topWords(text string) []wordCount {
	counts := make(map[string]int)
	for _, w := range strings.Fields(text) {
		counts[strings.ToLower(w)]++
	}
	out := make([]wordCount, 0, len(counts))
	for w, c := range counts {
		out = append(out, wordCount{w, c})
	}
	// Highest count first; ties broken alphabetically so the output is stable.
	slices.SortFunc(out, func(a, b wordCount) int {
		if a.count != b.count {
			return cmp.Compare(b.count, a.count)
		}
		return cmp.Compare(a.word, b.word)
	})
	return out
}

func main() {
	for _, wc := range topWords("The cat and the hat and THE bat") {
		fmt.Println(wc.word, wc.count)
	}
}`,
        output: `the 3
and 2
bat 1
cat 1
hat 1`,
        notes: [
          "`counts[w]++` works on a missing key because the zero value of `int` is 0.",
          "The map loop runs in random order; the sort is what makes the output repeatable.",
        ],
      },
      challenges: [
        {
          id: "first-unique-char",
          title: "First unique character",
          task: "Return the index of the first character in `s` that appears exactly once, or -1 if there is none. `s` contains lowercase ASCII letters.",
          starter: `package main

import "fmt"

func firstUniqChar(s string) int {
	// TODO
	return 0
}

func main() {
	for _, s := range []string{"leetcode", "loveleetcode", "aabb", "", "z"} {
		fmt.Println(firstUniqChar(s))
	}
}`,
          expected: `0
2
-1
-1
0`,
          hints: [
            "Two passes: first count, then find.",
            "Count with a map or, since the alphabet is fixed, a `[26]int` indexed by `s[i]-'a'`.",
            "Second pass: return the first `i` whose count is 1.",
          ],
          solution: `package main

import "fmt"

func firstUniqChar(s string) int {
	var counts [26]int
	for i := 0; i < len(s); i++ {
		counts[s[i]-'a']++
	}
	for i := 0; i < len(s); i++ {
		if counts[s[i]-'a'] == 1 {
			return i
		}
	}
	return -1
}

func main() {
	for _, s := range []string{"leetcode", "loveleetcode", "aabb", "", "z"} {
		fmt.Println(firstUniqChar(s))
	}
}`,
          explain: "O(n) time, O(1) space (the array has a fixed 26 slots). A `[26]int` is a hash map whose hash function is `c - 'a'`: faster and allocation-free whenever the key space is small and known.",
          leetcode: "first-unique-character-in-a-string",
        },
        {
          id: "contains-duplicate",
          title: "Contains duplicate",
          task: "Return true if any value appears at least twice in `nums`.",
          starter: `package main

import "fmt"

func containsDuplicate(nums []int) bool {
	// TODO
	return false
}

func main() {
	fmt.Println(containsDuplicate([]int{1, 2, 3, 1}))
	fmt.Println(containsDuplicate([]int{1, 2, 3, 4}))
	fmt.Println(containsDuplicate([]int{1, 1, 1, 3, 3, 4, 3, 2, 4, 2}))
	fmt.Println(containsDuplicate([]int{7}))
	fmt.Println(containsDuplicate([]int{}))
}`,
          expected: `true
false
true
false
false`,
          hints: [
            "Keep a set of values you have already seen.",
            "`seen := make(map[int]struct{}, len(nums))`.",
            "Return true as soon as a lookup hits; insert otherwise.",
          ],
          solution: `package main

import "fmt"

func containsDuplicate(nums []int) bool {
	seen := make(map[int]struct{}, len(nums))
	for _, x := range nums {
		if _, ok := seen[x]; ok {
			return true
		}
		seen[x] = struct{}{}
	}
	return false
}

func main() {
	fmt.Println(containsDuplicate([]int{1, 2, 3, 1}))
	fmt.Println(containsDuplicate([]int{1, 2, 3, 4}))
	fmt.Println(containsDuplicate([]int{1, 1, 1, 3, 3, 4, 3, 2, 4, 2}))
	fmt.Println(containsDuplicate([]int{7}))
	fmt.Println(containsDuplicate([]int{}))
}`,
          explain: "O(n) time, O(n) space. `struct{}` takes zero bytes, so `map[int]struct{}` is the idiomatic Go set. The alternative is to sort and compare neighbours: O(n log n) time, O(1) extra space.",
          leetcode: "contains-duplicate",
        },
        {
          id: "two-sum",
          title: "Two sum",
          task: "Return the indices `[i, j]` (with `i < j`) of the two numbers that add up to `target`, or `nil` if no pair exists. Do it in one pass.",
          starter: `package main

import "fmt"

func twoSum(nums []int, target int) []int {
	// TODO
	return nil
}

func main() {
	fmt.Println(twoSum([]int{2, 7, 11, 15}, 9))
	fmt.Println(twoSum([]int{3, 2, 4}, 6))
	fmt.Println(twoSum([]int{3, 3}, 6))
	fmt.Println(twoSum([]int{1, 2}, 7))
	fmt.Println(twoSum([]int{}, 0))
}`,
          expected: `[0 1]
[1 2]
[0 1]
[]
[]`,
          hints: [
            "For each `x`, the partner you need is `target - x`. Have you seen it already?",
            "Map value → index for everything to the left of the current position.",
            "Look up the complement first, then store the current number. That handles `[3, 3]` and never reuses an element.",
          ],
          solution: `package main

import "fmt"

func twoSum(nums []int, target int) []int {
	indexOf := make(map[int]int, len(nums))
	for i, x := range nums {
		if j, ok := indexOf[target-x]; ok {
			return []int{j, i}
		}
		indexOf[x] = i
	}
	return nil
}

func main() {
	fmt.Println(twoSum([]int{2, 7, 11, 15}, 9))
	fmt.Println(twoSum([]int{3, 2, 4}, 6))
	fmt.Println(twoSum([]int{3, 3}, 6))
	fmt.Println(twoSum([]int{1, 2}, 7))
	fmt.Println(twoSum([]int{}, 0))
}`,
          explain: "O(n) time, O(n) space, down from O(n²) for checking every pair. The `j, ok := m[k]` form matters: index 0 is a valid answer, so you cannot use the zero value to mean \"missing\".",
          leetcode: "two-sum",
        },
        {
          id: "group-anagrams",
          title: "Group anagrams",
          task: "Group the words that are anagrams of each other. `main` sorts each group and the list of groups so the output is stable; you only need to build the groups.",
          starter: `package main

import (
	"cmp"
	"fmt"
	"slices"
)

func groupAnagrams(words []string) [][]string {
	// TODO
	return nil
}

// canonical sorts each group, then the groups by first word, for stable output.
func canonical(groups [][]string) [][]string {
	for _, g := range groups {
		slices.Sort(g)
	}
	slices.SortFunc(groups, func(a, b []string) int { return cmp.Compare(a[0], b[0]) })
	return groups
}

func main() {
	fmt.Println(canonical(groupAnagrams([]string{"eat", "tea", "tan", "ate", "nat", "bat"})))
	fmt.Println(canonical(groupAnagrams([]string{"listen", "silent", "enlist", "google"})))
	fmt.Println(canonical(groupAnagrams([]string{"a"})))
	fmt.Println(canonical(groupAnagrams([]string{})))
}`,
          expected: `[[ate eat tea] [bat] [nat tan]]
[[enlist listen silent] [google]]
[[a]]
[]`,
          hints: [
            "Two words are anagrams if they have the same letter counts. Use that as the map key.",
            "A `[26]int` is comparable, so it can be a map key: `map[[26]int][]string`.",
            "After filling the map, collect its values into a `[][]string`. (Sorting each word to get a key also works, at O(k log k) per word.)",
          ],
          solution: `package main

import (
	"cmp"
	"fmt"
	"slices"
)

func groupAnagrams(words []string) [][]string {
	groups := make(map[[26]int][]string)
	for _, w := range words {
		var key [26]int
		for i := 0; i < len(w); i++ {
			key[w[i]-'a']++
		}
		groups[key] = append(groups[key], w)
	}
	out := make([][]string, 0, len(groups))
	for _, g := range groups {
		out = append(out, g)
	}
	return out
}

// canonical sorts each group, then the groups by first word, for stable output.
func canonical(groups [][]string) [][]string {
	for _, g := range groups {
		slices.Sort(g)
	}
	slices.SortFunc(groups, func(a, b []string) int { return cmp.Compare(a[0], b[0]) })
	return groups
}

func main() {
	fmt.Println(canonical(groupAnagrams([]string{"eat", "tea", "tan", "ate", "nat", "bat"})))
	fmt.Println(canonical(groupAnagrams([]string{"listen", "silent", "enlist", "google"})))
	fmt.Println(canonical(groupAnagrams([]string{"a"})))
	fmt.Println(canonical(groupAnagrams([]string{})))
}`,
          explain: "O(n·k) time for n words of length k, O(n·k) space. The key insight is choosing a *canonical form* that equivalent items share. The count array beats a sorted-string key (O(k log k)) and shows you know Go arrays are comparable values.",
          leetcode: "group-anagrams",
        },
      ],
      interview: [
        { q: "Why can a [26]int be a map key in Go but a []int cannot?", a: "Map keys must be comparable with ==. Arrays are values and compare element by element; slices are references with no defined equality, so the compiler rejects them as keys." },
        { q: "Is iterating a Go map deterministic?", a: "No. The runtime deliberately randomises iteration order so code cannot depend on it. Sort the keys first when order matters." },
        { q: "When would you choose sorting over a hash map?", a: "When extra memory is constrained (sorting in place is O(1) extra space), when you need ordered output anyway, or when the input is already sorted, where two pointers usually beats a map." },
      ],
    },
    {
      id: "strings-dsa",
      title: "Strings for algorithms",
      summary: "Bytes vs runes, palindromes, [26]int anagram checks, strings.Builder and common prefixes.",
      minutes: 35,
      theory: [
        { type: "p", text: "A Go `string` is an immutable sequence of **bytes**, usually UTF-8. `s[i]` is a `byte`, and `len(s)` is the number of bytes, not characters. `for i, r := range s` decodes UTF-8 and yields `rune`s (Unicode code points) with their byte offsets." },
        { type: "h", text: "Bytes or runes?" },
        { type: "list", items: [
          "Most interview problems say \"lowercase English letters\" or \"ASCII\". Index bytes directly: fast and simple.",
          "If the input can contain any Unicode (names, user text), convert with `[]rune(s)` before indexing or reversing.",
          "Letter counts for `a-z` fit in a `[26]int` indexed by `s[i] - 'a'`: no map needed.",
        ] },
        { type: "code", label: "Bytes vs runes", code: `s := "héllo"
len(s)                    // 6: é is two bytes
utf8.RuneCountInString(s) // 5
s[1]                      // 0xC3, half of é
[]rune(s)[1]              // 'é'` },
        { type: "h", text: "Building strings" },
        { type: "p", text: "Because strings are immutable, `out += x` in a loop copies the whole string every time: O(n²) overall. Use `strings.Builder` (or a `[]byte` and convert once at the end) to build output in O(n)." },
        { type: "code", label: "strings.Builder", code: `var sb strings.Builder
for _, w := range words {
	sb.WriteString(w)
	sb.WriteByte(',')
}
result := sb.String()` },
        { type: "h", text: "Recurring string patterns" },
        { type: "list", items: [
          "Palindrome: compare `s[i]` with `s[n-1-i]` moving inward (two pointers).",
          "Anagram: equal letter counts. Increment for one string, decrement for the other, check all zeros.",
          "Common prefix: compare column by column across all strings, stop at the first mismatch or the shortest string.",
        ] },
        { type: "warn", text: "Reversing a string byte by byte breaks multi-byte characters and produces invalid UTF-8. If you need to reverse or index by character, convert to `[]rune` first." },
      ],
      example: {
        title: "Bytes vs runes when reversing",
        code: `package main

import (
	"fmt"
	"unicode/utf8"
)

func reverseBytes(s string) string {
	b := []byte(s)
	for i, j := 0, len(b)-1; i < j; i, j = i+1, j-1 {
		b[i], b[j] = b[j], b[i]
	}
	return string(b)
}

func reverseRunes(s string) string {
	r := []rune(s)
	for i, j := 0, len(r)-1; i < j; i, j = i+1, j-1 {
		r[i], r[j] = r[j], r[i]
	}
	return string(r)
}

func main() {
	for _, s := range []string{"hello", "héllo", "日本語"} {
		fmt.Println(s, "bytes:", len(s), "runes:", utf8.RuneCountInString(s))
		fmt.Println("  byte-reverse is valid UTF-8:", utf8.ValidString(reverseBytes(s)))
		fmt.Println("  rune-reverse:", reverseRunes(s))
	}
}`,
        output: `hello bytes: 5 runes: 5
  byte-reverse is valid UTF-8: true
  rune-reverse: olleh
héllo bytes: 6 runes: 5
  byte-reverse is valid UTF-8: false
  rune-reverse: olléh
日本語 bytes: 9 runes: 3
  byte-reverse is valid UTF-8: false
  rune-reverse: 語本日`,
        notes: [
          "For pure ASCII both approaches agree. As soon as a character takes more than one byte, only the rune version is correct.",
          "`[]rune(s)` costs O(n) time and memory, so use bytes when the problem guarantees ASCII.",
        ],
      },
      challenges: [
        {
          id: "rune-palindrome",
          title: "Unicode-safe palindrome",
          task: "Return true if `s` reads the same forwards and backwards, comparing characters (runes), not bytes. The empty string is a palindrome.",
          starter: `package main

import "fmt"

func isPalindrome(s string) bool {
	// TODO
	return false
}

func main() {
	for _, s := range []string{"racecar", "été", "go", "", "a", "abca"} {
		fmt.Println(s, isPalindrome(s))
	}
}`,
          expected: `racecar true
été true
go false
 true
a true
abca false`,
          hints: [
            "Convert to `[]rune` so `é` is one element.",
            "Two indices: `i` from the start, `j` from the end, moving inward.",
            "Return false on the first mismatch; if they meet, it is a palindrome.",
          ],
          solution: `package main

import "fmt"

func isPalindrome(s string) bool {
	r := []rune(s)
	for i, j := 0, len(r)-1; i < j; i, j = i+1, j-1 {
		if r[i] != r[j] {
			return false
		}
	}
	return true
}

func main() {
	for _, s := range []string{"racecar", "été", "go", "", "a", "abca"} {
		fmt.Println(s, isPalindrome(s))
	}
}`,
          explain: "O(n) time, O(n) space for the rune slice. With a bytes-only guarantee you can drop the conversion and get O(1) space. Comparing bytes of \"été\" happens to fail: its first byte is 0xC3 and its last is 0xA9.",
        },
        {
          id: "valid-anagram",
          title: "Valid anagram",
          task: "Return true if `t` is an anagram of `s` (same letters, same counts). Both contain only lowercase `a-z`. Use a `[26]int`, not a map or sorting.",
          starter: `package main

import "fmt"

func isAnagram(s, t string) bool {
	// TODO
	return false
}

func main() {
	fmt.Println(isAnagram("anagram", "nagaram"))
	fmt.Println(isAnagram("rat", "car"))
	fmt.Println(isAnagram("a", "ab"))
	fmt.Println(isAnagram("", ""))
	fmt.Println(isAnagram("aacc", "ccac"))
}`,
          expected: `true
false
false
true
false`,
          hints: [
            "Different lengths can never be anagrams: return early.",
            "Increment `counts[s[i]-'a']` and decrement `counts[t[i]-'a']` in the same loop.",
            "Anagrams leave every count at zero.",
          ],
          solution: `package main

import "fmt"

func isAnagram(s, t string) bool {
	if len(s) != len(t) {
		return false
	}
	var counts [26]int
	for i := 0; i < len(s); i++ {
		counts[s[i]-'a']++
		counts[t[i]-'a']--
	}
	return counts == [26]int{}
}

func main() {
	fmt.Println(isAnagram("anagram", "nagaram"))
	fmt.Println(isAnagram("rat", "car"))
	fmt.Println(isAnagram("a", "ab"))
	fmt.Println(isAnagram("", ""))
	fmt.Println(isAnagram("aacc", "ccac"))
}`,
          explain: "O(n) time, O(1) space. Arrays compare with `==` in Go, so `counts == [26]int{}` checks every slot at once. The follow-up \"what if the input is Unicode?\" is answered with a `map[rune]int`.",
          leetcode: "valid-anagram",
        },
        {
          id: "run-length",
          title: "Run-length encoding with strings.Builder",
          task: "Encode consecutive runs as letter + count: `\"aaabcc\"` → `\"a3b1c2\"`. Build the result with `strings.Builder`. Input is ASCII.",
          starter: `package main

import (
	"fmt"
	"strings"
)

func encode(s string) string {
	var sb strings.Builder
	// TODO
	return sb.String()
}

func main() {
	for _, s := range []string{"aaabccdddd", "abc", "z", "", "aaaaaaaaaaaa"} {
		fmt.Printf("%q -> %q\\n", s, encode(s))
	}
}`,
          expected: `"aaabccdddd" -> "a3b1c2d4"
"abc" -> "a1b1c1"
"z" -> "z1"
"" -> ""
"aaaaaaaaaaaa" -> "a12"`,
          hints: [
            "Walk with index `i`; from each `i`, advance `j` while `s[j] == s[i]`. The run length is `j - i`.",
            "Write `s[i]` with `sb.WriteByte` and the count with `sb.WriteString(strconv.Itoa(j - i))`.",
            "Then jump `i = j`. Remember to import `strconv`.",
          ],
          solution: `package main

import (
	"fmt"
	"strconv"
	"strings"
)

func encode(s string) string {
	var sb strings.Builder
	for i := 0; i < len(s); {
		j := i
		for j < len(s) && s[j] == s[i] {
			j++
		}
		sb.WriteByte(s[i])
		sb.WriteString(strconv.Itoa(j - i))
		i = j
	}
	return sb.String()
}

func main() {
	for _, s := range []string{"aaabccdddd", "abc", "z", "", "aaaaaaaaaaaa"} {
		fmt.Printf("%q -> %q\\n", s, encode(s))
	}
}`,
          explain: "O(n) time: each index is visited once by `j`. The builder keeps it O(n); with `out += ...` it would be O(n²). Note the multi-digit count `a12`: using `byte('0' + count)` would break there.",
        },
        {
          id: "longest-common-prefix",
          title: "Longest common prefix",
          task: "Return the longest prefix shared by every string in `strs`, or `\"\"` if there is none (including when `strs` is empty).",
          starter: `package main

import "fmt"

func longestCommonPrefix(strs []string) string {
	// TODO
	return ""
}

func main() {
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"flower", "flow", "flight"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"dog", "racecar", "car"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"interview", "internet", "interval"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"alone"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"ab", ""}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{}))
}`,
          expected: `"fl"
""
"inter"
"alone"
""
""`,
          hints: [
            "Use the first string as the reference and check one column at a time.",
            "For column `i`, every other string must be longer than `i` and have the same byte there.",
            "On the first failure return `strs[0][:i]`; if no column fails, the whole first string is the prefix.",
          ],
          solution: `package main

import "fmt"

func longestCommonPrefix(strs []string) string {
	if len(strs) == 0 {
		return ""
	}
	first := strs[0]
	for i := 0; i < len(first); i++ {
		for _, s := range strs[1:] {
			if i >= len(s) || s[i] != first[i] {
				return first[:i]
			}
		}
	}
	return first
}

func main() {
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"flower", "flow", "flight"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"dog", "racecar", "car"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"interview", "internet", "interval"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"alone"}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{"ab", ""}))
	fmt.Printf("%q\\n", longestCommonPrefix([]string{}))
}`,
          explain: "O(S) time where S is the total number of characters, O(1) extra space: slicing `first[:i]` shares memory instead of copying. Vertical scanning stops as soon as the shortest string runs out, which beats comparing whole strings pairwise.",
          leetcode: "longest-common-prefix",
        },
      ],
      interview: [
        { q: "What does len(s) return for a Go string containing non-ASCII characters?", a: "The number of bytes in its UTF-8 encoding, not the number of characters. Use utf8.RuneCountInString(s) for characters." },
        { q: "Why is string concatenation in a loop slow, and what do you use instead?", a: "Strings are immutable, so each += allocates and copies the whole string: O(n²) total. strings.Builder appends to a growing buffer for amortised O(n)." },
      ],
    },
  ],
};

export default level;
