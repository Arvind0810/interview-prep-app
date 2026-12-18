// PostgreSQL & SQL · Level 1 — Basics. Schema: see src/data/practice/index.js.
const level = {
  id: "sql-basics",
  title: "Basics",
  summary: "Querying, filtering, NULLs, aggregates, table design and changing data.",
  lessons: [
    {
      id: "select-filter-sort",
      title: "SELECT, WHERE & ORDER BY",
      summary: "Read rows, keep the ones you want, and put them in a guaranteed order.",
      minutes: 20,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS customers CASCADE;

CREATE TABLE customers (
  id         int PRIMARY KEY,
  name       text NOT NULL,
  city       text NOT NULL,
  plan       text NOT NULL,
  balance    numeric(12,2) NOT NULL,
  joined_on  date NOT NULL,
  referrer   int
);

INSERT INTO customers (id, name, city, plan, balance, joined_on, referrer) VALUES
  (1, 'Asha Rao',   'Mumbai',    'premium', 125000.00, '2023-01-15', NULL),
  (2, 'Ravi Kumar', 'Pune',      'basic',     8200.50, '2023-03-02', 1),
  (3, 'Meera Iyer', 'Bengaluru', 'premium',  56000.00, '2023-06-21', 1),
  (4, 'Kabir Shah', 'Mumbai',    'basic',      450.00, '2024-01-09', NULL),
  (5, 'Zoya Khan',  'Delhi',     'gold',     99000.75, '2024-02-14', 3),
  (6, 'Dev Patel',  'Pune',      'gold',     23000.00, '2024-05-30', NULL),
  (7, 'Isha Menon', 'Bengaluru', 'basic',     1200.00, '2024-08-11', 2),
  (8, 'Arjun Nair', 'Mumbai',    'premium',  78000.00, '2025-01-03', 5);`,
      theory: [
        { type: "p", text: "A query describes the rows you want, not how to fetch them. PostgreSQL's planner decides how. The clauses are written in one order but logically evaluated in another: `FROM` → `WHERE` → `SELECT` → `ORDER BY` → `LIMIT`. That is why you cannot use a column alias from `SELECT` inside `WHERE`." },
        { type: "code", label: "the shape of every read", code: "SELECT name, balance          -- which columns (expressions are fine too)\nFROM customers                -- which table\nWHERE city = 'Mumbai'         -- which rows\nORDER BY balance DESC         -- in what order\nLIMIT 10;                     -- how many" },
        { type: "h", text: "Filtering" },
        { type: "list", items: [
          "Comparison: `=`, `<>`, `<`, `>=`. Strings use single quotes; double quotes are for identifiers.",
          "Combine with `AND` / `OR`, and use parentheses when mixing them: `AND` binds tighter than `OR`.",
          "`IN ('premium', 'gold')` is shorthand for several `OR`s; `BETWEEN a AND b` is inclusive on both ends.",
          "`LIKE 'A%'` matches a prefix (`_` matches one character); `ILIKE` is the case-insensitive version.",
        ] },
        { type: "warn", text: "Without `ORDER BY`, row order is undefined, even if it looks stable today. It can change after an update, a vacuum or a new plan. Any query whose order matters (pagination, top-N, tests) must say `ORDER BY`." },
        { type: "h", text: "Sorting and limiting" },
        { type: "p", text: "`ORDER BY a DESC, b` sorts by `a` descending, then breaks ties by `b`. Add a unique column (usually the primary key) as the last tiebreaker whenever you paginate, or rows can repeat or vanish between pages. `LIMIT n OFFSET m` skips `m` rows; it is fine for small offsets but gets slow on deep pages (Level 4 shows keyset pagination)." },
        { type: "tip", text: "Avoid `SELECT *` in application code: it ships columns you do not need, breaks when columns are added in a different order, and can prevent index-only scans. It is fine for exploring in psql." },
      ],
      example: {
        title: "Mumbai customers, richest first",
        code: `SELECT name, city, balance
FROM customers
WHERE city = 'Mumbai'
ORDER BY balance DESC;`,
        output: `    name    |  city  |  balance
------------+--------+-----------
 Asha Rao   | Mumbai | 125000.00
 Arjun Nair | Mumbai |  78000.00
 Kabir Shah | Mumbai |    450.00
(3 rows)`,
        notes: [
          "Run it with `-X -q`: `-X` ignores your `~/.psqlrc` so the output looks exactly like this, and `-q` hides chatter.",
          "Numeric columns are right-aligned and text is left-aligned; that is psql's formatting, not the data.",
        ],
      },
      challenges: [
        {
          id: "names-sorted",
          title: "List customers alphabetically",
          task: "Return every customer's `name` and `city`, sorted by name A→Z.",
          starter: `SELECT *
FROM customers;
-- TODO: only name and city, sorted by name`,
          expected: `    name    |   city
------------+-----------
 Arjun Nair | Mumbai
 Asha Rao   | Mumbai
 Dev Patel  | Pune
 Isha Menon | Bengaluru
 Kabir Shah | Mumbai
 Meera Iyer | Bengaluru
 Ravi Kumar | Pune
 Zoya Khan  | Delhi
(8 rows)`,
          hints: [
            "Replace `*` with the two column names.",
            "Add `ORDER BY name`. Ascending is the default.",
          ],
          solution: `SELECT name, city
FROM customers
ORDER BY name;`,
          explain: "Listing columns explicitly controls both which columns come back and their order. `ORDER BY name` sorts using the column's collation, so the result is deterministic.",
        },
        {
          id: "premium-and-gold",
          title: "High-value premium and gold customers",
          task: "Find customers on the `premium` or `gold` plan with a balance above 50,000. Return `name`, `plan`, `balance`, largest balance first.",
          starter: `SELECT name, plan, balance
FROM customers
WHERE plan = 'premium'
ORDER BY balance DESC;
-- TODO: include gold, and only balances above 50000`,
          expected: `    name    |  plan   |  balance
------------+---------+-----------
 Asha Rao   | premium | 125000.00
 Zoya Khan  | gold    |  99000.75
 Arjun Nair | premium |  78000.00
 Meera Iyer | premium |  56000.00
(4 rows)`,
          hints: [
            "`plan IN ('premium', 'gold')` covers both plans.",
            "Combine conditions with `AND`. If you write `plan = 'premium' OR plan = 'gold' AND balance > 50000`, precedence will bite you; wrap the `OR` in parentheses.",
          ],
          solution: `SELECT name, plan, balance
FROM customers
WHERE plan IN ('premium', 'gold')
  AND balance > 50000
ORDER BY balance DESC;`,
          explain: "`IN` keeps the plan test as one unit, so the `AND` applies to both plans. With bare `OR`s, `AND` binds first and the query would return every premium customer regardless of balance, a classic bug.",
        },
        {
          id: "recent-joiners",
          title: "The three most recent joiners since 2024",
          task: "Return `name` and `joined_on` for the 3 customers who joined most recently, considering only those who joined on or after 1 January 2024.",
          starter: `SELECT name, joined_on
FROM customers
ORDER BY joined_on;
-- TODO: filter from 2024-01-01, newest first, top 3`,
          expected: `    name    | joined_on
------------+------------
 Arjun Nair | 2025-01-03
 Isha Menon | 2024-08-11
 Dev Patel  | 2024-05-30
(3 rows)`,
          hints: [
            "Dates compare naturally: `joined_on >= '2024-01-01'`. The string literal is cast to `date`.",
            "Newest first is `ORDER BY joined_on DESC`; then `LIMIT 3`.",
          ],
          solution: `SELECT name, joined_on
FROM customers
WHERE joined_on >= '2024-01-01'
ORDER BY joined_on DESC
LIMIT 3;`,
          explain: "`WHERE` runs before `ORDER BY` and `LIMIT`, so the limit picks the top 3 of the filtered rows. `LIMIT` without `ORDER BY` would return an arbitrary 3.",
        },
      ],
      interview: [
        { q: "In what order are the clauses of a SELECT evaluated?", a: "Logically: FROM (and JOINs), WHERE, GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY, LIMIT/OFFSET. That is why a SELECT alias can be used in ORDER BY but not in WHERE." },
        { q: "Why is a query without ORDER BY not guaranteed to return rows in insertion order?", a: "Tables are unordered sets. Postgres returns rows in whatever order the chosen plan produces them, which depends on physical layout, updates (MVCC writes new row versions elsewhere), parallel workers and the plan itself." },
      ],
    },
    {
      id: "null-semantics",
      title: "NULL & Three-Valued Logic",
      summary: "NULL means unknown: how it flows through comparisons, functions, sorting and aggregates.",
      minutes: 25,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS customers CASCADE;

CREATE TABLE customers (
  id            int PRIMARY KEY,
  name          text NOT NULL,
  city          text NOT NULL,
  phone         text,
  email         text,
  referrer      int,
  risk_score    int,
  credit_limit  numeric(12,2)
);

INSERT INTO customers (id, name, city, phone, email, referrer, risk_score, credit_limit) VALUES
  (1, 'Asha Rao',   'Mumbai',    '98200 11111', 'asha@example.in',  NULL, 720, 200000.00),
  (2, 'Ravi Kumar', 'Pune',      NULL,          'ravi@example.in',  1,    650, NULL),
  (3, 'Meera Iyer', 'Bengaluru', '98450 22222', '',                 1,    NULL, 150000.00),
  (4, 'Kabir Shah', 'Mumbai',    NULL,          NULL,               NULL, 580,  25000.00),
  (5, 'Zoya Khan',  'Delhi',     '98110 33333', 'zoya@example.in',  3,    NULL, NULL),
  (6, 'Dev Patel',  'Pune',      '98220 44444', '',                 NULL, 810, 300000.00),
  (7, 'Isha Menon', 'Bengaluru', NULL,          'isha@example.in',  2,    690,  50000.00),
  (8, 'Arjun Nair', 'Mumbai',    '98200 55555', 'arjun@example.in', 5,    NULL,  75000.00);`,
      theory: [
        { type: "p", text: "`NULL` is not a value; it is the absence of one: **unknown** or **not applicable**. Any ordinary comparison with an unknown is itself unknown, so SQL uses three-valued logic: `true`, `false` and `null` (unknown). `WHERE` keeps a row only when its condition is `true`; `false` and `null` are both thrown away." },
        { type: "code", label: "three-valued logic at a glance", code: "SELECT NULL = NULL;              -- null  (not true!)\nSELECT NULL <> 1;                -- null\nSELECT NULL IS NULL;             -- true\nSELECT NULL IS DISTINCT FROM 1;  -- true  (null-safe <>)\nSELECT true OR NULL;             -- true  (already decided)\nSELECT false AND NULL;           -- false (already decided)\nSELECT 100 + NULL;               -- null  (arithmetic propagates)" },
        { type: "h", text: "Testing for NULL" },
        { type: "list", items: [
          "Use `col IS NULL` / `col IS NOT NULL`. `col = NULL` is always unknown and matches nothing.",
          "`a IS DISTINCT FROM b` is a null-safe `<>`: two NULLs are not distinct, NULL and 1 are. `IS NOT DISTINCT FROM` is the null-safe `=`.",
          "`NOT (unknown)` is still unknown, so `WHERE NOT (referrer = 1)` also drops the NULL rows.",
        ] },
        { type: "warn", text: "`WHERE referrer <> 1` silently skips every row whose `referrer` is NULL. When the question is \"everyone except X\", ask whether the unknowns belong in the answer; usually they do, and you want `IS DISTINCT FROM`." },
        { type: "h", text: "Replacing NULLs" },
        { type: "p", text: "`COALESCE(a, b, c)` returns the first non-NULL argument: perfect for defaults and fallbacks. `NULLIF(a, b)` does the opposite: it returns NULL when `a = b`, otherwise `a`. Together they clean dirty data: `COALESCE(NULLIF(email, ''), 'no email')` treats empty strings like missing values. `NULLIF` is also the standard guard against division by zero: `total / NULLIF(count, 0)`." },
        { type: "h", text: "Sorting and aggregating" },
        { type: "p", text: "In PostgreSQL NULLs sort as if larger than every value: **last** in ascending order and **first** in descending order. Override it with `NULLS FIRST` / `NULLS LAST`. Aggregates skip NULLs: `count(col)` counts non-NULL values while `count(*)` counts rows, and `avg(col)` divides by the non-NULL count, which is not the same as treating missing values as 0." },
        { type: "tip", text: "Interviewers love `SELECT count(*), count(phone) FROM customers`: the gap between the two is exactly the number of NULL phones. And `sum` over zero rows (or only NULLs) is NULL, not 0; wrap it in `COALESCE(sum(x), 0)` when a number is required." },
      ],
      example: {
        title: "What a comparison with NULL really returns",
        code: `SELECT name,
       referrer,
       referrer = 1                    AS eq_1,
       referrer <> 1                   AS ne_1,
       referrer IS DISTINCT FROM 1     AS distinct_from_1
FROM customers
ORDER BY id;`,
        output: `    name    | referrer | eq_1 | ne_1 | distinct_from_1
------------+----------+------+------+-----------------
 Asha Rao   |          |      |      | t
 Ravi Kumar |        1 | t    | f    | f
 Meera Iyer |        1 | t    | f    | f
 Kabir Shah |          |      |      | t
 Zoya Khan  |        3 | f    | t    | t
 Dev Patel  |          |      |      | t
 Isha Menon |        2 | f    | t    | t
 Arjun Nair |        5 | f    | t    | t
(8 rows)`,
        notes: [
          "psql prints NULL as an empty cell, so the blanks in `eq_1` and `ne_1` are unknowns, not `false`.",
          "`IS DISTINCT FROM` never returns NULL: it is always `t` or `f`.",
        ],
      },
      challenges: [
        {
          id: "no-phone",
          title: "Customers we cannot call",
          task: "List the `name` and `city` of customers with no phone number, sorted by name.",
          starter: `SELECT name, city
FROM customers
WHERE phone = NULL
ORDER BY name;
-- returns nothing: why?`,
          expected: `    name    |   city
------------+-----------
 Isha Menon | Bengaluru
 Kabir Shah | Mumbai
 Ravi Kumar | Pune
(3 rows)`,
          hints: [
            "`phone = NULL` is unknown for every row, so `WHERE` keeps none of them.",
            "Use the `IS NULL` predicate instead.",
          ],
          solution: `SELECT name, city
FROM customers
WHERE phone IS NULL
ORDER BY name;`,
          explain: "`IS NULL` is a predicate that returns `true` or `false`, never unknown, so it can actually match rows. `= NULL` is a comparison with an unknown, which is always unknown.",
        },
        {
          id: "not-referred-by-asha",
          title: "Everyone Asha did not refer",
          task: "Asha Rao is customer 1. Return the `name` and `referrer` of every customer **not** referred by her, including those referred by nobody. Sort by name.",
          starter: `SELECT name, referrer
FROM customers
WHERE referrer <> 1
ORDER BY name;
-- TODO: customers with no referrer are missing`,
          expected: `    name    | referrer
------------+----------
 Arjun Nair |        5
 Asha Rao   |
 Dev Patel  |
 Isha Menon |        2
 Kabir Shah |
 Zoya Khan  |        3
(6 rows)`,
          hints: [
            "Which rows disappear? Look at the ones whose `referrer` is NULL.",
            "You could write `referrer <> 1 OR referrer IS NULL`, but there is a single operator for this.",
            "`referrer IS DISTINCT FROM 1`.",
          ],
          solution: `SELECT name, referrer
FROM customers
WHERE referrer IS DISTINCT FROM 1
ORDER BY name;`,
          explain: "`IS DISTINCT FROM` treats NULL as a comparable value, so `NULL IS DISTINCT FROM 1` is `true` and the unreferred customers come back. It is the same as `(referrer <> 1 OR referrer IS NULL)`, just harder to get wrong.",
        },
        {
          id: "contact-card",
          title: "Best contact and credit limit",
          task: "For every customer return `name`, `contact` (their phone, else their email, else the text `no contact`; an empty email counts as missing) and `credit_limit`. Order by `credit_limit` from highest to lowest with customers who have no limit at the **end**, then by name.",
          starter: `SELECT name,
       COALESCE(phone, email) AS contact,
       credit_limit
FROM customers
ORDER BY credit_limit DESC;
-- TODO: treat '' as missing, add a final fallback, put NULL limits last`,
          expected: `    name    |     contact     | credit_limit
------------+-----------------+--------------
 Dev Patel  | 98220 44444     |    300000.00
 Asha Rao   | 98200 11111     |    200000.00
 Meera Iyer | 98450 22222     |    150000.00
 Arjun Nair | 98200 55555     |     75000.00
 Isha Menon | isha@example.in |     50000.00
 Kabir Shah | no contact      |     25000.00
 Ravi Kumar | ravi@example.in |
 Zoya Khan  | 98110 33333     |
(8 rows)`,
          hints: [
            "`NULLIF(email, '')` turns the empty strings into NULL so `COALESCE` skips them.",
            "`COALESCE` accepts any number of arguments: add `'no contact'` as the last one.",
            "In descending order NULLs come first by default; add `NULLS LAST`, then `, name` to break ties.",
          ],
          solution: `SELECT name,
       COALESCE(phone, NULLIF(email, ''), 'no contact') AS contact,
       credit_limit
FROM customers
ORDER BY credit_limit DESC NULLS LAST, name;`,
          explain: "`COALESCE` walks its arguments left to right and returns the first non-NULL one, while `NULLIF` converts the sentinel `''` into a real NULL first. Postgres treats NULL as larger than any value, so `DESC` would list Ravi and Zoya first without `NULLS LAST`.",
        },
        {
          id: "risk-report",
          title: "A risk-score data-quality report",
          task: "In one row, return: `customers` (all rows), `scored` (customers with a `risk_score`), `avg_known` (average of the known scores) and `avg_as_zero` (average if missing scores counted as 0). Round both averages to 1 decimal place.",
          starter: `SELECT count(*) AS customers,
       count(*) AS scored,
       avg(risk_score) AS avg_known,
       avg(risk_score) AS avg_as_zero
FROM customers;
-- TODO: fix scored and avg_as_zero, round the averages`,
          expected: ` customers | scored | avg_known | avg_as_zero
-----------+--------+-----------+-------------
         8 |      5 |     690.0 |       431.3
(1 row)`,
          hints: [
            "`count(risk_score)` counts only the non-NULL scores.",
            "To make missing scores count as 0, replace them before averaging: `avg(COALESCE(risk_score, 0))`.",
            "`round(x, 1)` works on `numeric`; `avg` of an `int` column already returns `numeric`.",
          ],
          solution: `SELECT count(*)                              AS customers,
       count(risk_score)                     AS scored,
       round(avg(risk_score), 1)             AS avg_known,
       round(avg(COALESCE(risk_score, 0)), 1) AS avg_as_zero
FROM customers;`,
          explain: "Aggregates ignore NULLs: `avg(risk_score)` is the sum of 5 known scores divided by 5, while `avg(COALESCE(risk_score, 0))` divides by all 8 rows. Neither is wrong; they answer different questions, and a report should say which one it shows.",
        },
      ],
      interview: [
        { q: "Why does `WHERE x = NULL` return no rows?", a: "Any comparison with NULL yields unknown, and WHERE keeps only rows where the condition is true. Use `x IS NULL`, or `IS NOT DISTINCT FROM` for a null-safe equality between two expressions." },
        { q: "What is the difference between count(*), count(col) and count(DISTINCT col)?", a: "count(*) counts rows; count(col) counts rows where col is not NULL; count(DISTINCT col) counts distinct non-NULL values. All aggregates except count(*) skip NULLs." },
        { q: "Where do NULLs sort in PostgreSQL?", a: "They behave as larger than any value: last with ASC, first with DESC. Use NULLS FIRST / NULLS LAST to control it, and note an index must be built with the same NULLS ordering to serve such a sort without a separate step." },
      ],
    },
    {
      id: "aggregates-group-by",
      title: "Aggregates, GROUP BY & HAVING",
      summary: "Collapse rows into totals per group, filter groups, and build several metrics in one pass.",
      minutes: 30,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS transactions CASCADE;

CREATE TABLE transactions (
  id        int PRIMARY KEY,
  customer  text NOT NULL,
  city      text NOT NULL,
  category  text NOT NULL,
  kind      text NOT NULL,          -- 'debit' or 'credit'
  status    text NOT NULL,          -- 'success' or 'failed'
  amount    numeric(12,2) NOT NULL,
  txn_date  date NOT NULL
);

INSERT INTO transactions (id, customer, city, category, kind, status, amount, txn_date) VALUES
  ( 1, 'Asha Rao',   'Mumbai',    'groceries', 'debit',  'success',   2450.00, '2025-01-03'),
  ( 2, 'Asha Rao',   'Mumbai',    'salary',    'credit', 'success', 185000.00, '2025-01-01'),
  ( 3, 'Asha Rao',   'Mumbai',    'travel',    'debit',  'success',  18500.00, '2025-01-19'),
  ( 4, 'Asha Rao',   'Mumbai',    'dining',    'debit',  'failed',    3200.00, '2025-02-02'),
  ( 5, 'Asha Rao',   'Mumbai',    'dining',    'debit',  'success',   3200.00, '2025-02-02'),
  ( 6, 'Ravi Kumar', 'Pune',      'groceries', 'debit',  'success',   1820.50, '2025-01-07'),
  ( 7, 'Ravi Kumar', 'Pune',      'salary',    'credit', 'success',  62000.00, '2025-01-01'),
  ( 8, 'Ravi Kumar', 'Pune',      'utilities', 'debit',  'success',   2340.00, '2025-02-10'),
  ( 9, 'Ravi Kumar', 'Pune',      'travel',    'debit',  'failed',    7600.00, '2025-03-05'),
  (10, 'Meera Iyer', 'Bengaluru', 'shopping',  'debit',  'success',  12999.00, '2025-01-25'),
  (11, 'Meera Iyer', 'Bengaluru', 'salary',    'credit', 'success', 140000.00, '2025-02-01'),
  (12, 'Meera Iyer', 'Bengaluru', 'shopping',  'debit',  'success',   4599.00, '2025-02-14'),
  (13, 'Meera Iyer', 'Bengaluru', 'dining',    'debit',  'success',   2150.00, '2025-03-08'),
  (14, 'Zoya Khan',  'Delhi',     'travel',    'debit',  'success',  24500.00, '2025-02-20'),
  (15, 'Zoya Khan',  'Delhi',     'refund',    'credit', 'success',   1200.00, '2025-03-01'),
  (16, 'Zoya Khan',  'Delhi',     'groceries', 'debit',  'failed',     980.00, '2025-03-03'),
  (17, 'Zoya Khan',  'Delhi',     'groceries', 'debit',  'success',    980.00, '2025-03-03'),
  (18, 'Dev Patel',  'Pune',      'utilities', 'debit',  'success',   3100.00, '2025-01-12'),
  (19, 'Dev Patel',  'Pune',      'shopping',  'debit',  'success',   8750.00, '2025-03-15'),
  (20, 'Dev Patel',  'Pune',      'salary',    'credit', 'success',  95000.00, '2025-03-01');`,
      theory: [
        { type: "p", text: "Aggregate functions turn many rows into one value: `count`, `sum`, `avg`, `min`, `max`. Without `GROUP BY` the whole filtered table is one group; with `GROUP BY city` you get one output row per distinct city. Every column in `SELECT` must either be in `GROUP BY` or be wrapped in an aggregate (Postgres allows other columns only when you group by the table's primary key)." },
        { type: "code", label: "the full pipeline", code: "SELECT city, count(*) AS txns, sum(amount) AS total\nFROM transactions\nWHERE status = 'success'        -- 1. filter rows\nGROUP BY city                   -- 2. form groups\nHAVING sum(amount) > 50000      -- 3. filter groups\nORDER BY total DESC;            -- 4. sort the groups" },
        { type: "h", text: "WHERE vs HAVING" },
        { type: "p", text: "`WHERE` runs before grouping and sees individual rows, so it cannot reference aggregates. `HAVING` runs after grouping and filters whole groups by their aggregates. Put every condition that does not need an aggregate in `WHERE`: it throws rows away earlier and is cheaper." },
        { type: "h", text: "Conditional aggregates with FILTER" },
        { type: "p", text: "`sum(amount) FILTER (WHERE kind = 'debit')` aggregates only the rows that match, so one scan can produce several metrics side by side: debits, credits, failure counts. It is the standard (and more readable) form of `sum(CASE WHEN kind = 'debit' THEN amount END)`." },
        { type: "list", items: [
          "`string_agg(category, ', ' ORDER BY category)` concatenates text; `array_agg(x ORDER BY x)` builds an array. The `ORDER BY` goes inside the call.",
          "`count(DISTINCT category)` and `string_agg(DISTINCT category, ', ' ORDER BY category)` deduplicate first; with `DISTINCT`, the `ORDER BY` must use the aggregated expression.",
          "`round(numeric, 2)` rounds half away from zero. `avg` of `int`/`numeric` returns `numeric`, so it rounds cleanly; cast floats with `::numeric` before rounding.",
        ] },
        { type: "warn", text: "Integer division truncates: `count(*) FILTER (...) / count(*)` is `0` for any ratio under 1. Write `100.0 * ... / count(*)` (or cast to numeric) to get a percentage." },
        { type: "tip", text: "Grouping by a date bucket is the bread and butter of reporting: `date_trunc('month', txn_date)` keeps a sortable date, `to_char(txn_date, 'YYYY-MM')` gives a label that also sorts correctly." },
      ],
      example: {
        title: "Successful spending per category",
        code: `SELECT category,
       count(*)              AS txns,
       sum(amount)           AS total,
       round(avg(amount), 2) AS avg_amount,
       max(amount)           AS largest
FROM transactions
WHERE kind = 'debit' AND status = 'success'
GROUP BY category
ORDER BY total DESC;`,
        output: ` category  | txns |  total   | avg_amount | largest
-----------+------+----------+------------+----------
 travel    |    2 | 43000.00 |   21500.00 | 24500.00
 shopping  |    3 | 26348.00 |    8782.67 | 12999.00
 utilities |    2 |  5440.00 |    2720.00 |  3100.00
 dining    |    2 |  5350.00 |    2675.00 |  3200.00
 groceries |    3 |  5250.50 |    1750.17 |  2450.00
(5 rows)`,
        notes: [
          "`WHERE` removes credits and failed payments before the groups are formed.",
          "`ORDER BY total` can use the `SELECT` alias because ordering happens after `SELECT`.",
        ],
      },
      challenges: [
        {
          id: "city-volume",
          title: "Transaction volume per city",
          task: "For every city return `city`, `txns` (number of transactions of any kind or status) and `volume` (sum of their amounts), sorted by city.",
          starter: `SELECT city, amount
FROM transactions
ORDER BY city;
-- TODO: one row per city`,
          expected: `   city    | txns |  volume
-----------+------+-----------
 Bengaluru |    4 | 159748.00
 Delhi     |    4 |  27660.00
 Mumbai    |    5 | 212350.00
 Pune      |    7 | 180610.50
(4 rows)`,
          hints: [
            "Add `GROUP BY city` and replace `amount` with aggregates.",
            "`count(*) AS txns, sum(amount) AS volume`.",
          ],
          solution: `SELECT city, count(*) AS txns, sum(amount) AS volume
FROM transactions
GROUP BY city
ORDER BY city;`,
          explain: "`GROUP BY city` makes one bucket per distinct city; `count(*)` and `sum(amount)` are evaluated inside each bucket. `city` may appear in `SELECT` because it is the grouping key.",
        },
        {
          id: "big-spenders",
          title: "Customers who spent more than ₹10,000",
          task: "Return `customer` and `spent` (total of their **successful debits**) for customers whose spent total is above 10,000, largest first.",
          starter: `SELECT customer, sum(amount) AS spent
FROM transactions
GROUP BY customer
ORDER BY spent DESC;
-- TODO: only successful debits, only totals above 10000`,
          expected: `  customer  |  spent
------------+----------
 Zoya Khan  | 25480.00
 Asha Rao   | 24150.00
 Meera Iyer | 19748.00
 Dev Patel  | 11850.00
(4 rows)`,
          hints: [
            "Restricting to successful debits is a row-level condition: it belongs in `WHERE`.",
            "The 10,000 threshold is about the group's sum, so it belongs in `HAVING`.",
            "You cannot write `HAVING spent > 10000` in Postgres; repeat the aggregate: `HAVING sum(amount) > 10000`.",
          ],
          solution: `SELECT customer, sum(amount) AS spent
FROM transactions
WHERE kind = 'debit' AND status = 'success'
GROUP BY customer
HAVING sum(amount) > 10000
ORDER BY spent DESC;`,
          explain: "`WHERE` drops credits and failures row by row before grouping; `HAVING` then drops whole groups whose total is too small. Ravi's successful debits sum to 4,160.50 so he disappears; without the `WHERE`, salaries would make everyone a big spender.",
        },
        {
          id: "customer-ledger",
          title: "A ledger summary in one pass",
          task: "For every customer return `customer`, `debits` (sum of successful debits), `credits` (sum of successful credits) and `failed` (number of failed transactions). Sort by customer.",
          starter: `SELECT customer,
       sum(amount) AS debits,
       sum(amount) AS credits,
       count(*)    AS failed
FROM transactions
GROUP BY customer
ORDER BY customer;
-- TODO: each metric needs its own condition`,
          expected: `  customer  |  debits  |  credits  | failed
------------+----------+-----------+--------
 Asha Rao   | 24150.00 | 185000.00 |      1
 Dev Patel  | 11850.00 |  95000.00 |      0
 Meera Iyer | 19748.00 | 140000.00 |      0
 Ravi Kumar |  4160.50 |  62000.00 |      1
 Zoya Khan  | 25480.00 |   1200.00 |      1
(5 rows)`,
          hints: [
            "You cannot use `WHERE` here: each column needs a different subset of rows.",
            "Attach a condition to each aggregate: `sum(amount) FILTER (WHERE kind = 'debit' AND status = 'success')`.",
            "`count(*) FILTER (WHERE status = 'failed')` returns 0 (not NULL) for customers with no failures.",
          ],
          solution: `SELECT customer,
       sum(amount) FILTER (WHERE kind = 'debit'  AND status = 'success') AS debits,
       sum(amount) FILTER (WHERE kind = 'credit' AND status = 'success') AS credits,
       count(*)    FILTER (WHERE status = 'failed')                      AS failed
FROM transactions
GROUP BY customer
ORDER BY customer;`,
          explain: "`FILTER` scopes each aggregate to its own rows, so three metrics come out of one scan of the table instead of three queries. Note the asymmetry for empty groups: `count` returns 0, while `sum` would return NULL.",
        },
        {
          id: "monthly-report",
          title: "Monthly operations report",
          task: "Per calendar month return `month` (as `YYYY-MM`), `txns` (all transactions), `success_pct` (percentage of successful transactions, 1 decimal place) and `debit_categories` (the distinct categories of debit transactions that month, alphabetical, comma-separated with `, `). Sort by month.",
          starter: `SELECT to_char(txn_date, 'YYYY-MM') AS month,
       count(*) AS txns,
       count(*) FILTER (WHERE status = 'success') / count(*) AS success_pct,
       string_agg(category, ', ') AS debit_categories
FROM transactions
GROUP BY 1
ORDER BY 1;
-- TODO: fix the percentage; distinct, sorted, debit-only categories`,
          expected: `  month  | txns | success_pct |            debit_categories
---------+------+-------------+----------------------------------------
 2025-01 |    7 |       100.0 | groceries, shopping, travel, utilities
 2025-02 |    6 |        83.3 | dining, shopping, travel, utilities
 2025-03 |    7 |        71.4 | dining, groceries, shopping, travel
(3 rows)`,
          hints: [
            "The starter's percentage is integer division: multiply by `100.0` first, then `round(..., 1)`.",
            "`string_agg(DISTINCT category, ', ' ORDER BY category)` deduplicates and sorts.",
            "Restrict the list to debits by adding `FILTER (WHERE kind = 'debit')` after the `string_agg(...)` call.",
          ],
          solution: `SELECT to_char(txn_date, 'YYYY-MM') AS month,
       count(*) AS txns,
       round(100.0 * count(*) FILTER (WHERE status = 'success') / count(*), 1) AS success_pct,
       string_agg(DISTINCT category, ', ' ORDER BY category) FILTER (WHERE kind = 'debit') AS debit_categories
FROM transactions
GROUP BY to_char(txn_date, 'YYYY-MM')
ORDER BY month;`,
          explain: "`100.0 * ...` promotes the arithmetic to `numeric` before dividing, avoiding integer truncation. `DISTINCT` and `ORDER BY` inside `string_agg` give a stable, duplicate-free list, and `FILTER` keeps salaries and refunds out of it while `txns` still counts every row.",
        },
      ],
      interview: [
        { q: "What is the difference between WHERE and HAVING?", a: "WHERE filters individual rows before grouping and cannot use aggregates; HAVING filters groups after aggregation. Conditions that do not need an aggregate belong in WHERE because it discards rows earlier." },
        { q: "How do you compute several conditional totals in a single query?", a: "Conditional aggregation: `sum(amount) FILTER (WHERE ...)` per metric (or the portable `sum(CASE WHEN ... THEN amount END)`). One scan, one row per group, instead of several queries or self-joins." },
        { q: "Why might `count(*) FILTER (WHERE ok) / count(*)` return 0?", a: "Both operands are bigint, so the division is integer division and truncates. Multiply by 100.0 or cast one side to numeric first." },
      ],
    },
    {
      id: "ddl-constraints",
      title: "Tables, Types & Constraints",
      summary: "Pick the right types, then let the database reject bad data with keys and constraints.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS cards CASCADE;
DROP TABLE IF EXISTS wallets CASCADE;
DROP TABLE IF EXISTS payouts CASCADE;
DROP TABLE IF EXISTS merchants CASCADE;

CREATE TABLE merchants (
  id       int PRIMARY KEY,
  name     text NOT NULL,
  city     text,
  mdr_pct  numeric(4,2)
);

INSERT INTO merchants (id, name, city, mdr_pct) VALUES
  (1, 'Chai Point',  'Bengaluru', 1.50),
  (2, 'Kirana Mart', NULL,        0.80),
  (3, 'Swift Cabs',  'Mumbai',    2.00),
  (4, 'BookNook',    NULL,        1.20);`,
      theory: [
        { type: "p", text: "A table definition is a contract. Types decide what can be stored and how it compares; constraints decide which rows are allowed at all. Every rule enforced by the database holds for every client, script and future bug, which is why interviewers expect constraints rather than \"we validate it in the service\"." },
        { type: "h", text: "Choosing types" },
        { type: "list", items: [
          "`int` (4 bytes, ±2.1 billion) vs `bigint` (8 bytes): use `bigint` for ids of tables that grow without bound, such as transactions and events.",
          "Money is `numeric(12,2)`: exact decimal arithmetic. `real`/`double precision` are binary floats and cannot represent 0.10 exactly.",
          "`text` is the default string type in Postgres; `varchar(n)` is the same storage plus a length check. Prefer `text` with a `CHECK` when a limit is a real business rule.",
          "`date` for calendar days, `timestamptz` for instants (stored as UTC, shown in the session time zone). Plain `timestamp` has no zone and is rarely what you want.",
          "`boolean` is `true` / `false` / NULL; add `NOT NULL` if \"unknown\" makes no sense.",
        ] },
        { type: "code", label: "a well-constrained table", code: "CREATE TABLE cards (\n  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  card_last4  char(4) NOT NULL CHECK (card_last4 ~ '^[0-9]{4}$'),\n  holder      text NOT NULL,\n  network     text NOT NULL CHECK (network IN ('visa', 'mastercard', 'rupay')),\n  daily_limit numeric(12,2) NOT NULL DEFAULT 50000 CHECK (daily_limit > 0),\n  is_blocked  boolean NOT NULL DEFAULT false,\n  issued_at   timestamptz NOT NULL DEFAULT now(),\n  UNIQUE (holder, card_last4)\n);" },
        { type: "h", text: "Keys and constraints" },
        { type: "list", items: [
          "`PRIMARY KEY` = `UNIQUE` + `NOT NULL`, one per table, backed by a unique index.",
          "`GENERATED ALWAYS AS IDENTITY` is the modern, standard replacement for `serial`; `ALWAYS` rejects manual ids unless you say `OVERRIDING SYSTEM VALUE`.",
          "`UNIQUE` allows multiple NULLs by default (NULLs are not equal); PG15+ offers `UNIQUE NULLS NOT DISTINCT`.",
          "`CHECK (expr)` rejects a row when `expr` is **false**; a NULL result passes, so pair it with `NOT NULL` where needed.",
          "`DEFAULT` fills a column only when the `INSERT` omits it.",
        ] },
        { type: "h", text: "Changing tables" },
        { type: "p", text: "`ALTER TABLE` adds, drops and renames columns and constraints. Adding a constraint validates every existing row, so `SET NOT NULL` fails while any NULL remains: backfill first, then tighten. Adding a column with a constant `DEFAULT` is instant in modern Postgres (no table rewrite). Inspect a table in psql with `\\d merchants`." },
        { type: "warn", text: "`0.1::float8 + 0.2::float8 = 0.3` is **false**. Never store money in floating point; rounding errors accumulate across millions of transactions and reconciliation never balances." },
        { type: "tip", text: "Name important constraints (`CONSTRAINT payouts_amount_positive CHECK (amount > 0)`): the name appears in the error message your service logs, which makes violations easy to map to a 4xx response." },
      ],
      example: {
        title: "Defaults and identity doing the work",
        code: `CREATE TABLE cards (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  card_last4  char(4) NOT NULL CHECK (card_last4 ~ '^[0-9]{4}$'),
  holder      text NOT NULL,
  network     text NOT NULL CHECK (network IN ('visa', 'mastercard', 'rupay')),
  daily_limit numeric(12,2) NOT NULL DEFAULT 50000 CHECK (daily_limit > 0),
  is_blocked  boolean NOT NULL DEFAULT false
);

INSERT INTO cards (card_last4, holder, network) VALUES ('4821', 'Asha Rao', 'rupay');
INSERT INTO cards (card_last4, holder, network, daily_limit) VALUES ('9930', 'Ravi Kumar', 'visa', 20000);

SELECT id, card_last4, holder, network, daily_limit, is_blocked
FROM cards
ORDER BY id;`,
        output: ` id | card_last4 |   holder   | network | daily_limit | is_blocked
----+------------+------------+---------+-------------+------------
  1 | 4821       | Asha Rao   | rupay   |    50000.00 | f
  2 | 9930       | Ravi Kumar | visa    |    20000.00 | f
(2 rows)`,
        notes: [
          "The `INSERT`s never mention `id`, `is_blocked` or (in the first row) `daily_limit`: identity and defaults fill them in.",
          "Try inserting `network` `'amex'` or `card_last4` `'12a4'` and read the error: it names the violated constraint.",
        ],
      },
      challenges: [
        {
          id: "float-vs-numeric",
          title: "Why money is never a float",
          task: "Add `0.1` ten times (one per row of `generate_series(1, 10)`) as `float8` and as `numeric`. Return `float_sum`, `numeric_sum`, `float_is_1` and `numeric_is_1` (whether each sum equals 1).",
          starter: `SELECT sum(0.1::float8)     AS float_sum,
       sum(0.1::float8) = 1 AS float_is_1
FROM generate_series(1, 10);
-- TODO: add the numeric versions`,
          expected: `     float_sum      | numeric_sum | float_is_1 | numeric_is_1
--------------------+-------------+------------+--------------
 0.9999999999999999 |         1.0 | f          | t
(1 row)`,
          hints: [
            "A bare `0.1` literal is already `numeric`; `0.1::numeric` makes it explicit.",
            "Keep the column order from the task: both sums, then both comparisons.",
          ],
          solution: `SELECT sum(0.1::float8)      AS float_sum,
       sum(0.1::numeric)     AS numeric_sum,
       sum(0.1::float8) = 1  AS float_is_1,
       sum(0.1::numeric) = 1 AS numeric_is_1
FROM generate_series(1, 10);`,
          explain: "0.1 has no exact binary representation, so each float addition rounds and the errors add up to `0.9999999999999999`. `numeric` stores decimal digits exactly, so ten paise-sized steps make exactly 1. That is the whole argument for `numeric(12,2)` in a ledger.",
        },
        {
          id: "create-wallets",
          title: "Design the wallets table",
          task: "Create `wallets` with columns, in this order: `id` bigint identity (`GENERATED ALWAYS`) primary key; `owner_name` text, required; `currency` `char(3)`, required, default `'INR'`; `balance` `numeric(12,2)`, required, default `0`; `is_frozen` boolean, required, default `false`; `opened_at` timestamptz, required, default `now()`.",
          check: "verify",
          starter: `CREATE TABLE wallets (
  id          int PRIMARY KEY,
  owner_name  text,
  balance     float8
);
-- TODO: identity id, all columns, types, NOT NULLs and defaults`,
          verify: `SELECT a.attname                          AS column_name,
       format_type(a.atttypid, a.atttypmod) AS type,
       a.attnotnull                       AS not_null,
       a.attidentity                      AS identity,
       pg_get_expr(d.adbin, d.adrelid)    AS default_value
FROM pg_attribute a
LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
WHERE a.attrelid = 'wallets'::regclass AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY a.attnum;

SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'wallets'::regclass
ORDER BY conname;`,
          expected: ` column_name |           type           | not_null | identity | default_value
-------------+--------------------------+----------+----------+---------------
 id          | bigint                   | t        | a        |
 owner_name  | text                     | t        |          |
 currency    | character(3)             | t        |          | 'INR'::bpchar
 balance     | numeric(12,2)            | t        |          | 0
 is_frozen   | boolean                  | t        |          | false
 opened_at   | timestamp with time zone | t        |          | now()
(6 rows)

   conname    |    definition
--------------+------------------
 wallets_pkey | PRIMARY KEY (id)
(1 row)`,
          hints: [
            "The identity column is `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`.",
            "Each other column is `name type NOT NULL DEFAULT value`, e.g. `currency char(3) NOT NULL DEFAULT 'INR'`.",
            "Use `DEFAULT 0` (not `0.00`) and `DEFAULT now()` so the stored defaults match exactly.",
          ],
          solution: `CREATE TABLE wallets (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_name  text NOT NULL,
  currency    char(3) NOT NULL DEFAULT 'INR',
  balance     numeric(12,2) NOT NULL DEFAULT 0,
  is_frozen   boolean NOT NULL DEFAULT false,
  opened_at   timestamptz NOT NULL DEFAULT now()
);`,
          explain: "The verify query reads the catalog: `attidentity = 'a'` means `GENERATED ALWAYS`, `attnotnull` is the NOT NULL flag and `pg_attrdef` holds the defaults. Note that `now()` is stored as an expression and evaluated per insert, while `'INR'` is stored as a constant cast to `bpchar` (the internal name of `char(n)`).",
        },
        {
          id: "payout-rules",
          title: "Make bad payouts impossible",
          task: "Create `payouts`: `id` bigint identity primary key; `merchant_id` int, required; `reference` text, required and unique; `amount` `numeric(12,2)`, required, must be positive; `status` text, required, default `'pending'`, one of `pending` / `paid` / `failed`; `payout_date` date, required. The check tries five inserts and reports which ones the table rejects.",
          check: "verify",
          starter: `CREATE TABLE payouts (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  merchant_id  int,
  reference    text,
  amount       numeric(12,2),
  status       text,
  payout_date  date
);
-- TODO: NOT NULL, UNIQUE, CHECK and DEFAULT rules`,
          verify: `CREATE FUNCTION attempt(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE stmt;
  RETURN 'accepted';
EXCEPTION
  WHEN not_null_violation THEN RETURN 'rejected: not null';
  WHEN unique_violation   THEN RETURN 'rejected: unique';
  WHEN check_violation    THEN RETURN 'rejected: check';
END $$;

SELECT n, label, attempt(stmt) AS outcome
FROM (VALUES
  (1, 'valid payout',       $q$INSERT INTO payouts (merchant_id, reference, amount, payout_date) VALUES (1, 'PO-1001', 2500.00, '2025-04-01')$q$),
  (2, 'duplicate ref',      $q$INSERT INTO payouts (merchant_id, reference, amount, payout_date) VALUES (2, 'PO-1001', 900.00, '2025-04-01')$q$),
  (3, 'zero amount',        $q$INSERT INTO payouts (merchant_id, reference, amount, payout_date) VALUES (2, 'PO-1002', 0, '2025-04-01')$q$),
  (4, 'unknown status',     $q$INSERT INTO payouts (merchant_id, reference, amount, status, payout_date) VALUES (3, 'PO-1003', 100.00, 'done', '2025-04-01')$q$),
  (5, 'missing payout date', $q$INSERT INTO payouts (merchant_id, reference, amount) VALUES (3, 'PO-1004', 100.00)$q$)
) AS t(n, label, stmt)
ORDER BY n;

SELECT reference, amount, status FROM payouts ORDER BY reference;`,
          expected: ` n |        label        |      outcome
---+---------------------+--------------------
 1 | valid payout        | accepted
 2 | duplicate ref       | rejected: unique
 3 | zero amount         | rejected: check
 4 | unknown status      | rejected: check
 5 | missing payout date | rejected: not null
(5 rows)

 reference | amount  | status
-----------+---------+---------
 PO-1001   | 2500.00 | pending
(1 row)`,
          hints: [
            "Required means `NOT NULL`; unique means `UNIQUE` on `reference`.",
            "`amount numeric(12,2) NOT NULL CHECK (amount > 0)`.",
            "`status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed'))`.",
          ],
          solution: `CREATE TABLE payouts (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  merchant_id  int NOT NULL,
  reference    text NOT NULL UNIQUE,
  amount       numeric(12,2) NOT NULL CHECK (amount > 0),
  status       text NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'paid', 'failed')),
  payout_date  date NOT NULL
);`,
          explain: "Each rule maps to one constraint, and each bad insert trips exactly one of them. The duplicate-reference rule is what makes a payout API idempotent: a retried request with the same reference cannot create a second payout. The accepted row got `status = 'pending'` from the default.",
        },
        {
          id: "evolve-merchants",
          title: "Tighten an existing table",
          task: "`merchants` is live and has rows with a NULL `city`. Evolve it: set those cities to `'Unknown'` and make `city` required; add a check that `mdr_pct` is between 0 and 5; add `is_active` boolean, required, default `true`; add `gstin` text that must be unique when present.",
          check: "verify",
          starter: `ALTER TABLE merchants ADD COLUMN is_active boolean;
-- TODO: backfill city, then SET NOT NULL; the mdr check; default + NOT NULL on is_active; gstin`,
          verify: `SELECT a.attname                          AS column_name,
       format_type(a.atttypid, a.atttypmod) AS type,
       a.attnotnull                       AS not_null,
       pg_get_expr(d.adbin, d.adrelid)    AS default_value
FROM pg_attribute a
LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
WHERE a.attrelid = 'merchants'::regclass AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY a.attnum;

SELECT contype, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'merchants'::regclass
ORDER BY contype, definition;

SELECT id, name, city, is_active FROM merchants ORDER BY id;`,
          expected: ` column_name |     type     | not_null | default_value
-------------+--------------+----------+---------------
 id          | integer      | t        |
 name        | text         | t        |
 city        | text         | t        |
 mdr_pct     | numeric(4,2) | f        |
 is_active   | boolean      | t        | true
 gstin       | text         | f        |
(6 rows)

 contype |                            definition
---------+-------------------------------------------------------------------
 c       | CHECK (((mdr_pct >= (0)::numeric) AND (mdr_pct <= (5)::numeric)))
 p       | PRIMARY KEY (id)
 u       | UNIQUE (gstin)
(3 rows)

 id |    name     |   city    | is_active
----+-------------+-----------+-----------
  1 | Chai Point  | Bengaluru | t
  2 | Kirana Mart | Unknown   | t
  3 | Swift Cabs  | Mumbai    | t
  4 | BookNook    | Unknown   | t
(4 rows)`,
          hints: [
            "`ALTER TABLE merchants ALTER COLUMN city SET NOT NULL` fails while NULLs exist: run an `UPDATE ... WHERE city IS NULL` first.",
            "`ADD COLUMN is_active boolean NOT NULL DEFAULT true` fills existing rows with `true` in the same step.",
            "`ADD CHECK (mdr_pct BETWEEN 0 AND 5)` and `ADD COLUMN gstin text UNIQUE` (NULLs do not collide under `UNIQUE`).",
          ],
          solution: `UPDATE merchants SET city = 'Unknown' WHERE city IS NULL;

ALTER TABLE merchants
  ALTER COLUMN city SET NOT NULL,
  ADD CHECK (mdr_pct BETWEEN 0 AND 5),
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN gstin text UNIQUE;`,
          explain: "Constraints are validated against existing rows when added, so the backfill must come first. One `ALTER TABLE` with several actions takes the lock once. `BETWEEN` is stored as `>= AND <=`, and `UNIQUE` creates an index that ignores NULLs, so merchants without a GSTIN do not clash.",
        },
      ],
      interview: [
        { q: "Why use numeric instead of float for money?", a: "Floats are binary approximations: 0.1 cannot be represented exactly, so sums drift (0.1 added ten times is 0.9999999999999999). numeric is exact decimal arithmetic. Alternatively store integer paise in a bigint." },
        { q: "serial vs identity columns?", a: "Both use a sequence. Identity (`GENERATED ALWAYS/BY DEFAULT AS IDENTITY`) is SQL-standard, ties the sequence to the column for permissions and dumps, and with ALWAYS prevents accidental manual ids. Prefer identity in new schemas." },
        { q: "Can a UNIQUE column contain several NULLs?", a: "Yes by default, because NULLs are never equal to each other. In PostgreSQL 15+ you can declare `UNIQUE NULLS NOT DISTINCT` to allow at most one NULL; a partial unique index is the other common tool." },
      ],
    },
    {
      id: "dml-returning",
      title: "INSERT, UPDATE, DELETE & RETURNING",
      summary: "Change data safely, get the changed rows back, and keep multi-step changes atomic.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS ledger CASCADE;
DROP TABLE IF EXISTS closed_accounts CASCADE;
DROP TABLE IF EXISTS credits CASCADE;

CREATE TABLE accounts (
  id           int GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  holder       text NOT NULL,
  city         text NOT NULL,
  balance      numeric(12,2) NOT NULL DEFAULT 0,
  status       text NOT NULL DEFAULT 'active',
  last_txn_on  date
);

CREATE TABLE ledger (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id  int NOT NULL,
  amount      numeric(12,2) NOT NULL,
  note        text NOT NULL,
  posted_on   date NOT NULL
);

CREATE TABLE closed_accounts (
  id         int PRIMARY KEY,
  holder     text NOT NULL,
  balance    numeric(12,2) NOT NULL,
  closed_on  date NOT NULL
);

CREATE TABLE credits (            -- a staging table loaded by a nightly batch
  account_id  int NOT NULL,
  amount      numeric(12,2) NOT NULL,
  reason      text NOT NULL
);

INSERT INTO accounts (holder, city, balance, status, last_txn_on) VALUES
  ('Asha Rao',   'Mumbai',    125000.00, 'active',  '2025-03-10'),
  ('Ravi Kumar', 'Pune',        8200.50, 'active',  '2025-03-02'),
  ('Meera Iyer', 'Bengaluru',  56000.00, 'active',  '2025-02-21'),
  ('Kabir Shah', 'Mumbai',         0.00, 'dormant', '2023-11-05'),
  ('Zoya Khan',  'Delhi',      99000.75, 'active',  '2025-03-14'),
  ('Dev Patel',  'Pune',         120.00, 'dormant', '2024-01-18'),
  ('Isha Menon', 'Bengaluru',   1200.00, 'active',  '2025-01-30'),
  ('Arjun Nair', 'Mumbai',         0.00, 'closed',  '2024-06-01');

INSERT INTO credits (account_id, amount, reason) VALUES
  (1, 1500.00, 'cashback'),
  (3, 2000.00, 'cashback'),
  (3,  500.00, 'referral bonus'),
  (5,  300.00, 'refund'),
  (5, 1200.00, 'refund'),
  (7,  750.00, 'cashback');`,
      theory: [
        { type: "p", text: "Three statements change data: `INSERT` adds rows, `UPDATE` changes columns of matching rows, `DELETE` removes matching rows. All three accept a `RETURNING` clause that hands back the affected rows, including generated ids and defaults, so the application does not need a second round trip." },
        { type: "code", label: "the four shapes you will write most", code: "INSERT INTO accounts (holder, city) VALUES ('A', 'Pune'), ('B', 'Goa')   -- multi-row\nRETURNING id;\n\nINSERT INTO archive (id, holder)                                      -- copy rows\nSELECT id, holder FROM accounts WHERE status = 'closed';\n\nUPDATE accounts a SET balance = a.balance + c.amount                   -- update from another table\nFROM credits c WHERE c.account_id = a.id;\n\nDELETE FROM accounts WHERE status = 'closed' RETURNING *;" },
        { type: "h", text: "RETURNING and data-modifying CTEs" },
        { type: "p", text: "`RETURNING` rows come back in no guaranteed order. When order matters, wrap the statement in a CTE and sort outside: `WITH changed AS (UPDATE ... RETURNING ...) SELECT * FROM changed ORDER BY id`. The same trick moves rows atomically between tables: `WITH moved AS (DELETE ... RETURNING ...) INSERT INTO archive SELECT ... FROM moved`." },
        { type: "h", text: "Safe-update habits" },
        { type: "list", items: [
          "Write the `SELECT` with the exact `WHERE` first, check the rows and count, then turn it into the `UPDATE` / `DELETE`.",
          "Work inside `BEGIN; ... ;` and inspect before you `COMMIT` (or `ROLLBACK`). In psql a forgotten `WHERE` then costs nothing.",
          "Multi-step changes that must succeed or fail together (debit + credit + ledger entry) belong in one transaction.",
          "Guard business rules in the statement itself: `UPDATE ... SET balance = balance - 500 WHERE id = 1 AND balance >= 500` cannot overdraw even under concurrency.",
        ] },
        { type: "warn", text: "`UPDATE ... FROM` updates each target row **at most once**. If the joined table has several matching rows for one account, Postgres picks one of them arbitrarily and silently ignores the rest. Aggregate the source first." },
        { type: "tip", text: "`SET balance = balance + 100` reads the current value inside the statement, so it is safe against lost updates. Reading the balance in application code, adding 100 and writing it back is a classic race condition." },
      ],
      example: {
        title: "Cashback for Bengaluru, with the changed rows returned",
        code: `WITH changed AS (
  UPDATE accounts
  SET balance = balance + round(balance * 0.01, 2)
  WHERE city = 'Bengaluru' AND status = 'active'
  RETURNING id, holder, balance
)
SELECT id, holder, balance
FROM changed
ORDER BY id;`,
        output: ` id |   holder   | balance
----+------------+----------
  3 | Meera Iyer | 56560.00
  7 | Isha Menon |  1212.00
(2 rows)`,
        notes: [
          "`RETURNING` shows the **new** values; the CTE only exists to give the result a guaranteed order.",
          "Each run adds another 1%: re-run the lesson data to reset the table.",
        ],
      },
      challenges: [
        {
          id: "open-accounts",
          title: "Open three accounts and get their ids",
          task: "Insert three accounts in a single statement: Nikhil Joshi (Hyderabad, 5000.00), Priya Das (Kolkata, no opening balance, so use the default) and Farhan Ali (Lucknow, 15000.00). Return `id`, `holder`, `city`, `balance` and `status` of the new rows, ordered by id.",
          starter: `INSERT INTO accounts (holder, city, balance)
VALUES ('Nikhil Joshi', 'Hyderabad', 5000.00);
-- TODO: all three rows in one statement, and return them`,
          expected: ` id |    holder    |   city    | balance  | status
----+--------------+-----------+----------+--------
  9 | Nikhil Joshi | Hyderabad |  5000.00 | active
 10 | Priya Das    | Kolkata   |     0.00 | active
 11 | Farhan Ali   | Lucknow   | 15000.00 | active
(3 rows)`,
          hints: [
            "`VALUES (...), (...), (...)` inserts several rows in one statement.",
            "For Priya write `DEFAULT` in the `balance` position (or insert her separately without the column).",
            "Wrap the `INSERT ... RETURNING` in `WITH new_rows AS (...)` and `SELECT ... ORDER BY id` from it.",
          ],
          solution: `WITH new_rows AS (
  INSERT INTO accounts (holder, city, balance) VALUES
    ('Nikhil Joshi', 'Hyderabad', 5000.00),
    ('Priya Das',    'Kolkata',   DEFAULT),
    ('Farhan Ali',   'Lucknow',   15000.00)
  RETURNING id, holder, city, balance, status
)
SELECT id, holder, city, balance, status
FROM new_rows
ORDER BY id;`,
          explain: "One multi-row `INSERT` is one round trip and one transaction. `RETURNING` gives back the identity ids and the defaulted columns (`balance` 0.00, `status` active), which is how a Go or Node service learns the new ids without a second query.",
        },
        {
          id: "atomic-transfer",
          title: "An atomic transfer",
          task: "Move ₹20,000 from account 1 (Asha) to account 2 (Ravi), and write two ledger rows dated `2025-03-20`: `-20000.00` for account 1 with note `transfer to 2`, and `20000.00` for account 2 with note `transfer from 1`. Everything must succeed or fail together.",
          check: "verify",
          starter: `BEGIN;
UPDATE accounts SET balance = balance - 20000 WHERE id = 1;
COMMIT;
-- TODO: credit account 2 and write both ledger rows in the same transaction`,
          verify: `SELECT id, holder, balance FROM accounts WHERE id IN (1, 2) ORDER BY id;

SELECT account_id, amount, note, posted_on FROM ledger ORDER BY account_id;`,
          expected: ` id |   holder   |  balance
----+------------+-----------
  1 | Asha Rao   | 105000.00
  2 | Ravi Kumar |  28200.50
(2 rows)

 account_id |  amount   |      note       | posted_on
------------+-----------+-----------------+------------
          1 | -20000.00 | transfer to 2   | 2025-03-20
          2 |  20000.00 | transfer from 1 | 2025-03-20
(2 rows)`,
          hints: [
            "Put all four statements between `BEGIN;` and `COMMIT;`.",
            "Guard the debit with `AND balance >= 20000` so it can never overdraw.",
            "One `INSERT INTO ledger (account_id, amount, note, posted_on) VALUES (...), (...)` writes both entries.",
          ],
          solution: `BEGIN;

UPDATE accounts SET balance = balance - 20000 WHERE id = 1 AND balance >= 20000;
UPDATE accounts SET balance = balance + 20000 WHERE id = 2;

INSERT INTO ledger (account_id, amount, note, posted_on) VALUES
  (1, -20000.00, 'transfer to 2',   '2025-03-20'),
  (2,  20000.00, 'transfer from 1', '2025-03-20');

COMMIT;`,
          explain: "Inside a transaction nobody else sees the half-done state, and if any statement fails the whole thing rolls back. In application code you would also check that the guarded debit updated exactly one row (the command tag `UPDATE 1`) and roll back otherwise.",
        },
        {
          id: "archive-closed",
          title: "Move dead accounts to the archive",
          task: "Accounts that are `dormant` or `closed` **and** have a zero balance must move to `closed_accounts` with `closed_on` `2025-03-31`, and disappear from `accounts`, in a single statement.",
          check: "verify",
          starter: `SELECT id, holder, status, balance
FROM accounts
WHERE status IN ('dormant', 'closed')
ORDER BY id;
-- check the rows first, then: TODO delete them and insert them into closed_accounts`,
          verify: `SELECT id, holder, balance, closed_on FROM closed_accounts ORDER BY id;

SELECT id, holder, status FROM accounts ORDER BY id;`,
          expected: ` id |   holder   | balance | closed_on
----+------------+---------+------------
  4 | Kabir Shah |    0.00 | 2025-03-31
  8 | Arjun Nair |    0.00 | 2025-03-31
(2 rows)

 id |   holder   | status
----+------------+---------
  1 | Asha Rao   | active
  2 | Ravi Kumar | active
  3 | Meera Iyer | active
  5 | Zoya Khan  | active
  6 | Dev Patel  | dormant
  7 | Isha Menon | active
(6 rows)`,
          hints: [
            "The starter's `SELECT` shows Dev Patel still has ₹120; the zero-balance condition must keep him.",
            "`DELETE FROM accounts WHERE ... RETURNING id, holder, balance` hands the deleted rows back.",
            "Put the `DELETE` in a CTE and feed it to `INSERT INTO closed_accounts (...) SELECT ..., DATE '2025-03-31' FROM moved`.",
          ],
          solution: `WITH moved AS (
  DELETE FROM accounts
  WHERE status IN ('dormant', 'closed') AND balance = 0
  RETURNING id, holder, balance
)
INSERT INTO closed_accounts (id, holder, balance, closed_on)
SELECT id, holder, balance, DATE '2025-03-31'
FROM moved;`,
          explain: "A data-modifying CTE runs the `DELETE` and the `INSERT` as one statement, so there is no window where a row exists in both tables or in neither. Checking the `SELECT` first caught the edge case: a dormant account with money in it must not be archived.",
        },
        {
          id: "apply-credits",
          title: "Apply the nightly credits batch",
          task: "Add **every** row of `credits` to its account's balance and set `last_txn_on` to `2025-03-31` for the credited accounts. Accounts 3 and 5 have two credits each; both must be applied.",
          check: "verify",
          starter: `UPDATE accounts a
SET balance = a.balance + c.amount,
    last_txn_on = '2025-03-31'
FROM credits c
WHERE c.account_id = a.id;
-- runs fine, but check accounts 3 and 5: are both credits applied?`,
          verify: `SELECT id, holder, balance, last_txn_on FROM accounts ORDER BY id;`,
          expected: ` id |   holder   |  balance  | last_txn_on
----+------------+-----------+-------------
  1 | Asha Rao   | 126500.00 | 2025-03-31
  2 | Ravi Kumar |   8200.50 | 2025-03-02
  3 | Meera Iyer |  58500.00 | 2025-03-31
  4 | Kabir Shah |      0.00 | 2023-11-05
  5 | Zoya Khan  | 100500.75 | 2025-03-31
  6 | Dev Patel  |    120.00 | 2024-01-18
  7 | Isha Menon |   1950.00 | 2025-03-31
  8 | Arjun Nair |      0.00 | 2024-06-01
(8 rows)`,
          hints: [
            "`UPDATE ... FROM` changes each account at most once, using one arbitrary matching credit row.",
            "Collapse the credits to one row per account first: `SELECT account_id, sum(amount) AS total FROM credits GROUP BY account_id`.",
            "Use that aggregate as a subquery in `FROM (...) AS c` and add `c.total`.",
          ],
          solution: `UPDATE accounts a
SET balance = a.balance + c.total,
    last_txn_on = '2025-03-31'
FROM (
  SELECT account_id, sum(amount) AS total
  FROM credits
  GROUP BY account_id
) AS c
WHERE c.account_id = a.id;`,
          explain: "The naive version credits Meera only ₹2,000 or ₹500 and Zoya only one of her refunds, with no error: a silent money bug. Aggregating first guarantees exactly one source row per target row, which is the only shape `UPDATE ... FROM` handles deterministically.",
        },
      ],
      interview: [
        { q: "What does RETURNING give you and when do you use it?", a: "The rows affected by INSERT/UPDATE/DELETE, including generated ids, defaults and computed values. Use it to fetch new ids without a second query, to audit exactly what changed, and in data-modifying CTEs to chain a DELETE into an INSERT atomically." },
        { q: "What happens in UPDATE ... FROM when the source has several rows per target?", a: "Each target row is updated only once, using an unpredictable one of the matching source rows; the others are ignored silently. Aggregate or deduplicate the source so it has at most one row per target." },
        { q: "How do you avoid a lost update when two requests change a balance at the same time?", a: "Do the arithmetic in SQL (`SET balance = balance - x WHERE id = ? AND balance >= x`) so the row lock serialises the writers, or lock explicitly with SELECT ... FOR UPDATE inside a transaction. Read-modify-write in application code loses updates." },
      ],
    },
  ],
};

export default level;
