// PostgreSQL & SQL · Level 5 — Transactions & concurrency. Schema: see src/data/practice/index.js.
// Anything that needs two sessions (blocking, lost updates, write skew, deadlocks) is a hand-run
// "Terminal A / Terminal B" walkthrough in the theory; every checked challenge runs in one session.
const level = {
  id: "sql-concurrency",
  title: "Transactions & concurrency",
  summary: "ACID transactions, isolation levels, row locks, deadlocks, advisory locks and how MVCC really works.",
  lessons: [
    {
      id: "transactions",
      title: "Transactions, savepoints & constraints",
      summary: "All-or-nothing money movement, partial rollback with savepoints, and constraints that wait until COMMIT.",
      minutes: 30,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS ledger_entries CASCADE;
DROP TABLE IF EXISTS payout_requests CASCADE;
DROP TABLE IF EXISTS beneficiaries CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;

CREATE TABLE accounts (
  id       int PRIMARY KEY,
  holder   text NOT NULL,
  balance  numeric(12,2) NOT NULL CHECK (balance >= 0)
);

CREATE TABLE ledger_entries (
  id          int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id  int NOT NULL REFERENCES accounts(id),
  amount      numeric(12,2) NOT NULL,   -- positive = credit, negative = debit
  memo        text NOT NULL
);

CREATE TABLE payout_requests (
  id          int PRIMARY KEY,
  account_id  int NOT NULL REFERENCES accounts(id),
  amount      numeric(12,2) NOT NULL,
  status      text NOT NULL DEFAULT 'pending'
);

CREATE TABLE beneficiaries (
  id          int PRIMARY KEY,
  account_id  int NOT NULL REFERENCES accounts(id),
  nickname    text NOT NULL,
  priority    int NOT NULL,
  CONSTRAINT beneficiaries_priority_key UNIQUE (account_id, priority) DEFERRABLE INITIALLY IMMEDIATE
);

INSERT INTO accounts (id, holder, balance) VALUES
  (1, 'Asha Rao',   50000.00),
  (2, 'Ravi Kumar', 12000.00),
  (3, 'Meera Iyer',   800.00),
  (4, 'Kabir Shah',     0.00);

INSERT INTO payout_requests (id, account_id, amount) VALUES
  (101, 1, 15000.00),
  (102, 3,  1200.00),
  (103, 2,  4000.00),
  (104, 3,   500.00);

INSERT INTO beneficiaries (id, account_id, nickname, priority) VALUES
  (1, 1, 'Mom',      1),
  (2, 1, 'Landlord', 2),
  (3, 1, 'Gym',      3);`,
      theory: [
        { type: "p", text: "A transaction groups statements so they succeed or fail as one unit. **ACID** names the guarantees: **Atomicity** (all or nothing), **Consistency** (constraints hold at commit), **Isolation** (concurrent transactions do not see each other's half-done work; next lesson) and **Durability** (once `COMMIT` returns, the change survives a crash because it is in the WAL)." },
        { type: "code", label: "an atomic transfer", code: "BEGIN;\nUPDATE accounts SET balance = balance - 5000 WHERE id = 1;\nUPDATE accounts SET balance = balance + 5000 WHERE id = 2;\nINSERT INTO ledger_entries (account_id, amount, memo)\nVALUES (1, -5000, 'transfer'), (2, 5000, 'transfer');\nCOMMIT;   -- or ROLLBACK; to throw all of it away" },
        { type: "h", text: "Autocommit" },
        { type: "p", text: "Outside `BEGIN … COMMIT`, every statement is its own transaction and commits immediately (autocommit). That is fine for a single `UPDATE`, but a transfer written as two autocommitted statements can crash in between and lose money. Drivers behave the same way: in Go, each `pool.Exec` outside a `pgx.Tx` is autocommitted." },
        { type: "h", text: "Errors abort the whole transaction" },
        { type: "p", text: "If any statement inside a transaction fails (a `CHECK` violation, a duplicate key, a typo), PostgreSQL marks the transaction as failed. Every later statement is rejected until you end the block, and `COMMIT` on a failed transaction actually performs a `ROLLBACK`." },
        { type: "code", label: "psql transcript (illustrative)", code: "practice=# BEGIN;\npractice=*# UPDATE accounts SET balance = balance - 5000 WHERE id = 3;\nERROR:  new row for relation \"accounts\" violates check constraint \"accounts_balance_check\"\npractice=!# SELECT 1;\nERROR:  current transaction is aborted, commands ignored until end of transaction block\npractice=!# COMMIT;\nROLLBACK" },
        { type: "h", text: "Savepoints: partial rollback" },
        { type: "p", text: "`SAVEPOINT name` marks a point inside a transaction. `ROLLBACK TO SAVEPOINT name` undoes everything after it (and clears the aborted state) while keeping the work before it; `RELEASE SAVEPOINT name` forgets the mark. In PL/pgSQL, a `BEGIN … EXCEPTION … END` block is an implicit savepoint: an error inside it rolls back just that block." },
        { type: "warn", text: "Savepoints are not free: each one starts a subtransaction. Hundreds of them in one transaction (an ORM wrapping every row, or a loop with `EXCEPTION` per row) can overflow the per-backend subtransaction cache and slow down every session's snapshots. Batch thoughtfully." },
        { type: "h", text: "Deferrable constraints" },
        { type: "p", text: "`UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY` and `EXCLUDE` constraints can be declared `DEFERRABLE`. Then `SET CONSTRAINTS name DEFERRED` inside a transaction postpones the check until `COMMIT`, so a swap that is temporarily inconsistent (two rows briefly sharing priority 2) is allowed as long as the final state is valid. `CHECK` and `NOT NULL` are never deferrable." },
        { type: "tip", text: "Sequences and identity columns are **not** transactional: a rolled-back `INSERT` still consumes its id. Gaps in ledger ids are normal; never use them to detect missing entries, use a separate gap-free counter if auditors need one." },
      ],
      example: {
        title: "Transfer ₹5,000 from Asha to Ravi, atomically",
        code: `BEGIN;
UPDATE accounts SET balance = balance - 5000 WHERE id = 1;
UPDATE accounts SET balance = balance + 5000 WHERE id = 2;
INSERT INTO ledger_entries (account_id, amount, memo)
VALUES (1, -5000, 'transfer to Ravi'),
       (2,  5000, 'transfer from Asha');
COMMIT;

SELECT id, holder, balance FROM accounts ORDER BY id;
SELECT id, account_id, amount, memo FROM ledger_entries ORDER BY id;`,
        output: ` id |   holder   | balance
----+------------+----------
  1 | Asha Rao   | 45000.00
  2 | Ravi Kumar | 17000.00
  3 | Meera Iyer |   800.00
  4 | Kabir Shah |     0.00
(4 rows)

 id | account_id |  amount  |        memo
----+------------+----------+--------------------
  1 |          1 | -5000.00 | transfer to Ravi
  2 |          2 |  5000.00 | transfer from Asha
(2 rows)`,
        notes: [
          "Both balances and both ledger rows become visible to other sessions at the same instant, at `COMMIT`.",
          "Double-entry habit: the ledger amounts of one transfer always sum to zero.",
        ],
      },
      challenges: [
        {
          id: "transfer-atomic",
          title: "Ravi pays his rent share",
          task: "Move ₹2,500 from Ravi (id 2) to Meera (id 3) in **one transaction**: debit, credit, and two `ledger_entries` rows with memo `'rent share'` (−2500 for Ravi, +2500 for Meera, in that order).",
          check: "verify",
          verify: `SELECT id, holder, balance FROM accounts ORDER BY id;
SELECT id, account_id, amount, memo FROM ledger_entries ORDER BY id;`,
          starter: `UPDATE accounts SET balance = balance - 2500 WHERE id = 2;
-- TODO: wrap in BEGIN/COMMIT, credit Meera and write both ledger rows`,
          expected: ` id |   holder   | balance
----+------------+----------
  1 | Asha Rao   | 50000.00
  2 | Ravi Kumar |  9500.00
  3 | Meera Iyer |  3300.00
  4 | Kabir Shah |     0.00
(4 rows)

 id | account_id |  amount  |    memo
----+------------+----------+------------
  1 |          2 | -2500.00 | rent share
  2 |          3 |  2500.00 | rent share
(2 rows)`,
          hints: [
            "Start with `BEGIN;` and finish with `COMMIT;`.",
            "Credit is `balance = balance + 2500 WHERE id = 3`; insert both ledger rows with one multi-row `VALUES`.",
          ],
          solution: `BEGIN;
UPDATE accounts SET balance = balance - 2500 WHERE id = 2;
UPDATE accounts SET balance = balance + 2500 WHERE id = 3;
INSERT INTO ledger_entries (account_id, amount, memo)
VALUES (2, -2500, 'rent share'),
       (3,  2500, 'rent share');
COMMIT;`,
          explain: "Everything between `BEGIN` and `COMMIT` is applied together. If the session died after the debit, nothing would be committed and Ravi would keep his money. Writing `balance = balance - 2500` (not a value computed in the app) also keeps the update correct when other sessions change the row concurrently.",
        },
        {
          id: "savepoint-redo",
          title: "Undo only the mistaken payout",
          task: "Asha sends two payouts in one transaction. The second one was keyed against Ravi (id 2) by mistake; it should go to Meera (id 3). Add a savepoint before the second payout, roll back to it, redo the payout for Meera, and commit. The first payout to Kabir must survive.",
          check: "verify",
          verify: `SELECT id, holder, balance FROM accounts ORDER BY id;
SELECT id, account_id, amount, memo FROM ledger_entries ORDER BY id;`,
          starter: `BEGIN;
UPDATE accounts SET balance = balance - 1000 WHERE id = 1;
UPDATE accounts SET balance = balance + 1000 WHERE id = 4;
INSERT INTO ledger_entries (account_id, amount, memo) VALUES (1, -1000, 'payout'), (4, 1000, 'payout');
-- TODO: savepoint here
UPDATE accounts SET balance = balance - 2000 WHERE id = 1;
UPDATE accounts SET balance = balance + 2000 WHERE id = 2;   -- oops: should have been Meera (id 3)
INSERT INTO ledger_entries (account_id, amount, memo) VALUES (1, -2000, 'payout'), (2, 2000, 'payout');
-- TODO: undo just the second payout and redo it for Meera
COMMIT;`,
          expected: ` id |   holder   | balance
----+------------+----------
  1 | Asha Rao   | 47000.00
  2 | Ravi Kumar | 12000.00
  3 | Meera Iyer |  2800.00
  4 | Kabir Shah |  1000.00
(4 rows)

 id | account_id |  amount  |  memo
----+------------+----------+--------
  1 |          1 | -1000.00 | payout
  2 |          4 |  1000.00 | payout
  5 |          1 | -2000.00 | payout
  6 |          3 |  2000.00 | payout
(4 rows)`,
          hints: [
            "`SAVEPOINT second_payout;` goes right after the first payout's ledger insert.",
            "`ROLLBACK TO SAVEPOINT second_payout;` undoes the three wrong statements but keeps the transaction open.",
            "Then repeat the second payout with id 3 and `COMMIT`. Look closely at the ledger ids afterwards.",
          ],
          solution: `BEGIN;
UPDATE accounts SET balance = balance - 1000 WHERE id = 1;
UPDATE accounts SET balance = balance + 1000 WHERE id = 4;
INSERT INTO ledger_entries (account_id, amount, memo) VALUES (1, -1000, 'payout'), (4, 1000, 'payout');
SAVEPOINT second_payout;
UPDATE accounts SET balance = balance - 2000 WHERE id = 1;
UPDATE accounts SET balance = balance + 2000 WHERE id = 2;
INSERT INTO ledger_entries (account_id, amount, memo) VALUES (1, -2000, 'payout'), (2, 2000, 'payout');
ROLLBACK TO SAVEPOINT second_payout;
UPDATE accounts SET balance = balance - 2000 WHERE id = 1;
UPDATE accounts SET balance = balance + 2000 WHERE id = 3;
INSERT INTO ledger_entries (account_id, amount, memo) VALUES (1, -2000, 'payout'), (3, 2000, 'payout');
COMMIT;`,
          explain: "The rollback to the savepoint discarded the wrong credit to Ravi but not the payout to Kabir. Notice the ledger ids jump from 2 to 5: the rolled-back insert had already taken ids 3 and 4 from the identity sequence, and sequences never roll back.",
        },
        {
          id: "deferred-swap",
          title: "Swap two beneficiary priorities",
          task: "Asha wants Landlord at priority 1 and Mom at priority 2. Your ORM issues **two separate** `UPDATE`s (Mom → 2, then Landlord → 1), which collides with the unique `(account_id, priority)` constraint in between. Make the swap work by deferring `beneficiaries_priority_key` for this transaction.",
          check: "verify",
          verify: `SELECT id, nickname, priority FROM beneficiaries ORDER BY priority;`,
          starter: `SELECT id, nickname, priority FROM beneficiaries ORDER BY priority;
-- TODO: in one transaction, defer the unique constraint, then
--   UPDATE beneficiaries SET priority = 2 WHERE id = 1;
--   UPDATE beneficiaries SET priority = 1 WHERE id = 2;`,
          expected: ` id | nickname | priority
----+----------+----------
  2 | Landlord |        1
  1 | Mom      |        2
  3 | Gym      |        3
(3 rows)`,
          hints: [
            "Running the first `UPDATE` alone fails immediately: Landlord already holds priority 2.",
            "The constraint was declared `DEFERRABLE INITIALLY IMMEDIATE`, so you can switch it per transaction.",
            "`BEGIN; SET CONSTRAINTS beneficiaries_priority_key DEFERRED;` then both updates, then `COMMIT;`.",
          ],
          solution: `BEGIN;
SET CONSTRAINTS beneficiaries_priority_key DEFERRED;
UPDATE beneficiaries SET priority = 2 WHERE id = 1;
UPDATE beneficiaries SET priority = 1 WHERE id = 2;
COMMIT;`,
          explain: "With the constraint deferred, uniqueness is checked once at `COMMIT`, when the swap is complete and valid. `SET CONSTRAINTS` only lasts until the end of the transaction. A non-deferrable unique constraint is checked row by row, so it can reject even a single-statement swap.",
        },
        {
          id: "payout-batch",
          title: "A payout batch that survives a bad row",
          task: "Process every `pending` payout request in id order: debit the account, add a ledger row (`amount` negative, memo `'payout ' || request id`) and mark the request `paid`. If the debit violates the `balance >= 0` check, mark that request `rejected` and **carry on** with the rest. Finish by listing `id, holder, amount, status, balance` for every request in id order.",
          starter: `DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM payout_requests WHERE status = 'pending' ORDER BY id LOOP
    -- TODO: debit, ledger row, mark 'paid'; on check_violation mark 'rejected' and continue
    NULL;
  END LOOP;
END $$;

SELECT p.id, a.holder, p.amount, p.status, a.balance
FROM payout_requests p
JOIN accounts a ON a.id = p.account_id
ORDER BY p.id;`,
          expected: ` id  |   holder   |  amount  |  status  | balance
-----+------------+----------+----------+----------
 101 | Asha Rao   | 15000.00 | paid     | 35000.00
 102 | Meera Iyer |  1200.00 | rejected |   300.00
 103 | Ravi Kumar |  4000.00 | paid     |  8000.00
 104 | Meera Iyer |   500.00 | paid     |   300.00
(4 rows)`,
          hints: [
            "One failing statement would abort the whole `DO` block. You need a savepoint per request.",
            "In PL/pgSQL, a nested `BEGIN … EXCEPTION WHEN check_violation THEN … END;` is that savepoint.",
            "Put the debit, the ledger insert and the `paid` update inside the inner block; put the `rejected` update in the handler.",
          ],
          solution: `DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM payout_requests WHERE status = 'pending' ORDER BY id LOOP
    BEGIN
      UPDATE accounts SET balance = balance - r.amount WHERE id = r.account_id;
      INSERT INTO ledger_entries (account_id, amount, memo)
      VALUES (r.account_id, -r.amount, 'payout ' || r.id);
      UPDATE payout_requests SET status = 'paid' WHERE id = r.id;
    EXCEPTION WHEN check_violation THEN
      UPDATE payout_requests SET status = 'rejected' WHERE id = r.id;
    END;
  END LOOP;
END $$;

SELECT p.id, a.holder, p.amount, p.status, a.balance
FROM payout_requests p
JOIN accounts a ON a.id = p.account_id
ORDER BY p.id;`,
          explain: "Each inner block is a subtransaction: when Meera's ₹1,200 debit breaks the check, only that block rolls back and the handler records the rejection. Her later ₹500 request still succeeds. In production, keep such batches modest in size (subtransaction overhead) and make each request idempotent so a retried batch never pays twice.",
        },
      ],
      interview: [
        { q: "What does \"current transaction is aborted, commands ignored until end of transaction block\" mean and how do you recover?", a: "An earlier statement in the same transaction failed, so PostgreSQL refuses everything until the block ends. Either ROLLBACK (and retry the whole unit of work) or, if you planned for it, ROLLBACK TO a savepoint taken before the risky statement. A common bug is catching the error in application code and continuing to use the same transaction; every following query then fails with this message." },
        { q: "How do you write a transaction correctly in Go with pgx?", a: "Begin with `tx, err := pool.Begin(ctx)` and immediately `defer tx.Rollback(ctx)` (a no-op after a successful commit), run every statement on `tx` rather than on the pool, and return `tx.Commit(ctx)`. Or use `pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {...})`, which commits when the function returns nil and rolls back otherwise. Keep transactions short: no HTTP calls or user waits inside, and pass a context with a deadline so a stuck transaction gets cancelled." },
        { q: "Why might ledger or order ids have gaps, and is that a problem?", a: "Sequence increments are not rolled back, so failed inserts, rolled-back transactions and cached sequence values lost in a crash all leave gaps. That is by design, for concurrency. If a regulator requires gap-free invoice numbers, allocate them from a counter row updated inside the same transaction (which serialises allocation), and keep the surrogate key separate." },
      ],
    },
    {
      id: "isolation-levels",
      title: "Isolation levels & anomalies",
      summary: "READ COMMITTED, REPEATABLE READ and SERIALIZABLE, the anomalies each allows, and retrying serialization failures.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS on_call CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS stock CASCADE;

CREATE TABLE on_call (
  doctor      text NOT NULL,
  shift_date  date NOT NULL,
  on_call     boolean NOT NULL,
  PRIMARY KEY (doctor, shift_date)
);

-- Business rule: a single account may go negative, but a customer's accounts must sum to >= 0.
CREATE TABLE accounts (
  id        int PRIMARY KEY,
  customer  text NOT NULL,
  kind      text NOT NULL,
  balance   numeric(12,2) NOT NULL
);

CREATE TABLE stock (
  sku    text PRIMARY KEY,
  title  text NOT NULL,
  qty    int NOT NULL
);

INSERT INTO on_call (doctor, shift_date, on_call) VALUES
  ('Dr. Asha Rao',  '2026-01-10', true),
  ('Dr. Dev Patel', '2026-01-10', true),
  ('Dr. Zoya Khan', '2026-01-10', false),
  ('Dr. Asha Rao',  '2026-01-11', true);

INSERT INTO accounts (id, customer, kind, balance) VALUES
  (21, 'Zoya Khan', 'savings', 5000.00),
  (22, 'Zoya Khan', 'current', 4000.00),
  (31, 'Dev Patel', 'savings', 3000.00),
  (32, 'Dev Patel', 'current',    0.00);

INSERT INTO stock (sku, title, qty) VALUES
  ('GOLD-1G',    '1 g gold coin',   10),
  ('SILVER-10G', '10 g silver bar', 25);`,
      theory: [
        { type: "p", text: "Isolation decides what one transaction can see of others that run at the same time. PostgreSQL implements isolation with **snapshots** (MVCC): a snapshot is the set of transactions whose effects are visible. The levels differ in **when** the snapshot is taken and **what extra checks** run." },
        { type: "list", items: [
          "**READ COMMITTED** (default): a fresh snapshot for every statement. You never see uncommitted data, but two `SELECT`s in one transaction can disagree.",
          "**REPEATABLE READ**: one snapshot for the whole transaction, taken at its first query. Reads are stable, and in PostgreSQL phantoms are impossible too. Updating a row someone else changed after your snapshot fails with SQLSTATE `40001`.",
          "**SERIALIZABLE**: REPEATABLE READ plus Serializable Snapshot Isolation (SSI), which tracks read/write dependencies and aborts one transaction (`40001`) if the outcome could not have happened in some serial order.",
          "**READ UNCOMMITTED** is accepted but behaves as READ COMMITTED: dirty reads are impossible in PostgreSQL.",
        ] },
        { type: "code", label: "choosing a level", code: "BEGIN ISOLATION LEVEL REPEATABLE READ;\n-- or\nBEGIN;\nSET TRANSACTION ISOLATION LEVEL SERIALIZABLE;   -- must come before the first query\n\nSHOW transaction_isolation;" },
        { type: "h", text: "Non-repeatable read (two terminals)" },
        { type: "code", label: "Terminal A and Terminal B, steps in order", code: "-- 1. Terminal A\nBEGIN;\nSELECT qty FROM stock WHERE sku = 'GOLD-1G';     -- 10\n\n-- 2. Terminal B (autocommit)\nUPDATE stock SET qty = 7 WHERE sku = 'GOLD-1G';\n\n-- 3. Terminal A\nSELECT qty FROM stock WHERE sku = 'GOLD-1G';     -- 7 under READ COMMITTED,\nCOMMIT;                                          -- still 10 under REPEATABLE READ" },
        { type: "h", text: "Lost update (two terminals)" },
        { type: "code", label: "read-modify-write in the app loses a sale", code: "-- 1. Terminal A: BEGIN; SELECT qty FROM stock WHERE sku = 'GOLD-1G';   -- app sees 10\n-- 2. Terminal B: BEGIN; SELECT qty FROM stock WHERE sku = 'GOLD-1G';   -- app sees 10\n-- 3. Terminal A: UPDATE stock SET qty = 9 WHERE sku = 'GOLD-1G'; COMMIT;\n-- 4. Terminal B: UPDATE stock SET qty = 9 WHERE sku = 'GOLD-1G'; COMMIT;\n--    two coins sold, qty is 9.  Fixes: SET qty = qty - 1 (atomic),\n--    SELECT ... FOR UPDATE in steps 1 and 2, or REPEATABLE READ (step 4 then fails with 40001)." },
        { type: "h", text: "Write skew (two terminals)" },
        { type: "p", text: "Two transactions read the same set of rows, each decides based on what it read, and each writes a **different** row. No row is written twice, so row locks and REPEATABLE READ do not notice. Classic examples: two on-call doctors both going off call, or two withdrawals from a customer's linked accounts that each check the combined balance." },
        { type: "code", label: "both doctors leave; nobody is on call", code: "-- 1. Terminal A: BEGIN ISOLATION LEVEL REPEATABLE READ;\n--    SELECT count(*) FROM on_call WHERE shift_date = '2026-01-10' AND on_call;   -- 2, ok to leave\n-- 2. Terminal B: same BEGIN and SELECT                                         -- 2, ok to leave\n-- 3. Terminal A: UPDATE on_call SET on_call = false WHERE doctor = 'Dr. Asha Rao' AND shift_date = '2026-01-10'; COMMIT;\n-- 4. Terminal B: UPDATE on_call SET on_call = false WHERE doctor = 'Dr. Dev Patel' AND shift_date = '2026-01-10'; COMMIT;\n--    Both commit under REPEATABLE READ: zero doctors on call.\n--    Under SERIALIZABLE, step 4 fails:\n--    ERROR: could not serialize access due to read/write dependencies among transactions (40001)" },
        { type: "h", text: "Serialization failures and retries" },
        { type: "p", text: "At REPEATABLE READ and SERIALIZABLE, failing with `40001` is **normal operation**, not a bug. The application must retry the **whole** transaction from `BEGIN`, re-reading data, usually with a small jittered backoff and a bounded number of attempts. Deadlocks (`40P01`) are retried the same way." },
        { type: "warn", text: "Under READ COMMITTED, an `UPDATE` that waits for another transaction's row lock re-checks its `WHERE` against the newly committed row version and continues (no error). That makes `SET qty = qty - 1 WHERE qty > 0` safe, but a decision you made from an earlier `SELECT` in the same transaction is **not** re-checked." },
        { type: "tip", text: "Fix write skew either by locking what you read (`SELECT … FOR UPDATE` on all the rows the rule depends on), by materialising the rule in one row you update (a counter or a `shifts` row), or by running those transactions at SERIALIZABLE with a retry loop." },
      ],
      example: {
        title: "Statement-level vs transaction-level settings",
        code: `SELECT current_setting('transaction_isolation') AS outside;

BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT current_setting('transaction_isolation') AS inside;
COMMIT;`,
        output: `    outside
----------------
 read committed
(1 row)

     inside
-----------------
 repeatable read
(1 row)`,
        notes: [
          "`current_setting(...)` is the function form of `SHOW`, handy when you want several settings in one row.",
          "The level applies to this transaction only; after `COMMIT` you are back to the default.",
        ],
      },
      challenges: [
        {
          id: "serializable-read-only",
          title: "A read-only serializable report transaction",
          task: "Start a transaction with plain `BEGIN`, then use `SET TRANSACTION` to make it `SERIALIZABLE` and `READ ONLY`. Inside it, print one row with columns `isolation` and `read_only` (from `current_setting`). Commit.",
          starter: `BEGIN;
-- TODO: SET TRANSACTION ...
SELECT current_setting('transaction_isolation') AS isolation;
COMMIT;`,
          expected: `  isolation   | read_only
--------------+-----------
 serializable | on
(1 row)`,
          hints: [
            "`SET TRANSACTION` accepts several modes in one statement.",
            "`SET TRANSACTION ISOLATION LEVEL SERIALIZABLE READ ONLY;` must run before the first query of the transaction.",
            "The read-only flag is the setting `transaction_read_only`.",
          ],
          solution: `BEGIN;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE READ ONLY;
SELECT current_setting('transaction_isolation') AS isolation,
       current_setting('transaction_read_only') AS read_only;
COMMIT;`,
          explain: "`SET TRANSACTION` must come first because the snapshot is taken at the first query. Read-only serializable transactions are cheap for SSI to track; adding `DEFERRABLE` goes further and waits for a safe snapshot, after which the report can never fail with `40001`. Ideal for long consistent reports.",
        },
        {
          id: "lost-update-fix",
          title: "Stop losing coin sales",
          task: "The starter replays what two app workers did: both read `qty = 10` for `GOLD-1G` and both wrote `9`. Rewrite both writes so the database does the arithmetic, and so a sale can never take stock below zero. After two sales, `GOLD-1G` must be 8.",
          check: "verify",
          verify: `SELECT sku, qty FROM stock ORDER BY sku;`,
          starter: `-- worker 1 read qty = 10, sells one coin
UPDATE stock SET qty = 9 WHERE sku = 'GOLD-1G';
-- worker 2 also read qty = 10, sells one coin
UPDATE stock SET qty = 9 WHERE sku = 'GOLD-1G';`,
          expected: `    sku     | qty
------------+-----
 GOLD-1G    |   8
 SILVER-10G |  25
(2 rows)`,
          hints: [
            "Replace the literal with an expression on the column: `qty = qty - 1`.",
            "Guard with `AND qty > 0` so an empty shelf updates 0 rows (the app checks the row count).",
          ],
          solution: `UPDATE stock SET qty = qty - 1 WHERE sku = 'GOLD-1G' AND qty > 0;
UPDATE stock SET qty = qty - 1 WHERE sku = 'GOLD-1G' AND qty > 0;`,
          explain: "An atomic `UPDATE … SET qty = qty - 1` reads and writes the row under its row lock, so a concurrent worker waits and then applies its decrement to the new value. The `qty > 0` guard is re-evaluated after the wait in READ COMMITTED, so it cannot oversell.",
        },
        {
          id: "on-call-guard",
          title: "Only leave if someone else stays on call",
          task: "Dr. Asha Rao and then Dr. Dev Patel ask to go off call for `2026-01-10`. Run each request in its own transaction that first locks **all** on-call rows for that shift with `FOR UPDATE`, then turns the doctor off call **only if** another doctor is still on call. The first request must succeed and the second must change nothing.",
          check: "verify",
          verify: `SELECT doctor, shift_date, on_call FROM on_call ORDER BY shift_date, doctor;`,
          starter: `UPDATE on_call SET on_call = false
WHERE doctor = 'Dr. Asha Rao' AND shift_date = '2026-01-10';
UPDATE on_call SET on_call = false
WHERE doctor = 'Dr. Dev Patel' AND shift_date = '2026-01-10';
-- TODO: lock the shift's on-call rows first, and only update if someone else stays on call`,
          expected: `    doctor     | shift_date | on_call
---------------+------------+---------
 Dr. Asha Rao  | 2026-01-10 | f
 Dr. Dev Patel | 2026-01-10 | t
 Dr. Zoya Khan | 2026-01-10 | f
 Dr. Asha Rao  | 2026-01-11 | t
(4 rows)`,
          hints: [
            "Lock step: `SELECT doctor FROM on_call WHERE shift_date = '2026-01-10' AND on_call ORDER BY doctor FOR UPDATE;`",
            "Guard step: add `AND (SELECT count(*) FROM on_call WHERE shift_date = '2026-01-10' AND on_call AND doctor <> '…') >= 1` to the `UPDATE`.",
            "Wrap each doctor's lock + update in its own `BEGIN … COMMIT`.",
          ],
          solution: `BEGIN;
SELECT doctor FROM on_call
WHERE shift_date = '2026-01-10' AND on_call
ORDER BY doctor
FOR UPDATE;
UPDATE on_call SET on_call = false
WHERE doctor = 'Dr. Asha Rao' AND shift_date = '2026-01-10'
  AND (SELECT count(*) FROM on_call
       WHERE shift_date = '2026-01-10' AND on_call AND doctor <> 'Dr. Asha Rao') >= 1;
COMMIT;

BEGIN;
SELECT doctor FROM on_call
WHERE shift_date = '2026-01-10' AND on_call
ORDER BY doctor
FOR UPDATE;
UPDATE on_call SET on_call = false
WHERE doctor = 'Dr. Dev Patel' AND shift_date = '2026-01-10'
  AND (SELECT count(*) FROM on_call
       WHERE shift_date = '2026-01-10' AND on_call AND doctor <> 'Dr. Dev Patel') >= 1;
COMMIT;`,
          explain: "Locking every row the rule depends on turns write skew into ordinary blocking: a concurrent second request waits at its `FOR UPDATE` until the first commits, and then (in READ COMMITTED) its `UPDATE` statement takes a new snapshot that sees only one doctor left, so it updates 0 rows. Ordering the lock query by `doctor` keeps lock order consistent and avoids deadlocks. The alternative is SERIALIZABLE plus retries.",
        },
        {
          id: "joint-overdraft",
          title: "Withdrawals that respect the combined balance",
          task: "Zoya withdraws ₹7,000 from her current account (id 22), and then tries the same again. Write the withdrawal as **one statement**: a CTE that locks all of Zoya's accounts `FOR UPDATE` (in id order), then an `UPDATE` of account 22 that only happens if the locked balances minus 7000 stay `>= 0`, returning `id, balance`. Run it twice, then list Zoya's accounts (`id, kind, balance`, by id).",
          starter: `UPDATE accounts SET balance = balance - 7000
WHERE id = 22
RETURNING id, balance;
-- TODO: guard on the sum of Zoya's locked balances, run twice, then list her accounts`,
          expected: ` id | balance
----+----------
 22 | -3000.00
(1 row)

 id | balance
----+---------
(0 rows)

 id |  kind   | balance
----+---------+----------
 21 | savings |  5000.00
 22 | current | -3000.00
(2 rows)`,
          hints: [
            "`WITH locked AS (SELECT id, balance FROM accounts WHERE customer = 'Zoya Khan' ORDER BY id FOR UPDATE)`",
            "A second CTE can compute `sum(balance) - 7000 >= 0 AS allowed` from `locked`.",
            "`UPDATE accounts a SET balance = a.balance - 7000 FROM guard g WHERE a.id = 22 AND g.allowed RETURNING a.id, a.balance;`",
          ],
          solution: `WITH locked AS (
  SELECT id, balance FROM accounts
  WHERE customer = 'Zoya Khan'
  ORDER BY id
  FOR UPDATE
), guard AS (
  SELECT sum(balance) - 7000 >= 0 AS allowed FROM locked
)
UPDATE accounts a SET balance = a.balance - 7000
FROM guard g
WHERE a.id = 22 AND g.allowed
RETURNING a.id, a.balance;

WITH locked AS (
  SELECT id, balance FROM accounts
  WHERE customer = 'Zoya Khan'
  ORDER BY id
  FOR UPDATE
), guard AS (
  SELECT sum(balance) - 7000 >= 0 AS allowed FROM locked
)
UPDATE accounts a SET balance = a.balance - 7000
FROM guard g
WHERE a.id = 22 AND g.allowed
RETURNING a.id, a.balance;

SELECT id, kind, balance FROM accounts WHERE customer = 'Zoya Khan' ORDER BY id;`,
          explain: "The first withdrawal leaves the pair at ₹2,000 combined; the second would make it −₹5,000, so the guard is false and `RETURNING` gives 0 rows, which your Go code turns into an `ErrInsufficientFunds`. Because `FOR UPDATE` returns the latest committed version of each row after waiting, two concurrent withdrawals against the savings and current accounts cannot both pass the check: the write-skew hole is closed without SERIALIZABLE.",
        },
      ],
      interview: [
        { q: "Does REPEATABLE READ in PostgreSQL prevent phantoms? What does it not prevent?", a: "Yes: PostgreSQL's REPEATABLE READ is snapshot isolation, so new rows committed by others are invisible for the whole transaction, which is stronger than the SQL standard requires. It does not prevent write skew, where two transactions read overlapping data and write different rows. Only SERIALIZABLE (SSI) or explicit locking prevents that." },
        { q: "How do you handle serialization failures in a Go service?", a: "Wrap the unit of work in a function that takes a `pgx.Tx`, run it with `pgx.BeginTxFunc(ctx, pool, pgx.TxOptions{IsoLevel: pgx.Serializable}, fn)`, and on error use `errors.As(err, &pgErr)` with `*pgconn.PgError` to check `pgErr.Code` for `40001` (and `40P01`). Retry the entire function a bounded number of times with jittered backoff, making sure the function has no side effects outside the database (no emails or HTTP calls) or that they are idempotent. Log and expose a metric for retries so contention is visible." },
        { q: "Why is SERIALIZABLE not the default everywhere?", a: "It costs predicate-lock tracking memory and CPU, it produces false-positive 40001 failures under contention (so every caller needs retry logic), and long read-write transactions raise the abort rate. Many teams use READ COMMITTED with atomic updates and targeted FOR UPDATE locks, and switch specific money-moving or invariant-checking flows to SERIALIZABLE." },
      ],
    },
    {
      id: "row-locking",
      title: "Row locks, optimistic locking & job queues",
      summary: "FOR UPDATE and its weaker siblings, NOWAIT and SKIP LOCKED, version columns and guarded updates.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS jobs CASCADE;
DROP TABLE IF EXISTS wallets CASCADE;

CREATE TABLE wallets (
  id       int PRIMARY KEY,
  owner    text NOT NULL,
  balance  numeric(12,2) NOT NULL,
  version  int NOT NULL DEFAULT 1
);

CREATE TABLE jobs (
  id        int PRIMARY KEY,
  kind      text NOT NULL,
  priority  int NOT NULL,
  status    text NOT NULL DEFAULT 'queued',   -- queued | running | done
  attempts  int NOT NULL DEFAULT 0
);

INSERT INTO wallets (id, owner, balance, version) VALUES
  (1, 'Asha Rao',    500.00, 1),
  (2, 'Ravi Kumar',   80.00, 4),
  (3, 'Meera Iyer', 1200.00, 7);

INSERT INTO jobs (id, kind, priority, status, attempts) VALUES
  (1, 'send_sms',  1, 'done',    1),
  (2, 'payout',    5, 'queued',  0),
  (3, 'payout',    5, 'queued',  0),
  (4, 'kyc_check', 9, 'queued',  0),
  (5, 'send_sms',  1, 'queued',  0),
  (6, 'payout',    5, 'running', 1),
  (7, 'payout',    3, 'queued',  0);`,
      theory: [
        { type: "p", text: "Writers lock the rows they change until their transaction ends; readers never block and are never blocked (MVCC). `SELECT … FOR <strength>` takes the same kind of row lock without changing the row, so you can read, decide, and write while nobody else can change what you read: **pessimistic locking**." },
        { type: "list", items: [
          "`FOR UPDATE`: strongest. Blocks other `FOR UPDATE`/`FOR SHARE`, `UPDATE` and `DELETE` of the row. Use when you may delete the row or change its key.",
          "`FOR NO KEY UPDATE`: what a plain `UPDATE` of non-key columns takes. Does **not** block inserts of child rows referencing it (FK checks take `FOR KEY SHARE`). Prefer it for balance updates on parent rows.",
          "`FOR SHARE`: several transactions may hold it; blocks updates. Use to make sure a row does not change while you rely on it.",
          "`FOR KEY SHARE`: weakest; taken by foreign-key checks.",
        ] },
        { type: "code", label: "pessimistic read-decide-write", code: "BEGIN;\nSELECT balance FROM wallets WHERE id = 1 FOR NO KEY UPDATE;   -- others wait here\n-- application decides based on balance\nUPDATE wallets SET balance = balance - 200 WHERE id = 1;\nCOMMIT;                                                       -- lock released" },
        { type: "h", text: "Not waiting: NOWAIT and SKIP LOCKED" },
        { type: "p", text: "`FOR UPDATE NOWAIT` errors immediately (SQLSTATE `55P03`) instead of waiting for a lock. `FOR UPDATE SKIP LOCKED` silently skips rows someone else has locked, which is exactly what a job queue needs: each worker claims a different row and nobody blocks." },
        { type: "code", label: "Terminal A and Terminal B: SKIP LOCKED in action", code: "-- 1. Terminal A\nBEGIN;\nSELECT id FROM jobs WHERE status = 'queued' ORDER BY priority DESC, id LIMIT 1 FOR UPDATE SKIP LOCKED;  -- 4\n\n-- 2. Terminal B\nBEGIN;\nSELECT id FROM jobs WHERE status = 'queued' ORDER BY priority DESC, id LIMIT 1 FOR UPDATE SKIP LOCKED;  -- 2 (4 is locked)\nSELECT id FROM jobs WHERE id = 4 FOR UPDATE NOWAIT;   -- ERROR: could not obtain lock on row in relation \"jobs\"\nROLLBACK;\n\n-- 3. Terminal A\nCOMMIT;" },
        { type: "h", text: "Optimistic locking" },
        { type: "p", text: "When a user edits a record over several seconds (or an HTTP round trip), holding a row lock is not an option. Instead, read a `version` column with the data, and write back only if it has not changed: `UPDATE … SET …, version = version + 1 WHERE id = $1 AND version = $2`. Zero affected rows means somebody else won; reload and retry or report a conflict (HTTP 409)." },
        { type: "h", text: "Atomic conditional updates" },
        { type: "p", text: "Often you need no explicit lock at all: put the business rule in the `WHERE` clause. `UPDATE wallets SET balance = balance - 100 WHERE id = 1 AND balance >= 100` either debits or affects 0 rows, and concurrent debits serialise on the row lock and re-check the condition." },
        { type: "warn", text: "A `SKIP LOCKED` queue that keeps the claim's transaction open while the job runs holds the lock (and a snapshot) for the whole job. For long jobs, commit the claim quickly with a lease column such as `locked_until`, process outside the transaction, and let a sweeper re-queue expired leases." },
        { type: "tip", text: "Give the queue a partial index such as `CREATE INDEX ON jobs (priority DESC, id) WHERE status = 'queued'` so the claim query does not scan finished jobs, and archive or delete done jobs regularly to fight bloat." },
      ],
      example: {
        title: "Lock, check, debit",
        code: `BEGIN;
SELECT id, owner, balance FROM wallets WHERE id = 1 FOR NO KEY UPDATE;
UPDATE wallets SET balance = balance - 200, version = version + 1 WHERE id = 1;
COMMIT;

SELECT id, owner, balance, version FROM wallets ORDER BY id;`,
        output: ` id |  owner   | balance
----+----------+---------
  1 | Asha Rao |  500.00
(1 row)

 id |   owner    | balance | version
----+------------+---------+---------
  1 | Asha Rao   |  300.00 |       2
  2 | Ravi Kumar |   80.00 |       4
  3 | Meera Iyer | 1200.00 |       7
(3 rows)`,
        notes: [
          "Between the `SELECT … FOR NO KEY UPDATE` and `COMMIT`, any other transaction trying to update wallet 1 waits.",
          "Bumping `version` in every write lets optimistic readers detect the change too.",
        ],
      },
      challenges: [
        {
          id: "conditional-debit",
          title: "Debit ₹100 without overdrawing",
          task: "Debit ₹100 from wallets 1 and 2 in a **single** `UPDATE` that refuses to take any wallet below zero, and bumps `version` on the rows it changes.",
          check: "verify",
          verify: `SELECT id, owner, balance, version FROM wallets ORDER BY id;`,
          starter: `UPDATE wallets SET balance = balance - 100 WHERE id IN (1, 2);
-- TODO: never overdraw, and bump version`,
          expected: ` id |   owner    | balance | version
----+------------+---------+---------
  1 | Asha Rao   |  400.00 |       2
  2 | Ravi Kumar |   80.00 |       4
  3 | Meera Iyer | 1200.00 |       7
(3 rows)`,
          hints: [
            "Add the rule to the `WHERE` clause: `AND balance >= 100`.",
            "`SET balance = balance - 100, version = version + 1`.",
          ],
          solution: `UPDATE wallets
SET balance = balance - 100, version = version + 1
WHERE id IN (1, 2) AND balance >= 100;`,
          explain: "Ravi's ₹80 wallet does not match the `WHERE`, so it is untouched. In the app, compare the affected-row count (or use `RETURNING id`) to know which debits succeeded. Under concurrency the condition is re-checked against the latest committed row after any wait, so it cannot overdraw.",
        },
        {
          id: "optimistic-lock",
          title: "Detect a stale write",
          task: "Two workers both read Meera's wallet (id 3) at `version = 7`. Worker 1 credits ₹250; worker 2 then tries to debit ₹1,000 based on its stale read. Write both updates with an optimistic version check, each returning `id, balance, version`. The second must return no rows.",
          starter: `UPDATE wallets SET balance = balance + 250 WHERE id = 3 RETURNING id, balance, version;
UPDATE wallets SET balance = balance - 1000 WHERE id = 3 RETURNING id, balance, version;
-- TODO: only write if version is still 7, and bump it`,
          expected: ` id | balance | version
----+---------+---------
  3 | 1450.00 |       8
(1 row)

 id | balance | version
----+---------+---------
(0 rows)`,
          hints: [
            "Both statements should say `WHERE id = 3 AND version = 7`.",
            "Bump the version in the `SET`: `version = version + 1`.",
          ],
          solution: `UPDATE wallets SET balance = balance + 250, version = version + 1
WHERE id = 3 AND version = 7
RETURNING id, balance, version;

UPDATE wallets SET balance = balance - 1000, version = version + 1
WHERE id = 3 AND version = 7
RETURNING id, balance, version;`,
          explain: "The first write moves the row to version 8, so the second `WHERE version = 7` matches nothing and returns 0 rows. In Go, `pgx.ErrNoRows` from `QueryRow(...).Scan` (or `RowsAffected() == 0`) is your conflict signal: reload the wallet and re-apply the user's intent, or return 409.",
        },
        {
          id: "claim-job",
          title: "Claim the next job",
          task: "Write a claim statement for a queue worker: pick the queued job with the highest `priority` (ties: lowest `id`) using `FOR UPDATE SKIP LOCKED`, mark it `running`, increment `attempts`, and return `id, kind, status, attempts`. Run it twice (two claims).",
          starter: `SELECT id, kind, priority, status FROM jobs WHERE status = 'queued' ORDER BY id;
-- TODO: claim (UPDATE ... RETURNING) the best queued job, twice`,
          expected: ` id |   kind    | status  | attempts
----+-----------+---------+----------
  4 | kyc_check | running |        1
(1 row)

 id |  kind  | status  | attempts
----+--------+---------+----------
  2 | payout | running |        1
(1 row)`,
          hints: [
            "Subquery: `SELECT id FROM jobs WHERE status = 'queued' ORDER BY priority DESC, id LIMIT 1 FOR UPDATE SKIP LOCKED`.",
            "`UPDATE jobs SET status = 'running', attempts = attempts + 1 WHERE id = (subquery) RETURNING …`.",
          ],
          solution: `UPDATE jobs SET status = 'running', attempts = attempts + 1
WHERE id = (
  SELECT id FROM jobs
  WHERE status = 'queued'
  ORDER BY priority DESC, id
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id, kind, status, attempts;

UPDATE jobs SET status = 'running', attempts = attempts + 1
WHERE id = (
  SELECT id FROM jobs
  WHERE status = 'queued'
  ORDER BY priority DESC, id
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id, kind, status, attempts;`,
          explain: "The first claim takes `kyc_check` (priority 9), the second the oldest priority-5 payout. With many workers, each subquery skips rows locked by other workers' in-flight claims instead of queueing behind them, so throughput scales with workers. When the queue is empty the statement returns 0 rows and the worker sleeps or `LISTEN`s.",
        },
        {
          id: "batch-claim",
          title: "Claim a batch of payouts",
          task: "A payout worker claims up to **2** queued `payout` jobs at once (highest priority, then lowest id), marks them `running` and bumps `attempts`. Return the claimed `id, priority, status` sorted by id, then print a status summary `status, count(*)` sorted by status.",
          starter: `SELECT id, priority, status FROM jobs WHERE kind = 'payout' ORDER BY id;
SELECT status, count(*) FROM jobs GROUP BY status ORDER BY status;
-- TODO: claim up to 2 queued payouts in one statement`,
          expected: ` id | priority | status
----+----------+---------
  2 |        5 | running
  3 |        5 | running
(2 rows)

 status  | count
---------+-------
 done    |     1
 queued  |     3
 running |     3
(3 rows)`,
          hints: [
            "Pick the ids in a `MATERIALIZED` CTE with `ORDER BY … LIMIT 2 FOR UPDATE SKIP LOCKED`.",
            "Then `UPDATE jobs j … FROM picked p WHERE j.id = p.id RETURNING …` inside a second CTE.",
            "`RETURNING` order is not guaranteed; select from the update CTE with `ORDER BY id`.",
          ],
          solution: `WITH picked AS MATERIALIZED (
  SELECT id FROM jobs
  WHERE status = 'queued' AND kind = 'payout'
  ORDER BY priority DESC, id
  LIMIT 2
  FOR UPDATE SKIP LOCKED
), claimed AS (
  UPDATE jobs j SET status = 'running', attempts = j.attempts + 1
  FROM picked p
  WHERE j.id = p.id
  RETURNING j.id, j.priority, j.status
)
SELECT id, priority, status FROM claimed ORDER BY id;

SELECT status, count(*) FROM jobs GROUP BY status ORDER BY status;`,
          explain: "Claiming in batches cuts round trips for small jobs. `MATERIALIZED` guarantees the locking subquery runs exactly once (an inlined `IN (SELECT … LIMIT)` can be re-evaluated and claim more rows than intended in some plans). Job 6 is already `running`, so jobs 2 and 3 are claimed and job 7 (priority 3) waits for the next batch.",
        },
      ],
      interview: [
        { q: "FOR UPDATE vs FOR NO KEY UPDATE: why does it matter in a ledger?", a: "FOR UPDATE conflicts with FOR KEY SHARE, which every foreign-key check takes on the referenced row. Locking an account with FOR UPDATE therefore blocks concurrent inserts of ledger_entries referencing that account. FOR NO KEY UPDATE (also what a plain UPDATE of non-key columns takes) does not, so prefer it when you are only changing the balance." },
        { q: "Optimistic or pessimistic locking: how do you choose?", a: "Pessimistic (SELECT … FOR UPDATE) when the critical section is short, inside one transaction, and contention is high: waiting is cheaper than retrying. Optimistic (version column) when the read and write are separated by user think-time or network hops, or contention is low, since no locks are held. Atomic conditional UPDATEs beat both when the rule fits in a WHERE clause." },
        { q: "How would you build a Postgres-backed job queue in Go?", a: "Workers loop: begin a transaction, claim with UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING, commit quickly with a lease (`locked_until = now() + interval '5 minutes'`), process the job outside the transaction, then mark it done (or failed with backoff via `run_after`). Use LISTEN/NOTIFY or a short poll interval to wake idle workers, a partial index on queued rows, idempotent handlers (delivery is at least once), and a sweeper for expired leases." },
      ],
    },
    {
      id: "deadlocks-advisory",
      title: "Deadlocks, timeouts & advisory locks",
      summary: "Why deadlocks happen, lock ordering, timeouts, reading pg_locks, and application-level advisory locks.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS settlement_runs CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP FUNCTION IF EXISTS transfer(int, int, numeric);

CREATE TABLE accounts (
  id       int PRIMARY KEY,
  holder   text NOT NULL,
  balance  numeric(12,2) NOT NULL CHECK (balance >= 0)
);

CREATE TABLE settlement_runs (
  run_date  date PRIMARY KEY,
  status    text NOT NULL
);

INSERT INTO accounts (id, holder, balance) VALUES
  (1, 'Asha Rao',   10000.00),
  (2, 'Ravi Kumar', 10000.00),
  (3, 'Meera Iyer', 10000.00);`,
      theory: [
        { type: "p", text: "A deadlock is a cycle of waits: A holds lock 1 and wants lock 2, B holds lock 2 and wants lock 1. Neither can proceed, so after `deadlock_timeout` (1s by default) PostgreSQL checks for cycles and aborts one victim with SQLSTATE `40P01`." },
        { type: "code", label: "Terminal A and Terminal B: opposite transfers deadlock", code: "-- 1. Terminal A: BEGIN; UPDATE accounts SET balance = balance - 100 WHERE id = 1;\n-- 2. Terminal B: BEGIN; UPDATE accounts SET balance = balance - 100 WHERE id = 2;\n-- 3. Terminal A: UPDATE accounts SET balance = balance + 100 WHERE id = 2;   -- waits for B\n-- 4. Terminal B: UPDATE accounts SET balance = balance + 100 WHERE id = 1;   -- waits for A: cycle!\n--    ~1s later one of them gets:\n--    ERROR:  deadlock detected\n--    DETAIL: Process 123 waits for ShareLock on transaction 456; blocked by process 789. ..." },
        { type: "h", text: "Preventing deadlocks" },
        { type: "list", items: [
          "**Consistent lock ordering**: always lock rows in the same global order, e.g. `SELECT … WHERE id IN ($1, $2) ORDER BY id FOR NO KEY UPDATE` before touching either account.",
          "Keep transactions short and touch as few rows as possible.",
          "Batch updates in a deterministic order (`ORDER BY id` in the subquery that picks rows).",
          "Treat `40P01` like `40001`: retry the whole transaction.",
        ] },
        { type: "h", text: "Timeouts" },
        { type: "p", text: "`lock_timeout` bounds how long a statement waits for a lock (`55P03` when exceeded). `statement_timeout` bounds total statement run time (`57014`). `idle_in_transaction_session_timeout` kills sessions that sit in an open transaction doing nothing. Use `SET LOCAL` inside a transaction so the setting reverts at commit, important with pooled connections." },
        { type: "warn", text: "Always run migrations with a short `lock_timeout` (e.g. `SET lock_timeout = '3s'`). An `ALTER TABLE` waiting behind a long query holds its place in the lock queue, and every new query on the table queues behind the `ALTER`: a full outage caused by one waiting DDL." },
        { type: "h", text: "Diagnosing with pg_locks" },
        { type: "code", label: "who is blocking whom", code: "SELECT pid, pg_blocking_pids(pid) AS blocked_by, state,\n       now() - xact_start AS xact_age, left(query, 60) AS query\nFROM pg_stat_activity\nWHERE cardinality(pg_blocking_pids(pid)) > 0;\n\n-- every lock one backend holds or waits for\nSELECT locktype, relation::regclass, mode, granted\nFROM pg_locks WHERE pid = 12345;" },
        { type: "h", text: "Advisory locks" },
        { type: "p", text: "Advisory locks lock an **application-defined number**, not a row. Use them to make sure a cron job runs once across many pods, or to serialise all money movement for one user without a lock row. Key forms: one `bigint`, or two `int`s (namespace, id)." },
        { type: "list", items: [
          "`pg_advisory_xact_lock(key)`: waits; released automatically at commit or rollback. The safest choice.",
          "`pg_try_advisory_xact_lock(key)`: returns `true`/`false` immediately; perfect for \"skip if another instance is already running\".",
          "`pg_advisory_lock` / `pg_try_advisory_lock`: session-level; held until `pg_advisory_unlock` or disconnect, and **re-entrant**: lock twice, unlock twice.",
          "`hashtext('nightly-settlement')` turns a name into a key; namespaced two-int keys avoid collisions between features.",
        ] },
        { type: "tip", text: "Session-level advisory locks and PgBouncer in transaction pooling mode do not mix: the lock stays on a server connection that the next client reuses. Prefer transaction-scoped `_xact_` locks." },
      ],
      example: {
        title: "What does FOR UPDATE lock, according to pg_locks?",
        code: `BEGIN;
SELECT id FROM accounts WHERE id = 1 FOR UPDATE;
SELECT relation::regclass AS rel, mode, granted
FROM pg_locks
WHERE pid = pg_backend_pid()
  AND locktype = 'relation'
  AND relation::regclass::text LIKE 'accounts%'
ORDER BY relation::regclass::text, mode;
COMMIT;`,
        output: ` id
----
  1
(1 row)

      rel      |     mode     | granted
---------------+--------------+---------
 accounts      | RowShareLock | t
 accounts_pkey | RowShareLock | t
(2 rows)`,
        notes: [
          "`RowShareLock` on the table is a lightweight table-level lock that only conflicts with `EXCLUSIVE`/`ACCESS EXCLUSIVE` (e.g. some DDL).",
          "The row lock itself is not in `pg_locks`: it is stored in the row's header (`xmax`), so millions of locked rows cost no shared memory. Lesson 5 shows it.",
        ],
      },
      challenges: [
        {
          id: "local-timeouts",
          title: "Timeouts scoped to one transaction",
          task: "Inside a transaction, set `lock_timeout` to `3s` and `statement_timeout` to `30s` so that they apply **only** to this transaction. Print both (columns `lock_timeout`, `statement_timeout`) inside the transaction, commit, then print `lock_timeout` again (column `after_commit`).",
          starter: `BEGIN;
-- TODO: transaction-scoped timeouts
SELECT current_setting('lock_timeout') AS lock_timeout;
COMMIT;`,
          expected: ` lock_timeout | statement_timeout
--------------+-------------------
 3s           | 30s
(1 row)

 after_commit
--------------
 0
(1 row)`,
          hints: [
            "`SET LOCAL lock_timeout = '3s';` lasts until the end of the transaction.",
            "After `COMMIT`, `SELECT current_setting('lock_timeout') AS after_commit;` shows the default again (`0` means wait forever).",
          ],
          solution: `BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
SELECT current_setting('lock_timeout') AS lock_timeout,
       current_setting('statement_timeout') AS statement_timeout;
COMMIT;
SELECT current_setting('lock_timeout') AS after_commit;`,
          explain: "`SET LOCAL` changes vanish at transaction end, so a pooled connection is not left with surprising settings for the next request. Plain `SET` would stick to the session; with a pool that is a leak. In pgx you can also set these per connection via `RuntimeParams` in the pool config.",
        },
        {
          id: "advisory-reentrant",
          title: "Session advisory locks are re-entrant",
          task: "In one session: try to take advisory lock `7` twice with `pg_try_advisory_lock` (one row, columns `first`, `second`). Then show how many advisory locks this backend holds (`held`, from `pg_locks`). Then call `pg_advisory_unlock(7)` three times in one row (`u1`, `u2`, `u3`).",
          starter: `SELECT pg_try_advisory_lock(7) AS first;
-- TODO: second try, count held locks, then unlock three times`,
          expected: ` first | second
-------+--------
 t     | t
(1 row)

 held
------
    1
(1 row)

 u1 | u2 | u3
----+----+----
 t  | t  | f
(1 row)`,
          hints: [
            "Count with `SELECT count(*) AS held FROM pg_locks WHERE locktype = 'advisory' AND pid = pg_backend_pid();`.",
            "Each successful lock call must be matched by an unlock; the third unlock returns `false` (and a WARNING on stderr).",
          ],
          solution: `SELECT pg_try_advisory_lock(7) AS first, pg_try_advisory_lock(7) AS second;
SELECT count(*) AS held
FROM pg_locks
WHERE locktype = 'advisory' AND pid = pg_backend_pid();
SELECT pg_advisory_unlock(7) AS u1, pg_advisory_unlock(7) AS u2, pg_advisory_unlock(7) AS u3;`,
          explain: "The same session can take a lock it already holds; PostgreSQL counts it, and `pg_locks` still shows a single lock row. It is released only after as many unlocks as locks. A forgotten unlock keeps the lock until the connection closes, which in a pool may be never: one reason to prefer `_xact_` locks.",
        },
        {
          id: "per-user-xact-lock",
          title: "Serialise work per user, released at commit",
          task: "In a transaction, take a transaction-scoped advisory lock with the two-int key `(1001, 42)` (namespace 1001 = wallet ops, user 42) and print `took_user_lock` (`true` once it returns). Then **try** a transaction-scoped lock on the single key `2026011` (nightly job) and print `got_job_lock`. List this backend's advisory locks as `classid, objid, objsubid, mode` ordered by `objsubid, objid`. Commit, and print the remaining count as `held_after_commit`.",
          starter: `BEGIN;
SELECT true AS took_user_lock FROM pg_advisory_lock(1001, 42);
COMMIT;
SELECT pg_advisory_unlock(1001, 42) AS released;
-- TODO: use transaction-scoped locks, try the job lock, inspect pg_locks before and after COMMIT`,
          expected: ` took_user_lock
----------------
 t
(1 row)

 got_job_lock
--------------
 t
(1 row)

 classid |  objid  | objsubid |     mode
---------+---------+----------+---------------
       0 | 2026011 |        1 | ExclusiveLock
    1001 |      42 |        2 | ExclusiveLock
(2 rows)

 held_after_commit
-------------------
                 0
(1 row)`,
          hints: [
            "The waiting lock functions return `void`; call one in `FROM` to print something useful: `SELECT true AS took_user_lock FROM pg_advisory_xact_lock(1001, 42);`.",
            "`SELECT pg_try_advisory_xact_lock(2026011) AS got_job_lock;`",
            "In `pg_locks`, `objsubid` is 1 for a bigint key and 2 for a two-int key.",
          ],
          solution: `BEGIN;
SELECT true AS took_user_lock FROM pg_advisory_xact_lock(1001, 42);
SELECT pg_try_advisory_xact_lock(2026011) AS got_job_lock;
SELECT classid, objid, objsubid, mode
FROM pg_locks
WHERE locktype = 'advisory' AND pid = pg_backend_pid()
ORDER BY objsubid, objid;
COMMIT;
SELECT count(*) AS held_after_commit
FROM pg_locks
WHERE locktype = 'advisory' AND pid = pg_backend_pid();`,
          explain: "For a two-int key, `classid` and `objid` hold the two numbers (`objsubid = 2`); a bigint key is split into high and low 32-bit halves (`objsubid = 1`). `_xact_` locks need no unlock: commit or rollback releases them, even if the Go code panics. A wallet service can call `pg_advisory_xact_lock(1001, userID)` at the start of every money-moving transaction to serialise one user's operations while different users run in parallel.",
        },
        {
          id: "ordered-transfer",
          title: "A deadlock-free transfer function",
          task: "Write `transfer(p_from int, p_to int, p_amount numeric)` in PL/pgSQL. Reject non-positive amounts with an exception. Before updating, lock **both** account rows in ascending id order with one `FOR NO KEY UPDATE` query, then debit and credit. Call `transfer(1, 2, 1500)`, `transfer(2, 1, 500)` and `transfer(3, 1, 2000)`.",
          check: "verify",
          verify: `SELECT id, holder, balance FROM accounts ORDER BY id;`,
          starter: `CREATE OR REPLACE FUNCTION transfer(p_from int, p_to int, p_amount numeric)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  -- TODO: validate, lock both rows in id order, debit, credit
  RAISE NOTICE 'transfer % -> % of % not implemented', p_from, p_to, p_amount;
END $$;

SELECT transfer(1, 2, 1500);
SELECT transfer(2, 1, 500);
SELECT transfer(3, 1, 2000);`,
          expected: ` id |   holder   | balance
----+------------+----------
  1 | Asha Rao   | 11000.00
  2 | Ravi Kumar | 11000.00
  3 | Meera Iyer |  8000.00
(3 rows)`,
          hints: [
            "`IF p_amount <= 0 THEN RAISE EXCEPTION 'amount must be positive'; END IF;`",
            "`PERFORM 1 FROM accounts WHERE id IN (p_from, p_to) ORDER BY id FOR NO KEY UPDATE;` locks in a deterministic order.",
            "Then the two `UPDATE`s; the `CHECK (balance >= 0)` already refuses overdrafts.",
          ],
          solution: `CREATE OR REPLACE FUNCTION transfer(p_from int, p_to int, p_amount numeric)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'amount must be positive, got %', p_amount;
  END IF;

  PERFORM 1 FROM accounts
  WHERE id IN (p_from, p_to)
  ORDER BY id
  FOR NO KEY UPDATE;

  UPDATE accounts SET balance = balance - p_amount WHERE id = p_from;
  UPDATE accounts SET balance = balance + p_amount WHERE id = p_to;
END $$;

SELECT transfer(1, 2, 1500);
SELECT transfer(2, 1, 500);
SELECT transfer(3, 1, 2000);`,
          explain: "Two concurrent calls `transfer(1, 2, …)` and `transfer(2, 1, …)` both lock account 1 first and then account 2, so the second simply waits for the first instead of forming a cycle. Lock order comes from the data (ids), not from the direction of the transfer. The same idea works in Go: sort the account ids before issuing `SELECT … FOR NO KEY UPDATE`.",
        },
      ],
      interview: [
        { q: "A production service logs \"deadlock detected\" a few times a day. How do you investigate and fix it?", a: "Read the server log's DETAIL lines (they name both processes, the lock types and the queries; enable log_lock_waits too). Identify the two code paths, then make them acquire locks in the same order (sort ids, lock parent before child consistently), shrink the transactions, and add a retry on 40P01 in the Go data layer. For live blocking, query pg_stat_activity with pg_blocking_pids() and pg_locks." },
        { q: "How do you make sure a cron job runs only once when the service has 6 replicas?", a: "Inside a transaction, call pg_try_advisory_xact_lock(hashtext('job-name')) (or a fixed bigint constant). The replica that gets true runs the job; the others exit immediately. The lock is released at commit or if the pod dies (the connection closes). For long jobs that cannot run inside one transaction, use a session lock on a dedicated, non-pooled connection, or a runs table with a unique (job, run_date) row as an idempotency guard." },
        { q: "What timeouts would you configure for a Go service's Postgres connections?", a: "A context deadline per request (pgx cancels the query when it fires), statement_timeout as a server-side backstop (e.g. 5–30s for an API role), lock_timeout of a few seconds for migrations and lock-heavy paths, and idle_in_transaction_session_timeout (e.g. 60s) so a leaked transaction cannot hold locks and the xmin horizon forever." },
      ],
    },
    {
      id: "mvcc-internals",
      title: "MVCC internals & vacuum",
      summary: "Row versions, xmin/xmax, ctid, HOT updates, wraparound, and why long transactions hurt everyone.",
      minutes: 35,
      setup: `SET client_min_messages = warning;
DROP TABLE IF EXISTS wallets CASCADE;

CREATE TABLE wallets (
  id       int PRIMARY KEY,
  owner    text NOT NULL,
  balance  numeric(12,2) NOT NULL,
  note     text
);
CREATE INDEX wallets_owner_idx ON wallets (owner);

INSERT INTO wallets (id, owner, balance) VALUES
  (1, 'Asha Rao',   5000.00),
  (2, 'Ravi Kumar', 1200.00),
  (3, 'Meera Iyer',  800.00);`,
      theory: [
        { type: "p", text: "PostgreSQL never overwrites a row in place. Every `UPDATE` writes a **new row version** (tuple) and marks the old one as expired; every `DELETE` only marks. Readers pick the version that is visible to their snapshot, which is why readers and writers do not block each other." },
        { type: "list", items: [
          "`xmin`: id of the transaction that created this version.",
          "`xmax`: id of the transaction that deleted or updated it, **or** that row-locked it. `0` means none.",
          "`ctid`: physical location `(page, item)`. It changes whenever a new version is written.",
          "A snapshot = \"transactions committed before me are visible; those in progress or later are not\".",
        ] },
        { type: "code", label: "hidden system columns", code: "SELECT ctid, xmin, xmax, * FROM wallets ORDER BY id;\n-- UPDATE = insert new version (new ctid, xmin = my xid) + set xmax on the old one" },
        { type: "h", text: "Dead tuples and VACUUM" },
        { type: "p", text: "Old versions become **dead** once no running snapshot can see them. `VACUUM` (usually autovacuum) marks their space reusable, updates the visibility map (which enables index-only scans) and freezes old rows. A heavily updated table that vacuum cannot keep up with grows: **bloat**." },
        { type: "h", text: "HOT updates" },
        { type: "p", text: "If an `UPDATE` changes **no indexed column** and the new version fits on the same page, PostgreSQL makes a **heap-only tuple** (HOT): no index entries are added, and the old version can be pruned without vacuum. Updating an indexed column forces new entries in **every** index. Keep frequently updated columns (balances, counters, `updated_at`) out of indexes when you can, and consider `fillfactor` below 100 on hot tables." },
        { type: "h", text: "The xmin horizon" },
        { type: "p", text: "Vacuum can only remove versions older than the oldest snapshot still in use anywhere. One long-running transaction, an abandoned `idle in transaction` session, a stale replication slot or a long query on a replica with `hot_standby_feedback` holds the horizon back, and every table in the database accumulates dead tuples." },
        { type: "code", label: "find what holds the horizon back", code: "SELECT pid, state, now() - xact_start AS xact_age, backend_xmin, left(query, 60) AS query\nFROM pg_stat_activity\nWHERE backend_xmin IS NOT NULL\nORDER BY age(backend_xmin) DESC\nLIMIT 5;" },
        { type: "warn", text: "`idle in transaction` usually means application code began a transaction and then waited on something else (an HTTP call, a channel, a panic recovered without rollback). Set `idle_in_transaction_session_timeout`, and in Go always `defer tx.Rollback(ctx)`." },
        { type: "h", text: "Transaction ID wraparound" },
        { type: "p", text: "Transaction ids are 32-bit and compared modulo 2^32, so about 2 billion transactions into the future looks like the past. Vacuum **freezes** old rows (marks them visible to everyone) to keep ids from wrapping. If freezing falls behind (`age(datfrozenxid)` approaching 2 billion) PostgreSQL first warns, then refuses new write transactions to protect data. Monitor `age(datfrozenxid)` per database and `age(relfrozenxid)` per table." },
        { type: "tip", text: "Row locks live in the tuple header (`xmax` plus info bits), not in shared memory. That is why `SELECT … FOR UPDATE` on many rows is cheap on memory but **dirties pages** and writes WAL: locking is a write." },
      ],
      example: {
        title: "UPDATE writes a new version",
        code: `SELECT id, ctid, balance FROM wallets ORDER BY id;

UPDATE wallets SET balance = balance + 100 WHERE id = 2;

SELECT id, ctid, balance FROM wallets ORDER BY id;`,
        output: ` id | ctid  | balance
----+-------+---------
  1 | (0,1) | 5000.00
  2 | (0,2) | 1200.00
  3 | (0,3) |  800.00
(3 rows)

 id | ctid  | balance
----+-------+---------
  1 | (0,1) | 5000.00
  2 | (0,4) | 1300.00
  3 | (0,3) |  800.00
(3 rows)`,
        notes: [
          "Ravi's row moved from item 2 to item 4 of page 0: the old version is still there, dead, until pruned or vacuumed.",
          "On a fresh copy of this lesson's data these ctids are always the same; on a busy table they depend on free space.",
        ],
      },
      challenges: [
        {
          id: "ctid-moves",
          title: "Watch a row move",
          task: "Credit Asha (id 1) ₹100 **twice** with two separate `UPDATE`s, delete Meera (id 3), then list `id, ctid, balance` of the remaining wallets by id.",
          starter: `SELECT id, ctid, balance FROM wallets ORDER BY id;
-- TODO: two credits for Asha, delete Meera, then list again`,
          expected: ` id | ctid  | balance
----+-------+---------
  1 | (0,5) | 5200.00
  2 | (0,2) | 1200.00
(2 rows)`,
          hints: [
            "Each `UPDATE` writes a new version at the next free item on the page.",
            "A `DELETE` writes nothing new; it only sets `xmax` on the existing version.",
          ],
          solution: `UPDATE wallets SET balance = balance + 100 WHERE id = 1;
UPDATE wallets SET balance = balance + 100 WHERE id = 1;
DELETE FROM wallets WHERE id = 3;
SELECT id, ctid, balance FROM wallets ORDER BY id;`,
          explain: "Two updates produce versions at items 4 and 5; the page now holds two dead versions of Asha and one deleted Meera. `ctid` is not a stable identifier: never store it in an application. Use the primary key.",
        },
        {
          id: "xmin-is-mine",
          title: "Which versions did my transaction write?",
          task: "Inside a transaction, insert wallet `(4, 'Kabir Shah', 300)` and credit Ravi (id 2) ₹50. Show `id, balance` and `created_by_me` (whether the row's `xmin` equals the current transaction id) for all wallets by id. Roll back, then list `id, balance` again.",
          starter: `BEGIN;
INSERT INTO wallets (id, owner, balance) VALUES (4, 'Kabir Shah', 300);
SELECT id, balance FROM wallets ORDER BY id;
COMMIT;
-- TODO: also credit Ravi, add created_by_me, and ROLLBACK instead`,
          expected: ` id | balance | created_by_me
----+---------+---------------
  1 | 5000.00 | f
  2 | 1250.00 | t
  3 |  800.00 | f
  4 |  300.00 | t
(4 rows)

 id | balance
----+---------
  1 | 5000.00
  2 | 1200.00
  3 |  800.00
(3 rows)`,
          hints: [
            "`pg_current_xact_id()` returns an `xid8`; cast it to compare with `xmin`: `xmin = pg_current_xact_id()::xid`.",
            "End with `ROLLBACK;` and select again.",
          ],
          solution: `BEGIN;
INSERT INTO wallets (id, owner, balance) VALUES (4, 'Kabir Shah', 300);
UPDATE wallets SET balance = balance + 50 WHERE id = 2;
SELECT id, balance, xmin = pg_current_xact_id()::xid AS created_by_me
FROM wallets ORDER BY id;
ROLLBACK;
SELECT id, balance FROM wallets ORDER BY id;`,
          explain: "Ravi's visible row is a brand-new version created by this transaction, just like Kabir's insert: an UPDATE is an INSERT of a new version plus an expiry of the old one. After `ROLLBACK`, the transaction is marked aborted in the commit log, so its versions become invisible instantly; nothing is undone row by row. The dead versions remain until vacuum.",
        },
        {
          id: "hot-vs-indexed",
          title: "HOT or not?",
          task: "In one transaction, set `note = 'vip'` for wallet 1 (non-indexed column) and change wallet 2's `owner` to `'Ravi K.'` (indexed column). Before committing, read this transaction's counters from `pg_stat_xact_user_tables` for `wallets`: `n_tup_upd` and `n_tup_hot_upd`. Commit.",
          starter: `BEGIN;
SELECT n_tup_upd, n_tup_hot_upd
FROM pg_stat_xact_user_tables
WHERE relname = 'wallets';
COMMIT;
-- TODO: do the two updates before reading the counters`,
          expected: ` n_tup_upd | n_tup_hot_upd
-----------+---------------
         2 |             1
(1 row)`,
          hints: [
            "`pg_stat_xact_user_tables` shows statistics for the current transaction only, so it is deterministic.",
            "Put the two `UPDATE`s right after `BEGIN`.",
          ],
          solution: `BEGIN;
UPDATE wallets SET note = 'vip' WHERE id = 1;
UPDATE wallets SET owner = 'Ravi K.' WHERE id = 2;
SELECT n_tup_upd, n_tup_hot_upd
FROM pg_stat_xact_user_tables
WHERE relname = 'wallets';
COMMIT;`,
          explain: "Two updates, one HOT: the `note` change touched no index, so no index entry was written. The `owner` change needed a new entry in `wallets_owner_idx` **and** in the primary key index, even though `id` did not change. On a real system, compare `n_tup_hot_upd / n_tup_upd` in `pg_stat_user_tables`; a low ratio on a hot table hints at an index on a frequently updated column or full pages (lower `fillfactor`).",
        },
        {
          id: "lock-in-header",
          title: "A row lock is a write to the row",
          task: "In a transaction, lock wallet 3 with `SELECT … FOR UPDATE`. Then show `id, ctid, locked_by_me` for all wallets by id, where `locked_by_me` is whether the row's `xmax` equals the current transaction id. Commit, and show `id, ctid` again.",
          starter: `BEGIN;
SELECT id, ctid FROM wallets ORDER BY id;
COMMIT;
-- TODO: lock wallet 3 first, and add locked_by_me`,
          expected: ` id
----
  3
(1 row)

 id | ctid  | locked_by_me
----+-------+--------------
  1 | (0,1) | f
  2 | (0,2) | f
  3 | (0,3) | t
(3 rows)

 id | ctid
----+-------
  1 | (0,1)
  2 | (0,2)
  3 | (0,3)
(3 rows)`,
          hints: [
            "`SELECT id FROM wallets WHERE id = 3 FOR UPDATE;`",
            "`xmax = pg_current_xact_id()::xid AS locked_by_me`",
          ],
          solution: `BEGIN;
SELECT id FROM wallets WHERE id = 3 FOR UPDATE;
SELECT id, ctid, xmax = pg_current_xact_id()::xid AS locked_by_me
FROM wallets ORDER BY id;
COMMIT;
SELECT id, ctid FROM wallets ORDER BY id;`,
          explain: "The lock did not create a new version (the `ctid` is unchanged), but it stamped this transaction's id into `xmax` with a \"locked only\" flag. So `xmax <> 0` does not mean deleted, and `FOR UPDATE` on many rows writes to many pages (and WAL). Other transactions that see an in-progress `xmax` wait on that transaction id: that is the `ShareLock on transaction` you see in deadlock reports.",
        },
      ],
      interview: [
        { q: "Why is a long-running or idle-in-transaction session dangerous even if it holds no locks?", a: "Its snapshot pins the xmin horizon: vacuum cannot remove any row version that became dead after it started, in any table of the database. Hot tables bloat, indexes grow, queries slow down, and freezing is delayed, inching towards wraparound. Fix it with idle_in_transaction_session_timeout, statement_timeout, monitoring xact_start in pg_stat_activity, and Go code that always rolls back (defer tx.Rollback) and never waits on network calls inside a transaction." },
        { q: "What is transaction ID wraparound and how do you prevent an outage from it?", a: "Xids are 32-bit and compared circularly, so rows older than ~2 billion transactions would suddenly look like they are in the future. Vacuum freezes old rows to prevent that; if age(datfrozenxid) gets too high, PostgreSQL forces aggressive anti-wraparound vacuums and ultimately stops accepting writes. Prevent it by keeping autovacuum healthy (enough workers, cost limits tuned for big tables), removing horizon blockers (old transactions, stale replication slots, orphaned prepared transactions) and alerting on age(datfrozenxid)." },
        { q: "Why can updating a single counter column be expensive, and what would you do about it?", a: "Every UPDATE writes a whole new tuple and, unless it is HOT, new entries in every index. A hot balance row updated thousands of times per second also creates dead tuples faster than vacuum removes them and serialises on the row lock. Keep updated columns unindexed so updates stay HOT, lower fillfactor, or switch to an append-only ledger (insert entries, derive or periodically roll up the balance) to spread the writes." },
      ],
    },
  ],
};

export default level;
