// PostgreSQL & SQL · Level 3 — Analytical SQL. Schema: see src/data/practice/index.js.
const level = {
  id: "sql-analytical",
  title: "Analytical SQL",
  summary: "CTEs and recursion, window functions for ranking and running totals, conditional logic, dates and time zones, and JSONB.",
  lessons: [
    {
      id: "ctes",
      title: "CTEs & recursive queries",
      summary: "Name your subqueries with WITH, chain them, write through them, and walk trees with WITH RECURSIVE.",
      minutes: 30,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS transactions_archive CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS employees CASCADE;

CREATE TABLE employees (
  id          int PRIMARY KEY,
  name        text NOT NULL,
  title       text NOT NULL,
  manager_id  int REFERENCES employees (id),
  salary      numeric(12,2) NOT NULL
);

INSERT INTO employees (id, name, title, manager_id, salary) VALUES
  (1,  'Vikram Mehta', 'CEO',              NULL, 450000.00),
  (2,  'Priya Sharma', 'CTO',              1,    320000.00),
  (3,  'Anil Gupta',   'CFO',              1,    300000.00),
  (4,  'Neha Joshi',   'Eng Manager',      2,    210000.00),
  (5,  'Rohan Das',    'Senior Engineer',  4,    160000.00),
  (6,  'Sneha Pillai', 'Engineer',         4,    120000.00),
  (7,  'Farhan Ali',   'Engineer',         5,    115000.00),
  (8,  'Kavya Reddy',  'Finance Manager',  3,    180000.00),
  (9,  'Suresh Nair',  'Accountant',       8,     90000.00),
  (10, 'Divya Menon',  'Data Engineer',    2,    150000.00);

CREATE TABLE customers (
  id           int PRIMARY KEY,
  name         text NOT NULL,
  city         text NOT NULL,
  referred_by  int REFERENCES customers (id)
);

INSERT INTO customers (id, name, city, referred_by) VALUES
  (1,  'Asha Rao',     'Mumbai',    NULL),
  (2,  'Ravi Kumar',   'Pune',      1),
  (3,  'Meera Iyer',   'Bengaluru', 1),
  (4,  'Kabir Shah',   'Mumbai',    2),
  (5,  'Zoya Khan',    'Delhi',     3),
  (6,  'Dev Patel',    'Pune',      NULL),
  (7,  'Isha Menon',   'Bengaluru', 4),
  (8,  'Arjun Nair',   'Mumbai',    6),
  (9,  'Tara Bose',    'Kolkata',   NULL),
  (10, 'Nikhil Verma', 'Delhi',     7);

CREATE TABLE transactions (
  id           int PRIMARY KEY,
  customer_id  int NOT NULL REFERENCES customers (id),
  kind         text NOT NULL CHECK (kind IN ('credit', 'debit')),
  amount       numeric(12,2) NOT NULL CHECK (amount > 0),
  txn_date     date NOT NULL
);

INSERT INTO transactions (id, customer_id, kind, amount, txn_date) VALUES
  (1,  1, 'credit', 50000.00, '2024-11-05'),
  (2,  1, 'debit',  12000.00, '2024-12-10'),
  (3,  2, 'credit',  8000.00, '2024-12-15'),
  (4,  1, 'debit',  18500.00, '2025-01-04'),
  (5,  2, 'debit',   2500.00, '2025-01-06'),
  (6,  3, 'credit', 40000.00, '2025-01-08'),
  (7,  3, 'debit',   9000.00, '2025-01-12'),
  (8,  4, 'debit',    450.00, '2025-01-15'),
  (9,  5, 'credit', 75000.00, '2025-01-20'),
  (10, 5, 'debit',  26000.00, '2025-02-02'),
  (11, 6, 'debit',  15000.00, '2025-02-03'),
  (12, 6, 'debit',   7000.00, '2025-02-10'),
  (13, 7, 'credit',  1200.00, '2025-02-11'),
  (14, 8, 'debit',  31000.00, '2025-02-14'),
  (15, 1, 'debit',   4000.00, '2025-02-20'),
  (16, 9, 'credit', 22000.00, '2025-02-25');

CREATE TABLE transactions_archive (LIKE transactions INCLUDING ALL);`,
      theory: [
        { type: "p", text: "A common table expression (CTE) is a named subquery that lives for one statement: `WITH name AS (SELECT ...) SELECT ... FROM name`. It does not make anything faster by itself; it makes a long query read top to bottom as a series of steps instead of inside out. Each later CTE can use the earlier ones." },
        { type: "code", label: "multiple CTEs, one statement", code: "WITH spend AS (                        -- step 1: one row per customer\n  SELECT customer_id, sum(amount) AS total\n  FROM transactions\n  WHERE kind = 'debit'\n  GROUP BY customer_id\n), benchmark AS (                      -- step 2: may read step 1\n  SELECT avg(total) AS avg_total FROM spend\n)\nSELECT c.name, s.total                 -- the final query reads both\nFROM spend s\nJOIN customers c ON c.id = s.customer_id\nCROSS JOIN benchmark b\nWHERE s.total > b.avg_total;" },
        { type: "h", text: "CTE or subquery?" },
        { type: "p", text: "Since PostgreSQL 12 a plain CTE that is referenced once and has no side effects is **inlined**: the planner treats it exactly like a subquery, so filters from the outer query are pushed into it. Before 12, every CTE was an optimisation fence that was computed in full first. You can choose explicitly: `WITH x AS MATERIALIZED (...)` computes it once and reuses the result (useful when it is expensive and referenced several times), `AS NOT MATERIALIZED` forces inlining." },
        { type: "tip", text: "Interview answer: CTEs are for readability and for recursion; performance is the same as a subquery in modern Postgres unless you add `MATERIALIZED`. If someone says \"CTEs are slow in Postgres\", they are remembering PG 11 and earlier." },
        { type: "h", text: "Data-modifying CTEs" },
        { type: "p", text: "`INSERT`, `UPDATE` and `DELETE` can live inside `WITH` when they have `RETURNING`. The returned rows feed the rest of the statement, and it all happens atomically in one statement: the classic use is moving rows between tables (`WITH moved AS (DELETE ... RETURNING *) INSERT INTO archive SELECT * FROM moved`). All parts see the same snapshot, so the main query cannot see the changes the CTE made to the table; it only sees what `RETURNING` hands it." },
        { type: "h", text: "Recursive CTEs" },
        { type: "p", text: "`WITH RECURSIVE` walks hierarchies (org charts, referral trees, category trees, bill of materials) and can generate rows. It has two halves joined by `UNION ALL`: the **anchor** runs once and seeds the result; the **recursive term** joins the previous step's rows back to the table and runs again until it returns nothing." },
        { type: "code", label: "the recursive template", code: "WITH RECURSIVE tree AS (\n  SELECT id, name, 0 AS depth, name AS path   -- anchor: the starting rows\n  FROM employees\n  WHERE manager_id IS NULL\n  UNION ALL\n  SELECT e.id, e.name, t.depth + 1, t.path || ' > ' || e.name\n  FROM employees e\n  JOIN tree t ON e.manager_id = t.id          -- recursive term: one level down\n)\nSELECT * FROM tree ORDER BY path;\n\n-- counting 1..5 without a table\nWITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 5)\nSELECT i FROM n;" },
        { type: "warn", text: "A cycle in the data (A refers B, B refers A) makes a recursive CTE loop forever. Protect it with a depth limit (`WHERE t.depth < 20`), by tracking visited ids in an array (`WHERE NOT e.id = ANY(t.visited)`), or with the PG 14+ clause `CYCLE id SET is_cycle USING visited` placed after the CTE body." },
        { type: "list", items: [
          "Columns of the recursive term must match the anchor's types; cast in the anchor when they differ (`name::text`, `0::int`).",
          "`UNION` (without ALL) also removes duplicate rows between iterations, which can stop simple cycles but costs a sort or hash every step.",
          "The order rows come out of a recursive CTE is not defined; build a `path` (text or array) and `ORDER BY` it for a tree-shaped listing.",
        ] },
      ],
      example: {
        title: "Customers who spent more than average in 2025",
        code: `WITH spend AS (
  SELECT customer_id, sum(amount) AS total
  FROM transactions
  WHERE kind = 'debit'
    AND txn_date >= '2025-01-01'
  GROUP BY customer_id
), benchmark AS (
  SELECT round(avg(total), 2) AS avg_total FROM spend
)
SELECT c.name, s.total, b.avg_total
FROM spend s
JOIN customers c ON c.id = s.customer_id
CROSS JOIN benchmark b
WHERE s.total > b.avg_total
ORDER BY s.total DESC;`,
        output: `    name    |  total   | avg_total
------------+----------+-----------
 Arjun Nair | 31000.00 |  16207.14
 Zoya Khan  | 26000.00 |  16207.14
 Asha Rao   | 22500.00 |  16207.14
 Dev Patel  | 22000.00 |  16207.14
(4 rows)`,
        notes: [
          "`benchmark` reads `spend`, and the final query reads both: each step is small enough to test on its own by swapping the final `SELECT` for `SELECT * FROM spend`.",
          "`CROSS JOIN` with a one-row CTE is the idiomatic way to make a single computed value available on every row.",
        ],
      },
      challenges: [
        {
          id: "big-depositors",
          title: "Rewrite with a CTE",
          task: "Using a CTE named `deposits` (total `credit` amount per customer), return the `name` and `total_credit` of customers whose total credits exceed 20,000, largest first.",
          starter: `WITH deposits AS (
  SELECT customer_id, sum(amount) AS total_credit
  FROM transactions
  GROUP BY customer_id
)
SELECT * FROM deposits;
-- TODO: only credits, join customer names, keep totals above 20000, largest first`,
          expected: `    name    | total_credit
------------+--------------
 Zoya Khan  |     75000.00
 Asha Rao   |     50000.00
 Meera Iyer |     40000.00
 Tara Bose  |     22000.00
(4 rows)`,
          hints: [
            "Inside the CTE, filter `WHERE kind = 'credit'` before grouping.",
            "In the final query, `JOIN customers c ON c.id = d.customer_id`, filter `d.total_credit > 20000` and `ORDER BY d.total_credit DESC`.",
          ],
          solution: `WITH deposits AS (
  SELECT customer_id, sum(amount) AS total_credit
  FROM transactions
  WHERE kind = 'credit'
  GROUP BY customer_id
)
SELECT c.name, d.total_credit
FROM deposits d
JOIN customers c ON c.id = d.customer_id
WHERE d.total_credit > 20000
ORDER BY d.total_credit DESC;`,
          explain: "The CTE produces one row per customer, and the outer query can filter its aggregate like an ordinary column. Without the CTE you would write `HAVING sum(amount) > 20000` or nest a subquery; the CTE version names the intermediate result, which is what makes long analytical queries reviewable.",
        },
        {
          id: "org-chart",
          title: "Everyone under the CTO",
          task: "Using `WITH RECURSIVE`, list everyone who reports to Priya Sharma (id 2) directly or indirectly, including Priya herself at depth 0. Return `depth`, `name`, `title` and a `chain` like `Priya Sharma > Neha Joshi > Rohan Das`, ordered by `chain`.",
          starter: `WITH RECURSIVE team AS (
  SELECT id, name, title, 0 AS depth, name AS chain
  FROM employees
  WHERE id = 2
)
SELECT depth, name, title, chain
FROM team
ORDER BY chain;
-- TODO: add the recursive term that walks down to each report`,
          expected: ` depth |     name     |      title      |                       chain
-------+--------------+-----------------+----------------------------------------------------
     0 | Priya Sharma | CTO             | Priya Sharma
     1 | Divya Menon  | Data Engineer   | Priya Sharma > Divya Menon
     1 | Neha Joshi   | Eng Manager     | Priya Sharma > Neha Joshi
     2 | Rohan Das    | Senior Engineer | Priya Sharma > Neha Joshi > Rohan Das
     3 | Farhan Ali   | Engineer        | Priya Sharma > Neha Joshi > Rohan Das > Farhan Ali
     2 | Sneha Pillai | Engineer        | Priya Sharma > Neha Joshi > Sneha Pillai
(6 rows)`,
          hints: [
            "Add `UNION ALL` and a second `SELECT` that joins `employees e` to `team t ON e.manager_id = t.id`.",
            "In the recursive term, `depth` becomes `t.depth + 1` and `chain` becomes `t.chain || ' > ' || e.name`.",
          ],
          solution: `WITH RECURSIVE team AS (
  SELECT id, name, title, 0 AS depth, name AS chain
  FROM employees
  WHERE id = 2
  UNION ALL
  SELECT e.id, e.name, e.title, t.depth + 1, t.chain || ' > ' || e.name
  FROM employees e
  JOIN team t ON e.manager_id = t.id
)
SELECT depth, name, title, chain
FROM team
ORDER BY chain;`,
          explain: "The anchor seeds the result with Priya. Each iteration joins only the rows produced by the previous iteration back to `employees`, finding the next level down, until a level has no reports. Ordering by the accumulated `chain` prints the tree depth-first, each manager directly above their reports.",
        },
        {
          id: "archive-old-transactions",
          title: "Archive in one statement",
          task: "Move every transaction dated before 2025-01-01 from `transactions` into `transactions_archive` in a **single statement** using a data-modifying CTE. Nothing may be lost or duplicated if two of these ran at once, so do not use a separate INSERT and DELETE.",
          starter: `SELECT count(*) AS to_archive
FROM transactions
WHERE txn_date < '2025-01-01';
-- TODO: DELETE ... RETURNING inside WITH, then INSERT the returned rows`,
          check: "verify",
          verify: `SELECT (SELECT count(*) FROM transactions)          AS live,
       (SELECT count(*) FROM transactions_archive) AS archived,
       (SELECT min(txn_date) FROM transactions)    AS oldest_live,
       (SELECT string_agg(id::text, ',' ORDER BY id) FROM transactions_archive) AS archived_ids;`,
          expected: ` live | archived | oldest_live | archived_ids
------+----------+-------------+--------------
   13 |        3 | 2025-01-04  | 1,2,3
(1 row)`,
          hints: [
            "The CTE is `WITH moved AS (DELETE FROM transactions WHERE txn_date < '2025-01-01' RETURNING *)`.",
            "The main statement is `INSERT INTO transactions_archive SELECT * FROM moved;`. The archive was created with `LIKE transactions`, so the columns line up.",
          ],
          solution: `WITH moved AS (
  DELETE FROM transactions
  WHERE txn_date < '2025-01-01'
  RETURNING *
)
INSERT INTO transactions_archive
SELECT * FROM moved;`,
          explain: "`DELETE ... RETURNING *` hands the deleted rows to the `INSERT` in the same statement, so the move is atomic and the inserted set is exactly the deleted set. Two separate statements would need a transaction, and a row inserted between them could be deleted without being archived.",
        },
        {
          id: "referral-networks",
          title: "Referral network size",
          task: "Each customer with `referred_by IS NULL` started a referral network. For every such root customer, return `name`, `network_size` (how many customers joined through them directly or indirectly, not counting the root) and `deepest_level` (length of their longest referral chain, 0 if nobody joined). Order by `network_size` descending, then `name`.",
          starter: `SELECT c.name, count(r.id) AS network_size
FROM customers c
LEFT JOIN customers r ON r.referred_by = c.id
WHERE c.referred_by IS NULL
GROUP BY c.name
ORDER BY network_size DESC, c.name;
-- TODO: this only counts direct referrals; walk the whole tree`,
          expected: `   name    | network_size | deepest_level
-----------+--------------+---------------
 Asha Rao  |            6 |             4
 Dev Patel |            1 |             1
 Tara Bose |            0 |             0
(3 rows)`,
          hints: [
            "Carry the root's id down the tree: the anchor selects `id AS root_id, id, 0 AS level` for roots, and the recursive term copies `t.root_id` while adding 1 to `level`.",
            "The root itself is in the result at level 0, so the network size is `count(*) - 1` per `root_id`, and the deepest level is `max(level)`.",
            "Join back to `customers` on `root_id` to get the name, then group and order.",
          ],
          solution: `WITH RECURSIVE network AS (
  SELECT id AS root_id, id, 0 AS level
  FROM customers
  WHERE referred_by IS NULL
  UNION ALL
  SELECT n.root_id, c.id, n.level + 1
  FROM customers c
  JOIN network n ON c.referred_by = n.id
)
SELECT r.name,
       count(*) - 1 AS network_size,
       max(n.level) AS deepest_level
FROM network n
JOIN customers r ON r.id = n.root_id
GROUP BY r.id, r.name
ORDER BY network_size DESC, r.name;`,
          explain: "Carrying `root_id` unchanged through every iteration labels each descendant with the network it belongs to, so one `GROUP BY` answers the question for all roots at once. Because the root is part of its own result at level 0, Tara (no referrals) still appears with 0 instead of disappearing as she would with an inner join to her referrals.",
        },
      ],
      interview: [
        { q: "Is a CTE faster or slower than the equivalent subquery in PostgreSQL?", a: "Since PG 12 a side-effect-free CTE referenced once is inlined, so it plans exactly like the subquery. Before 12 every CTE was materialised (an optimisation fence). You can still force either behaviour with AS MATERIALIZED / AS NOT MATERIALIZED; materialising helps when an expensive CTE is referenced several times." },
        { q: "How does a recursive CTE terminate, and how do you guard against cycles?", a: "It stops when the recursive term returns no new rows. With cyclic data it never does, so you cap the depth, carry an array of visited ids and refuse to revisit them, use UNION instead of UNION ALL for simple cases, or in PG 14+ add CYCLE id SET is_cycle USING path, which marks and stops cycles for you." },
        { q: "How would you move rows from one table to another atomically?", a: "A data-modifying CTE: WITH moved AS (DELETE FROM src WHERE ... RETURNING *) INSERT INTO dst SELECT * FROM moved. It is one statement, so it is atomic, and the inserted rows are exactly the deleted ones." },
      ],
    },
    {
      id: "window-ranking",
      title: "Window functions: ranking",
      summary: "OVER and PARTITION BY, ROW_NUMBER vs RANK vs DENSE_RANK, top-N per group, dedup and the Nth-highest classics.",
      minutes: 30,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS kyc_submissions CASCADE;
DROP TABLE IF EXISTS employees CASCADE;

CREATE TABLE employees (
  id      int PRIMARY KEY,
  name    text NOT NULL,
  dept    text NOT NULL,
  salary  numeric(12,2) NOT NULL
);

INSERT INTO employees (id, name, dept, salary) VALUES
  (1,  'Priya Sharma', 'Engineering', 320000.00),
  (2,  'Rohan Das',    'Engineering', 160000.00),
  (3,  'Divya Menon',  'Engineering', 160000.00),
  (4,  'Sneha Pillai', 'Engineering', 120000.00),
  (5,  'Farhan Ali',   'Engineering', 115000.00),
  (6,  'Aman Gill',    'Engineering',  95000.00),
  (7,  'Anil Gupta',   'Finance',     300000.00),
  (8,  'Kavya Reddy',  'Finance',     180000.00),
  (9,  'Suresh Nair',  'Finance',      90000.00),
  (10, 'Pooja Desai',  'Finance',      90000.00),
  (11, 'Rahul Bhat',   'Sales',       140000.00),
  (12, 'Nisha Kapoor', 'Sales',       140000.00),
  (13, 'Imran Qureshi','Sales',       110000.00),
  (14, 'Leela Thomas', 'Support',      70000.00);

CREATE TABLE kyc_submissions (
  id            int PRIMARY KEY,
  customer_id   int NOT NULL,
  status        text NOT NULL,
  submitted_at  timestamp NOT NULL
);

INSERT INTO kyc_submissions (id, customer_id, status, submitted_at) VALUES
  (1,  101, 'rejected', '2025-03-01 10:00'),
  (2,  101, 'pending',  '2025-03-02 09:30'),
  (3,  101, 'approved', '2025-03-04 16:45'),
  (4,  102, 'approved', '2025-03-01 11:15'),
  (5,  103, 'pending',  '2025-03-03 12:00'),
  (6,  103, 'rejected', '2025-03-05 18:20'),
  (7,  104, 'pending',  '2025-03-06 08:00'),
  (8,  104, 'approved', '2025-03-06 08:00'),
  (9,  105, 'rejected', '2025-03-02 14:10'),
  (10, 105, 'approved', '2025-03-07 10:05');`,
      theory: [
        { type: "p", text: "An aggregate like `sum()` collapses rows into one per group. A **window function** computes across a set of related rows but keeps every row: each employee stays in the result and gains a column such as their rank in their department. The `OVER (...)` clause defines the window." },
        { type: "code", label: "anatomy of OVER", code: "SELECT name, dept, salary,\n       row_number() OVER (PARTITION BY dept      -- restart for each department\n                          ORDER BY salary DESC) -- order inside the partition\n         AS pos\nFROM employees;\n\n-- the same window used several times can be named once\nSELECT name, rank() OVER w, dense_rank() OVER w\nFROM employees\nWINDOW w AS (PARTITION BY dept ORDER BY salary DESC);" },
        { type: "h", text: "ROW_NUMBER vs RANK vs DENSE_RANK" },
        { type: "list", items: [
          "`row_number()` gives 1, 2, 3, 4 with no ties: tied rows get different numbers in an arbitrary order unless you add a tiebreaker to `ORDER BY`.",
          "`rank()` gives tied rows the same number and then **skips**: 1, 2, 2, 4 (Olympic ranking).",
          "`dense_rank()` gives ties the same number and does **not** skip: 1, 2, 2, 3. It is the one to use for \"Nth highest distinct value\".",
          "`ntile(4)` splits the ordered rows into 4 buckets as evenly as possible (quartiles); `percent_rank()` and `cume_dist()` give relative position from 0 to 1.",
        ] },
        { type: "warn", text: "Window functions are evaluated after `WHERE`, `GROUP BY` and `HAVING`, so you cannot filter on them in the same query's `WHERE`. Wrap the query in a subquery or CTE and filter outside: `SELECT * FROM (SELECT ..., rank() OVER (...) AS r FROM t) x WHERE r <= 3`." },
        { type: "h", text: "Top-N per group and deduplication" },
        { type: "p", text: "Number the rows inside each partition, then keep `rn = 1` (latest event per customer, current KYC status, highest bid) or `rn <= N` (top 3 per department). The same pattern deletes duplicates: rank the copies with `row_number()` ordered so the keeper is 1, and delete every id whose number is greater than 1." },
        { type: "code", label: "keep the latest row per key", code: "SELECT *\nFROM (\n  SELECT s.*, row_number() OVER (PARTITION BY customer_id\n                                 ORDER BY submitted_at DESC, id DESC) AS rn\n  FROM kyc_submissions s\n) ranked\nWHERE rn = 1;\n\n-- Postgres-only shortcut for the same thing\nSELECT DISTINCT ON (customer_id) *\nFROM kyc_submissions\nORDER BY customer_id, submitted_at DESC, id DESC;" },
        { type: "tip", text: "Choose the function by what the business means by a tie. \"Top 2 salaries per department\" with two people tied for second: `row_number` picks one of them arbitrarily, `rank`/`dense_rank` return both. Say this out loud in an interview, it is usually the point of the question." },
        { type: "h", text: "The Nth-highest classic" },
        { type: "p", text: "\"Second highest salary\" means the second highest **distinct** value, and the answer must be NULL when there is none. `dense_rank()` handles duplicates of the top salary correctly, where `LIMIT 1 OFFSET 1` without `DISTINCT` would return the top salary again. Wrapping the lookup in an aggregate such as `max(...)` turns \"no row\" into a NULL." },
      ],
      example: {
        title: "Three ways to rank the same salaries",
        code: `SELECT name, dept, salary,
       row_number() OVER (ORDER BY salary DESC, id) AS row_number,
       rank()       OVER (ORDER BY salary DESC)     AS rank,
       dense_rank() OVER (ORDER BY salary DESC)     AS dense_rank
FROM employees
ORDER BY salary DESC, id;`,
        output: `     name      |    dept     |  salary   | row_number | rank | dense_rank
---------------+-------------+-----------+------------+------+------------
 Priya Sharma  | Engineering | 320000.00 |          1 |    1 |          1
 Anil Gupta    | Finance     | 300000.00 |          2 |    2 |          2
 Kavya Reddy   | Finance     | 180000.00 |          3 |    3 |          3
 Rohan Das     | Engineering | 160000.00 |          4 |    4 |          4
 Divya Menon   | Engineering | 160000.00 |          5 |    4 |          4
 Rahul Bhat    | Sales       | 140000.00 |          6 |    6 |          5
 Nisha Kapoor  | Sales       | 140000.00 |          7 |    6 |          5
 Sneha Pillai  | Engineering | 120000.00 |          8 |    8 |          6
 Farhan Ali    | Engineering | 115000.00 |          9 |    9 |          7
 Imran Qureshi | Sales       | 110000.00 |         10 |   10 |          8
 Aman Gill     | Engineering |  95000.00 |         11 |   11 |          9
 Suresh Nair   | Finance     |  90000.00 |         12 |   12 |         10
 Pooja Desai   | Finance     |  90000.00 |         13 |   12 |         10
 Leela Thomas  | Support     |  70000.00 |         14 |   14 |         11
(14 rows)`,
        notes: [
          "Look at the two 160000 rows: `rank` gives both 4 and then jumps to 6; `dense_rank` gives both 4 and continues with 5.",
          "`row_number` needs the `id` tiebreaker to be deterministic; without it the two tied rows could swap numbers between runs.",
        ],
      },
      challenges: [
        {
          id: "rank-in-dept",
          title: "Rank within each department",
          task: "For every employee return `dept`, `name`, `salary` and `dept_rank`: their `dense_rank` by salary (highest first) **within their department**. Order by `dept`, `dept_rank`, `name`.",
          starter: `SELECT dept, name, salary,
       dense_rank() OVER (ORDER BY salary DESC) AS dept_rank
FROM employees
ORDER BY dept, dept_rank, name;
-- TODO: the rank should restart in each department`,
          expected: `    dept     |     name      |  salary   | dept_rank
-------------+---------------+-----------+-----------
 Engineering | Priya Sharma  | 320000.00 |         1
 Engineering | Divya Menon   | 160000.00 |         2
 Engineering | Rohan Das     | 160000.00 |         2
 Engineering | Sneha Pillai  | 120000.00 |         3
 Engineering | Farhan Ali    | 115000.00 |         4
 Engineering | Aman Gill     |  95000.00 |         5
 Finance     | Anil Gupta    | 300000.00 |         1
 Finance     | Kavya Reddy   | 180000.00 |         2
 Finance     | Pooja Desai   |  90000.00 |         3
 Finance     | Suresh Nair   |  90000.00 |         3
 Sales       | Nisha Kapoor  | 140000.00 |         1
 Sales       | Rahul Bhat    | 140000.00 |         1
 Sales       | Imran Qureshi | 110000.00 |         2
 Support     | Leela Thomas  |  70000.00 |         1
(14 rows)`,
          hints: [
            "Add `PARTITION BY dept` inside the `OVER (...)`, before the `ORDER BY`.",
          ],
          solution: `SELECT dept, name, salary,
       dense_rank() OVER (PARTITION BY dept ORDER BY salary DESC) AS dept_rank
FROM employees
ORDER BY dept, dept_rank, name;`,
          explain: "`PARTITION BY` splits the rows into independent windows, like `GROUP BY` without collapsing them, so numbering restarts at 1 for each department. The window's `ORDER BY` only decides the ranking; the query's final `ORDER BY` decides how rows are printed.",
        },
        {
          id: "top-two-per-dept",
          title: "Top two salary levels per department",
          task: "Return `dept`, `name` and `salary` for everyone whose salary is among the **two highest distinct salaries** in their department (ties are all kept). Order by `dept`, `salary` descending, `name`.",
          starter: `SELECT dept, name, salary
FROM (
  SELECT e.*, row_number() OVER (PARTITION BY dept ORDER BY salary DESC, id) AS r
  FROM employees e
) ranked
WHERE r <= 2
ORDER BY dept, salary DESC, name;
-- TODO: row_number drops people tied with someone in the top two`,
          expected: `    dept     |     name      |  salary
-------------+---------------+-----------
 Engineering | Priya Sharma  | 320000.00
 Engineering | Divya Menon   | 160000.00
 Engineering | Rohan Das     | 160000.00
 Finance     | Anil Gupta    | 300000.00
 Finance     | Kavya Reddy   | 180000.00
 Sales       | Nisha Kapoor  | 140000.00
 Sales       | Rahul Bhat    | 140000.00
 Sales       | Imran Qureshi | 110000.00
 Support     | Leela Thomas  |  70000.00
(9 rows)`,
          hints: [
            "Which function keeps ties and does not skip numbers after them?",
            "Swap `row_number()` for `dense_rank()`; you can drop the `id` tiebreaker since ties now share a number.",
          ],
          solution: `SELECT dept, name, salary
FROM (
  SELECT e.*, dense_rank() OVER (PARTITION BY dept ORDER BY salary DESC) AS r
  FROM employees e
) ranked
WHERE r <= 2
ORDER BY dept, salary DESC, name;`,
          explain: "With `row_number`, Rohan and Divya (both 160000) get 2 and 3, so one of them is cut. `dense_rank` gives both 2. Sales shows the other effect: Rahul and Nisha share rank 1, so Imran at the next salary is rank 2 and is kept. With `rank()` he would be 3 and dropped. The filter has to sit outside the subquery because window functions cannot appear in `WHERE`.",
        },
        {
          id: "dedupe-kyc",
          title: "Delete duplicate KYC submissions",
          task: "Customers resubmit KYC, and only the latest submission per `customer_id` should remain. **Delete** every other row. The latest is the greatest `submitted_at`; when two submissions share a timestamp, keep the higher `id`.",
          starter: `SELECT customer_id, count(*) AS submissions
FROM kyc_submissions
GROUP BY customer_id
ORDER BY customer_id;
-- TODO: delete all but the latest submission per customer`,
          check: "verify",
          verify: `SELECT id, customer_id, status, submitted_at
FROM kyc_submissions
ORDER BY customer_id;`,
          expected: ` id | customer_id |  status  |    submitted_at
----+-------------+----------+---------------------
  3 |         101 | approved | 2025-03-04 16:45:00
  4 |         102 | approved | 2025-03-01 11:15:00
  6 |         103 | rejected | 2025-03-05 18:20:00
  8 |         104 | approved | 2025-03-06 08:00:00
 10 |         105 | approved | 2025-03-07 10:05:00
(5 rows)`,
          hints: [
            "First write a SELECT that numbers each customer's rows with `row_number() OVER (PARTITION BY customer_id ORDER BY submitted_at DESC, id DESC)`.",
            "Rows with a number above 1 are the ones to delete: `DELETE FROM kyc_submissions WHERE id IN (SELECT id FROM (...) ranked WHERE rn > 1);`",
          ],
          solution: `DELETE FROM kyc_submissions
WHERE id IN (
  SELECT id
  FROM (
    SELECT id,
           row_number() OVER (PARTITION BY customer_id
                              ORDER BY submitted_at DESC, id DESC) AS rn
    FROM kyc_submissions
  ) ranked
  WHERE rn > 1
);`,
          explain: "`row_number` gives exactly one row per customer the number 1, even when timestamps tie (customer 104), because `id DESC` breaks the tie. `rank()` would give both tied rows 1 and keep two. Always run the inner SELECT on its own before turning it into a DELETE.",
        },
        {
          id: "second-highest-salary",
          title: "Second highest salary per department",
          task: "The interview classic, per department: return `dept` and `second_highest`, the second highest **distinct** salary in that department, or NULL if there is none. Every department must appear. Order by `dept`.",
          starter: `SELECT dept, max(salary) AS second_highest
FROM employees
GROUP BY dept
ORDER BY dept;
-- TODO: this is the highest, not the second highest`,
          expected: `    dept     | second_highest
-------------+----------------
 Engineering |      160000.00
 Finance     |      180000.00
 Sales       |      110000.00
 Support     |
(4 rows)`,
          hints: [
            "Rank salaries per department with `dense_rank() OVER (PARTITION BY dept ORDER BY salary DESC)` in a subquery.",
            "Filtering `WHERE r = 2` would make Support disappear. Keep all rows and aggregate conditionally instead.",
            "`max(salary) FILTER (WHERE r = 2)` per `dept` returns NULL when no row has rank 2.",
          ],
          solution: `SELECT dept,
       max(salary) FILTER (WHERE r = 2) AS second_highest
FROM (
  SELECT dept, salary,
         dense_rank() OVER (PARTITION BY dept ORDER BY salary DESC) AS r
  FROM employees
) ranked
GROUP BY dept
ORDER BY dept;`,
          explain: "`dense_rank` makes rank 2 mean the second distinct salary, so Engineering's two 160000 earners do not hide the answer and a duplicated top salary would not either. Grouping all ranked rows and aggregating with `FILTER` keeps departments that have no second salary (Support) and gives them NULL, which is what the question asks for. For the Nth highest, change 2 to N.",
        },
      ],
      interview: [
        { q: "What is the difference between ROW_NUMBER, RANK and DENSE_RANK?", a: "All three number rows in window order. ROW_NUMBER is always unique (1,2,3,4), breaking ties arbitrarily unless the ORDER BY is unique. RANK gives ties the same value and leaves gaps (1,2,2,4). DENSE_RANK gives ties the same value without gaps (1,2,2,3)." },
        { q: "How do you find the Nth highest salary?", a: "SELECT DISTINCT salary ... ORDER BY salary DESC OFFSET N-1 LIMIT 1 for the whole table, or dense_rank() OVER (ORDER BY salary DESC) and filter rank = N, which extends to per-group with PARTITION BY. Wrap it in an aggregate or a scalar subquery so the result is NULL rather than no row when there is no Nth value." },
        { q: "Why can't you use a window function in WHERE, and what do you do instead?", a: "Window functions are computed after WHERE, GROUP BY and HAVING, just before ORDER BY, so their values do not exist yet when WHERE runs. Compute them in a subquery or CTE and filter in the outer query. (Some databases have QUALIFY for this; PostgreSQL does not.)" },
      ],
    },
    {
      id: "window-frames",
      title: "Window functions: LAG, running totals & frames",
      summary: "Compare rows with their neighbours, accumulate running balances, control the frame, and solve gaps-and-islands.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS logins CASCADE;
DROP TABLE IF EXISTS daily_volume CASCADE;
DROP TABLE IF EXISTS txns CASCADE;

CREATE TABLE txns (
  id          int PRIMARY KEY,
  account_id  int NOT NULL,
  txn_date    date NOT NULL,
  amount      numeric(12,2) NOT NULL   -- credits positive, debits negative
);

INSERT INTO txns (id, account_id, txn_date, amount) VALUES
  (1, 101, '2025-03-01',  50000.00),
  (2, 101, '2025-03-03', -12000.00),
  (3, 101, '2025-03-03',  -3000.00),
  (4, 101, '2025-03-05',  20000.00),
  (5, 101, '2025-03-08',  -7500.00),
  (6, 102, '2025-03-02',  15000.00),
  (7, 102, '2025-03-02',  -2000.00),
  (8, 102, '2025-03-06',  -4500.00),
  (9, 102, '2025-03-09',   8000.00);

-- UPI volume settled per day for one merchant; 5 March is missing (outage)
CREATE TABLE daily_volume (
  day     date PRIMARY KEY,
  amount  numeric(12,2) NOT NULL
);

INSERT INTO daily_volume (day, amount) VALUES
  ('2025-02-25', 42000.00),
  ('2025-02-26', 38500.00),
  ('2025-02-27', 45000.00),
  ('2025-02-28', 61000.00),
  ('2025-03-01', 30500.00),
  ('2025-03-02', 28000.00),
  ('2025-03-03', 47500.00),
  ('2025-03-04', 52000.00),
  ('2025-03-06', 39000.00),
  ('2025-03-07', 41000.00),
  ('2025-03-08', 26500.00),
  ('2025-03-09', 33000.00),
  ('2025-03-10', 58000.00);

CREATE TABLE logins (
  id         int PRIMARY KEY,
  user_name  text NOT NULL,
  login_at   timestamp NOT NULL
);

INSERT INTO logins (id, user_name, login_at) VALUES
  (1,  'Asha',  '2025-03-01 09:10'),
  (2,  'Asha',  '2025-03-02 08:55'),
  (3,  'Asha',  '2025-03-02 21:40'),
  (4,  'Asha',  '2025-03-03 10:05'),
  (5,  'Asha',  '2025-03-05 07:30'),
  (6,  'Asha',  '2025-03-06 09:00'),
  (7,  'Asha',  '2025-03-07 22:15'),
  (8,  'Asha',  '2025-03-08 06:45'),
  (9,  'Ravi',  '2025-03-01 12:00'),
  (10, 'Ravi',  '2025-03-03 12:30'),
  (11, 'Ravi',  '2025-03-04 13:00'),
  (12, 'Ravi',  '2025-03-06 18:20'),
  (13, 'Ravi',  '2025-03-07 19:05'),
  (14, 'Meera', '2025-03-02 08:00'),
  (15, 'Meera', '2025-03-03 08:10'),
  (16, 'Meera', '2025-03-04 08:20'),
  (17, 'Meera', '2025-03-04 13:45'),
  (18, 'Meera', '2025-03-04 23:30'),
  (19, 'Zoya',  '2025-03-10 11:11');`,
      theory: [
        { type: "p", text: "Ranking functions only look at a row's position. The functions in this lesson look at **other rows' values**: the previous row (`lag`), the next (`lead`), or every row in a **frame**, a sliding range of rows around the current one, which is what turns `sum()` into a running total and `avg()` into a moving average." },
        { type: "code", label: "neighbours and running totals", code: "SELECT day, amount,\n       lag(amount)        OVER (ORDER BY day) AS prev_amount,   -- NULL on the first row\n       lag(amount, 1, 0)  OVER (ORDER BY day) AS prev_or_zero,  -- offset, default\n       lead(amount)       OVER (ORDER BY day) AS next_amount,\n       sum(amount)        OVER (ORDER BY day) AS running_total\nFROM daily_volume;" },
        { type: "h", text: "Frames: ROWS vs RANGE" },
        { type: "p", text: "A frame is written `{ROWS | RANGE | GROUPS} BETWEEN start AND end`, where start and end are `UNBOUNDED PRECEDING`, `n PRECEDING`, `CURRENT ROW`, `n FOLLOWING` or `UNBOUNDED FOLLOWING`. `ROWS` counts physical rows. `RANGE` works on the ORDER BY **value**: `RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW` means \"rows whose date is within 2 days of mine\", which stays correct when days are missing." },
        { type: "warn", text: "With an `ORDER BY` and no frame, the default is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. RANGE treats rows with equal sort values as **peers** and includes all of them, so two transactions on the same date get the same running total. Either order by something unique (`ORDER BY txn_date, id`) or say `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`." },
        { type: "code", label: "frame examples", code: "-- running balance per account, one step per transaction\nsum(amount) OVER (PARTITION BY account_id ORDER BY txn_date, id\n                  ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)\n\n-- last 3 rows (wrong across gaps) vs last 3 calendar days (right)\navg(amount) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)\navg(amount) OVER (ORDER BY day RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW)" },
        { type: "h", text: "The FIRST_VALUE / LAST_VALUE trap" },
        { type: "p", text: "`first_value(x)` works as expected with the default frame because the frame always starts at the partition's first row. `last_value(x)` does not: the default frame **ends at the current row**, so it returns the current row's value. Give it the whole partition with `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`, or use `first_value` with the order reversed." },
        { type: "h", text: "Gaps and islands" },
        { type: "p", text: "\"Longest streak of consecutive login days\" is the gaps-and-islands pattern. Number each user's **distinct** days with `row_number()` and subtract that number from the date: consecutive dates produce the same result, so it labels each island. Group by that label to get each streak's start, end and length." },
        { type: "code", label: "gaps and islands", code: "WITH days AS (SELECT DISTINCT user_name, login_at::date AS d FROM logins),\nislands AS (\n  SELECT user_name, d,\n         d - row_number() OVER (PARTITION BY user_name ORDER BY d)::int AS grp\n  FROM days\n)\nSELECT user_name, min(d) AS streak_start, count(*) AS days\nFROM islands\nGROUP BY user_name, grp;" },
        { type: "tip", text: "Deduplicate first. If a user logs in twice on one day, that date gets two row numbers, the subtraction gives two different labels, and the streak splits. Interviewers like adding duplicate rows to catch exactly this." },
      ],
      example: {
        title: "Running balance per account",
        code: `SELECT account_id, txn_date, amount,
       sum(amount) OVER (PARTITION BY account_id
                         ORDER BY txn_date, id
                         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS balance
FROM txns
ORDER BY account_id, txn_date, id;`,
        output: ` account_id |  txn_date  |  amount   | balance
------------+------------+-----------+----------
        101 | 2025-03-01 |  50000.00 | 50000.00
        101 | 2025-03-03 | -12000.00 | 38000.00
        101 | 2025-03-03 |  -3000.00 | 35000.00
        101 | 2025-03-05 |  20000.00 | 55000.00
        101 | 2025-03-08 |  -7500.00 | 47500.00
        102 | 2025-03-02 |  15000.00 | 15000.00
        102 | 2025-03-02 |  -2000.00 | 13000.00
        102 | 2025-03-06 |  -4500.00 |  8500.00
        102 | 2025-03-09 |   8000.00 | 16500.00
(9 rows)`,
        notes: [
          "Both debits on 3 March appear as separate steps because the frame is `ROWS` and `id` breaks the tie. With the default `RANGE` frame and `ORDER BY txn_date` alone, both rows would show 35000.00.",
          "`PARTITION BY account_id` restarts the balance for account 102.",
        ],
      },
      challenges: [
        {
          id: "day-over-day",
          title: "Day-over-day change",
          task: "For March 2025 only, return each `day`, its `amount`, the previous settled day's amount as `prev_amount`, and `change` (amount minus previous). The first March day has no previous day in the result, so both are NULL. Order by `day`.",
          starter: `SELECT day, amount
FROM daily_volume
WHERE day >= '2025-03-01'
ORDER BY day;
-- TODO: prev_amount with lag(), and the change`,
          expected: `    day     |  amount  | prev_amount |  change
------------+----------+-------------+-----------
 2025-03-01 | 30500.00 |             |
 2025-03-02 | 28000.00 |    30500.00 |  -2500.00
 2025-03-03 | 47500.00 |    28000.00 |  19500.00
 2025-03-04 | 52000.00 |    47500.00 |   4500.00
 2025-03-06 | 39000.00 |    52000.00 | -13000.00
 2025-03-07 | 41000.00 |    39000.00 |   2000.00
 2025-03-08 | 26500.00 |    41000.00 | -14500.00
 2025-03-09 | 33000.00 |    26500.00 |   6500.00
 2025-03-10 | 58000.00 |    33000.00 |  25000.00
(9 rows)`,
          hints: [
            "`lag(amount) OVER (ORDER BY day)` gives the previous row's amount.",
            "`change` is `amount - lag(amount) OVER (ORDER BY day)`; a NULL on either side gives NULL.",
          ],
          solution: `SELECT day, amount,
       lag(amount) OVER (ORDER BY day)          AS prev_amount,
       amount - lag(amount) OVER (ORDER BY day) AS change
FROM daily_volume
WHERE day >= '2025-03-01'
ORDER BY day;`,
          explain: "The window sees only the rows that survived `WHERE`, so 1 March has no predecessor even though 28 February exists in the table. Note 6 March is compared with 4 March: `lag` means the previous row, not the previous calendar day.",
        },
        {
          id: "moving-average",
          title: "3-day moving average across a gap",
          task: "Return every `day`, its `amount`, and `avg_3d`: the average of the amounts settled in the **3 calendar days** ending on that day (that day and the two before it), rounded to 2 decimals. 5 March is missing, so 6 March averages only 4 and 6 March. Order by `day`.",
          starter: `SELECT day, amount,
       round(avg(amount) OVER (ORDER BY day
                               ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS avg_3d
FROM daily_volume
ORDER BY day;
-- TODO: ROWS counts rows, not days`,
          expected: `    day     |  amount  |  avg_3d
------------+----------+----------
 2025-02-25 | 42000.00 | 42000.00
 2025-02-26 | 38500.00 | 40250.00
 2025-02-27 | 45000.00 | 41833.33
 2025-02-28 | 61000.00 | 48166.67
 2025-03-01 | 30500.00 | 45500.00
 2025-03-02 | 28000.00 | 39833.33
 2025-03-03 | 47500.00 | 35333.33
 2025-03-04 | 52000.00 | 42500.00
 2025-03-06 | 39000.00 | 45500.00
 2025-03-07 | 41000.00 | 40000.00
 2025-03-08 | 26500.00 | 35500.00
 2025-03-09 | 33000.00 | 33500.00
 2025-03-10 | 58000.00 | 39166.67
(13 rows)`,
          hints: [
            "Switch the frame unit from `ROWS` to `RANGE` so the offset is measured in the ORDER BY column's units.",
            "For a `date` column the offset is an interval: `RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW`.",
          ],
          solution: `SELECT day, amount,
       round(avg(amount) OVER (ORDER BY day
                               RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW), 2) AS avg_3d
FROM daily_volume
ORDER BY day;`,
          explain: "`ROWS 2 PRECEDING` on 6 March would reach back to 3 March, three calendar days earlier, because 5 March has no row. `RANGE` with an interval offset selects rows by value, so the window is always \"the last 3 days\" whatever is missing. The alternative is to fill the gaps with `generate_series` first (next lesson).",
        },
        {
          id: "month-open-close",
          title: "Month's opening and closing volume",
          task: "For every row return `day`, `amount`, `month_open` (the amount on the first settled day of that month) and `month_close` (the amount on the last settled day of that month). Order by `day`.",
          starter: `SELECT day, amount,
       first_value(amount) OVER (PARTITION BY date_trunc('month', day) ORDER BY day) AS month_open,
       last_value(amount)  OVER (PARTITION BY date_trunc('month', day) ORDER BY day) AS month_close
FROM daily_volume
ORDER BY day;
-- TODO: month_close just repeats amount. Why?`,
          expected: `    day     |  amount  | month_open | month_close
------------+----------+------------+-------------
 2025-02-25 | 42000.00 |   42000.00 |    61000.00
 2025-02-26 | 38500.00 |   42000.00 |    61000.00
 2025-02-27 | 45000.00 |   42000.00 |    61000.00
 2025-02-28 | 61000.00 |   42000.00 |    61000.00
 2025-03-01 | 30500.00 |   30500.00 |    58000.00
 2025-03-02 | 28000.00 |   30500.00 |    58000.00
 2025-03-03 | 47500.00 |   30500.00 |    58000.00
 2025-03-04 | 52000.00 |   30500.00 |    58000.00
 2025-03-06 | 39000.00 |   30500.00 |    58000.00
 2025-03-07 | 41000.00 |   30500.00 |    58000.00
 2025-03-08 | 26500.00 |   30500.00 |    58000.00
 2025-03-09 | 33000.00 |   30500.00 |    58000.00
 2025-03-10 | 58000.00 |   30500.00 |    58000.00
(13 rows)`,
          hints: [
            "The default frame ends at the current row, so the \"last value\" of the frame is always the current row.",
            "Add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` to the `last_value` window. A named `WINDOW` clause avoids repeating it.",
          ],
          solution: `SELECT day, amount,
       first_value(amount) OVER w AS month_open,
       last_value(amount)  OVER w AS month_close
FROM daily_volume
WINDOW w AS (PARTITION BY date_trunc('month', day)
             ORDER BY day
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
ORDER BY day;`,
          explain: "With an `ORDER BY` in the window, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. `first_value` only needs the start, so it already worked; `last_value` needs the frame to run to the end of the partition. This is one of the most common window-function bugs in production reports.",
        },
        {
          id: "longest-streak",
          title: "Longest login streak",
          task: "For each user return `user_name`, `longest_streak` (the most consecutive calendar days with at least one login) and `started_on` (the first day of that streak; if two streaks tie, the earlier one). Order by `longest_streak` descending, then `user_name`.",
          starter: `SELECT user_name,
       count(DISTINCT login_at::date) AS longest_streak,
       min(login_at::date) AS started_on
FROM logins
GROUP BY user_name
ORDER BY longest_streak DESC, user_name;
-- TODO: this counts all login days, not consecutive ones`,
          expected: ` user_name | longest_streak | started_on
-----------+----------------+------------
 Asha      |              4 | 2025-03-05
 Meera     |              3 | 2025-03-02
 Ravi      |              2 | 2025-03-03
 Zoya      |              1 | 2025-03-10
(4 rows)`,
          hints: [
            "Start with `SELECT DISTINCT user_name, login_at::date AS d FROM logins` so each day appears once per user.",
            "Label islands with `d - row_number() OVER (PARTITION BY user_name ORDER BY d)::int`; group by user and label to get `count(*)` and `min(d)` for each streak.",
            "Pick each user's best streak with `row_number() OVER (PARTITION BY user_name ORDER BY days DESC, streak_start)` and keep 1, or use `DISTINCT ON (user_name)`.",
          ],
          solution: `WITH days AS (
  SELECT DISTINCT user_name, login_at::date AS d
  FROM logins
), islands AS (
  SELECT user_name, d,
         d - row_number() OVER (PARTITION BY user_name ORDER BY d)::int AS grp
  FROM days
), streaks AS (
  SELECT user_name, min(d) AS streak_start, count(*) AS days
  FROM islands
  GROUP BY user_name, grp
), best AS (
  SELECT user_name, days, streak_start,
         row_number() OVER (PARTITION BY user_name ORDER BY days DESC, streak_start) AS rn
  FROM streaks
)
SELECT user_name, days AS longest_streak, streak_start AS started_on
FROM best
WHERE rn = 1
ORDER BY longest_streak DESC, user_name;`,
          explain: "Within one island the date and the row number both go up by 1 per row, so their difference is constant; a missing day bumps the date by 2 while the number goes up by 1, starting a new label. `DISTINCT` matters: Meera logged in three times on 4 March, and without it that day would take three row numbers and break her streak into pieces. Ravi has two 2-day streaks and the tiebreaker picks 3 March.",
        },
      ],
      interview: [
        { q: "What is the default window frame, and why does LAST_VALUE often return the current row?", a: "With ORDER BY in the window the default is RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW (without ORDER BY the frame is the whole partition). The frame ends at the current row and its peers, so LAST_VALUE sees the current row as the last one. Use ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING." },
        { q: "ROWS vs RANGE: when do they give different answers?", a: "ROWS counts physical rows; RANGE uses the ORDER BY value. They differ when there are ties (RANGE includes all peers, so tied rows share a running total) and when using offsets over gaps (RANGE INTERVAL '6 days' PRECEDING is a true 7-day window even with missing days, ROWS 6 PRECEDING is just the last 7 rows)." },
        { q: "How do you find consecutive sequences (streaks) in SQL?", a: "Gaps and islands: deduplicate, then compute value minus row_number() over the ordered values. Consecutive values share that difference, so GROUP BY it to get each island's start, end and length. Alternatively flag rows where lag(value) is not value - 1 and take a running sum of the flags as the island id." },
      ],
    },
    {
      id: "conditional-dates",
      title: "CASE, NULL helpers, pivots & dates",
      summary: "Branch with CASE, tame NULLs and zero divisors, pivot with FILTER, and handle dates, intervals and IST correctly.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS customers CASCADE;

CREATE TABLE customers (
  id            int PRIMARY KEY,
  name          text NOT NULL,
  city          text NOT NULL,
  credit_limit  numeric(12,2) NOT NULL,
  used          numeric(12,2),            -- NULL: never drawn
  kyc_level     text                      -- NULL: KYC not started
);

INSERT INTO customers (id, name, city, credit_limit, used, kyc_level) VALUES
  (1, 'Asha Rao',   'Mumbai',    200000.00,  45000.00, 'full'),
  (2, 'Ravi Kumar', 'Pune',       50000.00,      NULL, 'min'),
  (3, 'Meera Iyer', 'Bengaluru', 150000.00, 150000.00, 'full'),
  (4, 'Kabir Shah', 'Mumbai',         0.00,      0.00, NULL),
  (5, 'Zoya Khan',  'Delhi',     100000.00,  82500.00, 'full'),
  (6, 'Dev Patel',  'Pune',       75000.00,  40000.00, NULL);

-- paid_at is timestamptz; the literals below are in UTC (+00)
CREATE TABLE payments (
  id           int PRIMARY KEY,
  customer_id  int NOT NULL REFERENCES customers (id),
  method       text NOT NULL,   -- upi | card | netbanking
  status       text NOT NULL,   -- success | failed | pending
  amount       numeric(12,2) NOT NULL,
  paid_at      timestamptz NOT NULL
);

INSERT INTO payments (id, customer_id, method, status, amount, paid_at) VALUES
  (1,  1, 'upi',        'success',  1250.00, '2025-03-01 04:30+00'),
  (2,  2, 'card',       'success', 18999.00, '2025-03-01 10:15+00'),
  (3,  3, 'upi',        'failed',    500.00, '2025-03-01 11:00+00'),
  (4,  1, 'netbanking', 'success', 45000.00, '2025-03-01 20:10+00'),
  (5,  5, 'upi',        'success',   320.00, '2025-03-03 06:00+00'),
  (6,  6, 'card',       'failed',   7600.00, '2025-03-03 07:45+00'),
  (7,  4, 'upi',        'success',   899.00, '2025-03-03 09:20+00'),
  (8,  3, 'card',       'success', 12500.00, '2025-03-03 13:00+00'),
  (9,  2, 'upi',        'pending',  2200.00, '2025-03-03 19:05+00'),
  (10, 5, 'netbanking', 'success', 60000.00, '2025-03-06 05:30+00'),
  (11, 1, 'upi',        'success',   150.00, '2025-03-06 08:00+00'),
  (12, 6, 'upi',        'success',  4300.00, '2025-03-06 18:40+00'),
  (13, 4, 'card',       'failed',    999.00, '2025-03-07 10:00+00'),
  (14, 3, 'upi',        'success',  2750.00, '2025-03-07 12:30+00');`,
      theory: [
        { type: "p", text: "`CASE` is SQL's if/else, and it is an expression, so it can appear anywhere a value can: in `SELECT`, `WHERE`, `ORDER BY`, inside an aggregate. The **simple** form compares one value against several; the **searched** form evaluates conditions top to bottom and returns the first match." },
        { type: "code", label: "CASE and the NULL helpers", code: "CASE status WHEN 'success' THEN 'Paid'          -- simple CASE\n            WHEN 'failed'  THEN 'Failed'\n            ELSE 'In progress' END\n\nCASE WHEN amount < 1000  THEN 'micro'             -- searched CASE: first true wins\n     WHEN amount < 10000 THEN 'small'\n     ELSE 'large' END                           -- no ELSE means NULL\n\nCOALESCE(used, 0)          -- first non-NULL argument\nNULLIF(credit_limit, 0)    -- NULL when equal: turns x / 0 into NULL instead of an error\nGREATEST(a, b), LEAST(a, b) -- ignore NULLs (unlike most functions)" },
        { type: "warn", text: "`CASE x WHEN NULL THEN ...` never matches, because it tests `x = NULL`. Use the searched form `CASE WHEN x IS NULL THEN ...`. And order searched branches from most to least specific: the first true condition wins, so `WHEN amount < 10000` before `WHEN amount < 1000` makes the second branch unreachable." },
        { type: "h", text: "Conditional aggregation (pivoting)" },
        { type: "p", text: "To turn row values into columns, aggregate once per column with a condition. PostgreSQL's `FILTER (WHERE ...)` is the clearest form; `sum(CASE WHEN ... THEN 1 ELSE 0 END)` is the portable one that works everywhere. One pass over the table produces every column." },
        { type: "code", label: "pivot with FILTER", code: "SELECT method,\n       count(*) FILTER (WHERE status = 'success') AS ok,\n       count(*) FILTER (WHERE status = 'failed')  AS failed,\n       sum(CASE WHEN status = 'success' THEN amount ELSE 0 END) AS ok_amount\nFROM payments\nGROUP BY method;" },
        { type: "h", text: "Dates, intervals and time zones" },
        { type: "list", items: [
          "`date_trunc('month', ts)` rounds down to the start of the month (also `day`, `week`, `hour`); `extract(dow FROM d)` / `extract(year FROM d)` pull out a field.",
          "Date arithmetic: `date + 7` adds days, `date2 - date1` is an integer number of days, `ts + INTERVAL '90 minutes'` works on timestamps. `age('2025-04-01', dob)` gives a symbolic interval such as `31 years 2 mons`.",
          "`generate_series('2025-03-01'::date, '2025-03-07', INTERVAL '1 day')` produces one row per day: left join your data to it to report days with no activity as zero.",
        ] },
        { type: "p", text: "`timestamptz` stores an absolute instant (internally UTC) and displays it in the session's `TimeZone`. `timestamp` (without time zone) is just a wall-clock reading with no zone attached. `instant AT TIME ZONE 'Asia/Kolkata'` converts a `timestamptz` to the IST wall-clock `timestamp`; on a `timestamp` it does the reverse." },
        { type: "warn", text: "`paid_at::date` uses the **server/session** time zone, so the same query gives different daily totals on a UTC server and on a laptop in India. A payment at 20:10 UTC on 1 March is 01:40 IST on 2 March. For business reporting, convert explicitly: `(paid_at AT TIME ZONE 'Asia/Kolkata')::date`. Store instants as `timestamptz`; use plain `timestamp` only for wall-clock values like a store's opening time." },
        { type: "tip", text: "Use half-open ranges for time filters: `paid_at >= '2025-03-01' AND paid_at < '2025-04-01'`. `BETWEEN '2025-03-01' AND '2025-03-31'` silently drops everything after midnight on the 31st." },
      ],
      example: {
        title: "Readable status and the same instant in two zones",
        code: `SELECT id, amount,
       CASE status WHEN 'success' THEN 'Paid'
                   WHEN 'failed'  THEN 'Failed'
                   ELSE 'In progress' END        AS label,
       paid_at AT TIME ZONE 'UTC'                AS paid_utc,
       paid_at AT TIME ZONE 'Asia/Kolkata'       AS paid_ist,
       (paid_at AT TIME ZONE 'Asia/Kolkata')::date AS ist_day
FROM payments
WHERE id IN (3, 4, 9, 12)
ORDER BY id;`,
        output: ` id |  amount  |    label    |      paid_utc       |      paid_ist       |  ist_day
----+----------+-------------+---------------------+---------------------+------------
  3 |   500.00 | Failed      | 2025-03-01 11:00:00 | 2025-03-01 16:30:00 | 2025-03-01
  4 | 45000.00 | Paid        | 2025-03-01 20:10:00 | 2025-03-02 01:40:00 | 2025-03-02
  9 |  2200.00 | In progress | 2025-03-03 19:05:00 | 2025-03-04 00:35:00 | 2025-03-04
 12 |  4300.00 | Paid        | 2025-03-06 18:40:00 | 2025-03-07 00:10:00 | 2025-03-07
(4 rows)`,
        notes: [
          "Payments 4, 9 and 12 were made in the evening UTC and belong to the next day in India: daily reports must group by `ist_day`, not the UTC date.",
          "`AT TIME ZONE` on a `timestamptz` returns a plain `timestamp`, so the output no longer depends on the server's `TimeZone` setting.",
        ],
      },
      challenges: [
        {
          id: "amount-buckets",
          title: "Bucket payments by size",
          task: "Label each payment `micro` (below 1,000), `small` (below 10,000) or `large` (10,000 and above). Return `bucket`, `payments` (count) and `total` (sum of amounts) per bucket, smallest bucket first.",
          starter: `SELECT CASE WHEN amount < 10000 THEN 'small'
            ELSE 'large' END AS bucket,
       count(*) AS payments,
       sum(amount) AS total
FROM payments
GROUP BY bucket
ORDER BY min(amount);
-- TODO: add the micro bucket for amounts below 1000`,
          expected: ` bucket | payments |   total
--------+----------+-----------
 micro  |        5 |   2868.00
 small  |        5 |  18100.00
 large  |        4 | 136499.00
(3 rows)`,
          hints: [
            "Add `WHEN amount < 1000 THEN 'micro'` as the **first** branch; the first true condition wins.",
            "`ORDER BY min(amount)` sorts the buckets by their smallest payment, which matches micro → small → large.",
          ],
          solution: `SELECT CASE WHEN amount < 1000  THEN 'micro'
            WHEN amount < 10000 THEN 'small'
            ELSE 'large' END AS bucket,
       count(*) AS payments,
       sum(amount) AS total
FROM payments
GROUP BY bucket
ORDER BY min(amount);`,
          explain: "A searched `CASE` stops at the first true branch, so each branch only needs the upper bound. Postgres lets you `GROUP BY` the output alias; ordering by `min(amount)` gives a natural bucket order without another `CASE`.",
        },
        {
          id: "credit-utilisation",
          title: "Credit utilisation without dividing by zero",
          task: "For every customer return `name`, `used` (0 when NULL), `utilisation_pct` (used ÷ credit_limit × 100, rounded to 1 decimal, NULL when the limit is 0) and `risk`: `no limit` when utilisation is NULL, `high` from 80%, `medium` from 50%, otherwise `low`. Also return `kyc`, showing `not started` when `kyc_level` is NULL. Order by `id`.",
          starter: `SELECT name, used,
       round(100 * used / credit_limit, 1) AS utilisation_pct,
       kyc_level AS kyc
FROM customers
WHERE credit_limit > 0
ORDER BY id;
-- TODO: keep every customer (no division by zero), add risk, fill the NULLs`,
          expected: `    name    |   used    | utilisation_pct |   risk   |     kyc
------------+-----------+-----------------+----------+-------------
 Asha Rao   |  45000.00 |            22.5 | low      | full
 Ravi Kumar |      0.00 |             0.0 | low      | min
 Meera Iyer | 150000.00 |           100.0 | high     | full
 Kabir Shah |      0.00 |                 | no limit | not started
 Zoya Khan  |  82500.00 |            82.5 | high     | full
 Dev Patel  |  40000.00 |            53.3 | medium   | not started
(6 rows)`,
          hints: [
            "`100 * COALESCE(used, 0) / NULLIF(credit_limit, 0)` is NULL instead of an error when the limit is 0.",
            "Compute the percentage once in a subquery or CTE, then build `risk` with a searched `CASE` whose first branch is `WHEN utilisation_pct IS NULL`.",
          ],
          solution: `WITH u AS (
  SELECT id, name, kyc_level,
         COALESCE(used, 0.00) AS used,
         round(100 * COALESCE(used, 0) / NULLIF(credit_limit, 0), 1) AS utilisation_pct
  FROM customers
)
SELECT name, used, utilisation_pct,
       CASE WHEN utilisation_pct IS NULL THEN 'no limit'
            WHEN utilisation_pct >= 80   THEN 'high'
            WHEN utilisation_pct >= 50   THEN 'medium'
            ELSE 'low' END AS risk,
       COALESCE(kyc_level, 'not started') AS kyc
FROM u
ORDER BY id;`,
          explain: "`NULLIF(credit_limit, 0)` turns the zero divisor into NULL, and NULL propagates through the division and `round`, so Kabir gets a NULL percentage instead of an error, and the `IS NULL` branch labels him. Without `COALESCE`, Ravi's NULL `used` would also give a NULL percentage and be mislabelled `no limit`.",
        },
        {
          id: "method-pivot",
          title: "Success rate per payment method",
          task: "Pivot payment statuses into columns: for each `method` return `success`, `failed` and `pending` counts, and `success_rate` (success ÷ all payments × 100, rounded to 1 decimal). Order by `success_rate` descending, then `method`.",
          starter: `SELECT method, status, count(*) AS payments
FROM payments
GROUP BY method, status
ORDER BY method, status;
-- TODO: one row per method, one column per status`,
          expected: `   method   | success | failed | pending | success_rate
------------+---------+--------+---------+--------------
 netbanking |       2 |      0 |       0 |        100.0
 upi        |       6 |      1 |       1 |         75.0
 card       |       2 |      2 |       0 |         50.0
(3 rows)`,
          hints: [
            "Group by `method` only and use `count(*) FILTER (WHERE status = 'success')` for each column.",
            "Multiply by `100.0` (a numeric) before dividing, or integer division will round the rate down to 0 or 100.",
          ],
          solution: `SELECT method,
       count(*) FILTER (WHERE status = 'success') AS success,
       count(*) FILTER (WHERE status = 'failed')  AS failed,
       count(*) FILTER (WHERE status = 'pending') AS pending,
       round(100.0 * count(*) FILTER (WHERE status = 'success') / count(*), 1) AS success_rate
FROM payments
GROUP BY method
ORDER BY success_rate DESC, method;`,
          explain: "Each `FILTER` aggregate sees only its matching rows of the group, so one scan produces all the columns. `count(*)` returns bigint, and bigint / bigint is integer division in Postgres: `100.0 * ...` makes it numeric. The portable spelling is `sum(CASE WHEN status = 'success' THEN 1 ELSE 0 END)`.",
        },
        {
          id: "ist-daily-totals",
          title: "Daily IST totals with no missing days",
          task: "Finance wants successful payment totals per **India** calendar day from 1 to 7 March 2025, including days with nothing (count 0, total 0.00). Return `day`, `payments` and `total`, ordered by `day`. Get the time zone right regardless of the server's setting.",
          starter: `SELECT (paid_at AT TIME ZONE 'UTC')::date AS day,
       count(*) AS payments,
       sum(amount) AS total
FROM payments
WHERE status = 'success'
GROUP BY day
ORDER BY day;
-- TODO: group by the IST date, and show every day from 1 to 7 March`,
          expected: `    day     | payments |  total
------------+----------+----------
 2025-03-01 |        2 | 20249.00
 2025-03-02 |        1 | 45000.00
 2025-03-03 |        3 | 13719.00
 2025-03-04 |        0 |     0.00
 2025-03-05 |        0 |     0.00
 2025-03-06 |        2 | 60150.00
 2025-03-07 |        2 |  7050.00
(7 rows)`,
          hints: [
            "The India date of a payment is `(paid_at AT TIME ZONE 'Asia/Kolkata')::date`.",
            "Build the calendar with `generate_series('2025-03-01'::date, '2025-03-07'::date, INTERVAL '1 day')::date AS day` and `LEFT JOIN` the daily totals to it.",
            "After a left join, missing days have NULLs: wrap the columns in `COALESCE(..., 0)`.",
          ],
          solution: `WITH calendar AS (
  SELECT generate_series('2025-03-01'::date, '2025-03-07'::date, INTERVAL '1 day')::date AS day
), daily AS (
  SELECT (paid_at AT TIME ZONE 'Asia/Kolkata')::date AS day,
         count(*) AS payments,
         sum(amount) AS total
  FROM payments
  WHERE status = 'success'
  GROUP BY 1
)
SELECT c.day,
       COALESCE(d.payments, 0) AS payments,
       COALESCE(d.total, 0.00) AS total
FROM calendar c
LEFT JOIN daily d ON d.day = c.day
ORDER BY c.day;`,
          explain: "Converting with `AT TIME ZONE 'Asia/Kolkata'` before taking the date moves the 20:10 UTC payment on 1 March into 2 March and the 18:40 UTC one on 6 March into 7 March, which is how an Indian finance team counts them. The generated calendar drives the result, so 4 and 5 March appear with zeros instead of vanishing from the chart.",
        },
      ],
      interview: [
        { q: "timestamp vs timestamptz: which should a payments table use?", a: "timestamptz. It stores an absolute instant (as UTC) and converts on input and output using the session TimeZone, so events from different zones compare correctly. timestamp has no zone, so the same value means different instants to different servers. Convert for display or day boundaries with AT TIME ZONE 'Asia/Kolkata'." },
        { q: "How do you avoid a division-by-zero error in SQL?", a: "Wrap the divisor in NULLIF(divisor, 0): the division then returns NULL instead of raising an error, and you can COALESCE the result to a default or label it with CASE WHEN ... IS NULL." },
        { q: "How do you pivot rows into columns in PostgreSQL?", a: "Conditional aggregation: GROUP BY the row key and compute one aggregate per output column with FILTER (WHERE ...) or SUM(CASE WHEN ... THEN ... END). The crosstab function from the tablefunc extension exists, but conditional aggregation is portable and needs a fixed, known set of columns either way." },
      ],
    },
    {
      id: "jsonb",
      title: "JSONB in PostgreSQL",
      summary: "Store, query, unnest, build and update JSON documents, and know when a real column is the better choice.",
      minutes: 30,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS events CASCADE;
DROP TABLE IF EXISTS customers CASCADE;

CREATE TABLE customers (
  id     int PRIMARY KEY,
  name   text NOT NULL,
  city   text NOT NULL,
  prefs  jsonb NOT NULL DEFAULT '{}'
);

INSERT INTO customers (id, name, city, prefs) VALUES
  (1, 'Asha Rao',   'Mumbai',    '{"lang": "en", "notifications": {"email": true,  "sms": true},  "tags": ["salaried", "premium"]}'),
  (2, 'Ravi Kumar', 'Pune',      '{"lang": "mr", "notifications": {"email": true,  "sms": false}, "tags": ["student"]}'),
  (3, 'Meera Iyer', 'Bengaluru', '{"lang": "en", "notifications": {"email": false, "sms": true},  "tags": ["premium"]}'),
  (4, 'Kabir Shah', 'Pune',      '{"notifications": {"email": true, "sms": true}, "tags": []}'),
  (5, 'Zoya Khan',  'Delhi',     '{"lang": "hi", "notifications": {"email": true,  "sms": false}, "tags": ["self-employed", "premium"]}');

CREATE TABLE events (
  id           int PRIMARY KEY,
  customer_id  int NOT NULL REFERENCES customers (id),
  event_type   text NOT NULL,
  payload      jsonb NOT NULL
);

INSERT INTO events (id, customer_id, event_type, payload) VALUES
  (1,  1, 'payment', '{"amount": 1250.50, "method": "upi", "status": "success", "device": {"os": "android", "app_version": "5.2.0"}}'),
  (2,  2, 'payment', '{"amount": 18999, "method": "card", "status": "failed", "error": "insufficient_funds", "device": {"os": "ios", "app_version": "5.1.3"}}'),
  (3,  1, 'kyc',     '{"documents": [{"type": "pan", "verified": true}, {"type": "aadhaar", "verified": true}]}'),
  (4,  3, 'payment', '{"amount": 500, "method": "upi", "status": "failed", "error": "timeout", "device": {"os": "android", "app_version": "5.2.0"}}'),
  (5,  3, 'kyc',     '{"documents": [{"type": "pan", "verified": true}, {"type": "aadhaar", "verified": false}]}'),
  (6,  5, 'payment', '{"amount": 60000, "method": "netbanking", "status": "success", "device": {"os": "web"}}'),
  (7,  4, 'kyc',     '{"documents": [{"type": "pan", "verified": false}]}'),
  (8,  5, 'kyc',     '{"documents": [{"type": "pan", "verified": true}, {"type": "aadhaar", "verified": true}, {"type": "passport", "verified": true}]}'),
  (9,  2, 'payment', '{"amount": 2200, "method": "upi", "status": "success", "device": {"os": "ios", "app_version": "5.2.0"}}'),
  (10, 4, 'login',   '{"ip": "10.0.0.7", "device": {"os": "android"}}');`,
      theory: [
        { type: "p", text: "PostgreSQL has two JSON types. `json` stores the text exactly as given (whitespace, key order, duplicate keys) and re-parses it on every access. `jsonb` stores a parsed binary form: duplicate keys are dropped (last wins), keys are reordered, and it supports indexing and containment. Use `jsonb` unless you must preserve the original text byte for byte." },
        { type: "code", label: "reading values", code: "payload -> 'device'             -- jsonb: {\"os\": \"ios\", ...}\npayload ->> 'status'            -- text: success\npayload -> 'device' ->> 'os'    -- chain: text ios\npayload #>> '{device,os}'       -- same, by path\npayload -> 'documents' -> 0     -- array element (0-based)\n(payload ->> 'amount')::numeric -- ->> gives text; cast before doing maths\npayload ? 'error'               -- does the top-level key exist?" },
        { type: "warn", text: "`->` returns `jsonb` and `->>` returns `text`. Comparing `payload -> 'status' = 'success'` fails because the right side is parsed as JSON (it would need `'\"success\"'`), and sorting by `payload ->> 'amount'` sorts as text, so `18999` comes before `2200`. Use `->>` for values and cast numbers." },
        { type: "h", text: "Containment and indexing" },
        { type: "p", text: "`a @> b` is true when document `a` contains `b`: every key/value in `b` is in `a`, arrays contain the listed elements, nesting included. `payload @> '{\"status\": \"failed\", \"method\": \"upi\"}'` is one condition that a **GIN index** (`CREATE INDEX ON events USING gin (payload jsonb_path_ops)`) can answer. A filter like `payload ->> 'status' = 'failed'` needs an expression index on that exact expression instead." },
        { type: "h", text: "From JSON to rows, and back" },
        { type: "list", items: [
          "`jsonb_array_elements(arr)` turns an array into one row per element (a set-returning function: use it in `FROM` with `CROSS JOIN LATERAL` or just a comma).",
          "`jsonb_to_recordset(arr) AS d(type text, verified boolean)` turns an array of objects into typed columns in one step.",
          "`jsonb_build_object('name', name, 'city', city)` builds an object; `jsonb_agg(expr ORDER BY ...)` aggregates rows into an array. Together they produce an API-shaped response straight from SQL.",
          "`jsonb_agg` over zero rows returns NULL, not `[]`: wrap it in `COALESCE(..., '[]'::jsonb)`.",
        ] },
        { type: "h", text: "Updating documents" },
        { type: "code", label: "change part of a document", code: "UPDATE customers SET prefs = jsonb_set(prefs, '{notifications,sms}', 'false');   -- set at a path\nUPDATE customers SET prefs = prefs || '{\"lang\": \"hi\"}';                          -- merge keys (shallow)\nUPDATE customers SET prefs = prefs - 'lang';                                      -- remove a key\nUPDATE customers SET prefs = prefs #- '{notifications,email}';                    -- remove at a path" },
        { type: "tip", text: "`||` is a shallow merge: `prefs || '{\"notifications\": {\"sms\": false}}'` replaces the whole `notifications` object and loses `email`. Use `jsonb_set` for nested changes. Every update rewrites the whole row either way, so very large, frequently updated documents are expensive." },
        { type: "warn", text: "JSONB is the wrong choice for fields you filter, join, aggregate or constrain on all the time: amounts, statuses, foreign keys. Real columns get types, `NOT NULL`, `CHECK`, foreign keys and accurate planner statistics; JSON keys get none of those, so typos and wrong types slip in and row estimates are guesses. Keep JSONB for genuinely variable data: provider webhooks, per-user settings, audit payloads." },
      ],
      example: {
        title: "Failed payments, read from the payload",
        code: `SELECT id,
       payload -> 'device'          AS device,
       payload ->> 'method'         AS method,
       payload ->> 'error'          AS error,
       payload #>> '{device,os}'    AS os
FROM events
WHERE payload @> '{"status": "failed"}'
ORDER BY id;`,
        output: ` id |                  device                   | method |       error        |   os
----+-------------------------------------------+--------+--------------------+---------
  2 | {"os": "ios", "app_version": "5.1.3"}     | card   | insufficient_funds | ios
  4 | {"os": "android", "app_version": "5.2.0"} | upi    | timeout            | android
(2 rows)`,
        notes: [
          "`device` is still `jsonb`, printed with its keys in jsonb's own order; `method`, `error` and `os` are plain `text`.",
          "The `@>` filter only matches documents that have `\"status\": \"failed\"` at the top level; event types without a status are simply not contained.",
        ],
      },
      challenges: [
        {
          id: "payment-fields",
          title: "Flatten the payment payload",
          task: "For `payment` events return `id`, `amount` (as `numeric`), `method`, `os` and `app_version` (NULL when the payload has none). Order by `amount` descending.",
          starter: `SELECT id,
       payload -> 'amount' AS amount,
       payload -> 'method' AS method
FROM events
WHERE event_type = 'payment'
ORDER BY payload ->> 'amount' DESC;
-- TODO: text values, numeric amount, os and app_version from device`,
          expected: ` id | amount  |   method   |   os    | app_version
----+---------+------------+---------+-------------
  6 |   60000 | netbanking | web     |
  2 |   18999 | card       | ios     | 5.1.3
  9 |    2200 | upi        | ios     | 5.2.0
  1 | 1250.50 | upi        | android | 5.2.0
  4 |     500 | upi        | android | 5.2.0
(5 rows)`,
          hints: [
            "`->>` returns text without the JSON quotes; cast the amount with `(payload ->> 'amount')::numeric`.",
            "Nested keys: `payload #>> '{device,os}'` or `payload -> 'device' ->> 'os'`. A missing key just gives NULL.",
            "Order by the numeric alias `amount`, not by the text, or `500` sorts above `2200`.",
          ],
          solution: `SELECT id,
       (payload ->> 'amount')::numeric     AS amount,
       payload ->> 'method'                AS method,
       payload #>> '{device,os}'           AS os,
       payload #>> '{device,app_version}'  AS app_version
FROM events
WHERE event_type = 'payment'
ORDER BY amount DESC;`,
          explain: "The starter's `->` keeps JSON quoting and its text sort puts `500` above `2200` and `18999`. Extracting with `->>` and casting gives real numbers that sort and sum correctly. Missing keys (the web payment has no `app_version`) return NULL rather than an error, which is convenient but also how typos in key names go unnoticed.",
        },
        {
          id: "premium-sms",
          title: "Target premium customers who accept SMS",
          task: "Find customers whose `prefs` has `premium` in `tags` **and** `notifications.sms` set to true. Use a single containment (`@>`) condition. Return `name`, `city` and `lang` (default `en` when missing), ordered by `name`.",
          starter: `SELECT name, city, prefs ->> 'lang' AS lang
FROM customers
WHERE prefs ->> 'tags' LIKE '%premium%'
ORDER BY name;
-- TODO: one @> condition covering the tag and the sms flag; default lang`,
          expected: `    name    |   city    | lang
------------+-----------+------
 Asha Rao   | Mumbai    | en
 Meera Iyer | Bengaluru | en
(2 rows)`,
          hints: [
            "Containment checks nested objects and array members: `'{\"tags\": [\"premium\"]}'` matches any tags array that includes `premium`.",
            "Combine both in one document: `prefs @> '{\"tags\": [\"premium\"], \"notifications\": {\"sms\": true}}'`.",
            "`COALESCE(prefs ->> 'lang', 'en')` fills the default.",
          ],
          solution: `SELECT name, city, COALESCE(prefs ->> 'lang', 'en') AS lang
FROM customers
WHERE prefs @> '{"tags": ["premium"], "notifications": {"sms": true}}'
ORDER BY name;`,
          explain: "`@>` matches structurally: the tags array must include the string `premium` (order and other elements do not matter) and the nested `sms` must be the JSON boolean `true`. Zoya is premium but has SMS off. The `LIKE` on the array's text would also match a tag such as `non-premium`, and it cannot use a GIN index, while `@>` can.",
        },
        {
          id: "kyc-documents",
          title: "KYC documents per customer",
          task: "Unnest the `documents` array of every `kyc` event. For each customer with a KYC event return `name`, `submitted` (number of documents) and `verified`: a JSON array of the verified document types in alphabetical order, or `[]` when none are verified. Order by `name`.",
          starter: `SELECT c.name, e.payload -> 'documents' AS documents
FROM events e
JOIN customers c ON c.id = e.customer_id
WHERE e.event_type = 'kyc'
ORDER BY c.name;
-- TODO: one row per document, then aggregate back per customer`,
          expected: `    name    | submitted |            verified
------------+-----------+--------------------------------
 Asha Rao   |         2 | ["aadhaar", "pan"]
 Kabir Shah |         1 | []
 Meera Iyer |         2 | ["pan"]
 Zoya Khan  |         3 | ["aadhaar", "pan", "passport"]
(4 rows)`,
          hints: [
            "`CROSS JOIN LATERAL jsonb_to_recordset(e.payload -> 'documents') AS d(type text, verified boolean)` gives one typed row per document.",
            "Then `GROUP BY c.name`; `count(*)` is `submitted`, and `jsonb_agg(d.type ORDER BY d.type) FILTER (WHERE d.verified)` collects the verified types.",
            "An aggregate with no input rows is NULL: wrap it in `COALESCE(..., '[]'::jsonb)`.",
          ],
          solution: `SELECT c.name,
       count(*) AS submitted,
       COALESCE(jsonb_agg(d.type ORDER BY d.type) FILTER (WHERE d.verified), '[]'::jsonb) AS verified
FROM events e
JOIN customers c ON c.id = e.customer_id
CROSS JOIN LATERAL jsonb_to_recordset(e.payload -> 'documents') AS d(type text, verified boolean)
WHERE e.event_type = 'kyc'
GROUP BY c.name
ORDER BY c.name;`,
          explain: "`jsonb_to_recordset` expands each array into rows with declared column types, so `verified` is a real boolean you can filter on. `LATERAL` lets the function read the current event's payload. Kabir's only document is unverified, so the filtered `jsonb_agg` sees no rows and returns NULL; `COALESCE` turns that into the `[]` an API client expects.",
        },
        {
          id: "update-prefs",
          title: "Update preferences in place",
          task: "A regulator asks you to stop SMS for every customer in **Pune**: set `notifications.sms` to `false` without touching `notifications.email`. Then add `\"consent_version\": 2` to **every** customer's `prefs`, keeping their existing keys.",
          starter: `SELECT id, city, prefs -> 'notifications' AS notifications
FROM customers
ORDER BY id;
-- TODO: jsonb_set for Pune, then merge consent_version into everyone`,
          check: "verify",
          verify: `SELECT id, city,
       prefs -> 'notifications'   AS notifications,
       prefs ->> 'consent_version' AS consent_version,
       prefs ->> 'lang'           AS lang
FROM customers
ORDER BY id;`,
          expected: ` id |   city    |         notifications         | consent_version | lang
----+-----------+-------------------------------+-----------------+------
  1 | Mumbai    | {"sms": true, "email": true}  | 2               | en
  2 | Pune      | {"sms": false, "email": true} | 2               | mr
  3 | Bengaluru | {"sms": true, "email": false} | 2               | en
  4 | Pune      | {"sms": false, "email": true} | 2               |
  5 | Delhi     | {"sms": false, "email": true} | 2               | hi
(5 rows)`,
          hints: [
            "`jsonb_set(prefs, '{notifications,sms}', 'false')` replaces just that nested value; the third argument is a jsonb value.",
            "`prefs || '{\"consent_version\": 2}'` adds the key at the top level and keeps the rest.",
            "Do not write `prefs || '{\"notifications\": {\"sms\": false}}'`: `||` is shallow and would drop `email`.",
          ],
          solution: `UPDATE customers
SET prefs = jsonb_set(prefs, '{notifications,sms}', 'false')
WHERE city = 'Pune';

UPDATE customers
SET prefs = prefs || '{"consent_version": 2}';`,
          explain: "`jsonb_set` walks the path and replaces only the leaf, so `email` survives. `||` merges top-level keys, which is right for adding `consent_version` but wrong for nested edits because it replaces whole sub-objects. Both statements rewrite the entire row; with large documents updated often, that write amplification is a sign the hot field deserves its own column.",
        },
      ],
      interview: [
        { q: "json vs jsonb: what is the difference and which do you use?", a: "json stores the original text and re-parses it on each access, preserving whitespace, key order and duplicate keys. jsonb stores a decomposed binary form: slightly slower to write, much faster to query, deduplicated keys, and it supports containment (@>, ?) and GIN indexes. Default to jsonb." },
        { q: "How do you index a JSONB column?", a: "A GIN index (USING gin (col), or jsonb_path_ops for a smaller index that supports only @>) accelerates containment and key-existence queries. For one frequently filtered key, a B-tree expression index on ((col ->> 'status')) is smaller and supports equality, ranges and sorting." },
        { q: "When should a field not live inside JSONB?", a: "When it is queried, joined, aggregated or constrained routinely: amounts, statuses, foreign keys. Columns give types, NOT NULL/CHECK/FK constraints and real planner statistics; inside JSONB those are lost, estimates are poor, and every update rewrites the whole document. JSONB suits genuinely schemaless data such as webhook payloads and settings." },
      ],
    },
  ],
};

export default level;
