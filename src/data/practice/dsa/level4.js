// DSA · Level 4 — Trees & heaps. Schema: see src/data/practice/index.js.
const level = {
  id: "trees",
  title: "Trees & heaps",
  summary: "Binary trees, binary search trees, priority queues with container/heap, and tries for prefix search.",
  lessons: [
    {
      id: "binary-trees",
      title: "Binary trees: DFS & BFS",
      summary: "Model a tree in Go, walk it depth-first and level by level, and solve problems by combining what the children return.",
      minutes: 45,
      theory: [
        { type: "p", text: "A binary tree is a node with a value and up to two children. In Go it is a struct with two pointers, and `nil` is the empty tree. Almost every tree problem is solved by one of two walks: depth-first search (DFS), which goes down one branch before the next, or breadth-first search (BFS), which visits the tree level by level with a queue." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "The input is a `root *TreeNode`, or the problem mentions depth, height, path, ancestor, subtree or level.",
          "\"Per level\", \"left/right side view\", \"minimum depth\" or \"closest to the root\" usually means BFS.",
          "\"Path\", \"height\", \"balanced\", \"diameter\" or anything computed from both subtrees usually means DFS that returns a value upward.",
        ] },
        { type: "code", label: "the node and the recursive DFS template", code: "type TreeNode struct {\n\tVal         int\n\tLeft, Right *TreeNode\n}\n\nfunc solve(n *TreeNode) int {\n\tif n == nil {\n\t\treturn 0 // base case: answer for the empty tree\n\t}\n\tleft := solve(n.Left)\n\tright := solve(n.Right)\n\treturn combine(n.Val, left, right) // post-order: children first\n}" },
        { type: "p", text: "The three DFS orders differ only in when you touch the node: pre-order (node, left, right) copies or serialises a tree, in-order (left, node, right) gives a BST's values sorted, and post-order (left, right, node) is what you want when the answer for a node depends on its children, which covers most interview problems." },
        { type: "code", label: "BFS level-order template", code: "queue := []*TreeNode{root}\nfor len(queue) > 0 {\n\tsize := len(queue) // everything currently queued is one level\n\tfor _, n := range queue[:size] {\n\t\t// visit n\n\t\tif n.Left != nil {\n\t\t\tqueue = append(queue, n.Left)\n\t\t}\n\t\tif n.Right != nil {\n\t\t\tqueue = append(queue, n.Right)\n\t\t}\n\t}\n\tqueue = queue[size:]\n}" },
        { type: "p", text: "Both walks visit every node once, so they cost O(n) time. DFS uses O(h) stack space, where h is the height: O(log n) for a balanced tree and O(n) for a skewed one. BFS holds one level at a time, up to O(n) for the bottom level of a full tree." },
        { type: "tip", text: "The helper `build` used in every program below turns a LeetCode-style level-order slice such as `[1, 2, 3, null, 4]` into a tree, with `null` marking a missing child. Copy it into your own scratch files: it makes trying an idea quick." },
        { type: "warn", text: "Check for `nil` before you touch `n.Left` or `n.Val`. And when a function must return two things (for example the height to the parent but the best path to the caller), keep the global answer in a variable captured by a closure instead of trying to squeeze both into the return value." },
      ],
      example: {
        title: "Every traversal on one tree",
        code: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func preorder(n *TreeNode, out []int) []int {
	if n == nil {
		return out
	}
	out = append(out, n.Val)
	out = preorder(n.Left, out)
	return preorder(n.Right, out)
}

func postorder(n *TreeNode, out []int) []int {
	if n == nil {
		return out
	}
	out = postorder(n.Left, out)
	out = postorder(n.Right, out)
	return append(out, n.Val)
}

// inorderIterative replaces the call stack with an explicit one.
func inorderIterative(root *TreeNode) []int {
	var out []int
	var stack []*TreeNode
	cur := root
	for cur != nil || len(stack) > 0 {
		for cur != nil {
			stack = append(stack, cur)
			cur = cur.Left
		}
		cur = stack[len(stack)-1]
		stack = stack[:len(stack)-1]
		out = append(out, cur.Val)
		cur = cur.Right
	}
	return out
}

func levelOrder(root *TreeNode) [][]int {
	if root == nil {
		return nil
	}
	var levels [][]int
	queue := []*TreeNode{root}
	for len(queue) > 0 {
		size := len(queue)
		level := make([]int, 0, size)
		for _, n := range queue[:size] {
			level = append(level, n.Val)
			if n.Left != nil {
				queue = append(queue, n.Left)
			}
			if n.Right != nil {
				queue = append(queue, n.Right)
			}
		}
		queue = queue[size:]
		levels = append(levels, level)
	}
	return levels
}

func main() {
	//        1
	//      /   \\
	//     2     3
	//    / \\     \\
	//   4   5     6
	root := build([]int{1, 2, 3, 4, 5, null, 6})
	fmt.Println("pre: ", preorder(root, nil))
	fmt.Println("in:  ", inorderIterative(root))
	fmt.Println("post:", postorder(root, nil))
	fmt.Println("bfs: ", levelOrder(root))
	fmt.Println("empty bfs:", levelOrder(build(nil)))
}`,
        output: `pre:  [1 2 4 5 3 6]
in:   [4 2 5 1 3 6]
post: [4 5 2 6 3 1]
bfs:  [[1] [2 3] [4 5 6]]
empty bfs: []`,
        notes: [
          "Passing `out` down and returning it avoids a package-level slice and keeps the functions reusable.",
          "`range queue[:size]` is evaluated once, so appending children inside the loop does not change which nodes belong to the current level.",
          "A `nil` `[][]int` prints as `[]`. Returning `nil` for an empty tree is idiomatic Go.",
        ],
      },
      challenges: [
        {
          id: "max-depth",
          title: "Maximum depth",
          task: "Return the number of nodes on the longest path from the root down to a leaf. An empty tree has depth 0.",
          leetcode: "maximum-depth-of-binary-tree",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func maxDepth(root *TreeNode) int {
	// TODO: depth of an empty tree is 0; otherwise 1 + the deeper child.
	return 0
}

func main() {
	cases := [][]int{
		{3, 9, 20, null, null, 15, 7},
		{1, null, 2},
		{},
		{1},
		{1, 2, null, 3, null, 4},
	}
	for _, c := range cases {
		fmt.Println(maxDepth(build(c)))
	}
}`,
          expected: `3
2
0
1
4`,
          hints: [
            "This is the DFS template in its purest form: answer for `nil`, then combine the children's answers.",
            "Depth of a node = 1 + max(depth of left, depth of right).",
            "Go 1.21+ has a built-in `max`, so the whole body is two statements.",
          ],
          solution: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func maxDepth(root *TreeNode) int {
	if root == nil {
		return 0
	}
	return 1 + max(maxDepth(root.Left), maxDepth(root.Right))
}

func main() {
	cases := [][]int{
		{3, 9, 20, null, null, 15, 7},
		{1, null, 2},
		{},
		{1},
		{1, 2, null, 3, null, 4},
	}
	for _, c := range cases {
		fmt.Println(maxDepth(build(c)))
	}
}`,
          explain: "Each call trusts the recursion to answer for the subtrees and adds one for itself. Time O(n), since every node is visited once; space O(h) for the call stack, which is O(n) on the last, fully skewed case. A BFS that counts levels gives the same answer with O(width) memory.",
        },
        {
          id: "invert-tree",
          title: "Invert a binary tree",
          task: "Mirror the tree in place: every node's left and right children are swapped. Return the root. `main` prints the result level by level.",
          leetcode: "invert-binary-tree",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

// levels returns the values level by level, left to right.
func levels(root *TreeNode) [][]int {
	var out [][]int
	queue := []*TreeNode{}
	if root != nil {
		queue = append(queue, root)
	}
	for len(queue) > 0 {
		size := len(queue)
		var level []int
		for _, n := range queue[:size] {
			level = append(level, n.Val)
			if n.Left != nil {
				queue = append(queue, n.Left)
			}
			if n.Right != nil {
				queue = append(queue, n.Right)
			}
		}
		queue = queue[size:]
		out = append(out, level)
	}
	return out
}

func invertTree(root *TreeNode) *TreeNode {
	// TODO: swap the children of every node.
	return root
}

func main() {
	cases := [][]int{
		{4, 2, 7, 1, 3, 6, 9},
		{2, 1, 3},
		{},
		{1, 2},
	}
	for _, c := range cases {
		fmt.Println(levels(invertTree(build(c))))
	}
}`,
          expected: `[[4] [7 2] [9 6 3 1]]
[[2] [3 1]]
[]
[[1] [2]]`,
          hints: [
            "Any traversal works, as long as every node gets its children swapped exactly once.",
            "Recursively: swap `root.Left` and `root.Right`, then invert each child.",
            "Go's tuple assignment `a, b = b, a` does the swap with no temporary variable.",
          ],
          solution: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

// levels returns the values level by level, left to right.
func levels(root *TreeNode) [][]int {
	var out [][]int
	queue := []*TreeNode{}
	if root != nil {
		queue = append(queue, root)
	}
	for len(queue) > 0 {
		size := len(queue)
		var level []int
		for _, n := range queue[:size] {
			level = append(level, n.Val)
			if n.Left != nil {
				queue = append(queue, n.Left)
			}
			if n.Right != nil {
				queue = append(queue, n.Right)
			}
		}
		queue = queue[size:]
		out = append(out, level)
	}
	return out
}

func invertTree(root *TreeNode) *TreeNode {
	if root == nil {
		return nil
	}
	root.Left, root.Right = invertTree(root.Right), invertTree(root.Left)
	return root
}

func main() {
	cases := [][]int{
		{4, 2, 7, 1, 3, 6, 9},
		{2, 1, 3},
		{},
		{1, 2},
	}
	for _, c := range cases {
		fmt.Println(levels(invertTree(build(c))))
	}
}`,
          explain: "The right-hand side of the tuple assignment is fully evaluated before either field is written, so both recursive calls see the original children. O(n) time, O(h) stack space. The famous \"Homebrew author couldn't invert a binary tree\" story is about exactly this five-line function.",
        },
        {
          id: "diameter",
          title: "Diameter of a binary tree",
          task: "The diameter is the number of edges on the longest path between any two nodes. The path does not have to pass through the root.",
          leetcode: "diameter-of-binary-tree",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func diameterOfBinaryTree(root *TreeNode) int {
	// TODO: post-order DFS that returns height and records the best left+right.
	return 0
}

func main() {
	cases := [][]int{
		{1, 2, 3, 4, 5},
		{1, 2},
		{1},
		{1, 2, null, 3, 4, 5, null, null, 6},
	}
	for _, c := range cases {
		fmt.Println(diameterOfBinaryTree(build(c)))
	}
}`,
          expected: `3
1
0
4`,
          hints: [
            "The longest path bends at some node. At that node its length is height(left) + height(right).",
            "Write a helper `height(n) int` that returns height to its parent, and while it is there updates a captured `best` with `left + right`.",
            "Declare `var height func(*TreeNode) int` first, then assign it, so the closure can call itself.",
          ],
          solution: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func diameterOfBinaryTree(root *TreeNode) int {
	best := 0
	var height func(n *TreeNode) int
	height = func(n *TreeNode) int {
		if n == nil {
			return 0
		}
		left, right := height(n.Left), height(n.Right)
		best = max(best, left+right) // the path that bends at n
		return 1 + max(left, right)  // what the parent can extend
	}
	height(root)
	return best
}

func main() {
	cases := [][]int{
		{1, 2, 3, 4, 5},
		{1, 2},
		{1},
		{1, 2, null, 3, 4, 5, null, null, 6},
	}
	for _, c := range cases {
		fmt.Println(diameterOfBinaryTree(build(c)))
	}
}`,
          explain: "This is the \"return one thing, record another\" pattern: the parent needs the height of the subtree, but the answer is the best bend seen anywhere. The last case's longest path 5-3-2-4-6 never touches the root, which is why the global `best` matters. O(n) time, O(h) space.",
        },
        {
          id: "max-path-sum",
          title: "Binary tree maximum path sum",
          task: "Node values can be negative. A path is any sequence of connected nodes, used at most once each, with at least one node. Return the largest sum of any path.",
          leetcode: "binary-tree-maximum-path-sum",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func maxPathSum(root *TreeNode) int {
	// TODO: same shape as diameter, but with sums, and drop negative branches.
	return 0
}

func main() {
	cases := [][]int{
		{1, 2, 3},
		{-10, 9, 20, null, null, 15, 7},
		{-3},
		{2, -1},
		{5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1},
	}
	for _, c := range cases {
		fmt.Println(maxPathSum(build(c)))
	}
}`,
          expected: `6
42
-3
2
48`,
          hints: [
            "It is the diameter problem with weights: the best path bends at some node and uses the best downward chain on each side.",
            "A helper returns the best downward gain starting at a node: `n.Val + max(0, leftGain, rightGain)`. A negative branch is never worth taking, so clamp at 0.",
            "Start `best` at `math.MinInt` (not 0) so an all-negative tree like `[-3]` returns -3.",
          ],
          solution: `package main

import (
	"fmt"
	"math"
)

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func maxPathSum(root *TreeNode) int {
	best := math.MinInt
	var gain func(n *TreeNode) int
	gain = func(n *TreeNode) int {
		if n == nil {
			return 0
		}
		left := max(0, gain(n.Left))
		right := max(0, gain(n.Right))
		best = max(best, n.Val+left+right) // path bending at n
		return n.Val + max(left, right)    // chain the parent may extend
	}
	gain(root)
	return best
}

func main() {
	cases := [][]int{
		{1, 2, 3},
		{-10, 9, 20, null, null, 15, 7},
		{-3},
		{2, -1},
		{5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1},
	}
	for _, c := range cases {
		fmt.Println(maxPathSum(build(c)))
	}
}`,
          explain: "Two values per node again: the chain a parent can extend (only one side) and the full bend through the node (both sides). Clamping child gains at 0 means \"don't take that branch\". O(n) time, O(h) space. This is a LeetCode Hard, and the diameter warm-up is exactly the scaffolding it needs.",
        },
      ],
      interview: [
        { q: "When would you choose BFS over DFS on a tree?", a: "BFS when the answer is about levels or the node closest to the root (minimum depth, right side view, level averages): it can stop at the first match. DFS when the answer is built from subtrees (height, path sums, diameter) or you need a specific order such as in-order." },
        { q: "Your recursive solution crashes on a tree with a million nodes in a line. Why, and what do you do?", a: "Recursion depth equals tree height, so a skewed tree is a million frames deep. Go's growable stacks survive more than most languages, but the fix is an iterative version with an explicit slice as the stack (or BFS with a queue), which moves the memory to the heap." },
        { q: "What are the time and space costs of a traversal?", a: "O(n) time because each node is visited once. Space is O(h) for DFS (h between log n and n) and O(w) for BFS where w is the maximum width, up to about n/2 for the last level of a full tree." },
      ],
    },
    {
      id: "binary-search-trees",
      title: "Binary search trees",
      summary: "Use the ordering invariant to search in O(h), validate a tree with bounds, and answer order questions with an in-order walk.",
      minutes: 40,
      theory: [
        { type: "p", text: "A binary search tree (BST) keeps one invariant: every value in a node's left subtree is smaller than the node, and every value in its right subtree is larger. That single rule lets you discard half the tree at each step, exactly like binary search on a sorted slice." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "The problem says \"binary search tree\": the ordering is a gift, and a solution that ignores it is usually the wrong one.",
          "\"kth smallest\", \"sorted\", \"successor\", \"closest value\" or \"range\" on a BST means an in-order walk, which visits values in ascending order.",
          "\"Is this a valid BST?\" needs bounds passed down, not just a comparison with the direct children.",
        ] },
        { type: "code", label: "search and insert walk one path", code: "func search(n *TreeNode, target int) bool {\n\tfor n != nil {\n\t\tswitch {\n\t\tcase target < n.Val:\n\t\t\tn = n.Left\n\t\tcase target > n.Val:\n\t\t\tn = n.Right\n\t\tdefault:\n\t\t\treturn true\n\t\t}\n\t}\n\treturn false\n}\n\nfunc insert(n *TreeNode, v int) *TreeNode {\n\tif n == nil {\n\t\treturn &TreeNode{Val: v}\n\t}\n\tif v < n.Val {\n\t\tn.Left = insert(n.Left, v)\n\t} else {\n\t\tn.Right = insert(n.Right, v)\n\t}\n\treturn n\n}" },
        { type: "p", text: "Search, insert and delete cost O(h). For a balanced tree that is O(log n); for keys inserted in sorted order the tree degenerates into a linked list and h = n. Production code uses self-balancing trees (red-black, AVL, B-trees in databases) to keep h logarithmic. In interviews you assume the tree you are given." },
        { type: "h", text: "The bounds trick" },
        { type: "p", text: "Each node has an allowed open interval (lo, hi). The root allows anything; going left tightens `hi` to the parent's value, going right tightens `lo`. A node outside its interval breaks the BST, even when it is correctly ordered against its own parent." },
        { type: "warn", text: "The classic wrong answer checks only `left.Val < n.Val < right.Val`. In `[5, 4, 6, null, null, 3, 7]` every parent-child pair looks fine, but 3 sits in 5's right subtree. Also decide on duplicates up front: LeetCode's BSTs are strict, so equal values are invalid." },
        { type: "tip", text: "Lowest common ancestor in a BST needs no recursion over both subtrees: walk down from the root; if both targets are smaller go left, if both are larger go right, otherwise the current node is where their paths split." },
      ],
      example: {
        title: "Build, search and walk a BST",
        code: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

func insert(n *TreeNode, v int) *TreeNode {
	if n == nil {
		return &TreeNode{Val: v}
	}
	if v < n.Val {
		n.Left = insert(n.Left, v)
	} else {
		n.Right = insert(n.Right, v)
	}
	return n
}

func search(n *TreeNode, target int) bool {
	for n != nil {
		switch {
		case target < n.Val:
			n = n.Left
		case target > n.Val:
			n = n.Right
		default:
			return true
		}
	}
	return false
}

func inorder(n *TreeNode, out []int) []int {
	if n == nil {
		return out
	}
	out = inorder(n.Left, out)
	out = append(out, n.Val)
	return inorder(n.Right, out)
}

func minValue(n *TreeNode) int {
	for n.Left != nil {
		n = n.Left
	}
	return n.Val
}

func height(n *TreeNode) int {
	if n == nil {
		return 0
	}
	return 1 + max(height(n.Left), height(n.Right))
}

func main() {
	var root *TreeNode
	for _, v := range []int{50, 30, 70, 20, 40, 60, 80} {
		root = insert(root, v)
	}
	fmt.Println("sorted:", inorder(root, nil))
	fmt.Println("has 60:", search(root, 60), "has 65:", search(root, 65))
	fmt.Println("min:", minValue(root), "height:", height(root))

	var skewed *TreeNode
	for v := 1; v <= 7; v++ {
		skewed = insert(skewed, v)
	}
	fmt.Println("sorted inserts give height", height(skewed))
}`,
        output: `sorted: [20 30 40 50 60 70 80]
has 60: true has 65: false
min: 20 height: 3
sorted inserts give height 7`,
        notes: [
          "The same seven values give height 3 when inserted in a good order and height 7 when inserted sorted: the BST's speed depends on its shape.",
          "The in-order walk prints the values sorted without any call to `sort`.",
        ],
      },
      challenges: [
        {
          id: "insert-into-bst",
          title: "Insert into a BST",
          task: "Insert `val` (not already present) into the BST and return the root. Insert it as a new leaf; do not rebalance. `main` prints the tree level by level so the position is checked too.",
          leetcode: "insert-into-a-binary-search-tree",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

// levels returns the values level by level, left to right.
func levels(root *TreeNode) [][]int {
	var out [][]int
	queue := []*TreeNode{}
	if root != nil {
		queue = append(queue, root)
	}
	for len(queue) > 0 {
		size := len(queue)
		var level []int
		for _, n := range queue[:size] {
			level = append(level, n.Val)
			if n.Left != nil {
				queue = append(queue, n.Left)
			}
			if n.Right != nil {
				queue = append(queue, n.Right)
			}
		}
		queue = queue[size:]
		out = append(out, level)
	}
	return out
}

func insertIntoBST(root *TreeNode, val int) *TreeNode {
	// TODO: walk left or right until you find the nil spot.
	return root
}

func main() {
	fmt.Println(levels(insertIntoBST(build([]int{4, 2, 7, 1, 3}), 5)))
	fmt.Println(levels(insertIntoBST(build([]int{40, 20, 60, 10, 30, 50, 70}), 25)))
	fmt.Println(levels(insertIntoBST(nil, 1)))
	fmt.Println(levels(insertIntoBST(build([]int{8}), 9)))
}`,
          expected: `[[4] [2 7] [1 3 5]]
[[40] [20 60] [10 30 50 70] [25]]
[[1]]
[[8] [9]]`,
          hints: [
            "One comparison per level decides the direction; you never need to look at the other subtree.",
            "Recursive form: if `root` is nil return a new node; otherwise assign the result of inserting into the correct child back to that child.",
            "Inserting into an empty tree must return the new node, which is why the function returns the root.",
          ],
          solution: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

// levels returns the values level by level, left to right.
func levels(root *TreeNode) [][]int {
	var out [][]int
	queue := []*TreeNode{}
	if root != nil {
		queue = append(queue, root)
	}
	for len(queue) > 0 {
		size := len(queue)
		var level []int
		for _, n := range queue[:size] {
			level = append(level, n.Val)
			if n.Left != nil {
				queue = append(queue, n.Left)
			}
			if n.Right != nil {
				queue = append(queue, n.Right)
			}
		}
		queue = queue[size:]
		out = append(out, level)
	}
	return out
}

func insertIntoBST(root *TreeNode, val int) *TreeNode {
	if root == nil {
		return &TreeNode{Val: val}
	}
	if val < root.Val {
		root.Left = insertIntoBST(root.Left, val)
	} else {
		root.Right = insertIntoBST(root.Right, val)
	}
	return root
}

func main() {
	fmt.Println(levels(insertIntoBST(build([]int{4, 2, 7, 1, 3}), 5)))
	fmt.Println(levels(insertIntoBST(build([]int{40, 20, 60, 10, 30, 50, 70}), 25)))
	fmt.Println(levels(insertIntoBST(nil, 1)))
	fmt.Println(levels(insertIntoBST(build([]int{8}), 9)))
}`,
          explain: "Each level costs one comparison, so insertion is O(h) time and O(h) stack (O(1) with a loop that keeps a parent pointer). Reassigning `root.Left = insertIntoBST(...)` is the idiomatic way to splice a new node in without special-casing the parent.",
        },
        {
          id: "validate-bst",
          title: "Validate a BST",
          task: "Return whether the tree is a valid BST with strict ordering: duplicates are invalid.",
          leetcode: "validate-binary-search-tree",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func isValidBST(root *TreeNode) bool {
	// TODO: pass (lo, hi) bounds down the tree.
	return false
}

func main() {
	cases := [][]int{
		{2, 1, 3},
		{5, 1, 4, null, null, 3, 6},
		{5, 4, 6, null, null, 3, 7},
		{2, 2, 2},
		{},
		{10, 5, 15, 2, 7, 12, 20},
	}
	for _, c := range cases {
		fmt.Println(isValidBST(build(c)))
	}
}`,
          expected: `true
false
false
false
true
true`,
          hints: [
            "Comparing a node with its direct children is not enough; case 3 passes that test and is still invalid.",
            "Write `valid(n, lo, hi)`: the node must satisfy `lo < n.Val < hi`, the left child gets `(lo, n.Val)` and the right child gets `(n.Val, hi)`.",
            "Start with `math.MinInt` and `math.MaxInt`. An alternative is an in-order walk that checks each value is larger than the previous one.",
          ],
          solution: `package main

import (
	"fmt"
	"math"
)

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func isValidBST(root *TreeNode) bool {
	var valid func(n *TreeNode, lo, hi int) bool
	valid = func(n *TreeNode, lo, hi int) bool {
		if n == nil {
			return true
		}
		if n.Val <= lo || n.Val >= hi {
			return false
		}
		return valid(n.Left, lo, n.Val) && valid(n.Right, n.Val, hi)
	}
	return valid(root, math.MinInt, math.MaxInt)
}

func main() {
	cases := [][]int{
		{2, 1, 3},
		{5, 1, 4, null, null, 3, 6},
		{5, 4, 6, null, null, 3, 7},
		{2, 2, 2},
		{},
		{10, 5, 15, 2, 7, 12, 20},
	}
	for _, c := range cases {
		fmt.Println(isValidBST(build(c)))
	}
}`,
          explain: "Every node carries the tightest interval its ancestors allow, so a violation anywhere above is caught. `&&` short-circuits, so the walk stops at the first bad node. O(n) time, O(h) space. If values could reach `math.MinInt`, pass `*int` bounds (nil meaning unbounded) instead of sentinels.",
        },
        {
          id: "kth-smallest",
          title: "Kth smallest element in a BST",
          task: "Return the kth smallest value (1-indexed) in the BST. Stop as soon as you have it rather than collecting every value.",
          leetcode: "kth-smallest-element-in-a-bst",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func kthSmallest(root *TreeNode, k int) int {
	// TODO: iterative in-order walk; count nodes as you pop them.
	return 0
}

func main() {
	a := build([]int{3, 1, 4, null, 2})
	b := build([]int{5, 3, 6, 2, 4, null, null, 1})
	fmt.Println(kthSmallest(a, 1))
	fmt.Println(kthSmallest(a, 4))
	fmt.Println(kthSmallest(b, 3))
	fmt.Println(kthSmallest(b, 6))
	fmt.Println(kthSmallest(build([]int{1}), 1))
}`,
          expected: `1
4
3
6
1`,
          hints: [
            "In-order visits a BST's values in ascending order, so the kth node visited is the answer.",
            "Use the iterative in-order from the lesson example: push left spine, pop, count, move right.",
            "Decrement `k` on every pop and return the node's value when it hits 0.",
          ],
          solution: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func kthSmallest(root *TreeNode, k int) int {
	var stack []*TreeNode
	cur := root
	for cur != nil || len(stack) > 0 {
		for cur != nil {
			stack = append(stack, cur)
			cur = cur.Left
		}
		cur = stack[len(stack)-1]
		stack = stack[:len(stack)-1]
		k--
		if k == 0 {
			return cur.Val
		}
		cur = cur.Right
	}
	return -1 // k larger than the tree
}

func main() {
	a := build([]int{3, 1, 4, null, 2})
	b := build([]int{5, 3, 6, 2, 4, null, null, 1})
	fmt.Println(kthSmallest(a, 1))
	fmt.Println(kthSmallest(a, 4))
	fmt.Println(kthSmallest(b, 3))
	fmt.Println(kthSmallest(b, 6))
	fmt.Println(kthSmallest(build([]int{1}), 1))
}`,
          explain: "The iterative walk can stop early, which a recursive collect-everything version cannot do cleanly. Time O(h + k): descending the left spine costs h, then k pops. Space O(h). Follow-up asked in interviews: if the tree changes often and kth queries are frequent, store subtree sizes in each node so you can pick left or right in O(h).",
        },
        {
          id: "lca-bst",
          title: "Lowest common ancestor of a BST",
          task: "Given two values `p` and `q` that both exist in the BST, return the value of their lowest common ancestor: the deepest node that has both in its subtree (a node counts as its own descendant).",
          leetcode: "lowest-common-ancestor-of-a-binary-search-tree",
          starter: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func lowestCommonAncestor(root *TreeNode, p, q int) int {
	// TODO: walk down while both values are on the same side.
	return 0
}

func main() {
	root := build([]int{6, 2, 8, 0, 4, 7, 9, null, null, 3, 5})
	pairs := [][2]int{{2, 8}, {2, 4}, {3, 5}, {0, 5}, {7, 9}, {5, 5}}
	for _, pq := range pairs {
		fmt.Println(pq, "->", lowestCommonAncestor(root, pq[0], pq[1]))
	}
}`,
          expected: `[2 8] -> 6
[2 4] -> 2
[3 5] -> 4
[0 5] -> 2
[7 9] -> 8
[5 5] -> 5`,
          hints: [
            "Use the ordering: you can tell which subtree a value lives in without searching for it.",
            "If both `p` and `q` are smaller than the current node, the LCA is in the left subtree; if both are larger, the right.",
            "The first node where they split (or where one equals the node) is the answer. A plain `for` loop is enough.",
          ],
          solution: `package main

import "fmt"

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

const null = -1 << 31

// build turns a level-order slice into a tree; null marks a missing child.
func build(vals []int) *TreeNode {
	if len(vals) == 0 || vals[0] == null {
		return nil
	}
	root := &TreeNode{Val: vals[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(vals); i += 2 {
		node := queue[0]
		queue = queue[1:]
		if vals[i] != null {
			node.Left = &TreeNode{Val: vals[i]}
			queue = append(queue, node.Left)
		}
		if i+1 < len(vals) && vals[i+1] != null {
			node.Right = &TreeNode{Val: vals[i+1]}
			queue = append(queue, node.Right)
		}
	}
	return root
}

func lowestCommonAncestor(root *TreeNode, p, q int) int {
	n := root
	for n != nil {
		switch {
		case p < n.Val && q < n.Val:
			n = n.Left
		case p > n.Val && q > n.Val:
			n = n.Right
		default:
			return n.Val // the paths split here
		}
	}
	return -1
}

func main() {
	root := build([]int{6, 2, 8, 0, 4, 7, 9, null, null, 3, 5})
	pairs := [][2]int{{2, 8}, {2, 4}, {3, 5}, {0, 5}, {7, 9}, {5, 5}}
	for _, pq := range pairs {
		fmt.Println(pq, "->", lowestCommonAncestor(root, pq[0], pq[1]))
	}
}`,
          explain: "Above the LCA both values sit on the same side; at the LCA they separate (or one of them is the node). O(h) time and O(1) space. For a general binary tree (no ordering) the answer is the post-order version: return the node if it matches, and a node whose left and right searches both return non-nil is the LCA, at O(n).",
        },
      ],
      interview: [
        { q: "Why is \"left child < node < right child\" not enough to validate a BST?", a: "The invariant is about whole subtrees, not direct children. A grandchild can be correctly placed relative to its parent but violate an ancestor. Passing down (lo, hi) bounds, or checking that an in-order walk is strictly increasing, catches it." },
        { q: "What is the complexity of BST operations?", a: "O(h): O(log n) when balanced, O(n) in the worst case when inserts arrive in sorted order and the tree becomes a list. Balanced variants (red-black, AVL) guarantee O(log n); databases use B-trees for the same reason with disk pages." },
        { q: "How would you find the kth smallest repeatedly in a tree that is modified often?", a: "Augment each node with the size of its subtree. At a node, if size(left) >= k go left; if it equals k-1 the node is the answer; otherwise go right with k - size(left) - 1. Queries and updates are both O(h)." },
      ],
    },
    {
      id: "heaps",
      title: "Heaps & priority queues",
      summary: "Get the smallest (or largest) item in O(log n) with container/heap, and use it for top-k, k-way merge and running medians.",
      minutes: 50,
      theory: [
        { type: "p", text: "A binary heap is a complete binary tree stored in a slice, where every parent is smaller than its children (a min-heap). The smallest item is always at index 0, and push and pop restore the order in O(log n) by sifting along one path. For index i the children live at 2i+1 and 2i+2." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"Top k\", \"k largest\", \"k closest\", \"k most frequent\": keep a heap of size k.",
          "\"Merge k sorted\" anything: a heap holds the current head of each list.",
          "A stream where you repeatedly need the current min, max or median.",
          "Scheduling by priority or earliest time, and Dijkstra's shortest paths (Level 5).",
        ] },
        { type: "h", text: "container/heap in Go" },
        { type: "p", text: "Go has no ready-made priority queue type. Instead `container/heap` provides the algorithms (`heap.Init`, `heap.Push`, `heap.Pop`, `heap.Fix`) for any type that implements `heap.Interface`: the three methods of `sort.Interface` plus `Push` and `Pop`." },
        { type: "code", label: "the IntHeap boilerplate (memorise it)", code: "type IntHeap []int\n\nfunc (h IntHeap) Len() int           { return len(h) }\nfunc (h IntHeap) Less(i, j int) bool { return h[i] < h[j] } // > for a max-heap\nfunc (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }\nfunc (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }\nfunc (h *IntHeap) Pop() any {\n\told := *h\n\tx := old[len(old)-1]\n\t*h = old[:len(old)-1]\n\treturn x\n}\n\nh := &IntHeap{5, 2, 8}\nheap.Init(h)      // O(n)\nheap.Push(h, 1)   // O(log n)\nmin := heap.Pop(h).(int) // O(log n)\npeek := (*h)[0]   // O(1)" },
        { type: "warn", text: "Always call the package functions `heap.Push(h, x)` and `heap.Pop(h)`, never `h.Push(x)` directly: your methods only append and truncate; the package functions do the sifting. Your `Pop` removes the last element because `heap.Pop` has already swapped the minimum there." },
        { type: "tip", text: "To get the k largest, keep a min-heap of size k: whenever it grows past k, pop the smallest. The root is then the kth largest. That is O(n log k) time and O(k) memory, which beats sorting when k is small or the input is a stream." },
        { type: "p", text: "For structs, define `Less` on the field you care about and add a tie-breaker (for example by name) so the output order is deterministic. A max-heap is the same code with `>` in `Less`." },
      ],
      example: {
        title: "A min-heap of ints and a priority queue of tasks",
        code: `package main

import (
	"container/heap"
	"fmt"
)

type IntHeap []int

func (h IntHeap) Len() int           { return len(h) }
func (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }
func (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *IntHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

type Task struct {
	Name     string
	Priority int
}

// TaskQueue pops the highest priority first; ties go alphabetically.
type TaskQueue []Task

func (q TaskQueue) Len() int { return len(q) }
func (q TaskQueue) Less(i, j int) bool {
	if q[i].Priority != q[j].Priority {
		return q[i].Priority > q[j].Priority
	}
	return q[i].Name < q[j].Name
}
func (q TaskQueue) Swap(i, j int) { q[i], q[j] = q[j], q[i] }
func (q *TaskQueue) Push(x any)   { *q = append(*q, x.(Task)) }
func (q *TaskQueue) Pop() any {
	old := *q
	x := old[len(old)-1]
	*q = old[:len(old)-1]
	return x
}

func main() {
	h := &IntHeap{5, 2, 8, 1, 9}
	heap.Init(h)
	heap.Push(h, 3)
	fmt.Println("peek:", (*h)[0])
	var sorted []int
	for h.Len() > 0 {
		sorted = append(sorted, heap.Pop(h).(int))
	}
	fmt.Println("popped:", sorted)

	q := &TaskQueue{}
	heap.Push(q, Task{"send-email", 1})
	heap.Push(q, Task{"charge-card", 5})
	heap.Push(q, Task{"write-audit-log", 3})
	heap.Push(q, Task{"build-invoice", 5})
	for q.Len() > 0 {
		t := heap.Pop(q).(Task)
		fmt.Printf("%d %s\\n", t.Priority, t.Name)
	}
}`,
        output: `peek: 1
popped: [1 2 3 5 8 9]
5 build-invoice
5 charge-card
3 write-audit-log
1 send-email`,
        notes: [
          "Popping everything from a heap is heapsort: O(n log n).",
          "The tie-breaker on `Name` makes the two priority-5 tasks come out in a fixed order. Without it the order would depend on insertion history.",
        ],
      },
      challenges: [
        {
          id: "kth-largest",
          title: "Kth largest element",
          task: "Return the kth largest element of `nums` (the kth in sorted descending order, duplicates included). Use a min-heap of size k rather than sorting.",
          leetcode: "kth-largest-element-in-an-array",
          starter: `package main

import (
	"container/heap"
	"fmt"
)

type IntHeap []int

func (h IntHeap) Len() int           { return len(h) }
func (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }
func (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *IntHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

var _ heap.Interface = (*IntHeap)(nil) // compile-time check; remove once you use heap

func findKthLargest(nums []int, k int) int {
	// TODO: keep the k largest values seen so far in a min-heap.
	return 0
}

func main() {
	fmt.Println(findKthLargest([]int{3, 2, 1, 5, 6, 4}, 2))
	fmt.Println(findKthLargest([]int{3, 2, 3, 1, 2, 4, 5, 5, 6}, 4))
	fmt.Println(findKthLargest([]int{1}, 1))
	fmt.Println(findKthLargest([]int{-1, -1}, 2))
	fmt.Println(findKthLargest([]int{7, 10, 4, 3, 20, 15}, 3))
}`,
          expected: `5
4
1
-1
10`,
          hints: [
            "Keep a heap of the k largest values seen so far. Its smallest element is the kth largest.",
            "Push every number; whenever `h.Len() > k`, `heap.Pop` the smallest.",
            "At the end the answer is `(*h)[0]`, no pop needed.",
          ],
          solution: `package main

import (
	"container/heap"
	"fmt"
)

type IntHeap []int

func (h IntHeap) Len() int           { return len(h) }
func (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }
func (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *IntHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

func findKthLargest(nums []int, k int) int {
	h := &IntHeap{}
	for _, n := range nums {
		heap.Push(h, n)
		if h.Len() > k {
			heap.Pop(h) // drop the smallest; it can't be in the top k
		}
	}
	return (*h)[0]
}

func main() {
	fmt.Println(findKthLargest([]int{3, 2, 1, 5, 6, 4}, 2))
	fmt.Println(findKthLargest([]int{3, 2, 3, 1, 2, 4, 5, 5, 6}, 4))
	fmt.Println(findKthLargest([]int{1}, 1))
	fmt.Println(findKthLargest([]int{-1, -1}, 2))
	fmt.Println(findKthLargest([]int{7, 10, 4, 3, 20, 15}, 3))
}`,
          explain: "The heap never holds more than k+1 items, so each operation is O(log k): O(n log k) time and O(k) space. Sorting is O(n log n). Quickselect averages O(n) but is O(n²) in the worst case; mention it as the follow-up, and that the heap version also works on a stream you cannot hold in memory.",
        },
        {
          id: "top-k-frequent",
          title: "Top K frequent elements",
          task: "Return the `k` values that occur most often. The answer is unique for these inputs; `main` sorts your result before printing so any order is accepted.",
          leetcode: "top-k-frequent-elements",
          starter: `package main

import (
	"container/heap"
	"fmt"
	"slices"
)

type entry struct {
	val, count int
}

// countHeap is a min-heap by count.
type countHeap []entry

func (h countHeap) Len() int           { return len(h) }
func (h countHeap) Less(i, j int) bool { return h[i].count < h[j].count }
func (h countHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *countHeap) Push(x any)        { *h = append(*h, x.(entry)) }
func (h *countHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

var _ heap.Interface = (*countHeap)(nil) // compile-time check; remove once you use heap

func topKFrequent(nums []int, k int) []int {
	// TODO: count with a map, then keep the k most frequent in a min-heap.
	return nil
}

func main() {
	cases := []struct {
		nums []int
		k    int
	}{
		{[]int{1, 1, 1, 2, 2, 3}, 2},
		{[]int{1}, 1},
		{[]int{4, 4, 5, 5, 5, 6, 7, 7, 7, 7}, 2},
		{[]int{-1, -1, 2}, 1},
	}
	for _, c := range cases {
		got := topKFrequent(c.nums, c.k)
		slices.Sort(got)
		fmt.Println(got)
	}
}`,
          expected: `[1 2]
[1]
[5 7]
[-1]`,
          hints: [
            "Two phases: count occurrences in a `map[int]int`, then pick the k entries with the largest counts.",
            "Picking the k largest is the previous challenge again: a min-heap by count, popping whenever it exceeds k.",
            "Drain the heap into the result slice. Iterating a Go map is random, but the heap's contents are not, so the result is still correct.",
          ],
          solution: `package main

import (
	"container/heap"
	"fmt"
	"slices"
)

type entry struct {
	val, count int
}

// countHeap is a min-heap by count.
type countHeap []entry

func (h countHeap) Len() int           { return len(h) }
func (h countHeap) Less(i, j int) bool { return h[i].count < h[j].count }
func (h countHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *countHeap) Push(x any)        { *h = append(*h, x.(entry)) }
func (h *countHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

func topKFrequent(nums []int, k int) []int {
	counts := make(map[int]int)
	for _, n := range nums {
		counts[n]++
	}
	h := &countHeap{}
	for val, count := range counts {
		heap.Push(h, entry{val, count})
		if h.Len() > k {
			heap.Pop(h)
		}
	}
	top := make([]int, 0, k)
	for h.Len() > 0 {
		top = append(top, heap.Pop(h).(entry).val)
	}
	return top
}

func main() {
	cases := []struct {
		nums []int
		k    int
	}{
		{[]int{1, 1, 1, 2, 2, 3}, 2},
		{[]int{1}, 1},
		{[]int{4, 4, 5, 5, 5, 6, 7, 7, 7, 7}, 2},
		{[]int{-1, -1, 2}, 1},
	}
	for _, c := range cases {
		got := topKFrequent(c.nums, c.k)
		slices.Sort(got)
		fmt.Println(got)
	}
}`,
          explain: "Counting is O(n); the heap phase is O(u log k) for u distinct values; space O(u). The interviewer's follow-up is often \"can you beat n log n?\": bucket sort by frequency (a slice of buckets indexed by count, since a count is at most n) gives O(n).",
        },
        {
          id: "merge-k-lists",
          title: "Merge k sorted lists",
          task: "Merge `k` sorted linked lists into one sorted list and return its head. Some lists may be empty.",
          leetcode: "merge-k-sorted-lists",
          starter: `package main

import (
	"container/heap"
	"fmt"
)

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
	for ; head != nil; head = head.Next {
		out = append(out, head.Val)
	}
	return out
}

// nodeHeap is a min-heap of list nodes by value.
type nodeHeap []*ListNode

func (h nodeHeap) Len() int           { return len(h) }
func (h nodeHeap) Less(i, j int) bool { return h[i].Val < h[j].Val }
func (h nodeHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *nodeHeap) Push(x any)        { *h = append(*h, x.(*ListNode)) }
func (h *nodeHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

var _ heap.Interface = (*nodeHeap)(nil) // compile-time check; remove once you use heap

func mergeKLists(lists []*ListNode) *ListNode {
	// TODO: seed the heap with every non-nil head, then pop the smallest and push its Next.
	return nil
}

func main() {
	cases := [][][]int{
		{{1, 4, 5}, {1, 3, 4}, {2, 6}},
		{},
		{{}},
		{{5}, {1, 2}, {}},
		{{-2, 0, 9}, {-3}, {0, 0}},
	}
	for _, c := range cases {
		lists := make([]*ListNode, len(c))
		for i, vals := range c {
			lists[i] = fromSlice(vals)
		}
		fmt.Println(toSlice(mergeKLists(lists)))
	}
}`,
          expected: `[1 1 2 3 4 4 5 6]
[]
[]
[1 2 5]
[-3 -2 0 0 0 9]`,
          hints: [
            "At any moment the next node of the output is the smallest among the current heads of the k lists.",
            "Push every non-nil head into the min-heap. Then loop: pop the smallest node, append it to the output, push its `Next` if not nil.",
            "Use a dummy head node and a `tail` pointer to build the output without special cases.",
          ],
          solution: `package main

import (
	"container/heap"
	"fmt"
)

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
	for ; head != nil; head = head.Next {
		out = append(out, head.Val)
	}
	return out
}

// nodeHeap is a min-heap of list nodes by value.
type nodeHeap []*ListNode

func (h nodeHeap) Len() int           { return len(h) }
func (h nodeHeap) Less(i, j int) bool { return h[i].Val < h[j].Val }
func (h nodeHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *nodeHeap) Push(x any)        { *h = append(*h, x.(*ListNode)) }
func (h *nodeHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

func mergeKLists(lists []*ListNode) *ListNode {
	h := &nodeHeap{}
	for _, head := range lists {
		if head != nil {
			*h = append(*h, head)
		}
	}
	heap.Init(h)

	dummy := &ListNode{}
	tail := dummy
	for h.Len() > 0 {
		smallest := heap.Pop(h).(*ListNode)
		tail.Next = smallest
		tail = smallest
		if smallest.Next != nil {
			heap.Push(h, smallest.Next)
		}
	}
	return dummy.Next
}

func main() {
	cases := [][][]int{
		{{1, 4, 5}, {1, 3, 4}, {2, 6}},
		{},
		{{}},
		{{5}, {1, 2}, {}},
		{{-2, 0, 9}, {-3}, {0, 0}},
	}
	for _, c := range cases {
		lists := make([]*ListNode, len(c))
		for i, vals := range c {
			lists[i] = fromSlice(vals)
		}
		fmt.Println(toSlice(mergeKLists(lists)))
	}
}`,
          explain: "The heap holds at most k nodes, and each of the N total nodes is pushed and popped once: O(N log k) time, O(k) extra space. Nodes are relinked, not copied. The alternative is divide and conquer (merge pairs of lists, like merge sort), also O(N log k). This k-way merge is how databases and `sort` on huge files combine sorted runs.",
        },
        {
          id: "median-finder",
          title: "Find median from data stream",
          task: "Implement `MedianFinder`: `AddNum(n)` adds a number from the stream and `FindMedian()` returns the median of everything added so far (the mean of the two middle values when the count is even). Both should be fast: no sorting per query.",
          leetcode: "find-median-from-data-stream",
          starter: `package main

import (
	"container/heap"
	"fmt"
)

type IntHeap []int

func (h IntHeap) Len() int           { return len(h) }
func (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }
func (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *IntHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

var _ heap.Interface = (*IntHeap)(nil) // compile-time check; remove once you use heap

type MedianFinder struct {
	// TODO: a max-heap for the lower half and a min-heap for the upper half.
}

func NewMedianFinder() *MedianFinder {
	return &MedianFinder{}
}

func (m *MedianFinder) AddNum(n int) {
	// TODO
}

func (m *MedianFinder) FindMedian() float64 {
	// TODO
	return 0
}

func main() {
	streams := [][]int{
		{1, 2, 3},
		{5, 15, 1, 3},
		{-1, -2, -3, -4, -5},
		{6, 10, 2, 6, 5, 0},
	}
	for _, s := range streams {
		m := NewMedianFinder()
		var medians []float64
		for _, n := range s {
			m.AddNum(n)
			medians = append(medians, m.FindMedian())
		}
		fmt.Println(medians)
	}
}`,
          expected: `[1 1.5 2]
[5 10 5 4]
[-1 -1.5 -2 -2.5 -3]
[6 8 6 6 6 5.5]`,
          hints: [
            "Split the numbers into a lower half and an upper half. The median only depends on the largest of the lower half and the smallest of the upper half.",
            "Keep the lower half in a max-heap and the upper half in a min-heap. Rebalance after every insert so `low` has the same size as `high` or exactly one more.",
            "With only a min-heap type available, store the lower half negated: push `-n`, and read the max as `-(*low)[0]`. Insert into `low` first, move its max to `high`, then move back if `high` got bigger.",
          ],
          solution: `package main

import (
	"container/heap"
	"fmt"
)

type IntHeap []int

func (h IntHeap) Len() int           { return len(h) }
func (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }
func (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *IntHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

type MedianFinder struct {
	low  *IntHeap // lower half, stored negated so the min-heap acts as a max-heap
	high *IntHeap // upper half
}

func NewMedianFinder() *MedianFinder {
	return &MedianFinder{low: &IntHeap{}, high: &IntHeap{}}
}

func (m *MedianFinder) AddNum(n int) {
	heap.Push(m.low, -n)
	heap.Push(m.high, -heap.Pop(m.low).(int)) // largest of low moves up
	if m.high.Len() > m.low.Len() {
		heap.Push(m.low, -heap.Pop(m.high).(int)) // keep low >= high
	}
}

func (m *MedianFinder) FindMedian() float64 {
	if m.low.Len() > m.high.Len() {
		return float64(-(*m.low)[0])
	}
	return float64(-(*m.low)[0]+(*m.high)[0]) / 2
}

func main() {
	streams := [][]int{
		{1, 2, 3},
		{5, 15, 1, 3},
		{-1, -2, -3, -4, -5},
		{6, 10, 2, 6, 5, 0},
	}
	for _, s := range streams {
		m := NewMedianFinder()
		var medians []float64
		for _, n := range s {
			m.AddNum(n)
			medians = append(medians, m.FindMedian())
		}
		fmt.Println(medians)
	}
}`,
          explain: "Routing every number through `low` and then `high` guarantees every value in `low` is <= every value in `high`; the size check keeps the halves balanced. `AddNum` is O(log n) and `FindMedian` O(1), with O(n) space. Follow-ups: if all numbers are in 0..100, a counting array of 101 buckets makes both O(1); for a sliding window of the last k numbers you need deletions, usually done with lazy deletion or a balanced tree.",
        },
      ],
      interview: [
        { q: "How does container/heap differ from a priority queue class in other languages?", a: "It is a set of algorithms over any type implementing heap.Interface (Len, Less, Swap, Push, Pop), not a concrete type. You own the slice; heap.Push/Pop/Fix/Remove maintain the invariant. It is a little more boilerplate but works with any element type and lets you update priorities in place with heap.Fix if you track indices." },
        { q: "Why is heap.Init O(n) when n pushes would be O(n log n)?", a: "Init sifts down from the last parent to the root. Most nodes are near the bottom and move only a level or two, and the sum of heights over all nodes is O(n)." },
        { q: "For the k largest of n numbers, when would you pick a heap over sorting or quickselect?", a: "A size-k min-heap is O(n log k) time and O(k) memory and works on a stream, so it wins when k is much smaller than n or the data does not fit in memory. Sorting is simplest when n is small. Quickselect is O(n) on average but mutates the input and has an O(n²) worst case." },
      ],
    },
    {
      id: "tries",
      title: "Tries: prefix trees",
      summary: "Store words character by character so prefix lookups cost O(length of the prefix), then use that for autocomplete and grid word search.",
      minutes: 45,
      theory: [
        { type: "p", text: "A trie (prefix tree) stores a set of strings by sharing their common prefixes. Each node represents a prefix; its children extend it by one character, and a flag marks where a complete word ends. Looking up a word or prefix walks one node per character, independent of how many words are stored." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"Starts with\", \"prefix\", \"autocomplete\", \"suggestions\" or \"dictionary of words\".",
          "Many words to search for at once in the same text or grid (a trie lets you search all of them in one pass).",
          "Replacing words by their shortest root, or finding the longest common prefix.",
        ] },
        { type: "code", label: "array children for a-z, map children for anything else", code: "type trieNode struct {\n\tchildren [26]*trieNode // index c-'a'; use map[rune]*trieNode for Unicode\n\tisWord   bool\n}\n\nfunc (t *Trie) Insert(word string) {\n\tn := t.root\n\tfor i := 0; i < len(word); i++ {\n\t\tc := word[i] - 'a'\n\t\tif n.children[c] == nil {\n\t\t\tn.children[c] = &trieNode{}\n\t\t}\n\t\tn = n.children[c]\n\t}\n\tn.isWord = true\n}" },
        { type: "p", text: "Insert and lookup are O(L) for a word of length L. Memory is O(total characters × alphabet) for array children; a `[26]*trieNode` is 208 bytes per node on 64-bit, so a map is lighter for sparse or Unicode alphabets, at the cost of hashing." },
        { type: "tip", text: "Array children have a bonus: walking the children in index order visits words in alphabetical order, so autocomplete results come out sorted for free." },
        { type: "warn", text: "Distinguish \"this prefix exists\" from \"this word exists\". After inserting `apple`, the node for `app` exists but `app` is not a word until you insert it and set `isWord`. Also, indexing a Go string gives bytes; `word[i] - 'a'` is only valid for lower-case ASCII." },
        { type: "p", text: "Tries can carry extra data per node: a count of words passing through (for prefix counting), the word itself at the end node (for grid search), or a short list of the best completions (for search suggestions)." },
      ],
      example: {
        title: "Insert, search and startsWith",
        code: `package main

import "fmt"

type trieNode struct {
	children [26]*trieNode
	isWord   bool
}

type Trie struct {
	root *trieNode
}

func NewTrie() *Trie {
	return &Trie{root: &trieNode{}}
}

func (t *Trie) Insert(word string) {
	n := t.root
	for i := 0; i < len(word); i++ {
		c := word[i] - 'a'
		if n.children[c] == nil {
			n.children[c] = &trieNode{}
		}
		n = n.children[c]
	}
	n.isWord = true
}

// walk returns the node for prefix, or nil if no stored word starts with it.
func (t *Trie) walk(prefix string) *trieNode {
	n := t.root
	for i := 0; i < len(prefix) && n != nil; i++ {
		n = n.children[prefix[i]-'a']
	}
	return n
}

func (t *Trie) Search(word string) bool {
	n := t.walk(word)
	return n != nil && n.isWord
}

func (t *Trie) StartsWith(prefix string) bool {
	return t.walk(prefix) != nil
}

func main() {
	t := NewTrie()
	for _, w := range []string{"apple", "app", "apply", "bat"} {
		t.Insert(w)
	}
	for _, w := range []string{"apple", "app", "appl", "bat", "ba"} {
		fmt.Printf("Search(%q) = %v\\n", w, t.Search(w))
	}
	for _, p := range []string{"appl", "b", "c", ""} {
		fmt.Printf("StartsWith(%q) = %v\\n", p, t.StartsWith(p))
	}
}`,
        output: `Search("apple") = true
Search("app") = true
Search("appl") = false
Search("bat") = true
Search("ba") = false
StartsWith("appl") = true
StartsWith("b") = true
StartsWith("c") = false
StartsWith("") = true`,
        notes: [
          "`walk` is shared by `Search` and `StartsWith`; the only difference is whether the end node must be a word.",
          "The empty prefix returns the root, so every trie \"starts with\" it.",
        ],
      },
      challenges: [
        {
          id: "count-prefix",
          title: "Count words with a prefix",
          task: "Each node stores `pass`, the number of inserted words that go through it. Finish `Insert` (increment `pass` along the path, including the root) and `CountPrefix` (how many inserted words start with `prefix`).",
          leetcode: "counting-words-with-a-given-prefix",
          starter: `package main

import "fmt"

type trieNode struct {
	children [26]*trieNode
	pass     int // words that pass through this node
}

type Trie struct {
	root *trieNode
}

func NewTrie() *Trie {
	return &Trie{root: &trieNode{}}
}

func (t *Trie) Insert(word string) {
	// TODO: create missing nodes and increment pass on the root and every node on the path.
}

func (t *Trie) CountPrefix(prefix string) int {
	// TODO: walk the prefix; a missing node means 0.
	return 0
}

func main() {
	t := NewTrie()
	for _, w := range []string{"pay", "attention", "practice", "attend", "at"} {
		t.Insert(w)
	}
	for _, p := range []string{"at", "att", "pr", "p", "x", "attentions", ""} {
		fmt.Printf("%q: %d\\n", p, t.CountPrefix(p))
	}
}`,
          expected: `"at": 3
"att": 2
"pr": 1
"p": 2
"x": 0
"attentions": 0
"": 5`,
          hints: [
            "Insert walks the same path as in the lesson example; just add one to `pass` on every node it passes, root included.",
            "`CountPrefix` walks the prefix. If a child is nil, no word has that prefix: return 0.",
            "If the walk completes, the answer is the `pass` of the node you stopped on. For the empty prefix that is the root's count: every word.",
          ],
          solution: `package main

import "fmt"

type trieNode struct {
	children [26]*trieNode
	pass     int // words that pass through this node
}

type Trie struct {
	root *trieNode
}

func NewTrie() *Trie {
	return &Trie{root: &trieNode{}}
}

func (t *Trie) Insert(word string) {
	n := t.root
	n.pass++
	for i := 0; i < len(word); i++ {
		c := word[i] - 'a'
		if n.children[c] == nil {
			n.children[c] = &trieNode{}
		}
		n = n.children[c]
		n.pass++
	}
}

func (t *Trie) CountPrefix(prefix string) int {
	n := t.root
	for i := 0; i < len(prefix); i++ {
		n = n.children[prefix[i]-'a']
		if n == nil {
			return 0
		}
	}
	return n.pass
}

func main() {
	t := NewTrie()
	for _, w := range []string{"pay", "attention", "practice", "attend", "at"} {
		t.Insert(w)
	}
	for _, p := range []string{"at", "att", "pr", "p", "x", "attentions", ""} {
		fmt.Printf("%q: %d\\n", p, t.CountPrefix(p))
	}
}`,
          explain: "Storing a counter per node turns \"how many words start with p\" into a single O(|p|) walk, instead of scanning every word with `strings.HasPrefix` (O(n·|p|)). The trie pays off when there are many queries against the same word list. Building it is O(total characters).",
        },
        {
          id: "replace-words",
          title: "Replace words with their roots",
          task: "Given a dictionary of roots and a sentence, replace every word that starts with a root by the shortest such root. Words with no root stay as they are.",
          leetcode: "replace-words",
          starter: `package main

import (
	"fmt"
	"strings"
)

type trieNode struct {
	children [26]*trieNode
	isRoot   bool
}

func replaceWords(dictionary []string, sentence string) string {
	// TODO: insert every root into a trie, then replace each word by the first root found on its path.
	_ = strings.Fields
	return ""
}

func main() {
	fmt.Println(replaceWords([]string{"cat", "bat", "rat"}, "the cattle was rattled by the battery"))
	fmt.Println(replaceWords([]string{"a", "b", "c"}, "aadsfasf absbs bbab cadsfafs"))
	fmt.Println(replaceWords([]string{"catt", "cat", "bat", "rat"}, "the cattle was rattled by the battery"))
	fmt.Println(replaceWords([]string{"go"}, "gopher gone going g"))
}`,
          expected: `the cat was rat by the bat
a a b c
the cat was rat by the bat
go go go g`,
          hints: [
            "Build a trie of the roots once. For each word you only need to walk the trie along that word.",
            "Walk character by character; the first node with `isRoot` set gives the shortest root. If you fall off the trie, keep the word.",
            "Split with `strings.Fields`, replace in place and `strings.Join(words, \" \")`.",
          ],
          solution: `package main

import (
	"fmt"
	"strings"
)

type trieNode struct {
	children [26]*trieNode
	isRoot   bool
}

func (n *trieNode) insert(word string) {
	for i := 0; i < len(word); i++ {
		c := word[i] - 'a'
		if n.children[c] == nil {
			n.children[c] = &trieNode{}
		}
		n = n.children[c]
	}
	n.isRoot = true
}

// shortestRoot returns the shortest root that prefixes word, or word itself.
func (n *trieNode) shortestRoot(word string) string {
	for i := 0; i < len(word); i++ {
		n = n.children[word[i]-'a']
		if n == nil {
			return word
		}
		if n.isRoot {
			return word[:i+1]
		}
	}
	return word
}

func replaceWords(dictionary []string, sentence string) string {
	root := &trieNode{}
	for _, d := range dictionary {
		root.insert(d)
	}
	words := strings.Fields(sentence)
	for i, w := range words {
		words[i] = root.shortestRoot(w)
	}
	return strings.Join(words, " ")
}

func main() {
	fmt.Println(replaceWords([]string{"cat", "bat", "rat"}, "the cattle was rattled by the battery"))
	fmt.Println(replaceWords([]string{"a", "b", "c"}, "aadsfasf absbs bbab cadsfafs"))
	fmt.Println(replaceWords([]string{"catt", "cat", "bat", "rat"}, "the cattle was rattled by the battery"))
	fmt.Println(replaceWords([]string{"go"}, "gopher gone going g"))
}`,
          explain: "Stopping at the first `isRoot` node is what makes the shortest root win, regardless of dictionary order. Building the trie is O(D) for D dictionary characters; each word costs at most its length, so the sentence is O(S). Checking every root against every word with `HasPrefix` would be O(words × roots × L).",
        },
        {
          id: "search-suggestions",
          title: "Search suggestions (autocomplete)",
          task: "For each prefix of `searchWord` as the user types it, return up to three product names that start with that prefix, in alphabetical order. `main` prints one line per typed prefix.",
          leetcode: "search-suggestions-system",
          starter: `package main

import (
	"fmt"
	"slices"
)

type trieNode struct {
	children    [26]*trieNode
	suggestions []string // up to 3 best words under this prefix
}

func suggestedProducts(products []string, searchWord string) [][]string {
	// TODO: sort products, insert each one, and keep the first 3 words in every node you pass.
	_ = slices.Sort[[]string]
	return nil
}

func main() {
	show := func(products []string, search string) {
		for i, s := range suggestedProducts(products, search) {
			fmt.Println(search[:i+1], s)
		}
	}
	show([]string{"mobile", "mouse", "moneypot", "monitor", "mousepad"}, "mouse")
	show([]string{"havana"}, "tatiana")
	show([]string{"bags", "baggage", "banner", "box", "cloths"}, "bags")
}`,
          expected: `m [mobile moneypot monitor]
mo [mobile moneypot monitor]
mou [mouse mousepad]
mous [mouse mousepad]
mouse [mouse mousepad]
t []
ta []
tat []
tati []
tatia []
tatian []
tatiana []
b [baggage bags banner]
ba [baggage bags banner]
bag [baggage bags]
bags [bags]`,
          hints: [
            "If products are inserted in sorted order, the first three words to pass through a node are its three alphabetically smallest completions.",
            "Each node keeps `suggestions []string`; append the product while `len < 3` on every node along its path.",
            "Answer: walk `searchWord` one character at a time. Once you fall off the trie, every remaining prefix gets an empty list, so return exactly `len(searchWord)` entries.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

const maxSuggestions = 3

type trieNode struct {
	children    [26]*trieNode
	suggestions []string // up to 3 best words under this prefix
}

func suggestedProducts(products []string, searchWord string) [][]string {
	sorted := slices.Clone(products)
	slices.Sort(sorted)

	root := &trieNode{}
	for _, p := range sorted {
		n := root
		for i := 0; i < len(p); i++ {
			c := p[i] - 'a'
			if n.children[c] == nil {
				n.children[c] = &trieNode{}
			}
			n = n.children[c]
			if len(n.suggestions) < maxSuggestions {
				n.suggestions = append(n.suggestions, p)
			}
		}
	}

	out := make([][]string, len(searchWord))
	n := root
	for i := 0; i < len(searchWord); i++ {
		if n != nil {
			n = n.children[searchWord[i]-'a']
		}
		if n != nil {
			out[i] = n.suggestions
		} else {
			out[i] = []string{}
		}
	}
	return out
}

func main() {
	show := func(products []string, search string) {
		for i, s := range suggestedProducts(products, search) {
			fmt.Println(search[:i+1], s)
		}
	}
	show([]string{"mobile", "mouse", "moneypot", "monitor", "mousepad"}, "mouse")
	show([]string{"havana"}, "tatiana")
	show([]string{"bags", "baggage", "banner", "box", "cloths"}, "bags")
}`,
          explain: "Precomputing the top 3 in each node makes every keystroke O(1) after an O(1) step down the trie, which is how real autocomplete is shaped (with popularity instead of alphabetical order). Building costs O(n log n) for the sort plus O(total characters). Cloning before sorting avoids mutating the caller's slice. An alternative is sort + binary search for each prefix.",
        },
        {
          id: "word-search-ii",
          title: "Word search II",
          task: "Find every word from `words` that can be traced on the board through horizontally or vertically adjacent cells, using each cell at most once per word. `main` sorts your result.",
          leetcode: "word-search-ii",
          starter: `package main

import (
	"fmt"
	"slices"
)

type trieNode struct {
	children [26]*trieNode
	word     string // set on the node where a word ends
}

func findWords(board [][]byte, words []string) []string {
	// TODO: build a trie of words, then DFS from every cell, following trie children.
	return nil
}

func grid(rows ...string) [][]byte {
	out := make([][]byte, len(rows))
	for i, r := range rows {
		out[i] = []byte(r)
	}
	return out
}

func main() {
	cases := []struct {
		board [][]byte
		words []string
	}{
		{grid("oaan", "etae", "ihkr", "iflv"), []string{"oath", "pea", "eat", "rain"}},
		{grid("ab", "cd"), []string{"abcb"}},
		{grid("a"), []string{"a"}},
		{grid("ab", "cd"), []string{"abdc", "acdb", "ab", "ba", "abcd"}},
	}
	for _, c := range cases {
		got := findWords(c.board, c.words)
		slices.Sort(got)
		fmt.Println(got)
	}
}`,
          expected: `[eat oath]
[]
[a]
[ab abdc acdb ba]`,
          hints: [
            "Searching for each word separately repeats work. Put all words in a trie and do one DFS per starting cell that follows the trie.",
            "DFS(r, c, node): step to `node.children[board[r][c]-'a']`; if nil, stop. If that node has a `word`, record it and clear it so it is not reported twice.",
            "Mark the cell visited by overwriting it with `'#'` before recursing into the four neighbours, and restore it afterwards (backtracking).",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

type trieNode struct {
	children [26]*trieNode
	word     string // set on the node where a word ends
}

const visited = '#'

func findWords(board [][]byte, words []string) []string {
	root := &trieNode{}
	for _, w := range words {
		n := root
		for i := 0; i < len(w); i++ {
			c := w[i] - 'a'
			if n.children[c] == nil {
				n.children[c] = &trieNode{}
			}
			n = n.children[c]
		}
		n.word = w
	}

	rows, cols := len(board), len(board[0])
	var found []string
	var dfs func(r, c int, parent *trieNode)
	dfs = func(r, c int, parent *trieNode) {
		if r < 0 || c < 0 || r >= rows || c >= cols || board[r][c] == visited {
			return
		}
		ch := board[r][c]
		n := parent.children[ch-'a']
		if n == nil {
			return // no word continues this way: prune
		}
		if n.word != "" {
			found = append(found, n.word)
			n.word = "" // report each word once
		}
		board[r][c] = visited
		dfs(r+1, c, n)
		dfs(r-1, c, n)
		dfs(r, c+1, n)
		dfs(r, c-1, n)
		board[r][c] = ch
	}
	for r := range rows {
		for c := range cols {
			dfs(r, c, root)
		}
	}
	return found
}

func grid(rows ...string) [][]byte {
	out := make([][]byte, len(rows))
	for i, r := range rows {
		out[i] = []byte(r)
	}
	return out
}

func main() {
	cases := []struct {
		board [][]byte
		words []string
	}{
		{grid("oaan", "etae", "ihkr", "iflv"), []string{"oath", "pea", "eat", "rain"}},
		{grid("ab", "cd"), []string{"abcb"}},
		{grid("a"), []string{"a"}},
		{grid("ab", "cd"), []string{"abdc", "acdb", "ab", "ba", "abcd"}},
	}
	for _, c := range cases {
		got := findWords(c.board, c.words)
		slices.Sort(got)
		fmt.Println(got)
	}
}`,
          explain: "The trie lets one DFS check all words at once and prunes any path that is not a prefix of some word. Worst case is O(R·C·4·3^(L-1)) for max word length L (each step after the first has at most 3 unvisited directions), plus O(total characters) to build the trie. Clearing `word` after a hit avoids duplicates; a further optimisation removes exhausted leaf nodes from the trie. This is a LeetCode Hard and a favourite at product companies.",
        },
      ],
      interview: [
        { q: "When would you use a trie instead of a hash set of words?", a: "When queries are about prefixes: startsWith, autocomplete, counting words with a prefix, or searching many words at once in a grid or text. A hash set answers exact lookups in O(L) too, but cannot enumerate or prune by prefix." },
        { q: "Array children or map children?", a: "A [26]*node array is fast and keeps children in alphabetical order, but costs 26 pointers per node. A map is compact for large or sparse alphabets (Unicode, URLs) at the cost of hashing and unordered iteration. A sorted slice of (char, child) pairs is a middle ground." },
        { q: "What is the complexity of building and querying a trie?", a: "Building is O(total characters inserted). Insert, search and startsWith are O(L) for a key of length L, independent of how many words are stored. Memory is O(total characters × node size) in the worst case, less when prefixes are shared." },
      ],
    },
  ],
};

export default level;
