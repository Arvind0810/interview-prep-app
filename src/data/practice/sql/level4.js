// PostgreSQL & SQL · Level 4 — Performance. Schema: see src/data/practice/index.js.
// Setups generate their rows deterministically with generate_series (no random()), then VACUUM ANALYZE,
// so plans with EXPLAIN (COSTS OFF) and the statistics read in these lessons are the same on every machine.
const level = {
  id: "sql-performance",
  title: "Performance",
  summary: "Read query plans, design B-tree and specialised indexes, rewrite slow queries, and keep statistics and vacuum healthy.",
  lessons: [
    {
      id: "explain-plans",
      title: "Reading EXPLAIN plans",
      summary: "See how Postgres actually runs a query: scan types, join types, estimates vs actuals.",
      minutes: 30,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS customers CASCADE;

CREATE TABLE customers (
  id    int PRIMARY KEY,
  name  text NOT NULL,
  city  text NOT NULL,
  tier  text NOT NULL
);

-- 10,000 customers; every 100th is a VIP.
INSERT INTO customers (id, name, city, tier)
SELECT g,
       'customer_' || g,
       (ARRAY['Mumbai', 'Pune', 'Delhi', 'Bengaluru', 'Chennai'])[g % 5 + 1],
       CASE WHEN g % 100 = 0 THEN 'vip' ELSE 'standard' END
FROM generate_series(1, 10000) AS g;

CREATE TABLE orders (
  id           bigint PRIMARY KEY,
  customer_id  int NOT NULL REFERENCES customers (id),
  status       text NOT NULL,
  amount       numeric(12,2) NOT NULL,
  created_at   timestamp NOT NULL
);

-- 200,000 orders, 20 per customer, spread across the table.
INSERT INTO orders (id, customer_id, status, amount, created_at)
SELECT g,
       g % 10000 + 1,
       CASE WHEN g % 50 = 0 THEN 'failed' WHEN g % 10 = 0 THEN 'refunded' ELSE 'paid' END,
       (g % 997) * 10 + 99.50,
       timestamp '2024-01-01' + g * interval '3 minutes'
FROM generate_series(1, 200000) AS g;

CREATE INDEX orders_customer_id_idx ON orders (customer_id);

VACUUM ANALYZE customers;
VACUUM ANALYZE orders;`,
      theory: [
        { type: "p", text: "`EXPLAIN query` shows the plan the planner **chose**, with its estimates, without running the query. `EXPLAIN ANALYZE query` **runs** it and adds what really happened: actual rows, loops and time per node. Add `BUFFERS` to see how many 8 kB pages came from shared buffers (`hit`) versus the OS / disk (`read`): the most honest measure of I/O work." },
        { type: "code", label: "EXPLAIN (ANALYZE, BUFFERS) — illustrative output", code: `EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE customer_id = 77;

 Bitmap Heap Scan on orders  (cost=4.45..80.10 rows=20 width=34) (actual time=0.031..0.074 rows=20 loops=1)
   Recheck Cond: (customer_id = 77)
   Heap Blocks: exact=20
   Buffers: shared hit=22
   ->  Bitmap Index Scan on orders_customer_id_idx  (cost=0.00..4.44 rows=20 width=0) (actual time=0.020..0.020 rows=20 loops=1)
         Index Cond: (customer_id = 77)
         Buffers: shared hit=2
 Planning Time: 0.110 ms
 Execution Time: 0.098 ms` },
        { type: "warn", text: "`EXPLAIN ANALYZE` really executes the statement. On an `UPDATE` / `DELETE` / `INSERT` it changes data; wrap it in `BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;` when investigating writes in production." },
        { type: "h", text: "Reading a plan" },
        { type: "list", items: [
          "A plan is a tree. Read it **bottom-up, innermost first**: the most indented nodes produce rows, parents consume them. The top node returns the result.",
          "`cost=startup..total` is in arbitrary planner units (≈ one sequential page read = 1.0). Compare costs between plans of the same query, never across queries.",
          "`rows=` is the planner's **estimate**; `actual rows=` is reality, **per loop**. Multiply by `loops` for the true total inside a Nested Loop.",
          "The single most useful check: find the lowest node where estimated and actual rows differ by 10× or more. The plan above it was built on a wrong guess; that is where to look (bad stats, correlated columns, functions on columns).",
        ] },
        { type: "h", text: "Scan types" },
        { type: "list", items: [
          "**Seq Scan**: reads every page of the table. Best when you need a large fraction of rows, or the table is tiny.",
          "**Index Scan**: walks the index, then fetches each matching row from the heap. Great for a few rows, or to return rows already in index order (no Sort).",
          "**Index Only Scan**: answers from the index alone, touching the heap only for pages not marked all-visible in the visibility map. Needs every referenced column in the index.",
          "**Bitmap Index Scan → Bitmap Heap Scan**: collects matching row locations into a bitmap, sorts them by page, then reads each heap page once. The middle ground for \"some\" rows scattered across the table; also how Postgres combines indexes (`BitmapAnd` / `BitmapOr`).",
        ] },
        { type: "h", text: "Join types" },
        { type: "list", items: [
          "**Nested Loop**: for each outer row, look up the inner side (ideally via an index). Unbeatable when the outer side is small; disastrous when the estimate said 10 rows and reality was 100,000.",
          "**Hash Join**: builds a hash table on the smaller input (the `Hash` node), then streams the larger one through it. The workhorse for big unsorted equi-joins; spills to disk when the hash exceeds `work_mem`.",
          "**Merge Join**: walks two inputs already sorted on the join key (often from indexes) in step. Good for large inputs that are pre-sorted.",
        ] },
        { type: "h", text: "Why the planner ignores your index" },
        { type: "p", text: "An index is not free to use: each row costs a random heap page read (`random_page_cost`, default 4 vs `seq_page_cost` 1). When a predicate matches more than a few percent of rows, or rows are scattered (low physical correlation), reading the whole table sequentially is genuinely cheaper. A Seq Scan is a bug only when the estimate is wrong or the query could have been selective." },
        { type: "tip", text: "To compare, disable a node type **for your session only**: `SET enable_seqscan = off;` then `EXPLAIN` again. The planner still uses a seq scan if nothing else is possible, but otherwise shows you the best alternative and its cost. Never set these globally. On SSDs, lowering `random_page_cost` to ~1.1 is the usual real fix." },
        { type: "tip", text: "`SET max_parallel_workers_per_gather = 0;` removes `Gather` / `Parallel Seq Scan` nodes so plans are simpler to read. The lessons here do that so everyone sees the same plan; in production, parallelism is usually what you want for big scans." },
      ],
      example: {
        title: "Primary-key lookup vs an unindexed filter",
        code: `SET max_parallel_workers_per_gather = 0;

-- id is the primary key: one index probe.
EXPLAIN (COSTS OFF)
SELECT * FROM orders WHERE id = 4242;

-- amount has no index: every row is read and filtered.
EXPLAIN (COSTS OFF)
SELECT * FROM orders WHERE amount > 9900;`,
        output: `               QUERY PLAN
----------------------------------------
 Index Scan using orders_pkey on orders
   Index Cond: (id = 4242)
(2 rows)

              QUERY PLAN
--------------------------------------
 Seq Scan on orders
   Filter: (amount > '9900'::numeric)
(2 rows)`,
        notes: [
          "`COSTS OFF` hides the cost and row estimates so the plan shape is easy to read (and identical on every machine).",
          "`Index Cond` is applied while walking the index; `Filter` is applied to each row after it has been read. Lots of rows removed by a `Filter` is the classic sign of a missing or unusable index.",
        ],
      },
      challenges: [
        {
          id: "pk-lookup-plan",
          title: "Plan a primary-key lookup",
          task: "Show the plan (with `EXPLAIN (COSTS OFF)`) for fetching every column of the order with `id = 150000`. Start the file with `SET max_parallel_workers_per_gather = 0;`.",
          starter: `SET max_parallel_workers_per_gather = 0;

SELECT * FROM orders WHERE id = 150000;
-- TODO: show the plan instead of the row`,
          expected: `               QUERY PLAN
----------------------------------------
 Index Scan using orders_pkey on orders
   Index Cond: (id = 150000)
(2 rows)`,
          hints: [
            "Prefix the query with `EXPLAIN (COSTS OFF)`.",
            "Expect an `Index Scan using orders_pkey`: a primary key is backed by a unique B-tree index.",
          ],
          solution: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT * FROM orders WHERE id = 150000;`,
          explain: "A unique key matches at most one row, so the planner walks the `orders_pkey` B-tree (a few pages) and fetches a single heap tuple. `Index Cond` shows the predicate is evaluated inside the index, not as a post-filter.",
        },
        {
          id: "index-only-count",
          title: "Count without touching the table",
          task: "The support dashboard needs **how many** orders customer 77 has. Write it so the plan becomes an `Index Only Scan` on `orders_customer_id_idx`, and print that plan with `EXPLAIN (COSTS OFF)`.",
          starter: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT * FROM orders WHERE customer_id = 77;
-- TODO: we only need the count`,
          expected: `                          QUERY PLAN
--------------------------------------------------------------
 Aggregate
   ->  Index Only Scan using orders_customer_id_idx on orders
         Index Cond: (customer_id = 77)
(3 rows)`,
          hints: [
            "`SELECT *` forces a visit to the heap for every row: the index does not contain `status`, `amount`...",
            "`count(*)` with a `WHERE` on `customer_id` needs nothing but the index.",
            "Index-only scans also depend on the visibility map, which the setup's `VACUUM` filled in.",
          ],
          solution: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT count(*) FROM orders WHERE customer_id = 77;`,
          explain: "When every column the query references lives in the index, Postgres can answer from the index alone, checking the visibility map instead of the heap. On a freshly bulk-loaded table that was never vacuumed the same query would still visit the heap: autovacuum (or a manual `VACUUM`) is what makes index-only scans cheap.",
        },
        {
          id: "nested-loop-join",
          title: "One customer and their orders",
          task: "Show the plan for `SELECT c.name, o.id, o.amount FROM customers c JOIN orders o ON o.customer_id = c.id WHERE c.id = 42;` using `EXPLAIN (COSTS OFF)`. Keep the aliases `c` and `o` and the filter on `c.id`.",
          starter: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT c.name, o.id, o.amount
FROM customers c
JOIN orders o ON o.customer_id = c.id;
-- TODO: only customer 42`,
          expected: `                       QUERY PLAN
---------------------------------------------------------
 Nested Loop
   ->  Index Scan using customers_pkey on customers c
         Index Cond: (id = 42)
   ->  Bitmap Heap Scan on orders o
         Recheck Cond: (customer_id = 42)
         ->  Bitmap Index Scan on orders_customer_id_idx
               Index Cond: (customer_id = 42)
(7 rows)`,
          hints: [
            "Add `WHERE c.id = 42` to the starter.",
            "Read the result bottom-up: which side runs once, and which side runs per outer row?",
          ],
          solution: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT c.name, o.id, o.amount
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE c.id = 42;`,
          explain: "With one outer row, a Nested Loop is ideal: probe `customers_pkey` once, then probe `orders_customer_id_idx` for that customer. Notice the planner pushed `c.id = 42` across the join (`customer_id = 42`) because the join condition makes them equal. Without the filter (the starter), the whole of both tables is needed and a Hash Join wins.",
        },
        {
          id: "force-the-alternative",
          title: "Ask the planner for its second choice",
          task: "`customer_id > 100` matches 99% of orders. Print the normal plan for `SELECT id, amount FROM orders WHERE customer_id > 100;`, then set `enable_seqscan = off` for the session, print the plan again, and `RESET enable_seqscan`. All with `EXPLAIN (COSTS OFF)`.",
          starter: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT id, amount FROM orders WHERE customer_id > 100;
-- TODO: show what the planner would do without a seq scan`,
          expected: `          QUERY PLAN
-------------------------------
 Seq Scan on orders
   Filter: (customer_id > 100)
(2 rows)

                    QUERY PLAN
---------------------------------------------------
 Bitmap Heap Scan on orders
   Recheck Cond: (customer_id > 100)
   ->  Bitmap Index Scan on orders_customer_id_idx
         Index Cond: (customer_id > 100)
(4 rows)`,
          hints: [
            "`SET enable_seqscan = off;` affects only your session.",
            "Run the same `EXPLAIN` again after it, then `RESET enable_seqscan;`.",
            "In a real investigation you would use `EXPLAIN (ANALYZE, BUFFERS)` for both and compare actual time and pages read.",
          ],
          solution: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT id, amount FROM orders WHERE customer_id > 100;

SET enable_seqscan = off;

EXPLAIN (COSTS OFF)
SELECT id, amount FROM orders WHERE customer_id > 100;

RESET enable_seqscan;`,
          explain: "The index exists, but for 99% of the table a sequential read is cheaper than a bitmap over almost every page. Disabling seq scans shows the runner-up plan; comparing both with `EXPLAIN ANALYZE` tells you whether the planner's cost model matches your hardware. If the forced plan is really faster, fix the model (`random_page_cost`, `effective_cache_size`) or the statistics, not the query.",
        },
      ],
      interview: [
        { q: "How do you approach a slow query someone sends you?", a: "Get `EXPLAIN (ANALYZE, BUFFERS)` on realistic data (in a transaction I roll back if it writes). Read bottom-up, find the node where most time goes and the lowest node where estimated vs actual rows diverge badly. Then decide: missing or unusable index (Filter removing many rows, non-sargable predicate), bad estimate (stale stats, correlated columns → ANALYZE, CREATE STATISTICS), or a wrong join strategy caused by that estimate. Check `Buffers: read` vs `hit` to separate I/O from CPU, and look for Sorts / Hashes spilling to disk (`work_mem`)." },
        { q: "Why might Postgres choose a Seq Scan even though an index exists on the filtered column?", a: "Because it estimates the seq scan is cheaper: the predicate matches a large fraction of rows, the rows are physically scattered (low correlation, so many random heap reads), the table is small, or the column is wrapped in a function or cast so the index cannot be used at all. It can also be a wrong estimate from stale statistics. `enable_seqscan = off` in a session shows the alternative to compare." },
        { q: "What is the difference between an Index Scan, an Index Only Scan and a Bitmap Heap Scan?", a: "An Index Scan walks the index and fetches each heap row in index order (good for few rows or ordered output). An Index Only Scan returns columns straight from the index, visiting the heap only for pages not all-visible in the visibility map. A Bitmap scan first collects all matching TIDs into a page-ordered bitmap, then reads each heap page once; it suits medium selectivity and can combine several indexes with BitmapAnd/BitmapOr, but loses index order." },
      ],
    },
    {
      id: "btree-indexes",
      title: "B-tree indexes",
      summary: "Single and composite indexes, the leftmost-prefix rule, ORDER BY + LIMIT, uniqueness and the write cost.",
      minutes: 30,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS payments CASCADE;

CREATE TABLE payments (
  id           bigint PRIMARY KEY,
  merchant_id  int NOT NULL,
  customer_id  int NOT NULL,
  status       text NOT NULL,
  amount       numeric(12,2) NOT NULL,
  reference    text NOT NULL,
  created_at   timestamp NOT NULL
);

-- 100,000 payments across 500 merchants. A legacy import duplicated 4 references.
INSERT INTO payments (id, merchant_id, customer_id, status, amount, reference, created_at)
SELECT g,
       g % 500 + 1,
       (g * 7) % 20000 + 1,
       CASE WHEN g % 20 = 0 THEN 'failed' ELSE 'captured' END,
       (g % 1000) * 5 + 49.00,
       'PAY-' || lpad(CASE WHEN g % 25000 = 0 THEN g - 1 ELSE g END::text, 6, '0'),
       timestamp '2024-01-01' + g * interval '5 minutes'
FROM generate_series(1, 100000) AS g;

CREATE INDEX payments_customer_idx ON payments (customer_id);
CREATE INDEX payments_customer_created_idx ON payments (customer_id, created_at);

VACUUM ANALYZE payments;`,
      theory: [
        { type: "p", text: "A B-tree is a balanced tree of 8 kB pages: a root, a few levels of internal pages, and leaf pages holding `(key, TID)` entries in **sorted order**, linked left-to-right. A lookup is a handful of page reads even for billions of rows (depth is rarely more than 4), and because leaves are sorted and linked, the same index answers `=`, `<`, `>`, `BETWEEN`, `IN`, prefix `LIKE 'abc%'` (with a `C` collation or `text_pattern_ops`), and `ORDER BY` in either direction." },
        { type: "code", label: "the everyday forms", code: `CREATE INDEX payments_merchant_idx ON payments (merchant_id);
CREATE INDEX payments_merchant_created_idx ON payments (merchant_id, created_at);
CREATE UNIQUE INDEX payments_reference_key ON payments (reference);
DROP INDEX payments_merchant_idx;

-- \\d payments lists a table's indexes in psql; from SQL:
SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'payments';` },
        { type: "h", text: "Composite indexes and column order" },
        { type: "p", text: "A composite index on `(a, b)` is sorted by `a`, then by `b` within each `a`. It serves `WHERE a = ?`, `WHERE a = ? AND b = ?`, `WHERE a = ? AND b > ?` and `WHERE a = ? ORDER BY b` efficiently: the **leftmost-prefix rule**. It does **not** efficiently serve `WHERE b = ?` alone, because matching `b` values are scattered across every `a`." },
        { type: "list", items: [
          "Put **equality** columns first, then the **range or sort** column: `(merchant_id, created_at)` for \"merchant X's payments in March, newest first\".",
          "Among equality columns, order matters less than people think; pick the order that lets the index serve the most queries.",
          "An index on `(a)` is redundant next to one on `(a, b)`: the composite already serves `WHERE a = ?`. Dropping the single-column one saves writes and memory (the composite is a bit bigger to scan, rarely an issue).",
        ] },
        { type: "h", text: "ORDER BY + LIMIT" },
        { type: "p", text: "If an index delivers rows already in the requested order, the plan becomes `Limit → Index Scan` and stops after N rows: no Sort, no reading of the other matches. This is what makes \"latest 20 for this merchant\" fast whether the merchant has 50 rows or 5 million. `Index Scan Backward` is the same index read from the right; you only need `DESC` in the index definition for mixed directions like `ORDER BY a ASC, b DESC`." },
        { type: "h", text: "Unique indexes" },
        { type: "p", text: "`UNIQUE` constraints and primary keys are implemented as unique B-tree indexes. They are a correctness tool first (idempotency keys, payment references) and a fast lookup second. Building one fails if duplicates already exist, so clean data first. NULLs are distinct by default; PG 15+ supports `UNIQUE NULLS NOT DISTINCT`." },
        { type: "h", text: "The cost of indexes" },
        { type: "warn", text: "Every index is updated on every `INSERT`, on every `DELETE` (eventually, by vacuum) and on `UPDATE`s that change an indexed column or cannot be done as a HOT update. Ten indexes on a hot table means ten extra writes and WAL records per row, more memory pressure and slower vacuum. Index for the queries you actually run." },
        { type: "tip", text: "Find dead weight with `pg_stat_user_indexes`: `SELECT indexrelname, idx_scan, pg_size_pretty(pg_relation_size(indexrelid)) FROM pg_stat_user_indexes WHERE idx_scan = 0;` Check every replica (stats are per server) and that stats were not reset recently before dropping, and never drop an index that backs a constraint." },
      ],
      example: {
        title: "Before and after an index on merchant_id",
        code: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT id, amount FROM payments WHERE merchant_id = 42;

CREATE INDEX payments_merchant_idx ON payments (merchant_id);

EXPLAIN (COSTS OFF)
SELECT id, amount FROM payments WHERE merchant_id = 42;`,
        output: `          QUERY PLAN
------------------------------
 Seq Scan on payments
   Filter: (merchant_id = 42)
(2 rows)

                    QUERY PLAN
--------------------------------------------------
 Bitmap Heap Scan on payments
   Recheck Cond: (merchant_id = 42)
   ->  Bitmap Index Scan on payments_merchant_idx
         Index Cond: (merchant_id = 42)
(4 rows)`,
        notes: [
          "Merchant 42 has 200 rows spread through the table, so a bitmap scan (read each heap page once) beats a plain index scan.",
          "Re-run the lesson setup to reset the table before the challenges.",
        ],
      },
      challenges: [
        {
          id: "merchant-index",
          title: "Index the merchant lookup",
          task: "The merchant dashboard filters by `merchant_id` and is doing a Seq Scan. Create a B-tree index named `payments_merchant_idx` on `merchant_id`.",
          starter: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT id, amount FROM payments WHERE merchant_id = 42;
-- TODO: create payments_merchant_idx`,
          check: "verify",
          verify: `SET max_parallel_workers_per_gather = 0;
SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'payments' ORDER BY indexname;
EXPLAIN (COSTS OFF) SELECT id, amount FROM payments WHERE merchant_id = 42;`,
          expected: `           indexname           |                                              indexdef
-------------------------------+-----------------------------------------------------------------------------------------------------
 payments_customer_created_idx | CREATE INDEX payments_customer_created_idx ON public.payments USING btree (customer_id, created_at)
 payments_customer_idx         | CREATE INDEX payments_customer_idx ON public.payments USING btree (customer_id)
 payments_merchant_idx         | CREATE INDEX payments_merchant_idx ON public.payments USING btree (merchant_id)
 payments_pkey                 | CREATE UNIQUE INDEX payments_pkey ON public.payments USING btree (id)
(4 rows)

                    QUERY PLAN
--------------------------------------------------
 Bitmap Heap Scan on payments
   Recheck Cond: (merchant_id = 42)
   ->  Bitmap Index Scan on payments_merchant_idx
         Index Cond: (merchant_id = 42)
(4 rows)`,
          hints: [
            "`CREATE INDEX name ON table (column);`",
            "The checker lists the table's indexes and re-plans the merchant query.",
          ],
          solution: `CREATE INDEX payments_merchant_idx ON payments (merchant_id);`,
          explain: "`CREATE INDEX` defaults to a B-tree. After it exists the planner can turn `merchant_id = 42` into an `Index Cond`; the bitmap scan then reads only the ~200 heap pages holding that merchant's rows instead of all of them.",
        },
        {
          id: "composite-for-latest",
          title: "Latest payments without a sort",
          task: "The app shows a merchant's 5 most recent payments: `SELECT id, amount, created_at FROM payments WHERE merchant_id = 42 ORDER BY created_at DESC LIMIT 5;`. Create an index named `payments_merchant_created_idx` that makes this a `Limit → Index Scan` with `merchant_id` in the `Index Cond`. The starter has the columns in the wrong order; fix it.",
          starter: `CREATE INDEX payments_merchant_created_idx ON payments (created_at, merchant_id);`,
          check: "verify",
          verify: `SET max_parallel_workers_per_gather = 0;
SELECT indexdef FROM pg_indexes WHERE indexname = 'payments_merchant_created_idx';
EXPLAIN (COSTS OFF)
SELECT id, amount, created_at FROM payments WHERE merchant_id = 42 ORDER BY created_at DESC LIMIT 5;`,
          expected: `                                              indexdef
-----------------------------------------------------------------------------------------------------
 CREATE INDEX payments_merchant_created_idx ON public.payments USING btree (merchant_id, created_at)
(1 row)

                                QUERY PLAN
---------------------------------------------------------------------------
 Limit
   ->  Index Scan Backward using payments_merchant_created_idx on payments
         Index Cond: (merchant_id = 42)
(3 rows)`,
          hints: [
            "Equality column first, then the sort column.",
            "`(merchant_id, created_at)`: inside merchant 42's slice of the index, rows are already ordered by `created_at`, so reading it backwards gives newest first.",
          ],
          solution: `CREATE INDEX payments_merchant_created_idx ON payments (merchant_id, created_at);`,
          explain: "With `(created_at, merchant_id)` the planner walks the **whole** index newest-first and checks `merchant_id` on every entry until it finds 5 matches: fine for a busy merchant, terrible for a quiet one. With `(merchant_id, created_at)` it jumps straight to merchant 42 and reads exactly 5 entries backwards. Equality first, range/sort last.",
        },
        {
          id: "unique-reference",
          title: "Enforce unique payment references",
          task: "Payment references must be unique, but a legacy import duplicated a few. Delete the duplicates (for each duplicated `reference`, **keep the row with the lowest `id`**), then create a unique index named `payments_reference_key` on `reference`.",
          starter: `SELECT reference, count(*) AS copies
FROM payments
GROUP BY reference
HAVING count(*) > 1
ORDER BY reference;
-- TODO: delete the extra copies, then add the unique index`,
          check: "verify",
          verify: `SELECT count(*) AS payments, count(DISTINCT reference) AS refs FROM payments;
SELECT indexdef FROM pg_indexes WHERE indexname = 'payments_reference_key';`,
          expected: ` payments | refs
----------+-------
    99996 | 99996
(1 row)

                                       indexdef
---------------------------------------------------------------------------------------
 CREATE UNIQUE INDEX payments_reference_key ON public.payments USING btree (reference)
(1 row)`,
          hints: [
            "`CREATE UNIQUE INDEX` fails while duplicates exist, so the `DELETE` must come first.",
            "A self-join finds the extra copies: `DELETE FROM payments p USING payments keep WHERE p.reference = keep.reference AND p.id > keep.id;`",
            "In production, run both in one transaction (or add the index `CONCURRENTLY` afterwards) so new duplicates cannot sneak in between.",
          ],
          solution: `BEGIN;

DELETE FROM payments p
USING payments keep
WHERE p.reference = keep.reference
  AND p.id > keep.id;

CREATE UNIQUE INDEX payments_reference_key ON payments (reference);

COMMIT;`,
          explain: "`DELETE ... USING` joins the table to itself: a row is deleted when another row has the same reference and a lower id, so exactly the first copy survives. The unique index then guarantees it never happens again and doubles as the lookup index for `WHERE reference = ?` (idempotency checks, reconciliation).",
        },
        {
          id: "drop-redundant-index",
          title: "Drop the redundant index",
          task: "`payments` has `payments_customer_idx (customer_id)` and `payments_customer_created_idx (customer_id, created_at)`. One of them is pure write overhead. Drop it, keeping customer lookups indexed.",
          starter: `SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'payments'
ORDER BY indexname;
-- TODO: drop the index the other one makes redundant`,
          check: "verify",
          verify: `SET max_parallel_workers_per_gather = 0;
SELECT indexname FROM pg_indexes WHERE tablename = 'payments' ORDER BY indexname;
EXPLAIN (COSTS OFF) SELECT id FROM payments WHERE customer_id = 7;`,
          expected: `           indexname
-------------------------------
 payments_customer_created_idx
 payments_pkey
(2 rows)

                        QUERY PLAN
----------------------------------------------------------
 Bitmap Heap Scan on payments
   Recheck Cond: (customer_id = 7)
   ->  Bitmap Index Scan on payments_customer_created_idx
         Index Cond: (customer_id = 7)
(4 rows)`,
          hints: [
            "Apply the leftmost-prefix rule: which index can serve `WHERE customer_id = ?` on its own?",
            "Keep the composite; drop the single-column one.",
          ],
          solution: `DROP INDEX payments_customer_idx;`,
          explain: "`customer_id` is the leading column of the composite, so `WHERE customer_id = 7` still gets an `Index Cond`, as the plan shows. The single-column index only cost writes, WAL and cache space. In production use `DROP INDEX CONCURRENTLY` to avoid blocking writes, and confirm with `pg_stat_user_indexes` first.",
        },
      ],
      interview: [
        { q: "You have an index on (a, b). Which of these can use it: WHERE a = 1, WHERE b = 2, WHERE a = 1 ORDER BY b, WHERE a > 1 AND b = 2?", a: "`WHERE a = 1` and `WHERE a = 1 ORDER BY b` fully (the latter returns rows pre-sorted). `WHERE a > 1 AND b = 2` uses `a` as the range and checks `b` inside the index for each entry, less efficient than an `(b, a)` index would be. `WHERE b = 2` alone generally cannot use it efficiently (Postgres 18 adds skip scan for low-cardinality leading columns, but don't rely on it)." },
        { q: "Why not just index every column?", a: "Each index adds work to every insert and to updates of its columns (and prevents HOT updates when an indexed column changes), adds WAL volume and replication lag, consumes buffer cache and disk, and slows vacuum. Single-column indexes also rarely serve multi-column filters well. Index for real query patterns, prefer a few well-chosen composites, and remove unused ones found via `pg_stat_user_indexes`." },
        { q: "How does an index make `ORDER BY created_at DESC LIMIT 20` fast?", a: "The B-tree stores keys sorted, so the executor reads the index backwards and stops after 20 entries; there's no Sort node and it never reads the other rows. With an equality filter, the index must lead with the equality column(s) and then the sort column, e.g. `(merchant_id, created_at)`." },
      ],
    },
    {
      id: "specialised-indexes",
      title: "Partial, expression, covering, GIN & BRIN indexes",
      summary: "Pick the index type and shape that matches the query: subsets, expressions, index-only scans, jsonb, full-text and time series.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS payouts CASCADE;
DROP TABLE IF EXISTS events CASCADE;
DROP TABLE IF EXISTS tickets CASCADE;

CREATE TABLE users (
  id     int PRIMARY KEY,
  email  text NOT NULL,
  name   text NOT NULL
);

-- Emails were stored as typed: some mixed case.
INSERT INTO users (id, email, name)
SELECT g,
       CASE WHEN g % 3 = 0 THEN 'User' || g || '@Example.com' ELSE 'user' || g || '@example.com' END,
       'user ' || g
FROM generate_series(1, 50000) AS g;

-- 100,000 payouts; only 0.5% are still pending.
CREATE TABLE payouts (
  id           bigint PRIMARY KEY,
  merchant_id  int NOT NULL,
  status       text NOT NULL,
  amount       numeric(12,2) NOT NULL,
  created_at   timestamp NOT NULL
);

INSERT INTO payouts (id, merchant_id, status, amount, created_at)
SELECT g,
       g % 800 + 1,
       CASE WHEN g % 200 = 0 THEN 'pending' WHEN g % 97 = 0 THEN 'failed' ELSE 'paid' END,
       (g % 500) * 20 + 100.00,
       timestamp '2024-01-01' + g * interval '4 minutes'
FROM generate_series(1, 100000) AS g;

CREATE TABLE events (
  id       bigint PRIMARY KEY,
  payload  jsonb NOT NULL
);

INSERT INTO events (id, payload)
SELECT g,
       jsonb_build_object(
         'type',    (ARRAY['payment', 'payment', 'payment', 'login', 'login', 'kyc', 'refund'])[g % 7 + 1],
         'country', (ARRAY['IN', 'IN', 'IN', 'AE', 'SG'])[g % 5 + 1],
         'channel', CASE WHEN g % 400 = 0 THEN 'chargeback' ELSE 'app' END,
         'amount',  g % 1000
       )
FROM generate_series(1, 60000) AS g;

CREATE TABLE tickets (
  id       int PRIMARY KEY,
  subject  text NOT NULL,
  body     text NOT NULL
);

INSERT INTO tickets (id, subject, body)
SELECT g,
       (ARRAY['Card declined', 'Refund delayed', 'KYC documents', 'Login issue', 'UPI payment pending'])[g % 5 + 1] || ' #' || g,
       CASE
         WHEN g % 1000 = 0 THEN 'Customer reports the mandate was cancelled twice and wants a chargeback.'
         WHEN g % 2 = 0   THEN 'Customer says the app shows an error after entering the OTP.'
         ELSE 'Customer is waiting for an update from the support team.'
       END
FROM generate_series(1, 40000) AS g;

VACUUM ANALYZE users;
VACUUM ANALYZE payouts;
VACUUM ANALYZE events;
VACUUM ANALYZE tickets;`,
      theory: [
        { type: "p", text: "A plain B-tree on a column is the default, but the best index often has a different **shape** (only some rows, an expression, extra payload columns) or a different **type** (GIN, BRIN, GiST). The rule never changes: the index must match how the query is written." },
        { type: "h", text: "Partial indexes" },
        { type: "p", text: "`CREATE INDEX ... WHERE status = 'pending'` indexes only the rows matching the predicate. A work queue where 0.5% of rows are pending gets an index 200× smaller, always hot in cache, and untouched by writes to finished rows. The planner uses it only when the query's `WHERE` implies the index predicate (write the same condition, literally)." },
        { type: "code", label: "partial index for a queue", code: `CREATE INDEX payouts_pending_idx ON payouts (created_at) WHERE status = 'pending';

-- served by it:
SELECT * FROM payouts WHERE status = 'pending' ORDER BY created_at LIMIT 10;
-- NOT served (the planner cannot prove the predicate):
SELECT * FROM payouts WHERE status = $1 ORDER BY created_at LIMIT 10;  -- generic plan` },
        { type: "h", text: "Expression indexes" },
        { type: "p", text: "`WHERE lower(email) = ...` cannot use an index on `email`: the index stores `email`, not `lower(email)`. Index the expression itself: `CREATE INDEX ON users (lower(email))`. The query must use the identical expression. Only `IMMUTABLE` functions are allowed (so not `now()`, and not `date(timestamptz)` because it depends on the session time zone). For case-insensitive uniqueness, `CREATE UNIQUE INDEX ... (lower(email))`." },
        { type: "h", text: "Covering indexes (INCLUDE)" },
        { type: "p", text: "`CREATE INDEX ... (merchant_id) INCLUDE (amount)` stores `amount` in the leaf pages without making it part of the key. Queries filtering on `merchant_id` and reading only `amount` become **Index Only Scans**. `INCLUDE` columns don't affect ordering or uniqueness, so you can add payload to a unique index without changing what is unique." },
        { type: "h", text: "GIN: jsonb, arrays and full-text" },
        { type: "list", items: [
          "GIN is an **inverted index**: one entry per key / element / lexeme, pointing at every row that contains it. Ideal for \"which rows contain X\".",
          "jsonb: `USING gin (payload)` supports `@>`, `?`, `?|`, `?&`; `USING gin (payload jsonb_path_ops)` supports only `@>` (and jsonpath `@?` / `@@`) but is smaller and faster. Querying `payload->>'type' = 'refund'` uses neither; write `payload @> '{\"type\": \"refund\"}'` or add a B-tree expression index on `(payload->>'type')`.",
          "Full-text: index `to_tsvector('english', text)` and query with `@@ to_tsquery('english', 'a & b')` (or `websearch_to_tsquery` for user input). The config argument must be spelled out so the expression is immutable and matches the index.",
          "GIN writes are expensive (one row → many entries); `fastupdate` buffers them in a pending list. Fuzzy `ILIKE '%abc%'` needs the `pg_trgm` extension's GIN opclass, not covered here.",
        ] },
        { type: "h", text: "BRIN for append-only time series" },
        { type: "p", text: "A BRIN index stores just the min/max of each block range (128 pages by default). It is tiny (kilobytes for gigabytes of table) and works when the column's values follow the physical order, like `created_at` on an append-only log. Queries on a time range skip block ranges that cannot match. Useless when values are randomly placed: check `pg_stats.correlation` close to ±1." },
        { type: "code", label: "BRIN on a sensor log", code: `CREATE INDEX readings_recorded_brin ON readings USING brin (recorded_at);
-- 1 billion rows: B-tree ≈ 21 GB, BRIN ≈ 1 MB. Plans show Bitmap Heap Scan + "Rows Removed by Index Recheck".` },
        { type: "h", text: "Building indexes in production" },
        { type: "warn", text: "Plain `CREATE INDEX` takes a `SHARE` lock: reads continue but **all writes block** until the build finishes. On a live table use `CREATE INDEX CONCURRENTLY`: slower (two table scans), cannot run inside a transaction block, and if it fails it leaves an `INVALID` index you must `DROP INDEX CONCURRENTLY` and retry. Most migration tools need a flag to run it outside a transaction." },
      ],
      example: {
        title: "Case-insensitive email lookup with an expression index",
        code: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT id, email FROM users WHERE lower(email) = 'user4242@example.com';

CREATE INDEX users_email_lower_idx ON users (lower(email));

EXPLAIN (COSTS OFF)
SELECT id, email FROM users WHERE lower(email) = 'user4242@example.com';

SELECT id, email FROM users WHERE lower(email) = 'user4242@example.com';`,
        output: `                       QUERY PLAN
---------------------------------------------------------
 Seq Scan on users
   Filter: (lower(email) = 'user4242@example.com'::text)
(2 rows)

                            QUERY PLAN
-------------------------------------------------------------------
 Bitmap Heap Scan on users
   Recheck Cond: (lower(email) = 'user4242@example.com'::text)
   ->  Bitmap Index Scan on users_email_lower_idx
         Index Cond: (lower(email) = 'user4242@example.com'::text)
(4 rows)

  id  |        email
------+----------------------
 4242 | User4242@Example.com
(1 row)`,
        notes: [
          "The stored email keeps its original casing; only the lookup is case-insensitive.",
          "Run `ANALYZE users` after creating an expression index: Postgres keeps statistics on indexed expressions, which improves row estimates for `lower(email) = ...`.",
        ],
      },
      challenges: [
        {
          id: "pending-partial-index",
          title: "A partial index for the payout queue",
          task: "A worker polls `SELECT id, merchant_id, amount FROM payouts WHERE status = 'pending' ORDER BY created_at LIMIT 10;`. Create a **partial** index named `payouts_pending_idx` that covers only pending payouts and returns them in `created_at` order.",
          starter: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT id, merchant_id, amount FROM payouts
WHERE status = 'pending'
ORDER BY created_at
LIMIT 10;
-- TODO: create payouts_pending_idx`,
          check: "verify",
          verify: `SET max_parallel_workers_per_gather = 0;
SELECT indexdef FROM pg_indexes WHERE indexname = 'payouts_pending_idx';
EXPLAIN (COSTS OFF)
SELECT id, merchant_id, amount FROM payouts WHERE status = 'pending' ORDER BY created_at LIMIT 10;`,
          expected: `                                                   indexdef
--------------------------------------------------------------------------------------------------------------
 CREATE INDEX payouts_pending_idx ON public.payouts USING btree (created_at) WHERE (status = 'pending'::text)
(1 row)

                      QUERY PLAN
-------------------------------------------------------
 Limit
   ->  Index Scan using payouts_pending_idx on payouts
(2 rows)`,
          hints: [
            "Key the index on the sort column: `(created_at)`.",
            "Add the predicate at the end: `... ON payouts (created_at) WHERE status = 'pending';`",
          ],
          solution: `CREATE INDEX payouts_pending_idx ON payouts (created_at) WHERE status = 'pending';`,
          explain: "The index holds only 500 entries, already sorted by `created_at`. The plan has no `Index Cond` and no `Filter`: every entry in the index is pending by construction, so the executor just reads the first 10. Rows leave the index automatically when their status changes.",
        },
        {
          id: "covering-index",
          title: "Merchant totals from the index alone",
          task: "Finance runs `SELECT sum(amount) FROM payouts WHERE merchant_id = 42;` constantly. Create an index named `payouts_merchant_cover_idx` keyed on `merchant_id` that also carries `amount`, so the plan becomes an `Index Only Scan`.",
          starter: `CREATE INDEX payouts_merchant_cover_idx ON payouts (merchant_id);
-- TODO: this still has to visit the heap for amount`,
          check: "verify",
          verify: `SET max_parallel_workers_per_gather = 0;
SELECT indexdef FROM pg_indexes WHERE indexname = 'payouts_merchant_cover_idx';
EXPLAIN (COSTS OFF) SELECT sum(amount) FROM payouts WHERE merchant_id = 42;`,
          expected: `                                               indexdef
------------------------------------------------------------------------------------------------------
 CREATE INDEX payouts_merchant_cover_idx ON public.payouts USING btree (merchant_id) INCLUDE (amount)
(1 row)

                            QUERY PLAN
-------------------------------------------------------------------
 Aggregate
   ->  Index Only Scan using payouts_merchant_cover_idx on payouts
         Index Cond: (merchant_id = 42)
(3 rows)`,
          hints: [
            "`INCLUDE (column)` adds non-key payload to the leaf pages.",
            "`CREATE INDEX payouts_merchant_cover_idx ON payouts (merchant_id) INCLUDE (amount);`",
          ],
          solution: `CREATE INDEX payouts_merchant_cover_idx ON payouts (merchant_id) INCLUDE (amount);`,
          explain: "Everything the query needs (`merchant_id` to filter, `amount` to sum) is in the index, and the table is all-visible after the setup's vacuum, so no heap pages are read. A composite `(merchant_id, amount)` would also work; `INCLUDE` is the better fit when the extra column is never filtered or sorted on, and it is the only way to add payload to a `UNIQUE` index.",
        },
        {
          id: "jsonb-gin",
          title: "Search jsonb events with GIN",
          task: "Risk needs every chargeback event: `SELECT count(*) FROM events WHERE payload @> '{\"channel\": \"chargeback\"}';`. Create an index named `events_payload_idx` that this containment query can use, choosing the smaller GIN operator class since only `@>` is needed.",
          starter: `CREATE INDEX events_payload_idx ON events (payload);
-- TODO: a B-tree on jsonb cannot answer @>`,
          check: "verify",
          verify: `SET max_parallel_workers_per_gather = 0;
SELECT indexdef FROM pg_indexes WHERE indexname = 'events_payload_idx';
EXPLAIN (COSTS OFF) SELECT count(*) FROM events WHERE payload @> '{"channel": "chargeback"}';
SELECT count(*) FROM events WHERE payload @> '{"channel": "chargeback"}';`,
          expected: `                                      indexdef
-------------------------------------------------------------------------------------
 CREATE INDEX events_payload_idx ON public.events USING gin (payload jsonb_path_ops)
(1 row)

                                QUERY PLAN
---------------------------------------------------------------------------
 Aggregate
   ->  Bitmap Heap Scan on events
         Recheck Cond: (payload @> '{"channel": "chargeback"}'::jsonb)
         ->  Bitmap Index Scan on events_payload_idx
               Index Cond: (payload @> '{"channel": "chargeback"}'::jsonb)
(5 rows)

 count
-------
   150
(1 row)`,
          hints: [
            "GIN indexes are created with `USING gin (...)`.",
            "Put the operator class after the column: `USING gin (payload jsonb_path_ops)`.",
          ],
          solution: `CREATE INDEX events_payload_idx ON events USING gin (payload jsonb_path_ops);`,
          explain: "A B-tree on jsonb only supports whole-value comparisons (`=`, `<`), so the starter's index is ignored for `@>`. GIN with `jsonb_path_ops` hashes each path-plus-value, so `channel = chargeback` becomes one index lookup returning 150 rows. The default `jsonb_ops` class would also work and additionally supports key-existence (`?`), at a larger size.",
        },
        {
          id: "fulltext-concurrently",
          title: "Full-text search, built without blocking writes",
          task: "Support agents search tickets by words. Build a GIN full-text index named `tickets_search_idx` on `to_tsvector('english', subject || ' ' || body)`, **concurrently** because the table takes writes all day. The checker then searches for `mandate & chargeback` using that exact expression.",
          starter: `SELECT id, subject
FROM tickets
WHERE body ILIKE '%mandate%' AND body ILIKE '%chargeback%'
ORDER BY id
LIMIT 5;
-- TODO: build tickets_search_idx concurrently`,
          check: "verify",
          verify: `SET max_parallel_workers_per_gather = 0;
SELECT indexdef FROM pg_indexes WHERE indexname = 'tickets_search_idx';
EXPLAIN (COSTS OFF)
SELECT count(*) FROM tickets
WHERE to_tsvector('english', subject || ' ' || body) @@ to_tsquery('english', 'mandate & chargeback');
SELECT id, subject FROM tickets
WHERE to_tsvector('english', subject || ' ' || body) @@ to_tsquery('english', 'mandate & chargeback')
ORDER BY id
LIMIT 5;`,
          expected: `                                                             indexdef
-----------------------------------------------------------------------------------------------------------------------------------
 CREATE INDEX tickets_search_idx ON public.tickets USING gin (to_tsvector('english'::regconfig, ((subject || ' '::text) || body)))
(1 row)

                                                                QUERY PLAN
-------------------------------------------------------------------------------------------------------------------------------------------
 Aggregate
   ->  Bitmap Heap Scan on tickets
         Recheck Cond: (to_tsvector('english'::regconfig, ((subject || ' '::text) || body)) @@ '''mandat'' & ''chargeback'''::tsquery)
         ->  Bitmap Index Scan on tickets_search_idx
               Index Cond: (to_tsvector('english'::regconfig, ((subject || ' '::text) || body)) @@ '''mandat'' & ''chargeback'''::tsquery)
(5 rows)

  id  |       subject
------+---------------------
 1000 | Card declined #1000
 2000 | Card declined #2000
 3000 | Card declined #3000
 4000 | Card declined #4000
 5000 | Card declined #5000
(5 rows)`,
          hints: [
            "`CREATE INDEX CONCURRENTLY name ON table USING gin (expression);`",
            "Wrap the expression in its own parentheses: `USING gin (to_tsvector('english', subject || ' ' || body))`.",
            "`CONCURRENTLY` cannot run inside `BEGIN ... COMMIT`; run it as a standalone statement.",
          ],
          solution: `CREATE INDEX CONCURRENTLY tickets_search_idx
  ON tickets USING gin (to_tsvector('english', subject || ' ' || body));`,
          explain: "The index stores stemmed lexemes (`mandat`, `chargeback`) for every ticket, so the `@@` query becomes a bitmap lookup instead of running `to_tsvector` on 40,000 rows. The query must repeat the indexed expression exactly, config name included; many teams store it in a generated column (`GENERATED ALWAYS AS (...) STORED`) to make that foolproof. `CONCURRENTLY` lets inserts and updates continue during the build.",
        },
      ],
      interview: [
        { q: "When would you use a partial index, and what is the catch?", a: "When queries target a small, well-defined subset: pending jobs, unprocessed webhooks, non-deleted rows (`WHERE deleted_at IS NULL`), or a unique constraint that applies only to active rows. It is smaller and cheaper to maintain. The catch: the planner uses it only if it can prove the query's WHERE implies the index predicate, so parameterised predicates (`status = $1`) in generic prepared plans won't match; write the literal condition." },
        { q: "How would you index a jsonb column queried by different keys?", a: "If queries use containment (`payload @> '{...}'`) across many keys, one GIN index (`jsonb_path_ops` if only `@>` is needed). If one or two keys are filtered, sorted or range-compared (`payload->>'amount'`), a B-tree expression index on that extraction is smaller and supports ranges and ORDER BY. If a key is queried constantly, promoting it to a real column is often best." },
        { q: "What does CREATE INDEX CONCURRENTLY do differently, and what can go wrong?", a: "It builds without the SHARE lock, so writes continue: it scans the table twice and waits for transactions that could see an inconsistent state. It can't run in a transaction block, takes longer, and waits on long-running transactions. If it fails (deadlock, uniqueness violation, cancellation) it leaves an INVALID index that still slows writes, so check `pg_index.indisvalid`, drop it concurrently and retry." },
      ],
    },
    {
      id: "query-rewrites",
      title: "Rewriting slow queries",
      summary: "Sargable predicates, keyset pagination, killing N+1, and EXISTS vs IN vs JOIN.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS txns CASCADE;
DROP TABLE IF EXISTS blocked_accounts CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;

CREATE TABLE accounts (
  id    int PRIMARY KEY,
  name  text NOT NULL,
  city  text NOT NULL
);

INSERT INTO accounts (id, name, city)
SELECT g,
       'account_' || g,
       (ARRAY['Mumbai', 'Pune', 'Delhi', 'Bengaluru'])[g % 4 + 1]
FROM generate_series(1, 5000) AS g;

-- 150,000 transactions; accounts 4991-5000 have none.
CREATE TABLE txns (
  id          bigint PRIMARY KEY,
  account_id  int NOT NULL REFERENCES accounts (id),
  kind        text NOT NULL,
  amount      numeric(12,2) NOT NULL,
  created_at  timestamp NOT NULL
);

INSERT INTO txns (id, account_id, kind, amount, created_at)
SELECT g,
       g % 4990 + 1,
       CASE WHEN g % 4 = 0 THEN 'debit' ELSE 'credit' END,
       (g % 300) * 15 + 25.00,
       timestamp '2024-01-01' + g * interval '2 minutes'
FROM generate_series(1, 150000) AS g;

CREATE INDEX txns_account_id_idx ON txns (account_id);
CREATE INDEX txns_created_at_idx ON txns (created_at);

CREATE TABLE blocked_accounts (
  account_id  int,
  reason      text NOT NULL
);

INSERT INTO blocked_accounts (account_id, reason) VALUES
  (4993, 'fraud review'),
  (4997, 'KYC expired'),
  (NULL, 'imported from legacy system without an account id');

VACUUM ANALYZE accounts;
VACUUM ANALYZE txns;
VACUUM ANALYZE blocked_accounts;`,
      theory: [
        { type: "p", text: "Most slow queries are not fixed by a new index but by writing the predicate so an existing index **can** be used, or by asking the database one question instead of a thousand. A predicate the planner can turn into an index range is called **sargable** (Search ARGument ABLE)." },
        { type: "h", text: "Sargability: leave the column alone" },
        { type: "list", items: [
          "Functions on the column: `WHERE date(created_at) = '2024-03-01'` or `created_at::date = ...` → rewrite as a half-open range `created_at >= '2024-03-01' AND created_at < '2024-03-02'`. Same for `extract(year from ...)`, `amount * 100 > ...`, `coalesce(col, 0) = ...`.",
          "Implicit casts: comparing an `int` column to text (`id::text = '42'`, or an ORM binding a string) casts the **column**, so the index is unusable. Bind parameters with the column's type.",
          "Leading wildcards: `LIKE '%sharma'` can't use a B-tree; `LIKE 'sharma%'` can (with `text_pattern_ops` or a `C` collation). For contains-search use full-text or `pg_trgm`.",
          "Mismatched types across a join (`int` vs `bigint` is fine; `text` vs `int` is not) force casts and kill index use.",
        ] },
        { type: "h", text: "OR across columns" },
        { type: "p", text: "`WHERE merchant_id = 5 OR customer_id = 9` can only use indexes through a `BitmapOr` of two index scans; when that isn't possible it degrades to a Seq Scan. Rewriting as `... WHERE merchant_id = 5 UNION ... WHERE customer_id = 9` (or `UNION ALL` with a guard against duplicates) gives each branch its own index. `col = 1 OR col = 2 OR ...` on the same column should just be `col IN (1, 2, ...)` or `col = ANY($1)`." },
        { type: "h", text: "Keyset pagination" },
        { type: "p", text: "`LIMIT 20 OFFSET 100000` still reads and throws away 100,000 rows: page N costs O(N). Keyset (seek) pagination remembers the last row of the previous page and asks for rows **after** it, which an index answers directly: every page costs the same. Use a unique tiebreaker and a row-value comparison so ties are handled correctly." },
        { type: "code", label: "OFFSET vs keyset", code: `-- page 501: slow, and drifts when rows are inserted
SELECT id, amount, created_at FROM txns
ORDER BY created_at DESC, id DESC
LIMIT 20 OFFSET 10000;

-- the page after the cursor (created_at, id) of the last row shown: fast and stable
SELECT id, amount, created_at FROM txns
WHERE (created_at, id) < ('2024-06-22 07:42:00', 124791)
ORDER BY created_at DESC, id DESC
LIMIT 20;
-- best served by an index on (created_at, id)` },
        { type: "h", text: "N+1 queries" },
        { type: "p", text: "An ORM loop like `for account in accounts: account.transactions.count()` sends one query per row: 1 + N round trips, each paying network latency, parsing and planning. Fetch everything in **one** query with a join and `GROUP BY` (or the ORM's eager loading, which issues `WHERE account_id = ANY($1)`). In Go, the fix is usually one query plus a map keyed by id." },
        { type: "h", text: "EXISTS vs IN vs JOIN" },
        { type: "list", items: [
          "`EXISTS` / `IN (subquery)` become **semi-joins**: each outer row is returned at most once. A plain `JOIN` multiplies rows when the inner side has several matches, then people add `DISTINCT`, which is slower and hides the bug.",
          "`NOT EXISTS` becomes an **anti-join** and is what you want for \"rows with no match\".",
          "`NOT IN (subquery)` is a trap: if the subquery returns a single NULL, `x NOT IN (...)` is never true and the query returns **no rows**. It also can't be planned as an anti-join. Use `NOT EXISTS` (or `LEFT JOIN ... WHERE inner.id IS NULL`).",
        ] },
        { type: "warn", text: "`SELECT count(*) FROM huge_table` must visit every visible row (MVCC: the count depends on your snapshot). It never becomes O(1) in Postgres. For dashboards, use an estimate (`SELECT reltuples FROM pg_class WHERE relname = 'txns'`), a counter table maintained by triggers or batches, or count only a recent indexed range." },
      ],
      example: {
        title: "An implicit cast that hides the primary key",
        code: `SET max_parallel_workers_per_gather = 0;

-- An ORM sent the id as text, so the column gets cast.
EXPLAIN (COSTS OFF)
SELECT id, name FROM accounts WHERE id::text = '42';

-- Same rows, sargable: the literal is cast, not the column.
EXPLAIN (COSTS OFF)
SELECT id, name FROM accounts WHERE id = 42;`,
        output: `             QUERY PLAN
-------------------------------------
 Seq Scan on accounts
   Filter: ((id)::text = '42'::text)
(2 rows)

                 QUERY PLAN
--------------------------------------------
 Index Scan using accounts_pkey on accounts
   Index Cond: (id = 42)
(2 rows)`,
        notes: [
          "Both return the same row; only the second can use `accounts_pkey`.",
          "In Go with pgx, binding an `int64` (not a `string`) for an integer column avoids this entirely.",
        ],
      },
      challenges: [
        {
          id: "sargable-date",
          title: "Make the daily report use the index",
          task: "The daily report counts the transactions of 1 March 2024 with `created_at::date = '2024-03-01'` and does a Seq Scan, although `txns_created_at_idx` exists. Rewrite the predicate so the index is used, and show the plan with `EXPLAIN (COSTS OFF)`.",
          starter: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT count(*) FROM txns WHERE created_at::date = '2024-03-01';`,
          expected: `                                                                           QUERY PLAN
----------------------------------------------------------------------------------------------------------------------------------------------------------------
 Aggregate
   ->  Index Only Scan using txns_created_at_idx on txns
         Index Cond: ((created_at >= '2024-03-01 00:00:00'::timestamp without time zone) AND (created_at < '2024-03-02 00:00:00'::timestamp without time zone))
(3 rows)`,
          hints: [
            "The cast is applied to the column, so the index on `created_at` can't be used.",
            "Use a half-open range: from midnight inclusive to the next midnight exclusive.",
            "`WHERE created_at >= '2024-03-01' AND created_at < '2024-03-02'`",
          ],
          solution: `SET max_parallel_workers_per_gather = 0;

EXPLAIN (COSTS OFF)
SELECT count(*) FROM txns
WHERE created_at >= '2024-03-01' AND created_at < '2024-03-02';`,
          explain: "With the column untouched, the range becomes an `Index Cond` and, because only `created_at` is needed for `count(*)`, an Index Only Scan. Use `<` the next day rather than `<= '2024-03-01 23:59:59'`, which silently drops rows with fractional seconds. (An expression index on `(created_at::date)` would also work, but one range-friendly index serves every period.)",
        },
        {
          id: "keyset-page",
          title: "Keyset pagination for a statement",
          task: "Account 42's statement shows 5 transactions per page, newest first (`ORDER BY created_at DESC, id DESC`). Page 1 ended with the row `created_at = '2024-06-29 06:02:00'`, `id = 129781`. Return page 2 (`id`, `amount`, `created_at`) with a keyset condition, **no OFFSET**.",
          starter: `SELECT id, amount, created_at
FROM txns
WHERE account_id = 42
ORDER BY created_at DESC, id DESC
LIMIT 5;
-- TODO: this is page 1; seek past its last row`,
          expected: `   id   | amount  |     created_at
--------+---------+---------------------
 124791 | 4390.00 | 2024-06-22 07:42:00
 119801 | 1540.00 | 2024-06-15 09:22:00
 114811 | 3190.00 | 2024-06-08 11:02:00
 109821 |  340.00 | 2024-06-01 12:42:00
 104831 | 1990.00 | 2024-05-25 14:22:00
(5 rows)`,
          hints: [
            "Add a condition that keeps only rows strictly after the cursor in the sort order.",
            "For a descending order, \"after\" means smaller: `(created_at, id) < ('2024-06-29 06:02:00', 129781)`.",
          ],
          solution: `SELECT id, amount, created_at
FROM txns
WHERE account_id = 42
  AND (created_at, id) < ('2024-06-29 06:02:00', 129781)
ORDER BY created_at DESC, id DESC
LIMIT 5;`,
          explain: "The row-value comparison `(created_at, id) < (x, y)` means `created_at < x OR (created_at = x AND id < y)`, which handles ties on `created_at` correctly. An index on `(account_id, created_at, id)` would make every page a short backwards index read; unlike OFFSET, rows inserted meanwhile can't make the user see a row twice or skip one.",
        },
        {
          id: "kill-n-plus-one",
          title: "Replace an N+1 loop with one query",
          task: "An ORM page lists Pune accounts with `id <= 40` and, per account, fires one query for its transaction count and total. Replace it with **one** query returning `id`, `name`, `txn_count`, `total` for those accounts, ordered by `id`.",
          starter: `-- What the ORM sends: one query for the list...
SELECT id, name FROM accounts WHERE city = 'Pune' AND id <= 40 ORDER BY id;
-- ...then one per account (only the first two shown)
SELECT count(*), sum(amount) FROM txns WHERE account_id = 1;
SELECT count(*), sum(amount) FROM txns WHERE account_id = 5;`,
          expected: ` id |    name    | txn_count |  total
----+------------+-----------+----------
  1 | account_1  |        30 | 66000.00
  5 | account_5  |        31 | 67885.00
  9 | account_9  |        31 | 69745.00
 13 | account_13 |        31 | 67105.00
 17 | account_17 |        31 | 68965.00
 21 | account_21 |        31 | 66325.00
 25 | account_25 |        31 | 68185.00
 29 | account_29 |        31 | 70045.00
 33 | account_33 |        31 | 67405.00
 37 | account_37 |        31 | 69265.00
(10 rows)`,
          hints: [
            "Join `accounts` to `txns` on `account_id` and `GROUP BY a.id, a.name`.",
            "Use `LEFT JOIN` so an account with no transactions would still appear (with `count(t.id)` = 0).",
            "Filter accounts in `WHERE`, then `ORDER BY a.id`.",
          ],
          solution: `SELECT a.id, a.name, count(t.id) AS txn_count, sum(t.amount) AS total
FROM accounts a
LEFT JOIN txns t ON t.account_id = a.id
WHERE a.city = 'Pune' AND a.id <= 40
GROUP BY a.id, a.name
ORDER BY a.id;`,
          explain: "One round trip replaces eleven, and the planner can choose a single efficient strategy instead of being forced into eleven separate plans. `count(t.id)` rather than `count(*)` counts 0 for accounts without transactions under a `LEFT JOIN`. In an ORM, the equivalent is eager loading / a batched `WHERE account_id = ANY($1)`.",
        },
        {
          id: "not-in-null-trap",
          title: "Dormant accounts and the NOT IN trap",
          task: "Compliance wants accounts that have **never** transacted and are **not** on `blocked_accounts`, ordered by `id`. The starter returns zero rows, although such accounts exist. Fix it (`id`, `name`).",
          starter: `SELECT a.id, a.name
FROM accounts a
WHERE a.id NOT IN (SELECT account_id FROM txns)
  AND a.id NOT IN (SELECT account_id FROM blocked_accounts)
ORDER BY a.id;`,
          expected: `  id  |     name
------+--------------
 4991 | account_4991
 4992 | account_4992
 4994 | account_4994
 4995 | account_4995
 4996 | account_4996
 4998 | account_4998
 4999 | account_4999
 5000 | account_5000
(8 rows)`,
          hints: [
            "Look at `blocked_accounts`: one row has a NULL `account_id`. What is `5000 NOT IN (4993, 4997, NULL)`?",
            "`x NOT IN (..., NULL)` evaluates to NULL, never true. Rewrite both conditions with `NOT EXISTS`.",
            "`WHERE NOT EXISTS (SELECT 1 FROM txns t WHERE t.account_id = a.id)`",
          ],
          solution: `SELECT a.id, a.name
FROM accounts a
WHERE NOT EXISTS (SELECT 1 FROM txns t WHERE t.account_id = a.id)
  AND NOT EXISTS (SELECT 1 FROM blocked_accounts b WHERE b.account_id = a.id)
ORDER BY a.id;`,
          explain: "Under SQL's three-valued logic `5000 <> NULL` is unknown, so `NOT IN` a list containing NULL is never true and every row is rejected. `NOT EXISTS` asks a yes/no question per row, so NULLs simply never match. It is also plannable as an anti-join (`Hash Anti Join`), whereas `NOT IN` over a large subquery may hash only if it fits in `work_mem` and otherwise re-scans per row.",
        },
      ],
      interview: [
        { q: "What makes a predicate non-sargable? Give examples and fixes.", a: "Anything that transforms the indexed column: functions (`lower(email)`, `date(created_at)`), arithmetic (`amount * 100 > x`), casts (`id::text = '42'`, often from ORMs binding the wrong type), leading-wildcard `LIKE '%x'`, and `coalesce(col, ...)`. Fix by moving the transformation to the constant side (ranges instead of `date()`), binding the correct type, or creating an expression index that matches exactly." },
        { q: "Why is OFFSET pagination slow on deep pages, and what do you use instead?", a: "OFFSET N still produces and discards N rows, so cost grows linearly with page number and results shift when rows are inserted. Keyset pagination passes a cursor (the last row's sort key plus a unique tiebreaker) and uses `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT n`, served by a matching index, so each page is constant cost. Trade-off: no random jump to page 37; fine for feeds and APIs." },
        { q: "NOT IN vs NOT EXISTS — which do you use and why?", a: "NOT EXISTS. NOT IN returns no rows at all if the subquery yields a NULL (three-valued logic), a silent correctness bug, and Postgres cannot turn it into an anti-join, so it may degrade badly. NOT EXISTS is NULL-safe and planned as a Hash/Merge/Nested Loop Anti Join. For positive membership, IN and EXISTS are both semi-joins and usually plan identically." },
      ],
    },
    {
      id: "stats-vacuum",
      title: "Statistics, MVCC & VACUUM",
      summary: "Why estimates go wrong, extended statistics, dead tuples, autovacuum, bloat, fillfactor and HOT updates.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS addresses CASCADE;
DROP TABLE IF EXISTS balances CASCADE;
DROP TABLE IF EXISTS audit_log CASCADE;
DROP FUNCTION IF EXISTS estimated_rows(text);

-- 29,400 rows: small enough that ANALYZE reads every row, so the statistics are exact.
-- Pincode k appears k times as often as pincode 1, and each pincode belongs to one city.
CREATE TABLE addresses (
  id       int PRIMARY KEY,
  pincode  int NOT NULL,
  city     text NOT NULL,
  state    text NOT NULL
);

INSERT INTO addresses (id, pincode, city, state)
SELECT g,
       n.k,
       (ARRAY['Mumbai', 'Pune', 'Bengaluru', 'Chennai'])[(n.k - 1) / 5 + 1],
       (ARRAY['Maharashtra', 'Maharashtra', 'Karnataka', 'Tamil Nadu'])[(n.k - 1) / 5 + 1]
FROM generate_series(1, 29400) AS g
CROSS JOIN LATERAL (SELECT floor((sqrt(8 * (g % 210) + 1) - 1) / 2)::int + 1 AS k) AS n;

-- The planner's row estimate for a query, read from EXPLAIN (FORMAT JSON).
CREATE FUNCTION estimated_rows(query text) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE
  plan jsonb;
BEGIN
  EXECUTE 'EXPLAIN (FORMAT JSON) ' || query INTO plan;
  RETURN (plan -> 0 -> 'Plan' ->> 'Plan Rows')::bigint;
END;
$$;

-- Account balances, updated constantly.
CREATE TABLE balances (
  account_id  int PRIMARY KEY,
  balance     numeric(14,2) NOT NULL,
  updated_at  timestamp NOT NULL
);

INSERT INTO balances (account_id, balance, updated_at)
SELECT g, (g % 5000) * 3.25, timestamp '2024-01-01' + g * interval '1 minute'
FROM generate_series(1, 20000) AS g;

CREATE INDEX balances_updated_at_idx ON balances (updated_at);

-- 100,000 audit rows covering most of 2024, partitioned by quarter.
CREATE TABLE audit_log (
  id          bigint NOT NULL,
  actor       text NOT NULL,
  action      text NOT NULL,
  created_at  timestamp NOT NULL
) PARTITION BY RANGE (created_at);

CREATE TABLE audit_log_2024_q1 PARTITION OF audit_log FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');
CREATE TABLE audit_log_2024_q2 PARTITION OF audit_log FOR VALUES FROM ('2024-04-01') TO ('2024-07-01');
CREATE TABLE audit_log_2024_q3 PARTITION OF audit_log FOR VALUES FROM ('2024-07-01') TO ('2024-10-01');
CREATE TABLE audit_log_2024_q4 PARTITION OF audit_log FOR VALUES FROM ('2024-10-01') TO ('2025-01-01');

INSERT INTO audit_log (id, actor, action, created_at)
SELECT g,
       'user_' || (g % 300),
       (ARRAY['login', 'view_statement', 'update_profile', 'transfer'])[g % 4 + 1],
       timestamp '2024-01-01' + g * interval '5 minutes'
FROM generate_series(1, 100000) AS g;

VACUUM ANALYZE addresses;
VACUUM ANALYZE balances;
VACUUM ANALYZE audit_log;`,
      theory: [
        { type: "p", text: "The planner picks plans from **estimates**, and estimates come from statistics gathered by `ANALYZE` (run by autovacuum, or by hand after big loads). `ANALYZE` reads a random sample of `300 × default_statistics_target` rows (30,000 by default) and stores, per column, what you can read in `pg_stats`." },
        { type: "list", items: [
          "`null_frac`: fraction of NULLs.",
          "`n_distinct`: number of distinct values; negative means a fraction of the row count (`-1` = every value unique).",
          "`most_common_vals` / `most_common_freqs`: the MCV list and how often each value appears.",
          "`histogram_bounds`: equal-population buckets over the remaining values, used for ranges.",
          "`correlation`: how well physical row order matches the column's sort order (−1..1). Near ±1 makes index range scans and BRIN cheap; near 0 makes them expensive.",
        ] },
        { type: "h", text: "When estimates go wrong" },
        { type: "p", text: "The planner assumes columns are **independent**: for `city = 'Pune' AND pincode = 8` it multiplies the two selectivities. But pincode 8 is always in Pune, so the true selectivity equals that of `pincode = 8` alone, and the estimate is several times too low. Underestimates are what turn a sensible Hash Join into a Nested Loop that runs 100,000 times." },
        { type: "code", label: "extended statistics", code: `CREATE STATISTICS addresses_pincode_city_stats (dependencies, ndistinct, mcv)
  ON pincode, city FROM addresses;
ANALYZE addresses;   -- extended stats are only filled in by ANALYZE

-- inspect
SELECT stxname, stxkind FROM pg_statistic_ext;
SELECT * FROM pg_stats_ext WHERE statistics_name = 'addresses_pincode_city_stats';` },
        { type: "list", items: [
          "`dependencies`: functional dependencies (pincode → city) for `AND`ed equality filters.",
          "`ndistinct`: distinct counts of column combinations, used for `GROUP BY a, b` estimates.",
          "`mcv`: a multi-column most-common-values list; the most precise, and also works with `OR` / `IN`.",
          "Other levers: `ALTER TABLE ... ALTER COLUMN ... SET STATISTICS 1000` for skewed columns, and statistics on expression indexes.",
        ] },
        { type: "h", text: "MVCC and dead tuples" },
        { type: "p", text: "Postgres never updates a row in place. An `UPDATE` writes a **new row version** and marks the old one dead (`xmax`); a `DELETE` only marks. Old versions stay until no running transaction can see them, then `VACUUM` makes their space reusable, prunes index entries, and sets visibility-map bits (needed for index-only scans). It also freezes old transaction ids to prevent **xid wraparound**, which would otherwise force a shutdown." },
        { type: "list", items: [
          "**autovacuum** triggers when dead rows exceed `autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor × reltuples` (50 + 20%). On a 500M-row table that is 100M dead rows: tune per table, e.g. `ALTER TABLE t SET (autovacuum_vacuum_scale_factor = 0.01)`.",
          "Watch `pg_stat_user_tables` (`n_dead_tup`, `last_autovacuum`, `n_tup_hot_upd`). These counters are updated asynchronously, so don't expect them to change the instant a statement finishes.",
          "A long-running transaction (or an idle-in-transaction session, or a stale replication slot) pins the xmin horizon: vacuum can't remove anything newer, and bloat grows everywhere.",
        ] },
        { type: "h", text: "VACUUM vs VACUUM FULL, and bloat" },
        { type: "p", text: "Plain `VACUUM` runs alongside reads and writes and marks space reusable **inside** the table; it gives space back to the OS only when trailing pages are entirely empty. `VACUUM FULL` rewrites the table and its indexes compactly, returning space, but holds an `ACCESS EXCLUSIVE` lock for the whole rewrite (no reads, no writes). Bloat is space that is allocated but holds dead or no rows; online alternatives to `VACUUM FULL` are the `pg_repack` / `pg_squeeze` extensions." },
        { type: "warn", text: "Purging a big table with one `DELETE` creates millions of dead tuples, a WAL spike and replication lag, and the file does not shrink. For retention, prefer **partitioning by time** and `DROP`/`DETACH PARTITION` (instant, no bloat), or delete in batches and let vacuum keep up." },
        { type: "h", text: "fillfactor and HOT updates" },
        { type: "p", text: "A **HOT** (heap-only tuple) update puts the new version on the **same page** and skips index updates entirely, provided no indexed column changed and the page has free space. `fillfactor` (default 100) leaves room on each page for that: `ALTER TABLE balances SET (fillfactor = 80)` keeps 20% free. It applies to pages written from then on; `VACUUM FULL` (or `pg_repack`) rewrites existing pages. Indexing a column that changes on every update (`updated_at`) disables HOT for those updates." },
        { type: "tip", text: "For a hot, frequently-updated table (balances, counters, sessions): fillfactor 70–90, no indexes on constantly-changing columns, and check `n_tup_hot_upd / n_tup_upd` in `pg_stat_user_tables` to confirm most updates are HOT." },
      ],
      example: {
        title: "Statistics and a bad estimate",
        code: `SELECT attname, most_common_vals, most_common_freqs
FROM pg_stats
WHERE tablename = 'addresses' AND attname IN ('city', 'state')
ORDER BY attname;

-- city and state are correlated (Pune is always in Maharashtra)
SELECT estimated_rows($$SELECT * FROM addresses WHERE city = 'Pune' AND state = 'Maharashtra'$$) AS estimated,
       (SELECT count(*) FROM addresses WHERE city = 'Pune' AND state = 'Maharashtra') AS actual;`,
        output: ` attname |           most_common_vals           |               most_common_freqs
---------+--------------------------------------+-----------------------------------------------
 city    | {Chennai,Bengaluru,Pune,Mumbai}      | {0.42857143,0.30952382,0.1904762,0.071428575}
 state   | {"Tamil Nadu",Karnataka,Maharashtra} | {0.42857143,0.30952382,0.26190478}
(2 rows)

 estimated | actual
-----------+--------
      1467 |   5600
(1 row)`,
        notes: [
          "`estimated_rows` is a small helper from the setup: it runs `EXPLAIN (FORMAT JSON)` and returns the top node's `Plan Rows`.",
          "0.19 × 0.26 × 29,400 ≈ 1,467: the planner multiplied two selectivities that are not independent; the truth is 5,600.",
          "`$$...$$` is dollar quoting, handy for passing SQL that contains single quotes.",
        ],
      },
      challenges: [
        {
          id: "read-pg-stats",
          title: "Read the column statistics",
          task: "From `pg_stats`, return `attname`, `n_distinct` and `correlation` rounded to 2 decimals (as `correlation`) for every column of `addresses`, ordered by `attname`.",
          starter: `SELECT attname, null_frac
FROM pg_stats
WHERE tablename = 'addresses'
ORDER BY attname;
-- TODO: n_distinct and rounded correlation instead`,
          expected: ` attname | n_distinct | correlation
---------+------------+-------------
 city    |          4 |        0.32
 id      |         -1 |        1.00
 pincode |         20 |        0.07
 state   |          3 |        0.35
(4 rows)`,
          hints: [
            "`correlation` is a `real`; `round()` with a precision needs `numeric`: `round(correlation::numeric, 2)`.",
            "Keep `WHERE tablename = 'addresses'` and `ORDER BY attname`.",
          ],
          solution: `SELECT attname, n_distinct, round(correlation::numeric, 2) AS correlation
FROM pg_stats
WHERE tablename = 'addresses'
ORDER BY attname;`,
          explain: "`id` has `n_distinct = -1` (all unique) and correlation 1.00: rows are stored in id order, so a range on `id` reads consecutive pages. `pincode` has 20 distinct values but correlation near 0: its values cycle through the table, so a range on `pincode` touches pages everywhere, which is why the planner prefers bitmap or seq scans for it.",
        },
        {
          id: "extended-statistics",
          title: "Fix a correlated-column estimate",
          task: "`WHERE city = 'Pune' AND pincode = 8` is badly underestimated because pincode determines city. Create extended statistics named `addresses_pincode_city_stats` of kind `dependencies` on `pincode, city`, and refresh the statistics so the planner uses them.",
          starter: `SELECT estimated_rows($$SELECT * FROM addresses WHERE city = 'Pune' AND pincode = 8$$) AS estimated,
       (SELECT count(*) FROM addresses WHERE city = 'Pune' AND pincode = 8) AS actual;
-- TODO: teach the planner that pincode determines city`,
          check: "verify",
          verify: `SELECT stxname, stxkind FROM pg_statistic_ext WHERE stxrelid = 'addresses'::regclass;
SELECT estimated_rows($$SELECT * FROM addresses WHERE city = 'Pune' AND pincode = 8$$) AS estimated,
       (SELECT count(*) FROM addresses WHERE city = 'Pune' AND pincode = 8) AS actual;`,
          expected: `           stxname            | stxkind
------------------------------+---------
 addresses_pincode_city_stats | {f}
(1 row)

 estimated | actual
-----------+--------
      1120 |   1120
(1 row)`,
          hints: [
            "`CREATE STATISTICS name (dependencies) ON col1, col2 FROM table;`",
            "Creating the object doesn't compute anything: run `ANALYZE addresses;` afterwards.",
          ],
          solution: `CREATE STATISTICS addresses_pincode_city_stats (dependencies) ON pincode, city FROM addresses;
ANALYZE addresses;`,
          explain: "`ANALYZE` measured that `pincode → city` holds for 100% of rows, so the planner now uses the selectivity of `pincode = 8` alone instead of multiplying in `city = 'Pune'`. The estimate goes from 213 to the exact 1,120. In a big query that 5× underestimate could have chosen a Nested Loop over a Hash Join. `stxkind = {f}` is the code for functional dependencies (`d` = ndistinct, `m` = mcv).",
        },
        {
          id: "hot-friendly-balances",
          title: "Make balance updates HOT",
          task: "Every payment runs `UPDATE balances SET balance = ..., updated_at = now() WHERE account_id = $1`, and `balances` bloats. Make it HOT-friendly: drop `balances_updated_at_idx` (nothing queries it, and it blocks HOT), set the table's `fillfactor` to 80, and rewrite the table so existing pages get that free space.",
          starter: `SELECT relname, reloptions FROM pg_class WHERE relname = 'balances';
SELECT indexname FROM pg_indexes WHERE tablename = 'balances' ORDER BY indexname;
-- TODO: drop the index, set fillfactor, rewrite`,
          check: "verify",
          verify: `SELECT relname, reloptions FROM pg_class WHERE relname = 'balances';
SELECT indexname FROM pg_indexes WHERE tablename = 'balances' ORDER BY indexname;`,
          expected: ` relname  |   reloptions
----------+-----------------
 balances | {fillfactor=80}
(1 row)

   indexname
---------------
 balances_pkey
(1 row)`,
          hints: [
            "`DROP INDEX balances_updated_at_idx;`",
            "`ALTER TABLE balances SET (fillfactor = 80);` only affects pages written from now on.",
            "`VACUUM FULL balances;` rewrites every page honouring the new fillfactor (it locks the table; on a live system use `pg_repack`).",
          ],
          solution: `DROP INDEX balances_updated_at_idx;
ALTER TABLE balances SET (fillfactor = 80);
VACUUM FULL balances;`,
          explain: "With no index on `updated_at`, the update changes no indexed column; with 20% free space per page, the new version fits on the same page. Both conditions make it a HOT update: no index writes, and the old version is pruned on the page without waiting for vacuum. Confirm in production with `n_tup_hot_upd` in `pg_stat_user_tables`.",
        },
        {
          id: "purge-by-partition",
          title: "Purge old audit rows without bloat",
          task: "Retention is one quarter: every `audit_log` row with `created_at` before `2024-10-01` must go. The table is partitioned by quarter, so do it the way that leaves **no dead tuples and nothing to vacuum**. (The checker lists the remaining partitions and counts the rows.)",
          starter: `DELETE FROM audit_log WHERE created_at < '2024-10-01';
-- TODO: 78,911 dead tuples, a WAL spike, and files that don't shrink. Is there a better way?`,
          check: "verify",
          verify: `SELECT inhrelid::regclass AS partition
FROM pg_inherits
WHERE inhparent = 'audit_log'::regclass
ORDER BY inhrelid::regclass::text;
SELECT count(*) AS rows_left, min(created_at) AS oldest FROM audit_log;`,
          expected: `     partition
-------------------
 audit_log_2024_q4
(1 row)

 rows_left |       oldest
-----------+---------------------
     21089 | 2024-10-01 00:00:00
(1 row)`,
          hints: [
            "Each quarter is its own table: `audit_log_2024_q1`, `_q2`, `_q3`, `_q4`.",
            "Removing a whole partition is a metadata operation: `DROP TABLE audit_log_2024_q1;` (or `ALTER TABLE audit_log DETACH PARTITION ...` first if you want to archive it).",
            "Drop q1, q2 and q3; q4 holds everything from `2024-10-01`.",
          ],
          solution: `DROP TABLE audit_log_2024_q1;
DROP TABLE audit_log_2024_q2;
DROP TABLE audit_log_2024_q3;`,
          explain: "A `DELETE` marks 78,911 row versions dead, writes WAL for each, and leaves the files at full size until vacuum (which only reuses the space; returning it to the OS needs `VACUUM FULL` and its exclusive lock). Dropping a partition just unlinks its files: instant, almost no WAL, no dead tuples. In production, `ALTER TABLE ... DETACH PARTITION ... CONCURRENTLY` avoids blocking queries on the parent, and a scheduler such as `pg_partman` or a cron job creates future partitions and drops expired ones.",
        },
      ],
      interview: [
        { q: "A query was fast yesterday and is slow today with no code change. What do you check?", a: "Whether the plan changed: compare EXPLAIN ANALYZE and look for estimate-vs-actual gaps. Common causes: statistics stale after a bulk load or a data-distribution shift (run ANALYZE, check `last_autoanalyze`), a value crossing out of the histogram (new dates beyond the last bucket), a prepared statement switching to a generic plan after 5 executions, bloat or a disabled autovacuum, or a long-running transaction holding back cleanup. Fix the root cause (stats target, extended statistics, autovacuum tuning) rather than hinting the query." },
        { q: "Explain MVCC dead tuples and what VACUUM does. When would you use VACUUM FULL?", a: "UPDATE and DELETE leave old row versions for concurrent snapshots. Once no transaction can see them, VACUUM marks their space reusable, removes their index entries, updates the visibility map and free space map, and freezes old xids against wraparound, all without blocking normal traffic. VACUUM FULL rewrites the table to return space to the OS but holds an ACCESS EXCLUSIVE lock, so it's for maintenance windows or small tables; online, use pg_repack, and prevent bloat with autovacuum tuning, batching and partitioning." },
        { q: "What is a HOT update and how do you get more of them?", a: "A heap-only tuple update stores the new version on the same page and skips index maintenance, because no indexed column changed. It needs free space on the page and no index on the changed columns. Lower fillfactor (e.g. 80–90) on update-heavy tables and avoid indexing frequently-updated columns; monitor `n_tup_hot_upd` vs `n_tup_upd` in `pg_stat_user_tables`." },
      ],
    },
  ],
};

export default level;
