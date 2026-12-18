// Redis · Level 1 — Basics. Schema: see src/data/practice/index.js.
// Runnable Redis code has no comment lines (redis-cli would run `#` as a command) and one command per line.
const level = {
  id: "redis-basics",
  title: "Basics",
  summary: "Keys, strings, counters, expiry and the habits that keep a Redis keyspace healthy.",
  lessons: [
    {
      id: "strings-counters-expiry",
      title: "Strings, counters & expiry",
      summary: "The one value type behind most of Redis: store, read, count, expire and claim keys atomically.",
      minutes: 25,
      setup: `FLUSHDB
SET user:1:name "Asha Rao"
SET user:1:city Mumbai
SET user:2:name "Ravi Kumar"
SET page:home:views 1204
SET stock:sku-42 17
SET greeting "hello"`,
      theory: [
        { type: "p", text: "Redis is a server that holds data structures in memory and lets many clients work on them with single commands. Every value lives under a **key**, and the simplest value type is a **string**: bytes, up to 512 MB. Text, numbers, JSON blobs and serialized objects are all strings to Redis." },
        { type: "code", label: "the commands you will use constantly", code: "SET key value        -- store (overwrites)\nGET key              -- read, or (nil) if the key does not exist\nDEL key [key ...]    -- delete, returns how many existed\nEXISTS key [key ...] -- how many of these keys exist\nMGET k1 k2 k3        -- read several at once, one round trip" },
        { type: "h", text: "Counters are atomic" },
        { type: "p", text: "`INCR`, `DECR`, `INCRBY` and `DECRBY` treat a string as a 64-bit integer and change it in one atomic step. Two clients incrementing the same key at the same moment never lose an update, which is why Redis counters are the standard tool for page views, stock levels and rate limits. A missing key counts as 0, so `INCR` on a new key returns 1." },
        { type: "warn", text: "`INCR` on a value that is not an integer (like `abc`) fails with `ERR value is not an integer or out of range`. Read-modify-write from your application (`GET`, add one, `SET`) is **not** atomic. Two clients can both read 10 and both write 11. Use `INCR`." },
        { type: "h", text: "Expiry" },
        { type: "list", items: [
          "`SET key value EX 60` stores a value that disappears after 60 seconds (`PX` takes milliseconds).",
          "`EXPIRE key seconds` adds or changes a time limit on an existing key; `PERSIST key` removes it.",
          "`TTL key` returns the seconds left, **-1** if the key has no expiry and **-2** if the key does not exist.",
          "A plain `SET` on an existing key **removes** its expiry. Use `SET key value KEEPTTL` to keep it.",
        ] },
        { type: "h", text: "Conditional writes: NX and XX" },
        { type: "p", text: "`SET key value NX` only writes if the key does **not** exist. It replies `OK` on success and `(nil)` if the key was already there. Combined with `EX`, it is the building block for locks, one-time tokens and idempotency keys: the first caller wins, everyone else sees `(nil)`. `XX` is the opposite: only write if the key already exists." },
        { type: "tip", text: "Name keys like `object:id:field`, for example `user:1:name`, using `:` as the separator. It is a convention, not a feature, but every Redis tool and team expects it, and it lets you group and scan keys by prefix later." },
      ],
      example: {
        title: "Reading, missing keys and EXISTS",
        code: `GET user:1:name
GET user:9:name
EXISTS user:1:name user:2:name user:9:name`,
        output: `"Asha Rao"
(nil)
(integer) 2`,
        notes: [
          "The `--no-raw` flag makes `redis-cli` print `(nil)` and `(integer) 2` the same way it does in an interactive session, even when reading from a file.",
          "`EXISTS` with several keys counts how many exist; it does not say which.",
        ],
      },
      challenges: [
        {
          id: "fetch-profiles",
          title: "Read three keys in one round trip",
          task: "Return the city of user 1 and the names of users 1 and 2, in this order: `user:1:name`, `user:1:city`, `user:2:name`. Use a single command.",
          starter: `GET user:1:name
ECHO "TODO: one MGET instead"`,
          expected: `1) "Asha Rao"
2) "Mumbai"
3) "Ravi Kumar"`,
          hints: [
            "One command that reads many keys: `MGET`.",
            "List the keys in the order you want the values back.",
          ],
          solution: `MGET user:1:name user:1:city user:2:name`,
          explain: "`MGET` returns one reply with an array of values in the order of the keys you asked for, with `(nil)` for any that are missing. Three `GET`s would cost three network round trips; at a millisecond each that adds up quickly under load.",
        },
        {
          id: "count-views",
          title: "Count page views",
          task: "The home page has `page:home:views` set to 1204. Record three single views, then a bulk import of 50 more views, and finally show the total.",
          starter: `GET page:home:views
ECHO "TODO: three INCRs, one INCRBY, then GET"`,
          expected: `(integer) 1205
(integer) 1206
(integer) 1207
(integer) 1257
"1257"`,
          hints: [
            "`INCR key` adds one and returns the new value.",
            "`INCRBY key 50` adds a larger amount in one step.",
            "End with `GET page:home:views`; note it returns a string, so it is printed in quotes.",
          ],
          solution: `INCR page:home:views
INCR page:home:views
INCR page:home:views
INCRBY page:home:views 50
GET page:home:views`,
          explain: "Each increment is atomic and returns the new value, so the replies are the running count. Note the last line: Redis stores counters as strings, so `GET` prints `\"1257\"` while `INCR` replies with a real integer.",
        },
        {
          id: "claim-lock",
          title: "Only the first worker wins",
          task: "Two workers race to claim `lock:job1`. Worker A claims it with a 30 second expiry; worker B tries right after with the same rule and must be refused. Finish by showing who holds the lock.",
          starter: `SET lock:job1 worker-a EX 30
SET lock:job1 worker-b EX 30
GET lock:job1`,
          expected: `OK
(nil)
"worker-a"`,
          hints: [
            "The starter lets B overwrite A. Plain `SET` always wins.",
            "Add `NX` so the write only happens if the key does not exist.",
            "Keep `EX 30` so a crashed worker cannot hold the lock forever.",
          ],
          solution: `SET lock:job1 worker-a NX EX 30
SET lock:job1 worker-b NX EX 30
GET lock:job1`,
          explain: "`SET ... NX EX` is one atomic command: check, write and set the expiry together. If it were two commands (`SETNX` then `EXPIRE`), a crash in between would leave a lock with no expiry. Level 5 builds on this to make a safe distributed lock.",
        },
        {
          id: "session-ttl",
          title: "Create a session that expires in an hour",
          task: "Store the token `token` under `session:abc` so that it expires after 3600 seconds. This one changes data, so it is checked with a second query that confirms the value and a TTL between 3500 and 3600.",
          check: "verify",
          starter: `SET session:abc token`,
          verify: `EVAL "local t = redis.call('TTL', KEYS[1]) return t > 3500 and t <= 3600" 1 session:abc
GET session:abc`,
          expected: `(integer) 1
"token"`,
          hints: [
            "You can set the expiry in the same command as the value.",
            "`SET key value EX seconds`.",
          ],
          solution: `SET session:abc token EX 3600`,
          explain: "Without `EX`, the key never expires (its `TTL` is -1), so the check query returns nothing for the range test. The check uses a range rather than an exact number because the TTL counts down as time passes.",
        },
      ],
      interview: [
        { q: "Why is INCR safe under concurrency but GET-then-SET not?", a: "INCR is a single command, and Redis executes commands one at a time, so the read, add and write happen atomically. With GET then SET, two clients can both read the same value before either writes, and one update is lost." },
        { q: "How would you make sure a key is created only once and expires automatically?", a: "SET key value NX EX seconds. It is atomic, so only the first caller gets OK, and the expiry is set in the same step, with no window where the key exists without a TTL." },
        { q: "What happens to a key's expiry when you overwrite it with a plain SET?", a: "The expiry is removed and the key becomes persistent. Use SET with KEEPTTL to keep the existing TTL, or set a new one explicitly with EX." },
      ],
    },
    {
      id: "key-design",
      title: "Key design & the keyspace",
      summary: "Name keys so they stay findable, inspect and move them safely, and avoid the big-key and hot-key traps.",
      minutes: 25,
      setup: `FLUSHDB
SET user:1:name "Asha Rao"
SET user:1:email asha@example.com
SET user:2:name "Ravi Kumar"
SET order:1001:status paid
SET order:1002:status pending
HSET user:1 name "Asha Rao" city Mumbai
RPUSH queue:emails welcome-1 receipt-2
SADD tags:blog go redis
ZADD board 10 asha 20 ravi
SET report:2024 "quarterly numbers, imagine 100 MB here"
SET draft:invoice:7 "INV-7 draft"
SET draft:invoice:8 "INV-8 draft"
SET invoice:7 "INV-7 final"
HSET catalog:live sku-1 499 sku-2 899
HSET catalog:build sku-1 449 sku-2 899 sku-3 1299`,
      theory: [
        { type: "p", text: "Redis has one flat namespace per database: every key lives next to every other key, and there are no tables or folders. All structure comes from **how you name keys** and from the value type you pick. Good naming is the cheapest scalability and debuggability decision you will make." },
        { type: "h", text: "Naming conventions" },
        { type: "list", items: [
            "Use `object:id:field` with `:` as the separator: `user:1:name`, `order:1001:status`, `cart:42`.",
            "Put the stable, broad part first (`order:`) and the variable part last, so prefix searches stay meaningful.",
            "Keep keys short but readable. A key is stored with every value, so millions of 80-byte keys add up, but `u1n` is not a favour to anyone.",
            "Add an environment or tenant namespace only when databases are shared: `acme:prod:user:1`. Do not rely on numbered databases to separate apps, because cluster mode only has database 0.",
          ] },
        { type: "code", label: "inspect and move keys", code: `TYPE key              -- string, list, set, zset, hash, stream (or none)
EXISTS k1 k2          -- how many of these keys exist
DEL key [key ...]     -- delete, freeing memory in the calling thread
UNLINK key [key ...]  -- delete, freeing memory in a background thread
RENAME a b            -- b is overwritten if it exists
RENAMENX a b          -- rename only if b does not exist: 1 or 0
COPY a b [REPLACE]    -- duplicate a value (REPLACE overwrites b)
OBJECT ENCODING key   -- how Redis stores it internally` },
        { type: "h", text: "DEL vs UNLINK" },
        { type: "p", text: "`DEL` frees memory synchronously. For a string that is instant, but a hash or list with a million elements can stall the server for a noticeable time, and Redis executes commands one at a time, so every other client waits. `UNLINK` removes the key from the keyspace immediately and frees the memory in another thread. Prefer `UNLINK` for anything that might be large." },
        { type: "h", text: "Types and encodings" },
        { type: "p", text: "`TYPE` tells you the logical type. `OBJECT ENCODING` tells you how it is stored: small values use compact encodings (`int`, `embstr`, `listpack`) and switch to bigger structures (`raw`, `hashtable`, `skiplist`) when they grow. You rarely choose an encoding, but knowing that small collections are very cheap explains why a hash per user is fine." },
        { type: "warn", text: "`RENAME` silently overwrites the destination, and `DEL`/`RENAME` on a key that does not exist return an error or `0`. When overwriting would be a bug, use `RENAMENX` or check the reply." },
        { type: "h", text: "Big keys and hot keys" },
        { type: "list", items: [
            "**Big key**: a value of tens of MB, or a collection with millions of elements. Reading, deleting or replicating it blocks the server and spikes latency. Split it (`report:2024:part:1`), page through it, or compress it.",
            "**Millions of tiny keys** each cost roughly 50 to 100 bytes of overhead. Group small related values into hashes or use buckets when memory matters.",
            "**Hot key**: one key that takes a large share of all traffic (a global counter, a feature-flag blob). A single Redis instance can only serve it from one thread, and in a cluster all of it lands on one node. Spread it: shard a counter into `views:home:0..N` and sum on read, or cache it in your application for a second.",
          ] },
        { type: "tip", text: "Atomic swap is a classic trick: build the new data under a temporary key (`catalog:build`), then `RENAME catalog:build catalog:live`. Readers see either the old or the new data, never a half-written one." },
      ],
      example: {
        title: "Inspecting what a key holds",
        code: `TYPE user:1:name
TYPE user:1
TYPE queue:emails
TYPE nothing:here
OBJECT ENCODING user:1:name
OBJECT ENCODING user:1
EXISTS user:1:name user:1:email user:9:name`,
        output: `string
hash
list
none
"embstr"
"listpack"
(integer) 2`,
        notes: [
          "`TYPE` on a missing key replies `none`, not an error.",
          "A short string is stored as `embstr`, a small hash as `listpack`. Both are compact, which is why many small objects are cheap in Redis.",
        ],
      },
      challenges: [
        {
          id: "identify-types",
          title: "What is stored where?",
          task: "You have inherited a database and do not know what the keys hold. Print the type of `user:1`, `queue:emails`, `tags:blog` and `board`, in that order.",
          starter: `TYPE user:1:name
ECHO "TODO: the four types"`,
          expected: `hash
list
set
zset`,
          hints: [
            "`TYPE key` returns the type name.",
            "One `TYPE` command per key, in the requested order.",
          ],
          solution: `TYPE user:1
TYPE queue:emails
TYPE tags:blog
TYPE board`,
          explain: "`TYPE` is the first command to run on an unknown key because every other command is type specific. Using `GET` on a hash gives `WRONGTYPE`, and `HGET` on a string does the same.",
        },
        {
          id: "publish-without-overwrite",
          title: "Publish drafts without clobbering",
          task: "Promote `draft:invoice:7` to `invoice:7` and `draft:invoice:8` to `invoice:8`, but never overwrite a key that already exists. Run both renames, then read `invoice:7` and `invoice:8`.",
          starter: `RENAME draft:invoice:7 invoice:7
ECHO "TODO: rename without overwriting"`,
          expected: `(integer) 0
(integer) 1
"INV-7 final"
"INV-8 draft"`,
          hints: [
            "`RENAME` overwrites silently. Look for the variant that only renames when the target is free.",
            "`RENAMENX old new` replies 1 if renamed and 0 if the target existed.",
            "Finish with two `GET`s to see the result.",
          ],
          solution: `RENAMENX draft:invoice:7 invoice:7
RENAMENX draft:invoice:8 invoice:8
GET invoice:7
GET invoice:8`,
          explain: "`invoice:7` already existed, so `RENAMENX` replied 0 and left both keys alone; the draft is still waiting for a human decision. `invoice:8` was free, so it moved. With plain `RENAME` the final invoice 7 would have been silently replaced by its draft.",
        },
        {
          id: "backup-and-free",
          title: "Back up a hash, then free a big key",
          task: "Copy the hash `user:1` to `user:1:backup`, then delete the huge `report:2024` key without blocking the server. This one changes data, so it is checked with a second query.",
          check: "verify",
          starter: `COPY user:1 user:1:backup`,
          verify: `EXISTS report:2024
HGET user:1:backup name
HGET user:1 name`,
          expected: `(integer) 0
"Asha Rao"
"Asha Rao"`,
          hints: [
            "`COPY source destination` duplicates any type of value.",
            "To remove a big key, `UNLINK` frees the memory in the background.",
          ],
          solution: `COPY user:1 user:1:backup
UNLINK report:2024`,
          explain: "`COPY` works for every type, not just strings, and leaves the source untouched. `UNLINK` returns immediately and the memory is reclaimed by a background thread, so a 100 MB value will not freeze other clients the way `DEL` could.",
        },
        {
          id: "atomic-catalog-swap",
          title: "Publish a new catalog atomically",
          task: "The new prices are ready in `catalog:build`. Keep the current prices as `catalog:previous` (overwriting any older backup), then make the new prices live as `catalog:live` in a single step, so readers never see a half-built catalog. Checked with a second query.",
          check: "verify",
          starter: `HGET catalog:live sku-1
ECHO "TODO: back up, then swap"`,
          verify: `HGET catalog:live sku-1
HGET catalog:previous sku-1
HLEN catalog:live
EXISTS catalog:build`,
          expected: `"449"
"499"
(integer) 3
(integer) 0`,
          hints: [
            "Back up first: `COPY catalog:live catalog:previous` (add `REPLACE` so a leftover backup does not block it).",
            "Then rename the finished build over the live key.",
            "`RENAME catalog:build catalog:live` replaces the target atomically.",
          ],
          solution: `COPY catalog:live catalog:previous REPLACE
RENAME catalog:build catalog:live`,
          explain: "Build-then-rename is the standard way to refresh a cache or lookup table: the expensive work happens off to the side, and the switch is one atomic command. Note the order: after `RENAME` the build key is gone, so the backup has to be made first.",
        },
      ],
      interview: [
        { q: "What is the difference between DEL and UNLINK?", a: "Both remove the key from the keyspace right away. DEL also frees the memory on the main thread, which can block the server for big collections. UNLINK hands the freeing to a background thread, so latency stays flat. UNLINK is the safe default for large values." },
        { q: "What is a hot key and how would you deal with it?", a: "A key that receives a disproportionate share of traffic, so one thread or one cluster node becomes the bottleneck. Options: shard the key (views:home:0..N, sum on read), add a short in-process cache in the application, or replicate reads across replicas for read-heavy keys." },
        { q: "Why is a 100 MB value a problem in Redis even if memory is available?", a: "Redis is single threaded for command execution. Reading, writing, deleting or replicating a huge value takes long enough to delay every other client, and the network transfer saturates links. Split it into smaller keys or pages." },
      ],
    },
    {
      id: "hashes",
      title: "Hashes",
      summary: "Model objects as field-value maps: read and change single fields, count atomically, and know when a hash beats JSON.",
      minutes: 25,
      setup: `FLUSHDB
HSET user:1 name "Asha Rao" city Mumbai balance 5000 logins 3
HSET user:2 name "Ravi Kumar" city Pune balance 1200 logins 0
HSET cart:100 sku-1 2 sku-2 1`,
      theory: [
        { type: "p", text: "A **hash** is a map of field names to string values stored under one key, like a small object or a row. It is the natural fit for user profiles, carts, settings and anything you want to read or update one field at a time." },
        { type: "code", label: "hash cheat-sheet", code: `HSET key f1 v1 [f2 v2 ...]  -- set fields, returns how many were new
HGET key field              -- one field, or (nil)
HMGET key f1 f2             -- several fields, (nil) for missing ones
HGETALL key                 -- all fields and values (O(N))
HDEL key f1 [f2 ...]        -- remove fields
HEXISTS key field           -- 1 or 0
HLEN key                    -- number of fields
HINCRBY key field n         -- atomic integer add on a field
HINCRBYFLOAT key field x    -- atomic float add
HSETNX key field value      -- set only if the field is missing` },
        { type: "h", text: "Atomic field updates" },
        { type: "p", text: "`HINCRBY` is to a field what `INCRBY` is to a string: atomic, no read-modify-write race, and a missing field starts at 0. A wallet `balance`, a cart quantity and a login counter all belong in `HINCRBY`. `HSETNX` writes a field only if it is absent, which is handy for \"first seen\" timestamps and one-time flags." },
        { type: "h", text: "Hash vs JSON string vs many keys" },
        { type: "list", items: [
            "**Hash**: read or change one field without touching the rest, atomic counters per field, compact encoding for small objects. Values are flat strings: no nesting.",
            "**JSON string**: one `GET` returns the whole nested document, but any change means read, parse, modify, write back, and that is a race unless you lock or use a script. Good for cached, read-mostly blobs. (The RedisJSON module adds partial updates; it is not core Redis.)",
            "**One key per field** (`user:1:name`, `user:1:city`): flexible TTLs per field, but many more keys, more memory overhead and no single-command read of the whole object.",
          ] },
        { type: "warn", text: "`HGETALL` is O(N) and returns every field. On a hash with a million fields it blocks the server like any big key. Read only the fields you need with `HMGET`, or walk big hashes with `HSCAN` (see the SCAN lesson)." },
        { type: "tip", text: "You can only expire a whole key, not a single field, in classic Redis. Per-field expiry (`HEXPIRE`, `HPEXPIRE`, `HTTL`) arrived in the Redis 7.4 and 8 line, so check your server version before relying on it. For older servers, store expiring entries as separate keys or in a sorted set scored by expiry time." },
        { type: "p", text: "Remember that all values are strings. `HGET user:1 balance` returns `\"5000\"` with quotes in `redis-cli`, even though `HINCRBY` treats it as an integer. Your client library converts it." },
      ],
      example: {
        title: "Reading fields and counting",
        code: `HGET user:1 name
HMGET user:1 name city nickname
HLEN user:1
HEXISTS user:1 balance
HEXISTS user:1 nickname
HINCRBY user:1 logins 1`,
        output: `"Asha Rao"
1) "Asha Rao"
2) "Mumbai"
3) (nil)
(integer) 4
(integer) 1
(integer) 0
(integer) 4`,
        notes: [
          "`HMGET` keeps the order you asked for and returns `(nil)` for a field that does not exist, here `nickname`.",
          "`HINCRBY` replies with the new value, like `INCRBY` does for strings.",
        ],
      },
      challenges: [
        {
          id: "read-fields",
          title: "Fetch only what you need",
          task: "A page header needs the name, city and balance of user 1, in that order, and nothing else. Use one command.",
          starter: `HGETALL user:1`,
          expected: `1) "Asha Rao"
2) "Mumbai"
3) "5000"`,
          hints: [
            "Reading everything with `HGETALL` also returns the field names and `logins`.",
            "`HMGET key field [field ...]` returns just the values you list, in order.",
          ],
          solution: `HMGET user:1 name city balance`,
          explain: "`HMGET` returns a plain array of values, so there is no parsing of a flat field/value list, and the payload stays small. It is the hash equivalent of `MGET`.",
        },
        {
          id: "edit-cart",
          title: "Edit a shopping cart",
          task: "In `cart:100`, the customer adds 3 more of `sku-1`, adds one `sku-3`, and removes `sku-2`. Run those three operations in that order, then print the quantities of `sku-1`, `sku-2` and `sku-3` and the number of distinct items.",
          starter: `HGETALL cart:100
ECHO "TODO: add, add, remove, then show"`,
          expected: `(integer) 5
(integer) 1
(integer) 1
1) "5"
2) (nil)
3) "1"
(integer) 2`,
          hints: [
            "Changing a quantity by an amount: `HINCRBY cart:100 sku-1 3`.",
            "A new item is a new field. `HSET` works, and it replies 1 for a new field.",
            "`HDEL` removes a field. Finish with `HMGET` and `HLEN`.",
          ],
          solution: `HINCRBY cart:100 sku-1 3
HSET cart:100 sku-3 1
HDEL cart:100 sku-2
HMGET cart:100 sku-1 sku-2 sku-3
HLEN cart:100`,
          explain: "Each edit is atomic and touches only one field, so two requests changing different items cannot overwrite each other. With a JSON string for the cart you would have to read, modify and write the whole blob. Notice `sku-2` now comes back as `(nil)`.",
        },
        {
          id: "register-user",
          title: "Create a profile in one command",
          task: "Create the hash `user:3` for \"Meera Iyer\" from Chennai with `balance` 0 and `logins` 0, using a single command. Checked with a second query.",
          check: "verify",
          starter: `HSET user:3 name "Meera Iyer"`,
          verify: `HMGET user:3 name city balance logins
HLEN user:3`,
          expected: `1) "Meera Iyer"
2) "Chennai"
3) "0"
4) "0"
(integer) 4`,
          hints: [
            "`HSET` accepts many field-value pairs in one call.",
            "Fields to set: name, city, balance and logins.",
          ],
          solution: `HSET user:3 name "Meera Iyer" city Chennai balance 0 logins 0`,
          explain: "Multi-field `HSET` writes every pair atomically in one round trip (older code uses `HMSET`, which is deprecated but identical). The reply is the number of new fields created, 4 here.",
        },
        {
          id: "transfer-with-flag",
          title: "Move money between wallets",
          task: "Transfer 500 from user 1 to user 2: take it off `user:1` balance and add it to `user:2`. Also record `first_transfer` as `yes` on user 1 only if that field was never set before (run the flag command twice with different values to prove it is write-once). Checked with a second query.",
          check: "verify",
          starter: `HINCRBY user:1 balance -500`,
          verify: `HMGET user:1 balance first_transfer
HMGET user:2 balance`,
          expected: `1) "4500"
2) "yes"
1) "1700"`,
          hints: [
            "A negative `HINCRBY` subtracts. Do one for user 1 and a positive one for user 2.",
            "The write-once flag is `HSETNX user:1 first_transfer yes`.",
            "Run `HSETNX` a second time with `no` and see it reply 0.",
          ],
          solution: `HINCRBY user:1 balance -500
HINCRBY user:2 balance 500
HSETNX user:1 first_transfer yes
HSETNX user:1 first_transfer no`,
          explain: "Each `HINCRBY` is atomic, but the pair is not: a crash between them loses money. For real transfers you wrap both in `MULTI`/`EXEC` or a Lua script (Level 4) and check for sufficient funds first. `HSETNX` shows the write-once behaviour: the second call returns 0 and keeps `yes`.",
        },
      ],
      interview: [
        { q: "When would you pick a hash over a JSON string for an object?", a: "When fields change independently or you need atomic per-field counters: HINCRBY on a balance, HSET on one profile field. A JSON string is better when the object is nested, read as a whole and rarely modified, since every change is a read-modify-write." },
        { q: "Can you set a TTL on a single hash field?", a: "Not in classic Redis: expiry applies to a whole key. Newer versions (7.4+ and 8) add HEXPIRE for hash fields. Before that you either split expiring fields into separate keys or keep a sorted set scored by expiry time and clean up in a job." },
        { q: "Why is HGETALL risky in production?", a: "It is O(N) in the number of fields and returns all of them. On a large hash it blocks the single command thread and floods the network. Use HMGET for known fields or HSCAN to iterate in small batches." },
      ],
    },
    {
      id: "lists",
      title: "Lists",
      summary: "Ordered sequences for queues, stacks and capped activity feeds, plus the O(N) traps of big lists.",
      minutes: 25,
      setup: `FLUSHDB
RPUSH queue:emails welcome-1 receipt-2 otp-3 otp-4
LPUSH activity:user:1 login search view-sku-9
RPUSH queue:jobs job-1 job-2 job-3
RPUSH recent:search:1 phone laptop shoes`,
      theory: [
        { type: "p", text: "A **list** is an ordered sequence of strings, implemented so that adding or removing at either **end** is O(1). Index `0` is the head (left), `-1` is the tail (right). Lists are the simplest building block for queues, stacks and \"latest N\" feeds." },
        { type: "code", label: "list cheat-sheet", code: `LPUSH key v [v ...]   -- add at the head (each value in turn)
RPUSH key v [v ...]   -- add at the tail
LPOP key [count]      -- remove and return from the head
RPOP key [count]      -- remove and return from the tail
LRANGE key 0 -1       -- read a slice (0 -1 is everything)
LLEN key              -- length, O(1)
LINDEX key i          -- element at index (O(N) from the middle)
LTRIM key start stop  -- keep only that range
LINSERT key BEFORE|AFTER pivot v
LREM key count v      -- remove occurrences (count 0 = all)
LMOVE src dst LEFT|RIGHT LEFT|RIGHT  -- pop from one list, push to another, atomically
BLPOP key timeout     -- blocking pop, wait up to timeout seconds` },
        { type: "h", text: "Queue vs stack" },
        { type: "list", items: [
            "**Queue (FIFO)**: producers `RPUSH`, consumers `LPOP` (or `LPUSH` + `RPOP`). The oldest item comes out first.",
            "**Stack (LIFO)**: `LPUSH` and `LPOP`. The newest item comes out first, which is what an undo history needs.",
            "`LPUSH a b c` pushes one at a time, so the list reads `c b a`. That surprises people the first time.",
          ] },
        { type: "h", text: "Capped lists: keep the latest N" },
        { type: "p", text: "`LPUSH` the newest item, then `LTRIM key 0 N-1` to drop everything beyond the first N. Both are cheap and the list never grows without bound, so it is the standard way to keep \"last 100 events\" or \"recent searches\"." },
        { type: "h", text: "Reliable queues and blocking" },
        { type: "p", text: "A plain `LPOP` loses the job if the worker crashes after popping. `LMOVE queue processing LEFT RIGHT` moves the job to a processing list in one atomic step, so a recovery job can re-queue anything stuck there. Blocking variants (`BLPOP`, `BLMOVE`) wait for data instead of polling; always pass a timeout." },
        { type: "warn", text: "Operations that touch the middle are O(N): `LINDEX`, `LINSERT`, `LREM` and `LRANGE` on a huge range walk the list. A list with millions of items and `LRANGE 0 -1` is a big-key problem. Page with small ranges, and use a sorted set if you need random access by score or position." },
        { type: "tip", text: "Lists give at-least-once handoff at best and no consumer groups or acknowledgements. When you need those, use Streams (covered later in this track)." },
      ],
      example: {
        title: "Reading a queue without changing it",
        code: `LRANGE queue:emails 0 -1
LLEN queue:emails
LINDEX queue:emails 0
LINDEX queue:emails -1
LRANGE queue:emails 1 2
LINSERT queue:emails BEFORE otp-3 sms-9
LRANGE queue:emails 0 -1`,
        output: `1) "welcome-1"
2) "receipt-2"
3) "otp-3"
4) "otp-4"
(integer) 4
"welcome-1"
"otp-4"
1) "receipt-2"
2) "otp-3"
(integer) 5
1) "welcome-1"
2) "receipt-2"
3) "sms-9"
4) "otp-3"
5) "otp-4"`,
        notes: [
          "`LRANGE` is inclusive on both ends, and negative indexes count from the tail.",
          "`LINSERT` replies with the new length. If the pivot is not found it replies -1.",
        ],
      },
      challenges: [
        {
          id: "fifo-consume",
          title: "Take two jobs in arrival order",
          task: "Producers added jobs to `queue:emails` with `RPUSH`, so the oldest is at the head. A worker takes the next **two** jobs in first-in first-out order with one command, then prints how many are left.",
          starter: `RPOP queue:emails
ECHO "TODO: pop two from the other end, then LLEN"`,
          expected: `1) "welcome-1"
2) "receipt-2"
(integer) 2`,
          hints: [
            "RPUSH adds at the tail, so the oldest job is at the head. Pop from the head.",
            "`LPOP key 2` pops two elements in one command.",
            "Finish with `LLEN queue:emails`.",
          ],
          solution: `LPOP queue:emails 2
LLEN queue:emails`,
          explain: "`RPUSH` plus `LPOP` is a FIFO queue. The count argument (Redis 6.2+) pops several elements atomically, so concurrent workers never get the same job. Popping from the wrong end, as the starter does, would give you the newest job and turn the queue into a stack.",
        },
        {
          id: "latest-three-events",
          title: "Keep only the latest 3 events",
          task: "`activity:user:1` holds the newest events at the head. Record two new events, `refund` then `logout`, and keep only the latest 3 entries. Print the list from newest to oldest.",
          starter: `LPUSH activity:user:1 refund
LRANGE activity:user:1 0 -1`,
          expected: `(integer) 4
(integer) 5
OK
1) "logout"
2) "refund"
3) "view-sku-9"`,
          hints: [
            "Newest-first means pushing at the head: `LPUSH`.",
            "`LTRIM key 0 2` keeps the first three elements and removes the rest.",
            "Trim after each push or once at the end; both give the same result here.",
          ],
          solution: `LPUSH activity:user:1 refund
LPUSH activity:user:1 logout
LTRIM activity:user:1 0 2
LRANGE activity:user:1 0 -1`,
          explain: "`LPUSH` + `LTRIM` is the capped-list idiom, and it stays cheap because trimming at the tail is O(1) per removed element. Run both in a `MULTI`/`EXEC` (or a pipeline) in production so a reader never sees a fourth element.",
        },
        {
          id: "claim-job-safely",
          title: "Claim a job without losing it",
          task: "A worker must take the next job from `queue:jobs` (oldest first, the head) and park it in `processing:jobs` in one atomic step, so a crash cannot lose it. Do this once. Checked with a second query.",
          check: "verify",
          starter: `LPOP queue:jobs`,
          verify: `LRANGE queue:jobs 0 -1
LRANGE processing:jobs 0 -1`,
          expected: `1) "job-2"
2) "job-3"
1) "job-1"`,
          hints: [
            "`LPOP` followed by `RPUSH` is two commands, so a crash between them loses the job.",
            "`LMOVE source destination LEFT|RIGHT LEFT|RIGHT` does pop and push atomically.",
            "Pop from the LEFT of the queue, push to the RIGHT of the processing list.",
          ],
          solution: `LMOVE queue:jobs processing:jobs LEFT RIGHT`,
          explain: "`LMOVE` (which replaces the deprecated `RPOPLPUSH`) is the building block of the reliable-queue pattern: when a worker finishes it removes the job from `processing:jobs` with `LREM`, and a janitor re-queues anything that has been there too long.",
        },
        {
          id: "recent-searches",
          title: "Unique, newest-first recent searches",
          task: "`recent:search:1` lists a user's searches, newest first: `phone`, `laptop`, `shoes`. The user searches `laptop` again, and then `watch`. A recent-searches box must show each term once, newest first, and at most 3 terms. Apply both searches and print the list.",
          starter: `LRANGE recent:search:1 0 -1
ECHO "TODO: dedupe, push, trim"`,
          expected: `(integer) 1
(integer) 3
(integer) 0
(integer) 4
OK
1) "watch"
2) "laptop"
3) "phone"`,
          hints: [
            "For a repeat search, first remove the old copy: `LREM recent:search:1 0 laptop`.",
            "Then `LPUSH` the term so it becomes the newest.",
            "Do the same for `watch`, then `LTRIM recent:search:1 0 2` and `LRANGE`.",
          ],
          solution: `LREM recent:search:1 0 laptop
LPUSH recent:search:1 laptop
LREM recent:search:1 0 watch
LPUSH recent:search:1 watch
LTRIM recent:search:1 0 2
LRANGE recent:search:1 0 -1`,
          explain: "Remove, push, trim is the recent-items recipe. `LREM` is O(N), but N is capped at a handful so it is fine here; on a large list it would not be. When you need uniqueness over a large set with timestamps, a sorted set scored by time (next lesson group) is the better tool.",
        },
      ],
      interview: [
        { q: "How do you implement a reliable queue with lists?", a: "Use LMOVE (or BLMOVE to wait) to atomically move a job from the pending list to a processing list. When the worker succeeds it LREMs the job from processing; a recovery job re-queues entries that stay there too long. A plain LPOP loses the job if the worker dies after popping." },
        { q: "Which list operations are O(1) and which are O(N)?", a: "Push and pop at either end, LLEN and LTRIM that removes from the ends are O(1) per element touched. LINDEX, LINSERT, LREM and LRANGE over a big range walk the list, so they are O(N). Keep lists bounded or page through them." },
        { q: "Lists versus Streams for a job queue?", a: "Lists are tiny and simple, with at-most-once pop and manual reliability via LMOVE. Streams add consumer groups, acknowledgements, pending-entry tracking and replay, so they fit workloads where you must not lose or double-process messages." },
      ],
    },
    {
      id: "sets",
      title: "Sets",
      summary: "Unordered collections of unique members: tags, unique visitors, mutual friends and set algebra.",
      minutes: 25,
      setup: `FLUSHDB
SADD tags:post:1 go redis backend
SADD tags:post:2 redis caching backend
SADD following:asha ravi meera kiran dev
SADD following:ravi asha meera dev priya
SADD visitors:2024-06-01 u1 u2 u3
SADD visitors:2024-06-02 u2 u3 u4 u5
SADD tag:redis p1 p2 p3 p5
SADD tag:go p1 p4
SADD tag:caching p3 p5
SADD tag:beginner p2 p5`,
      theory: [
        { type: "p", text: "A **set** is an unordered collection of **unique** strings. Adding a member that is already there does nothing, and membership tests are O(1). Sets are Redis's tool for tags, unique visitors, \"has this user seen this?\" checks and relationships between groups." },
        { type: "code", label: "set cheat-sheet", code: `SADD key m [m ...]      -- add, returns how many were new
SREM key m [m ...]      -- remove
SISMEMBER key m         -- 1 or 0
SMISMEMBER key m1 m2    -- 1 or 0 per member (Redis 6.2+)
SCARD key               -- size, O(1)
SMEMBERS key            -- every member (O(N), unordered)
SINTER k1 k2            -- members in both
SUNION k1 k2            -- members in either
SDIFF k1 k2             -- in k1 but not in k2
SINTERSTORE dest k1 k2  -- same, stored (also SUNIONSTORE, SDIFFSTORE)
SINTERCARD n k1 k2      -- size of the intersection without building it` },
        { type: "h", text: "Set algebra in practice" },
        { type: "list", items: [
            "**Intersection** = mutual friends, users who are in both segments, posts matching all tags.",
            "**Union** = anything in any group; combine it with `SCARD` (via `SUNIONSTORE`) to count unique visitors over several days.",
            "**Difference** = suggestions (people they follow that I do not), new vs returning, \"has not completed KYC\".",
          ] },
        { type: "warn", text: "Sets are unordered, and the order you see can change between versions or after a rehash. Never rely on the order of `SMEMBERS` or `SINTER`. For stable output use `SORT key ALPHA`, count with `SCARD` or `SINTERCARD`, or use a sorted set." },
        { type: "tip", text: "`SINTERCARD numkeys key ... [LIMIT n]` (Redis 7.0+) answers \"how many in common?\" without creating a temporary result, and `LIMIT` lets it stop early, perfect for \"at least 100?\" questions." },
        { type: "p", text: "`SMEMBERS`, `SUNION` and friends are O(N) over the set sizes, so they carry the same big-key warnings as everything else. For a set with millions of members use `SSCAN` to read it in batches. Sets store exact members: memory grows with every unique visitor, so for approximate counts at huge scale see HyperLogLog in the next level." },
        { type: "p", text: "Store results under temporary keys when you need to chain operations, and give them an `EXPIRE` so abandoned results clean themselves up." },
      ],
      example: {
        title: "Membership, size and a deterministic read",
        code: `SISMEMBER tags:post:1 redis
SMISMEMBER tags:post:1 redis java
SCARD tags:post:1
SADD tags:post:1 go kafka
SORT tags:post:1 ALPHA
SINTERCARD 2 tags:post:1 tags:post:2`,
        output: `(integer) 1
1) (integer) 1
2) (integer) 0
(integer) 3
(integer) 1
1) "backend"
2) "go"
3) "kafka"
4) "redis"
(integer) 2`,
        notes: [
          "`SADD` replies with how many members were actually new: `go` was already there, `kafka` was not.",
          "`SORT key ALPHA` sorts members alphabetically, which makes a set readable and testable.",
        ],
      },
      challenges: [
        {
          id: "track-visit",
          title: "Record a visit and count uniques",
          task: "Add visitors `u3` and `u6` to `visitors:2024-06-02`, then print the number of unique visitors that day.",
          starter: `SCARD visitors:2024-06-02
ECHO "TODO: add u3 and u6 first"`,
          expected: `(integer) 1
(integer) 5`,
          hints: [
            "`SADD key m1 m2` accepts several members.",
            "The reply counts only the members that were new. One of the two was already present.",
            "Finish with `SCARD`.",
          ],
          solution: `SADD visitors:2024-06-02 u3 u6
SCARD visitors:2024-06-02`,
          explain: "Adding `u3` twice is harmless, so you never need to check first. That is what makes a set a natural uniqueness counter: `SADD` returns 1 (new) or 0 (seen) and `SCARD` is the unique count. Memory grows with every unique member though.",
        },
        {
          id: "mutual-follows",
          title: "Find mutual follows",
          task: "Who do Asha and Ravi both follow? Store the intersection of `following:asha` and `following:ravi` as `mutual:asha:ravi`, then print its members alphabetically.",
          starter: `SINTER following:asha following:ravi`,
          expected: `(integer) 2
1) "dev"
2) "meera"`,
          hints: [
            "`SINTERSTORE destination key key` stores the intersection and replies with its size.",
            "For stable order use `SORT mutual:asha:ravi ALPHA`.",
          ],
          solution: `SINTERSTORE mutual:asha:ravi following:asha following:ravi
SORT mutual:asha:ravi ALPHA`,
          explain: "`SINTER` alone works but its order is not guaranteed, so the check would be flaky. Storing the result also lets you reuse it (for example to cache it with an `EXPIRE`) instead of recomputing the intersection every request.",
        },
        {
          id: "who-to-follow",
          title: "Suggest people to follow",
          task: "Suggest to Asha the people Ravi follows that she does not follow yet, and never suggest Asha herself. Store the suggestions in `suggest:asha`. Checked with a second query.",
          check: "verify",
          starter: `SMEMBERS following:ravi`,
          verify: `SORT suggest:asha ALPHA`,
          expected: `1) "priya"`,
          hints: [
            "Ravi's list minus Asha's list is a set difference: `SDIFFSTORE dest key1 key2`.",
            "Ravi follows Asha, so she appears in the result. Remove her with `SREM`.",
          ],
          solution: `SDIFFSTORE suggest:asha following:ravi following:asha
SREM suggest:asha asha`,
          explain: "`SDIFF` is order sensitive: first set minus the rest. The leftover `asha` comes from Ravi following her, so a real recommender always removes the requesting user. Friend-of-friend suggestions are exactly this plus ranking by how many friends vote for each candidate.",
        },
        {
          id: "tag-search",
          title: "Search posts by tag logic",
          task: "Find posts tagged `redis` AND (`go` OR `caching`) but NOT `beginner`. Build it step by step with stored results: union of `tag:go` and `tag:caching` into `tmp:any`, intersect that with `tag:redis` into `tmp:match`, subtract `tag:beginner` into `result`, and print `result` alphabetically.",
          starter: `SMEMBERS tag:redis
ECHO "TODO: SUNIONSTORE, SINTERSTORE, SDIFFSTORE, SORT"`,
          expected: `(integer) 4
(integer) 3
(integer) 2
1) "p1"
2) "p3"`,
          hints: [
            "Step 1: `SUNIONSTORE tmp:any tag:go tag:caching`.",
            "Step 2: `SINTERSTORE tmp:match tag:redis tmp:any`.",
            "Step 3: `SDIFFSTORE result tmp:match tag:beginner`, then `SORT result ALPHA`.",
          ],
          solution: `SUNIONSTORE tmp:any tag:go tag:caching
SINTERSTORE tmp:match tag:redis tmp:any
SDIFFSTORE result tmp:match tag:beginner
SORT result ALPHA`,
          explain: "A tag index is one set per tag, holding post ids. Complex filters are just a chain of set operations, each stored so it can feed the next. In production run it inside `MULTI`/`EXEC` or a Lua script, `EXPIRE` the temporary keys and use unique temp names per request so concurrent searches do not collide.",
        },
      ],
      interview: [
        { q: "How would you count unique daily visitors, and what are the limits?", a: "SADD each visitor id to a per-day set and read SCARD. It is exact and O(1) per add, but memory grows with the number of unique ids, so at hundreds of millions it gets expensive. HyperLogLog trades about 0.81 percent error for 12 KB per counter." },
        { q: "How do you find mutual friends or suggest connections?", a: "Keep a set of followed ids per user. Mutual friends is SINTER of two sets (SINTERCARD for just the count). Suggestions are SDIFF of a friend's set minus mine, minus myself, ideally scored by how many friends recommend each candidate." },
        { q: "Why can't you rely on SMEMBERS order, and what do you do instead?", a: "Sets are hash tables (or compact encodings) with no defined order, and it can change after rehashing or across versions. Sort on the client, use SORT ... ALPHA, or choose a sorted set when order matters." },
      ],
    },
    {
      id: "scan-vs-keys",
      title: "SCAN vs KEYS",
      summary: "Why KEYS is a production incident waiting to happen, and how to iterate the keyspace safely with SCAN.",
      minutes: 25,
      setup: `FLUSHDB
EVAL "for i=1,40 do redis.call('SET','session:'..i,'x') end return 'ok'" 0
EVAL "for i=1,10 do redis.call('SET','cart:'..i,'x') end return 'ok'" 0
EVAL "for i=1,50 do redis.call('HSET','inventory','sku-'..i,i) end return 'ok'" 0
HSET settings:app theme dark lang en
SET lock:report 1`,
      theory: [
        { type: "p", text: "Sooner or later you need \"all keys that start with `session:`\". Redis offers two ways, and one of them is a classic way to take production down." },
        { type: "h", text: "KEYS blocks the server" },
        { type: "p", text: "`KEYS pattern` walks the **entire** keyspace in a single command, O(N) over every key in the database. While it runs, Redis processes nothing else. With a few million keys that is hundreds of milliseconds to seconds of every client timing out. It is fine on your laptop and in a script against a tiny database; it must never appear in application code or a cron job against production." },
        { type: "h", text: "SCAN iterates in small steps" },
        { type: "p", text: "`SCAN cursor [MATCH pattern] [COUNT n] [TYPE type]` returns a small batch of keys plus a new **cursor**. You start with cursor `0`, pass back the cursor you receive, and stop when it returns to `0`. Each call is cheap, so other clients are served in between." },
        { type: "code", label: "the SCAN protocol", code: `SCAN 0 MATCH session:* COUNT 100
1) "17"          -- next cursor, pass it back
2) 1) "session:4"
   2) "session:9"
SCAN 17 MATCH session:* COUNT 100
...
1) "0"           -- cursor 0 means the iteration is complete` },
        { type: "list", items: [
            "`COUNT` is a hint for how much work per call (default 10), not a limit on results. A call can return fewer or more, even none, and still have a non-zero cursor.",
            "`MATCH` is applied **after** the batch is read, so a rare pattern means many empty replies. It filters, it does not make the scan cheaper.",
            "A key that exists for the whole scan is returned at least once, but it **may be returned more than once**. De-duplicate on the client. Keys added or deleted during the scan may or may not appear.",
            "Order is arbitrary. Never assume sorted or insertion order.",
          ] },
        { type: "h", text: "SSCAN, HSCAN, ZSCAN" },
        { type: "p", text: "The same cursor protocol exists for big collections: `SSCAN key cursor`, `HSCAN key cursor` (returns field, value pairs) and `ZSCAN key cursor` (member, score pairs). Use them instead of `SMEMBERS`, `HGETALL` or `ZRANGE 0 -1` on collections that may be large." },
        { type: "warn", text: "Deleting by prefix means \"scan, then `UNLINK` each key\", never `KEYS` piped into `DEL`. Deleting while scanning is safe with SCAN, but a key deleted before you reach it is simply not returned. Also never assume a single `SCAN` call covers the database." },
        { type: "tip", text: "In cluster mode `SCAN` runs against one node. You must scan every primary. Because a loop in a script runs on a single server, scan loops are usually written in the client, or in Lua for single-node setups like in this lesson's exercises. Redis 7 allows SCAN inside scripts." },
        { type: "p", text: "In this lab's output we need a stable result, so the exercises wrap the full cursor loop in one `EVAL` that de-duplicates and sorts. In your application you would run the same loop in client code, a batch at a time." },
      ],
      example: {
        title: "A cursor that ends, and a complete loop",
        code: `DBSIZE
SCAN 0 MATCH nothing:* COUNT 1000
EVAL "local cur='0' local seen={} local n=0 repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true n=n+1 end end until cur=='0' return n" 0 cart:*
EVAL "local cur='0' local seen={} local out={} repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true out[#out+1]=k end end until cur=='0' table.sort(out) return out" 0 lock:*`,
        output: `(integer) 53
1) "0"
2) (empty array)
(integer) 10
1) "lock:report"`,
        notes: [
          "The second command scans a database of about 50 keys with a big `COUNT`, so it finishes in one call: the returned cursor is `0` and the list is empty because nothing matches.",
          "The `EVAL` loops until the cursor returns to `0`, keeps each key once, and sorts, which makes the result deterministic. The first one counts, the second lists.",
        ],
      },
      challenges: [
        {
          id: "scan-by-type",
          title: "Find a config hash with one SCAN call",
          task: "The database holds many string keys and a couple of hashes. Use a single `SCAN` call from cursor 0 with `COUNT 1000` that returns only keys of type `hash` whose name starts with `settings:`.",
          starter: `SCAN 0 COUNT 1000 TYPE string MATCH settings:*`,
          expected: `1) "0"
2) 1) "settings:app"`,
          hints: [
            "`SCAN cursor [MATCH pattern] [COUNT n] [TYPE type]`.",
            "Add `TYPE hash` and `MATCH settings:*`.",
            "With `COUNT 1000` and a small database, one call returns everything and the cursor is `0`.",
          ],
          solution: `SCAN 0 COUNT 1000 TYPE hash MATCH settings:*`,
          explain: "`TYPE` filters server side, which saves bandwidth, although like `MATCH` it still walks the keys. The first element of the reply is the next cursor (`0` here: done) and the second is the batch. The `inventory` hash is also a hash, but it does not match the pattern. The order inside a batch is not guaranteed, so with several matches a real script sorts, as the next challenges do.",
        },
        {
          id: "count-prefix",
          title: "Count sessions without KEYS",
          task: "Count the keys matching `session:*` with a complete SCAN loop (cursor until it returns `0`), counting each key once. Use one `EVAL`; the loop is written for you in the hints.",
          starter: `KEYS session:*`,
          expected: `(integer) 40`,
          hints: [
            "A loop in Lua: `repeat ... until cur=='0'` calling `redis.call('SCAN', cur, 'MATCH', ARGV[1], 'COUNT', 10)`.",
            "The reply is `{cursor, keys}`: `r[1]` is the cursor, `r[2]` is the list of keys. De-duplicate with a table.",
            "Pattern: EVAL \"local cur='0' local seen={} local n=0 repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true n=n+1 end end until cur=='0' return n\" 0 session:*",
          ],
          solution: `EVAL "local cur='0' local seen={} local n=0 repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true n=n+1 end end until cur=='0' return n" 0 session:*`,
          explain: "A tiny `COUNT` forces several round trips, which shows the protocol: you keep going until the cursor is `0`, and you de-duplicate because SCAN may repeat a key. The script is for exact counting in a single node; a long scan of a huge keyspace in one script would itself block, so production code loops in the client.",
        },
        {
          id: "hscan-prefix",
          title: "Walk a big hash with HSCAN",
          task: "The hash `inventory` has 50 fields `sku-1` ... `sku-50`. Count the fields whose name starts with `sku-1` (that is `sku-1` and `sku-10` to `sku-19`) using an `HSCAN` loop. Remember that `HSCAN` returns field and value pairs.",
          starter: `HLEN inventory`,
          expected: `(integer) 11`,
          hints: [
            "Same loop as `SCAN`, but `HSCAN inventory cursor MATCH sku-1* COUNT 10` and the batch holds field, value, field, value...",
            "Step through the batch by two (`for i=1,#r[2],2`) and read the field at index `i`.",
            "Pattern: EVAL \"local cur='0' local seen={} local n=0 repeat local r=redis.call('HSCAN',KEYS[1],cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for i=1,#r[2],2 do local f=r[2][i] if not seen[f] then seen[f]=true n=n+1 end end until cur=='0' return n\" 1 inventory 'sku-1*'",
          ],
          solution: `EVAL "local cur='0' local seen={} local n=0 repeat local r=redis.call('HSCAN',KEYS[1],cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for i=1,#r[2],2 do local f=r[2][i] if not seen[f] then seen[f]=true n=n+1 end end until cur=='0' return n" 1 inventory sku-1*`,
          explain: "`HSCAN`, `SSCAN` and `ZSCAN` use the same cursor rules as `SCAN`, except that `HSCAN` interleaves fields and values and `ZSCAN` interleaves members and scores. Small hashes are stored compactly and are returned in one call whatever the `COUNT`; the batching matters for big ones.",
        },
        {
          id: "purge-prefix",
          title: "Delete a prefix safely",
          task: "A deploy invalidated every session. Delete all keys matching `session:*` without blocking the server, and leave everything else (the carts, the hashes) alone. Use a SCAN loop and `UNLINK`. Checked with a second query that counts what is left.",
          check: "verify",
          starter: `KEYS session:*`,
          verify: `EVAL "local cur='0' local seen={} local n=0 repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true n=n+1 end end until cur=='0' return n" 0 session:*
EVAL "local cur='0' local seen={} local n=0 repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true n=n+1 end end until cur=='0' return n" 0 cart:*
EXISTS inventory settings:app lock:report`,
          expected: `(integer) 0
(integer) 10
(integer) 3`,
          hints: [
            "Start from the counting loop and call `redis.call('UNLINK', k)` for each key.",
            "De-duplicate so the same key is not unlinked twice; harmless, but the count would be wrong.",
            "Pattern: EVAL \"local cur='0' local seen={} local n=0 repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true redis.call('UNLINK',k) n=n+1 end end until cur=='0' return n\" 0 session:*",
          ],
          solution: `EVAL "local cur='0' local seen={} local n=0 repeat local r=redis.call('SCAN',cur,'MATCH',ARGV[1],'COUNT',10) cur=r[1] for _,k in ipairs(r[2]) do if not seen[k] then seen[k]=true redis.call('UNLINK',k) n=n+1 end end until cur=='0' return n" 0 session:*`,
          explain: "`UNLINK` frees memory in the background and the scan keeps each call small, so latency for other clients stays flat. The script returns how many keys it removed (40). In a real deployment prefer a client-side loop with a short pause or a pipeline per batch, so one huge purge cannot hold the server for long.",
        },
      ],
      interview: [
        { q: "Why is KEYS dangerous in production and what do you use instead?", a: "KEYS is O(N) over the whole keyspace in one command, and Redis executes commands on a single thread, so every other client stalls until it finishes. Use SCAN with a cursor, which does a small bounded amount of work per call." },
        { q: "What guarantees does SCAN give, and what does it not?", a: "A key present for the entire iteration is returned at least once. It may be returned multiple times, keys added or removed during the scan may or may not show up, results are unordered, and a call can return an empty batch with a non-zero cursor. You stop only when the cursor is 0." },
        { q: "How do you delete all keys with a given prefix safely?", a: "SCAN with MATCH prefix:* in a loop and UNLINK each batch, de-duplicating and pacing the loop. In cluster mode run it on every primary. Better still, design keys so that expiry (TTL) or a versioned prefix makes mass deletion unnecessary." },
      ],
    },
  ],
};

export default level;
