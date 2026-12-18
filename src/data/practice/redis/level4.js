// Redis · Level 4 — Atomicity & scripting. Schema: see src/data/practice/index.js.
// Runnable Redis code has no comment lines (redis-cli would run `#` as a command) and one command per line.
const level = {
  id: "redis-atomicity",
  title: "Atomicity & scripting",
  summary: "Transactions and WATCH, pipelining, Lua scripts, rate limiters and idempotency keys: the patterns that keep concurrent money code correct.",
  lessons: [
    {
      id: "transactions-watch",
      title: "Transactions & WATCH",
      summary: "MULTI/EXEC, why Redis has no rollback, and optimistic locking with WATCH.",
      minutes: 30,
      setup: `FLUSHDB
SET wallet:asha 50000
SET wallet:ravi 20000
SET stock:sku-42 3
SET order:count 0`,
      theory: [
        {
          type: "p",
          text: "A Redis **transaction** is a queue of commands that run one after another with nothing from other clients squeezed in between. `MULTI` opens the queue, every command you send is answered with `QUEUED`, and `EXEC` runs the whole queue and returns all the replies in one array.",
        },
        {
          type: "code",
          label: "the shape of a transaction",
          code: `MULTI
DECRBY wallet:asha 10000
INCRBY wallet:ravi 10000
EXEC`,
        },
        {
          type: "h",
          text: "Queued, not executed",
        },
        {
          type: "p",
          text: "Between `MULTI` and `EXEC` nothing has run yet. You get `QUEUED`, not a result, so you cannot read a value inside the transaction and use it to decide the next command. Branching on data needs either `WATCH` (below) or a Lua script (next lessons). `DISCARD` throws the queue away.",
        },
        {
          type: "h",
          text: "Two kinds of errors, and no rollback",
        },
        {
          type: "list",
          items: [
            "**Syntax-level errors** found while queueing (unknown command, wrong number of arguments) make the server remember the problem. `EXEC` then refuses everything and replies `EXECABORT`: **nothing runs**.",
            "**Runtime errors** (for example `LPUSH` on a string key, `INCR` on text) only fail that one command at `EXEC` time. Every other command in the queue still runs and stays applied.",
          ],
        },
        {
          type: "warn",
          text: "There is **no rollback**. If command 2 of 3 fails at runtime, commands 1 and 3 have already changed data. A Redis transaction guarantees isolation (nobody interleaves) and all-or-nothing delivery of the queue, not SQL-style undo. Validate inputs before you queue.",
        },
        {
          type: "h",
          text: "WATCH: optimistic locking",
        },
        {
          type: "p",
          text: "`WATCH key [key ...]` marks keys before `MULTI`. If any watched key is modified by **anyone** before `EXEC`, `EXEC` aborts and replies `(nil)` without running the queue. You read the value, decide in your app, queue the writes, and `EXEC` only succeeds if the data did not change since you read it. On `(nil)` you re-read and retry.",
        },
        {
          type: "code",
          label: "two terminals, one race",
          code: `terminal A                       terminal B
WATCH wallet:asha
GET wallet:asha   -> "50000"
                                 DECRBY wallet:asha 40000
MULTI
DECRBY wallet:asha 20000
EXEC              -> (nil)       (aborted: B changed the key)`,
        },
        {
          type: "tip",
          text: "Any modification to a watched key aborts the transaction, even a write by the **same** connection after `WATCH`. `EXEC`, `DISCARD`, `UNWATCH` and closing the connection all clear the watches. Always cap the retry loop (for example 5 attempts with a little jitter): under heavy contention optimistic retries thrash.",
        },
        {
          type: "code",
          label: "the same loop in Go (go-redis, illustrative)",
          code: `func debit(ctx context.Context, rdb *redis.Client, key string, amount int64) error {
	for attempt := 0; attempt < 5; attempt++ {
		err := rdb.Watch(ctx, func(tx *redis.Tx) error {
			balance, err := tx.Get(ctx, key).Int64()
			if err != nil {
				return err
			}
			if balance < amount {
				return errInsufficient
			}
			_, err = tx.TxPipelined(ctx, func(pipe redis.Pipeliner) error {
				pipe.DecrBy(ctx, key, amount)
				return nil
			})
			return err
		}, key)
		if !errors.Is(err, redis.TxFailedErr) {
			return err
		}
	}
	return errTooMuchContention
}`,
        },
        {
          type: "h",
          text: "Pick the smallest tool",
        },
        {
          type: "list",
          items: [
            "A single command (`INCRBY`, `SET NX`, `HINCRBY`) is already atomic. Do not wrap it in `MULTI`.",
            "Read, decide, write under contention: a **Lua script** does it in one atomic step with real branching and no retries (lesson 3).",
            "`MULTI` is right for a fixed set of writes that must land together, like moving paise between two wallets you have already validated.",
            "In Redis Cluster every key in a transaction (and every WATCHed key) must live in the same hash slot.",
          ],
        },
      ],
      example: {
        title: "Moving money between two wallets",
        code: `MULTI
DECRBY wallet:asha 10000
INCRBY wallet:ravi 10000
EXEC
MGET wallet:asha wallet:ravi`,
        output: `OK
QUEUED
QUEUED
1) (integer) 40000
2) (integer) 30000
1) "40000"
2) "30000"`,
        notes: [
          "Each command inside `MULTI` answers `QUEUED`; the two real replies arrive together as the `EXEC` array.",
          "The `MGET` after `EXEC` shows both balances moved: 10000 paise out of Asha's wallet and into Ravi's.",
        ],
      },
      challenges: [
        {
          id: "atomic-transfer",
          title: "Transfer in one transaction",
          task: "Move 15000 paise from `wallet:asha` to `wallet:ravi` so the debit and the credit land together. Print only the `EXEC` result.",
          starter: `DECRBY wallet:asha 15000
INCRBY wallet:ravi 15000`,
          expected: `OK
QUEUED
QUEUED
1) (integer) 35000
2) (integer) 35000`,
          hints: [
            "Open the queue with `MULTI` before the two commands.",
            "Finish with `EXEC`; its reply is the array of both results.",
          ],
          solution: `MULTI
DECRBY wallet:asha 15000
INCRBY wallet:ravi 15000
EXEC`,
          explain: "Without `MULTI`, another client could read the wallets after the debit and before the credit and see money missing. Inside `MULTI`/`EXEC` the two commands run back to back, and the reply is one array with each command's result in order.",
        },
        {
          id: "discard-and-abort",
          title: "DISCARD and EXECABORT",
          task: "Open a transaction that debits Asha 5000, then change your mind with `DISCARD`. Open a second one, queue `DECRBY wallet:asha 5000`, then queue the misspelt command `INCRBYY wallet:ravi 5000`, then `EXEC`. Finish by printing `wallet:asha` to prove neither transaction changed anything.",
          starter: `GET wallet:asha
ECHO "TODO: MULTI ... DISCARD, then MULTI ... EXEC with a typo"`,
          expected: `OK
QUEUED
OK
OK
QUEUED
(error) ERR unknown command 'INCRBYY', with args beginning with: 'wallet:ravi' '5000' 
(error) EXECABORT Transaction discarded because of previous errors.
"50000"`,
          hints: [
            "`DISCARD` ends the transaction and drops the queue; start a fresh `MULTI` afterwards.",
            "The misspelt command is refused when you queue it, and the later `EXEC` replies `EXECABORT`.",
            "End with `GET wallet:asha`; it should still show the original 50000.",
          ],
          solution: `MULTI
DECRBY wallet:asha 5000
DISCARD
MULTI
DECRBY wallet:asha 5000
INCRBYY wallet:ravi 5000
EXEC
GET wallet:asha`,
          explain: "`DISCARD` empties the queue. The unknown command `INCRBYY` is rejected as it is queued, which flags the transaction, so `EXEC` returns `EXECABORT` and runs **nothing**, not even the valid `DECRBY`. This is the one case where a Redis transaction is all-or-nothing.",
        },
        {
          id: "no-rollback",
          title: "A runtime error does not roll back",
          task: "A buggy checkout transaction decrements `stock:sku-42`, pushes onto it with `LPUSH` (a string key, so this fails at runtime), then increments `order:count`. Run all three inside `MULTI`/`EXEC`, then print `stock:sku-42` and `order:count` with one `MGET`.",
          starter: `DECR stock:sku-42
LPUSH stock:sku-42 reserved
INCR order:count`,
          expected: `OK
QUEUED
QUEUED
QUEUED
1) (integer) 2
2) (error) WRONGTYPE Operation against a key holding the wrong kind of value
3) (integer) 1
1) "2"
2) "1"`,
          hints: [
            "Wrap the three commands in `MULTI` ... `EXEC`.",
            "The `LPUSH` reply inside the `EXEC` array will be an error, but the other two replies are normal integers.",
            "Then `MGET stock:sku-42 order:count`.",
          ],
          solution: `MULTI
DECR stock:sku-42
LPUSH stock:sku-42 reserved
INCR order:count
EXEC
MGET stock:sku-42 order:count`,
          explain: "The error for `LPUSH` appears only inside the `EXEC` array, and the `DECR` before it and the `INCR` after it both stayed applied: stock is 2 and the order count is 1. Redis does not undo anything. That is why you validate types and arguments **before** queueing, and why a transaction is not a substitute for SQL `BEGIN`/`ROLLBACK`.",
        },
        {
          id: "watch-retry",
          title: "Optimistic debit with a retry",
          task: "You read Asha's balance under `WATCH`, but another client changes it before your `EXEC` (the starter simulates that with a `SET` of 45000 on the same connection). Your first attempt must abort. Then retry properly: `WATCH` again, read the balance, queue a 20000 debit, `EXEC`, and print the final balance.",
          starter: `WATCH wallet:asha
GET wallet:asha
SET wallet:asha 45000
MULTI
DECRBY wallet:asha 20000
EXEC`,
          expected: `OK
"50000"
OK
OK
QUEUED
(nil)
OK
"45000"
OK
QUEUED
1) (integer) 25000
"25000"`,
          hints: [
            "The starter's first attempt is correct: the `SET` after `WATCH` makes `EXEC` reply `(nil)`.",
            "Keep that attempt, then repeat `WATCH`, `GET`, `MULTI`, `DECRBY`, `EXEC` without the conflicting `SET`.",
            "End with `GET wallet:asha` to show 25000.",
          ],
          solution: `WATCH wallet:asha
GET wallet:asha
SET wallet:asha 45000
MULTI
DECRBY wallet:asha 20000
EXEC
WATCH wallet:asha
GET wallet:asha
MULTI
DECRBY wallet:asha 20000
EXEC
GET wallet:asha`,
          explain: "The first `EXEC` returns `(nil)` because the watched key changed after the read, so the debit was never applied and the stale balance (50000) was never trusted. The retry re-reads the fresh 45000, queues the debit and succeeds: 25000. In a real client this is the loop from the theory, bounded by a maximum number of attempts.",
        },
      ],
      interview: [
        {
          q: "Is a Redis MULTI/EXEC transaction the same as a SQL transaction?",
          a: "No. It gives isolation (the queue runs without interleaving) but no rollback: runtime errors fail only their own command and the rest stay applied. Syntax errors found while queueing abort the whole EXEC with EXECABORT. You also cannot read inside the transaction and branch, so check-then-act needs WATCH or Lua.",
        },
        {
          q: "How does WATCH implement optimistic locking, and when does it hurt?",
          a: "WATCH flags keys; if any of them is written before EXEC, EXEC returns nil and runs nothing, so the client retries with fresh data. It is cheap with low contention but thrashes on hot keys such as a popular wallet or inventory counter, where a Lua script (one atomic step, no retries) is the better tool.",
        },
        {
          q: "How would you debit a wallet only if the balance is sufficient?",
          a: "Not with a plain MULTI, because the balance check cannot be inside it. Either WATCH the key, read, check, MULTI/DECRBY/EXEC and retry on nil, or run a Lua script that reads, compares and decrements atomically. For real money the source of truth should still be a PostgreSQL transaction, with Redis as a fast guard or cache.",
        },
      ],
    },
    {
      id: "pipelining-batching",
      title: "Pipelining & batching",
      summary: "Cut network round trips with MSET/MGET/HMGET, pipelines and Lua, and know what is atomic and what is not.",
      minutes: 30,
      setup: `FLUSHDB
MSET wallet:1 1000 wallet:2 2500 wallet:3 400
HSET user:1 name "Asha Rao" city Mumbai tier gold points 1200
HSET user:2 name "Ravi Kumar" city Pune tier silver points 300`,
      theory: [
        {
          type: "p",
          text: "Redis executes a command in microseconds, but every command you send waits for its reply: one network **round trip**. At 0.5 ms between your service and Redis, 1,000 sequential `GET`s cost half a second of pure waiting even though the server was nearly idle. Most Redis performance problems in services are round-trip problems, not CPU problems.",
        },
        {
          type: "h",
          text: "Three ways to batch",
        },
        {
          type: "list",
          items: [
            "**Multi-key commands**: `MSET`, `MGET`, `HMGET`, `HSET key f1 v1 f2 v2`, `DEL k1 k2`, `ZADD key s1 m1 s2 m2`. One command, one reply, atomic per command.",
            "**Pipelining**: the client writes many commands to the socket without waiting, then reads all the replies. The server processes them in order. Not atomic: other clients' commands can run in between.",
            "**Lua scripts**: one `EVAL` runs any number of commands atomically on the server, with loops and logic. Next lesson goes deep.",
          ],
        },
        {
          type: "code",
          label: "a pipeline in Go (go-redis, illustrative)",
          code: `pipe := rdb.Pipeline()
for _, w := range wallets {
	pipe.Get(ctx, "wallet:"+w)
}
cmds, err := pipe.Exec(ctx)
if err != nil && !errors.Is(err, redis.Nil) {
	return err
}
for _, cmd := range cmds {
	balance, _ := cmd.(*redis.StringCmd).Int64()
	_ = balance
}`,
        },
        {
          type: "tip",
          text: "`pipe.Exec` returns the first command error, but every command still has its own result. Check each `cmd.Err()` when partial failure matters. `redis.Nil` just means a missing key.",
        },
        {
          type: "h",
          text: "Pipeline is not MULTI",
        },
        {
          type: "p",
          text: "A plain pipeline only saves round trips. If another client writes between your commands, you will see it. Wrapping the batch in `MULTI`/`EXEC` (go-redis calls this `TxPipeline`) makes it a transaction **and** a single round trip, but adds the no-rollback rules from the previous lesson.",
        },
        {
          type: "h",
          text: "Keep batches bounded",
        },
        {
          type: "list",
          items: [
            "The server buffers every reply until the client reads them. A 1,000,000-command pipeline can balloon server memory and delay other clients. Send chunks of roughly 100 to 1,000 commands.",
            "`MGET` of a million keys blocks the server for the whole call, just like any long command. Chunk it.",
            "In Redis Cluster, multi-key commands need all keys in one hash slot (`CROSSSLOT` error otherwise). Cluster-aware clients split a pipeline per node for you; `MGET` across slots you must split yourself.",
          ],
        },
        {
          type: "h",
          text: "Bulk loading",
        },
        {
          type: "code",
          label: "redis-cli --pipe takes raw protocol on stdin",
          code: `printf 'SET bonus:1 10\\r\\nSET bonus:2 20\\r\\n' | redis-cli --pipe

generate-protocol.sh | redis-cli --pipe
ALL DONE. errors: 0, replies: 2`,
        },
        {
          type: "p",
          text: "For millions of rows, generate the Redis protocol (or plain commands) with a script and stream it through `redis-cli --pipe`; it does not wait for replies and is much faster than looping `redis-cli` calls. For small deterministic seeding, a Lua loop is handy (you will use one below), but a long loop blocks every other client while it runs.",
        },
        {
          type: "warn",
          text: "Seeding with a Lua loop of 100 keys is fine. A Lua loop over millions of keys freezes Redis for seconds. Never loop over big data in a script on a production server.",
        },
      ],
      example: {
        title: "One round trip instead of three",
        code: `MSET reward:1 100 reward:2 250 reward:3 75
MGET reward:1 reward:2 reward:3
HMGET user:1 name tier`,
        output: `OK
1) "100"
2) "250"
3) "75"
1) "Asha Rao"
2) "gold"`,
        notes: [
          "`MSET` is atomic: all three keys appear together or not at all.",
          "`HMGET` reads chosen fields of one hash, so you never download the whole object when you need two fields.",
        ],
      },
      challenges: [
        {
          id: "batched-reads",
          title: "Read in two round trips",
          task: "Return the balances of `wallet:1`, `wallet:2`, `wallet:3` and the missing `wallet:9` in that order, then the `name`, `tier` and `points` of `user:1`. Two commands in total.",
          starter: `GET wallet:1
ECHO "TODO: one MGET, one HMGET"`,
          expected: `1) "1000"
2) "2500"
3) "400"
4) (nil)
1) "Asha Rao"
2) "gold"
3) "1200"`,
          hints: [
            "`MGET` takes several keys and returns `(nil)` for missing ones.",
            "`HMGET user:1 field ...` for the hash fields.",
          ],
          solution: `MGET wallet:1 wallet:2 wallet:3 wallet:9
HMGET user:1 name tier points`,
          explain: "Two commands means two round trips for seven values. `MGET` and `HMGET` keep the order you asked for and return `(nil)` for anything missing, so the caller can map replies back to keys by position.",
        },
        {
          id: "batched-write",
          title: "Seed four wallets at once",
          task: "Create `reward:1` to `reward:4` with the values 100, 200, 300, 400 using a single command. This changes data, so it is checked by reading them back.",
          check: "verify",
          starter: "SET reward:1 100",
          verify: "MGET reward:1 reward:2 reward:3 reward:4",
          expected: `1) "100"
2) "200"
3) "300"
4) "400"`,
          hints: [
            "One command that sets many keys: `MSET`.",
            "Alternate key and value: `MSET k1 v1 k2 v2 ...`.",
          ],
          solution: "MSET reward:1 100 reward:2 200 reward:3 300 reward:4 400",
          explain: "`MSET` writes all pairs in one atomic step and one round trip. If you needed a different expiry per key you would pipeline `SET ... EX` commands instead, since `MSET` has no expiry option.",
        },
        {
          id: "lua-seed",
          title: "Seed N keys with a Lua loop",
          task: "Write one `EVAL` that creates `bonus:1` to `bonus:N`, where `bonus:i` holds `i * 10`, with N passed as `ARGV[1]`. Run it for N = 100. It is checked by reading back the first, the last and the sum of all hundred values.",
          check: "verify",
          starter: "EVAL \"return 0\" 0 100",
          verify: `EXISTS bonus:1 bonus:100 bonus:101
GET bonus:100
EVAL "local total = 0 for i = 1, 100 do total = total + tonumber(redis.call('GET', 'bonus:' .. i)) end return total" 0`,
          expected: `(integer) 2
"1000"
(integer) 50500`,
          hints: [
            "Inside the script, `tonumber(ARGV[1])` gives the loop bound.",
            "`for i = 1, n do redis.call('SET', 'bonus:' .. i, i * 10) end`; `..` joins strings in Lua.",
            "No keys are passed in, so the key count is `0`: `EVAL \"...\" 0 100`.",
          ],
          solution: "EVAL \"for i = 1, tonumber(ARGV[1]) do redis.call('SET', 'bonus:' .. i, i * 10) end return tonumber(ARGV[1])\" 0 100",
          explain: "A hundred `SET`s run inside the server with no network between them, so it is one round trip. The script builds key names itself, which is fine for seeding but breaks Redis Cluster's rule that scripts should declare every key in `KEYS`. Do not use this pattern in production request paths.",
        },
        {
          id: "batch-credit",
          title: "Credit many wallets atomically",
          task: "A rewards job must credit `wallet:1` by 100, `wallet:2` by 200 and `wallet:3` by 300 in one round trip, with no other client able to run in between. Use one `EVAL` that takes the wallets as `KEYS` and the amounts as `ARGV` and returns how many wallets it credited. Checked by reading the three wallets back.",
          check: "verify",
          starter: "INCRBY wallet:1 100",
          verify: "MGET wallet:1 wallet:2 wallet:3",
          expected: `1) "1100"
2) "2700"
3) "700"`,
          hints: [
            "Pass the three wallet keys as `KEYS` (key count `3`) and the three amounts as `ARGV`.",
            "Loop `for i = 1, #KEYS do redis.call('INCRBY', KEYS[i], ARGV[i]) end`.",
            "Return `#KEYS` at the end.",
          ],
          solution: "EVAL \"for i = 1, #KEYS do redis.call('INCRBY', KEYS[i], ARGV[i]) end return #KEYS\" 3 wallet:1 wallet:2 wallet:3 100 200 300",
          explain: "A pipeline of three `INCRBY`s would also take one round trip, but other clients could read in between, and a client crash mid-way could leave the batch half sent. The script is atomic. Declaring the wallets in `KEYS` keeps it cluster-friendly as long as they share a slot (use hash tags such as `{rewards}:1`).",
        },
      ],
      interview: [
        {
          q: "What is the difference between pipelining and MULTI/EXEC?",
          a: "Pipelining only batches network I/O: the client sends many commands before reading replies, and other clients' commands can interleave. MULTI/EXEC makes the queue isolated and delivered together, but has no rollback. In go-redis, Pipeline is the first and TxPipeline is the second. Pipelining solves latency; transactions solve interleaving.",
        },
        {
          q: "Your service does 2,000 sequential GETs per request and is slow while Redis CPU is idle. What do you do?",
          a: "It is round-trip bound. Replace the loop with MGET (or HMGET/HGETALL if data is in hashes), or a pipeline if the commands differ, in bounded chunks of a few hundred. In Cluster, group keys per slot or use a cluster-aware pipeline. Also consider whether those reads belong in a local cache.",
        },
        {
          q: "How would you bulk-load 50 million keys?",
          a: "Generate protocol or commands offline and stream them through redis-cli --pipe (or large bounded pipelines from a loader), not a Lua loop or one command per round trip. Load into a replica or a fresh instance when possible, and watch memory and the replication buffer.",
        },
      ],
    },
    {
      id: "lua-scripting",
      title: "Lua scripting",
      summary: "Run read-decide-write logic atomically on the server with EVAL: KEYS vs ARGV, return types, pcall and real wallet scripts.",
      minutes: 35,
      setup: `FLUSHDB
SET wallet:asha 50000
SET wallet:ravi 2000
SET lock:job1 token-a1
SET greeting hello
SET counter:visits 7`,
      theory: [
        {
          type: "p",
          text: "`EVAL script numkeys key [key ...] arg [arg ...]` runs a Lua script **inside Redis**. The server executes a script as one uninterrupted unit, like one huge command: no other client's command runs while it is running. That makes scripts the right tool for read-decide-write logic that `MULTI` cannot express.",
        },
        {
          type: "code",
          label: "anatomy",
          code: `EVAL "return redis.call('GET', KEYS[1])" 1 wallet:asha
      ^script                              ^numkeys ^KEYS[1]
EVAL "..." 1 wallet:asha 30000 INR     -- ARGV[1] = 30000, ARGV[2] = INR`,
        },
        {
          type: "h",
          text: "KEYS vs ARGV",
        },
        {
          type: "p",
          text: "Everything that is a **key name** must be passed in `KEYS`; everything else (amounts, timestamps, tokens) goes in `ARGV`. Redis Cluster uses `KEYS` to route the script to the right shard and to check that all keys share a slot. A script that builds key names internally works on a single node but is not cluster-safe. Both are arrays indexed from **1** in Lua.",
        },
        {
          type: "h",
          text: "redis.call vs redis.pcall",
        },
        {
          type: "list",
          items: [
            "`redis.call` raises an error when the command fails, which aborts the script and returns that error to the client. Writes already done by the script stay applied (there is no rollback).",
            "`redis.pcall` returns the error as a table `{err = '...'}` so the script can handle it and continue.",
          ],
        },
        {
          type: "h",
          text: "Return type conversion",
        },
        {
          type: "list",
          items: [
            "Lua number to Redis **integer**, truncating decimals: `return 3.9` gives `3`. Return a string if you need the decimals.",
            "Lua string to bulk string. Lua table (array) to a Redis array; the array stops at the first `nil`.",
            "Lua `true` to integer `1`. Lua `false` and `nil` to a nil reply (`(nil)`).",
            "A Redis nil reply inside a script (for example `GET` of a missing key) becomes Lua `false`, not `nil`.",
          ],
        },
        {
          type: "warn",
          text: "A script blocks the whole server while it runs, with a default 5 second `lua-time-limit` after which Redis starts answering `BUSY` to everyone else. Keep scripts short, never loop over unbounded data, and never call anything slow. Also do not use `TIME` or random numbers to decide writes; pass `now_ms` in as an `ARGV` so scripts stay deterministic and testable.",
        },
        {
          type: "h",
          text: "Caching scripts: EVALSHA",
        },
        {
          type: "code",
          label: "send the body once, then call by hash",
          code: `SCRIPT LOAD "return redis.call('GET', KEYS[1])"
"d3c21d0c2b9ca22f82737626a27bcaf5d288f99f"
EVALSHA d3c21d0c2b9ca22f82737626a27bcaf5d288f99f 1 wallet:asha
SCRIPT EXISTS d3c21d0c2b9ca22f82737626a27bcaf5d288f99f
1) (integer) 1`,
        },
        {
          type: "p",
          text: "The SHA1 of the script text identifies it. If the server restarted or failed over, `EVALSHA` answers `NOSCRIPT` and the client falls back to `EVAL` (or `SCRIPT LOAD`). go-redis' `redis.NewScript(...).Run(...)` does exactly that dance for you.",
        },
        {
          type: "code",
          label: "go-redis (illustrative)",
          code: `var debit = redis.NewScript(\`
local bal = tonumber(redis.call('GET', KEYS[1]) or '0')
local amt = tonumber(ARGV[1])
if bal < amt then return -1 end
return redis.call('DECRBY', KEYS[1], amt)
\`)

newBalance, err := debit.Run(ctx, rdb, []string{"wallet:asha"}, 30000).Int64()`,
        },
        {
          type: "tip",
          text: "In a script, check `redis.call('GET', ...)` for a missing key with `or`: `tonumber(redis.call('GET', KEYS[1]) or '0')`. In the multi-line form used by the Go client, keep scripts in files or constants and unit test them against a real Redis. Redis 7 also offers **Functions** (`FUNCTION LOAD`), a persistent, named alternative to `EVAL`.",
        },
      ],
      example: {
        title: "KEYS, ARGV and return conversion",
        code: `EVAL "return {KEYS[1], ARGV[1], ARGV[2]}" 1 wallet:asha 100 INR
EVAL "return redis.call('GET', KEYS[1])" 1 wallet:asha
EVAL "return 3.9" 0
EVAL "return true" 0
EVAL "return false" 0`,
        output: `1) "wallet:asha"
2) "100"
3) "INR"
"50000"
(integer) 3
(integer) 1
(nil)`,
        notes: [
          "`numkeys` tells Redis how many of the trailing arguments are keys; the rest are `ARGV`.",
          "`3.9` came back as `3`, `true` as `1` and `false` as `(nil)`: always design your scripts' return values around these rules.",
        ],
      },
      challenges: [
        {
          id: "can-afford",
          title: "Can this wallet afford it?",
          task: "Write a script that takes a wallet key and an amount, and returns true when the balance is at least the amount. Run it for `wallet:asha` with 30000 and for `wallet:ravi` with 30000. Expect `1` and then `(nil)`.",
          starter: `GET wallet:asha
GET wallet:ravi`,
          expected: `(integer) 1
(nil)`,
          hints: [
            "`tonumber(redis.call('GET', KEYS[1]))` turns the stored string into a number.",
            "Return the comparison with `>=` directly.",
            "A Lua `false` reply is `(nil)`.",
          ],
          solution: `EVAL "return tonumber(redis.call('GET', KEYS[1])) >= tonumber(ARGV[1])" 1 wallet:asha 30000
EVAL "return tonumber(redis.call('GET', KEYS[1])) >= tonumber(ARGV[1])" 1 wallet:ravi 30000`,
          explain: "Values are strings in Redis, so both sides are converted with `tonumber` before comparing. The boolean result converts to `1` or `(nil)`, which is why many scripts return explicit numbers (0/1) instead, to avoid an ambiguous nil.",
        },
        {
          id: "safe-unlock",
          title: "Compare-and-delete a lock",
          task: "`lock:job1` is held by the token `token-a1`. Write a script that deletes the lock only when its value equals the token you pass in, otherwise leaves it alone, returning the number of keys deleted. Call it with the wrong token `token-zz`, then the right token `token-a1`, then check with `EXISTS lock:job1`.",
          starter: `DEL lock:job1
ECHO "TODO: delete only when the value matches"`,
          expected: `(integer) 0
(integer) 1
(integer) 0`,
          hints: [
            "`if redis.call('GET', KEYS[1]) == ARGV[1] then ... end`",
            "Return `redis.call('DEL', KEYS[1])` in the matching branch and `0` otherwise.",
            "This is the safe-release step of a distributed lock; a plain `DEL` could remove someone else's lock.",
          ],
          solution: `EVAL "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0" 1 lock:job1 token-zz
EVAL "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0" 1 lock:job1 token-a1
EXISTS lock:job1`,
          explain: "`GET` then `DEL` from the client has a gap: the lock could expire and be re-acquired by another worker in between, and you would delete **their** lock. In a script, the compare and the delete are one atomic step. Level 5 builds a full lock on this.",
        },
        {
          id: "pcall-fallback",
          title: "Survive a failing command with pcall",
          task: "Write a script that increments a counter with `redis.pcall` and returns the new value, or `-1` if the increment fails. Run it on `counter:visits` (a number) and on `greeting` (text, so `INCR` errors).",
          starter: "EVAL \"return redis.call('INCR', KEYS[1])\" 1 greeting",
          expected: `(integer) 8
(integer) -1`,
          hints: [
            "`local r = redis.pcall('INCR', KEYS[1])` returns a table with an `err` field on failure.",
            "`if type(r) == 'table' then return -1 end`",
            "Return `r` otherwise.",
          ],
          solution: `EVAL "local r = redis.pcall('INCR', KEYS[1]) if type(r) == 'table' then return -1 end return r" 1 counter:visits
EVAL "local r = redis.pcall('INCR', KEYS[1]) if type(r) == 'table' then return -1 end return r" 1 greeting`,
          explain: "With `redis.call`, the second `INCR` would abort the script with an error. `redis.pcall` hands the error back as `{err = '...'}` so the script decides what to do. Use it when failure is expected and recoverable; use `redis.call` when you want any failure to stop the script immediately.",
        },
        {
          id: "debit-if-enough",
          title: "Atomic debit if the balance is enough",
          task: "Write the wallet-debit script: take the wallet key and an amount, return the new balance after subtracting when the balance is sufficient, and `-1` without changing anything when it is not. Debit `wallet:asha` by 30000 twice, then read the final balance.",
          starter: `DECRBY wallet:asha 30000
DECRBY wallet:asha 30000
GET wallet:asha`,
          expected: `(integer) 20000
(integer) -1
"20000"`,
          hints: [
            "Read with `tonumber(redis.call('GET', KEYS[1]) or '0')` so a missing wallet counts as 0.",
            "If `bal < amount`, return `-1` before writing anything.",
            "Otherwise `return redis.call('DECRBY', KEYS[1], amount)`, which gives the new balance.",
          ],
          solution: `EVAL "local bal = tonumber(redis.call('GET', KEYS[1]) or '0') local amt = tonumber(ARGV[1]) if bal < amt then return -1 end return redis.call('DECRBY', KEYS[1], amt)" 1 wallet:asha 30000
EVAL "local bal = tonumber(redis.call('GET', KEYS[1]) or '0') local amt = tonumber(ARGV[1]) if bal < amt then return -1 end return redis.call('DECRBY', KEYS[1], amt)" 1 wallet:asha 30000
GET wallet:asha`,
          explain: "The starter happily takes the balance negative. The script reads, compares and writes as one atomic unit, so two concurrent debits can never both pass the check against the same balance. The first call leaves 20000; the second sees 20000 < 30000 and returns `-1`, leaving the balance untouched.",
        },
      ],
      interview: [
        {
          q: "Why are Lua scripts atomic, and what is the catch?",
          a: "Redis runs one command or script at a time on its single execution thread, so nothing interleaves with a running script. The catch is that a long script blocks every other client; after lua-time-limit Redis answers BUSY to others. Keep scripts short and bounded, never loop over unbounded data.",
        },
        {
          q: "Why must key names be passed in KEYS and not built inside the script?",
          a: "Redis Cluster uses KEYS to route the script and to enforce that all keys are in one hash slot. Keys built inside ARGV or the script body are invisible to that check, so the script may run on the wrong node or break on resharding. Use hash tags like {user:42}:wallet to colocate related keys.",
        },
        {
          q: "What are the failure modes of EVALSHA in production?",
          a: "The script cache is per-server and lost on restart or failover to a replica that never loaded it, so EVALSHA can answer NOSCRIPT. Clients must fall back to EVAL or SCRIPT LOAD and retry (go-redis Script.Run does this). Never assume a SHA is loaded.",
        },
      ],
    },
    {
      id: "rate-limiters",
      title: "Rate limiters",
      summary: "Fixed window, sliding log, sliding counter and token bucket: build them, compare them, choose one.",
      minutes: 40,
      setup: `FLUSHDB
HSET plan:limits free 5 pro 100
ZADD rl:log:user:2 1000 req-1 2000 req-2 3000 req-3
SET rl:swc:user:3:prev 8
SET rl:swc:user:3:cur 3
SCRIPT LOAD "local cap = tonumber(ARGV[1]) local rate = tonumber(ARGV[2]) local now = tonumber(ARGV[3]) local cost = tonumber(ARGV[4]) local st = redis.call('HMGET', KEYS[1], 'tokens', 'ts') local tokens = tonumber(st[1]) local ts = tonumber(st[2]) if tokens == nil then tokens = cap ts = now end tokens = math.min(cap, tokens + (now - ts) * rate / 1000) local allowed = 0 local retry = 0 if tokens >= cost then tokens = tokens - cost allowed = 1 else retry = math.ceil((cost - tokens) * 1000 / rate) end redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now) redis.call('PEXPIRE', KEYS[1], math.ceil(cap / rate * 1000) * 2) return {allowed, math.floor(tokens), retry}"`,
      theory: [
        {
          type: "p",
          text: "A rate limiter answers one question per request: **allowed or not?** Redis is the standard place to keep the counters because they are shared between all your app instances, fast, and expire on their own. The algorithms differ in accuracy, memory and burst behaviour.",
        },
        {
          type: "h",
          text: "1. Fixed window counter",
        },
        {
          type: "code",
          label: "per user, per minute",
          code: `INCR rl:fixed:user:42:202612181030
EXPIRE rl:fixed:user:42:202612181030 60 NX
-- allowed while the INCR result <= limit`,
        },
        {
          type: "p",
          text: "Cheapest option: one integer per window. `EXPIRE ... NX` (Redis 7) sets the expiry only when none exists, so it is safe to run on every request and the window cleans itself up. The flaw is the **boundary burst**: a user can send the full limit at the end of one window and again at the start of the next, doubling the rate for a moment.",
        },
        {
          type: "h",
          text: "2. Sliding window log",
        },
        {
          type: "code",
          label: "a sorted set of request timestamps",
          code: `ZREMRANGEBYSCORE rl:log:user:42 0 (now_ms - window_ms)
ZCARD rl:log:user:42
-- if count < limit: ZADD rl:log:user:42 now_ms <unique-request-id>`,
        },
        {
          type: "p",
          text: "Exact: it remembers every request time, so the limit holds over **any** window. The price is memory (one entry per request in the window) and the members must be unique, so include a request id or sequence. Good for low limits like 5 logins per 15 minutes; heavy for 10,000 requests per minute.",
        },
        {
          type: "h",
          text: "3. Sliding window counter (approximation)",
        },
        {
          type: "p",
          text: "Keep two integers, the previous and the current fixed window, and weigh the previous one by how much of it still overlaps the sliding window: `estimate = prev * (window - elapsed) / window + current`. Constant memory, no boundary burst of the fixed window, and error that is small in practice. This is what most API gateways do.",
        },
        {
          type: "h",
          text: "4. Token bucket",
        },
        {
          type: "p",
          text: "A bucket holds up to `capacity` tokens and refills at `rate` tokens per second. Each request spends tokens; no tokens, no request. It allows controlled **bursts** (up to capacity) with a steady average rate, which matches how clients really behave. The refill is computed lazily from the elapsed time, so there is no background job. State is a small hash: `tokens` and `ts` (last update, ms).",
        },
        {
          type: "code",
          label: "the token bucket script used in this lesson's setup",
          code: `EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 tb:user:42 3 1 0 1
-- ARGV: capacity, refill tokens per second, now_ms, cost
-- returns {allowed, tokens_left, retry_after_ms}`,
        },
        {
          type: "tip",
          text: "Pass `now_ms` into the script as an `ARGV` instead of calling `TIME` inside it. Your tests become deterministic, you can replay a timeline, and the clock comes from one place (your app servers, with care for skew, or Redis `TIME` read before calling).",
        },
        {
          type: "p",
          text: "A **leaky bucket** is the mirror image: requests pour in and leave at a fixed rate, which smooths traffic into a steady stream (a queue) instead of allowing bursts. It is usually implemented as a queue or as the token bucket with burst 1.",
        },
        {
          type: "h",
          text: "Choosing and applying",
        },
        {
          type: "list",
          items: [
            "Simple API quota, tolerate small bursts: **fixed window**.",
            "Strict limits that must hold over any window, small volume (login attempts, OTP sends): **sliding log**.",
            "High volume gateway limits: **sliding window counter** or **token bucket**.",
            "Bursty clients you want to allow but average out (payment APIs, partner integrations): **token bucket**.",
            "Key by what you want to protect: user id, IP (for anonymous traffic), API key, or a combination like `rl:{apikey}:{route}`. Return `Retry-After` and remaining quota headers so clients back off properly.",
          ],
        },
        {
          type: "warn",
          text: "Decide up front what happens if Redis is down: **fail open** (let traffic through; right for most APIs) or **fail closed** (block; right for OTP sends or anything abuse-sensitive). Make that an explicit, tested choice. Do the check and the update in one atomic step (script or `INCR`), never read then write.",
        },
      ],
      example: {
        title: "A fixed window in four commands",
        code: `INCR rl:fixed:user:1
EXPIRE rl:fixed:user:1 3600 NX
INCR rl:fixed:user:1
EXPIRE rl:fixed:user:1 3600 NX
EVAL "local t = redis.call('TTL', KEYS[1]) return t > 3500 and t <= 3600" 1 rl:fixed:user:1`,
        output: `(integer) 1
(integer) 1
(integer) 2
(integer) 0
(integer) 1`,
        notes: [
          "`EXPIRE ... NX` replied `1` once (it set the expiry) and `0` the second time (an expiry already existed), so later requests do not extend the window.",
          "The TTL is checked with a range because it counts down.",
        ],
      },
      challenges: [
        {
          id: "fixed-window",
          title: "Fixed window with a self-cleaning key",
          task: "Record three requests for `rl:fixed:user:7` in a one hour window: `INCR` each time and set a 3600 second expiry that is applied only once. It is checked by reading the counter and testing the TTL is between 3500 and 3600.",
          check: "verify",
          starter: `INCR rl:fixed:user:7
INCR rl:fixed:user:7
INCR rl:fixed:user:7`,
          verify: `GET rl:fixed:user:7
EVAL "local t = redis.call('TTL', KEYS[1]) return t > 3500 and t <= 3600" 1 rl:fixed:user:7`,
          expected: `"3"
(integer) 1`,
          hints: [
            "Follow each `INCR` with an `EXPIRE` command.",
            "`EXPIRE key 3600 NX` only sets the TTL when the key has none, so repeating it does not extend the window.",
          ],
          solution: `INCR rl:fixed:user:7
EXPIRE rl:fixed:user:7 3600 NX
INCR rl:fixed:user:7
EXPIRE rl:fixed:user:7 3600 NX
INCR rl:fixed:user:7
EXPIRE rl:fixed:user:7 3600 NX`,
          explain: "Without any expiry the counter would live forever and the user would be limited forever. `NX` makes the expiry belong to the **first** request in the window, so the window really ends 3600 seconds after it started. Wrapping both commands in a Lua script (or `MULTI`) avoids the tiny gap where a crash between `INCR` and `EXPIRE` leaves a key with no TTL.",
        },
        {
          id: "sliding-log",
          title: "Sliding window log, by hand",
          task: "`rl:log:user:2` already holds three requests at 1000, 2000 and 3000 ms. The limit is 3 requests per 10000 ms window, and a request arrives at `now = 11500`. Remove entries older than `now - 10000` (everything with a score up to 1500), count what is left, and since you are under the limit record the new request as `req-4` with score 11500. Finish with the count.",
          starter: `ZCARD rl:log:user:2
ECHO "TODO: trim old entries, count, then ZADD the new request, then count"`,
          expected: `(integer) 1
(integer) 2
(integer) 1
(integer) 3`,
          hints: [
            "`ZREMRANGEBYSCORE key 0 1500` removes everything at or below 1500 ms.",
            "`ZCARD` tells you how many requests remain in the window: if it is below 3, allow.",
            "`ZADD rl:log:user:2 11500 req-4`, then `ZCARD` again.",
          ],
          solution: `ZREMRANGEBYSCORE rl:log:user:2 0 1500
ZCARD rl:log:user:2
ZADD rl:log:user:2 11500 req-4
ZCARD rl:log:user:2`,
          explain: "At 11500 the window covers 1500 to 11500, so the request at 1000 has slid out and only two remain: the new one is allowed. A fixed window would have counted by minute boundaries instead. In production this runs as one Lua script so another request cannot slip in between the `ZCARD` and the `ZADD`.",
        },
        {
          id: "sliding-counter",
          title: "Sliding window counter in Lua",
          task: "The previous window count is in `rl:swc:user:3:prev` (8) and the current one in `rl:swc:user:3:cur` (3), with a limit of 10 per 60000 ms window. Write a script taking both keys and `ARGV` = elapsed ms in the current window, window ms, limit, that returns `{estimate, allowed}` where `estimate = prev * (window - elapsed) / window + cur` rounded down and `allowed` is 1 when the estimate is below the limit. Run it at 15000 ms elapsed and again at 5000 ms elapsed.",
          starter: `GET rl:swc:user:3:prev
GET rl:swc:user:3:cur`,
          expected: `1) (integer) 9
2) (integer) 1
1) (integer) 10
2) (integer) 0`,
          hints: [
            "Read both counters with `tonumber(redis.call('GET', KEYS[i]) or '0')`.",
            "Weigh the previous window by the part of it that still overlaps: `prev * (win - elapsed) / win`.",
            "Return `{math.floor(est), est < limit and 1 or 0}`.",
          ],
          solution: `EVAL "local prev = tonumber(redis.call('GET', KEYS[1]) or '0') local cur = tonumber(redis.call('GET', KEYS[2]) or '0') local win = tonumber(ARGV[2]) local est = prev * (win - tonumber(ARGV[1])) / win + cur return {math.floor(est), est < tonumber(ARGV[3]) and 1 or 0}" 2 rl:swc:user:3:prev rl:swc:user:3:cur 15000 60000 10
EVAL "local prev = tonumber(redis.call('GET', KEYS[1]) or '0') local cur = tonumber(redis.call('GET', KEYS[2]) or '0') local win = tonumber(ARGV[2]) local est = prev * (win - tonumber(ARGV[1])) / win + cur return {math.floor(est), est < tonumber(ARGV[3]) and 1 or 0}" 2 rl:swc:user:3:prev rl:swc:user:3:cur 5000 60000 10`,
          explain: "Fifteen seconds into the window, 75% of the previous minute still counts: 8 x 0.75 + 3 = 9, under the limit. Five seconds in, 91.7% of it counts: 7.33 + 3 = 10.33, over the limit. Two integers per user give a smooth limit, which is why gateways prefer this over the log. The estimate assumes the previous window's requests were evenly spread, so it is approximate.",
        },
        {
          id: "token-bucket",
          title: "Token bucket with a deterministic clock",
          task: "The setup loaded the token bucket script, which is called with `EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 key capacity rate_per_sec now_ms cost` and returns `{allowed, tokens_left, retry_after_ms}`. For the key `tb:user:9` with capacity 3 and a refill of 1 token per second, fire four requests at `now_ms = 0` (the fourth must be refused with a retry hint), then one more at `now_ms = 1500`.",
          starter: "EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 tb:user:9 3 1 0 1",
          expected: `1) (integer) 1
2) (integer) 2
3) (integer) 0
1) (integer) 1
2) (integer) 1
3) (integer) 0
1) (integer) 1
2) (integer) 0
3) (integer) 0
1) (integer) 0
2) (integer) 0
3) (integer) 1000
1) (integer) 1
2) (integer) 0
3) (integer) 0`,
          hints: [
            "The arguments are `capacity rate now_ms cost`: `3 1 0 1` for the first call.",
            "Call it four times with `now_ms` 0; the burst of 3 drains the bucket and the fourth is refused.",
            "The fifth call uses `1500`: 1.5 seconds refilled 1.5 tokens, enough for one request.",
          ],
          solution: `EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 tb:user:9 3 1 0 1
EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 tb:user:9 3 1 0 1
EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 tb:user:9 3 1 0 1
EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 tb:user:9 3 1 0 1
EVALSHA 01fe7f77c19c3cbdd96a57ef75ccaa769f0628ac 1 tb:user:9 3 1 1500 1`,
          explain: "The first three requests spend the burst allowance (2, 1, 0 tokens left). The fourth is refused and the script says how long until a token exists: 1000 ms. At 1500 ms the bucket has refilled 1.5 tokens, so one request passes and 0.5 remain (reported as 0 after rounding down). Because `now_ms` is an argument, the whole timeline is reproducible; in production your client passes the current time. The script also sets a `PEXPIRE` so idle buckets disappear.",
        },
      ],
      interview: [
        {
          q: "Compare fixed window, sliding log and token bucket limiters.",
          a: "Fixed window is one counter per window: cheap but allows a double burst at the boundary. Sliding log stores each request in a sorted set: exact over any window but memory grows with the request rate. Token bucket stores two numbers and allows bursts up to capacity with a steady refill: cheap, smooth and the usual choice for APIs. The sliding window counter is the cheap approximation of the log.",
        },
        {
          q: "How do you make a rate limiter safe under concurrency?",
          a: "The check and the update must be one atomic step: INCR (which returns the new count) for a fixed window, or a Lua script for the log, counter and bucket. A GET then SET from the client lets two requests both read the same state and both pass.",
        },
        {
          q: "What happens to your limiter when Redis is unavailable, and how do you handle clock skew?",
          a: "Decide per endpoint whether to fail open or fail closed, and test it with a timeout on the Redis call. For clock skew, pass the time from one source (the app node or Redis TIME read just before) and tolerate small skew in the algorithm; token bucket refills with max(0, now - last) so a backwards clock never mints tokens.",
        },
      ],
    },
    {
      id: "idempotency-keys",
      title: "Idempotency keys",
      summary: "Make payment and webhook retries safe: claim, in-flight vs completed, replay, fingerprints, and where Redis stops.",
      minutes: 35,
      setup: `FLUSHDB
SET wallet:asha 50000
HSET idem:pay-7 status in_progress fp f-abc123`,
      theory: [
        {
          type: "p",
          text: "Networks fail, clients time out and retry, and webhooks are delivered \"at least once\". An operation is **idempotent** if doing it twice has the same effect as doing it once. For a payout or a wallet debit, that means a retry with the same **idempotency key** must not pay twice and should return the same response as the first attempt.",
        },
        {
          type: "h",
          text: "The claim: SET NX EX",
        },
        {
          type: "code",
          label: "the first caller wins",
          code: `SET idem:payout:p-100 in_progress NX EX 86400
OK          -- you own this request: do the work
SET idem:payout:p-100 in_progress NX EX 86400
(nil)       -- someone already claimed it: do NOT do the work`,
        },
        {
          type: "p",
          text: "`SET ... NX EX` is atomic, so exactly one of any number of concurrent retries gets `OK`. Everyone else sees `(nil)` and must decide: is the first attempt still running, or finished?",
        },
        {
          type: "h",
          text: "Two states: in flight and completed",
        },
        {
          type: "p",
          text: "A plain string cannot tell the difference between \"still working\" and \"done\". Store a small hash instead: `status` (`in_progress` or `completed`), the request `fp` (fingerprint) and, once finished, the `response` to replay. A retry that finds `in_progress` should wait or return `409 Conflict` / `425`; one that finds `completed` returns the stored response without touching the wallet.",
        },
        {
          type: "code",
          label: "lifecycle",
          code: `HSET idem:pay-7 status in_progress fp f-abc123        -- claimed
-- ... do the work (PostgreSQL transaction) ...
HSET idem:pay-7 status completed response '{"paid":true}'
EXPIRE idem:pay-7 86400                                -- keep it for a day
HMGET idem:pay-7 status response                       -- retries read this`,
        },
        {
          type: "h",
          text: "Fingerprints catch client bugs",
        },
        {
          type: "p",
          text: "Store a hash of the request body (amount, beneficiary, currency) when you claim the key. If a retry arrives with the **same key but a different fingerprint**, that is not a retry, it is a client bug or abuse: reject it (Stripe returns 422/400 here) instead of replaying an unrelated response.",
        },
        {
          type: "h",
          text: "Choosing the TTL",
        },
        {
          type: "list",
          items: [
            "Long enough to cover every realistic retry window: payment clients and webhook providers often retry for 24 to 72 hours.",
            "Short enough to bound memory: one small hash per request adds up. 24 hours is a common default.",
            "Give the **in-progress** state its own short TTL (for example 60 seconds) so a crashed worker does not block retries forever.",
          ],
        },
        {
          type: "code",
          label: "one claim step as a Lua script, used in the challenges",
          code: `EVAL "local cur = redis.call('HMGET', KEYS[1], 'status', 'fp', 'response') if not cur[1] then redis.call('HSET', KEYS[1], 'status', 'in_progress', 'fp', ARGV[1]) redis.call('EXPIRE', KEYS[1], ARGV[2]) return {'new'} end if cur[2] ~= ARGV[1] then return {'mismatch'} end if cur[1] == 'in_progress' then return {'in_progress'} end return {'replay', cur[3]}" 1 idem:pay-1 f-abc 86400
-- returns {'new'}, {'in_progress'}, {'mismatch'} or {'replay', response}`,
        },
        {
          type: "warn",
          text: "Redis alone is **not** enough for money. It can lose recent writes on failover or restart, and a key that expires lets a very late retry through. The durable guarantee belongs in PostgreSQL: a `UNIQUE (idempotency_key)` constraint on the payments table (insert first; on a unique violation, load and return the stored row), updated in the **same transaction** as the ledger entries. Redis is the fast front gate that absorbs most retries before they reach the database.",
        },
        {
          type: "tip",
          text: "For events leaving your service (webhooks, notifications) use the **outbox pattern**: write the event to an outbox table in the same PostgreSQL transaction as the state change, and let a worker publish it, so \"charged but event lost\" cannot happen. Consumers deduplicate with the event id as an idempotency key.",
        },
      ],
      example: {
        title: "First claim wins, retry is told no",
        code: `SET idem:payout:p-100 in_progress NX EX 3600
SET idem:payout:p-100 in_progress NX EX 3600
GET idem:payout:p-100
EVAL "local t = redis.call('TTL', KEYS[1]) return t > 3500 and t <= 3600" 1 idem:payout:p-100`,
        output: `OK
(nil)
"in_progress"
(integer) 1`,
        notes: [
          "The second attempt got `(nil)`: the key already existed, so the retry must not repeat the work.",
          "Setting the value and the expiry in one command means a crash cannot leave a claim that never expires.",
        ],
      },
      challenges: [
        {
          id: "claim-key",
          title: "Claim a payout request once",
          task: "Two deliveries of the same request arrive for `idem:payout:p-200`. Claim it for each with the value `in_progress` and a 86400 second expiry so that only the first succeeds, then read the key.",
          starter: `SET idem:payout:p-200 in_progress EX 86400
SET idem:payout:p-200 in_progress EX 86400
GET idem:payout:p-200`,
          expected: `OK
(nil)
"in_progress"`,
          hints: [
            "The starter lets the second delivery overwrite the first: plain `SET` always succeeds.",
            "Add `NX` so the write is refused when the key exists.",
          ],
          solution: `SET idem:payout:p-200 in_progress NX EX 86400
SET idem:payout:p-200 in_progress NX EX 86400
GET idem:payout:p-200`,
          explain: "The first `SET` answers `OK` (do the work) and the second `(nil)` (duplicate, skip). Because the claim is a single atomic command, even two requests landing in the same millisecond on different app servers cannot both win.",
        },
        {
          id: "complete-and-replay",
          title: "Store the response for replays",
          task: "`idem:pay-7` is in progress. The work just finished: mark it `completed`, store the response `{\"paid\":true,\"txn\":\"T-991\"}` in the `response` field, and keep the record for 86400 seconds. Checked by reading the status, response and checking the TTL.",
          check: "verify",
          starter: "HSET idem:pay-7 status completed",
          verify: `HMGET idem:pay-7 status fp response
EVAL "local t = redis.call('TTL', KEYS[1]) return t > 86300 and t <= 86400" 1 idem:pay-7`,
          expected: `1) "completed"
2) "f-abc123"
3) "{\\"paid\\":true,\\"txn\\":\\"T-991\\"}"
(integer) 1`,
          hints: [
            "`HSET key field value [field value ...]` can change several fields at once; the `fp` field stays as it is.",
            "In `redis-cli`, wrap a JSON value in single quotes: `'{\"paid\":true}'`.",
            "Add an `EXPIRE` so the record does not live forever.",
          ],
          solution: `HSET idem:pay-7 status completed response '{"paid":true,"txn":"T-991"}'
EXPIRE idem:pay-7 86400`,
          explain: "Storing the **response** lets a retry return exactly what the first caller got, so a client that timed out sees the same transaction id instead of a second payment. `HSET` leaves the existing `fp` field alone. The TTL turns this into a replay window rather than permanent storage.",
        },
        {
          id: "begin-script",
          title: "One atomic begin step with fingerprints",
          task: "Write the script that decides what a request should do. It takes the key, `ARGV[1]` = fingerprint, `ARGV[2]` = TTL seconds. Missing key: store `status` = `in_progress` and `fp`, set the TTL and return `{'new'}`. Same fingerprint and in progress: `{'in_progress'}`. Different fingerprint: `{'mismatch'}`. Completed: `{'replay', response}`. Run it for `idem:pay-1` with fingerprint `f-abc`, again with `f-abc`, and finally with `f-zzz`.",
          starter: "HMGET idem:pay-1 status fp response",
          expected: `1) "new"
1) "in_progress"
1) "mismatch"`,
          hints: [
            "`HMGET key status fp response` returns `false` for each missing field inside Lua, so `not cur[1]` means the key is new.",
            "Compare `cur[2]` (stored fingerprint) with `ARGV[1]` before looking at the status.",
            "A table with several values becomes a Redis array reply.",
          ],
          solution: `EVAL "local cur = redis.call('HMGET', KEYS[1], 'status', 'fp', 'response') if not cur[1] then redis.call('HSET', KEYS[1], 'status', 'in_progress', 'fp', ARGV[1]) redis.call('EXPIRE', KEYS[1], ARGV[2]) return {'new'} end if cur[2] ~= ARGV[1] then return {'mismatch'} end if cur[1] == 'in_progress' then return {'in_progress'} end return {'replay', cur[3]}" 1 idem:pay-1 f-abc 86400
EVAL "local cur = redis.call('HMGET', KEYS[1], 'status', 'fp', 'response') if not cur[1] then redis.call('HSET', KEYS[1], 'status', 'in_progress', 'fp', ARGV[1]) redis.call('EXPIRE', KEYS[1], ARGV[2]) return {'new'} end if cur[2] ~= ARGV[1] then return {'mismatch'} end if cur[1] == 'in_progress' then return {'in_progress'} end return {'replay', cur[3]}" 1 idem:pay-1 f-abc 86400
EVAL "local cur = redis.call('HMGET', KEYS[1], 'status', 'fp', 'response') if not cur[1] then redis.call('HSET', KEYS[1], 'status', 'in_progress', 'fp', ARGV[1]) redis.call('EXPIRE', KEYS[1], ARGV[2]) return {'new'} end if cur[2] ~= ARGV[1] then return {'mismatch'} end if cur[1] == 'in_progress' then return {'in_progress'} end return {'replay', cur[3]}" 1 idem:pay-1 f-zzz 86400`,
          explain: "Doing the lookup, the claim and the fingerprint check in one script closes the race between a `HGETALL` and a later `HSET`, where two retries could both see an empty key. Order matters: the fingerprint comparison comes before the status check so a changed body is rejected whatever state the first request is in.",
        },
        {
          id: "exactly-once-debit",
          title: "Exactly-once debit",
          task: "The same payout request (`idem:pay-9`, amount 12000) is delivered three times. Write one script that, given the wallet key and the idempotency key (`KEYS`) plus the amount and a TTL (`ARGV`), returns the stored response if one exists, otherwise refuses with `INSUFFICIENT` when the balance is too low, otherwise debits the wallet, stores `status` = `completed` and `response` = `paid` with the TTL, and returns `paid`. Call it three times, then read `wallet:asha`.",
          starter: `DECRBY wallet:asha 12000
DECRBY wallet:asha 12000
DECRBY wallet:asha 12000
GET wallet:asha`,
          expected: `"paid"
"paid"
"paid"
"38000"`,
          hints: [
            "First step in the script: `local r = redis.call('HGET', KEYS[2], 'response') if r then return r end`.",
            "Then compare the balance with the amount and return `'INSUFFICIENT'` when it is too low.",
            "Debit, `HSET` the status and response, `EXPIRE` the record, return `'paid'`.",
            "The final `GET wallet:asha` should show a single debit: 50000 - 12000 = 38000.",
          ],
          solution: `EVAL "local r = redis.call('HGET', KEYS[2], 'response') if r then return r end local bal = tonumber(redis.call('GET', KEYS[1]) or '0') if bal < tonumber(ARGV[1]) then return 'INSUFFICIENT' end redis.call('DECRBY', KEYS[1], ARGV[1]) redis.call('HSET', KEYS[2], 'status', 'completed', 'response', 'paid') redis.call('EXPIRE', KEYS[2], ARGV[2]) return 'paid'" 2 wallet:asha idem:pay-9 12000 86400
EVAL "local r = redis.call('HGET', KEYS[2], 'response') if r then return r end local bal = tonumber(redis.call('GET', KEYS[1]) or '0') if bal < tonumber(ARGV[1]) then return 'INSUFFICIENT' end redis.call('DECRBY', KEYS[1], ARGV[1]) redis.call('HSET', KEYS[2], 'status', 'completed', 'response', 'paid') redis.call('EXPIRE', KEYS[2], ARGV[2]) return 'paid'" 2 wallet:asha idem:pay-9 12000 86400
EVAL "local r = redis.call('HGET', KEYS[2], 'response') if r then return r end local bal = tonumber(redis.call('GET', KEYS[1]) or '0') if bal < tonumber(ARGV[1]) then return 'INSUFFICIENT' end redis.call('DECRBY', KEYS[1], ARGV[1]) redis.call('HSET', KEYS[2], 'status', 'completed', 'response', 'paid') redis.call('EXPIRE', KEYS[2], ARGV[2]) return 'paid'" 2 wallet:asha idem:pay-9 12000 86400
GET wallet:asha`,
          explain: "The debit and the idempotency record are written in the same atomic step, so there is no window where the money moved but the record does not exist (or the reverse). Retries replay `paid` and the wallet is debited once. This is a fast-path guard only: if the Redis record expires or is lost, a late retry would debit again, which is why the authoritative ledger entry and a unique idempotency key belong in PostgreSQL.",
        },
      ],
      interview: [
        {
          q: "How do you design idempotent payment endpoints?",
          a: "The client sends an Idempotency-Key header. The server atomically claims it (SET NX EX, or an INSERT with a UNIQUE constraint), stores a request fingerprint and an in-progress state, performs the work once, stores the response, and replays that response for later retries. Same key with a different body is rejected. Records expire after a retry window such as 24 hours.",
        },
        {
          q: "Why is Redis alone not enough for exactly-once money movement?",
          a: "Redis can lose acknowledged writes on failover or restart, and keys expire, so a late retry could pass the gate. The durable guarantee is a UNIQUE constraint on the idempotency key in PostgreSQL, committed in the same transaction as the ledger entries. Redis only absorbs most duplicate traffic cheaply in front of it.",
        },
        {
          q: "A worker crashes after claiming a key but before finishing. What happens to retries?",
          a: "With a long in-progress record, retries are stuck behind the dead claim. Give the in-progress state a short TTL or a lease timestamp, make the underlying work itself idempotent (check the database for the real outcome), and let a retry after the lease expires take over. Outbox and a reconciliation job cover the cases in between.",
        },
      ],
    },
  ],
};

export default level;
