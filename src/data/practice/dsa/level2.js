// DSA · Level 2 — Core patterns. Schema: see src/data/practice/index.js.
const level = {
  id: "patterns",
  title: "Core patterns",
  summary: "Two pointers, sliding windows, prefix sums and binary search: the patterns behind most array and string questions.",
  lessons: [
    {
      id: "two-pointers",
      title: "Two pointers",
      summary: "Walk inward from both ends, or run a fast and a slow pointer, to replace nested loops with one pass.",
      minutes: 45,
      theory: [
        { type: "p", text: "Two pointers replaces a nested loop over pairs with a single coordinated pass. Two indices move through the data, and each step throws away possibilities you have proved cannot be the answer. It turns many O(n²) brute forces into O(n)." },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "The input is **sorted** (or sorting it does not break the problem) and you need a pair/triple with a given sum.",
          "Palindromes, reversing, or comparing the start of something with its end.",
          "\"In place\", \"remove duplicates\", \"O(1) extra space\" on an array: a fast reader and a slow writer.",
          "Maximise or minimise something defined by a left and a right boundary (container with most water).",
        ] },
        { type: "h", text: "Opposite ends template" },
        { type: "code", label: "Pair sum in a sorted slice", code: `lo, hi := 0, len(nums)-1
for lo < hi {
	sum := nums[lo] + nums[hi]
	switch {
	case sum == target:
		return lo, hi
	case sum < target:
		lo++ // need bigger: only moving lo right can help
	default:
		hi-- // need smaller: only moving hi left can help
	}
}` },
        { type: "p", text: "Why it is safe: if `nums[lo] + nums[hi]` is too small, then `nums[lo]` plus *any* element left of `hi` is even smaller, so `lo` can never be part of the answer. Each move discards a whole row of pairs." },
        { type: "h", text: "Fast/slow (same direction) template" },
        { type: "p", text: "`fast` scans every element; `slow` marks where the next kept element goes. It is the read/write pointer from the arrays lesson, used for dedup on sorted input: keep `nums[fast]` when it differs from the last kept value `nums[slow-1]`." },
        { type: "h", text: "k-Sum" },
        { type: "p", text: "3Sum is \"fix one element, then two-pointer the rest\": sort, loop `i`, and run the pair-sum template on `nums[i+1:]` for `-nums[i]`. That is O(n²) instead of O(n³). Skip equal neighbours at both levels to avoid duplicate triplets." },
        { type: "warn", text: "Off-by-one traps: use `lo < hi` (not `<=`) so an element is not paired with itself, and when skipping duplicates check bounds first: `for lo < hi && nums[lo] == nums[lo-1]`." },
      ],
      example: {
        title: "Two sum on a sorted array (1-indexed)",
        code: `package main

import "fmt"

// twoSumSorted returns 1-based positions of the pair adding to target.
func twoSumSorted(numbers []int, target int) []int {
	lo, hi := 0, len(numbers)-1
	for lo < hi {
		sum := numbers[lo] + numbers[hi]
		switch {
		case sum == target:
			return []int{lo + 1, hi + 1}
		case sum < target:
			lo++
		default:
			hi--
		}
	}
	return nil
}

func main() {
	fmt.Println(twoSumSorted([]int{2, 7, 11, 15}, 9))
	fmt.Println(twoSumSorted([]int{2, 3, 4}, 6))
	fmt.Println(twoSumSorted([]int{-1, 0}, -1))
	fmt.Println(twoSumSorted([]int{1, 2, 3}, 10))
}`,
        output: `[1 2]
[1 3]
[1 2]
[]`,
        notes: [
          "O(n) time and O(1) space, versus O(n) space for the hash-map two-sum. Sorted input is what makes this possible.",
          "The function returns `nil` when there is no pair; `fmt.Println` prints a nil slice as `[]`.",
        ],
      },
      challenges: [
        {
          id: "valid-palindrome",
          title: "Valid palindrome",
          task: "Return true if `s` is a palindrome after lower-casing and ignoring everything that is not an ASCII letter or digit. Do it with two pointers and O(1) extra space (no cleaned copy).",
          starter: `package main

import "fmt"

func isPalindrome(s string) bool {
	// TODO
	return false
}

func main() {
	for _, s := range []string{"A man, a plan, a canal: Panama", "race a car", " ", "", "0P", "No 'x' in Nixon"} {
		fmt.Println(isPalindrome(s))
	}
}`,
          expected: `true
false
true
true
false
true`,
          hints: [
            "Pointers at both ends. Before comparing, advance each past characters you must ignore.",
            "Write a helper `isAlnum(c byte) bool` and `lower(c byte) byte` (add `'a' - 'A'` to upper-case letters).",
            "Keep every inner skip loop guarded by `i < j` so it cannot run past the other pointer.",
          ],
          solution: `package main

import "fmt"

func isAlnum(c byte) bool {
	return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
}

func lower(c byte) byte {
	if c >= 'A' && c <= 'Z' {
		return c + 'a' - 'A'
	}
	return c
}

func isPalindrome(s string) bool {
	i, j := 0, len(s)-1
	for i < j {
		for i < j && !isAlnum(s[i]) {
			i++
		}
		for i < j && !isAlnum(s[j]) {
			j--
		}
		if lower(s[i]) != lower(s[j]) {
			return false
		}
		i++
		j--
	}
	return true
}

func main() {
	for _, s := range []string{"A man, a plan, a canal: Panama", "race a car", " ", "", "0P", "No 'x' in Nixon"} {
		fmt.Println(isPalindrome(s))
	}
}`,
          explain: "O(n) time, O(1) space. Each character is passed by exactly one pointer. `\"0P\"` is the classic trap: if you lower-case by subtracting blindly, or treat digits as letters, `0` and `p` can wrongly match.",
          leetcode: "valid-palindrome",
        },
        {
          id: "remove-duplicates-sorted",
          title: "Remove duplicates from sorted array",
          task: "`nums` is sorted. Remove duplicates in place so each value appears once, and return the number of unique values `k`. The first `k` elements must be the unique values in order.",
          starter: `package main

import "fmt"

func removeDuplicates(nums []int) int {
	// TODO
	return 0
}

func main() {
	for _, nums := range [][]int{{1, 1, 2}, {0, 0, 1, 1, 1, 2, 2, 3, 3, 4}, {5}, {2, 2, 2}, {}} {
		k := removeDuplicates(nums)
		fmt.Println(k, nums[:k])
	}
}`,
          expected: `2 [1 2]
5 [0 1 2 3 4]
1 [5]
1 [2]
0 []`,
          hints: [
            "Fast/slow pointers: `slow` is the length of the unique prefix built so far.",
            "Because the slice is sorted, a value is new exactly when it differs from the last kept one, `nums[slow-1]`.",
            "Start `slow` at 1 (the first element is always kept) and guard the empty slice.",
          ],
          solution: `package main

import "fmt"

func removeDuplicates(nums []int) int {
	if len(nums) == 0 {
		return 0
	}
	slow := 1
	for fast := 1; fast < len(nums); fast++ {
		if nums[fast] != nums[slow-1] {
			nums[slow] = nums[fast]
			slow++
		}
	}
	return slow
}

func main() {
	for _, nums := range [][]int{{1, 1, 2}, {0, 0, 1, 1, 1, 2, 2, 3, 3, 4}, {5}, {2, 2, 2}, {}} {
		k := removeDuplicates(nums)
		fmt.Println(k, nums[:k])
	}
}`,
          explain: "O(n) time, O(1) space. Comparing with `nums[slow-1]` (the last *kept* value) generalises nicely: comparing with `nums[slow-2]` gives \"allow at most two of each\", a common follow-up.",
          leetcode: "remove-duplicates-from-sorted-array",
        },
        {
          id: "container-most-water",
          title: "Container with most water",
          task: "`height[i]` is a vertical line at position `i`. Pick two lines that, with the x-axis, hold the most water; return that area `min(h[i], h[j]) * (j - i)`. Fewer than two lines hold 0.",
          starter: `package main

import "fmt"

func maxArea(height []int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(maxArea([]int{1, 8, 6, 2, 5, 4, 8, 3, 7}))
	fmt.Println(maxArea([]int{1, 1}))
	fmt.Println(maxArea([]int{4, 3, 2, 1, 4}))
	fmt.Println(maxArea([]int{1, 2, 1}))
	fmt.Println(maxArea([]int{5}))
	fmt.Println(maxArea([]int{}))
}`,
          expected: `49
1
16
2
0
0`,
          hints: [
            "Start with the widest container: `lo = 0`, `hi = len-1`.",
            "The area is limited by the shorter line. Moving the taller line inward can only shrink the width without raising the limit.",
            "So always move the pointer at the shorter line, recording the best area at every step.",
          ],
          solution: `package main

import "fmt"

func maxArea(height []int) int {
	best := 0
	lo, hi := 0, len(height)-1
	for lo < hi {
		area := min(height[lo], height[hi]) * (hi - lo)
		best = max(best, area)
		if height[lo] < height[hi] {
			lo++
		} else {
			hi--
		}
	}
	return best
}

func main() {
	fmt.Println(maxArea([]int{1, 8, 6, 2, 5, 4, 8, 3, 7}))
	fmt.Println(maxArea([]int{1, 1}))
	fmt.Println(maxArea([]int{4, 3, 2, 1, 4}))
	fmt.Println(maxArea([]int{1, 2, 1}))
	fmt.Println(maxArea([]int{5}))
	fmt.Println(maxArea([]int{}))
}`,
          explain: "O(n) time, O(1) space. Be ready to justify the greedy move: every container using the shorter line with any narrower partner is no better than the one just measured, so that line can be discarded for good.",
          leetcode: "container-with-most-water",
        },
        {
          id: "three-sum",
          title: "3Sum",
          task: "Return every unique triplet `[a, b, c]` from `nums` with `a + b + c == 0`. Each triplet should be in ascending order and the list sorted; no duplicate triplets.",
          starter: `package main

import (
	"fmt"
	"slices"
)

func threeSum(nums []int) [][]int {
	slices.Sort(nums)
	// TODO
	return nil
}

func main() {
	fmt.Println(threeSum([]int{-1, 0, 1, 2, -1, -4}))
	fmt.Println(threeSum([]int{0, 1, 1}))
	fmt.Println(threeSum([]int{0, 0, 0, 0}))
	fmt.Println(threeSum([]int{-2, 0, 1, 1, 2}))
	fmt.Println(threeSum([]int{}))
}`,
          expected: `[[-1 -1 2] [-1 0 1]]
[]
[[0 0 0]]
[[-2 0 2] [-2 1 1]]
[]`,
          hints: [
            "Sorted already. Fix `nums[i]` and look for a pair in `nums[i+1:]` summing to `-nums[i]` with the opposite-ends template.",
            "Skip `i` when `nums[i] == nums[i-1]`; that start was already tried.",
            "After recording a triplet, move both pointers and skip over equal values: `for lo < hi && nums[lo] == nums[lo-1] { lo++ }`.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func threeSum(nums []int) [][]int {
	slices.Sort(nums)
	var out [][]int
	for i := 0; i+2 < len(nums); i++ {
		if i > 0 && nums[i] == nums[i-1] {
			continue
		}
		lo, hi := i+1, len(nums)-1
		for lo < hi {
			sum := nums[i] + nums[lo] + nums[hi]
			switch {
			case sum < 0:
				lo++
			case sum > 0:
				hi--
			default:
				out = append(out, []int{nums[i], nums[lo], nums[hi]})
				lo++
				hi--
				for lo < hi && nums[lo] == nums[lo-1] {
					lo++
				}
			}
		}
	}
	return out
}

func main() {
	fmt.Println(threeSum([]int{-1, 0, 1, 2, -1, -4}))
	fmt.Println(threeSum([]int{0, 1, 1}))
	fmt.Println(threeSum([]int{0, 0, 0, 0}))
	fmt.Println(threeSum([]int{-2, 0, 1, 1, 2}))
	fmt.Println(threeSum([]int{}))
}`,
          explain: "O(n²) time (n starts × an O(n) two-pointer scan), O(1) extra space besides the output and the sort. Sorting is what makes both the two-pointer scan and duplicate skipping possible. An early `break` when `nums[i] > 0` is a nice optimisation to mention.",
          leetcode: "3sum",
        },
      ],
      interview: [
        { q: "Why does two pointers need sorted input for pair sums?", a: "Sorting gives monotonicity: moving lo right can only increase the sum and moving hi left can only decrease it. That is what lets each comparison safely discard a pointer. On unsorted input you would use a hash map instead." },
        { q: "How do you extend 3Sum to 4Sum?", a: "Add another outer loop: fix two elements and two-pointer the rest, giving O(n³). In general k-Sum is k-2 nested loops plus a two-pointer scan, with duplicate skipping at every level." },
      ],
    },
    {
      id: "sliding-window",
      title: "Sliding window",
      summary: "Fixed and variable windows over contiguous subarrays and substrings, maintained in O(1) per step.",
      minutes: 50,
      theory: [
        { type: "p", text: "A sliding window is a contiguous range `[left, right]` that moves across the input. Instead of recomputing each subarray from scratch (O(n·k) or O(n²)), you update the window's state as one element enters on the right and one leaves on the left." },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "The problem asks about a **contiguous** subarray or substring.",
          "\"Longest / shortest / maximum / minimum … such that …\" with a condition you can maintain incrementally (sum, counts, distinct characters).",
          "\"Every window of size k\" → fixed window.",
          "All numbers are non-negative (for sum conditions): growing the window only increases the sum, so shrinking is well defined.",
        ] },
        { type: "h", text: "Fixed-size window" },
        { type: "code", label: "Fixed window of size k", code: `sum := 0
for right := 0; right < len(nums); right++ {
	sum += nums[right]              // element enters
	if right >= k {
		sum -= nums[right-k]        // element leaves
	}
	if right >= k-1 {
		best = max(best, sum)       // window [right-k+1, right] is full
	}
}` },
        { type: "h", text: "Variable-size window" },
        { type: "p", text: "Expand `right` every step. While the window breaks the rule (or, for \"shortest\" problems, while it still satisfies it), shrink from `left`. Record the answer at the point where the window is valid." },
        { type: "code", label: "Variable window", code: `left := 0
for right := 0; right < len(s); right++ {
	add(s[right])
	for windowInvalid() {
		remove(s[left])
		left++
	}
	best = max(best, right-left+1)
}` },
        { type: "p", text: "Complexity: O(n) time, because `left` and `right` each move at most `n` times in total, even though there is a nested loop. Space is whatever the window state needs: O(1) for a sum, O(alphabet) for counts." },
        { type: "warn", text: "The variable window relies on monotonicity. With negative numbers, \"shrink while sum ≥ target\" is no longer valid (removing a negative increases the sum). Those problems need prefix sums + a hash map instead (next lesson)." },
        { type: "tip", text: "For \"is some permutation of p inside s\", use a fixed window of `len(p)` with a `[26]int` count for each, and compare the arrays with `==` at every step." },
      ],
      example: {
        title: "Maximum sum of any k consecutive elements",
        code: `package main

import "fmt"

func maxSumWindow(nums []int, k int) int {
	if k <= 0 || k > len(nums) {
		return 0
	}
	sum := 0
	for _, x := range nums[:k] {
		sum += x
	}
	best := sum
	for right := k; right < len(nums); right++ {
		sum += nums[right] - nums[right-k] // slide: one in, one out
		best = max(best, sum)
	}
	return best
}

func main() {
	fmt.Println(maxSumWindow([]int{2, 1, 5, 1, 3, 2}, 3))
	fmt.Println(maxSumWindow([]int{2, 3, 4, 1, 5}, 2))
	fmt.Println(maxSumWindow([]int{-1, -2, -3}, 2))
	fmt.Println(maxSumWindow([]int{1, 2}, 3))
}`,
        output: `9
7
-3
0`,
        notes: [
          "Each slide is O(1), so the whole scan is O(n) instead of O(n·k).",
          "Initialising `best` from the first window (not 0) keeps all-negative input correct.",
        ],
      },
      challenges: [
        {
          id: "max-average-subarray",
          title: "Maximum average subarray",
          task: "Return the maximum average of any contiguous subarray of exactly length `k` (1 ≤ k ≤ len(nums)). Print with two decimals.",
          starter: `package main

import "fmt"

func findMaxAverage(nums []int, k int) float64 {
	// TODO
	return 0
}

func main() {
	fmt.Printf("%.2f\\n", findMaxAverage([]int{1, 12, -5, -6, 50, 3}, 4))
	fmt.Printf("%.2f\\n", findMaxAverage([]int{5}, 1))
	fmt.Printf("%.2f\\n", findMaxAverage([]int{0, 4, 0, 3, 2}, 1))
	fmt.Printf("%.2f\\n", findMaxAverage([]int{-1, -2, -3}, 2))
}`,
          expected: `12.75
5.00
4.00
-1.50`,
          hints: [
            "Fixed window of size `k`: the maximum average is the maximum sum divided by `k`.",
            "Sum the first `k`, then slide with `sum += nums[i] - nums[i-k]`.",
            "Keep the max as an int and convert once at the end: `float64(best) / float64(k)`.",
          ],
          solution: `package main

import "fmt"

func findMaxAverage(nums []int, k int) float64 {
	sum := 0
	for _, x := range nums[:k] {
		sum += x
	}
	best := sum
	for i := k; i < len(nums); i++ {
		sum += nums[i] - nums[i-k]
		best = max(best, sum)
	}
	return float64(best) / float64(k)
}

func main() {
	fmt.Printf("%.2f\\n", findMaxAverage([]int{1, 12, -5, -6, 50, 3}, 4))
	fmt.Printf("%.2f\\n", findMaxAverage([]int{5}, 1))
	fmt.Printf("%.2f\\n", findMaxAverage([]int{0, 4, 0, 3, 2}, 1))
	fmt.Printf("%.2f\\n", findMaxAverage([]int{-1, -2, -3}, 2))
}`,
          explain: "O(n) time, O(1) space. Dividing once at the end keeps everything in exact integer arithmetic until the last step, which avoids floating-point drift.",
          leetcode: "maximum-average-subarray-i",
        },
        {
          id: "min-size-subarray-sum",
          title: "Minimum size subarray sum",
          task: "All numbers are positive. Return the length of the shortest contiguous subarray whose sum is at least `target`, or 0 if none exists.",
          starter: `package main

import "fmt"

func minSubArrayLen(target int, nums []int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(minSubArrayLen(7, []int{2, 3, 1, 2, 4, 3}))
	fmt.Println(minSubArrayLen(4, []int{1, 4, 4}))
	fmt.Println(minSubArrayLen(11, []int{1, 1, 1, 1, 1, 1, 1, 1}))
	fmt.Println(minSubArrayLen(15, []int{1, 2, 3, 4, 5}))
	fmt.Println(minSubArrayLen(3, []int{}))
}`,
          expected: `2
1
0
5
0`,
          hints: [
            "Variable window. Grow `right`, adding to `sum`.",
            "While `sum >= target` the window is valid: record its length, then shrink from the left to look for a shorter one.",
            "Initialise the best to something impossible (e.g. `len(nums) + 1`) and map it to 0 at the end.",
          ],
          solution: `package main

import "fmt"

func minSubArrayLen(target int, nums []int) int {
	best := len(nums) + 1
	sum, left := 0, 0
	for right, x := range nums {
		sum += x
		for sum >= target {
			best = min(best, right-left+1)
			sum -= nums[left]
			left++
		}
	}
	if best > len(nums) {
		return 0
	}
	return best
}

func main() {
	fmt.Println(minSubArrayLen(7, []int{2, 3, 1, 2, 4, 3}))
	fmt.Println(minSubArrayLen(4, []int{1, 4, 4}))
	fmt.Println(minSubArrayLen(11, []int{1, 1, 1, 1, 1, 1, 1, 1}))
	fmt.Println(minSubArrayLen(15, []int{1, 2, 3, 4, 5}))
	fmt.Println(minSubArrayLen(3, []int{}))
}`,
          explain: "O(n) time (each index enters and leaves once), O(1) space. For \"shortest\" problems you record *inside* the shrink loop, while the window is still valid; for \"longest\" problems you record after shrinking.",
          leetcode: "minimum-size-subarray-sum",
        },
        {
          id: "longest-substring-no-repeat",
          title: "Longest substring without repeating characters",
          task: "Return the length of the longest substring of `s` with no repeated characters. `s` is ASCII.",
          starter: `package main

import "fmt"

func lengthOfLongestSubstring(s string) int {
	// TODO
	return 0
}

func main() {
	for _, s := range []string{"abcabcbb", "bbbbb", "pwwkew", "", " ", "dvdf", "abba"} {
		fmt.Printf("%q %d\\n", s, lengthOfLongestSubstring(s))
	}
}`,
          expected: `"abcabcbb" 3
"bbbbb" 1
"pwwkew" 3
"" 0
" " 1
"dvdf" 3
"abba" 2`,
          hints: [
            "Variable window whose rule is \"no character appears twice\".",
            "Remember the last index of each byte (`[128]int` or a map). When `s[right]` was last seen inside the window, jump `left` past it.",
            "Only jump forward: `left = max(left, last[c] + 1)`. \"abba\" breaks solutions that let `left` move backwards.",
          ],
          solution: `package main

import "fmt"

func lengthOfLongestSubstring(s string) int {
	lastSeen := make(map[byte]int)
	best, left := 0, 0
	for right := 0; right < len(s); right++ {
		c := s[right]
		if i, ok := lastSeen[c]; ok {
			left = max(left, i+1)
		}
		lastSeen[c] = right
		best = max(best, right-left+1)
	}
	return best
}

func main() {
	for _, s := range []string{"abcabcbb", "bbbbb", "pwwkew", "", " ", "dvdf", "abba"} {
		fmt.Printf("%q %d\\n", s, lengthOfLongestSubstring(s))
	}
}`,
          explain: "O(n) time, O(min(n, alphabet)) space. Storing the last index lets `left` jump directly instead of shrinking one step at a time. The `max` guard matters because a stale index from before the window must not drag `left` back.",
          leetcode: "longest-substring-without-repeating-characters",
        },
        {
          id: "permutation-in-string",
          title: "Permutation in string",
          task: "Return true if some permutation of `s1` appears as a contiguous substring of `s2`. Both contain only lowercase `a-z`.",
          starter: `package main

import "fmt"

func checkInclusion(s1, s2 string) bool {
	// TODO
	return false
}

func main() {
	fmt.Println(checkInclusion("ab", "eidbaooo"))
	fmt.Println(checkInclusion("ab", "eidboaoo"))
	fmt.Println(checkInclusion("adc", "dcda"))
	fmt.Println(checkInclusion("abc", "ab"))
	fmt.Println(checkInclusion("a", "a"))
}`,
          expected: `true
false
true
false
true`,
          hints: [
            "A permutation of `s1` is any window of length `len(s1)` with the same letter counts.",
            "Keep `need [26]int` for `s1` and `have [26]int` for the current window of `s2`.",
            "Slide a fixed window: add `s2[i]`, remove `s2[i-len(s1)]` once the window is full, and return true when `have == need`.",
          ],
          solution: `package main

import "fmt"

func checkInclusion(s1, s2 string) bool {
	if len(s1) > len(s2) {
		return false
	}
	var need, have [26]int
	for i := 0; i < len(s1); i++ {
		need[s1[i]-'a']++
	}
	for i := 0; i < len(s2); i++ {
		have[s2[i]-'a']++
		if i >= len(s1) {
			have[s2[i-len(s1)]-'a']--
		}
		if have == need {
			return true
		}
	}
	return false
}

func main() {
	fmt.Println(checkInclusion("ab", "eidbaooo"))
	fmt.Println(checkInclusion("ab", "eidboaoo"))
	fmt.Println(checkInclusion("adc", "dcda"))
	fmt.Println(checkInclusion("abc", "ab"))
	fmt.Println(checkInclusion("a", "a"))
}`,
          explain: "O(26·n) = O(n) time, O(1) space. Comparing two `[26]int` arrays with `==` is a constant-time check here. A refinement tracks a `matches` counter of equal slots so each step is O(1) regardless of alphabet size.",
          leetcode: "permutation-in-string",
        },
      ],
      interview: [
        { q: "Why is a sliding window O(n) when it has a nested while loop?", a: "Both pointers only move forward. left can advance at most n times over the whole run, so the inner loop does O(n) work in total, not per iteration: amortised O(1) per step." },
        { q: "When does a sliding window not work for a subarray-sum problem?", a: "When the array can contain negatives. Then extending or shrinking the window does not change the sum monotonically, so you cannot decide which pointer to move. Use prefix sums with a hash map instead." },
      ],
    },
    {
      id: "prefix-sums",
      title: "Prefix sums",
      summary: "Precompute running totals to answer range sums in O(1), and combine with a hash map to count subarrays.",
      minutes: 40,
      theory: [
        { type: "p", text: "A prefix-sum array stores `prefix[i] = nums[0] + … + nums[i-1]`, with `prefix[0] = 0`. Then the sum of any range `nums[l..r]` is `prefix[r+1] - prefix[l]`, an O(1) subtraction after an O(n) build." },
        { type: "code", label: "Build and query", code: `prefix := make([]int, len(nums)+1) // one extra slot: prefix[0] = 0
for i, x := range nums {
	prefix[i+1] = prefix[i] + x
}
rangeSum := func(l, r int) int { // inclusive l..r
	return prefix[r+1] - prefix[l]
}` },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "Many range-sum queries over an array that does not change.",
          "\"Number of subarrays whose sum equals / is divisible by k\", especially with **negative** numbers (where sliding windows fail).",
          "Balance points: \"left sum equals right sum\" (pivot index, equilibrium).",
          "The same idea works for products, XOR and 2D grids.",
        ] },
        { type: "h", text: "Prefix sum + hash map" },
        { type: "p", text: "A subarray `(j, i]` sums to `k` exactly when `prefix[i] - prefix[j] == k`, i.e. `prefix[j] == prefix[i] - k`. Walk once, keep a map from each prefix value to how many times it has occurred, and at each step add `count[running - k]` to the answer." },
        { type: "warn", text: "Seed the map with `count[0] = 1` before the loop. It represents the empty prefix, so a subarray starting at index 0 that sums to k is counted. Forgetting it is the most common bug in this pattern." },
        { type: "h", text: "Prefix and suffix products" },
        { type: "p", text: "\"Product of array except self\" without division: the answer at `i` is (product of everything left of `i`) × (product of everything right of `i`). Fill the left products in one pass and multiply in the right products in a reverse pass." },
        { type: "tip", text: "Use an array of length `n+1` with a leading zero. It removes the `if l == 0` special case from every range query." },
      ],
      example: {
        title: "Range sum queries in O(1)",
        code: `package main

import "fmt"

type RangeSum struct {
	prefix []int
}

func NewRangeSum(nums []int) RangeSum {
	prefix := make([]int, len(nums)+1)
	for i, x := range nums {
		prefix[i+1] = prefix[i] + x
	}
	return RangeSum{prefix: prefix}
}

// Sum returns nums[l] + ... + nums[r] (inclusive).
func (rs RangeSum) Sum(l, r int) int {
	return rs.prefix[r+1] - rs.prefix[l]
}

func main() {
	rs := NewRangeSum([]int{-2, 0, 3, -5, 2, -1})
	fmt.Println(rs.prefix)
	fmt.Println(rs.Sum(0, 2))
	fmt.Println(rs.Sum(2, 5))
	fmt.Println(rs.Sum(0, 5))
	fmt.Println(rs.Sum(3, 3))
}`,
        output: `[0 -2 -2 1 -4 -2 -3]
1
-1
-3
-5`,
        notes: [
          "Build once in O(n); every query after that is O(1). With q queries that is O(n + q) instead of O(n·q).",
          "This is LeetCode `range-sum-query-immutable`.",
        ],
      },
      challenges: [
        {
          id: "running-sum",
          title: "Running sum",
          task: "Return a new slice where element `i` is the sum of `nums[0..i]`.",
          starter: `package main

import "fmt"

func runningSum(nums []int) []int {
	// TODO
	return nil
}

func main() {
	fmt.Println(runningSum([]int{1, 2, 3, 4}))
	fmt.Println(runningSum([]int{1, 1, 1, 1, 1}))
	fmt.Println(runningSum([]int{3, 1, 2, 10, 1}))
	fmt.Println(runningSum([]int{-5}))
	fmt.Println(runningSum([]int{}))
}`,
          expected: `[1 3 6 10]
[1 2 3 4 5]
[3 4 6 16 17]
[-5]
[]`,
          hints: [
            "Allocate `out := make([]int, len(nums))`.",
            "`out[i] = out[i-1] + nums[i]`, with `out[0] = nums[0]`.",
            "Or keep a running total `sum += x; out[i] = sum`, which needs no special case.",
          ],
          solution: `package main

import "fmt"

func runningSum(nums []int) []int {
	out := make([]int, len(nums))
	sum := 0
	for i, x := range nums {
		sum += x
		out[i] = sum
	}
	return out
}

func main() {
	fmt.Println(runningSum([]int{1, 2, 3, 4}))
	fmt.Println(runningSum([]int{1, 1, 1, 1, 1}))
	fmt.Println(runningSum([]int{3, 1, 2, 10, 1}))
	fmt.Println(runningSum([]int{-5}))
	fmt.Println(runningSum([]int{}))
}`,
          explain: "O(n) time, O(n) for the output. This is the prefix array without the leading zero. Every other problem in this lesson starts from this loop.",
          leetcode: "running-sum-of-1d-array",
        },
        {
          id: "pivot-index",
          title: "Find pivot index",
          task: "Return the leftmost index where the sum of elements strictly to the left equals the sum strictly to the right, or -1 if none exists.",
          starter: `package main

import "fmt"

func pivotIndex(nums []int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(pivotIndex([]int{1, 7, 3, 6, 5, 6}))
	fmt.Println(pivotIndex([]int{1, 2, 3}))
	fmt.Println(pivotIndex([]int{2, 1, -1}))
	fmt.Println(pivotIndex([]int{0}))
	fmt.Println(pivotIndex([]int{}))
}`,
          expected: `3
-1
0
0
-1`,
          hints: [
            "Compute the total once. Then the right sum at `i` is `total - leftSum - nums[i]`.",
            "Walk left to right, keeping `leftSum` of everything before `i`.",
            "Check `leftSum == total - leftSum - nums[i]` before adding `nums[i]` to `leftSum`.",
          ],
          solution: `package main

import "fmt"

func pivotIndex(nums []int) int {
	total := 0
	for _, x := range nums {
		total += x
	}
	leftSum := 0
	for i, x := range nums {
		if leftSum == total-leftSum-x {
			return i
		}
		leftSum += x
	}
	return -1
}

func main() {
	fmt.Println(pivotIndex([]int{1, 7, 3, 6, 5, 6}))
	fmt.Println(pivotIndex([]int{1, 2, 3}))
	fmt.Println(pivotIndex([]int{2, 1, -1}))
	fmt.Println(pivotIndex([]int{0}))
	fmt.Println(pivotIndex([]int{}))
}`,
          explain: "O(n) time, O(1) space: you only ever need one prefix value at a time plus the total, so no array. `[2, 1, -1]` shows the left sum of index 0 is the empty sum 0.",
          leetcode: "find-pivot-index",
        },
        {
          id: "subarray-sum-k",
          title: "Subarray sum equals K",
          task: "Return how many contiguous subarrays sum to exactly `k`. Numbers may be negative, so a sliding window will not work.",
          starter: `package main

import "fmt"

func subarraySum(nums []int, k int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(subarraySum([]int{1, 1, 1}, 2))
	fmt.Println(subarraySum([]int{1, 2, 3}, 3))
	fmt.Println(subarraySum([]int{1, -1, 0}, 0))
	fmt.Println(subarraySum([]int{3}, 3))
	fmt.Println(subarraySum([]int{}, 0))
}`,
          expected: `2
2
3
1
0`,
          hints: [
            "Subarray `(j, i]` sums to `k` when `prefix[i] - prefix[j] == k`.",
            "Walk once with a running sum; a map counts how many earlier prefixes had each value.",
            "Seed with `seen[0] = 1`, then at each step: `count += seen[sum-k]`, then `seen[sum]++`.",
          ],
          solution: `package main

import "fmt"

func subarraySum(nums []int, k int) int {
	seen := map[int]int{0: 1} // the empty prefix
	sum, count := 0, 0
	for _, x := range nums {
		sum += x
		count += seen[sum-k]
		seen[sum]++
	}
	return count
}

func main() {
	fmt.Println(subarraySum([]int{1, 1, 1}, 2))
	fmt.Println(subarraySum([]int{1, 2, 3}, 3))
	fmt.Println(subarraySum([]int{1, -1, 0}, 0))
	fmt.Println(subarraySum([]int{3}, 3))
	fmt.Println(subarraySum([]int{}, 0))
}`,
          explain: "O(n) time, O(n) space, versus O(n²) for trying every start and end. Look up *before* incrementing so a subarray is never matched against its own prefix. It is two-sum on prefix sums: you are looking for an earlier prefix equal to `sum - k`.",
          leetcode: "subarray-sum-equals-k",
        },
        {
          id: "product-except-self",
          title: "Product of array except self",
          task: "Return `out` where `out[i]` is the product of every element except `nums[i]`. No division, O(n) time, and O(1) extra space besides the output.",
          starter: `package main

import "fmt"

func productExceptSelf(nums []int) []int {
	// TODO
	return nil
}

func main() {
	fmt.Println(productExceptSelf([]int{1, 2, 3, 4}))
	fmt.Println(productExceptSelf([]int{-1, 1, 0, -3, 3}))
	fmt.Println(productExceptSelf([]int{5, 2}))
	fmt.Println(productExceptSelf([]int{0, 0}))
	fmt.Println(productExceptSelf([]int{}))
}`,
          expected: `[24 12 8 6]
[0 0 9 0 0]
[2 5]
[0 0]
[]`,
          hints: [
            "`out[i]` = (product of everything left of `i`) × (product of everything right of `i`).",
            "First pass, left to right: `out[i] = left; left *= nums[i]` with `left` starting at 1.",
            "Second pass, right to left: `out[i] *= right; right *= nums[i]`.",
          ],
          solution: `package main

import "fmt"

func productExceptSelf(nums []int) []int {
	out := make([]int, len(nums))
	left := 1
	for i, x := range nums {
		out[i] = left
		left *= x
	}
	right := 1
	for i := len(nums) - 1; i >= 0; i-- {
		out[i] *= right
		right *= nums[i]
	}
	return out
}

func main() {
	fmt.Println(productExceptSelf([]int{1, 2, 3, 4}))
	fmt.Println(productExceptSelf([]int{-1, 1, 0, -3, 3}))
	fmt.Println(productExceptSelf([]int{5, 2}))
	fmt.Println(productExceptSelf([]int{0, 0}))
	fmt.Println(productExceptSelf([]int{}))
}`,
          explain: "O(n) time, O(1) extra space (the output does not count). The output slice doubles as the prefix-product array and a single variable carries the suffix product. Division fails on zeros, which is exactly why the interviewer forbids it.",
          leetcode: "product-of-array-except-self",
        },
      ],
      interview: [
        { q: "Why do you seed the map with {0: 1} in subarray-sum-equals-k?", a: "It represents the empty prefix before index 0. Without it, a subarray that starts at index 0 and sums to k would have no earlier prefix to match and would be missed." },
        { q: "How would you answer range-sum queries if the array is also updated?", a: "A prefix array needs O(n) to rebuild after each update. Use a Fenwick (binary indexed) tree or a segment tree, which support both point updates and range queries in O(log n)." },
      ],
    },
    {
      id: "binary-search",
      title: "Binary search",
      summary: "Halve the search space each step: exact match, lower/upper bound, rotated arrays and searching on the answer.",
      minutes: 50,
      theory: [
        { type: "p", text: "Binary search finds a target in a sorted range in O(log n) by comparing with the middle and discarding the half that cannot contain it. More generally it finds the boundary of any **monotonic** condition: a predicate that is false, false, …, false, true, true, … over the range." },
        { type: "h", text: "Recognise it" },
        { type: "list", items: [
          "The input is sorted (or rotated-sorted) and you need O(log n).",
          "\"First / last position\", \"insert position\", \"smallest element ≥ x\".",
          "\"Minimum speed / capacity / time such that …\": the answer lies in a numeric range, and if value v works then every bigger value also works. That is binary search on the answer.",
        ] },
        { type: "h", text: "Classic template" },
        { type: "code", label: "Exact match", code: `lo, hi := 0, len(nums)-1
for lo <= hi {
	mid := lo + (hi-lo)/2 // avoids overflow of lo+hi in other languages
	switch {
	case nums[mid] == target:
		return mid
	case nums[mid] < target:
		lo = mid + 1
	default:
		hi = mid - 1
	}
}
return -1` },
        { type: "h", text: "Lower bound: the first index where the condition is true" },
        { type: "code", label: "Half-open range [lo, hi)", code: `lo, hi := 0, len(nums) // hi is one past the end
for lo < hi {
	mid := lo + (hi-lo)/2
	if nums[mid] >= target { // condition true: answer is mid or to its left
		hi = mid
	} else {
		lo = mid + 1
	}
}
return lo // in [0, len(nums)]; len(nums) means "none"` },
        { type: "p", text: "Upper bound (first index with `nums[i] > target`) is the same loop with `>`. The count of `target` is `upper - lower`. The standard library has both: `sort.Search(n, func(i int) bool { return nums[i] >= x })` returns the lower bound, and `slices.BinarySearch(nums, x)` returns `(index, found)`." },
        { type: "h", text: "Binary search on the answer" },
        { type: "p", text: "When asked for the minimum value that makes something feasible, binary search over the *values* rather than indexes: `lo` = smallest possible answer, `hi` = largest, and `feasible(mid)` is your predicate. The total cost is O(log(range) × cost of feasible)." },
        { type: "warn", text: "Infinite loops come from mixing templates. With `lo < hi` and `hi = mid`, you must use `lo = mid + 1`, never `lo = mid`. Pick one template, know its invariant, and use it every time." },
      ],
      example: {
        title: "Exact search, bounds and the standard library",
        code: `package main

import (
	"fmt"
	"slices"
	"sort"
)

func search(nums []int, target int) int {
	lo, hi := 0, len(nums)-1
	for lo <= hi {
		mid := lo + (hi-lo)/2
		switch {
		case nums[mid] == target:
			return mid
		case nums[mid] < target:
			lo = mid + 1
		default:
			hi = mid - 1
		}
	}
	return -1
}

// lowerBound returns the first index i with nums[i] >= target.
func lowerBound(nums []int, target int) int {
	lo, hi := 0, len(nums)
	for lo < hi {
		mid := lo + (hi-lo)/2
		if nums[mid] >= target {
			hi = mid
		} else {
			lo = mid + 1
		}
	}
	return lo
}

// upperBound returns the first index i with nums[i] > target.
func upperBound(nums []int, target int) int {
	lo, hi := 0, len(nums)
	for lo < hi {
		mid := lo + (hi-lo)/2
		if nums[mid] > target {
			hi = mid
		} else {
			lo = mid + 1
		}
	}
	return lo
}

func main() {
	nums := []int{1, 3, 5, 5, 5, 8, 13}
	fmt.Println("search 8:", search(nums, 8), "search 4:", search(nums, 4))
	fmt.Println("lower 5:", lowerBound(nums, 5), "upper 5:", upperBound(nums, 5))
	fmt.Println("count of 5:", upperBound(nums, 5)-lowerBound(nums, 5))
	fmt.Println("sort.Search >= 6:", sort.Search(len(nums), func(i int) bool { return nums[i] >= 6 }))
	idx, found := slices.BinarySearch(nums, 13)
	fmt.Println("slices.BinarySearch 13:", idx, found)
	idx, found = slices.BinarySearch(nums, 2)
	fmt.Println("slices.BinarySearch 2:", idx, found)
}`,
        output: `search 8: 5 search 4: -1
lower 5: 2 upper 5: 5
count of 5: 3
sort.Search >= 6: 5
slices.BinarySearch 13: 6 true
slices.BinarySearch 2: 1 false`,
        notes: [
          "When the value is missing, `slices.BinarySearch` still returns the index where it would be inserted.",
          "Lower and upper bound together count occurrences in O(log n), with no scan over the duplicates.",
        ],
      },
      challenges: [
        {
          id: "classic-binary-search",
          title: "Binary search",
          task: "`nums` is sorted ascending with distinct values. Return the index of `target`, or -1. Write the loop yourself (no `sort`/`slices` helpers).",
          starter: `package main

import "fmt"

func search(nums []int, target int) int {
	// TODO
	return 0
}

func main() {
	nums := []int{-1, 0, 3, 5, 9, 12}
	fmt.Println(search(nums, 9))
	fmt.Println(search(nums, 2))
	fmt.Println(search(nums, -1))
	fmt.Println(search(nums, 12))
	fmt.Println(search([]int{5}, 5))
	fmt.Println(search([]int{}, 1))
}`,
          expected: `4
-1
0
5
0
-1`,
          hints: [
            "Closed range: `lo, hi := 0, len(nums)-1` and loop while `lo <= hi`.",
            "Compute `mid := lo + (hi-lo)/2` and compare `nums[mid]` with `target`.",
            "Move `lo = mid + 1` or `hi = mid - 1`; the `±1` guarantees progress.",
          ],
          solution: `package main

import "fmt"

func search(nums []int, target int) int {
	lo, hi := 0, len(nums)-1
	for lo <= hi {
		mid := lo + (hi-lo)/2
		switch {
		case nums[mid] == target:
			return mid
		case nums[mid] < target:
			lo = mid + 1
		default:
			hi = mid - 1
		}
	}
	return -1
}

func main() {
	nums := []int{-1, 0, 3, 5, 9, 12}
	fmt.Println(search(nums, 9))
	fmt.Println(search(nums, 2))
	fmt.Println(search(nums, -1))
	fmt.Println(search(nums, 12))
	fmt.Println(search([]int{5}, 5))
	fmt.Println(search([]int{}, 1))
}`,
          explain: "O(log n) time, O(1) space. Test the first element, the last element, a missing value and the empty slice: those are where off-by-one bugs show up.",
          leetcode: "binary-search",
        },
        {
          id: "search-insert-position",
          title: "Search insert position",
          task: "`nums` is sorted with distinct values. Return the index of `target` if present, otherwise the index where it would be inserted to keep the order. This is the lower bound.",
          starter: `package main

import "fmt"

func searchInsert(nums []int, target int) int {
	// TODO
	return 0
}

func main() {
	nums := []int{1, 3, 5, 6}
	for _, t := range []int{5, 2, 7, 0, 6} {
		fmt.Println(t, searchInsert(nums, t))
	}
	fmt.Println(3, searchInsert([]int{}, 3))
}`,
          expected: `5 2
2 1
7 4
0 0
6 3
3 0`,
          hints: [
            "You want the first index whose value is `>= target`.",
            "Half-open template: `lo, hi := 0, len(nums)`, loop while `lo < hi`.",
            "If `nums[mid] >= target` then `hi = mid`, else `lo = mid + 1`. Return `lo`.",
          ],
          solution: `package main

import "fmt"

func searchInsert(nums []int, target int) int {
	lo, hi := 0, len(nums)
	for lo < hi {
		mid := lo + (hi-lo)/2
		if nums[mid] >= target {
			hi = mid
		} else {
			lo = mid + 1
		}
	}
	return lo
}

func main() {
	nums := []int{1, 3, 5, 6}
	for _, t := range []int{5, 2, 7, 0, 6} {
		fmt.Println(t, searchInsert(nums, t))
	}
	fmt.Println(3, searchInsert([]int{}, 3))
}`,
          explain: "O(log n) time, O(1) space. Starting `hi` at `len(nums)` (not `len-1`) is what lets the answer be \"after the last element\". In production Go you would write `sort.SearchInts(nums, target)`.",
          leetcode: "search-insert-position",
        },
        {
          id: "search-rotated",
          title: "Search in rotated sorted array",
          task: "A sorted array of distinct values was rotated at an unknown pivot (e.g. `[4 5 6 7 0 1 2]`). Return the index of `target`, or -1, in O(log n).",
          starter: `package main

import "fmt"

func search(nums []int, target int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(search([]int{4, 5, 6, 7, 0, 1, 2}, 0))
	fmt.Println(search([]int{4, 5, 6, 7, 0, 1, 2}, 3))
	fmt.Println(search([]int{4, 5, 6, 7, 0, 1, 2}, 5))
	fmt.Println(search([]int{1}, 0))
	fmt.Println(search([]int{3, 1}, 1))
	fmt.Println(search([]int{5, 1, 3}, 5))
	fmt.Println(search([]int{}, 1))
}`,
          expected: `4
-1
1
-1
1
0
-1`,
          hints: [
            "Split at `mid`: at least one half, `[lo..mid]` or `[mid..hi]`, is properly sorted.",
            "If `nums[lo] <= nums[mid]`, the left half is sorted; otherwise the right half is.",
            "If `target` lies inside the sorted half's range, search there; otherwise search the other half.",
          ],
          solution: `package main

import "fmt"

func search(nums []int, target int) int {
	lo, hi := 0, len(nums)-1
	for lo <= hi {
		mid := lo + (hi-lo)/2
		if nums[mid] == target {
			return mid
		}
		if nums[lo] <= nums[mid] { // left half sorted
			if nums[lo] <= target && target < nums[mid] {
				hi = mid - 1
			} else {
				lo = mid + 1
			}
		} else { // right half sorted
			if nums[mid] < target && target <= nums[hi] {
				lo = mid + 1
			} else {
				hi = mid - 1
			}
		}
	}
	return -1
}

func main() {
	fmt.Println(search([]int{4, 5, 6, 7, 0, 1, 2}, 0))
	fmt.Println(search([]int{4, 5, 6, 7, 0, 1, 2}, 3))
	fmt.Println(search([]int{4, 5, 6, 7, 0, 1, 2}, 5))
	fmt.Println(search([]int{1}, 0))
	fmt.Println(search([]int{3, 1}, 1))
	fmt.Println(search([]int{5, 1, 3}, 5))
	fmt.Println(search([]int{}, 1))
}`,
          explain: "O(log n) time, O(1) space. The `<=` in `nums[lo] <= nums[mid]` matters when `lo == mid` (two-element ranges like `[3, 1]`). The key insight to say aloud: one side is always sorted, and a range check on a sorted side is O(1).",
          leetcode: "search-in-rotated-sorted-array",
        },
        {
          id: "koko-bananas",
          title: "Koko eating bananas",
          task: "Koko has `h` hours to eat every pile in `piles`. Each hour she picks one pile and eats up to `k` bananas from it. Return the minimum integer speed `k` that lets her finish in time (`h >= len(piles)`).",
          starter: `package main

import "fmt"

func minEatingSpeed(piles []int, h int) int {
	// TODO
	return 0
}

func main() {
	fmt.Println(minEatingSpeed([]int{3, 6, 7, 11}, 8))
	fmt.Println(minEatingSpeed([]int{30, 11, 23, 4, 20}, 5))
	fmt.Println(minEatingSpeed([]int{30, 11, 23, 4, 20}, 6))
	fmt.Println(minEatingSpeed([]int{1}, 1))
	fmt.Println(minEatingSpeed([]int{1000000000}, 2))
}`,
          expected: `4
30
23
1
500000000`,
          hints: [
            "If speed `k` is enough, any faster speed is too: the predicate is monotonic. Binary search over speeds `1..max(piles)`.",
            "Hours at speed `k`: sum of `ceil(p / k)` = `(p + k - 1) / k` over piles.",
            "Lower-bound template: if `hours(mid) <= h` then `hi = mid`, else `lo = mid + 1`.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func hoursAt(piles []int, speed int) int {
	total := 0
	for _, p := range piles {
		total += (p + speed - 1) / speed
	}
	return total
}

func minEatingSpeed(piles []int, h int) int {
	lo, hi := 1, slices.Max(piles)
	for lo < hi {
		mid := lo + (hi-lo)/2
		if hoursAt(piles, mid) <= h {
			hi = mid
		} else {
			lo = mid + 1
		}
	}
	return lo
}

func main() {
	fmt.Println(minEatingSpeed([]int{3, 6, 7, 11}, 8))
	fmt.Println(minEatingSpeed([]int{30, 11, 23, 4, 20}, 5))
	fmt.Println(minEatingSpeed([]int{30, 11, 23, 4, 20}, 6))
	fmt.Println(minEatingSpeed([]int{1}, 1))
	fmt.Println(minEatingSpeed([]int{1000000000}, 2))
}`,
          explain: "O(n · log M) time where M is the largest pile, O(1) space. The skill is noticing that the *answer* is searchable: there is a range of candidate speeds and a cheap yes/no check. The same shape solves \"ship packages within D days\" and \"split array largest sum\".",
          leetcode: "koko-eating-bananas",
        },
      ],
      interview: [
        { q: "Why write mid := lo + (hi-lo)/2 instead of (lo+hi)/2?", a: "lo+hi can overflow a fixed-width integer when both are large. In Go int is 64-bit so it rarely matters for indexes, but it does when binary searching over large value ranges, and interviewers look for the habit." },
        { q: "How do you recognise binary search on the answer?", a: "The question asks for a minimum or maximum value, you can check a candidate value in roughly linear time, and feasibility is monotonic (if v works, everything larger also works). Then search the value range instead of an array." },
        { q: "What does sort.Search return when no element satisfies the predicate?", a: "n, the length of the range. Always check the returned index is < n (and that the element really equals the target) before using it." },
      ],
    },
  ],
};

export default level;
