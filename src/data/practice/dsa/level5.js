// DSA · Level 5 — Graphs. Schema: see src/data/practice/index.js.
const level = {
  id: "graphs",
  title: "Graphs",
  summary: "Traverse graphs and grids, order dependencies, group with union-find, and find shortest paths.",
  lessons: [
    {
      id: "graph-traversal",
      title: "Graph traversal: BFS, DFS & grids",
      summary: "Represent a graph, walk it without looping forever, treat a grid as a graph, and get shortest paths in unweighted graphs with BFS.",
      minutes: 50,
      theory: [
        { type: "p", text: "A graph is a set of nodes connected by edges, directed or undirected. Trees are graphs with no cycles and one path between any two nodes; general graphs can have cycles, so every traversal needs a `visited` set or it loops forever." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "Explicit: \"n nodes and a list of edges\", \"network\", \"cities connected by roads\", \"friends of friends\".",
          "Implicit: a 2D grid where you move up/down/left/right (\"islands\", \"rooms\", \"rotting oranges\", \"maze\").",
          "State spaces: words that differ by one letter, lock combinations, board positions. Each state is a node.",
          "\"Minimum number of steps/moves\" with equal-cost moves means BFS. \"Count/explore regions\" means BFS or DFS, whichever you write faster.",
        ] },
        { type: "h", text: "Representations" },
        { type: "p", text: "An adjacency list (`[][]int`, where `adj[u]` lists u's neighbours) uses O(V + E) memory and is the default. An adjacency matrix (`[][]bool`, V×V) answers \"is there an edge u-v?\" in O(1) but costs O(V²) memory, so it only suits small, dense graphs. Grids need neither: neighbours are computed from the four direction offsets." },
        { type: "code", label: "BFS template with distances", code: "dist := make([]int, n)\nfor i := range dist {\n\tdist[i] = -1 // -1 = not visited yet\n}\ndist[start] = 0\nqueue := []int{start}\nfor len(queue) > 0 {\n\tu := queue[0]\n\tqueue = queue[1:]\n\tfor _, v := range adj[u] {\n\t\tif dist[v] == -1 { // mark when you enqueue, not when you pop\n\t\t\tdist[v] = dist[u] + 1\n\t\t\tqueue = append(queue, v)\n\t\t}\n\t}\n}" },
        { type: "code", label: "grid neighbours", code: "var dirs = [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}\n\nfor _, d := range dirs {\n\tnr, nc := r+d[0], c+d[1]\n\tif nr < 0 || nc < 0 || nr >= rows || nc >= cols {\n\t\tcontinue\n\t}\n\t// visit (nr, nc)\n}" },
        { type: "p", text: "BFS and DFS both run in O(V + E) time, which for an R×C grid is O(R·C). BFS explores in rings of increasing distance, so the first time it reaches a node is along a shortest path when every edge costs the same. DFS goes deep first and is natural for \"explore the whole region\" and for cycle detection." },
        { type: "warn", text: "In BFS mark a node visited when you enqueue it, not when you dequeue it. Marking late lets the same node enter the queue many times, which turns O(V + E) into something much slower and can blow memory on big grids." },
        { type: "tip", text: "Multi-source BFS: when the question is \"distance to the nearest X\", put every X in the queue at distance 0 before starting. One BFS then answers it for all cells at once (rotting oranges, walls and gates, 01 matrix)." },
      ],
      example: {
        title: "Adjacency list, BFS order, DFS order and shortest distances",
        code: `package main

import "fmt"

func buildAdj(n int, edges [][2]int) [][]int {
	adj := make([][]int, n)
	for _, e := range edges {
		adj[e[0]] = append(adj[e[0]], e[1])
		adj[e[1]] = append(adj[e[1]], e[0]) // undirected: add both ways
	}
	return adj
}

// bfs returns the visit order and the edge-count distance to every node (-1 = unreachable).
func bfs(adj [][]int, start int) ([]int, []int) {
	dist := make([]int, len(adj))
	for i := range dist {
		dist[i] = -1
	}
	dist[start] = 0
	order := []int{}
	queue := []int{start}
	for len(queue) > 0 {
		u := queue[0]
		queue = queue[1:]
		order = append(order, u)
		for _, v := range adj[u] {
			if dist[v] == -1 {
				dist[v] = dist[u] + 1
				queue = append(queue, v)
			}
		}
	}
	return order, dist
}

func dfs(adj [][]int, u int, seen []bool, order []int) []int {
	seen[u] = true
	order = append(order, u)
	for _, v := range adj[u] {
		if !seen[v] {
			order = dfs(adj, v, seen, order)
		}
	}
	return order
}

func main() {
	// 0 - 1 - 3
	// |       |
	// 2 ----- 4 - 5      6 (isolated)
	edges := [][2]int{{0, 1}, {0, 2}, {1, 3}, {2, 4}, {3, 4}, {4, 5}}
	adj := buildAdj(7, edges)
	fmt.Println("adj:", adj)

	order, dist := bfs(adj, 0)
	fmt.Println("bfs order:", order)
	fmt.Println("distance: ", dist)
	fmt.Println("dfs order:", dfs(adj, 0, make([]bool, 7), nil))

	matrix := make([][]bool, 7)
	for i := range matrix {
		matrix[i] = make([]bool, 7)
	}
	for _, e := range edges {
		matrix[e[0]][e[1]], matrix[e[1]][e[0]] = true, true
	}
	fmt.Println("edge 3-4?", matrix[3][4], "edge 0-5?", matrix[0][5])
}`,
        output: `adj: [[1 2] [0 3] [0 4] [1 4] [2 3 5] [4] []]
bfs order: [0 1 2 3 4 5]
distance:  [0 1 1 2 2 3 -1]
dfs order: [0 1 3 4 2 5]
edge 3-4? true edge 0-5? false`,
        notes: [
          "Node 6 has no edges, so BFS never reaches it and its distance stays -1. Disconnected graphs need an outer loop over every node to visit all components.",
          "The visit order depends on the order of each adjacency list. Fixed input gives fixed output; if you build adjacency from a map, sort it first.",
        ],
      },
      challenges: [
        {
          id: "flood-fill",
          title: "Flood fill",
          task: "Starting at `(sr, sc)`, recolour the start pixel and every pixel connected to it 4-directionally that has the same original colour. Return the image.",
          leetcode: "flood-fill",
          starter: `package main

import "fmt"

func floodFill(image [][]int, sr, sc, color int) [][]int {
	// TODO: DFS from (sr, sc), recolouring cells that have the original colour.
	return image
}

func main() {
	fmt.Println(floodFill([][]int{{1, 1, 1}, {1, 1, 0}, {1, 0, 1}}, 1, 1, 2))
	fmt.Println(floodFill([][]int{{0, 0, 0}, {0, 0, 0}}, 0, 0, 0))
	fmt.Println(floodFill([][]int{{0, 0, 0}, {0, 1, 1}}, 1, 1, 1))
	fmt.Println(floodFill([][]int{{0, 0, 0}, {0, 1, 1}}, 0, 0, 3))
}`,
          expected: `[[2 2 2] [2 2 0] [2 0 1]]
[[0 0 0] [0 0 0]]
[[0 0 0] [0 1 1]]
[[3 3 3] [3 1 1]]`,
          hints: [
            "This is the grid traversal template: a region of same-coloured cells is a connected component.",
            "Remember the original colour, then DFS: if out of bounds or not the original colour, return; otherwise recolour and recurse four ways.",
            "Edge case: if the new colour equals the original, return immediately, otherwise the recolouring never marks cells as done and the DFS loops forever.",
          ],
          solution: `package main

import "fmt"

func floodFill(image [][]int, sr, sc, color int) [][]int {
	original := image[sr][sc]
	if original == color {
		return image
	}
	var fill func(r, c int)
	fill = func(r, c int) {
		if r < 0 || c < 0 || r >= len(image) || c >= len(image[0]) || image[r][c] != original {
			return
		}
		image[r][c] = color // recolouring doubles as the visited mark
		fill(r+1, c)
		fill(r-1, c)
		fill(r, c+1)
		fill(r, c-1)
	}
	fill(sr, sc)
	return image
}

func main() {
	fmt.Println(floodFill([][]int{{1, 1, 1}, {1, 1, 0}, {1, 0, 1}}, 1, 1, 2))
	fmt.Println(floodFill([][]int{{0, 0, 0}, {0, 0, 0}}, 0, 0, 0))
	fmt.Println(floodFill([][]int{{0, 0, 0}, {0, 1, 1}}, 1, 1, 1))
	fmt.Println(floodFill([][]int{{0, 0, 0}, {0, 1, 1}}, 0, 0, 3))
}`,
          explain: "Changing the colour marks the cell as visited, so no separate `visited` grid is needed. That only works when the new colour differs, hence the early return. O(R·C) time and O(R·C) worst-case recursion depth; a BFS with a slice queue avoids deep recursion on huge images.",
        },
        {
          id: "number-of-islands",
          title: "Number of islands",
          task: "In a grid of `'1'` (land) and `'0'` (water), count the islands: groups of land connected horizontally or vertically.",
          leetcode: "number-of-islands",
          starter: `package main

import "fmt"

func numIslands(grid [][]byte) int {
	// TODO: for each unvisited land cell, count one island and sink the whole island.
	return 0
}

func grid(rows ...string) [][]byte {
	out := make([][]byte, len(rows))
	for i, r := range rows {
		out[i] = []byte(r)
	}
	return out
}

func main() {
	fmt.Println(numIslands(grid("11110", "11010", "11000", "00000")))
	fmt.Println(numIslands(grid("11000", "11000", "00100", "00011")))
	fmt.Println(numIslands(grid("000", "000")))
	fmt.Println(numIslands(grid("1")))
	fmt.Println(numIslands(grid("10101", "01010", "10101")))
}`,
          expected: `1
3
0
1
8`,
          hints: [
            "Count connected components: scan every cell, and every time you find land that has not been visited, that is a new island.",
            "After counting it, run a DFS (or BFS) from that cell that visits the whole island so it is not counted again.",
            "Overwrite visited land with `'0'` (\"sink\" it) instead of keeping a separate visited grid.",
          ],
          solution: `package main

import "fmt"

func numIslands(grid [][]byte) int {
	rows, cols := len(grid), len(grid[0])
	var sink func(r, c int)
	sink = func(r, c int) {
		if r < 0 || c < 0 || r >= rows || c >= cols || grid[r][c] != '1' {
			return
		}
		grid[r][c] = '0'
		sink(r+1, c)
		sink(r-1, c)
		sink(r, c+1)
		sink(r, c-1)
	}
	islands := 0
	for r := range rows {
		for c := range cols {
			if grid[r][c] == '1' {
				islands++
				sink(r, c)
			}
		}
	}
	return islands
}

func grid(rows ...string) [][]byte {
	out := make([][]byte, len(rows))
	for i, r := range rows {
		out[i] = []byte(r)
	}
	return out
}

func main() {
	fmt.Println(numIslands(grid("11110", "11010", "11000", "00000")))
	fmt.Println(numIslands(grid("11000", "11000", "00100", "00011")))
	fmt.Println(numIslands(grid("000", "000")))
	fmt.Println(numIslands(grid("1")))
	fmt.Println(numIslands(grid("10101", "01010", "10101")))
}`,
          explain: "Each cell is sunk at most once, so the whole scan is O(R·C) time; recursion depth can reach O(R·C) on one giant island. The checkerboard case shows diagonal neighbours do not connect. Mention to the interviewer that you mutate the input; if that is not allowed, use a `[][]bool` visited grid. Union-find (next lessons) solves it too and handles islands being added over time.",
        },
        {
          id: "shortest-path-binary-matrix",
          title: "Shortest path in a binary matrix",
          task: "In an n×n grid, `0` cells are open and `1` cells are blocked. Return the number of cells on the shortest path from the top-left to the bottom-right, moving in any of the 8 directions, or -1 if there is none.",
          leetcode: "shortest-path-in-binary-matrix",
          starter: `package main

import "fmt"

func shortestPathBinaryMatrix(grid [][]int) int {
	// TODO: BFS from (0, 0); the first time you pop the target, its distance is the answer.
	return 0
}

func main() {
	fmt.Println(shortestPathBinaryMatrix([][]int{{0, 1}, {1, 0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{0, 0, 0}, {1, 1, 0}, {1, 1, 0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{1, 0, 0}, {1, 1, 0}, {1, 1, 0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{0, 1, 1}, {1, 1, 1}, {1, 1, 0}}))
}`,
          expected: `2
4
-1
1
-1`,
          hints: [
            "Every move costs 1, so BFS finds the shortest path: the first time BFS reaches a cell is along a shortest route.",
            "Check the start and end cells first: if either is blocked, return -1. Store the path length in the grid cell or in a `dist` grid.",
            "Use 8 direction offsets (every dr, dc in -1..1 except 0,0). Mark cells visited when you enqueue them.",
          ],
          solution: `package main

import "fmt"

func shortestPathBinaryMatrix(grid [][]int) int {
	n := len(grid)
	if grid[0][0] != 0 || grid[n-1][n-1] != 0 {
		return -1
	}
	dist := make([][]int, n)
	for i := range dist {
		dist[i] = make([]int, n)
	}
	dist[0][0] = 1 // path length counts cells
	queue := [][2]int{{0, 0}}
	for len(queue) > 0 {
		cell := queue[0]
		queue = queue[1:]
		r, c := cell[0], cell[1]
		if r == n-1 && c == n-1 {
			return dist[r][c]
		}
		for dr := -1; dr <= 1; dr++ {
			for dc := -1; dc <= 1; dc++ {
				nr, nc := r+dr, c+dc
				if nr < 0 || nc < 0 || nr >= n || nc >= n || grid[nr][nc] != 0 || dist[nr][nc] != 0 {
					continue
				}
				dist[nr][nc] = dist[r][c] + 1
				queue = append(queue, [2]int{nr, nc})
			}
		}
	}
	return -1
}

func main() {
	fmt.Println(shortestPathBinaryMatrix([][]int{{0, 1}, {1, 0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{0, 0, 0}, {1, 1, 0}, {1, 1, 0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{1, 0, 0}, {1, 1, 0}, {1, 1, 0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{0}}))
	fmt.Println(shortestPathBinaryMatrix([][]int{{0, 1, 1}, {1, 1, 1}, {1, 1, 0}}))
}`,
          explain: "A `dist` of 0 doubles as \"not visited\" because real distances start at 1. The (0, 0) offset is skipped automatically since the current cell is already visited. O(n²) time and space. DFS would find a path, but not necessarily the shortest: reaching for DFS here is the most common mistake.",
        },
        {
          id: "word-ladder",
          title: "Word ladder",
          task: "Transform `beginWord` into `endWord` changing one letter at a time, where every intermediate word must be in `wordList`. Return the number of words in the shortest sequence (including both ends), or 0 if impossible.",
          leetcode: "word-ladder",
          starter: `package main

import "fmt"

func ladderLength(beginWord, endWord string, wordList []string) int {
	// TODO: BFS over words; neighbours are dictionary words one letter away.
	return 0
}

func main() {
	fmt.Println(ladderLength("hit", "cog", []string{"hot", "dot", "dog", "lot", "log", "cog"}))
	fmt.Println(ladderLength("hit", "cog", []string{"hot", "dot", "dog", "lot", "log"}))
	fmt.Println(ladderLength("a", "c", []string{"a", "b", "c"}))
	fmt.Println(ladderLength("cold", "warm", []string{"cord", "card", "ward", "warm", "worm", "word", "wold"}))
}`,
          expected: `5
0
2
5`,
          hints: [
            "Words are nodes and \"differs by one letter\" is an edge. Every step costs 1, so it is shortest path by BFS on an implicit graph.",
            "Put the word list in a `map[string]bool`. If `endWord` is not in it, return 0.",
            "To find neighbours, try every position and every letter a-z and check the set: O(L·26) per word, much cheaper than comparing against every word. Delete a word from the set when you enqueue it; that is your visited mark.",
          ],
          solution: `package main

import "fmt"

func ladderLength(beginWord, endWord string, wordList []string) int {
	words := make(map[string]bool, len(wordList))
	for _, w := range wordList {
		words[w] = true
	}
	if !words[endWord] {
		return 0
	}
	delete(words, beginWord)
	queue := []string{beginWord}
	for steps := 1; len(queue) > 0; steps++ {
		size := len(queue)
		for _, word := range queue[:size] {
			if word == endWord {
				return steps
			}
			buf := []byte(word)
			for i := range buf {
				original := buf[i]
				for ch := byte('a'); ch <= 'z'; ch++ {
					buf[i] = ch
					next := string(buf)
					if words[next] {
						delete(words, next) // visited
						queue = append(queue, next)
					}
				}
				buf[i] = original
			}
		}
		queue = queue[size:]
	}
	return 0
}

func main() {
	fmt.Println(ladderLength("hit", "cog", []string{"hot", "dot", "dog", "lot", "log", "cog"}))
	fmt.Println(ladderLength("hit", "cog", []string{"hot", "dot", "dog", "lot", "log"}))
	fmt.Println(ladderLength("a", "c", []string{"a", "b", "c"}))
	fmt.Println(ladderLength("cold", "warm", []string{"cord", "card", "ward", "warm", "worm", "word", "wold"}))
}`,
          explain: "Processing the queue level by level gives the step count without storing a distance per word. Each word is enqueued once, and generating its neighbours costs O(26·L) string builds of length L, so the total is O(N·26·L²) time and O(N·L) space for N words. Bidirectional BFS (expanding from both ends, always the smaller frontier) is the standard speed-up to mention for this LeetCode Hard.",
        },
      ],
      interview: [
        { q: "Why does BFS give shortest paths but DFS does not?", a: "BFS visits nodes in order of distance: everything at distance d is dequeued before anything at d+1, so the first visit to a node uses the fewest edges. DFS follows one branch as deep as it goes and can reach a node by a long route first. This only holds when every edge has the same cost; weighted graphs need Dijkstra." },
        { q: "Adjacency list or adjacency matrix?", a: "A list costs O(V + E) memory and iterating neighbours is proportional to the degree, which suits the sparse graphs most problems have. A matrix costs O(V²) but gives O(1) edge lookups, so it suits small dense graphs or algorithms like Floyd-Warshall." },
        { q: "How do you traverse a graph that is not connected?", a: "Loop over every node and start a BFS/DFS from each one that has not been visited. The number of times you start a new traversal is the number of connected components." },
      ],
    },
    {
      id: "topological-sort",
      title: "Topological sort & cycle detection",
      summary: "Order tasks so every dependency comes first, using Kahn's in-degree algorithm or DFS colouring, and detect when no order exists.",
      minutes: 45,
      theory: [
        { type: "p", text: "A topological order of a directed graph lists every node so that each edge u → v has u before v. It exists exactly when the graph has no directed cycle (a DAG). Think build systems, package installs, database migrations, course prerequisites and spreadsheet recalculation." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"Prerequisites\", \"depends on\", \"must happen before\", \"build order\", \"schedule\".",
          "\"Is it possible to finish all ...?\" is cycle detection in a directed graph.",
          "An ordering is implied by a sorted list of items (alien dictionary): adjacent items give you edges.",
        ] },
        { type: "h", text: "Kahn's algorithm (BFS on in-degrees)" },
        { type: "code", label: "Kahn's algorithm", code: "indeg := make([]int, n)\nfor _, e := range edges { // e = [from, to]\n\tadj[e[0]] = append(adj[e[0]], e[1])\n\tindeg[e[1]]++\n}\nqueue := []int{}\nfor v := range n {\n\tif indeg[v] == 0 {\n\t\tqueue = append(queue, v) // nothing left to wait for\n\t}\n}\norder := []int{}\nfor len(queue) > 0 {\n\tu := queue[0]\n\tqueue = queue[1:]\n\torder = append(order, u)\n\tfor _, v := range adj[u] {\n\t\tindeg[v]--\n\t\tif indeg[v] == 0 {\n\t\t\tqueue = append(queue, v)\n\t\t}\n\t}\n}\n// len(order) < n  ⇒  a cycle blocked some nodes" },
        { type: "h", text: "DFS with three colours" },
        { type: "p", text: "Mark each node white (unvisited), grey (on the current DFS path) or black (finished). Reaching a grey node means you followed an edge back into the current path: a cycle. Appending each node when it turns black produces a reverse topological order." },
        { type: "p", text: "Both approaches are O(V + E) time and space. Kahn's is iterative, so it cannot overflow the stack, and it detects cycles by counting. DFS colouring is shorter when you only need a yes/no answer." },
        { type: "warn", text: "Get the edge direction right. In course schedule, `[a, b]` means \"take b before a\", so the edge is b → a. Swapping it silently produces a reversed order. Also, an undirected graph's cycle check is different: there you only need to ignore the edge back to the parent." },
        { type: "tip", text: "Many orders are usually valid. When a single answer is required (or you want deterministic output), replace Kahn's queue with a min-heap so you always take the smallest available node. That gives the lexicographically smallest topological order." },
      ],
      example: {
        title: "Build order with Kahn's algorithm, cycle check with DFS colours",
        code: `package main

import "fmt"

// buildOrder returns a topological order of names, or nil if there is a cycle.
// deps[i] = [a, b] means a must be built before b.
func buildOrder(names []string, deps [][2]int) []string {
	n := len(names)
	adj := make([][]int, n)
	indeg := make([]int, n)
	for _, d := range deps {
		adj[d[0]] = append(adj[d[0]], d[1])
		indeg[d[1]]++
	}
	queue := []int{}
	for v := range n {
		if indeg[v] == 0 {
			queue = append(queue, v)
		}
	}
	var order []string
	for len(queue) > 0 {
		u := queue[0]
		queue = queue[1:]
		order = append(order, names[u])
		for _, v := range adj[u] {
			indeg[v]--
			if indeg[v] == 0 {
				queue = append(queue, v)
			}
		}
	}
	if len(order) < n {
		return nil
	}
	return order
}

const (
	white = iota // not visited
	grey         // on the current path
	black        // finished
)

func hasCycle(n int, edges [][2]int) bool {
	adj := make([][]int, n)
	for _, e := range edges {
		adj[e[0]] = append(adj[e[0]], e[1])
	}
	color := make([]int, n)
	var visit func(u int) bool
	visit = func(u int) bool {
		color[u] = grey
		for _, v := range adj[u] {
			if color[v] == grey || (color[v] == white && visit(v)) {
				return true
			}
		}
		color[u] = black
		return false
	}
	for u := range n {
		if color[u] == white && visit(u) {
			return true
		}
	}
	return false
}

func main() {
	names := []string{"config", "db", "cache", "api", "worker", "main"}
	deps := [][2]int{{0, 1}, {0, 2}, {1, 3}, {2, 3}, {1, 4}, {3, 5}, {4, 5}}
	fmt.Println("build order:", buildOrder(names, deps))

	cyclic := append(deps, [2]int{5, 0}) // main -> config closes a loop
	fmt.Println("with cycle: ", buildOrder(names, cyclic))

	fmt.Println("hasCycle(deps):  ", hasCycle(6, deps))
	fmt.Println("hasCycle(cyclic):", hasCycle(6, cyclic))
}`,
        output: `build order: [config db cache worker api main]
with cycle:  []
hasCycle(deps):   false
hasCycle(cyclic): true`,
        notes: [
          "With a cycle, the nodes on it never reach in-degree 0, so Kahn's produces fewer than n nodes. That count is the cycle check.",
          "The grey state is what makes directed cycle detection work. A plain visited flag would wrongly report a cycle for a diamond such as config → db → api and config → cache → api.",
        ],
      },
      challenges: [
        {
          id: "find-sources",
          title: "Nodes with no incoming edges",
          task: "In a directed acyclic graph, return in ascending order every node with no incoming edges. These are the smallest set of starting points from which every node can be reached, and the seeds of Kahn's queue.",
          leetcode: "minimum-number-of-vertices-to-reach-all-nodes",
          starter: `package main

import "fmt"

func findSmallestSetOfVertices(n int, edges [][]int) []int {
	// TODO: compute in-degrees and return the nodes where it is 0.
	return nil
}

func main() {
	fmt.Println(findSmallestSetOfVertices(6, [][]int{{0, 1}, {0, 2}, {2, 5}, {3, 4}, {4, 2}}))
	fmt.Println(findSmallestSetOfVertices(5, [][]int{{0, 1}, {2, 1}, {3, 1}, {1, 4}, {2, 4}}))
	fmt.Println(findSmallestSetOfVertices(3, [][]int{}))
	fmt.Println(findSmallestSetOfVertices(3, [][]int{{0, 1}, {1, 2}}))
}`,
          expected: `[0 3]
[0 2 3]
[0 1 2]
[0]`,
          hints: [
            "A node with an incoming edge can be reached from somewhere else, so it never needs to be a starting point.",
            "Count in-degrees in a slice of length n (or just mark \"has incoming\" with a `[]bool`).",
            "Loop `v` from 0 to n-1 and collect those with in-degree 0; the result is already in ascending order.",
          ],
          solution: `package main

import "fmt"

func findSmallestSetOfVertices(n int, edges [][]int) []int {
	hasIncoming := make([]bool, n)
	for _, e := range edges {
		hasIncoming[e[1]] = true
	}
	sources := []int{}
	for v := range n {
		if !hasIncoming[v] {
			sources = append(sources, v)
		}
	}
	return sources
}

func main() {
	fmt.Println(findSmallestSetOfVertices(6, [][]int{{0, 1}, {0, 2}, {2, 5}, {3, 4}, {4, 2}}))
	fmt.Println(findSmallestSetOfVertices(5, [][]int{{0, 1}, {2, 1}, {3, 1}, {1, 4}, {2, 4}}))
	fmt.Println(findSmallestSetOfVertices(3, [][]int{}))
	fmt.Println(findSmallestSetOfVertices(3, [][]int{{0, 1}, {1, 2}}))
}`,
          explain: "In a DAG every node is reachable from some node with in-degree 0 (walk edges backwards and you must stop at one), and those nodes cannot be reached from anything else, so they are exactly the answer. O(V + E) time, O(V) space. In-degree counting is the first half of Kahn's algorithm.",
        },
        {
          id: "course-schedule",
          title: "Course schedule",
          task: "There are `numCourses` courses. `prerequisites[i] = [a, b]` means you must take b before a. Return whether you can finish every course, i.e. whether the dependency graph has no cycle.",
          leetcode: "course-schedule",
          starter: `package main

import "fmt"

func canFinish(numCourses int, prerequisites [][]int) bool {
	// TODO: build edges b -> a and look for a directed cycle (DFS colours or Kahn's count).
	return false
}

func main() {
	fmt.Println(canFinish(2, [][]int{{1, 0}}))
	fmt.Println(canFinish(2, [][]int{{1, 0}, {0, 1}}))
	fmt.Println(canFinish(4, [][]int{{1, 0}, {2, 1}, {3, 2}, {1, 3}}))
	fmt.Println(canFinish(3, [][]int{}))
	fmt.Println(canFinish(1, [][]int{{0, 0}}))
	fmt.Println(canFinish(4, [][]int{{1, 0}, {2, 0}, {3, 1}, {3, 2}}))
}`,
          expected: `true
false
false
true
false
true`,
          hints: [
            "You can finish everything exactly when the prerequisite graph has no directed cycle.",
            "DFS with three colours: grey means \"on the current path\". Meeting a grey node again is a cycle.",
            "Remember to start a DFS from every white node, because the graph may be disconnected. A self-loop `[0, 0]` is a cycle too.",
          ],
          solution: `package main

import "fmt"

const (
	white = iota
	grey
	black
)

func canFinish(numCourses int, prerequisites [][]int) bool {
	adj := make([][]int, numCourses)
	for _, p := range prerequisites {
		adj[p[1]] = append(adj[p[1]], p[0]) // take p[1] before p[0]
	}
	color := make([]int, numCourses)
	var cyclic func(u int) bool
	cyclic = func(u int) bool {
		color[u] = grey
		for _, v := range adj[u] {
			if color[v] == grey || (color[v] == white && cyclic(v)) {
				return true
			}
		}
		color[u] = black
		return false
	}
	for u := range numCourses {
		if color[u] == white && cyclic(u) {
			return false
		}
	}
	return true
}

func main() {
	fmt.Println(canFinish(2, [][]int{{1, 0}}))
	fmt.Println(canFinish(2, [][]int{{1, 0}, {0, 1}}))
	fmt.Println(canFinish(4, [][]int{{1, 0}, {2, 1}, {3, 2}, {1, 3}}))
	fmt.Println(canFinish(3, [][]int{}))
	fmt.Println(canFinish(1, [][]int{{0, 0}}))
	fmt.Println(canFinish(4, [][]int{{1, 0}, {2, 0}, {3, 1}, {3, 2}}))
}`,
          explain: "Black nodes are fully explored and known to be cycle-free, so they are never re-entered: every node and edge is processed once, O(V + E) time and O(V + E) space. The last case is a diamond, which has two paths to course 3 but no cycle; a single visited flag would get it wrong.",
        },
        {
          id: "course-schedule-ii",
          title: "Course schedule II",
          task: "Return an order in which to take all courses (`[a, b]` means b before a), or an empty slice if impossible. Several orders are usually valid; return the one where, whenever more than one course is available, you take the smallest-numbered one.",
          leetcode: "course-schedule-ii",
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

func findOrder(numCourses int, prerequisites [][]int) []int {
	// TODO: Kahn's algorithm with a min-heap instead of a FIFO queue.
	return []int{}
}

func main() {
	fmt.Println(findOrder(2, [][]int{{1, 0}}))
	fmt.Println(findOrder(4, [][]int{{1, 0}, {2, 0}, {3, 1}, {3, 2}}))
	fmt.Println(findOrder(1, [][]int{}))
	fmt.Println(findOrder(3, [][]int{{0, 1}, {1, 2}, {2, 0}}))
	fmt.Println(findOrder(6, [][]int{{3, 0}, {3, 1}, {4, 3}, {5, 2}, {1, 5}}))
}`,
          expected: `[0 1]
[0 1 2 3]
[0]
[]
[0 2 5 1 3 4]`,
          hints: [
            "Kahn's algorithm produces an order directly: repeatedly take a course whose prerequisites are all done.",
            "Build `adj[b]` = courses unlocked by b and `indeg[a]`. Push every course with in-degree 0 onto a min-heap, then pop, append, and decrement its neighbours, pushing any that reach 0.",
            "If the order has fewer than `numCourses` entries, a cycle blocked the rest: return `[]int{}`.",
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

func findOrder(numCourses int, prerequisites [][]int) []int {
	adj := make([][]int, numCourses)
	indeg := make([]int, numCourses)
	for _, p := range prerequisites {
		adj[p[1]] = append(adj[p[1]], p[0])
		indeg[p[0]]++
	}
	ready := &IntHeap{}
	for c := range numCourses {
		if indeg[c] == 0 {
			*ready = append(*ready, c)
		}
	}
	heap.Init(ready)
	order := make([]int, 0, numCourses)
	for ready.Len() > 0 {
		c := heap.Pop(ready).(int)
		order = append(order, c)
		for _, next := range adj[c] {
			indeg[next]--
			if indeg[next] == 0 {
				heap.Push(ready, next)
			}
		}
	}
	if len(order) < numCourses {
		return []int{}
	}
	return order
}

func main() {
	fmt.Println(findOrder(2, [][]int{{1, 0}}))
	fmt.Println(findOrder(4, [][]int{{1, 0}, {2, 0}, {3, 1}, {3, 2}}))
	fmt.Println(findOrder(1, [][]int{}))
	fmt.Println(findOrder(3, [][]int{{0, 1}, {1, 2}, {2, 0}}))
	fmt.Println(findOrder(6, [][]int{{3, 0}, {3, 1}, {4, 3}, {5, 2}, {1, 5}}))
}`,
          explain: "With a FIFO queue Kahn's is O(V + E); the min-heap makes each step O(log V), so O(V log V + E), in exchange for a unique, lexicographically smallest order. In the last case 1 cannot be taken until 5 is done, which is why 2 and 5 come before it. LeetCode accepts any valid order, so in an interview the plain queue is fine; mention the heap if they ask for a canonical answer.",
        },
        {
          id: "alien-dictionary",
          title: "Alien dictionary",
          task: "`words` are sorted in an alien language that uses lower-case letters in an unknown order. Return the letters that appear, in an order consistent with the sorting; when several letters are available pick the alphabetically smallest first. Return `\"\"` if the input is inconsistent.",
          leetcode: "alien-dictionary",
          starter: `package main

import "fmt"

func alienOrder(words []string) string {
	// TODO: derive edges from adjacent words, then topologically sort the letters.
	return ""
}

func main() {
	fmt.Printf("%q\\n", alienOrder([]string{"wrt", "wrf", "er", "ett", "rftt"}))
	fmt.Printf("%q\\n", alienOrder([]string{"z", "x"}))
	fmt.Printf("%q\\n", alienOrder([]string{"z", "x", "z"}))
	fmt.Printf("%q\\n", alienOrder([]string{"abc", "ab"}))
	fmt.Printf("%q\\n", alienOrder([]string{"ab", "adc"}))
}`,
          expected: `"wertf"
"zx"
""
""
"abcd"`,
          hints: [
            "Only adjacent words give information: the first position where they differ says `w1[j]` comes before `w2[j]`. Letters after that position say nothing.",
            "If no position differs and the first word is longer (`\"abc\"` before `\"ab\"`), the input is invalid. Record every letter that appears, even ones with no edges.",
            "Run Kahn's over the 26 letters: repeatedly take the smallest present letter with in-degree 0. If you output fewer letters than appear, there is a cycle: return `\"\"`. Avoid duplicate edges or the in-degrees will be wrong.",
          ],
          solution: `package main

import "fmt"

const alphabet = 26

func alienOrder(words []string) string {
	var present [alphabet]bool
	var edge [alphabet][alphabet]bool
	var indeg [alphabet]int
	letters := 0
	for _, w := range words {
		for i := 0; i < len(w); i++ {
			if !present[w[i]-'a'] {
				present[w[i]-'a'] = true
				letters++
			}
		}
	}
	for i := 0; i+1 < len(words); i++ {
		a, b := words[i], words[i+1]
		j := 0
		for j < len(a) && j < len(b) && a[j] == b[j] {
			j++
		}
		if j == len(a) || j == len(b) {
			if len(a) > len(b) {
				return "" // a longer word cannot come before its own prefix
			}
			continue
		}
		u, v := a[j]-'a', b[j]-'a'
		if !edge[u][v] {
			edge[u][v] = true
			indeg[v]++
		}
	}

	var order []byte
	var done [alphabet]bool
	for len(order) < letters {
		next := -1
		for c := range alphabet {
			if present[c] && !done[c] && indeg[c] == 0 {
				next = c // smallest available letter
				break
			}
		}
		if next == -1 {
			return "" // every remaining letter waits on another: a cycle
		}
		done[next] = true
		order = append(order, byte('a'+next))
		for v := range alphabet {
			if edge[next][v] {
				indeg[v]--
			}
		}
	}
	return string(order)
}

func main() {
	fmt.Printf("%q\\n", alienOrder([]string{"wrt", "wrf", "er", "ett", "rftt"}))
	fmt.Printf("%q\\n", alienOrder([]string{"z", "x"}))
	fmt.Printf("%q\\n", alienOrder([]string{"z", "x", "z"}))
	fmt.Printf("%q\\n", alienOrder([]string{"abc", "ab"}))
	fmt.Printf("%q\\n", alienOrder([]string{"ab", "adc"}))
}`,
          explain: "The hard part is building the graph: one edge per adjacent pair, from the first differing letter, plus the prefix rule. After that it is a plain topological sort. With a fixed 26-letter alphabet an adjacency matrix and a linear scan for the next letter are simpler than a heap: O(C) to read all C characters plus O(26²) for the sort. In the last case b → d is the only constraint, so a, b, c, d is the smallest valid order.",
        },
      ],
      interview: [
        { q: "Kahn's algorithm or DFS for topological sort?", a: "Both are O(V + E). Kahn's is iterative (no recursion depth issues), naturally detects cycles by counting output nodes, and is easy to adapt (min-heap for lexicographic order, levels for parallel scheduling). DFS is shorter for a pure cycle check, and its post-order reversed is a topological order." },
        { q: "Why does directed cycle detection need three colours?", a: "A node that is already visited but finished (black) can be reached again by a different path without any cycle, as in a diamond. Only an edge to a node still on the current recursion stack (grey) closes a cycle. Undirected graphs just need visited plus ignoring the parent edge." },
        { q: "How would you find the minimum number of semesters to finish all courses if you can take any number per semester?", a: "Run Kahn's level by level: everything with in-degree 0 is one semester, then process the whole queue level at a time. The number of levels is the answer (the longest path in the DAG), or -1 if not all nodes are processed." },
      ],
    },
    {
      id: "union-find",
      title: "Union-find (disjoint set union)",
      summary: "Merge groups and ask \"are these connected?\" in near-constant time with path compression and union by rank.",
      minutes: 40,
      theory: [
        { type: "p", text: "Union-find keeps a collection of disjoint sets. Each set is a tree of parent pointers whose root is the set's representative. `Find(x)` follows parents to the root; `Union(a, b)` links one root under the other. Two elements are connected exactly when they have the same root." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"Connected components\", \"groups\", \"provinces\", \"friend circles\", \"merge accounts\".",
          "Edges arrive one at a time and you need connectivity after each (dynamic connectivity, number of islands II).",
          "\"Which edge creates a cycle?\" in an undirected graph: the edge whose endpoints are already connected.",
          "Equivalence relations: `a == b` constraints, synonyms, Kruskal's minimum spanning tree.",
        ] },
        { type: "code", label: "DSU with path compression and union by rank", code: "type DSU struct {\n\tparent, rank []int\n\tcount        int // number of disjoint sets\n}\n\nfunc NewDSU(n int) *DSU {\n\td := &DSU{parent: make([]int, n), rank: make([]int, n), count: n}\n\tfor i := range d.parent {\n\t\td.parent[i] = i // everyone starts as their own root\n\t}\n\treturn d\n}\n\nfunc (d *DSU) Find(x int) int {\n\tif d.parent[x] != x {\n\t\td.parent[x] = d.Find(d.parent[x]) // path compression\n\t}\n\treturn d.parent[x]\n}\n\nfunc (d *DSU) Union(a, b int) bool {\n\tra, rb := d.Find(a), d.Find(b)\n\tif ra == rb {\n\t\treturn false // already connected\n\t}\n\tif d.rank[ra] < d.rank[rb] {\n\t\tra, rb = rb, ra\n\t}\n\td.parent[rb] = ra // attach the shorter tree under the taller\n\tif d.rank[ra] == d.rank[rb] {\n\t\td.rank[ra]++\n\t}\n\td.count--\n\treturn true\n}" },
        { type: "p", text: "Path compression points every node on a Find path directly at the root; union by rank keeps trees shallow. Together they make each operation O(α(n)) amortised, where α is the inverse Ackermann function: at most 4 for any input that fits in the universe. Treat it as constant." },
        { type: "tip", text: "Have `Union` return whether it merged anything. That one bool answers \"was this edge redundant?\" and lets you keep a component count by decrementing on every successful merge." },
        { type: "warn", text: "Union-find cannot split sets and does not tell you paths, only membership. For directed graphs or shortest paths use BFS/DFS. And when nodes are strings (emails, names), map them to integer ids first, or use a `map[string]string` parent." },
        { type: "p", text: "BFS/DFS also finds components in O(V + E). Prefer union-find when edges arrive incrementally, when you only need connectivity, or when the problem is phrased as merging groups." },
      ],
      example: {
        title: "Merging groups and counting components",
        code: `package main

import "fmt"

type DSU struct {
	parent, rank []int
	count        int
}

func NewDSU(n int) *DSU {
	d := &DSU{parent: make([]int, n), rank: make([]int, n), count: n}
	for i := range d.parent {
		d.parent[i] = i
	}
	return d
}

func (d *DSU) Find(x int) int {
	if d.parent[x] != x {
		d.parent[x] = d.Find(d.parent[x])
	}
	return d.parent[x]
}

func (d *DSU) Union(a, b int) bool {
	ra, rb := d.Find(a), d.Find(b)
	if ra == rb {
		return false
	}
	if d.rank[ra] < d.rank[rb] {
		ra, rb = rb, ra
	}
	d.parent[rb] = ra
	if d.rank[ra] == d.rank[rb] {
		d.rank[ra]++
	}
	d.count--
	return true
}

func main() {
	d := NewDSU(7)
	fmt.Println("start:", d.count, "components")
	for _, e := range [][2]int{{0, 1}, {1, 2}, {3, 4}, {5, 6}, {2, 0}} {
		merged := d.Union(e[0], e[1])
		fmt.Printf("union %d-%d merged=%v components=%d\\n", e[0], e[1], merged, d.count)
	}
	fmt.Println("0~2:", d.Find(0) == d.Find(2), "0~3:", d.Find(0) == d.Find(3))

	groups := make([][]int, 7)
	for x := range 7 {
		root := d.Find(x)
		groups[root] = append(groups[root], x)
	}
	for _, g := range groups {
		if len(g) > 0 {
			fmt.Println("group:", g)
		}
	}
}`,
        output: `start: 7 components
union 0-1 merged=true components=6
union 1-2 merged=true components=5
union 3-4 merged=true components=4
union 5-6 merged=true components=3
union 2-0 merged=false components=3
0~2: true 0~3: false
group: [0 1 2]
group: [3 4]
group: [5 6]`,
        notes: [
          "The edge 2-0 returns `merged=false`: 0 and 2 were already connected through 1, so that edge would close a cycle.",
          "Grouping by root into a slice indexed by root (instead of a map) keeps the output order fixed.",
        ],
      },
      challenges: [
        {
          id: "count-components",
          title: "Number of connected components",
          task: "Given `n` nodes labelled 0..n-1 and a list of undirected edges, return the number of connected components.",
          leetcode: "number-of-connected-components-in-an-undirected-graph",
          starter: `package main

import "fmt"

func countComponents(n int, edges [][]int) int {
	// TODO: start with n components and subtract one for every union that merges two sets.
	return 0
}

func main() {
	fmt.Println(countComponents(5, [][]int{{0, 1}, {1, 2}, {3, 4}}))
	fmt.Println(countComponents(5, [][]int{{0, 1}, {1, 2}, {2, 3}, {3, 4}}))
	fmt.Println(countComponents(4, [][]int{}))
	fmt.Println(countComponents(3, [][]int{{0, 1}, {1, 0}, {0, 1}}))
	fmt.Println(countComponents(6, [][]int{{0, 1}, {2, 3}, {4, 5}, {1, 2}, {3, 0}}))
}`,
          expected: `2
1
4
2
2`,
          hints: [
            "Every node starts as its own component. Each edge that joins two different components reduces the count by one.",
            "A `parent []int` where `parent[i] = i` initially, and a `find` that follows parents to the root, is all you need.",
            "Add path compression in `find`: `parent[x] = find(parent[x])`. Duplicate edges are harmless because the second union finds the same root.",
          ],
          solution: `package main

import "fmt"

func countComponents(n int, edges [][]int) int {
	parent := make([]int, n)
	for i := range parent {
		parent[i] = i
	}
	var find func(x int) int
	find = func(x int) int {
		if parent[x] != x {
			parent[x] = find(parent[x])
		}
		return parent[x]
	}
	components := n
	for _, e := range edges {
		ra, rb := find(e[0]), find(e[1])
		if ra != rb {
			parent[ra] = rb
			components--
		}
	}
	return components
}

func main() {
	fmt.Println(countComponents(5, [][]int{{0, 1}, {1, 2}, {3, 4}}))
	fmt.Println(countComponents(5, [][]int{{0, 1}, {1, 2}, {2, 3}, {3, 4}}))
	fmt.Println(countComponents(4, [][]int{}))
	fmt.Println(countComponents(3, [][]int{{0, 1}, {1, 0}, {0, 1}}))
	fmt.Println(countComponents(6, [][]int{{0, 1}, {2, 3}, {4, 5}, {1, 2}, {3, 0}}))
}`,
          explain: "Path compression alone already gives O(log n) amortised per operation; adding union by rank brings it to O(α(n)). Total O(n + E·α(n)) time and O(n) space. A DFS over an adjacency list gives the same count in O(n + E) but needs the whole graph built first.",
        },
        {
          id: "redundant-connection",
          title: "Redundant connection",
          task: "A tree of `n` nodes (labelled 1..n) had one extra edge added. Return the edge that can be removed to leave a tree; if several qualify, return the one that appears last in the input.",
          leetcode: "redundant-connection",
          starter: `package main

import "fmt"

func findRedundantConnection(edges [][]int) []int {
	// TODO: union edges in order; the first edge whose endpoints are already connected is the answer.
	return nil
}

func main() {
	fmt.Println(findRedundantConnection([][]int{{1, 2}, {1, 3}, {2, 3}}))
	fmt.Println(findRedundantConnection([][]int{{1, 2}, {2, 3}, {3, 4}, {1, 4}, {1, 5}}))
	fmt.Println(findRedundantConnection([][]int{{1, 2}, {2, 3}, {3, 1}}))
	fmt.Println(findRedundantConnection([][]int{{3, 4}, {1, 2}, {2, 4}, {3, 5}, {2, 5}}))
}`,
          expected: `[2 3]
[1 4]
[3 1]
[2 5]`,
          hints: [
            "Adding an edge between two nodes that are already connected creates a cycle.",
            "Process edges in order with union-find. Since there is exactly one extra edge, the first edge whose endpoints share a root is also the last edge of the cycle in input order.",
            "Labels start at 1, so size the parent slice `len(edges)+1`.",
          ],
          solution: `package main

import "fmt"

func findRedundantConnection(edges [][]int) []int {
	parent := make([]int, len(edges)+1) // n nodes == n edges here
	for i := range parent {
		parent[i] = i
	}
	var find func(x int) int
	find = func(x int) int {
		if parent[x] != x {
			parent[x] = find(parent[x])
		}
		return parent[x]
	}
	for _, e := range edges {
		ra, rb := find(e[0]), find(e[1])
		if ra == rb {
			return e // already connected: this edge closes the cycle
		}
		parent[ra] = rb
	}
	return nil
}

func main() {
	fmt.Println(findRedundantConnection([][]int{{1, 2}, {1, 3}, {2, 3}}))
	fmt.Println(findRedundantConnection([][]int{{1, 2}, {2, 3}, {3, 4}, {1, 4}, {1, 5}}))
	fmt.Println(findRedundantConnection([][]int{{1, 2}, {2, 3}, {3, 1}}))
	fmt.Println(findRedundantConnection([][]int{{3, 4}, {1, 2}, {2, 4}, {3, 5}, {2, 5}}))
}`,
          explain: "A tree with n nodes has n-1 edges, so with n edges exactly one cycle exists. All edges before the closing one are part of a forest, so the first failed union is the cycle's last edge in input order. O(n·α(n)) time, O(n) space. This is the same check Kruskal's algorithm uses to skip edges when building a minimum spanning tree.",
        },
        {
          id: "equality-equations",
          title: "Satisfiability of equality equations",
          task: "Each string is `\"a==b\"` or `\"a!=b\"` over single lower-case variables. Return whether you can assign integers so all equations hold.",
          leetcode: "satisfiability-of-equality-equations",
          starter: `package main

import "fmt"

func equationsPossible(equations []string) bool {
	// TODO: union all == pairs first, then check every != pair is in different sets.
	return false
}

func main() {
	fmt.Println(equationsPossible([]string{"a==b", "b!=a"}))
	fmt.Println(equationsPossible([]string{"b==a", "a==b"}))
	fmt.Println(equationsPossible([]string{"a==b", "b==c", "a==c"}))
	fmt.Println(equationsPossible([]string{"a==b", "b!=c", "c==a"}))
	fmt.Println(equationsPossible([]string{"c==c", "b==d", "x!=z"}))
	fmt.Println(equationsPossible([]string{"a!=a"}))
}`,
          expected: `false
true
true
false
true
false`,
          hints: [
            "Equality is transitive: `a==b` and `b==c` force `a==c`. That is exactly what union-find groups capture.",
            "Two passes: first union every `==` pair; then for every `!=` pair, if both sides have the same root, return false.",
            "The variables are `eq[0]` and `eq[3]`, and `eq[1]` tells you which operator. A `[26]int` parent array is enough.",
          ],
          solution: `package main

import "fmt"

func equationsPossible(equations []string) bool {
	var parent [26]int
	for i := range parent {
		parent[i] = i
	}
	var find func(x int) int
	find = func(x int) int {
		if parent[x] != x {
			parent[x] = find(parent[x])
		}
		return parent[x]
	}
	for _, eq := range equations {
		if eq[1] == '=' {
			parent[find(int(eq[0]-'a'))] = find(int(eq[3] - 'a'))
		}
	}
	for _, eq := range equations {
		if eq[1] == '!' && find(int(eq[0]-'a')) == find(int(eq[3]-'a')) {
			return false
		}
	}
	return true
}

func main() {
	fmt.Println(equationsPossible([]string{"a==b", "b!=a"}))
	fmt.Println(equationsPossible([]string{"b==a", "a==b"}))
	fmt.Println(equationsPossible([]string{"a==b", "b==c", "a==c"}))
	fmt.Println(equationsPossible([]string{"a==b", "b!=c", "c==a"}))
	fmt.Println(equationsPossible([]string{"c==c", "b==d", "x!=z"}))
	fmt.Println(equationsPossible([]string{"a!=a"}))
}`,
          explain: "Doing all unions before any inequality check matters: in case 4 the `!=` comes before `c==a`, which later merges b and c. O(n·α(26)) = O(n) time and O(1) space. The same two-pass idea appears in \"similar sentences\" and type-unification problems.",
        },
        {
          id: "accounts-merge",
          title: "Accounts merge",
          task: "Each account is `[name, email, email, ...]`. Two accounts belong to the same person if they share any email. Merge them: each result is `[name, sorted unique emails...]`, and `main` expects results sorted (by name, then first email).",
          leetcode: "accounts-merge",
          starter: `package main

import (
	"fmt"
	"slices"
)

func accountsMerge(accounts [][]string) [][]string {
	// TODO: union accounts that share an email, then collect emails per root account.
	_ = slices.Sort[[]string]
	return nil
}

func main() {
	cases := [][][]string{
		{
			{"John", "johnsmith@mail.com", "john_newyork@mail.com"},
			{"John", "johnsmith@mail.com", "john00@mail.com"},
			{"Mary", "mary@mail.com"},
			{"John", "johnnybravo@mail.com"},
		},
		{
			{"Alex", "b@x.com", "a@x.com"},
			{"Alex", "c@x.com"},
			{"Bo", "z@y.com"},
			{"Alex", "c@x.com", "a@x.com"},
		},
	}
	for _, c := range cases {
		for _, acc := range accountsMerge(c) {
			fmt.Println(acc)
		}
		fmt.Println("--")
	}
}`,
          expected: `[John john00@mail.com john_newyork@mail.com johnsmith@mail.com]
[John johnnybravo@mail.com]
[Mary mary@mail.com]
--
[Alex a@x.com b@x.com c@x.com]
[Bo z@y.com]
--`,
          hints: [
            "Accounts are the nodes. Two accounts are connected if they share an email, so union-find over account indexes groups them.",
            "Keep `owner := map[string]int{}` from email to the first account index that had it. When you meet an email already in the map, union the current account with that owner.",
            "Then bucket emails by `find(owner[email])`, sort each bucket, prepend the name, and sort the final list with `slices.SortFunc` and `slices.Compare`.",
          ],
          solution: `package main

import (
	"fmt"
	"slices"
)

func accountsMerge(accounts [][]string) [][]string {
	parent := make([]int, len(accounts))
	for i := range parent {
		parent[i] = i
	}
	var find func(x int) int
	find = func(x int) int {
		if parent[x] != x {
			parent[x] = find(parent[x])
		}
		return parent[x]
	}

	owner := make(map[string]int) // email -> first account that listed it
	for i, acc := range accounts {
		for _, email := range acc[1:] {
			if j, ok := owner[email]; ok {
				parent[find(i)] = find(j)
			} else {
				owner[email] = i
			}
		}
	}

	emailsByRoot := make(map[int][]string)
	for email, i := range owner {
		root := find(i)
		emailsByRoot[root] = append(emailsByRoot[root], email)
	}

	merged := make([][]string, 0, len(emailsByRoot))
	for root, emails := range emailsByRoot {
		slices.Sort(emails)
		merged = append(merged, append([]string{accounts[root][0]}, emails...))
	}
	slices.SortFunc(merged, slices.Compare[[]string])
	return merged
}

func main() {
	cases := [][][]string{
		{
			{"John", "johnsmith@mail.com", "john_newyork@mail.com"},
			{"John", "johnsmith@mail.com", "john00@mail.com"},
			{"Mary", "mary@mail.com"},
			{"John", "johnnybravo@mail.com"},
		},
		{
			{"Alex", "b@x.com", "a@x.com"},
			{"Alex", "c@x.com"},
			{"Bo", "z@y.com"},
			{"Alex", "c@x.com", "a@x.com"},
		},
	}
	for _, c := range cases {
		for _, acc := range accountsMerge(c) {
			fmt.Println(acc)
		}
		fmt.Println("--")
	}
}`,
          explain: "In the second case the two Alex accounts with no common email are joined through the fourth account, which shares one email with each: union-find handles that transitivity for free. Map iteration order is random in Go, so the final sort is what makes the output deterministic. O(E log E) time for E emails (dominated by sorting) and O(E) space. Note the name is not used for matching: two different Johns stay separate.",
        },
      ],
      interview: [
        { q: "What do path compression and union by rank each contribute?", a: "Union by rank (or size) attaches the shorter tree under the taller, keeping height O(log n). Path compression flattens every path it walks so later finds are almost direct. Together the amortised cost per operation is O(α(n)), effectively constant." },
        { q: "When would you pick union-find over BFS/DFS for connectivity?", a: "When edges arrive over time and you need answers in between (online connectivity), when the task is merging groups or detecting the edge that creates a cycle in an undirected graph, or in Kruskal's MST. For a static graph that you also need to traverse, BFS/DFS is just as good." },
        { q: "What can't union-find do?", a: "It cannot delete edges or split sets, cannot give you the path between two nodes, and does not handle directed reachability. Deletions are handled offline by reversing time (adding edges backwards) or with more complex structures." },
      ],
    },
    {
      id: "shortest-paths",
      title: "Shortest paths: Dijkstra & Bellman-Ford",
      summary: "Find cheapest routes in weighted graphs with Dijkstra and container/heap, handle hop limits with Bellman-Ford, and know which algorithm fits.",
      minutes: 50,
      theory: [
        { type: "p", text: "When edges have different costs, the path with the fewest edges is no longer the cheapest, so plain BFS breaks. Dijkstra's algorithm generalises BFS: instead of a FIFO queue it uses a priority queue ordered by distance so far, and always settles the closest unsettled node next." },
        { type: "h", text: "Recognise the pattern" },
        { type: "list", items: [
          "\"Minimum cost/time/effort\" to get from A to B with weighted edges: Dijkstra.",
          "\"Signal reaches all nodes\", \"network delay\": Dijkstra from one source, answer is the max distance.",
          "\"At most k stops/edges\", or negative weights: Bellman-Ford.",
          "All moves cost the same: BFS. Costs are only 0 or 1: 0-1 BFS with a deque.",
        ] },
        { type: "code", label: "Dijkstra with container/heap (lazy deletion)", code: "dist := make([]int, n)\nfor i := range dist {\n\tdist[i] = math.MaxInt\n}\ndist[src] = 0\npq := &PQ{{node: src, dist: 0}}\nfor pq.Len() > 0 {\n\tcur := heap.Pop(pq).(Item)\n\tif cur.dist > dist[cur.node] {\n\t\tcontinue // stale entry: a shorter path was already found\n\t}\n\tfor _, e := range adj[cur.node] {\n\t\tif nd := cur.dist + e.weight; nd < dist[e.to] {\n\t\t\tdist[e.to] = nd\n\t\t\theap.Push(pq, Item{node: e.to, dist: nd})\n\t\t}\n\t}\n}" },
        { type: "p", text: "Dijkstra costs O((V + E) log V) with a binary heap. It is correct only with non-negative weights: once a node is popped with the smallest distance, no later path can be cheaper, because adding a non-negative edge never makes a path shorter." },
        { type: "h", text: "Bellman-Ford" },
        { type: "p", text: "Bellman-Ford relaxes every edge V-1 times. After round i, `dist` holds the cheapest cost using at most i edges, which is exactly what \"at most k stops\" needs. It handles negative weights and detects negative cycles (if a V-th round still improves something). It is O(V·E), slower, but simple." },
        { type: "warn", text: "In Bellman-Ford with a hop limit, relax from a copy of last round's distances. Updating in place lets one round chain several edges, so a path can use more hops than allowed. And watch for overflow: check `dist[u] != math.MaxInt` before adding a weight." },
        { type: "tip", text: "Go's `container/heap` has no decrease-key. Push a new entry instead and skip stale ones when popped (`if cur.dist > dist[cur.node] { continue }`). The heap may hold up to E entries, which is still O(E log E) = O(E log V)." },
      ],
      example: {
        title: "Dijkstra with path reconstruction",
        code: `package main

import (
	"container/heap"
	"fmt"
	"math"
	"slices"
)

type Edge struct {
	to, weight int
}

type Item struct {
	node, dist int
}

type PQ []Item

func (q PQ) Len() int           { return len(q) }
func (q PQ) Less(i, j int) bool { return q[i].dist < q[j].dist }
func (q PQ) Swap(i, j int)      { q[i], q[j] = q[j], q[i] }
func (q *PQ) Push(x any)        { *q = append(*q, x.(Item)) }
func (q *PQ) Pop() any {
	old := *q
	x := old[len(old)-1]
	*q = old[:len(old)-1]
	return x
}

// dijkstra returns the cheapest distance to every node (-1 = unreachable) and each node's predecessor.
func dijkstra(adj [][]Edge, src int) ([]int, []int) {
	dist := make([]int, len(adj))
	prev := make([]int, len(adj))
	for i := range dist {
		dist[i], prev[i] = math.MaxInt, -1
	}
	dist[src] = 0
	pq := &PQ{{node: src, dist: 0}}
	for pq.Len() > 0 {
		cur := heap.Pop(pq).(Item)
		if cur.dist > dist[cur.node] {
			continue
		}
		for _, e := range adj[cur.node] {
			if nd := cur.dist + e.weight; nd < dist[e.to] {
				dist[e.to], prev[e.to] = nd, cur.node
				heap.Push(pq, Item{node: e.to, dist: nd})
			}
		}
	}
	for i, d := range dist {
		if d == math.MaxInt {
			dist[i] = -1
		}
	}
	return dist, prev
}

func pathTo(prev []int, target int) []int {
	var path []int
	for v := target; v != -1; v = prev[v] {
		path = append(path, v)
	}
	slices.Reverse(path)
	return path
}

func main() {
	// directed edges: from -> to (weight)
	edges := [][3]int{{0, 1, 4}, {0, 2, 1}, {2, 1, 2}, {1, 3, 1}, {2, 3, 5}, {3, 4, 3}}
	adj := make([][]Edge, 6)
	for _, e := range edges {
		adj[e[0]] = append(adj[e[0]], Edge{e[1], e[2]})
	}
	dist, prev := dijkstra(adj, 0)
	fmt.Println("dist:", dist)
	fmt.Println("path 0->4:", pathTo(prev, 4))
	fmt.Println("BFS would pick 0->1->3->4 (3 edges) at cost", 4+1+3)
}`,
        output: `dist: [0 3 1 4 7 -1]
path 0->4: [0 2 1 3 4]
BFS would pick 0->1->3->4 (3 edges) at cost 8`,
        notes: [
          "The direct edge 0→1 costs 4, but 0→2→1 costs 3. Dijkstra finds it because node 2 (distance 1) is popped before node 1.",
          "Node 5 has no incoming edges, so it stays unreachable (-1).",
          "Storing `prev` while relaxing costs nothing extra and lets you rebuild the actual route.",
        ],
      },
      challenges: [
        {
          id: "network-delay-time",
          title: "Network delay time",
          task: "`times[i] = [u, v, w]` is a directed edge from u to v taking w time; nodes are 1..n. A signal is sent from `k`. Return how long until all nodes receive it, or -1 if some never do.",
          leetcode: "network-delay-time",
          starter: `package main

import (
	"container/heap"
	"fmt"
)

type Item struct {
	node, dist int
}

type PQ []Item

func (q PQ) Len() int           { return len(q) }
func (q PQ) Less(i, j int) bool { return q[i].dist < q[j].dist }
func (q PQ) Swap(i, j int)      { q[i], q[j] = q[j], q[i] }
func (q *PQ) Push(x any)        { *q = append(*q, x.(Item)) }
func (q *PQ) Pop() any {
	old := *q
	x := old[len(old)-1]
	*q = old[:len(old)-1]
	return x
}

var _ heap.Interface = (*PQ)(nil) // compile-time check; remove once you use heap

func networkDelayTime(times [][]int, n, k int) int {
	// TODO: Dijkstra from k; the answer is the largest distance, or -1 if any node is unreachable.
	return 0
}

func main() {
	fmt.Println(networkDelayTime([][]int{{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2))
	fmt.Println(networkDelayTime([][]int{{1, 2, 1}}, 2, 1))
	fmt.Println(networkDelayTime([][]int{{1, 2, 1}}, 2, 2))
	fmt.Println(networkDelayTime([][]int{{1, 2, 1}, {2, 3, 2}, {1, 3, 4}}, 3, 1))
	fmt.Println(networkDelayTime([][]int{}, 1, 1))
}`,
          expected: `2
1
-1
3
0`,
          hints: [
            "Each node receives the signal at its shortest-path distance from k, so this is single-source shortest paths with positive weights: Dijkstra.",
            "Build `adj` with size n+1 (nodes are 1-indexed), set `dist[k] = 0`, then pop from the heap, skip stale entries, and relax outgoing edges.",
            "The whole network has heard the signal when the last node does: return the max of `dist[1..n]`, or -1 if any is still infinite.",
          ],
          solution: `package main

import (
	"container/heap"
	"fmt"
	"math"
)

type Item struct {
	node, dist int
}

type PQ []Item

func (q PQ) Len() int           { return len(q) }
func (q PQ) Less(i, j int) bool { return q[i].dist < q[j].dist }
func (q PQ) Swap(i, j int)      { q[i], q[j] = q[j], q[i] }
func (q *PQ) Push(x any)        { *q = append(*q, x.(Item)) }
func (q *PQ) Pop() any {
	old := *q
	x := old[len(old)-1]
	*q = old[:len(old)-1]
	return x
}

func networkDelayTime(times [][]int, n, k int) int {
	type edge struct{ to, w int }
	adj := make([][]edge, n+1)
	for _, t := range times {
		adj[t[0]] = append(adj[t[0]], edge{t[1], t[2]})
	}
	dist := make([]int, n+1)
	for i := range dist {
		dist[i] = math.MaxInt
	}
	dist[k] = 0
	pq := &PQ{{node: k, dist: 0}}
	for pq.Len() > 0 {
		cur := heap.Pop(pq).(Item)
		if cur.dist > dist[cur.node] {
			continue
		}
		for _, e := range adj[cur.node] {
			if nd := cur.dist + e.w; nd < dist[e.to] {
				dist[e.to] = nd
				heap.Push(pq, Item{e.to, nd})
			}
		}
	}
	slowest := 0
	for _, d := range dist[1:] {
		if d == math.MaxInt {
			return -1
		}
		slowest = max(slowest, d)
	}
	return slowest
}

func main() {
	fmt.Println(networkDelayTime([][]int{{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2))
	fmt.Println(networkDelayTime([][]int{{1, 2, 1}}, 2, 1))
	fmt.Println(networkDelayTime([][]int{{1, 2, 1}}, 2, 2))
	fmt.Println(networkDelayTime([][]int{{1, 2, 1}, {2, 3, 2}, {1, 3, 4}}, 3, 1))
	fmt.Println(networkDelayTime([][]int{}, 1, 1))
}`,
          explain: "This is textbook Dijkstra plus one observation: the time for everyone to hear is the maximum shortest distance. In case 4 the two-hop route (3) beats the direct edge (4). O((V + E) log V) time, O(V + E) space. Index 0 is unused because nodes are 1-based, which is why the final loop starts at `dist[1:]`.",
        },
        {
          id: "min-effort-path",
          title: "Path with minimum effort",
          task: "Move up/down/left/right on a grid of heights from the top-left to the bottom-right. A route's effort is the largest absolute height difference between consecutive cells. Return the minimum effort.",
          leetcode: "path-with-minimum-effort",
          starter: `package main

import (
	"container/heap"
	"fmt"
)

type Item struct {
	r, c, effort int
}

type PQ []Item

func (q PQ) Len() int           { return len(q) }
func (q PQ) Less(i, j int) bool { return q[i].effort < q[j].effort }
func (q PQ) Swap(i, j int)      { q[i], q[j] = q[j], q[i] }
func (q *PQ) Push(x any)        { *q = append(*q, x.(Item)) }
func (q *PQ) Pop() any {
	old := *q
	x := old[len(old)-1]
	*q = old[:len(old)-1]
	return x
}

var _ heap.Interface = (*PQ)(nil) // compile-time check; remove once you use heap

func minimumEffortPath(heights [][]int) int {
	// TODO: Dijkstra where a path's cost is the max step on it, not the sum.
	return -1
}

func main() {
	fmt.Println(minimumEffortPath([][]int{{1, 2, 2}, {3, 8, 2}, {5, 3, 5}}))
	fmt.Println(minimumEffortPath([][]int{{1, 2, 3}, {3, 8, 4}, {5, 3, 5}}))
	fmt.Println(minimumEffortPath([][]int{
		{1, 2, 1, 1, 1},
		{1, 2, 1, 2, 1},
		{1, 2, 1, 2, 1},
		{1, 2, 1, 2, 1},
		{1, 1, 1, 2, 1},
	}))
	fmt.Println(minimumEffortPath([][]int{{5}}))
	fmt.Println(minimumEffortPath([][]int{{1, 10}, {2, 3}}))
}`,
          expected: `2
1
0
0
1`,
          hints: [
            "Cells are nodes and moves are weighted edges. The twist: a path's cost is the max of its edges instead of the sum. Dijkstra still works because extending a path never lowers that max.",
            "Keep `effort[r][c]` = best known effort to reach the cell. Relax a neighbour with `max(cur.effort, abs(height difference))`.",
            "Return as soon as you pop the bottom-right cell: Dijkstra guarantees its effort is final at that moment.",
          ],
          solution: `package main

import (
	"container/heap"
	"fmt"
	"math"
)

type Item struct {
	r, c, effort int
}

type PQ []Item

func (q PQ) Len() int           { return len(q) }
func (q PQ) Less(i, j int) bool { return q[i].effort < q[j].effort }
func (q PQ) Swap(i, j int)      { q[i], q[j] = q[j], q[i] }
func (q *PQ) Push(x any)        { *q = append(*q, x.(Item)) }
func (q *PQ) Pop() any {
	old := *q
	x := old[len(old)-1]
	*q = old[:len(old)-1]
	return x
}

var dirs = [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}

func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}

func minimumEffortPath(heights [][]int) int {
	rows, cols := len(heights), len(heights[0])
	best := make([][]int, rows)
	for r := range best {
		best[r] = make([]int, cols)
		for c := range best[r] {
			best[r][c] = math.MaxInt
		}
	}
	best[0][0] = 0
	pq := &PQ{{0, 0, 0}}
	for pq.Len() > 0 {
		cur := heap.Pop(pq).(Item)
		if cur.r == rows-1 && cur.c == cols-1 {
			return cur.effort
		}
		if cur.effort > best[cur.r][cur.c] {
			continue
		}
		for _, d := range dirs {
			nr, nc := cur.r+d[0], cur.c+d[1]
			if nr < 0 || nc < 0 || nr >= rows || nc >= cols {
				continue
			}
			e := max(cur.effort, abs(heights[nr][nc]-heights[cur.r][cur.c]))
			if e < best[nr][nc] {
				best[nr][nc] = e
				heap.Push(pq, Item{nr, nc, e})
			}
		}
	}
	return 0
}

func main() {
	fmt.Println(minimumEffortPath([][]int{{1, 2, 2}, {3, 8, 2}, {5, 3, 5}}))
	fmt.Println(minimumEffortPath([][]int{{1, 2, 3}, {3, 8, 4}, {5, 3, 5}}))
	fmt.Println(minimumEffortPath([][]int{
		{1, 2, 1, 1, 1},
		{1, 2, 1, 2, 1},
		{1, 2, 1, 2, 1},
		{1, 2, 1, 2, 1},
		{1, 1, 1, 2, 1},
	}))
	fmt.Println(minimumEffortPath([][]int{{5}}))
	fmt.Println(minimumEffortPath([][]int{{1, 10}, {2, 3}}))
}`,
          explain: "Dijkstra works for any path cost that never decreases as the path grows (sum, max, etc.) when combined monotonically. O(R·C·log(R·C)) time, O(R·C) space. Two alternatives worth naming: binary search on the effort with a BFS feasibility check, or union-find that adds edges in increasing order of difference until the corners connect (Kruskal-style).",
        },
        {
          id: "cheapest-flights",
          title: "Cheapest flights within K stops",
          task: "`flights[i] = [from, to, price]`. Return the cheapest price from `src` to `dst` using at most `k` stops (so at most k+1 flights), or -1 if there is no such route.",
          leetcode: "cheapest-flights-within-k-stops",
          starter: `package main

import "fmt"

func findCheapestPrice(n int, flights [][]int, src, dst, k int) int {
	// TODO: Bellman-Ford for k+1 rounds, relaxing from a copy of the previous round.
	return 0
}

func main() {
	flights := [][]int{{0, 1, 100}, {1, 2, 100}, {2, 0, 100}, {1, 3, 600}, {2, 3, 200}}
	fmt.Println(findCheapestPrice(4, flights, 0, 3, 1))
	fmt.Println(findCheapestPrice(4, flights, 0, 3, 2))

	triangle := [][]int{{0, 1, 100}, {1, 2, 100}, {0, 2, 500}}
	fmt.Println(findCheapestPrice(3, triangle, 0, 2, 1))
	fmt.Println(findCheapestPrice(3, triangle, 0, 2, 0))
	fmt.Println(findCheapestPrice(3, [][]int{{0, 1, 100}}, 0, 2, 5))
}`,
          expected: `700
400
200
500
-1`,
          hints: [
            "Plain Dijkstra finds the cheapest route but ignores the stop limit; the cheapest route might have too many hops.",
            "Bellman-Ford: after round i, `cost[v]` is the cheapest price using at most i flights. Run exactly k+1 rounds.",
            "Each round, copy `cost` into `next` and relax every flight `u → v` using the old `cost[u]`, skipping u when it is still infinite. Then `cost = next`.",
          ],
          solution: `package main

import (
	"fmt"
	"math"
)

func findCheapestPrice(n int, flights [][]int, src, dst, k int) int {
	cost := make([]int, n)
	for i := range cost {
		cost[i] = math.MaxInt
	}
	cost[src] = 0
	for range k + 1 { // at most k stops = at most k+1 flights
		next := make([]int, n)
		copy(next, cost)
		for _, f := range flights {
			from, to, price := f[0], f[1], f[2]
			if cost[from] == math.MaxInt {
				continue
			}
			next[to] = min(next[to], cost[from]+price)
		}
		cost = next
	}
	if cost[dst] == math.MaxInt {
		return -1
	}
	return cost[dst]
}

func main() {
	flights := [][]int{{0, 1, 100}, {1, 2, 100}, {2, 0, 100}, {1, 3, 600}, {2, 3, 200}}
	fmt.Println(findCheapestPrice(4, flights, 0, 3, 1))
	fmt.Println(findCheapestPrice(4, flights, 0, 3, 2))

	triangle := [][]int{{0, 1, 100}, {1, 2, 100}, {0, 2, 500}}
	fmt.Println(findCheapestPrice(3, triangle, 0, 2, 1))
	fmt.Println(findCheapestPrice(3, triangle, 0, 2, 0))
	fmt.Println(findCheapestPrice(3, [][]int{{0, 1, 100}}, 0, 2, 5))
}`,
          explain: "Reading from `cost` (last round) and writing to `next` guarantees each round adds at most one flight, so the hop limit is respected; updating in place would let 0→1→2→3 slip through in a single round when k=1. O(k·E) time and O(n) space. An alternative is Dijkstra over (node, stops) states, or BFS level by level with pruning. Use plain Dijkstra when there is no hop limit, BFS when all prices are equal.",
        },
      ],
      interview: [
        { q: "BFS, Dijkstra or Bellman-Ford: how do you choose?", a: "Unweighted (or all edges equal): BFS, O(V + E). Non-negative weights: Dijkstra, O((V + E) log V). Negative weights, a hop limit, or negative-cycle detection: Bellman-Ford, O(V·E). For all pairs on a small dense graph, Floyd-Warshall in O(V³)." },
        { q: "Why does Dijkstra fail with negative edges?", a: "It finalises a node when it is popped, assuming no later path can be cheaper. A negative edge discovered later can make a longer path cheaper than the finalised distance, so the assumption breaks." },
        { q: "Go's container/heap has no decrease-key. How do you implement Dijkstra?", a: "Push a new (node, distance) entry whenever a distance improves, and when popping skip entries whose distance is larger than the current best (lazy deletion). Alternatively track each item's index in the heap and call heap.Fix after updating its priority." },
      ],
    },
  ],
};

export default level;
