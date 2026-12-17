// DSA · Level 6 — DP & advanced. Schema: see src/data/practice/index.js.
const level = {
  id: "dp-advanced",
  title: "DP & advanced",
  summary: "Backtracking, 1D and 2D dynamic programming, greedy interval scheduling and bit manipulation.",
  lessons: [
    {
      id: "backtracking",
      title: "Backtracking",
      summary: "Generate every subset, permutation or placement with one choose / explore / unchoose template, and prune branches that cannot succeed.",
      minutes: 50,
      theory: [
        { type: "p", text: "Backtracking is a depth-first search over decisions. At each step you choose an option, explore everything that follows from it recursively, then undo the choice and try the next option. It builds candidates incrementally and abandons a branch as soon as it cannot lead to a valid answer." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"Return all\" subsets, permutations, combinations, partitions, or valid arrangements.",
          "Constraint puzzles: N-Queens, Sudoku, word search on a grid.",
          "Small input sizes (n ≤ 10 for permutations, n ≤ 20 for subsets) are a strong hint that exponential search is expected.",
        ] },
        { type: "code", label: "choose / explore / unchoose", code: "var results [][]int\nvar path []int\nvar backtrack func(start int)\nbacktrack = func(start int) {\n\tif isComplete(path) {\n\t\tresults = append(results, slices.Clone(path)) // copy!\n\t\treturn\n\t}\n\tfor i := start; i < len(options); i++ {\n\t\tif !valid(options[i]) {\n\t\t\tcontinue // prune\n\t\t}\n\t\tpath = append(path, options[i])  // choose\n\t\tbacktrack(i + 1)                  // explore\n\t\tpath = path[:len(path)-1]         // unchoose\n\t}\n}" },
        { type: "p", text: "The `start` index is what separates combinations from permutations. Passing `i + 1` means each element is used at most once and order does not matter (subsets, combinations). Passing `i` allows reuse (combination sum). Permutations ignore `start` and use a `used []bool` instead, because every unused element is a candidate at every position." },
        { type: "p", text: "Complexity is the size of the search space times the cost per leaf: O(2ⁿ·n) for subsets, O(n!·n) for permutations. Pruning does not change the worst case but often cuts the real work by orders of magnitude." },
        { type: "warn", text: "Go-specific trap: `path` shares its backing array with every later `append`. Saving `results = append(results, path)` stores a slice that will be overwritten by the next branch, and all your answers end up identical. Always save `slices.Clone(path)` (or `append([]int(nil), path...)`)." },
        { type: "tip", text: "Prune early: sort the input so you can `break` once a candidate exceeds the remaining target, skip duplicates with `if i > start && nums[i] == nums[i-1] { continue }`, and track constraints (used columns, diagonals) in sets so validity checks are O(1)." },
      ],
      example: {
        title: "All subsets with the template",
        code: `package main

import (
	"fmt"
	"slices"
)

func subsets(nums []int) [][]int {
	var results [][]int
	var path []int
	var backtrack func(start int)
	backtrack = func(start int) {
		results = append(results, slices.Clone(path)) // every node of the tree is a subset
		for i := start; i < len(nums); i++ {
			path = append(path, nums[i]) // choose
			backtrack(i + 1)             // explore
			path = path[:len(path)-1]    // unchoose
		}
	}
	backtrack(0)
	return results
}

func main() {
	fmt.Println(subsets([]int{1, 2, 3}))
	fmt.Println(subsets([]int{0}))
	fmt.Println(len(subsets([]int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10})), "subsets of 10 elements")
}`,
        output: `[[] [1] [1 2] [1 2 3] [1 3] [2] [2 3] [3]]
[[] [0]]
1024 subsets of 10 elements`,
        notes: [
          "Subsets record the path at every call, not only at leaves: the recursion tree has exactly 2ⁿ nodes, one per subset.",
          "Replace `slices.Clone(path)` with `path` and run it: you will see repeated, corrupted subsets. That is the aliasing bug from the warning.",
        ],
      },
      challenges: [
        {
          id: "permutations",
          title: "Permutations",
          task: "Return every ordering of the distinct integers in `nums`. `main` sorts the result, so any generation order is fine.",
          leetcode: "permutations",
          starter: `package main

import (
	"fmt"
	"slices"
)

func permute(nums []int) [][]int {
	// TODO: backtrack with a used []bool; a path of len(nums) is a full permutation.
	return nil
}

func main() {
	for _, nums := range [][]int{{1, 2, 3}, {0, 1}, {1}} {
		got := permute(nums)
		slices.SortFunc(got, slices.Compare[[]int])
		fmt.Println(got)
	}
	fmt.Println(len(permute([]int{1, 2, 3, 4, 5, 6})), "permutations of 6")
}`,
          expected: `[[1 2 3] [1 3 2] [2 1 3] [2 3 1] [3 1 2] [3 2 1]]
[[0 1] [1 0]]
[[1]]
720 permutations of 6`,
          hints: [
            "At every position any unused element may go next, so loop over all of `nums` each time instead of from a `start` index.",
            "Keep `used := make([]bool, len(nums))`. Choose: set `used[i]`, append. Unchoose: pop and clear `used[i]`.",
            "When `len(path) == len(nums)`, save `slices.Clone(path)` and return.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func permute(nums []int) [][]int {
	var results [][]int
	path := make([]int, 0, len(nums))
	used := make([]bool, len(nums))
	var backtrack func()
	backtrack = func() {
		if len(path) == len(nums) {
			results = append(results, slices.Clone(path))
			return
		}
		for i, n := range nums {
			if used[i] {
				continue
			}
			used[i] = true
			path = append(path, n)
			backtrack()
			path = path[:len(path)-1]
			used[i] = false
		}
	}
	backtrack()
	return results
}

func main() {
	for _, nums := range [][]int{{1, 2, 3}, {0, 1}, {1}} {
		got := permute(nums)
		slices.SortFunc(got, slices.Compare[[]int])
		fmt.Println(got)
	}
	fmt.Println(len(permute([]int{1, 2, 3, 4, 5, 6})), "permutations of 6")
}`,
          explain: "There are n! permutations and copying each costs n, so O(n·n!) time; O(n) extra space for the path and `used`, besides the output. Pre-allocating `path` with capacity n means `append` never reallocates during the search. For inputs with duplicates (Permutations II), sort first and skip `nums[i]` when it equals `nums[i-1]` and `nums[i-1]` is not used.",
        },
        {
          id: "generate-parentheses",
          title: "Generate parentheses",
          task: "Return every well-formed string of `n` pairs of parentheses. Build only valid prefixes rather than generating all strings and filtering. `main` sorts the result.",
          leetcode: "generate-parentheses",
          starter: `package main

import (
	"fmt"
	"slices"
)

func generateParenthesis(n int) []string {
	// TODO: add '(' while open < n, add ')' while close < open.
	return nil
}

func main() {
	for _, n := range []int{1, 2, 3} {
		got := generateParenthesis(n)
		slices.Sort(got)
		fmt.Println(got)
	}
	fmt.Println(len(generateParenthesis(4)), len(generateParenthesis(8)))
}`,
          expected: `[()]
[(()) ()()]
[((())) (()()) (())() ()(()) ()()()]
14 1430`,
          hints: [
            "A prefix stays valid as long as you never close more than you have opened, and never open more than n.",
            "Track `open` and `close` counts. You may add `(` if `open < n`, and `)` if `close < open`.",
            "Build into a `[]byte` buffer of capacity 2n, appending and truncating; convert to a string when its length reaches 2n.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func generateParenthesis(n int) []string {
	var results []string
	buf := make([]byte, 0, 2*n)
	var backtrack func(open, close int)
	backtrack = func(open, close int) {
		if len(buf) == 2*n {
			results = append(results, string(buf)) // string() copies the bytes
			return
		}
		if open < n {
			buf = append(buf, '(')
			backtrack(open+1, close)
			buf = buf[:len(buf)-1]
		}
		if close < open {
			buf = append(buf, ')')
			backtrack(open, close+1)
			buf = buf[:len(buf)-1]
		}
	}
	backtrack(0, 0)
	return results
}

func main() {
	for _, n := range []int{1, 2, 3} {
		got := generateParenthesis(n)
		slices.Sort(got)
		fmt.Println(got)
	}
	fmt.Println(len(generateParenthesis(4)), len(generateParenthesis(8)))
}`,
          explain: "The two guards are the pruning: invalid prefixes are never built, so every leaf is an answer. The count is the nth Catalan number (14 for n=4, 1430 for n=8), about 4ⁿ/n^1.5, and each costs O(n) to copy. Compared with generating all 2²ⁿ strings and validating, that is an exponential saving.",
        },
        {
          id: "combination-sum",
          title: "Combination sum",
          task: "Return every unique combination of `candidates` (distinct positive integers) that sums to `target`. A number may be used any number of times. List each combination in non-decreasing order; `main` sorts the outer list.",
          leetcode: "combination-sum",
          starter: `package main

import (
	"fmt"
	"slices"
)

func combinationSum(candidates []int, target int) [][]int {
	// TODO: sort, then backtrack(start, remaining), recursing with i (not i+1) to allow reuse.
	return nil
}

func main() {
	cases := []struct {
		candidates []int
		target     int
	}{
		{[]int{2, 3, 6, 7}, 7},
		{[]int{2, 3, 5}, 8},
		{[]int{2}, 1},
		{[]int{7, 3, 2}, 18},
	}
	for _, c := range cases {
		got := combinationSum(c.candidates, c.target)
		slices.SortFunc(got, slices.Compare[[]int])
		fmt.Println(len(got), got)
	}
}`,
          expected: `2 [[2 2 3] [7]]
3 [[2 2 2 2] [2 3 3] [3 5]]
0 []
7 [[2 2 2 2 2 2 2 2 2] [2 2 2 2 2 2 3 3] [2 2 2 2 3 7] [2 2 2 3 3 3 3] [2 2 7 7] [2 3 3 3 7] [3 3 3 3 3 3]]`,
          hints: [
            "Choosing candidates in index order avoids duplicates like `[2,3,2]` vs `[2,2,3]`: the recursion only looks at index `i` and beyond.",
            "Recurse with `i` instead of `i + 1` so the same number can be used again. Save a copy of the path when `remaining == 0`.",
            "Sort the candidates first; then when `candidates[i] > remaining` you can `break`, since every later candidate is bigger too.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func combinationSum(candidates []int, target int) [][]int {
	sorted := slices.Clone(candidates)
	slices.Sort(sorted)
	var results [][]int
	var path []int
	var backtrack func(start, remaining int)
	backtrack = func(start, remaining int) {
		if remaining == 0 {
			results = append(results, slices.Clone(path))
			return
		}
		for i := start; i < len(sorted); i++ {
			if sorted[i] > remaining {
				break // sorted: nothing after this fits either
			}
			path = append(path, sorted[i])
			backtrack(i, remaining-sorted[i]) // i, not i+1: reuse allowed
			path = path[:len(path)-1]
		}
	}
	backtrack(0, target)
	return results
}

func main() {
	cases := []struct {
		candidates []int
		target     int
	}{
		{[]int{2, 3, 6, 7}, 7},
		{[]int{2, 3, 5}, 8},
		{[]int{2}, 1},
		{[]int{7, 3, 2}, 18},
	}
	for _, c := range cases {
		got := combinationSum(c.candidates, c.target)
		slices.SortFunc(got, slices.Compare[[]int])
		fmt.Println(len(got), got)
	}
}`,
          explain: "The `start` index enforces non-decreasing order inside each combination, which makes every combination unique without a set. The search depth is at most target/min(candidates), so time is exponential in that, O(N^(T/M)) loosely, and the sorted `break` prunes most branches. Combination Sum II (each number once, with duplicates in the input) changes two things: recurse with `i + 1`, and skip equal neighbours.",
        },
        {
          id: "n-queens",
          title: "N-Queens II",
          task: "Return how many ways `n` queens can be placed on an n×n board so that no two attack each other (same row, column or diagonal).",
          leetcode: "n-queens-ii",
          starter: `package main

import "fmt"

func totalNQueens(n int) int {
	// TODO: place one queen per row; track used columns and both diagonals.
	return 0
}

func main() {
	for n := 1; n <= 9; n++ {
		fmt.Printf("n=%d: %d\\n", n, totalNQueens(n))
	}
}`,
          expected: `n=1: 1
n=2: 0
n=3: 0
n=4: 2
n=5: 10
n=6: 4
n=7: 40
n=8: 92
n=9: 352`,
          hints: [
            "Exactly one queen goes in each row, so the decision at depth `row` is which column to use.",
            "A queen at (r, c) occupies column c, the diagonal `r - c` and the anti-diagonal `r + c`. Keep three boolean slices; offset `r - c` by `n - 1` so it is a valid index.",
            "Choose: mark all three. Explore: `place(row + 1)`. Unchoose: clear them. When `row == n`, you found one arrangement.",
          ],
          solution: `package main

import "fmt"

func totalNQueens(n int) int {
	cols := make([]bool, n)
	diag := make([]bool, 2*n-1)     // r - c + n - 1
	antiDiag := make([]bool, 2*n-1) // r + c
	count := 0
	var place func(row int)
	place = func(row int) {
		if row == n {
			count++
			return
		}
		for c := range n {
			d, a := row-c+n-1, row+c
			if cols[c] || diag[d] || antiDiag[a] {
				continue // attacked: prune
			}
			cols[c], diag[d], antiDiag[a] = true, true, true
			place(row + 1)
			cols[c], diag[d], antiDiag[a] = false, false, false
		}
	}
	place(0)
	return count
}

func main() {
	for n := 1; n <= 9; n++ {
		fmt.Printf("n=%d: %d\\n", n, totalNQueens(n))
	}
}`,
          explain: "Placing one queen per row removes row conflicts by construction, and the three slices make each safety check O(1). The search is bounded by O(n!) and pruning makes it far smaller in practice; space is O(n). The bit-mask version (columns and diagonals as integers, `available := ^(cols | d | a) & full`) is the classic speed-up and ties into the bit manipulation lesson.",
        },
      ],
      interview: [
        { q: "What is the difference between backtracking and plain DFS?", a: "Backtracking is DFS over a tree of partial solutions where you mutate shared state (choose), recurse, and restore it (unchoose), and you cut branches early when a constraint already fails. Plain DFS usually explores an existing graph without building and undoing candidates." },
        { q: "How do you avoid duplicate results when the input has duplicates?", a: "Sort the input, then at each recursion level skip an element equal to the previous one at the same level: `if i > start && nums[i] == nums[i-1] { continue }`. That allows the duplicate deeper in the same branch but not as an alternative choice at the same position." },
        { q: "How do you estimate the complexity of a backtracking solution?", a: "Count the leaves of the decision tree and multiply by the work per leaf: 2ⁿ·n for subsets, n!·n for permutations, branching factor to the power of depth in general. Then explain how pruning reduces it in practice." },
      ],
    },
    {
      id: "dp-1d",
      title: "Dynamic programming in 1D",
      summary: "Turn a slow recursion into memoisation, then a bottom-up table, then O(1) space, on climbing stairs, house robber, coin change and LIS.",
      minutes: 55,
      theory: [
        { type: "p", text: "Dynamic programming (DP) solves a problem by combining answers to smaller versions of the same problem, computing each smaller answer once. It applies when there are overlapping subproblems (the same subproblem recurs) and optimal substructure (the best answer is built from best answers to subproblems)." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"How many ways\", \"minimum/maximum cost\", \"longest/shortest\", \"is it possible\" over a sequence.",
          "Each step makes a choice (take/skip, which coin, which step size) and later choices depend only on where you are, not how you got there.",
          "A brute-force recursion exists but repeats the same arguments exponentially often.",
        ] },
        { type: "h", text: "The four-step recipe" },
        { type: "list", items: [
          "State: define `dp[i]` in words, e.g. \"the max money robbing houses 0..i\".",
          "Transition: write `dp[i]` in terms of smaller indices, e.g. `max(dp[i-1], dp[i-2] + nums[i])`.",
          "Base cases: the smallest i where the answer is known directly.",
          "Order and answer: fill i from small to large; the answer is `dp[n]` (or the max over all i).",
        ] },
        { type: "code", label: "recursion → memo → table → two variables", code: "// 1. recursion: O(2^n)\nfunc ways(n int) int {\n\tif n <= 1 {\n\t\treturn 1\n\t}\n\treturn ways(n-1) + ways(n-2)\n}\n\n// 2. memo: cache each n once: O(n) time, O(n) space\n// 3. table: dp[i] = dp[i-1] + dp[i-2], filled left to right\n// 4. only the last two values are read, so keep two variables: O(1) space\nprev, cur := 1, 1\nfor i := 2; i <= n; i++ {\n\tprev, cur = cur, prev+cur\n}" },
        { type: "p", text: "Memoisation (top-down) is easiest to derive from the recursion and only computes the states that are reached. Tabulation (bottom-up) avoids recursion depth limits and makes the space optimisation visible: if `dp[i]` only reads a fixed window of earlier entries, keep just that window." },
        { type: "warn", text: "Get the base cases and the \"impossible\" value right. For a minimum, initialise with a sentinel larger than any real answer (`amount + 1` in coin change) rather than `math.MaxInt`, which overflows when you add 1. And decide whether `dp` is indexed by length (size n+1) or by position (size n) before writing the loop." },
        { type: "tip", text: "When stuck, write the brute-force recursion first, look at which arguments change between calls (those are your state), and add a cache. In Go a `map[int]int` or a slice filled with -1 both work as a memo." },
      ],
      example: {
        title: "Climbing stairs four ways",
        code: `package main

import "fmt"

// waysNaive recomputes the same subproblems exponentially often.
func waysNaive(n int) int {
	if n <= 1 {
		return 1
	}
	return waysNaive(n-1) + waysNaive(n-2)
}

// waysMemo caches each n: top-down DP.
func waysMemo(n int, memo map[int]int) int {
	if n <= 1 {
		return 1
	}
	if v, ok := memo[n]; ok {
		return v
	}
	memo[n] = waysMemo(n-1, memo) + waysMemo(n-2, memo)
	return memo[n]
}

// waysTable fills dp bottom-up.
func waysTable(n int) int {
	dp := make([]int, n+1)
	dp[0] = 1
	for i := 1; i <= n; i++ {
		dp[i] = dp[i-1]
		if i >= 2 {
			dp[i] += dp[i-2]
		}
	}
	return dp[n]
}

// waysConst keeps only the two values the transition reads.
func waysConst(n int) int {
	prev, cur := 1, 1
	for i := 2; i <= n; i++ {
		prev, cur = cur, prev+cur
	}
	return cur
}

func main() {
	for _, n := range []int{1, 2, 3, 5, 10} {
		fmt.Printf("n=%-2d naive=%-3d memo=%-3d table=%-3d const=%d\\n",
			n, waysNaive(n), waysMemo(n, map[int]int{}), waysTable(n), waysConst(n))
	}
	fmt.Println("n=45:", waysConst(45), "(naive would make about 3.6 billion calls)")
}`,
        output: `n=1  naive=1   memo=1   table=1   const=1
n=2  naive=2   memo=2   table=2   const=2
n=3  naive=3   memo=3   table=3   const=3
n=5  naive=8   memo=8   table=8   const=8
n=10 naive=89  memo=89  table=89  const=89
n=45: 1836311903 (naive would make about 3.6 billion calls)`,
        notes: [
          "All four agree; only their cost differs. The naive version is O(φⁿ), the others O(n), and the last uses O(1) memory.",
          "`%-3d` left-aligns the number in a 3-character column, handy for small tables.",
        ],
      },
      challenges: [
        {
          id: "house-robber",
          title: "House robber",
          task: "Each house holds `nums[i]` money. You cannot rob two adjacent houses. Return the maximum you can rob.",
          leetcode: "house-robber",
          starter: `package main

import "fmt"

func rob(nums []int) int {
	// TODO: best(i) = max(best(i-1), best(i-2) + nums[i]); keep two variables.
	return 0
}

func main() {
	cases := [][]int{
		{1, 2, 3, 1},
		{2, 7, 9, 3, 1},
		{5},
		{2, 1, 1, 2},
		{},
	}
	for _, c := range cases {
		fmt.Println(rob(c))
	}
}`,
          expected: `4
12
5
4
0`,
          hints: [
            "State: `best[i]` = the most you can rob from houses 0..i. At house i you either skip it or rob it.",
            "Skip: `best[i-1]`. Rob: `nums[i] + best[i-2]`. Take the max.",
            "Only the last two values are read, so roll two variables: `prev2, prev1 = prev1, max(prev1, prev2+n)`. Both start at 0, which also handles the empty slice.",
          ],
          solution: `package main

import "fmt"

func rob(nums []int) int {
	prev2, prev1 := 0, 0 // best up to i-2 and up to i-1
	for _, n := range nums {
		prev2, prev1 = prev1, max(prev1, prev2+n)
	}
	return prev1
}

func main() {
	cases := [][]int{
		{1, 2, 3, 1},
		{2, 7, 9, 3, 1},
		{5},
		{2, 1, 1, 2},
		{},
	}
	for _, c := range cases {
		fmt.Println(rob(c))
	}
}`,
          explain: "The skip/take choice with a dependency two steps back is the most common 1D DP shape. O(n) time, O(1) space. Case 4 (`[2,1,1,2]` → 4) breaks the tempting greedy \"rob every other house\". House Robber II (houses in a circle) runs this twice: once without the first house and once without the last.",
        },
        {
          id: "coin-change",
          title: "Coin change",
          task: "Return the fewest coins needed to make `amount` from unlimited coins of the given denominations, or -1 if it cannot be made.",
          leetcode: "coin-change",
          starter: `package main

import "fmt"

func coinChange(coins []int, amount int) int {
	// TODO: dp[a] = fewest coins for amount a; dp[a] = min over coins of dp[a-coin] + 1.
	return 0
}

func main() {
	fmt.Println(coinChange([]int{1, 2, 5}, 11))
	fmt.Println(coinChange([]int{2}, 3))
	fmt.Println(coinChange([]int{1}, 0))
	fmt.Println(coinChange([]int{1, 3, 4}, 6))
	fmt.Println(coinChange([]int{186, 419, 83, 408}, 6249))
}`,
          expected: `3
-1
0
2
20`,
          hints: [
            "Greedy (largest coin first) fails: with coins {1, 3, 4} and amount 6, greedy gives 4+1+1 but 3+3 is better. You need DP.",
            "State `dp[a]` = fewest coins to make a. Base `dp[0] = 0`. Transition: for each coin c ≤ a, `dp[a] = min(dp[a], dp[a-c] + 1)`.",
            "Initialise every other entry to `amount + 1` (more coins than could ever be needed) and return -1 if `dp[amount]` is still that.",
          ],
          solution: `package main

import "fmt"

func coinChange(coins []int, amount int) int {
	impossible := amount + 1
	dp := make([]int, amount+1)
	for a := 1; a <= amount; a++ {
		dp[a] = impossible
		for _, c := range coins {
			if c <= a {
				dp[a] = min(dp[a], dp[a-c]+1)
			}
		}
	}
	if dp[amount] == impossible {
		return -1
	}
	return dp[amount]
}

func main() {
	fmt.Println(coinChange([]int{1, 2, 5}, 11))
	fmt.Println(coinChange([]int{2}, 3))
	fmt.Println(coinChange([]int{1}, 0))
	fmt.Println(coinChange([]int{1, 3, 4}, 6))
	fmt.Println(coinChange([]int{186, 419, 83, 408}, 6249))
}`,
          explain: "Unbounded choices (any coin, any number of times) with a minimum: the classic unbounded-knapsack DP. O(amount × coins) time and O(amount) space. The sentinel `amount + 1` cannot overflow and is safely larger than any real answer, since the most coins ever needed is `amount` (all 1s). The sibling problem \"number of ways to make change\" loops coins in the outer loop to count combinations rather than orderings.",
        },
        {
          id: "longest-increasing-subsequence",
          title: "Longest increasing subsequence",
          task: "Return the length of the longest strictly increasing subsequence (not necessarily contiguous) of `nums`.",
          leetcode: "longest-increasing-subsequence",
          starter: `package main

import "fmt"

func lengthOfLIS(nums []int) int {
	// TODO: dp[i] = length of the longest increasing subsequence ending at i.
	return 0
}

func main() {
	cases := [][]int{
		{10, 9, 2, 5, 3, 7, 101, 18},
		{0, 1, 0, 3, 2, 3},
		{7, 7, 7, 7},
		{},
		{4, 10, 4, 3, 8, 9},
	}
	for _, c := range cases {
		fmt.Println(lengthOfLIS(c))
	}
}`,
          expected: `4
4
1
0
3`,
          hints: [
            "Define the state as \"ending at i\": `dp[i]` = longest increasing subsequence that ends with `nums[i]`. Every element alone gives 1.",
            "For each j < i with `nums[j] < nums[i]`, you can extend: `dp[i] = max(dp[i], dp[j] + 1)`.",
            "The answer is the max over all `dp[i]`, not `dp[n-1]`, since the best subsequence may end anywhere. Return 0 for an empty slice.",
          ],
          solution: `package main

import "fmt"

func lengthOfLIS(nums []int) int {
	dp := make([]int, len(nums))
	best := 0
	for i := range nums {
		dp[i] = 1
		for j := range i {
			if nums[j] < nums[i] {
				dp[i] = max(dp[i], dp[j]+1)
			}
		}
		best = max(best, dp[i])
	}
	return best
}

func main() {
	cases := [][]int{
		{10, 9, 2, 5, 3, 7, 101, 18},
		{0, 1, 0, 3, 2, 3},
		{7, 7, 7, 7},
		{},
		{4, 10, 4, 3, 8, 9},
	}
	for _, c := range cases {
		fmt.Println(lengthOfLIS(c))
	}
}`,
          explain: "O(n²) time and O(n) space. Interviewers usually ask for O(n log n) next: keep `tails`, where `tails[k]` is the smallest possible tail of an increasing subsequence of length k+1; for each number, `slices.BinarySearch` finds where it goes and you either append or overwrite. `len(tails)` is the answer (but `tails` itself is not a valid subsequence). \"Ending at i\" states are a common trick whenever the answer can end anywhere.",
        },
        {
          id: "word-break",
          title: "Word break",
          task: "Return whether `s` can be split into a sequence of one or more words from `wordDict` (words may be reused).",
          leetcode: "word-break",
          starter: `package main

import "fmt"

func wordBreak(s string, wordDict []string) bool {
	// TODO: dp[i] = s[:i] can be segmented.
	return false
}

func main() {
	fmt.Println(wordBreak("leetcode", []string{"leet", "code"}))
	fmt.Println(wordBreak("applepenapple", []string{"apple", "pen"}))
	fmt.Println(wordBreak("catsandog", []string{"cats", "dog", "sand", "and", "cat"}))
	fmt.Println(wordBreak("", []string{"a"}))
	fmt.Println(wordBreak("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaab", []string{"a", "aa", "aaa", "aaaa"}))
}`,
          expected: `true
true
false
true
false`,
          hints: [
            "Brute-force recursion (try every word as the first piece) is exponential on the last case. The state that repeats is \"can the suffix starting at i be segmented?\", or equivalently the prefix ending at i.",
            "`dp[0] = true` (empty prefix). `dp[i]` is true if some j < i has `dp[j]` true and `s[j:i]` is a dictionary word.",
            "Put the words in a `map[string]bool` for O(1) lookups. Answer `dp[len(s)]`.",
          ],
          solution: `package main

import "fmt"

func wordBreak(s string, wordDict []string) bool {
	words := make(map[string]bool, len(wordDict))
	for _, w := range wordDict {
		words[w] = true
	}
	dp := make([]bool, len(s)+1)
	dp[0] = true
	for i := 1; i <= len(s); i++ {
		for j := range i {
			if dp[j] && words[s[j:i]] {
				dp[i] = true
				break
			}
		}
	}
	return dp[len(s)]
}

func main() {
	fmt.Println(wordBreak("leetcode", []string{"leet", "code"}))
	fmt.Println(wordBreak("applepenapple", []string{"apple", "pen"}))
	fmt.Println(wordBreak("catsandog", []string{"cats", "dog", "sand", "and", "cat"}))
	fmt.Println(wordBreak("", []string{"a"}))
	fmt.Println(wordBreak("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaab", []string{"a", "aa", "aaa", "aaaa"}))
}`,
          explain: "O(n²) substring checks, each hashing up to n bytes, so O(n³) worst case and O(n) space; limiting j to the longest dictionary word length makes it O(n·L²). The last case is the trap: naive recursion explores an exponential number of splits of the a's before failing on the b, while DP answers each prefix once.",
        },
      ],
      interview: [
        { q: "Memoisation or tabulation?", a: "Memoisation is quicker to derive from a recursive solution and only visits reachable states. Tabulation has no recursion-depth risk, usually lower constant factors, and makes space optimisations (rolling arrays) obvious. Both have the same asymptotic time." },
        { q: "How do you know a problem is DP and not greedy?", a: "Try to find a counterexample for the greedy choice (coins {1,3,4} with amount 6; houses [2,1,1,2]). If a locally best choice can block a better global answer, you need to consider all choices per state, which is DP. Greedy needs a proof that the local choice is always safe." },
        { q: "Explain LIS in O(n log n).", a: "Maintain tails[k] = smallest tail of any increasing subsequence of length k+1; tails is sorted. For each x, binary-search the first tail >= x: replace it, or append if none. Each step is O(log n) and the final length of tails is the LIS length." },
      ],
    },
    {
      id: "dp-2d",
      title: "Dynamic programming in 2D",
      summary: "Define state over two indices for grids, pairs of strings and knapsack capacity, and fill the table in the right order.",
      minutes: 55,
      theory: [
        { type: "p", text: "Many DP problems need two numbers to describe a subproblem: a cell (row, col), a position in each of two strings (i, j), or an item index and remaining capacity. The table becomes 2D, but the recipe is the same: state, transition, base cases, fill order." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "Grids where you move only right/down: \"number of paths\", \"minimum path sum\".",
          "Two strings: \"longest common subsequence\", \"edit distance\", \"is s a subsequence/interleaving of t\". State `dp[i][j]` = answer for prefixes `a[:i]` and `b[:j]`.",
          "Choosing items under a budget (weight, capacity, sum): knapsack. State `dp[i][c]` = best using the first i items with capacity c.",
        ] },
        { type: "code", label: "two-string template (prefix lengths, size (m+1)×(n+1))", code: "dp := make([][]int, m+1)\nfor i := range dp {\n\tdp[i] = make([]int, n+1)\n}\n// row 0 and column 0 are empty-prefix base cases\nfor i := 1; i <= m; i++ {\n\tfor j := 1; j <= n; j++ {\n\t\tif a[i-1] == b[j-1] {\n\t\t\tdp[i][j] = dp[i-1][j-1] + 1 // use both characters\n\t\t} else {\n\t\t\tdp[i][j] = max(dp[i-1][j], dp[i][j-1]) // drop one\n\t\t}\n\t}\n}" },
        { type: "p", text: "Fill order must compute every dependency before it is read. When `dp[i][j]` reads up, left and up-left, plain row-major loops work. Time is the table size times the work per cell, typically O(m·n); space is O(m·n), reducible to one or two rows when a cell only reads the previous row." },
        { type: "h", text: "Defining the state" },
        { type: "p", text: "Say it in one sentence before coding: \"`dp[i][j]` is the minimum number of edits to turn the first i characters of `a` into the first j characters of `b`\". Using prefix lengths (with an extra row and column for the empty prefix) makes base cases trivial and avoids `i-1 < 0` checks." },
        { type: "warn", text: "Off-by-one is the classic bug: with prefix-length indexing, the character for row i is `a[i-1]`. And in a 1D-optimised 0/1 knapsack, loop capacity downwards, or each item is counted more than once (which silently turns it into the unbounded knapsack)." },
        { type: "tip", text: "Draw a small table by hand (3×4 is enough) and fill it. It reveals the base cases, the dependency direction and whether a rolling row is possible, and it is a great thing to do on the whiteboard in an interview." },
      ],
      example: {
        title: "Unique paths in a grid, with the table printed",
        code: `package main

import "fmt"

// uniquePaths counts right/down paths from the top-left to the bottom-right of an m×n grid.
func uniquePaths(m, n int) [][]int {
	dp := make([][]int, m)
	for r := range dp {
		dp[r] = make([]int, n)
		for c := range dp[r] {
			if r == 0 || c == 0 {
				dp[r][c] = 1 // first row/column: only one way to get there
			} else {
				dp[r][c] = dp[r-1][c] + dp[r][c-1] // from above + from the left
			}
		}
	}
	return dp
}

// uniquePathsRow keeps one row: dp[c] still holds "above" until it is overwritten.
func uniquePathsRow(m, n int) int {
	row := make([]int, n)
	for c := range row {
		row[c] = 1
	}
	for r := 1; r < m; r++ {
		for c := 1; c < n; c++ {
			row[c] += row[c-1]
		}
	}
	return row[n-1]
}

func main() {
	for _, row := range uniquePaths(3, 4) {
		fmt.Println(row)
	}
	fmt.Println("3x7:", uniquePathsRow(3, 7), "10x10:", uniquePathsRow(10, 10), "1x1:", uniquePathsRow(1, 1))
}`,
        output: `[1 1 1 1]
[1 2 3 4]
[1 3 6 10]
3x7: 28 10x10: 48620 1x1: 1`,
        notes: [
          "The full table shows the dependency: each cell is the sum of the one above and the one to its left.",
          "In the one-row version, before `row[c] += row[c-1]` runs, `row[c]` still holds the value from the row above. That trick works whenever a cell reads only up and left.",
        ],
      },
      challenges: [
        {
          id: "min-path-sum",
          title: "Minimum path sum",
          task: "Moving only right or down, return the minimum sum of the numbers along a path from the top-left to the bottom-right of the grid.",
          leetcode: "minimum-path-sum",
          starter: `package main

import "fmt"

func minPathSum(grid [][]int) int {
	// TODO: dp[r][c] = grid[r][c] + min(from above, from the left).
	return 0
}

func main() {
	fmt.Println(minPathSum([][]int{{1, 3, 1}, {1, 5, 1}, {4, 2, 1}}))
	fmt.Println(minPathSum([][]int{{1, 2, 3}, {4, 5, 6}}))
	fmt.Println(minPathSum([][]int{{5}}))
	fmt.Println(minPathSum([][]int{{1, 2, 5}}))
	fmt.Println(minPathSum([][]int{{1}, {9}, {1}}))
}`,
          expected: `7
12
5
8
11`,
          hints: [
            "Same shape as unique paths, but with min instead of sum: a cell can only be reached from above or from the left.",
            "First row: running sum from the left. First column: running sum from above. Everywhere else `grid[r][c] + min(dp[r-1][c], dp[r][c-1])`.",
            "One row of size `cols` is enough: `row[c] = grid[r][c] + min(row[c], row[c-1])`, where `row[c]` is still the value from above.",
          ],
          solution: `package main

import "fmt"

func minPathSum(grid [][]int) int {
	cols := len(grid[0])
	row := make([]int, cols)
	for r := range grid {
		for c := range cols {
			switch {
			case r == 0 && c == 0:
				row[c] = grid[0][0]
			case r == 0:
				row[c] = row[c-1] + grid[r][c]
			case c == 0:
				row[c] += grid[r][c]
			default:
				row[c] = grid[r][c] + min(row[c], row[c-1])
			}
		}
	}
	return row[cols-1]
}

func main() {
	fmt.Println(minPathSum([][]int{{1, 3, 1}, {1, 5, 1}, {4, 2, 1}}))
	fmt.Println(minPathSum([][]int{{1, 2, 3}, {4, 5, 6}}))
	fmt.Println(minPathSum([][]int{{5}}))
	fmt.Println(minPathSum([][]int{{1, 2, 5}}))
	fmt.Println(minPathSum([][]int{{1}, {9}, {1}}))
}`,
          explain: "Because movement is only right/down there are no cycles, so a single pass in row-major order computes each cell from finished neighbours: O(R·C) time, O(C) space. If you could move in all four directions this would become a shortest-path problem (Dijkstra), not DP.",
        },
        {
          id: "longest-common-subsequence",
          title: "Longest common subsequence",
          task: "Return the length of the longest subsequence that appears in both strings (characters in order, not necessarily contiguous).",
          leetcode: "longest-common-subsequence",
          starter: `package main

import "fmt"

func longestCommonSubsequence(a, b string) int {
	// TODO: dp[i][j] = LCS of a[:i] and b[:j].
	return 0
}

func main() {
	fmt.Println(longestCommonSubsequence("abcde", "ace"))
	fmt.Println(longestCommonSubsequence("abc", "abc"))
	fmt.Println(longestCommonSubsequence("abc", "def"))
	fmt.Println(longestCommonSubsequence("", "abc"))
	fmt.Println(longestCommonSubsequence("AGGTAB", "GXTXAYB"))
}`,
          expected: `3
3
0
0
4`,
          hints: [
            "State over two prefixes: `dp[i][j]` = LCS length of `a[:i]` and `b[:j]`. Row 0 and column 0 are 0 (an empty prefix shares nothing).",
            "If `a[i-1] == b[j-1]`, both last characters can be matched: `dp[i-1][j-1] + 1`. Otherwise drop one of them: `max(dp[i-1][j], dp[i][j-1])`.",
            "Allocate `(len(a)+1) × (len(b)+1)` and return `dp[len(a)][len(b)]`.",
          ],
          solution: `package main

import "fmt"

func longestCommonSubsequence(a, b string) int {
	m, n := len(a), len(b)
	dp := make([][]int, m+1)
	for i := range dp {
		dp[i] = make([]int, n+1)
	}
	for i := 1; i <= m; i++ {
		for j := 1; j <= n; j++ {
			if a[i-1] == b[j-1] {
				dp[i][j] = dp[i-1][j-1] + 1
			} else {
				dp[i][j] = max(dp[i-1][j], dp[i][j-1])
			}
		}
	}
	return dp[m][n]
}

func main() {
	fmt.Println(longestCommonSubsequence("abcde", "ace"))
	fmt.Println(longestCommonSubsequence("abc", "abc"))
	fmt.Println(longestCommonSubsequence("abc", "def"))
	fmt.Println(longestCommonSubsequence("", "abc"))
	fmt.Println(longestCommonSubsequence("AGGTAB", "GXTXAYB"))
}`,
          explain: "O(m·n) time and space, reducible to O(min(m, n)) with two rows. LCS is the engine behind `diff` and git's line diffs. To recover the subsequence itself, walk back from `dp[m][n]`: on a match go diagonally and record the character, otherwise move toward the larger neighbour.",
        },
        {
          id: "knapsack",
          title: "0/1 knapsack",
          task: "Each item has a weight and a value and can be taken at most once. Return the maximum total value with total weight at most `capacity`.",
          starter: `package main

import "fmt"

func knapsack(weights, values []int, capacity int) int {
	// TODO: dp[c] = best value with capacity c; loop capacity downwards for each item.
	return 0
}

func main() {
	fmt.Println(knapsack([]int{1, 3, 4, 5}, []int{1, 4, 5, 7}, 7))
	fmt.Println(knapsack([]int{1, 3, 4, 5}, []int{1, 4, 5, 7}, 0))
	fmt.Println(knapsack([]int{10}, []int{60}, 5))
	fmt.Println(knapsack([]int{1, 2, 3}, []int{6, 10, 12}, 5))
	fmt.Println(knapsack([]int{5, 4, 6, 3}, []int{10, 40, 30, 50}, 10))
}`,
          expected: `9
0
0
22
90`,
          hints: [
            "2D state: `dp[i][c]` = best value using the first i items with capacity c. Skip item i: `dp[i-1][c]`. Take it (if it fits): `dp[i-1][c-w] + v`.",
            "Row i only reads row i-1, so one slice `dp[c]` is enough, if you make sure `dp[c-w]` still holds the previous row's value.",
            "Loop c from `capacity` down to `w`. Going downwards means `dp[c-w]` has not been updated for this item yet, so each item is used at most once.",
          ],
          solution: `package main

import "fmt"

func knapsack(weights, values []int, capacity int) int {
	dp := make([]int, capacity+1) // dp[c] = best value with capacity c
	for i, w := range weights {
		for c := capacity; c >= w; c-- { // downwards: item i used at most once
			dp[c] = max(dp[c], dp[c-w]+values[i])
		}
	}
	return dp[capacity]
}

func main() {
	fmt.Println(knapsack([]int{1, 3, 4, 5}, []int{1, 4, 5, 7}, 7))
	fmt.Println(knapsack([]int{1, 3, 4, 5}, []int{1, 4, 5, 7}, 0))
	fmt.Println(knapsack([]int{10}, []int{60}, 5))
	fmt.Println(knapsack([]int{1, 2, 3}, []int{6, 10, 12}, 5))
	fmt.Println(knapsack([]int{5, 4, 6, 3}, []int{10, 40, 30, 50}, 10))
}`,
          explain: "O(n·W) time and O(W) space, where W is the capacity. That is pseudo-polynomial: fine for W in the thousands, hopeless for W = 10⁹ (the problem is NP-hard in general). Loop direction is the whole difference between 0/1 (downwards) and unbounded (upwards, like coin change). Interview problems that are secretly knapsack: Partition Equal Subset Sum, Target Sum, Last Stone Weight II.",
        },
        {
          id: "edit-distance",
          title: "Edit distance",
          task: "Return the minimum number of single-character inserts, deletes and replacements needed to turn `word1` into `word2`.",
          leetcode: "edit-distance",
          starter: `package main

import "fmt"

func minDistance(word1, word2 string) int {
	// TODO: dp[i][j] = edits to turn word1[:i] into word2[:j].
	return 0
}

func main() {
	fmt.Println(minDistance("horse", "ros"))
	fmt.Println(minDistance("intention", "execution"))
	fmt.Println(minDistance("", "abc"))
	fmt.Println(minDistance("same", "same"))
	fmt.Println(minDistance("kitten", "sitting"))
}`,
          expected: `3
5
3
0
3`,
          hints: [
            "State: `dp[i][j]` = edits to turn the first i characters of word1 into the first j of word2. Base cases: `dp[i][0] = i` (delete all), `dp[0][j] = j` (insert all).",
            "If the last characters match, no edit is needed: `dp[i-1][j-1]`.",
            "Otherwise 1 + the min of replace `dp[i-1][j-1]`, delete `dp[i-1][j]` and insert `dp[i][j-1]`.",
          ],
          solution: `package main

import "fmt"

func minDistance(word1, word2 string) int {
	m, n := len(word1), len(word2)
	dp := make([][]int, m+1)
	for i := range dp {
		dp[i] = make([]int, n+1)
		dp[i][0] = i
	}
	for j := range n + 1 {
		dp[0][j] = j
	}
	for i := 1; i <= m; i++ {
		for j := 1; j <= n; j++ {
			if word1[i-1] == word2[j-1] {
				dp[i][j] = dp[i-1][j-1]
				continue
			}
			replace := dp[i-1][j-1]
			remove := dp[i-1][j]
			insert := dp[i][j-1]
			dp[i][j] = 1 + min(replace, remove, insert)
		}
	}
	return dp[m][n]
}

func main() {
	fmt.Println(minDistance("horse", "ros"))
	fmt.Println(minDistance("intention", "execution"))
	fmt.Println(minDistance("", "abc"))
	fmt.Println(minDistance("same", "same"))
	fmt.Println(minDistance("kitten", "sitting"))
}`,
          explain: "Each of the three operations maps to one neighbour in the table, which is why the state definition matters so much. O(m·n) time and space, or O(n) with two rows. This is Levenshtein distance, used by spell checkers and fuzzy search; Go's built-in `min` takes any number of arguments, which keeps the transition readable.",
        },
      ],
      interview: [
        { q: "How do you reduce a 2D DP to O(n) space?", a: "If dp[i][j] only reads row i-1 (and the current row to the left), keep one or two rows. Be careful about overwrite order: iterate so that values you still need are not overwritten (left-to-right for up/left dependencies; right-to-left for the 0/1 knapsack), or keep the diagonal value in a temporary." },
        { q: "Why is 0/1 knapsack called pseudo-polynomial?", a: "Its O(n·W) time is polynomial in the numeric value of W, but W can be exponential in the number of bits used to write it. With huge capacities you switch to DP over values, meet-in-the-middle, or approximation." },
        { q: "How would you reconstruct the actual edit script, not just its length?", a: "Keep the full table and walk back from dp[m][n]: if characters match go diagonally; otherwise step to whichever neighbour (diagonal = replace, up = delete, left = insert) produced the value. Reverse the steps collected." },
      ],
    },
    {
      id: "greedy-intervals",
      title: "Greedy & intervals",
      summary: "Make the locally best choice when you can prove it is safe, and solve interval merging, scheduling and room allocation by sorting first.",
      minutes: 45,
      theory: [
        { type: "p", text: "A greedy algorithm builds the answer one step at a time, always taking the choice that looks best right now and never revisiting it. It is usually simpler and faster than DP, but only correct when a local choice can never block a better global answer." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "Intervals: \"merge\", \"overlapping\", \"meeting rooms\", \"minimum arrows\", \"remove the fewest to make non-overlapping\". Sort first, then sweep.",
          "\"Can you reach the end?\", \"minimum jumps\", \"gas station\": track the furthest reach or running balance.",
          "Scheduling by deadlines or end times, and \"assign cookies\"-style matching after sorting both sides.",
        ] },
        { type: "h", text: "Proving a greedy choice (the exchange argument)" },
        { type: "p", text: "Take any optimal solution that differs from the greedy one at the first choice. Show you can swap its choice for the greedy one without making it worse. Then the greedy choice is always safe. Example: for the most non-overlapping intervals, picking the one that ends earliest leaves the most room; any optimal schedule's first interval ends no earlier, so swapping it for the greedy pick keeps the schedule valid and the same size." },
        { type: "code", label: "sort + sweep (merge intervals)", code: "slices.SortFunc(intervals, func(a, b []int) int { return cmp.Compare(a[0], b[0]) })\nmerged := [][]int{intervals[0]}\nfor _, cur := range intervals[1:] {\n\tlast := merged[len(merged)-1]\n\tif cur[0] <= last[1] { // overlaps the last merged interval\n\t\tlast[1] = max(last[1], cur[1])\n\t} else {\n\t\tmerged = append(merged, cur)\n\t}\n}" },
        { type: "p", text: "Most interval solutions are O(n log n) for the sort plus O(n) for the sweep. Sort by start to merge or insert; sort by end to pick the maximum number of non-overlapping intervals; use a min-heap of end times (or sorted start and end arrays) to count concurrent intervals." },
        { type: "warn", text: "Decide whether touching intervals overlap. `[1,2]` and `[2,3]` overlap for merging (LeetCode merges them) but not for meetings (one ends as the other starts). The difference is `<` versus `<=` in one comparison, and getting it wrong fails exactly the edge-case tests." },
        { type: "tip", text: "If you cannot find a proof or a counterexample quickly, test the greedy idea on two or three tiny cases by hand. A counterexample means DP; a pattern that keeps holding is a hint the exchange argument will work." },
      ],
      example: {
        title: "Merge overlapping intervals",
        code: `package main

import (
	"cmp"
	"fmt"
	"slices"
)

func merge(intervals [][]int) [][]int {
	if len(intervals) == 0 {
		return nil
	}
	sorted := slices.Clone(intervals)
	slices.SortFunc(sorted, func(a, b []int) int { return cmp.Compare(a[0], b[0]) })
	merged := [][]int{{sorted[0][0], sorted[0][1]}}
	for _, cur := range sorted[1:] {
		last := merged[len(merged)-1]
		if cur[0] <= last[1] {
			last[1] = max(last[1], cur[1])
		} else {
			merged = append(merged, []int{cur[0], cur[1]})
		}
	}
	return merged
}

func main() {
	fmt.Println(merge([][]int{{1, 3}, {2, 6}, {8, 10}, {15, 18}}))
	fmt.Println(merge([][]int{{1, 4}, {4, 5}}))
	fmt.Println(merge([][]int{{1, 4}, {2, 3}}))
	fmt.Println(merge([][]int{{5, 7}, {1, 2}, {2, 4}}))
	fmt.Println(merge(nil))
}`,
        output: `[[1 6] [8 10] [15 18]]
[[1 5]]
[[1 4]]
[[1 4] [5 7]]
[]`,
        notes: [
          "`last` is a slice header pointing into `merged`, so `last[1] = ...` updates the stored interval in place.",
          "Copying each interval into a fresh `[]int` keeps the function from mutating the caller's data. `max` matters for the `[1,4]`, `[2,3]` case where the inner interval ends first.",
        ],
      },
      challenges: [
        {
          id: "jump-game",
          title: "Jump game",
          task: "`nums[i]` is the maximum jump length from index i. Starting at index 0, return whether you can reach the last index.",
          leetcode: "jump-game",
          starter: `package main

import "fmt"

func canJump(nums []int) bool {
	// TODO: track the furthest index reachable so far.
	return false
}

func main() {
	cases := [][]int{
		{2, 3, 1, 1, 4},
		{3, 2, 1, 0, 4},
		{0},
		{2, 0, 0},
		{1, 0, 1},
	}
	for _, c := range cases {
		fmt.Println(canJump(c))
	}
}`,
          expected: `true
false
true
true
false`,
          hints: [
            "You don't need to know which jumps to make, only how far you could possibly get.",
            "Walk left to right keeping `reach`, the furthest index reachable. If `i > reach`, you are stuck.",
            "Otherwise update `reach = max(reach, i + nums[i])`, and return true as soon as `reach >= len(nums)-1`.",
          ],
          solution: `package main

import "fmt"

func canJump(nums []int) bool {
	reach := 0
	for i, jump := range nums {
		if i > reach {
			return false // this index can't be reached
		}
		reach = max(reach, i+jump)
		if reach >= len(nums)-1 {
			return true
		}
	}
	return true
}

func main() {
	cases := [][]int{
		{2, 3, 1, 1, 4},
		{3, 2, 1, 0, 4},
		{0},
		{2, 0, 0},
		{1, 0, 1},
	}
	for _, c := range cases {
		fmt.Println(canJump(c))
	}
}`,
          explain: "Every index up to `reach` is reachable (you can always jump shorter), so the set of reachable indexes is a prefix, and one number describes it. O(n) time, O(1) space, versus O(n²) for the DP \"can I reach i\". Jump Game II (fewest jumps) uses the same idea level by level, like a BFS over ranges.",
        },
        {
          id: "non-overlapping-intervals",
          title: "Non-overlapping intervals",
          task: "Return the minimum number of intervals to remove so the rest do not overlap. Intervals that only touch (`[1,2]` and `[2,3]`) do not overlap.",
          leetcode: "non-overlapping-intervals",
          starter: `package main

import (
	"cmp"
	"fmt"
	"slices"
)

func eraseOverlapIntervals(intervals [][]int) int {
	// TODO: sort by end, keep every interval that starts at or after the last kept end.
	_ = slices.SortFunc[[][]int]
	_ = cmp.Compare[int]
	return 0
}

func main() {
	fmt.Println(eraseOverlapIntervals([][]int{{1, 2}, {2, 3}, {3, 4}, {1, 3}}))
	fmt.Println(eraseOverlapIntervals([][]int{{1, 2}, {1, 2}, {1, 2}}))
	fmt.Println(eraseOverlapIntervals([][]int{{1, 2}, {2, 3}}))
	fmt.Println(eraseOverlapIntervals([][]int{{1, 100}, {11, 22}, {1, 11}, {2, 12}}))
	fmt.Println(eraseOverlapIntervals([][]int{}))
}`,
          expected: `1
2
0
2
0`,
          hints: [
            "Removing the fewest is the same as keeping the most. Keeping the most non-overlapping intervals is classic activity selection.",
            "Greedy choice: among intervals compatible with what you kept, keep the one that ends earliest, since it leaves the most room for the rest. So sort by end.",
            "Sweep with `end` = end of the last kept interval (start at `math.MinInt`, or keep the first). If `start >= end`, keep it and move `end`; otherwise count a removal.",
          ],
          solution: `package main

import (
	"cmp"
	"fmt"
	"slices"
)

func eraseOverlapIntervals(intervals [][]int) int {
	if len(intervals) == 0 {
		return 0
	}
	sorted := slices.Clone(intervals)
	slices.SortFunc(sorted, func(a, b []int) int { return cmp.Compare(a[1], b[1]) })
	removed := 0
	end := sorted[0][1]
	for _, iv := range sorted[1:] {
		if iv[0] >= end {
			end = iv[1] // compatible: keep it
		} else {
			removed++ // overlaps something we kept, which ends no later
		}
	}
	return removed
}

func main() {
	fmt.Println(eraseOverlapIntervals([][]int{{1, 2}, {2, 3}, {3, 4}, {1, 3}}))
	fmt.Println(eraseOverlapIntervals([][]int{{1, 2}, {1, 2}, {1, 2}}))
	fmt.Println(eraseOverlapIntervals([][]int{{1, 2}, {2, 3}}))
	fmt.Println(eraseOverlapIntervals([][]int{{1, 100}, {11, 22}, {1, 11}, {2, 12}}))
	fmt.Println(eraseOverlapIntervals([][]int{}))
}`,
          explain: "Exchange argument: an optimal set's first interval ends no earlier than the greedy pick, so swapping it for the greedy pick keeps the set valid. Repeat for the rest. Sorting by start instead fails on case 4, where `[1,100]` would be kept and block everything. O(n log n) time, O(n) for the cloned slice. Minimum Arrows to Burst Balloons is the same algorithm.",
        },
        {
          id: "meeting-rooms-ii",
          title: "Meeting rooms II",
          task: "Given meeting intervals `[start, end)`, return the minimum number of rooms needed so no two meetings in the same room overlap. A meeting ending at t frees its room for one starting at t.",
          leetcode: "meeting-rooms-ii",
          starter: `package main

import (
	"fmt"
	"slices"
)

func minMeetingRooms(intervals [][]int) int {
	// TODO: sort starts and ends separately and sweep, or use a min-heap of end times.
	_ = slices.Sort[[]int]
	return 0
}

func main() {
	fmt.Println(minMeetingRooms([][]int{{0, 30}, {5, 10}, {15, 20}}))
	fmt.Println(minMeetingRooms([][]int{{7, 10}, {2, 4}}))
	fmt.Println(minMeetingRooms([][]int{}))
	fmt.Println(minMeetingRooms([][]int{{1, 5}, {2, 6}, {3, 7}, {5, 8}}))
	fmt.Println(minMeetingRooms([][]int{{1, 10}, {2, 3}, {3, 4}, {4, 5}}))
}`,
          expected: `2
1
0
3
2`,
          hints: [
            "The answer is the maximum number of meetings in progress at any moment.",
            "Sweep line: put all start times in one sorted slice and all end times in another. Walk the starts; before counting a start, release every meeting whose end is `<=` that start.",
            "Track `rooms` in use and the max seen. (Equivalent: a min-heap of end times; pop the earliest end if it is `<=` the new start, then push the new end; the answer is the heap's size at the end.)",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func minMeetingRooms(intervals [][]int) int {
	starts := make([]int, len(intervals))
	ends := make([]int, len(intervals))
	for i, iv := range intervals {
		starts[i], ends[i] = iv[0], iv[1]
	}
	slices.Sort(starts)
	slices.Sort(ends)

	rooms, most, e := 0, 0, 0
	for _, s := range starts {
		for e < len(ends) && ends[e] <= s {
			rooms-- // a meeting finished before this one starts
			e++
		}
		rooms++
		most = max(most, rooms)
	}
	return most
}

func main() {
	fmt.Println(minMeetingRooms([][]int{{0, 30}, {5, 10}, {15, 20}}))
	fmt.Println(minMeetingRooms([][]int{{7, 10}, {2, 4}}))
	fmt.Println(minMeetingRooms([][]int{}))
	fmt.Println(minMeetingRooms([][]int{{1, 5}, {2, 6}, {3, 7}, {5, 8}}))
	fmt.Println(minMeetingRooms([][]int{{1, 10}, {2, 3}, {3, 4}, {4, 5}}))
}`,
          explain: "Which meeting ends does not matter for counting, only how many have ended, so starts and ends can be sorted independently. `<=` makes back-to-back meetings share a room (case 4: the 5-8 meeting reuses the room freed at 5). O(n log n) time, O(n) space. The heap version is the same complexity and also tells you which room to assign; this is a top-10 interview question at companies with any calendar product.",
        },
      ],
      interview: [
        { q: "How do you convince an interviewer a greedy algorithm is correct?", a: "With an exchange argument: take any optimal solution, show that replacing its first differing choice with the greedy choice does not make it worse, and induct. Or show the greedy stays ahead: after every step its partial solution is at least as good as any other's." },
        { q: "Why sort by end time for maximum non-overlapping intervals but by start time for merging?", a: "Merging needs neighbours that might overlap to be adjacent, which sorting by start guarantees. Selection wants to leave as much room as possible for later intervals, and the interval that ends first does that." },
        { q: "Meeting rooms II: heap or two sorted arrays?", a: "Both are O(n log n). Two sorted arrays is shorter and uses plain slices; the heap processes meetings in start order and tracks which room frees first, which you need if you must assign rooms or handle meetings arriving online." },
      ],
    },
    {
      id: "bit-manipulation",
      title: "Bit manipulation",
      summary: "Use Go's bitwise operators and math/bits for XOR tricks, bit counting, powers of two and enumerating subsets as bitmasks.",
      minutes: 40,
      theory: [
        { type: "p", text: "Integers are bit strings, and operating on all bits at once is a single CPU instruction. Bit tricks give O(1) space answers to problems that look like they need a map, and bitmasks represent small sets compactly: bit i set means element i is in the set." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"Every element appears twice except one\": XOR cancels pairs.",
          "\"Without extra space\", \"power of two\", \"count set bits\", \"Hamming distance\".",
          "Subsets of a small set (n ≤ 20): iterate masks 0..2ⁿ-1. Also bitmask DP and N-Queens speed-ups.",
        ] },
        { type: "h", text: "Go's operators" },
        { type: "list", items: [
          "`a & b` AND, `a | b` OR, `a ^ b` XOR, `^a` bitwise NOT (unary), `a &^ b` AND NOT (clear the bits of b in a, Go-specific).",
          "`x << k` shift left (multiply by 2ᵏ), `x >> k` shift right (arithmetic for signed ints, logical for unsigned).",
          "`x & 1` odd test, `x & (x-1)` clears the lowest set bit, `x & -x` isolates it, `1 << i` is the mask for bit i, `x>>i & 1` reads bit i.",
          "`math/bits`: `OnesCount`, `TrailingZeros`, `LeadingZeros`, `Len` (bit length), `Reverse`, `RotateLeft`, all compiled to single instructions where the CPU has them.",
        ] },
        { type: "code", label: "XOR identities", code: "x ^ x == 0   // a pair cancels\nx ^ 0 == x   // zero is the identity\n// XOR is commutative and associative, so order doesn't matter:\n// 4 ^ 1 ^ 2 ^ 1 ^ 2 == 4 ^ (1 ^ 1) ^ (2 ^ 2) == 4" },
        { type: "warn", text: "Operator precedence in Go differs from C: `<<`, `>>`, `&` and `&^` bind like `*`, and `|`, `^` like `+`, all tighter than `==`. So `x&1 == 0` parses as `(x&1) == 0`, the opposite of C. Also, shifting a signed negative number right keeps the sign bit; use `uint` when you want zeros shifted in." },
        { type: "tip", text: "Format with `%b` (binary) and a width like `%08b` to see what is happening; printing masks is the fastest way to debug bit code." },
      ],
      example: {
        title: "Operators, tricks and math/bits",
        code: `package main

import (
	"fmt"
	"math/bits"
)

func main() {
	a, b := 12, 10 // 1100, 1010
	fmt.Printf("a     = %04b\\n", a)
	fmt.Printf("b     = %04b\\n", b)
	fmt.Printf("a & b = %04b\\n", a&b)
	fmt.Printf("a | b = %04b\\n", a|b)
	fmt.Printf("a ^ b = %04b\\n", a^b)
	fmt.Printf("a &^ b= %04b\\n", a&^b)
	fmt.Printf("a << 1= %05b (%d)\\n", a<<1, a<<1)
	fmt.Printf("a >> 2= %04b (%d)\\n", a>>2, a>>2)

	x := 40 // 101000
	fmt.Printf("x=%b  x&(x-1)=%b  x&-x=%b\\n", x, x&(x-1), x&-x)
	fmt.Println("bit 3 set?", x>>3&1 == 1, " set bit 0:", x|1<<0, " clear bit 5:", x&^(1<<5))

	u := uint(x)
	fmt.Println("OnesCount:", bits.OnesCount(u), "TrailingZeros:", bits.TrailingZeros(u), "Len:", bits.Len(u))
	var small uint8 = 255
	small++ // wraps around
	neg := -8
	fmt.Println("-8 >> 1 =", neg>>1, " uint8 255+1 =", small)
}`,
        output: `a     = 1100
b     = 1010
a & b = 1000
a | b = 1110
a ^ b = 0110
a &^ b= 0100
a << 1= 11000 (24)
a >> 2= 0011 (3)
x=101000  x&(x-1)=100000  x&-x=1000
bit 3 set? true  set bit 0: 41  clear bit 5: 8
OnesCount: 2 TrailingZeros: 3 Len: 6
-8 >> 1 = -4  uint8 255+1 = 0`,
        notes: [
          "`x&(x-1)` drops the lowest set bit (101000 → 100000); `x&-x` keeps only it (1000), because `-x` is `^x + 1` in two's complement.",
          "`x>>3&1 == 1` needs no parentheses in Go thanks to its precedence rules.",
          "Unsigned arithmetic wraps around: `uint8` 255 + 1 is 0. Signed right shift keeps the sign, so -8 >> 1 is -4.",
        ],
      },
      challenges: [
        {
          id: "power-of-two",
          title: "Power of two",
          task: "Return whether `n` is a power of two, in O(1) and without loops.",
          leetcode: "power-of-two",
          starter: `package main

import "fmt"

func isPowerOfTwo(n int) bool {
	// TODO: a power of two has exactly one set bit.
	return false
}

func main() {
	for _, n := range []int{1, 16, 3, 0, -16, 1 << 40, 6} {
		fmt.Println(n, isPowerOfTwo(n))
	}
}`,
          expected: `1 true
16 true
3 false
0 false
-16 false
1099511627776 true
6 false`,
          hints: [
            "In binary a power of two is a single 1 followed by zeros.",
            "`n & (n-1)` clears the lowest set bit, so it is 0 exactly when n had a single set bit.",
            "Guard the edge cases: 0 has no set bits and negative numbers are never powers of two, so require `n > 0`.",
          ],
          solution: `package main

import "fmt"

func isPowerOfTwo(n int) bool {
	return n > 0 && n&(n-1) == 0
}

func main() {
	for _, n := range []int{1, 16, 3, 0, -16, 1 << 40, 6} {
		fmt.Println(n, isPowerOfTwo(n))
	}
}`,
          explain: "O(1) time and space. `bits.OnesCount(uint(n)) == 1` (with `n > 0`) says the same thing more readably. Without the `n > 0` guard, 0 would pass (0 & -1 == 0), and so would `math.MinInt`, whose only set bit is the sign bit.",
        },
        {
          id: "single-number",
          title: "Single number",
          task: "Every element appears exactly twice except one, which appears once. Return it in O(n) time and O(1) extra space.",
          leetcode: "single-number",
          starter: `package main

import "fmt"

func singleNumber(nums []int) int {
	// TODO: XOR everything together.
	return -1
}

func main() {
	cases := [][]int{
		{2, 2, 1},
		{4, 1, 2, 1, 2},
		{1},
		{-3, 7, -3},
		{0, 5, 5},
	}
	for _, c := range cases {
		fmt.Println(singleNumber(c))
	}
}`,
          expected: `1
4
1
7
0`,
          hints: [
            "A hash set works but uses O(n) space. Look for an operation where a value combined with itself vanishes.",
            "`x ^ x == 0` and `x ^ 0 == x`, and XOR is order-independent.",
            "Start with 0 and XOR every number into it; all the pairs cancel, leaving the single one.",
          ],
          solution: `package main

import "fmt"

func singleNumber(nums []int) int {
	acc := 0
	for _, n := range nums {
		acc ^= n
	}
	return acc
}

func main() {
	cases := [][]int{
		{2, 2, 1},
		{4, 1, 2, 1, 2},
		{1},
		{-3, 7, -3},
		{0, 5, 5},
	}
	for _, c := range cases {
		fmt.Println(singleNumber(c))
	}
}`,
          explain: "O(n) time, O(1) space, and it works for negatives because XOR treats the two's-complement bits uniformly. Follow-ups: if every other number appears three times, count each bit position modulo 3; if two numbers appear once, XOR everything, then split the numbers by any set bit of that result (`x & -x`) and XOR each group.",
        },
        {
          id: "counting-bits",
          title: "Counting bits",
          task: "Return a slice `ans` of length n+1 where `ans[i]` is the number of 1 bits in i, in O(n) total, reusing earlier answers rather than counting each number from scratch.",
          leetcode: "counting-bits",
          starter: `package main

import "fmt"

func countBits(n int) []int {
	// TODO: ans[i] = ans[i>>1] + i&1.
	return make([]int, n+1)
}

func main() {
	for _, n := range []int{0, 2, 5, 16} {
		fmt.Println(countBits(n))
	}
}`,
          expected: `[0]
[0 1 1]
[0 1 1 2 1 2]
[0 1 1 2 1 2 2 3 1 2 2 3 2 3 3 4 1]`,
          hints: [
            "This is DP on bits: `i` has the same bits as `i >> 1` plus possibly its lowest bit.",
            "`ans[i] = ans[i>>1] + i&1`. Since `i>>1 < i`, that entry is already filled.",
            "Another recurrence: `ans[i] = ans[i&(i-1)] + 1`, removing the lowest set bit.",
          ],
          solution: `package main

import "fmt"

func countBits(n int) []int {
	ans := make([]int, n+1)
	for i := 1; i <= n; i++ {
		ans[i] = ans[i>>1] + i&1
	}
	return ans
}

func main() {
	for _, n := range []int{0, 2, 5, 16} {
		fmt.Println(countBits(n))
	}
}`,
          explain: "O(n) time and O(1) extra space besides the output. Note precedence again: `ans[i>>1] + i&1` is `ans[i>>1] + (i&1)` in Go because `&` binds tighter than `+`; in C you would need parentheses. Calling `bits.OnesCount` for each i is also O(n) on hardware with a popcount instruction, and an interviewer will often accept it after you show the DP.",
        },
        {
          id: "subsets-bitmask",
          title: "Subsets via bitmask",
          task: "Return all subsets of `nums` (distinct values) without recursion: each integer mask from 0 to 2ⁿ-1 selects the elements whose bit is set. Keep elements in their original order inside each subset; `main` sorts the outer list.",
          leetcode: "subsets",
          starter: `package main

import (
	"fmt"
	"slices"
)

func subsets(nums []int) [][]int {
	// TODO: for mask in 0..1<<n - 1, include nums[i] when bit i of mask is set.
	return nil
}

func main() {
	for _, nums := range [][]int{{1, 2, 3}, {0}, {5, 9}} {
		got := subsets(nums)
		slices.SortFunc(got, slices.Compare[[]int])
		fmt.Println(got)
	}
	fmt.Println(len(subsets([]int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12})), "subsets of 12")
}`,
          expected: `[[] [1] [1 2] [1 2 3] [1 3] [2] [2 3] [3]]
[[] [0]]
[[] [5] [5 9] [9]]
4096 subsets of 12`,
          hints: [
            "There are 2ⁿ subsets and 2ⁿ integers from 0 to 2ⁿ-1. Read each integer's bits as \"include element i?\".",
            "Outer loop `for mask := range 1 << n`; inner loop over i, testing `mask>>i&1 == 1`.",
            "Pre-size each subset with `make([]int, 0, bits.OnesCount(uint(mask)))` if you want to avoid reallocations (needs `math/bits`).",
          ],
          solution: `package main

import (
	"fmt"
	"math/bits"
	"slices"
)

func subsets(nums []int) [][]int {
	n := len(nums)
	all := make([][]int, 0, 1<<n)
	for mask := range 1 << n {
		subset := make([]int, 0, bits.OnesCount(uint(mask)))
		for i := range n {
			if mask>>i&1 == 1 {
				subset = append(subset, nums[i])
			}
		}
		all = append(all, subset)
	}
	return all
}

func main() {
	for _, nums := range [][]int{{1, 2, 3}, {0}, {5, 9}} {
		got := subsets(nums)
		slices.SortFunc(got, slices.Compare[[]int])
		fmt.Println(got)
	}
	fmt.Println(len(subsets([]int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12})), "subsets of 12")
}`,
          explain: "Same O(n·2ⁿ) as the backtracking version but iterative, which is easy to parallelise or to stop early. It needs n < 63 for an `int` mask, which is fine because 2ⁿ outputs would never fit in memory anyway. Bitmasks as sets are the basis of bitmask DP (Travelling Salesman in O(n²·2ⁿ), assigning tasks to workers), a common \"expert\" follow-up.",
        },
      ],
      interview: [
        { q: "What does `&^` do in Go?", a: "AND NOT (bit clear): `a &^ b` keeps the bits of a that are not set in b, equivalent to `a & ^b`. It is handy for clearing flags: `perms &^= Write`." },
        { q: "How do you count set bits efficiently?", a: "In Go, bits.OnesCount, which compiles to the POPCNT instruction on modern CPUs. By hand, Kernighan's loop `for x != 0 { x &= x - 1; count++ }` runs once per set bit. For all numbers 0..n, the DP ans[i] = ans[i>>1] + i&1." },
        { q: "Find the single number when every other number appears three times.", a: "For each of the 64 bit positions, sum that bit over all numbers modulo 3; the remainder is the single number's bit. O(64·n) time, O(1) space. A cleverer version tracks `ones` and `twos` masks with XOR and AND to do it in one pass." },
      ],
    },
  ],
};

export default level;
