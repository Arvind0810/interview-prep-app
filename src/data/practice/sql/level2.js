// PostgreSQL & SQL · Level 2 — Relations. Schema: see src/data/practice/index.js.
const level = {
  id: "sql-relations",
  title: "Relations",
  summary: "Joins, subqueries, set operations, upserts, and designing keys and normalised tables.",
  lessons: [
    {
      id: "joins",
      title: "Joins",
      summary: "Combine tables: inner, outer, self and many-to-many joins, and the outer-join filter trap.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS customer_products CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS customers CASCADE;

CREATE TABLE customers (
  id           int PRIMARY KEY,
  name         text NOT NULL,
  city         text NOT NULL,
  referrer_id  int REFERENCES customers (id)
);

CREATE TABLE accounts (
  id           int PRIMARY KEY,
  customer_id  int NOT NULL REFERENCES customers (id),
  type         text NOT NULL,            -- 'savings', 'current' or 'fd'
  balance      numeric(12,2) NOT NULL
);

CREATE TABLE products (
  id    int PRIMARY KEY,
  name  text NOT NULL UNIQUE
);

CREATE TABLE customer_products (       -- junction table: many customers ↔ many products
  customer_id  int REFERENCES customers (id),
  product_id   int REFERENCES products (id),
  since        date NOT NULL,
  PRIMARY KEY (customer_id, product_id)
);

INSERT INTO customers (id, name, city, referrer_id) VALUES
  (1, 'Asha Rao',   'Mumbai',    NULL),
  (2, 'Ravi Kumar', 'Pune',      1),
  (3, 'Meera Iyer', 'Bengaluru', 1),
  (4, 'Kabir Shah', 'Mumbai',    NULL),
  (5, 'Zoya Khan',  'Delhi',     3),
  (6, 'Dev Patel',  'Pune',      NULL),
  (7, 'Isha Menon', 'Bengaluru', 2),
  (8, 'Arjun Nair', 'Mumbai',    5);

INSERT INTO accounts (id, customer_id, type, balance) VALUES
  (101, 1, 'savings', 125000.00),
  (102, 1, 'fd',      300000.00),
  (103, 2, 'savings',   8200.50),
  (104, 3, 'current',  56000.00),
  (105, 3, 'savings',  12000.00),
  (106, 5, 'savings',  99000.75),
  (107, 6, 'current',  23000.00),
  (108, 8, 'fd',      150000.00),
  (109, 8, 'savings',   4500.00);

INSERT INTO products (id, name) VALUES
  (1, 'Credit Card'),
  (2, 'Mutual Fund SIP'),
  (3, 'Term Insurance'),
  (4, 'Gold Loan'),
  (5, 'Health Insurance');

INSERT INTO customer_products (customer_id, product_id, since) VALUES
  (1, 1, '2023-02-01'), (1, 2, '2023-05-10'), (1, 3, '2024-01-15'),
  (2, 1, '2023-04-20'),
  (3, 2, '2023-07-01'), (3, 5, '2024-03-12'),
  (5, 1, '2024-02-20'), (5, 2, '2024-06-01'),
  (6, 2, '2024-07-07'),
  (8, 3, '2025-01-10');`,
      theory: [
        { type: "p", text: "A join pairs rows from two tables according to a condition. Conceptually it starts from every combination of rows (the Cartesian product) and keeps the pairs for which the `ON` condition is true. The join type then decides what happens to rows that found **no** partner." },
        { type: "code", label: "join types", code: "FROM customers c JOIN accounts a ON a.customer_id = c.id        -- INNER: only matched pairs\nFROM customers c LEFT JOIN accounts a ON a.customer_id = c.id   -- + customers with no account (a.* NULL)\nFROM customers c RIGHT JOIN accounts a ON ...                   -- + accounts with no customer\nFROM customers c FULL JOIN accounts a ON ...                    -- + unmatched rows from both sides\nFROM products p CROSS JOIN cities                               -- every combination, no condition" },
        { type: "list", items: [
          "`JOIN` means `INNER JOIN`; `LEFT JOIN` means `LEFT OUTER JOIN`. `RIGHT JOIN` is just a `LEFT JOIN` with the tables swapped, so most teams only write `LEFT`.",
          "Always alias tables (`customers c`) and qualify columns (`c.name`) once more than one table is involved.",
          "Joining a one-to-many relationship multiplies rows: a customer with two accounts appears twice. Aggregate **after** the join, or you will double-count.",
        ] },
        { type: "h", text: "Self-joins and many-to-many" },
        { type: "p", text: "A self-join joins a table to itself under two aliases: `customers c LEFT JOIN customers r ON r.id = c.referrer_id` pairs each customer with their referrer. A many-to-many relationship (customers ↔ products) lives in a **junction table** holding pairs of foreign keys; you reach the other side with two joins." },
        { type: "h", text: "ON vs WHERE on outer joins" },
        { type: "p", text: "For inner joins it makes no difference whether a condition sits in `ON` or `WHERE`. For outer joins it matters a lot. A condition in `ON` decides which right-hand rows **match**; unmatched left rows still survive with NULLs. A condition in `WHERE` runs **after** the join and filters the result, and since the NULL-padded rows fail `a.type = 'savings'`, it quietly turns your `LEFT JOIN` into an inner join." },
        { type: "warn", text: "Rule of thumb: conditions on the **optional** (right-hand) table of a `LEFT JOIN` go in `ON`. The only safe `WHERE` test on it is `a.id IS NULL`, used on purpose to find rows with no match (an anti-join)." },
        { type: "tip", text: "`count(a.id)` after a `LEFT JOIN` counts matches (0 for none) while `count(*)` counts rows (1 for none, because the NULL-padded row still exists). Interviewers use this to test whether you really understand outer joins." },
      ],
      example: {
        title: "Customers and their accounts (inner join)",
        code: `SELECT c.name, a.id AS account_id, a.type, a.balance
FROM customers c
JOIN accounts a ON a.customer_id = c.id
WHERE c.city = 'Mumbai'
ORDER BY c.name, a.id;`,
        output: `    name    | account_id |  type   |  balance
------------+------------+---------+-----------
 Arjun Nair |        108 | fd      | 150000.00
 Arjun Nair |        109 | savings |   4500.00
 Asha Rao   |        101 | savings | 125000.00
 Asha Rao   |        102 | fd      | 300000.00
(4 rows)`,
        notes: [
          "Kabir Shah lives in Mumbai but has no account, so the inner join drops him.",
          "Asha and Arjun appear twice: one row per matching account.",
        ],
      },
      challenges: [
        {
          id: "everyone-and-accounts",
          title: "Every customer, with or without accounts",
          task: "List every customer's `name` with `account_id` and `type` of each of their accounts. Customers without an account must still appear (with empty account columns). Sort by name, then account id.",
          starter: `SELECT c.name, a.id AS account_id, a.type
FROM customers c
JOIN accounts a ON a.customer_id = c.id
ORDER BY c.name, a.id;
-- TODO: Kabir and Isha are missing`,
          expected: `    name    | account_id |  type
------------+------------+---------
 Arjun Nair |        108 | fd
 Arjun Nair |        109 | savings
 Asha Rao   |        101 | savings
 Asha Rao   |        102 | fd
 Dev Patel  |        107 | current
 Isha Menon |            |
 Kabir Shah |            |
 Meera Iyer |        104 | current
 Meera Iyer |        105 | savings
 Ravi Kumar |        103 | savings
 Zoya Khan  |        106 | savings
(11 rows)`,
          hints: [
            "An inner join keeps only matched pairs; you need the outer variant that keeps every left-hand row.",
            "Change `JOIN` to `LEFT JOIN`; the unmatched customers get NULL account columns.",
          ],
          solution: `SELECT c.name, a.id AS account_id, a.type
FROM customers c
LEFT JOIN accounts a ON a.customer_id = c.id
ORDER BY c.name, a.id;`,
          explain: "`LEFT JOIN` keeps every row of the left table and pads the right side with NULLs when nothing matches. That is how \"customers with no accounts\" become visible instead of silently disappearing from a report.",
        },
        {
          id: "who-referred-whom",
          title: "Who referred whom",
          task: "Return each customer's name as `customer` and their referrer's name as `referred_by` (empty when nobody referred them). Sort by customer.",
          starter: `SELECT c.name AS customer, c.referrer_id AS referred_by
FROM customers c
ORDER BY c.name;
-- TODO: show the referrer's name, not their id`,
          expected: `  customer  | referred_by
------------+-------------
 Arjun Nair | Zoya Khan
 Asha Rao   |
 Dev Patel  |
 Isha Menon | Ravi Kumar
 Kabir Shah |
 Meera Iyer | Asha Rao
 Ravi Kumar | Asha Rao
 Zoya Khan  | Meera Iyer
(8 rows)`,
          hints: [
            "The referrer is another row of `customers`: join the table to itself with a second alias, e.g. `r`.",
            "Match on `r.id = c.referrer_id`.",
            "Use `LEFT JOIN` so customers without a referrer stay in the list.",
          ],
          solution: `SELECT c.name AS customer, r.name AS referred_by
FROM customers c
LEFT JOIN customers r ON r.id = c.referrer_id
ORDER BY c.name;`,
          explain: "Two aliases make one table play two roles: `c` is the customer and `r` the referrer. A plain `JOIN` would drop the three customers who joined on their own; `LEFT JOIN` keeps them with a NULL referrer.",
        },
        {
          id: "savings-per-customer",
          title: "Savings balance for every customer",
          task: "For **every** customer return `name` and `savings` (the total balance of their `savings` accounts, 0 if they have none). Sort by name.",
          starter: `SELECT c.name, COALESCE(sum(a.balance), 0) AS savings
FROM customers c
LEFT JOIN accounts a ON a.customer_id = c.id
WHERE a.type = 'savings'
GROUP BY c.id, c.name
ORDER BY c.name;
-- only 5 customers come back: why?`,
          expected: `    name    |  savings
------------+-----------
 Arjun Nair |   4500.00
 Asha Rao   | 125000.00
 Dev Patel  |         0
 Isha Menon |         0
 Kabir Shah |         0
 Meera Iyer |  12000.00
 Ravi Kumar |   8200.50
 Zoya Khan  |  99000.75
(8 rows)`,
          hints: [
            "For customers with no savings account, `a.type` is NULL (or `'current'`/`'fd'`), so the `WHERE` throws their rows away.",
            "The account-type condition decides which accounts **match**: move it into the `ON` clause.",
            "`ON a.customer_id = c.id AND a.type = 'savings'`; keep the `COALESCE` for customers with no matches.",
          ],
          solution: `SELECT c.name, COALESCE(sum(a.balance), 0) AS savings
FROM customers c
LEFT JOIN accounts a ON a.customer_id = c.id AND a.type = 'savings'
GROUP BY c.id, c.name
ORDER BY c.name;`,
          explain: "In `ON`, the type test limits which accounts attach to a customer while every customer survives the outer join. In `WHERE`, it ran after the join and removed Kabir and Isha (no accounts) and Dev (only a current account): the `LEFT JOIN` silently became an inner join. `sum` of no rows is NULL, hence `COALESCE`.",
        },
        {
          id: "product-holders",
          title: "Holders per product",
          task: "For every product return `product`, `holders` (number of customers who hold it) and `holder_names` (their names, alphabetical, joined with `, `). Products nobody holds must appear with 0. Sort by product name.",
          starter: `SELECT p.name AS product, count(*) AS holders
FROM products p
JOIN customer_products cp ON cp.product_id = p.id
GROUP BY p.name
ORDER BY p.name;
-- TODO: include unheld products, count correctly, list the names`,
          expected: `     product      | holders |                holder_names
------------------+---------+--------------------------------------------
 Credit Card      |       3 | Asha Rao, Ravi Kumar, Zoya Khan
 Gold Loan        |       0 |
 Health Insurance |       1 | Meera Iyer
 Mutual Fund SIP  |       4 | Asha Rao, Dev Patel, Meera Iyer, Zoya Khan
 Term Insurance   |       2 | Arjun Nair, Asha Rao
(5 rows)`,
          hints: [
            "Go products → `customer_products` → `customers`: two joins through the junction table.",
            "Both joins must be `LEFT JOIN`s, or Gold Loan disappears.",
            "`count(*)` would count the NULL-padded row as 1: count `c.id` instead, and use `string_agg(c.name, ', ' ORDER BY c.name)`.",
          ],
          solution: `SELECT p.name AS product,
       count(c.id) AS holders,
       string_agg(c.name, ', ' ORDER BY c.name) AS holder_names
FROM products p
LEFT JOIN customer_products cp ON cp.product_id = p.id
LEFT JOIN customers c ON c.id = cp.customer_id
GROUP BY p.id, p.name
ORDER BY p.name;`,
          explain: "The junction table turns many-to-many into two one-to-many joins. Once the first join is outer, every later join on that side must be outer too, or the NULL-padded row is dropped again. `count(c.id)` ignores the NULL so Gold Loan shows 0, and `string_agg` over only NULLs returns NULL.",
        },
      ],
      interview: [
        { q: "What is the difference between putting a filter in ON vs WHERE for a LEFT JOIN?", a: "ON decides which right-side rows match; unmatched left rows still appear with NULLs. WHERE filters after the join, so a condition on a right-side column removes the NULL-padded rows and effectively turns the LEFT JOIN into an INNER JOIN." },
        { q: "How do you find customers who have no accounts?", a: "An anti-join: `LEFT JOIN accounts a ON a.customer_id = c.id WHERE a.id IS NULL`, or `WHERE NOT EXISTS (SELECT 1 FROM accounts a WHERE a.customer_id = c.id)`. Postgres plans both as an anti-join." },
        { q: "Why do totals come out too big after joining two child tables?", a: "Joining customers to accounts and to transactions multiplies rows (accounts × transactions per customer), so sums double-count. Aggregate each child table separately (in subqueries or CTEs) and join the aggregates." },
      ],
    },
    {
      id: "subqueries-exists",
      title: "Subqueries, EXISTS & LATERAL",
      summary: "Queries inside queries: scalar, IN, correlated, EXISTS anti-joins, the NOT IN trap and top-N per group.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS customers CASCADE;

CREATE TABLE customers (
  id    int PRIMARY KEY,
  name  text NOT NULL,
  city  text NOT NULL
);

CREATE TABLE transactions (
  id           int PRIMARY KEY,
  customer_id  int,                      -- NULL: a UPI credit not yet matched to a customer
  merchant     text NOT NULL,
  amount       numeric(12,2) NOT NULL,
  txn_date     date NOT NULL
);

INSERT INTO customers (id, name, city) VALUES
  (1, 'Asha Rao',   'Mumbai'),
  (2, 'Ravi Kumar', 'Pune'),
  (3, 'Meera Iyer', 'Bengaluru'),
  (4, 'Kabir Shah', 'Mumbai'),
  (5, 'Zoya Khan',  'Delhi'),
  (6, 'Dev Patel',  'Pune'),
  (7, 'Isha Menon', 'Bengaluru'),
  (8, 'Arjun Nair', 'Mumbai');

INSERT INTO transactions (id, customer_id, merchant, amount, txn_date) VALUES
  ( 1, 1,    'IndiGo',        18500.00, '2025-01-19'),
  ( 2, 1,    'BigBasket',      2450.00, '2025-01-03'),
  ( 3, 1,    'Taj Hotels',    32000.00, '2025-02-14'),
  ( 4, 2,    'BigBasket',      1820.50, '2025-01-07'),
  ( 5, 2,    'MSEB',           2340.00, '2025-02-10'),
  ( 6, 3,    'Croma',         12999.00, '2025-01-25'),
  ( 7, 3,    'Myntra',         4599.00, '2025-02-14'),
  ( 8, 3,    'Zomato',          650.00, '2025-03-08'),
  ( 9, 5,    'MakeMyTrip',    24500.00, '2025-02-20'),
  (10, 5,    'BigBasket',       980.00, '2025-03-03'),
  (11, 6,    'MSEB',           3100.00, '2025-01-12'),
  (12, 6,    'Croma',          8750.00, '2025-03-15'),
  (13, NULL, 'UPI-unmatched',  5000.00, '2025-03-18');`,
      theory: [
        { type: "p", text: "A subquery is a `SELECT` used as a value inside another statement. What it may return depends on where it sits: a **scalar** subquery (one row, one column) can appear anywhere a value can; a subquery after `IN` returns one column of many rows; a subquery in `FROM` is a derived table and needs an alias." },
        { type: "code", label: "the main forms", code: "-- scalar: compare with one computed value\nWHERE amount > (SELECT avg(amount) FROM transactions)\n\n-- IN: membership in a list\nWHERE id IN (SELECT customer_id FROM transactions WHERE merchant = 'Croma')\n\n-- correlated: re-evaluated per outer row (refers to c)\nWHERE EXISTS (SELECT 1 FROM transactions t WHERE t.customer_id = c.id)\n\n-- LATERAL: a derived table that may refer to earlier FROM items\nFROM customers c\nLEFT JOIN LATERAL (SELECT ... WHERE t.customer_id = c.id ORDER BY amount DESC LIMIT 2) t ON true" },
        { type: "h", text: "Correlated subqueries and EXISTS" },
        { type: "p", text: "A correlated subquery references a column of the outer query, so logically it runs once per outer row. `EXISTS (subquery)` is true as soon as the subquery returns any row; the select list is irrelevant, so `SELECT 1` is conventional. `NOT EXISTS` is the cleanest **anti-join**: rows on the left with no partner on the right. Postgres turns both into semi/anti hash joins, so they are not slow." },
        { type: "h", text: "The NOT IN trap" },
        { type: "p", text: "`x NOT IN (1, 2, NULL)` means `x <> 1 AND x <> 2 AND x <> NULL`. The last comparison is unknown, so the whole condition is never true and the query returns **no rows at all**. If the subquery's column can contain a single NULL, `NOT IN` silently returns nothing." },
        { type: "warn", text: "Use `NOT EXISTS` instead of `NOT IN (subquery)`. It handles NULLs the way you mean, and the planner can always run it as an anti-join; `NOT IN` over a subquery often cannot be optimised that way." },
        { type: "h", text: "LATERAL and top-N per group" },
        { type: "p", text: "A normal subquery in `FROM` cannot see other tables in the same `FROM`. `LATERAL` lifts that restriction, which makes \"the 2 largest transactions **for each** customer\" a plain `ORDER BY ... LIMIT 2` evaluated per customer. Use `LEFT JOIN LATERAL (...) ON true` to keep customers for whom it returns nothing." },
        { type: "tip", text: "With an index on `(customer_id, amount DESC)`, the LATERAL form reads just two index entries per customer: much cheaper than ranking every transaction with a window function when customers have thousands of rows each." },
      ],
      example: {
        title: "Transactions above the overall average (scalar subquery)",
        code: `SELECT id, merchant, amount,
       (SELECT round(avg(amount), 2) FROM transactions) AS overall_avg
FROM transactions
WHERE amount > (SELECT avg(amount) FROM transactions)
ORDER BY amount DESC;`,
        output: ` id |  merchant  |  amount  | overall_avg
----+------------+----------+-------------
  3 | Taj Hotels | 32000.00 |     9052.96
  9 | MakeMyTrip | 24500.00 |     9052.96
  1 | IndiGo     | 18500.00 |     9052.96
  6 | Croma      | 12999.00 |     9052.96
(4 rows)`,
        notes: [
          "The subquery returns exactly one value, so it can be compared with `>` and even shown as a column.",
          "It is uncorrelated: Postgres computes it once, not once per row.",
        ],
      },
      challenges: [
        {
          id: "bigbasket-shoppers",
          title: "Who shopped at BigBasket?",
          task: "Return the `name` of every customer with at least one BigBasket transaction, sorted by name. Use `IN` with a subquery.",
          starter: `SELECT name
FROM customers
WHERE id IN (SELECT customer_id FROM transactions)
ORDER BY name;
-- TODO: only BigBasket transactions`,
          expected: `    name
------------
 Asha Rao
 Ravi Kumar
 Zoya Khan
(3 rows)`,
          hints: [
            "The subquery decides which customer ids qualify; filter it.",
            "Add `WHERE merchant = 'BigBasket'` inside the parentheses.",
          ],
          solution: `SELECT name
FROM customers
WHERE id IN (SELECT customer_id FROM transactions WHERE merchant = 'BigBasket')
ORDER BY name;`,
          explain: "`IN` is a semi-join: each customer appears once however many BigBasket transactions they have. The equivalent `JOIN` would return Asha once per matching transaction and need `DISTINCT`.",
        },
        {
          id: "never-transacted",
          title: "Customers who never transacted",
          task: "Return the `name` of every customer with no transactions at all, sorted by name.",
          starter: `SELECT name
FROM customers
WHERE id NOT IN (SELECT customer_id FROM transactions)
ORDER BY name;
-- returns 0 rows, although three customers never transacted`,
          expected: `    name
------------
 Arjun Nair
 Isha Menon
 Kabir Shah
(3 rows)`,
          hints: [
            "Look at transaction 13: its `customer_id` is NULL. What does `4 NOT IN (1, 2, ..., NULL)` evaluate to?",
            "Rewrite it as an anti-join that does not compare against the NULL.",
            "`WHERE NOT EXISTS (SELECT 1 FROM transactions t WHERE t.customer_id = c.id)`.",
          ],
          solution: `SELECT c.name
FROM customers c
WHERE NOT EXISTS (
  SELECT 1 FROM transactions t WHERE t.customer_id = c.id
)
ORDER BY c.name;`,
          explain: "`NOT IN` expands to a chain of `<>` comparisons joined by `AND`; one `<> NULL` makes the chain unknown for every customer, so nothing is returned. `NOT EXISTS` only asks whether a matching row exists, and the NULL row never matches anyone. Adding `WHERE customer_id IS NOT NULL` to the `NOT IN` subquery would also work, but `NOT EXISTS` is safe by construction.",
        },
        {
          id: "above-own-average",
          title: "Unusually large for that customer",
          task: "Flag transactions larger than the **same customer's** average transaction. Return `name`, `merchant` and `amount`, sorted by name, then amount from largest to smallest.",
          starter: `SELECT c.name, t.merchant, t.amount
FROM transactions t
JOIN customers c ON c.id = t.customer_id
WHERE t.amount > (SELECT avg(amount) FROM transactions)
ORDER BY c.name, t.amount DESC;
-- TODO: compare with the customer's own average, not the global one`,
          expected: `    name    |  merchant  |  amount
------------+------------+----------
 Asha Rao   | Taj Hotels | 32000.00
 Asha Rao   | IndiGo     | 18500.00
 Dev Patel  | Croma      |  8750.00
 Meera Iyer | Croma      | 12999.00
 Ravi Kumar | MSEB       |  2340.00
 Zoya Khan  | MakeMyTrip | 24500.00
(6 rows)`,
          hints: [
            "The subquery must depend on the outer row: it needs the outer transaction's customer.",
            "Give the inner table its own alias (`t2`) and filter `t2.customer_id = t.customer_id`.",
          ],
          solution: `SELECT c.name, t.merchant, t.amount
FROM transactions t
JOIN customers c ON c.id = t.customer_id
WHERE t.amount > (
  SELECT avg(t2.amount)
  FROM transactions t2
  WHERE t2.customer_id = t.customer_id
)
ORDER BY c.name, t.amount DESC;`,
          explain: "The inner query refers to `t.customer_id` from the outer query, so it is correlated: each transaction is compared with its own customer's average. Ravi's ₹2,340 bill counts as unusual for him even though it is far below the global average.",
        },
        {
          id: "top-two-per-customer",
          title: "Top two transactions per customer",
          task: "For **every** customer return `name`, `merchant` and `amount` of their two largest transactions. Customers with no transactions appear once with empty columns. Sort by name, then amount from largest to smallest.",
          starter: `SELECT c.name, t.merchant, t.amount
FROM customers c
JOIN transactions t ON t.customer_id = c.id
ORDER BY c.name, t.amount DESC
LIMIT 2;
-- TODO: two per customer, not two overall`,
          expected: `    name    |  merchant  |  amount
------------+------------+----------
 Arjun Nair |            |
 Asha Rao   | Taj Hotels | 32000.00
 Asha Rao   | IndiGo     | 18500.00
 Dev Patel  | Croma      |  8750.00
 Dev Patel  | MSEB       |  3100.00
 Isha Menon |            |
 Kabir Shah |            |
 Meera Iyer | Croma      | 12999.00
 Meera Iyer | Myntra     |  4599.00
 Ravi Kumar | MSEB       |  2340.00
 Ravi Kumar | BigBasket  |  1820.50
 Zoya Khan  | MakeMyTrip | 24500.00
 Zoya Khan  | BigBasket  |   980.00
(13 rows)`,
          hints: [
            "`LIMIT` applies to the whole result; you need a limit **per customer**.",
            "A `LATERAL` subquery can refer to `c.id` and contain its own `ORDER BY amount DESC LIMIT 2`.",
            "`LEFT JOIN LATERAL (...) AS t ON true` keeps customers for whom the subquery returns nothing.",
          ],
          solution: `SELECT c.name, t.merchant, t.amount
FROM customers c
LEFT JOIN LATERAL (
  SELECT merchant, amount
  FROM transactions
  WHERE customer_id = c.id
  ORDER BY amount DESC
  LIMIT 2
) AS t ON true
ORDER BY c.name, t.amount DESC;`,
          explain: "`LATERAL` runs the subquery once per customer with `c.id` in scope, so `LIMIT 2` means \"two for this customer\". `ON true` because the correlation is already inside the subquery; `LEFT` keeps Arjun, Isha and Kabir. A window function with `row_number()` solves the same problem; knowing both is a strong interview answer.",
        },
      ],
      interview: [
        { q: "Why can NOT IN return no rows at all?", a: "`x NOT IN (list)` is `x <> a AND x <> b ...`; if the list contains a NULL, one comparison is unknown, so the whole predicate is never true. Use NOT EXISTS, or filter NULLs out of the subquery." },
        { q: "EXISTS vs IN vs JOIN: which should you use?", a: "Use EXISTS/IN when you only need to test for a match (semi-join: no duplicate outer rows), JOIN when you need columns from the other table. Postgres plans IN and EXISTS similarly; NOT EXISTS is preferred over NOT IN for NULL-safety and anti-join planning." },
        { q: "How do you get the top N rows per group?", a: "Either LATERAL with ORDER BY ... LIMIT N per group (great with an index on the group and sort columns), or a window function: row_number() OVER (PARTITION BY group ORDER BY ...) in a subquery and filter rn <= N." },
      ],
    },
    {
      id: "set-operations",
      title: "UNION, INTERSECT & EXCEPT",
      summary: "Stack, intersect and subtract whole result sets, and reconcile two systems' data.",
      minutes: 25,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS upi_payments CASCADE;
DROP TABLE IF EXISTS card_payments CASCADE;
DROP TABLE IF EXISTS crm_contacts CASCADE;
DROP TABLE IF EXISTS billing_accounts CASCADE;

CREATE TABLE upi_payments (
  ref       text PRIMARY KEY,
  customer  text NOT NULL,
  city      text NOT NULL,
  amount    numeric(12,2) NOT NULL,
  paid_on   date NOT NULL
);

CREATE TABLE card_payments (
  ref       text PRIMARY KEY,
  customer  text NOT NULL,
  city      text NOT NULL,
  amount    numeric(12,2) NOT NULL,
  paid_on   date NOT NULL
);

CREATE TABLE crm_contacts     (email text NOT NULL);   -- typed in by the sales team
CREATE TABLE billing_accounts (email text NOT NULL);   -- exported from the billing system

INSERT INTO upi_payments (ref, customer, city, amount, paid_on) VALUES
  ('U-101', 'Asha Rao',   'Mumbai', 2450.00, '2025-03-01'),
  ('U-102', 'Ravi Kumar', 'Pune',   1820.50, '2025-03-01'),
  ('U-103', 'Zoya Khan',  'Delhi',   980.00, '2025-03-02'),
  ('U-104', 'Asha Rao',   'Mumbai',  650.00, '2025-03-03'),
  ('U-105', 'Dev Patel',  'Pune',   3100.00, '2025-03-04');

INSERT INTO card_payments (ref, customer, city, amount, paid_on) VALUES
  ('C-201', 'Asha Rao',   'Mumbai',    18500.00, '2025-03-01'),
  ('C-202', 'Meera Iyer', 'Bengaluru', 12999.00, '2025-03-02'),
  ('C-203', 'Zoya Khan',  'Delhi',     24500.00, '2025-03-03'),
  ('C-204', 'Arjun Nair', 'Kochi',      8750.00, '2025-03-04');

INSERT INTO crm_contacts (email) VALUES
  ('asha@example.in'), ('Ravi@Example.in'), ('meera@example.in '),
  ('zoya@example.in'), ('dev@example.in'), ('isha@example.in');

INSERT INTO billing_accounts (email) VALUES
  ('asha@example.in'), ('ravi@example.in'), ('meera@example.in'),
  ('ZOYA@example.in'), ('arjun@example.in'), ('kabir@example.in');`,
      theory: [
        { type: "p", text: "Joins combine tables side by side (more columns); set operations combine result sets top to bottom (more rows). Both queries must return the **same number of columns** with compatible types; the column names come from the first query." },
        { type: "code", label: "the four operators", code: "SELECT customer FROM upi_payments\nUNION                -- rows in either, duplicates removed\nUNION ALL            -- rows in either, duplicates kept (no dedupe work)\nINTERSECT            -- rows in both\nEXCEPT               -- rows in the first but not the second\nSELECT customer FROM card_payments\nORDER BY customer;   -- one ORDER BY, applied to the combined result" },
        { type: "h", text: "UNION vs UNION ALL" },
        { type: "p", text: "`UNION` must sort or hash the combined rows to remove duplicates; `UNION ALL` just appends. When the inputs cannot overlap (a channel label makes every row distinct) or duplicates are meaningful (two equal payments are still two payments), `UNION ALL` is both correct and faster." },
        { type: "warn", text: "Using `UNION` to merge payment feeds can silently drop real data: two genuine ₹500 payments by the same customer on the same day are identical rows, and `UNION` keeps only one. Default to `UNION ALL` and deduplicate deliberately." },
        { type: "h", text: "Comparing and ordering" },
        { type: "list", items: [
          "Set operations compare whole rows and treat NULLs as equal to each other (unlike `=`), which makes `EXCEPT` a handy null-safe diff.",
          "`INTERSECT` binds tighter than `UNION` and `EXCEPT`; use parentheses when mixing operators.",
          "`ORDER BY` and `LIMIT` at the end apply to the whole result and may only use output column names or positions. To sort or limit one branch, wrap it in parentheses.",
          "`INTERSECT ALL` and `EXCEPT ALL` keep duplicate counts (multiset semantics).",
        ] },
        { type: "tip", text: "Reconciling two systems (CRM vs billing, bank statement vs ledger) is a classic interview exercise: normalise the keys first (`lower(trim(email))`), then `A EXCEPT B` and `B EXCEPT A` give the two lists of mismatches." },
      ],
      example: {
        title: "UNION removes duplicates, UNION ALL keeps them",
        code: `SELECT 'union' AS operator, count(*) AS customers
FROM (SELECT customer FROM upi_payments
      UNION
      SELECT customer FROM card_payments) AS u
UNION ALL
SELECT 'union all', count(*)
FROM (SELECT customer FROM upi_payments
      UNION ALL
      SELECT customer FROM card_payments) AS ua
ORDER BY operator;`,
        output: ` operator  | customers
-----------+-----------
 union     |         6
 union all |         9
(2 rows)`,
        notes: [
          "9 payment rows, but only 6 distinct customers: Asha paid three times and Zoya twice.",
          "The outer `UNION ALL` stacks the two summary rows; its `ORDER BY` sorts the combined result.",
        ],
      },
      challenges: [
        {
          id: "all-payers",
          title: "Everyone who paid",
          task: "Return each customer who made a payment through either channel, once, sorted by name. Name the column `customer`.",
          starter: `SELECT customer FROM upi_payments
UNION ALL
SELECT customer FROM card_payments
ORDER BY customer;
-- TODO: each customer only once`,
          expected: `  customer
------------
 Arjun Nair
 Asha Rao
 Dev Patel
 Meera Iyer
 Ravi Kumar
 Zoya Khan
(6 rows)`,
          hints: [
            "`UNION ALL` keeps every row, so Asha appears three times.",
            "Switch to `UNION`, which removes duplicate rows.",
          ],
          solution: `SELECT customer FROM upi_payments
UNION
SELECT customer FROM card_payments
ORDER BY customer;`,
          explain: "`UNION` deduplicates across both inputs and within each one. Here that is exactly the question; for a payment feed it would be a bug.",
        },
        {
          id: "payment-feed",
          title: "A unified payment feed",
          task: "Combine both tables into one feed with columns `channel` (`upi` or `card`), `ref`, `customer`, `amount` and `paid_on`. Sort by `paid_on`, then `ref`.",
          starter: `SELECT 'upi' AS channel, ref, customer, amount, paid_on
FROM upi_payments
ORDER BY paid_on, ref;
-- TODO: add the card payments`,
          expected: ` channel |  ref  |  customer  |  amount  |  paid_on
---------+-------+------------+----------+------------
 card    | C-201 | Asha Rao   | 18500.00 | 2025-03-01
 upi     | U-101 | Asha Rao   |  2450.00 | 2025-03-01
 upi     | U-102 | Ravi Kumar |  1820.50 | 2025-03-01
 card    | C-202 | Meera Iyer | 12999.00 | 2025-03-02
 upi     | U-103 | Zoya Khan  |   980.00 | 2025-03-02
 card    | C-203 | Zoya Khan  | 24500.00 | 2025-03-03
 upi     | U-104 | Asha Rao   |   650.00 | 2025-03-03
 card    | C-204 | Arjun Nair |  8750.00 | 2025-03-04
 upi     | U-105 | Dev Patel  |  3100.00 | 2025-03-04
(9 rows)`,
          hints: [
            "Append a second `SELECT` with the same five columns in the same order, using the label `'card'`.",
            "Every row is distinct thanks to `ref`, so use `UNION ALL`: no deduplication work needed.",
            "Only one `ORDER BY`, at the very end.",
          ],
          solution: `SELECT 'upi' AS channel, ref, customer, amount, paid_on
FROM upi_payments
UNION ALL
SELECT 'card', ref, customer, amount, paid_on
FROM card_payments
ORDER BY paid_on, ref;`,
          explain: "Column names come from the first branch, so the second only needs matching positions and types. The final `ORDER BY` applies to the merged feed; an `ORDER BY` inside the first branch would be a syntax error without parentheses.",
        },
        {
          id: "both-channels",
          title: "Customers who use both channels",
          task: "Return the customers (column `customer`) who paid by UPI **and** by card, sorted by name.",
          starter: `SELECT customer FROM upi_payments
UNION
SELECT customer FROM card_payments
ORDER BY customer;
-- TODO: only customers present in both`,
          expected: ` customer
-----------
 Asha Rao
 Zoya Khan
(2 rows)`,
          hints: [
            "You want the rows common to both results.",
            "Replace `UNION` with `INTERSECT`.",
          ],
          solution: `SELECT customer FROM upi_payments
INTERSECT
SELECT customer FROM card_payments
ORDER BY customer;`,
          explain: "`INTERSECT` keeps rows that appear in both inputs, deduplicated. The same answer as `WHERE customer IN (SELECT customer FROM card_payments)` plus `DISTINCT`, written as set algebra.",
        },
        {
          id: "reconcile-emails",
          title: "Reconcile CRM against billing",
          task: "Compare the two email lists after normalising case and surrounding spaces. Return `email` (normalised) and `issue`: `missing in billing` for CRM emails that billing lacks and `missing in crm` for billing emails the CRM lacks. Sort by issue, then email.",
          starter: `SELECT email, 'missing in billing' AS issue FROM crm_contacts
EXCEPT
SELECT email, 'missing in billing' FROM billing_accounts
ORDER BY issue, email;
-- TODO: normalise, and report both directions`,
          expected: `      email       |       issue
------------------+--------------------
 dev@example.in   | missing in billing
 isha@example.in  | missing in billing
 arjun@example.in | missing in crm
 kabir@example.in | missing in crm
(4 rows)`,
          hints: [
            "Normalise inside each branch: `lower(trim(email))`. Without it Ravi, Meera and Zoya look like mismatches.",
            "Compute `crm EXCEPT billing` and `billing EXCEPT crm` as two subqueries, label each, and stack them with `UNION ALL`.",
            "Wrap each `EXCEPT` in parentheses or a subquery in `FROM`, so the label is added after the difference is taken.",
          ],
          solution: `SELECT email, 'missing in billing' AS issue
FROM (SELECT lower(trim(email)) AS email FROM crm_contacts
      EXCEPT
      SELECT lower(trim(email)) FROM billing_accounts) AS crm_only
UNION ALL
SELECT email, 'missing in crm'
FROM (SELECT lower(trim(email)) AS email FROM billing_accounts
      EXCEPT
      SELECT lower(trim(email)) FROM crm_contacts) AS billing_only
ORDER BY issue, email;`,
          explain: "`EXCEPT` is one-directional, so a full diff needs both directions. Normalising first turns ten apparent mismatches into the four real ones; in production you would also store the normalised form (or use a case-insensitive unique index) so the drift cannot recur.",
        },
      ],
      interview: [
        { q: "UNION vs UNION ALL?", a: "UNION removes duplicate rows, which costs a sort or hash over the combined result; UNION ALL appends without checking. Use UNION ALL unless you specifically need deduplication, and remember UNION can drop genuinely repeated rows." },
        { q: "How would you find rows that differ between two tables with the same structure?", a: "`(SELECT * FROM a EXCEPT SELECT * FROM b) UNION ALL (SELECT * FROM b EXCEPT SELECT * FROM a)`, labelled by side. EXCEPT compares whole rows and treats NULLs as equal, so it is a null-safe diff; normalise keys first if formats differ." },
      ],
    },
    {
      id: "upserts",
      title: "Upserts, ON CONFLICT & MERGE",
      summary: "Insert-or-update in one atomic statement, and make writes safe to retry.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS payment_events CASCADE;
DROP TABLE IF EXISTS daily_spend CASCADE;
DROP TABLE IF EXISTS todays_txns CASCADE;
DROP TABLE IF EXISTS subscriptions CASCADE;
DROP TABLE IF EXISTS merchants CASCADE;
DROP TABLE IF EXISTS merchant_feed CASCADE;

CREATE TABLE payment_events (            -- webhook deliveries from a payment gateway
  event_id     text PRIMARY KEY,
  account_id   int NOT NULL,
  amount       numeric(12,2) NOT NULL,
  received_at  timestamptz NOT NULL
);

CREATE TABLE daily_spend (
  customer_id  int,
  day          date,
  total        numeric(12,2) NOT NULL,
  txn_count    int NOT NULL,
  PRIMARY KEY (customer_id, day)
);

CREATE TABLE todays_txns (               -- staging: today's card swipes
  customer_id  int NOT NULL,
  day          date NOT NULL,
  amount       numeric(12,2) NOT NULL
);

CREATE TABLE subscriptions (
  id           int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id  int NOT NULL,
  plan         text NOT NULL,
  active       boolean NOT NULL,
  started_on   date NOT NULL
);
-- at most one ACTIVE subscription per customer; any number of old ones
CREATE UNIQUE INDEX one_active_subscription ON subscriptions (customer_id) WHERE active;

CREATE TABLE merchants (
  id       int PRIMARY KEY,
  name     text NOT NULL,
  mdr_pct  numeric(4,2) NOT NULL,
  city     text NOT NULL
);

CREATE TABLE merchant_feed (             -- daily file from the acquiring bank
  id       int PRIMARY KEY,
  name     text NOT NULL,
  mdr_pct  numeric(4,2) NOT NULL,
  city     text NOT NULL,
  status   text NOT NULL                 -- 'open' or 'closed'
);

INSERT INTO payment_events (event_id, account_id, amount, received_at) VALUES
  ('evt_1001', 1, 2500.00, '2025-03-20 10:00:00+05:30'),
  ('evt_1002', 2, 1820.50, '2025-03-20 10:05:00+05:30'),
  ('evt_1003', 3,  650.00, '2025-03-20 10:07:00+05:30');

INSERT INTO daily_spend (customer_id, day, total, txn_count) VALUES
  (1, '2025-03-20', 2450.00, 2),
  (2, '2025-03-20', 1820.50, 1);

INSERT INTO todays_txns (customer_id, day, amount) VALUES
  (1, '2025-03-20',  650.00),
  (1, '2025-03-20', 1200.00),
  (2, '2025-03-20',  300.00),
  (3, '2025-03-20', 4599.00),
  (3, '2025-03-20',  150.00);

INSERT INTO subscriptions (customer_id, plan, active, started_on) VALUES
  (1, 'basic',   false, '2024-01-01'),
  (1, 'premium', true,  '2024-06-01'),
  (2, 'basic',   true,  '2024-03-15'),
  (3, 'gold',    false, '2023-09-09');

INSERT INTO merchants (id, name, mdr_pct, city) VALUES
  (1, 'Chai Point',  1.50, 'Bengaluru'),
  (2, 'Kirana Mart', 0.80, 'Pune'),
  (3, 'Swift Cabs',  2.00, 'Mumbai'),
  (4, 'BookNook',    1.20, 'Delhi');

INSERT INTO merchant_feed (id, name, mdr_pct, city, status) VALUES
  (2, 'Kirana Mart', 0.90, 'Pune',    'open'),
  (3, 'Swift Cabs',  2.00, 'Mumbai',  'closed'),
  (5, 'Dosa Hub',    1.10, 'Chennai', 'open'),
  (6, 'Old Mill',    1.00, 'Indore',  'closed');`,
      theory: [
        { type: "p", text: "An **upsert** inserts a row, or updates it if it already exists. Doing that as `SELECT` then `INSERT`/`UPDATE` in application code is racy: two requests can both see \"not there\" and both insert. `INSERT ... ON CONFLICT` makes the decision atomically inside the database, using a unique index to detect the clash." },
        { type: "code", label: "ON CONFLICT", code: "INSERT INTO daily_spend (customer_id, day, total, txn_count)\nVALUES (1, '2025-03-20', 650.00, 1)\nON CONFLICT (customer_id, day)                      -- conflict target: a unique index's columns\nDO UPDATE SET total     = daily_spend.total + EXCLUDED.total,\n              txn_count = daily_spend.txn_count + EXCLUDED.txn_count\nWHERE daily_spend.total < 1000000;                  -- optional: only update when...\n\nINSERT INTO payment_events (...) VALUES (...)\nON CONFLICT (event_id) DO NOTHING;                  -- idempotent: a retry is a no-op" },
        { type: "list", items: [
          "`EXCLUDED` is the row you tried to insert; the table name (or alias) refers to the existing row.",
          "The conflict target must match a unique index or constraint exactly. `ON CONFLICT ON CONSTRAINT name` is the alternative.",
          "For a **partial** unique index, repeat its predicate: `ON CONFLICT (customer_id) WHERE active`.",
          "`DO NOTHING` without a target swallows a conflict on any unique index; `DO UPDATE` always needs a target.",
        ] },
        { type: "warn", text: "One `INSERT ... ON CONFLICT DO UPDATE` may not touch the same row twice. If the incoming batch has two rows for the same key you get `ON CONFLICT DO UPDATE command cannot affect row a second time`: aggregate or deduplicate the batch first." },
        { type: "h", text: "Idempotent writes" },
        { type: "p", text: "Payment gateways, queues and mobile clients retry. If every message carries an id (`event_id`, an idempotency key) and that id is a unique key, `ON CONFLICT DO NOTHING` turns a duplicate delivery into a no-op, giving effectively-once processing on top of at-least-once delivery." },
        { type: "h", text: "MERGE (PostgreSQL 15+)" },
        { type: "p", text: "`MERGE` syncs a target table from a source in one statement, with separate actions for matched and unmatched rows, including `DELETE`. It is ideal for batch syncs from a feed. Unlike `ON CONFLICT` it does not use the unique index for concurrency control, so two concurrent `MERGE`s can still both try to insert the same key; for concurrent single-row upserts stay with `ON CONFLICT`." },
        { type: "code", label: "MERGE", code: "MERGE INTO merchants m\nUSING merchant_feed f ON f.id = m.id\nWHEN MATCHED AND f.status = 'closed' THEN DELETE\nWHEN MATCHED THEN UPDATE SET mdr_pct = f.mdr_pct\nWHEN NOT MATCHED THEN INSERT (id, name, mdr_pct, city) VALUES (f.id, f.name, f.mdr_pct, f.city);" },
        { type: "tip", text: "Was it an insert or an update? `RETURNING (xmax = 0) AS inserted` is a well-known Postgres trick: a freshly inserted row version has no deleting transaction. In PG17, `MERGE ... RETURNING merge_action()` tells you directly." },
      ],
      example: {
        title: "Upsert MDR rates and see which rows were new",
        code: `WITH upserted AS (
  INSERT INTO merchants (id, name, mdr_pct, city) VALUES
    (2, 'Kirana Mart', 0.95, 'Pune'),
    (5, 'Dosa Hub',    1.10, 'Chennai')
  ON CONFLICT (id) DO UPDATE SET mdr_pct = EXCLUDED.mdr_pct
  RETURNING id, name, mdr_pct, (xmax = 0) AS inserted
)
SELECT id, name, mdr_pct, inserted
FROM upserted
ORDER BY id;`,
        output: ` id |    name     | mdr_pct | inserted
----+-------------+---------+----------
  2 | Kirana Mart |    0.95 | f
  5 | Dosa Hub    |    1.10 | t
(2 rows)`,
        notes: [
          "Merchant 2 existed, so only its `mdr_pct` changed; merchant 5 was inserted.",
          "Run it twice and both rows report `f`: the statement is safe to repeat.",
        ],
      },
      challenges: [
        {
          id: "idempotent-events",
          title: "Survive webhook retries",
          task: "The gateway redelivered a batch: `evt_1002` (received 10:15), `evt_1004` (account 4, 4599.00, 10:20), `evt_1003` (received 10:21) and `evt_1005` (account 1, 980.00, 10:22), all on 2025-03-20 IST (`+05:30`). Store the new events and leave already-stored events **exactly as first received**.",
          check: "verify",
          starter: `INSERT INTO payment_events (event_id, account_id, amount, received_at) VALUES
  ('evt_1002', 2, 1820.50, '2025-03-20 10:15:00+05:30'),
  ('evt_1004', 4, 4599.00, '2025-03-20 10:20:00+05:30'),
  ('evt_1003', 3,  650.00, '2025-03-20 10:21:00+05:30'),
  ('evt_1005', 1,  980.00, '2025-03-20 10:22:00+05:30')
ON CONFLICT (event_id) DO UPDATE SET received_at = EXCLUDED.received_at;
-- TODO: a retry must not change what was stored`,
          verify: `SELECT event_id, account_id, amount,
       to_char(received_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') AS received_ist
FROM payment_events
ORDER BY event_id;`,
          expected: ` event_id | account_id | amount  |   received_ist
----------+------------+---------+------------------
 evt_1001 |          1 | 2500.00 | 2025-03-20 10:00
 evt_1002 |          2 | 1820.50 | 2025-03-20 10:05
 evt_1003 |          3 |  650.00 | 2025-03-20 10:07
 evt_1004 |          4 | 4599.00 | 2025-03-20 10:20
 evt_1005 |          1 |  980.00 | 2025-03-20 10:22
(5 rows)`,
          hints: [
            "A redelivered event is a duplicate, not a correction: nothing about the stored row should change.",
            "Replace the `DO UPDATE SET ...` with `DO NOTHING`.",
          ],
          solution: `INSERT INTO payment_events (event_id, account_id, amount, received_at) VALUES
  ('evt_1002', 2, 1820.50, '2025-03-20 10:15:00+05:30'),
  ('evt_1004', 4, 4599.00, '2025-03-20 10:20:00+05:30'),
  ('evt_1003', 3,  650.00, '2025-03-20 10:21:00+05:30'),
  ('evt_1005', 1,  980.00, '2025-03-20 10:22:00+05:30')
ON CONFLICT (event_id) DO NOTHING;`,
          explain: "With the event id as primary key, `DO NOTHING` makes the insert idempotent: duplicates are skipped and new events are stored, all in one atomic statement with no race. The verify query prints times in IST with `AT TIME ZONE`, so the result does not depend on your session's time zone.",
        },
        {
          id: "accumulate-spend",
          title: "Fold today's swipes into daily totals",
          task: "Add every row of `todays_txns` into `daily_spend`: for each customer and day, increase `total` by the amounts and `txn_count` by the number of swipes, creating the row if it does not exist yet.",
          check: "verify",
          starter: `INSERT INTO daily_spend (customer_id, day, total, txn_count)
SELECT customer_id, day, amount, 1
FROM todays_txns
ON CONFLICT DO NOTHING;
-- TODO: accumulate into existing rows instead of skipping them`,
          verify: `SELECT customer_id, day, total, txn_count FROM daily_spend ORDER BY customer_id, day;`,
          expected: ` customer_id |    day     |  total  | txn_count
-------------+------------+---------+-----------
           1 | 2025-03-20 | 4300.00 |         4
           2 | 2025-03-20 | 2120.50 |         2
           3 | 2025-03-20 | 4749.00 |         2
(3 rows)`,
          hints: [
            "`ON CONFLICT (customer_id, day) DO UPDATE SET total = daily_spend.total + EXCLUDED.total, ...`.",
            "Run that directly on `todays_txns` and Postgres complains that the command cannot affect a row a second time: customers 1 and 3 have two swipes each.",
            "Aggregate the batch first: `SELECT customer_id, day, sum(amount), count(*) FROM todays_txns GROUP BY customer_id, day`.",
          ],
          solution: `INSERT INTO daily_spend (customer_id, day, total, txn_count)
SELECT customer_id, day, sum(amount), count(*)
FROM todays_txns
GROUP BY customer_id, day
ON CONFLICT (customer_id, day) DO UPDATE
SET total     = daily_spend.total + EXCLUDED.total,
    txn_count = daily_spend.txn_count + EXCLUDED.txn_count;`,
          explain: "Grouping collapses the batch to one row per key, which is what `DO UPDATE` requires. `EXCLUDED` holds the aggregated incoming row, `daily_spend.*` the stored one, so customer 1 goes from 2 swipes / ₹2,450 to 4 / ₹4,300, and customer 3 gets a fresh row.",
        },
        {
          id: "one-active-plan",
          title: "Change plans with a partial unique index",
          task: "Starting `2025-04-01`, customer 2 moves to `gold` and customer 3 to `premium`. Each customer has at most one **active** subscription (enforced by the partial index `one_active_subscription`): update the active row if there is one, otherwise insert a new active row. Do it in one statement.",
          check: "verify",
          starter: `INSERT INTO subscriptions (customer_id, plan, active, started_on) VALUES
  (2, 'gold',    true, '2025-04-01'),
  (3, 'premium', true, '2025-04-01')
ON CONFLICT DO NOTHING;
-- TODO: customer 2's active plan must change too`,
          verify: `SELECT id, customer_id, plan, active, started_on FROM subscriptions ORDER BY id;`,
          expected: ` id | customer_id |  plan   | active | started_on
----+-------------+---------+--------+------------
  1 |           1 | basic   | f      | 2024-01-01
  2 |           1 | premium | t      | 2024-06-01
  3 |           2 | gold    | t      | 2025-04-01
  4 |           3 | gold    | f      | 2023-09-09
  6 |           3 | premium | t      | 2025-04-01
(5 rows)`,
          hints: [
            "`DO UPDATE` needs a conflict target, and the only unique index on `customer_id` is partial.",
            "Repeat the index predicate in the target: `ON CONFLICT (customer_id) WHERE active`.",
            "Then `DO UPDATE SET plan = EXCLUDED.plan, started_on = EXCLUDED.started_on`.",
          ],
          solution: `INSERT INTO subscriptions (customer_id, plan, active, started_on) VALUES
  (2, 'gold',    true, '2025-04-01'),
  (3, 'premium', true, '2025-04-01')
ON CONFLICT (customer_id) WHERE active DO UPDATE
SET plan       = EXCLUDED.plan,
    started_on = EXCLUDED.started_on;`,
          explain: "Postgres infers the arbiter index from the target columns **and** the predicate, so `(customer_id) WHERE active` selects `one_active_subscription`. Customer 3's only row is inactive, so the partial index has no entry for them and a new row is inserted; customer 2's active row is updated in place. Note the new row got id 6, not 5: the attempted insert for customer 2 consumed identity value 5 before the conflict turned it into an update. Gaps in identity columns are normal.",
        },
        {
          id: "merge-merchant-feed",
          title: "Sync merchants from the bank's feed",
          task: "Apply `merchant_feed` to `merchants` with one `MERGE`: merchants in the feed marked `closed` are deleted; other merchants in the feed get the feed's name, MDR and city; new `open` merchants are inserted; new `closed` ones are ignored. Merchants not in the feed stay untouched.",
          check: "verify",
          starter: `MERGE INTO merchants m
USING merchant_feed f ON f.id = m.id
WHEN MATCHED THEN
  UPDATE SET name = f.name, mdr_pct = f.mdr_pct, city = f.city;
-- TODO: delete closed merchants, insert new open ones`,
          verify: `SELECT id, name, mdr_pct, city FROM merchants ORDER BY id;`,
          expected: ` id |    name     | mdr_pct |   city
----+-------------+---------+-----------
  1 | Chai Point  |    1.50 | Bengaluru
  2 | Kirana Mart |    0.90 | Pune
  4 | BookNook    |    1.20 | Delhi
  5 | Dosa Hub    |    1.10 | Chennai
(4 rows)`,
          hints: [
            "`WHEN` clauses are checked in order and the first match wins, so put `WHEN MATCHED AND f.status = 'closed' THEN DELETE` before the plain `WHEN MATCHED`.",
            "Unmatched feed rows: `WHEN NOT MATCHED AND f.status = 'open' THEN INSERT (...) VALUES (...)`.",
            "A feed row that matches no `WHEN` clause (a new closed merchant) is simply skipped.",
          ],
          solution: `MERGE INTO merchants m
USING merchant_feed f ON f.id = m.id
WHEN MATCHED AND f.status = 'closed' THEN
  DELETE
WHEN MATCHED THEN
  UPDATE SET name = f.name, mdr_pct = f.mdr_pct, city = f.city
WHEN NOT MATCHED AND f.status = 'open' THEN
  INSERT (id, name, mdr_pct, city) VALUES (f.id, f.name, f.mdr_pct, f.city);`,
          explain: "`MERGE` evaluates each source row once, picks the first `WHEN` clause whose condition holds and performs that action: Swift Cabs is deleted, Kirana Mart's MDR becomes 0.90, Dosa Hub is inserted and Old Mill is ignored. Chai Point and BookNook are not in the source, so no clause applies to them (PG17 adds `WHEN NOT MATCHED BY SOURCE` if you want to act on those too).",
        },
      ],
      interview: [
        { q: "How do you make a payment webhook handler idempotent in Postgres?", a: "Store the provider's event id (or a client idempotency key) under a unique constraint and insert with `ON CONFLICT (event_id) DO NOTHING`, in the same transaction as the side effects. A redelivery then inserts nothing, and you can check the affected row count to skip reprocessing." },
        { q: "Why not SELECT first and then INSERT or UPDATE?", a: "Between the SELECT and the write another transaction can insert the same key, so you get a unique violation or a duplicate. ON CONFLICT resolves the race atomically using the unique index (it waits for the competing insert and then updates or skips)." },
        { q: "ON CONFLICT vs MERGE?", a: "ON CONFLICT is Postgres-specific, needs a unique index and is concurrency-safe for upserts. MERGE (SQL standard, PG15+) handles richer sync logic, including DELETE and conditional actions, from a source table, but does not by itself protect against concurrent inserts of the same key." },
      ],
    },
    {
      id: "keys-normalisation",
      title: "Keys, Foreign Keys & Normalisation",
      summary: "Choose keys, enforce relationships with foreign keys, and split messy tables into clean ones.",
      minutes: 40,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS cards CASCADE;
DROP TABLE IF EXISTS orphan_transactions CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS relationship_managers CASCADE;
DROP TABLE IF EXISTS contacts_raw CASCADE;
DROP TABLE IF EXISTS customer_phones CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS shoppers CASCADE;
DROP TABLE IF EXISTS merchants CASCADE;
DROP TABLE IF EXISTS orders_raw CASCADE;

-- A schema that grew without foreign keys.
CREATE TABLE relationship_managers (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL, city text NOT NULL, rm_id int);
CREATE TABLE accounts  (id int PRIMARY KEY, customer_id int NOT NULL, type text NOT NULL, balance numeric(12,2) NOT NULL);
CREATE TABLE cards     (id int PRIMARY KEY, account_id int NOT NULL, last4 char(4) NOT NULL);
CREATE TABLE transactions        (id int PRIMARY KEY, account_id int NOT NULL, amount numeric(12,2) NOT NULL);
CREATE TABLE orphan_transactions (id int PRIMARY KEY, account_id int NOT NULL, amount numeric(12,2) NOT NULL);

INSERT INTO relationship_managers (id, name) VALUES (1, 'Neha Gupta'), (2, 'Rahul Verma');
INSERT INTO customers (id, name, city, rm_id) VALUES
  (1, 'Asha Rao',   'Mumbai',    1),
  (2, 'Ravi Kumar', 'Pune',      1),
  (3, 'Meera Iyer', 'Bengaluru', 2),
  (4, 'Kabir Shah', 'Mumbai',    NULL);
INSERT INTO accounts (id, customer_id, type, balance) VALUES
  (101, 1, 'savings', 125000.00),
  (102, 1, 'fd',      300000.00),
  (103, 2, 'savings',   8200.50),
  (104, 3, 'current',  56000.00);
INSERT INTO cards (id, account_id, last4) VALUES
  (1, 101, '4821'), (2, 103, '9930'), (3, 103, '1177'), (4, 104, '5050');
INSERT INTO transactions (id, account_id, amount) VALUES
  (1, 101,  2450.00),
  (2, 103,  1820.50),
  (3, 999,  5000.00),   -- account 999 never existed
  (4, 104, 12999.00),
  (5, 998,   750.00),   -- neither did 998
  (6, 102, 18500.00);

-- 1NF violation: several phone numbers packed into one column.
CREATE TABLE contacts_raw (customer_id int PRIMARY KEY, phones text NOT NULL);
INSERT INTO contacts_raw (customer_id, phones) VALUES
  (1, '98200 11111, 022 2345 6789'),
  (2, '98220 44444'),
  (3, '98450 22222,080 4123 9999 , 98450 22223'),
  (4, '');
CREATE TABLE customer_phones (
  customer_id  int,
  phone        text,
  PRIMARY KEY (customer_id, phone)
);

-- A spreadsheet export: every order repeats the customer's and the merchant's details.
CREATE TABLE orders_raw (
  order_id           int PRIMARY KEY,
  order_date         date NOT NULL,
  customer_email     text NOT NULL,
  customer_name      text NOT NULL,
  customer_city      text NOT NULL,
  merchant_code      text NOT NULL,
  merchant_name      text NOT NULL,
  merchant_category  text NOT NULL,
  amount             numeric(12,2) NOT NULL
);
INSERT INTO orders_raw VALUES
  (1001, '2025-03-01', 'asha@example.in',  'Asha Rao',   'Mumbai',    'M01', 'BigBasket', 'groceries',    2450.00),
  (1002, '2025-03-01', 'ravi@example.in',  'Ravi Kumar', 'Pune',      'M02', 'Croma',     'electronics', 12999.00),
  (1003, '2025-03-02', 'asha@example.in',  'Asha Rao',   'Mumbai',    'M02', 'Croma',     'electronics',  8750.00),
  (1004, '2025-03-03', 'meera@example.in', 'Meera Iyer', 'Bengaluru', 'M03', 'Zomato',    'food',          650.00),
  (1005, '2025-03-03', 'ravi@example.in',  'Ravi Kumar', 'Pune',      'M01', 'BigBasket', 'groceries',    1820.50),
  (1006, '2025-03-04', 'zoya@example.in',  'Zoya Khan',  'Delhi',     'M03', 'Zomato',    'food',          980.00),
  (1007, '2025-03-05', 'asha@example.in',  'Asha Rao',   'Mumbai',    'M04', 'IndiGo',    'travel',      18500.00);

-- The normalised target for orders_raw (empty for now).
CREATE TABLE merchants (
  code      text PRIMARY KEY,                 -- natural key from the acquirer
  name      text NOT NULL,
  category  text NOT NULL
);
CREATE TABLE shoppers (
  id     int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,   -- surrogate key
  email  text NOT NULL UNIQUE,                           -- natural key, still enforced
  name   text NOT NULL,
  city   text NOT NULL
);
CREATE TABLE orders (
  order_id       int PRIMARY KEY,
  order_date     date NOT NULL,
  shopper_id     int NOT NULL REFERENCES shoppers (id),
  merchant_code  text NOT NULL REFERENCES merchants (code),
  amount         numeric(12,2) NOT NULL
);`,
      theory: [
        { type: "p", text: "A **primary key** identifies a row: unique, never NULL, and ideally never changing. A **natural key** comes from the real world (PAN, IFSC, email, merchant code); a **surrogate key** is a meaningless generated id. Most production schemas use a surrogate primary key for joins and still enforce natural keys with `UNIQUE`, because emails and phone numbers change while foreign keys pointing at them should not." },
        { type: "h", text: "Foreign keys" },
        { type: "p", text: "`REFERENCES parent (id)` guarantees every child value exists in the parent (NULLs are allowed unless the column is `NOT NULL`). The `ON DELETE` action decides what happens to children when a parent row is deleted:" },
        { type: "list", items: [
          "`NO ACTION` (default) / `RESTRICT`: refuse the delete while children exist. Right for money: you never want deleting a customer to erase their accounts.",
          "`CASCADE`: delete the children too. Right for parts that cannot exist alone (cards of a closed account, line items of an order).",
          "`SET NULL` / `SET DEFAULT`: keep the child but detach it. Right for optional links (the customer's relationship manager leaves).",
        ] },
        { type: "code", label: "adding foreign keys to existing tables", code: "ALTER TABLE cards\n  ADD CONSTRAINT cards_account_fk FOREIGN KEY (account_id)\n  REFERENCES accounts (id) ON DELETE CASCADE;\n\n-- on a big table: add without checking old rows (short lock), then validate separately\nALTER TABLE transactions ADD FOREIGN KEY (account_id) REFERENCES accounts (id) NOT VALID;\nALTER TABLE transactions VALIDATE CONSTRAINT transactions_account_id_fkey;" },
        { type: "warn", text: "Postgres indexes the referenced (parent) key automatically but **not** the referencing column. Without an index on `cards.account_id`, every delete of an account scans the whole `cards` table to check or cascade. Index your foreign key columns." },
        { type: "h", text: "Normal forms in one paragraph each" },
        { type: "list", items: [
          "**1NF**: every column holds one atomic value: no comma-separated lists, no `phone1`, `phone2`, `phone3` columns. Repeating values become rows in a child table.",
          "**2NF**: with a composite key, every non-key column depends on the **whole** key (in `order_items(order_id, product_id, product_name)`, `product_name` depends on `product_id` alone, so it belongs in `products`).",
          "**3NF**: non-key columns depend on the key and **nothing but** the key. If `merchant_name` is determined by `merchant_code`, it lives in `merchants`, not in every order.",
        ] },
        { type: "p", text: "Redundancy causes **anomalies**: update a merchant's category in one order but not the others and the data contradicts itself; delete a merchant's last order and you lose the merchant. Normalising removes them. Denormalise deliberately, for read performance or history: an order should keep the **price paid** even if the product's price changes later, and reporting tables or materialized views may duplicate data on purpose." },
        { type: "tip", text: "When asked to design a schema in an interview, start in 3NF, name the keys and foreign key actions out loud, then mention which columns you would denormalise (snapshot prices, cached counters) and how you would keep them correct." },
      ],
      example: {
        title: "Spot the redundancy in the spreadsheet export",
        code: `SELECT merchant_code, merchant_name, merchant_category, count(*) AS copies
FROM orders_raw
GROUP BY merchant_code, merchant_name, merchant_category
ORDER BY merchant_code;`,
        output: ` merchant_code | merchant_name | merchant_category | copies
---------------+---------------+-------------------+--------
 M01           | BigBasket     | groceries         |      2
 M02           | Croma         | electronics       |      2
 M03           | Zomato        | food              |      2
 M04           | IndiGo        | travel            |      1
(4 rows)`,
        notes: [
          "Each merchant's name and category is stored once per order: the same fact repeated, which is a 3NF violation.",
          "If one copy were edited, this query would show two rows for the same code: an update anomaly made visible.",
        ],
      },
      challenges: [
        {
          id: "add-foreign-keys",
          title: "Add foreign keys with the right delete rules",
          task: "Add three foreign keys: `customers.rm_id` → `relationship_managers` (if the RM leaves, keep the customer but clear `rm_id`); `accounts.customer_id` → `customers` (deleting a customer who has accounts must be refused); `cards.account_id` → `accounts` (deleting an account deletes its cards). The check then tries some deletes and inserts.",
          check: "verify",
          starter: `ALTER TABLE accounts
  ADD FOREIGN KEY (customer_id) REFERENCES customers (id);
-- TODO: the RM link and the cards link, each with the right ON DELETE action`,
          verify: `CREATE FUNCTION attempt(stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE stmt;
  RETURN 'ok';
EXCEPTION
  WHEN foreign_key_violation THEN RETURN 'rejected: foreign key';
END $$;

SELECT n, label, attempt(stmt) AS outcome
FROM (VALUES
  (1, 'delete RM 1',             'DELETE FROM relationship_managers WHERE id = 1'),
  (2, 'delete account 103',      'DELETE FROM accounts WHERE id = 103'),
  (3, 'delete customer 1',       'DELETE FROM customers WHERE id = 1'),
  (4, 'account for customer 99', $q$INSERT INTO accounts VALUES (200, 99, 'savings', 0)$q$)
) AS t(n, label, stmt)
ORDER BY n;

SELECT id, name, rm_id FROM customers ORDER BY id;

SELECT id, account_id, last4 FROM cards ORDER BY id;`,
          expected: ` n |          label          |        outcome
---+-------------------------+-----------------------
 1 | delete RM 1             | ok
 2 | delete account 103      | ok
 3 | delete customer 1       | rejected: foreign key
 4 | account for customer 99 | rejected: foreign key
(4 rows)

 id |    name    | rm_id
----+------------+-------
  1 | Asha Rao   |
  2 | Ravi Kumar |
  3 | Meera Iyer |     2
  4 | Kabir Shah |
(4 rows)

 id | account_id | last4
----+------------+-------
  1 |        101 | 4821
  4 |        104 | 5050
(2 rows)`,
          hints: [
            "Syntax: `ALTER TABLE child ADD FOREIGN KEY (col) REFERENCES parent (id) ON DELETE ...`.",
            "RM link: `ON DELETE SET NULL`. Cards link: `ON DELETE CASCADE`.",
            "For accounts, the default (`NO ACTION`) already refuses the delete; writing `ON DELETE RESTRICT` states the intent explicitly.",
          ],
          solution: `ALTER TABLE customers
  ADD FOREIGN KEY (rm_id) REFERENCES relationship_managers (id) ON DELETE SET NULL;

ALTER TABLE accounts
  ADD FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT;

ALTER TABLE cards
  ADD FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE;

CREATE INDEX ON accounts (customer_id);
CREATE INDEX ON cards (account_id);`,
          explain: "Deleting Neha Gupta cleared `rm_id` for Asha and Ravi; deleting account 103 cascaded to its two cards; deleting Asha was refused because she still has accounts; and an account for a non-existent customer could not be created. The two indexes are not checked, but they keep those cascades and checks from scanning the child tables.",
        },
        {
          id: "orphans-before-fk",
          title: "Clean up orphans, then add the key",
          task: "`ALTER TABLE transactions ADD FOREIGN KEY (account_id) REFERENCES accounts (id)` fails because some transactions point at accounts that do not exist. Move those orphan rows into `orphan_transactions` (removing them from `transactions`), then add the foreign key.",
          check: "verify",
          starter: `SELECT t.id, t.account_id, t.amount
FROM transactions t
LEFT JOIN accounts a ON a.id = t.account_id
WHERE a.id IS NULL
ORDER BY t.id;
-- these are the orphans; TODO: move them, then add the foreign key`,
          verify: `SELECT id, account_id, amount FROM orphan_transactions ORDER BY id;

SELECT id, account_id, amount FROM transactions ORDER BY id;

SELECT pg_get_constraintdef(oid) AS foreign_key
FROM pg_constraint
WHERE conrelid = 'transactions'::regclass AND contype = 'f';`,
          expected: ` id | account_id | amount
----+------------+---------
  3 |        999 | 5000.00
  5 |        998 |  750.00
(2 rows)

 id | account_id |  amount
----+------------+----------
  1 |        101 |  2450.00
  2 |        103 |  1820.50
  4 |        104 | 12999.00
  6 |        102 | 18500.00
(4 rows)

                   foreign_key
--------------------------------------------------
 FOREIGN KEY (account_id) REFERENCES accounts(id)
(1 row)`,
          hints: [
            "Use a data-modifying CTE: `WITH moved AS (DELETE FROM transactions t WHERE NOT EXISTS (...) RETURNING t.*) INSERT INTO orphan_transactions SELECT * FROM moved;`",
            "The `NOT EXISTS` subquery: `SELECT 1 FROM accounts a WHERE a.id = t.account_id`.",
            "Once no orphans remain, the `ALTER TABLE ... ADD FOREIGN KEY` succeeds.",
          ],
          solution: `BEGIN;

WITH moved AS (
  DELETE FROM transactions t
  WHERE NOT EXISTS (SELECT 1 FROM accounts a WHERE a.id = t.account_id)
  RETURNING t.id, t.account_id, t.amount
)
INSERT INTO orphan_transactions (id, account_id, amount)
SELECT id, account_id, amount FROM moved;

ALTER TABLE transactions
  ADD FOREIGN KEY (account_id) REFERENCES accounts (id);

COMMIT;`,
          explain: "Adding a foreign key validates every existing row, so the orphans must go first. Quarantining them (instead of deleting) keeps the money trail for investigation. On a large table you would add the key as `NOT VALID` first to block new orphans immediately, clean up, then `VALIDATE CONSTRAINT`, which takes a weaker lock.",
        },
        {
          id: "first-normal-form",
          title: "Split packed phone numbers (1NF)",
          task: "`contacts_raw.phones` holds comma-separated numbers with stray spaces. Fill `customer_phones` with one row per customer and phone number, trimmed, skipping empty values.",
          check: "verify",
          starter: `INSERT INTO customer_phones (customer_id, phone)
SELECT customer_id, phones
FROM contacts_raw
WHERE phones <> '';
-- TODO: one row per number, not one row per customer`,
          verify: `SELECT customer_id, phone FROM customer_phones ORDER BY customer_id, phone;`,
          expected: ` customer_id |     phone
-------------+---------------
           1 | 022 2345 6789
           1 | 98200 11111
           2 | 98220 44444
           3 | 080 4123 9999
           3 | 98450 22222
           3 | 98450 22223
(6 rows)`,
          hints: [
            "`string_to_table(phones, ',')` returns one row per comma-separated piece.",
            "Set-returning functions in `FROM` can refer to earlier tables: `FROM contacts_raw c, string_to_table(c.phones, ',') AS p(phone)`.",
            "`trim(p.phone)` removes the spaces; filter out `''` pieces after trimming.",
          ],
          solution: `INSERT INTO customer_phones (customer_id, phone)
SELECT c.customer_id, trim(p.phone)
FROM contacts_raw c,
     string_to_table(c.phones, ',') AS p(phone)
WHERE trim(p.phone) <> '';`,
          explain: "A function call in `FROM` is implicitly `LATERAL`, so it runs once per `contacts_raw` row and fans it out into rows. With one number per row you can index, validate and query numbers individually (`WHERE phone = ...`), which `LIKE '%...%'` on a packed string never does well.",
        },
        {
          id: "normalise-orders",
          title: "Normalise the spreadsheet export (3NF)",
          task: "Load `orders_raw` into the normalised tables `merchants`, `shoppers` and `orders` (see the setup). Each merchant and shopper must be stored once; `orders` references them by key. Let `shoppers.id` be generated.",
          check: "verify",
          starter: `INSERT INTO merchants (code, name, category)
SELECT DISTINCT merchant_code, merchant_name, merchant_category
FROM orders_raw;
-- TODO: load shoppers, then orders`,
          verify: `SELECT (SELECT count(*) FROM merchants) AS merchants,
       (SELECT count(*) FROM shoppers)  AS shoppers,
       (SELECT count(*) FROM orders)    AS orders;

SELECT o.order_id, o.order_date, s.email, s.city, m.name AS merchant, m.category, o.amount
FROM orders o
JOIN shoppers  s ON s.id = o.shopper_id
JOIN merchants m ON m.code = o.merchant_code
ORDER BY o.order_id;`,
          expected: ` merchants | shoppers | orders
-----------+----------+--------
         4 |        4 |      7
(1 row)

 order_id | order_date |      email       |   city    | merchant  |  category   |  amount
----------+------------+------------------+-----------+-----------+-------------+----------
     1001 | 2025-03-01 | asha@example.in  | Mumbai    | BigBasket | groceries   |  2450.00
     1002 | 2025-03-01 | ravi@example.in  | Pune      | Croma     | electronics | 12999.00
     1003 | 2025-03-02 | asha@example.in  | Mumbai    | Croma     | electronics |  8750.00
     1004 | 2025-03-03 | meera@example.in | Bengaluru | Zomato    | food        |   650.00
     1005 | 2025-03-03 | ravi@example.in  | Pune      | BigBasket | groceries   |  1820.50
     1006 | 2025-03-04 | zoya@example.in  | Delhi     | Zomato    | food        |   980.00
     1007 | 2025-03-05 | asha@example.in  | Mumbai    | IndiGo    | travel      | 18500.00
(7 rows)`,
          hints: [
            "Load parents before children: merchants and shoppers first, orders last, or the foreign keys reject the rows.",
            "`INSERT INTO shoppers (email, name, city) SELECT DISTINCT customer_email, customer_name, customer_city FROM orders_raw;` (leave `id` out: it is generated).",
            "For `orders`, join `orders_raw` to `shoppers` on the email to translate the natural key into the surrogate `shopper_id`.",
          ],
          solution: `BEGIN;

INSERT INTO merchants (code, name, category)
SELECT DISTINCT merchant_code, merchant_name, merchant_category
FROM orders_raw;

INSERT INTO shoppers (email, name, city)
SELECT DISTINCT customer_email, customer_name, customer_city
FROM orders_raw
ORDER BY customer_email;

INSERT INTO orders (order_id, order_date, shopper_id, merchant_code, amount)
SELECT r.order_id, r.order_date, s.id, r.merchant_code, r.amount
FROM orders_raw r
JOIN shoppers s ON s.email = r.customer_email;

COMMIT;`,
          explain: "Seven rows of repeated facts become 4 merchants, 4 shoppers and 7 slim orders, and the verify join reconstructs the original export exactly: normalisation loses no information. Each fact now lives in one place, so renaming a merchant is a one-row update. `DISTINCT` would fail loudly here (a unique violation) if the export disagreed with itself, e.g. one email with two cities, which is precisely the anomaly 3NF prevents.",
        },
      ],
      interview: [
        { q: "Natural or surrogate primary keys?", a: "Surrogate keys (identity/bigint or UUID) are stable, compact and never need cascading updates, so they are the usual primary key. Natural keys (email, PAN, merchant code) should still be enforced with UNIQUE constraints. Natural keys are fine as the PK when they are truly immutable and compact, like ISO currency codes." },
        { q: "Which ON DELETE action would you use for accounts → customers, and cards → accounts?", a: "Accounts → customers: RESTRICT/NO ACTION, because financial records must never vanish by cascade; close accounts explicitly. Cards → accounts: CASCADE (or soft-delete), because a card cannot exist without its account. Optional links such as a relationship manager: SET NULL." },
        { q: "What is 3NF and when would you denormalise?", a: "Every non-key column depends on the key, the whole key and nothing but the key, so each fact is stored once and update anomalies disappear. Denormalise deliberately for read-heavy paths (cached totals, reporting tables, materialized views) or to capture history (price at time of order), with a clear way to keep the copies correct." },
      ],
    },
  ],
};

export default level;
