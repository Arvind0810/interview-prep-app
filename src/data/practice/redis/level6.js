// Redis · Level 6 — Expert: production Redis. Schema: see src/data/practice/index.js.
// Runnable Redis code has no comment lines (redis-cli would run `#` as a command) and one command per line.
// Server configuration (persistence, replication, Sentinel, Cluster, ACLs, maxmemory) cannot be changed from runnable
// code on the shared verifier server, so those topics are taught in theory with real captured output; the challenges
// practise the checkable consequences: data modelling, key design, encodings, big keys and Lua helpers.
const level = {
  id: "redis-production",
  title: "Expert: production Redis",
  summary: "Persistence, replication and failover, Cluster hash slots, memory and big keys, and running Redis from Go in production.",
  lessons: [
    {
      id: "persistence",
      title: "Persistence: RDB, AOF & what survives a crash",
      summary: "Snapshots vs the append-only file, fsync policies, rewrites, backups, and deciding which keys must be rebuildable.",
      minutes: 35,
      setup: `FLUSHDB
SET cache:rates:usd-inr 83.20 EX 300
SET cache:user:42:profile asha EX 3600
SET cache:fees:v1 flat-2pct
SET session:abc user-42 EX 1800
HSET account:42 currency INR status active
XADD ledger:42 1-0 type credit amount 100000
XADD ledger:42 2-0 type debit amount 25000
XADD ledger:42 3-0 type credit amount 5000
XADD ledger:42 4-0 type debit amount 1500
XADD ledger:42 5-0 type credit amount 20000
SET balance:42 80000
SET balance:42:upto 3-0
XADD ledger:43 1-0 type credit amount 50000
XADD ledger:43 2-0 type debit amount 12000
XADD ledger:43 3-0 type credit amount 700`,
      theory: [
        {
          type: "p",
          text: "Redis keeps its dataset in RAM, so a restart with no persistence starts empty. **Persistence** copies memory to disk so a restart (or a crash, or a deploy) can load it back. Redis has two mechanisms, and the interview question is never \"which is better\" but \"how much data can you afford to lose, and how fast must writes be\".",
        },
        { type: "h", text: "RDB: point-in-time snapshots" },
        {
          type: "p",
          text: "An RDB file (`dump.rdb`) is a compact binary snapshot of the whole dataset. `BGSAVE` (or the `save` rules in `redis.conf`) `fork()`s a child process; the child writes the snapshot while the parent keeps serving clients, using copy-on-write memory pages. Restarts load one compact file quickly, and a single file is perfect for backups. The cost: everything written since the last snapshot is lost on a crash, which can be minutes.",
        },
        {
          type: "code",
          label: "redis.conf: RDB rules (these are the Redis 7 defaults)",
          code: `save 3600 1 300 100 60 10000
dbfilename dump.rdb
dir /data
stop-writes-on-bgsave-error yes
rdbcompression yes`,
        },
        { type: "p", text: "Read `save 300 100` as: snapshot if at least 100 keys changed in the last 300 seconds. Disabling snapshots entirely is `save \"\"`." },
        { type: "h", text: "AOF: log every write" },
        {
          type: "p",
          text: "The append-only file records every write command as it is executed, and replays them on startup. How often the log is forced to disk (`fsync`) is the durability dial:",
        },
        {
          type: "list",
          items: [
            "`appendfsync always`: fsync after every write batch. Loses at most the command in flight, but throughput drops hard because every write waits for the disk.",
            "`appendfsync everysec` (default, the usual production choice): fsync once per second in a background thread. A crash loses about **one second** of writes (in rare stalls up to two).",
            "`appendfsync no`: the OS decides when to flush (typically up to ~30 seconds on Linux). Fastest, weakest.",
          ],
        },
        {
          type: "code",
          label: "redis.conf: a typical production AOF setup",
          code: `appendonly yes
appendfsync everysec
no-appendfsync-on-rewrite no
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
aof-use-rdb-preamble yes
save 3600 1 300 100 60 10000`,
        },
        { type: "h", text: "AOF rewrite and the multi-part AOF" },
        {
          type: "p",
          text: "A log of every command grows forever, so Redis periodically **rewrites** it: a forked child writes the smallest command set that rebuilds the current dataset, while new writes keep being appended. The rewrite triggers when the file has doubled (`auto-aof-rewrite-percentage 100`) and is above `auto-aof-rewrite-min-size`, or when you run `BGREWRITEAOF`. Since Redis 7.0 the AOF is a **directory** holding a base file, one or more incremental files and a manifest. With `aof-use-rdb-preamble yes` (the default) the base file is an RDB snapshot, so a restart loads a compact snapshot first and then replays only the incremental tail: the hybrid format, with AOF's durability and close to RDB's load speed.",
        },
        {
          type: "code",
          label: "real output from a redis:7 container with appendonly yes (after BGREWRITEAOF)",
          code: `$ ls /data/appendonlydir
appendonly.aof.1.base.rdb
appendonly.aof.1.incr.aof
appendonly.aof.manifest

$ cat /data/appendonlydir/appendonly.aof.manifest
file appendonly.aof.1.base.rdb seq 1 type b
file appendonly.aof.1.incr.aof seq 1 type i

127.0.0.1:6379> INFO persistence
aof_enabled:1
aof_rewrite_in_progress:0
aof_last_bgrewrite_status:ok
aof_last_write_status:ok
rdb_last_bgsave_status:ok`,
        },
        {
          type: "warn",
          text: "`fork()` copies page tables. On a large instance (tens of GB) the fork itself can stall the main thread for hundreds of milliseconds, and heavy writes during a snapshot make copy-on-write double memory use. Always leave RAM headroom for it, set `vm.overcommit_memory = 1`, disable Transparent Huge Pages, and graph `latest_fork_usec` from `INFO stats`. A failed fork shows up as `Can't save in background: fork: Cannot allocate memory`.",
        },
        { type: "h", text: "Cache or datastore? The fintech question" },
        {
          type: "p",
          text: "Even with `appendfsync always`, a single Redis node is not a ledger: replication is asynchronous (next lesson), there are no multi-statement transactions with rollback, and recovery is \"replay the log\". For money, the usual senior answer is **PostgreSQL is the source of truth, Redis holds derived or ephemeral state**. Sort every key you create into one of three classes:",
        },
        {
          type: "list",
          items: [
            "**Disposable cache** (`cache:*`, rates, rendered profiles): always has a TTL, always has a miss path that recomputes it. Losing all of it costs latency, not correctness.",
            "**Ephemeral state** (sessions, rate-limit counters, OTPs, locks): losing it is tolerable, and the TTL is part of its meaning.",
            "**Authoritative data** (balances, ledger entries, idempotency records you cannot re-derive): must also exist in the real database, or be rebuildable from it or from a log. If Redis is its only copy, you need AOF `everysec`/`always` **plus** replicas **plus** tested backups, and you should ask whether Redis is the right tool.",
          ],
        },
        {
          type: "tip",
          text: "Design for the restore you will eventually do: a node comes back from a snapshot that is hours old. Derived values (balances, counters) should be **rebuildable by replaying a log** and carry a watermark (the last applied entry id) so a catch-up job knows where to resume. You will write exactly that in the challenges.",
        },
        { type: "h", text: "Backups and recovery drills" },
        {
          type: "list",
          items: [
            "RDB backup: run `BGSAVE`, wait until `rdb_last_bgsave_status:ok` and `rdb_bgsave_in_progress:0`, then copy `dump.rdb` off the host (S3, another volume). Never copy a file that is being written.",
            "AOF backup: copy the whole `appendonlydir` (base + incr + manifest) together; with auto rewrites you can pause them (`BGREWRITEAOF` is the only writer of new base files) while copying.",
            "Validate files with `redis-check-rdb dump.rdb` and `redis-check-aof --fix appendonly.aof.manifest`; a truncated tail (power loss) is repaired by `aof-load-truncated yes`, the default.",
            "A backup you have never restored is a hope. Schedule a restore into a scratch instance, compare `DBSIZE`, and run a sample of business invariants.",
          ],
        },
        {
          type: "code",
          label: "illustrative Go: cache-aside with a rebuild on miss (go-redis v9, not run here)",
          code: `func (s *RateStore) Get(ctx context.Context, pair string) (string, error) {
	key := "cache:rates:" + pair
	val, err := s.rdb.Get(ctx, key).Result()
	if err == nil {
		return val, nil
	}
	if !errors.Is(err, redis.Nil) {
		return s.loadFromPostgres(ctx, pair)
	}
	val, err = s.loadFromPostgres(ctx, pair)
	if err != nil {
		return "", err
	}
	if err := s.rdb.Set(ctx, key, val, 5*time.Minute).Err(); err != nil {
		log.Printf("cache set failed: %v", err)
	}
	return val, nil
}`,
        },
      ],
      example: {
        title: "Telling cache from authoritative keys",
        code: `TYPE ledger:42
XLEN ledger:42
TTL account:42
EVAL "local t = redis.call('TTL', KEYS[1]) return t > 0 and t <= 300" 1 cache:rates:usd-inr`,
        notes: [
          "`TTL` returns -1 for a key with no expiry. A persistent key is, by definition, something you expect to survive; a `cache:` key with -1 is a bug.",
          "The Lua range check is the standard way to assert a TTL in tests: the exact number counts down while the test runs.",
        ],
        output: `stream
(integer) 5
(integer) -1
(integer) 1`,
      },
      challenges: [
        {
          id: "list-volatile-keys",
          title: "Which keys are rebuildable?",
          task: "Return the **sorted** list of every key in this database that has an expiry (TTL of 0 or more). Those are the volatile keys: after a restore from an old snapshot you expect them to be missing or stale, and the application must cope. Loop `SCAN` inside a single Lua script (never `KEYS` in production) and sort the result.",
          starter: `SCAN 0 COUNT 100
ECHO "TODO: loop SCAN in Lua, keep keys whose TTL is >= 0, sort, return"`,
          hints: [
            "A Lua script can call `redis.call('SCAN', cursor, 'COUNT', 100)`; the reply is `{nextCursor, {keys...}}`. Loop until the cursor is the string `'0'`.",
            "`redis.call('TTL', key)` is -1 for a key with no expiry and -2 for a missing key.",
            "Collect matches in a Lua table, `table.sort` it, and return it as the script result.",
          ],
          solution: "EVAL \"local out={} local cur='0' repeat local r=redis.call('SCAN',cur,'COUNT',100) cur=r[1] for _,k in ipairs(r[2]) do if redis.call('TTL',k)>=0 then out[#out+1]=k end end until cur=='0' table.sort(out) return out\" 0",
          explain: "`SCAN` guarantees every key present for the whole iteration is returned, but may return a key more than once and in no fixed order, which is why the result is sorted (in production, also de-duplicate with a table). Doing the loop inside Lua keeps it to one round trip; for a huge keyspace you would instead run the cursor loop from the client so no single call blocks the server.",
          expected: `1) "cache:rates:usd-inr"
2) "cache:user:42:profile"
3) "session:abc"`,
        },
        {
          id: "fix-missing-ttl",
          title: "Give the leaked cache key a TTL, keep the others",
          task: "`cache:fees:v1` was written without an expiry, so it silently became permanent. `cache:user:42:profile` already has a 3600 second TTL. Apply a 300 second TTL to **both** keys, but only where no expiry exists yet, so the profile keeps its hour. Verified with a TTL range check on both keys.",
          check: "verify",
          starter: `EXPIRE cache:fees:v1 300
EXPIRE cache:user:42:profile 300`,
          verify: "EVAL \"local a=redis.call('TTL',KEYS[1]) local b=redis.call('TTL',KEYS[2]) return {(a>0 and a<=300) and 1 or 0, b>3000 and 1 or 0}\" 2 cache:fees:v1 cache:user:42:profile",
          hints: [
            "The starter shortens the profile TTL from 3600 to 300, which is not what we want.",
            "Redis 7 adds options to `EXPIRE`: `NX` (only if the key has no expiry), `XX`, `GT`, `LT`.",
          ],
          solution: `EXPIRE cache:fees:v1 300 NX
EXPIRE cache:user:42:profile 300 NX`,
          explain: "`EXPIRE key seconds NX` sets the TTL only when none exists and replies 0 otherwise, so it is safe to run as a repair job across a whole keyspace. This is the volatile-data discipline: every cache key carries a TTL, because `volatile-lru` eviction, memory growth and restore behaviour all depend on it.",
          expected: `1) (integer) 1
2) (integer) 1`,
        },
        {
          id: "rebuild-balance",
          title: "Rebuild a lost derived value from the ledger",
          task: "`ledger:43` is the append-only source (a stream of `type credit|debit` and `amount`, in the smallest currency unit). The cached `balance:43` is gone after a restore. Write one Lua script that replays the whole stream (credits add, debits subtract), stores the result in `balance:43` and returns it. Verified by reading the key back.",
          check: "verify",
          starter: `GET balance:43
XRANGE ledger:43 - +`,
          verify: "GET balance:43",
          hints: [
            "`redis.call('XRANGE', key, '-', '+')` returns a list of `{id, {field, value, field, value}}`.",
            "For each entry the field array is `{'type', 'credit', 'amount', '50000'}`, so the type is `f[2]` and the amount is `f[4]`.",
            "Convert the amount with `tonumber`, sum in a Lua variable, then `redis.call('SET', KEYS[2], total)`.",
          ],
          solution: "EVAL \"local s=0 for _,e in ipairs(redis.call('XRANGE',KEYS[1],'-','+')) do local f=e[2] if f[2]=='credit' then s=s+tonumber(f[4]) else s=s-tonumber(f[4]) end end redis.call('SET',KEYS[2],s) return s\" 2 ledger:43 balance:43",
          explain: "A value you can recompute from a log is safe to lose, which is what makes an old snapshot or an `everysec` AOF acceptable. The script is a pure function of the stream, so running it again produces the same number. Doing it inside one script means no client can observe a half-computed balance.",
          expected: "\"38700\"",
        },
        {
          id: "catch-up-from-watermark",
          title: "Catch up from a stale snapshot using a watermark",
          task: "The node restarted from a snapshot: `balance:42` is correct up to ledger entry `3-0`, recorded in `balance:42:upto`, but `ledger:42` has two newer entries. Write a script that replays only the entries **after** the watermark, updates `balance:42` and moves `balance:42:upto` to the last applied id, atomically. Run it twice: the second run must change nothing. Verified by reading both keys.",
          check: "verify",
          starter: `GET balance:42:upto
ECHO "TODO: replay only entries after the watermark, then advance it"`,
          verify: "MGET balance:42 balance:42:upto",
          hints: [
            "An exclusive start in `XRANGE` is written with a bracket: `XRANGE key (3-0 +`. Build it in Lua as `'('..upto`.",
            "Keep the id of the last entry you applied in a variable and write it to the watermark key after the loop.",
            "If there are no new entries, the loop never runs and both values are rewritten unchanged, so a second run is harmless.",
          ],
          solution: `EVAL "local upto=redis.call('GET',KEYS[2]) local bal=tonumber(redis.call('GET',KEYS[3])) local last=upto for _,e in ipairs(redis.call('XRANGE',KEYS[1],'('..upto,'+')) do local f=e[2] if f[2]=='credit' then bal=bal+tonumber(f[4]) else bal=bal-tonumber(f[4]) end last=e[1] end redis.call('SET',KEYS[3],bal) redis.call('SET',KEYS[2],last) return bal" 3 ledger:42 balance:42:upto balance:42
EVAL "local upto=redis.call('GET',KEYS[2]) local bal=tonumber(redis.call('GET',KEYS[3])) local last=upto for _,e in ipairs(redis.call('XRANGE',KEYS[1],'('..upto,'+')) do local f=e[2] if f[2]=='credit' then bal=bal+tonumber(f[4]) else bal=bal-tonumber(f[4]) end last=e[1] end redis.call('SET',KEYS[3],bal) redis.call('SET',KEYS[2],last) return bal" 3 ledger:42 balance:42:upto balance:42`,
          explain: "A watermark turns \"rebuild everything\" into an incremental, **idempotent** catch-up: applying the same entries twice cannot happen because the second run starts after the new watermark. This is the pattern behind replaying a database outbox or Kafka offset into Redis after any restore, failover or lost-write window.",
          expected: `1) "98500"
2) "5-0"`,
        },
      ],
      interview: [
        {
          q: "RDB or AOF for a production Redis, and why?",
          a: "Usually both: AOF with everysec for durability (about one second of loss) and RDB snapshots for fast restarts and backups; in Redis 7 the hybrid RDB-preamble AOF gives both. Pure RDB is acceptable only when minutes of loss is fine, such as a cache. appendfsync always is rare because every write waits for the disk.",
        },
        {
          q: "Redis is on AOF everysec with replicas. Is it safe to keep account balances only in Redis?",
          a: "No. Everysec can lose a second of writes on a crash, replication is asynchronous so a failover can lose acknowledged writes, and Redis has no rollback or constraints. Keep the authoritative record in PostgreSQL (or an append-only log), treat Redis as a derived, rebuildable view with a watermark, and drill the rebuild.",
        },
        {
          q: "What does a BGSAVE cost, and how do you keep it from hurting latency?",
          a: "It forks. The fork copies page tables (stall proportional to memory size), and writes during the snapshot trigger copy-on-write page copies, so memory can nearly double. Keep headroom, disable THP, set overcommit_memory to 1, monitor latest_fork_usec, and run snapshots on replicas where possible.",
        },
      ],
    },
    {
      id: "replication-ha",
      title: "Replication, Sentinel & failover",
      summary: "Asynchronous replication, lost writes, stale reads, WAIT, Sentinel vs Cluster, and designing writes that survive a failover.",
      minutes: 35,
      setup: `FLUSHDB
HSET account:42 balance 100000 version 7
SET primary:balance:42 1500
SET primary:version:42 9
SET replica:balance:42 1200
SET replica:version:42 8
SET seq:payments 5
HSET payments 1 100 2 250 3 75 4 300 5 120
HSET journal:payments 1 100 2 250 3 75 4 300 5 120 6 999 7 40 8 610`,
      theory: [
        {
          type: "p",
          text: "A replica is a copy of a primary that stays up to date by receiving the primary's write stream. You add replicas for two reasons: **availability** (promote one if the primary dies) and **read scaling**. Both come with a consistency price, and that price is the heart of every Redis HA interview question.",
        },
        { type: "h", text: "Replication is asynchronous" },
        {
          type: "p",
          text: "The primary executes a write, replies `OK` to the client, and only then streams the command to its replicas. A new replica does a full sync (an RDB snapshot) and then follows the stream; after a short disconnect it resumes from the primary's replication backlog (`repl-backlog-size`, 1 MB by default) with a partial resync (`PSYNC`), and falls back to a full sync if it was away longer than the backlog covers.",
        },
        {
          type: "code",
          label: "real output: a primary with one replica, and the replica's view",
          code: `primary> SET a 1
OK
primary> ROLE
1) "master"
2) (integer) 226
3) 1) 1) "172.19.0.3"
      2) "6379"
      3) "226"
primary> INFO replication
role:master
connected_slaves:1
slave0:ip=172.19.0.3,port=6379,state=online,offset=226,lag=1

replica> INFO replication
role:slave
master_link_status:up
slave_read_only:1
replica> SET b 2
READONLY You can't write against a read only replica.`,
        },
        {
          type: "warn",
          text: "Because the reply comes **before** replication, a primary that crashes right after acknowledging a write can lose it: the promoted replica never received it. No client error was ever shown. Plan for this window; do not hope it away.",
        },
        { type: "h", text: "WAIT: semi-synchronous writes" },
        {
          type: "p",
          text: "`WAIT numreplicas timeout_ms` blocks the calling client until that many replicas have acknowledged all previous writes of **this connection**, and returns how many did. It narrows the loss window for the writes you care about (a payment confirmation) without paying the cost on every write.",
        },
        {
          type: "code",
          label: "real output",
          code: `primary> SET a 1
OK
primary> WAIT 1 100
(integer) 1

# replica stopped, min-replicas-to-write 1, min-replicas-max-lag 10
primary> SET c 3
(error) NOREPLICAS Not enough good replicas to write.
primary> WAIT 1 100
(integer) 0`,
        },
        {
          type: "tip",
          text: "`WAIT` is not consensus. If it returns 0 the write is still applied on the primary, and an acknowledged-by-1-replica write can still be lost if a **different** replica is promoted. Redis 7.2 adds `WAITAOF` to wait for local and replica fsyncs. Redis offers best-effort, not linearizable, durability.",
        },
        { type: "h", text: "min-replicas-to-write: refuse unsafe writes" },
        {
          type: "code",
          label: "redis.conf",
          code: `min-replicas-to-write 1
min-replicas-max-lag 10
replica-serve-stale-data yes
replica-read-only yes
repl-backlog-size 64mb`,
        },
        {
          type: "p",
          text: "With these settings a primary that sees no healthy replica within 10 seconds **stops accepting writes** (`NOREPLICAS`, as captured above). This bounds the damage of a network partition: an isolated old primary cannot keep taking writes that will later be discarded. You trade availability for a smaller split-brain window.",
        },
        { type: "h", text: "Read replicas and stale reads" },
        {
          type: "p",
          text: "A replica can serve reads, but it is behind by the replication lag. A user who pays, then reloads the page and reads the balance from a replica can see the **old** value. Fixes, from cheap to strict: send read-your-writes traffic to the primary; return a **version token** with every write and only accept a replica read whose version is at least the token (otherwise fall back to the primary); or use `WAIT` after the write.",
        },
        { type: "h", text: "Sentinel and Cluster" },
        {
          type: "list",
          items: [
            "**Sentinel** is a set of (at least 3) monitor processes for a single primary with replicas. They agree the primary is down (`quorum` sentinels must report it as objectively down), elect one sentinel by majority to run the failover, promote the most up-to-date replica, and tell clients through the service name. It adds HA, not sharding: the whole dataset still fits on one node.",
            "**Redis Cluster** shards the keyspace across primaries (next lesson) and has its own built-in failover per shard, so you do not run Sentinel with it.",
            "Use Sentinel for one dataset on one primary with automatic failover. Use Cluster when data or throughput outgrows a node. Managed services (ElastiCache, Memorystore) hide this behind their own failover.",
          ],
        },
        {
          type: "code",
          label: "sentinel.conf (illustrative, three sentinels agree on quorum 2)",
          code: `sentinel monitor payments 10.0.0.10 6379 2
sentinel down-after-milliseconds payments 5000
sentinel failover-timeout payments 60000
sentinel parallel-syncs payments 1
sentinel auth-pass payments \${REDIS_PASSWORD}`,
        },
        {
          type: "p",
          text: "**Client discovery:** the client never hard-codes the primary. It asks the sentinels for the address of `payments`, connects, and re-asks when the connection fails or a `READONLY` error says it is now talking to a demoted node.",
        },
        {
          type: "code",
          label: "illustrative Go: go-redis v9 Sentinel client and a version token (not run)",
          code: `rdb := redis.NewFailoverClient(&redis.FailoverOptions{
	MasterName:    "payments",
	SentinelAddrs: []string{"s1:26379", "s2:26379", "s3:26379"},
	Password:      os.Getenv("REDIS_PASSWORD"),
	DialTimeout:   2 * time.Second,
	ReadTimeout:   500 * time.Millisecond,
})

func (s *Store) Write(ctx context.Context, id string, balance int64) (int64, error) {
	ver, err := s.script.Run(ctx, s.rdb, []string{"account:" + id}, balance).Int64()
	if err != nil {
		return 0, err
	}
	return ver, nil // hand the token to the caller / session
}

func (s *Store) Read(ctx context.Context, id string, token int64) (string, error) {
	ver, _ := s.replica.Get(ctx, "account:"+id+":version").Int64()
	if ver >= token {
		return s.replica.Get(ctx, "account:"+id+":balance").Result()
	}
	return s.rdb.Get(ctx, "account:"+id+":balance").Result()
}`,
        },
        { type: "h", text: "Split-brain and fencing" },
        {
          type: "p",
          text: "If a network partition isolates the old primary while Sentinel promotes a replica, two nodes accept writes until the partition heals; the old primary is then demoted and **its writes are discarded**. `min-replicas-to-write` limits this window, and your application should make writes **idempotent and replayable**: sequence numbers, a journal, or an outbox in the database, so after a failover you can detect and re-apply anything that vanished.",
        },
        {
          type: "warn",
          text: "Replicas inherit expiry from the primary, but do not expire keys on their own. A lagging replica can serve a key that has already expired on the primary (Redis 7 hides it from reads but the dataset is still behind). Never use a replica read to decide whether a lock or token is still valid.",
        },
      ],
      example: {
        title: "Asking a node for its role",
        code: `ROLE
EXISTS account:42`,
        notes: [
          "In the sandbox there is one standalone server, so `ROLE` reports `master`, replication offset 0 and no replicas. On a real replica it would report `slave` and the primary address.",
          "Health checks and Sentinel use the same information: `ROLE` and `INFO replication`.",
        ],
        output: `1) "master"
2) (integer) 0
3) (empty array)
(integer) 1`,
      },
      challenges: [
        {
          id: "read-the-role",
          title: "What role am I talking to?",
          task: "Print the full reply of the command that tells you whether this server is a primary or a replica, and what it replicates to or from.",
          starter: "PING",
          hints: ["The command is named after the answer: `ROLE`."],
          solution: "ROLE",
          explain: "`ROLE` is cheap and structured, so health checks and clients use it to refuse writes on a demoted node. For a primary it returns the replication offset and the list of replicas with their acknowledged offsets; the difference between the primary's offset and a replica's is the lag in bytes.",
          expected: `1) "master"
2) (integer) 0
3) (empty array)`,
        },
        {
          id: "versioned-write",
          title: "Compare-and-set with a version",
          task: "`account:42` has a `balance` and a `version` (7). Two services both read version 7 and want to write. Write a script that sets the balance **only if** the stored version equals the one you pass, increments the version, and returns 1 on success or 0 on conflict. Run it with version 7 and balance 90000, then again with the stale version 7 and balance 80000, then show the hash.",
          starter: `HSET account:42 balance 90000
HSET account:42 balance 80000
HGETALL account:42`,
          hints: [
            "The script needs the key (`KEYS[1]`), the expected version (`ARGV[1]`) and the new balance (`ARGV[2]`).",
            "`redis.call('HGET', KEYS[1], 'version') == ARGV[1]` compares two strings.",
            "On a match: `HSET` the balance, `HINCRBY` the version, `return 1`; otherwise `return 0`.",
          ],
          solution: `EVAL "if redis.call('HGET',KEYS[1],'version')==ARGV[1] then redis.call('HSET',KEYS[1],'balance',ARGV[2]) redis.call('HINCRBY',KEYS[1],'version',1) return 1 end return 0" 1 account:42 7 90000
EVAL "if redis.call('HGET',KEYS[1],'version')==ARGV[1] then redis.call('HSET',KEYS[1],'balance',ARGV[2]) redis.call('HINCRBY',KEYS[1],'version',1) return 1 end return 0" 1 account:42 7 80000
HGETALL account:42`,
          explain: "The starter is last-write-wins: the second write silently overwrites the first. The versioned script is optimistic concurrency control done server-side, atomically, and the new version doubles as the **token** you hand back for read-your-writes. After a failover, a mismatching version tells a retrying client that the world changed under it.",
          expected: `(integer) 1
(integer) 0
1) "balance"
2) "90000"
3) "version"
4) "8"`,
        },
        {
          id: "read-your-writes",
          title: "Choose replica or primary by token",
          task: "The sandbox models a lagging replica with keys: `replica:version:42` (8) and `replica:balance:42`, versus `primary:balance:42` (version 9). Write a script taking those keys plus a **token**, returning the replica balance when `replica:version:42` is at least the token, else the primary balance. Call it with token 8 and then token 9. (In production the two reads go to two connections; Lua is only used here to show the decision.)",
          starter: `GET replica:version:42
ECHO "TODO: pick replica or primary balance by token"`,
          hints: [
            "Pass three keys: replica version, replica balance, primary balance. The token is `ARGV[1]`.",
            "Compare numbers, not strings: `tonumber(redis.call('GET', KEYS[1])) >= tonumber(ARGV[1])`.",
          ],
          solution: `EVAL "if tonumber(redis.call('GET',KEYS[1])) >= tonumber(ARGV[1]) then return redis.call('GET',KEYS[2]) end return redis.call('GET',KEYS[3])" 3 replica:version:42 replica:balance:42 primary:balance:42 8
EVAL "if tonumber(redis.call('GET',KEYS[1])) >= tonumber(ARGV[1]) then return redis.call('GET',KEYS[2]) end return redis.call('GET',KEYS[3])" 3 replica:version:42 replica:balance:42 primary:balance:42 9`,
          explain: "A replica that has caught up to the caller's token is as good as the primary for that caller, so the read can be offloaded; a replica that has not is skipped. The token costs one integer per session and gives **read-your-writes** consistency without forcing every read to the primary. Always keep a fallback to the primary: a replica may lag arbitrarily or be down.",
          expected: `"1200"
"1500"`,
        },
        {
          id: "replay-after-failover",
          title: "Re-apply writes lost in a failover",
          task: "After a failover the new primary only has payments 1 to 5 (`seq:payments` = 5), but the application journal `journal:payments` shows it acknowledged payments up to 8. Write a script that takes the journal key, the payments hash, the seq key and the last acknowledged seq (8), copies every missing payment from the journal into `payments` with `HSETNX` so it is idempotent, then sets `seq:payments`. Run it twice. Verified with `HLEN`, the seq and two replayed amounts.",
          check: "verify",
          starter: `GET seq:payments
HGETALL payments`,
          verify: `HLEN payments
GET seq:payments
HMGET payments 6 8`,
          hints: [
            "Loop `for i = tonumber(redis.call('GET', KEYS[1])) + 1, tonumber(ARGV[1]) do ... end`.",
            "Inside the loop: `redis.call('HSETNX', KEYS[2], i, redis.call('HGET', KEYS[3], i))`.",
            "After the loop set the seq key to `ARGV[1]`. The second run has an empty loop, so it changes nothing.",
          ],
          solution: `EVAL "local n=0 for i=tonumber(redis.call('GET',KEYS[1]))+1,tonumber(ARGV[1]) do redis.call('HSETNX',KEYS[2],i,redis.call('HGET',KEYS[3],i)) n=n+1 end redis.call('SET',KEYS[1],ARGV[1]) return n" 3 seq:payments payments journal:payments 8
EVAL "local n=0 for i=tonumber(redis.call('GET',KEYS[1]))+1,tonumber(ARGV[1]) do redis.call('HSETNX',KEYS[2],i,redis.call('HGET',KEYS[3],i)) n=n+1 end redis.call('SET',KEYS[1],ARGV[1]) return n" 3 seq:payments payments journal:payments 8`,
          explain: "Acknowledged-but-lost writes are the real cost of asynchronous replication, so the application keeps its own record (journal, outbox table, Kafka log) of what it was told succeeded, numbers every write, and compares the sequence after a failover. `HSETNX` plus a moving sequence makes the repair safe to run twice, which matters because the repair job itself may be retried or interrupted.",
          expected: `(integer) 8
"8"
1) "999"
2) "610"`,
        },
      ],
      interview: [
        {
          q: "Can Redis lose acknowledged writes? When?",
          a: "Yes. Replication is asynchronous, so a primary can acknowledge a write and crash before any replica receives it; the promoted replica then lacks it. A partitioned old primary also accepts writes that are discarded when it rejoins. WAIT, min-replicas-to-write and an application-side journal reduce but do not eliminate it.",
        },
        {
          q: "How do Sentinel failovers work and what does the client need to do?",
          a: "Sentinels detect the primary as subjectively down, reach the quorum to flag it objectively down, elect a leader by majority, promote the best replica and reconfigure the others. Clients connect through the sentinels by service name (go-redis NewFailoverClient), re-resolve on connection errors or READONLY replies, and must retry idempotently because in-flight commands can fail.",
        },
        {
          q: "When do you pick Cluster over Sentinel?",
          a: "Sentinel gives failover for one primary, so capacity is bounded by one node's memory and single thread. Cluster shards data across primaries with built-in per-shard failover; choose it when the dataset or ops/sec outgrow a node, accepting the same-slot restriction on multi-key operations.",
        },
      ],
    },
    {
      id: "cluster-hash-slots",
      title: "Redis Cluster: hash slots & hash tags",
      summary: "16384 slots, CRC16, hash tags, CROSSSLOT, and designing keys so multi-key commands and scripts keep working.",
      minutes: 35,
      setup: `FLUSHDB
HSET cart:1 user 1 status open
HSET cart:1:items sku-1 2 sku-2 1
SET cart:1:coupon SAVE10
HSET {order:7}:items sku-1 2500 sku-2 1500
SET {order:7}:coupon 10
SET coupon:7 50`,
      theory: [
        {
          type: "p",
          text: "**Redis Cluster** shards one logical database across several primaries. The key space is divided into **16384 hash slots**; each primary owns a set of slot ranges, each primary has replicas, and clients send every command straight to the node that owns the key's slot. There is no proxy and no rebalancing at query time.",
        },
        { type: "h", text: "How a key finds its slot" },
        {
          type: "code",
          label: "the whole algorithm",
          code: `slot = CRC16(key) mod 16384

CRC16 = XMODEM variant: polynomial 0x1021, initial value 0, no reflection, no final xor

# only the part inside the first {...} is hashed, if that part is not empty
slot("{user:1}:cart")   = slot("user:1")
slot("{}x{y}")          = slot("{}x{y}")   # empty tag: whole key
slot("a{b}c{d}")        = slot("b")        # only the first {...}`,
        },
        {
          type: "p",
          text: "The rule for a **hash tag**: find the first `{`; find the first `}` after it; if there is at least one character between them, only that substring is hashed; otherwise the whole key is. You will implement exactly this in Lua.",
        },
        {
          type: "code",
          label: "real output from a 3-primary cluster (redis:7)",
          code: `127.0.0.1:6379> CLUSTER INFO
cluster_state:ok
cluster_slots_assigned:16384
cluster_known_nodes:3
cluster_size:3

127.0.0.1:6379> CLUSTER KEYSLOT foo
(integer) 12182
127.0.0.1:6379> CLUSTER KEYSLOT user:1
(integer) 10778
127.0.0.1:6379> CLUSTER KEYSLOT {user:1}:cart
(integer) 10778
127.0.0.1:6379> CLUSTER KEYSLOT {user:1}:orders
(integer) 10778
127.0.0.1:6379> CLUSTER KEYSLOT {}x{y}
(integer) 2166

127.0.0.1:6379> CLUSTER NODES   (slots column only)
master 0-5460
master 5461-10922
master 10923-16383`,
        },
        { type: "h", text: "What changes for your code" },
        {
          type: "p",
          text: "A command touching several keys works only if **all keys are in the same slot**. Otherwise the node answers `CROSSSLOT`. That includes `MGET`/`MSET`, `SUNION`, `ZUNIONSTORE`, `RENAME`, `SMOVE`, `MULTI/EXEC`, and every Lua script, whose `KEYS` must all share a slot (and a script must only touch keys it was given).",
        },
        {
          type: "code",
          label: "real output",
          code: `127.0.0.1:6379> SET foo 1
(error) MOVED 12182 172.19.0.4:6379

$ redis-cli -c SET foo 1        # -c follows redirects
OK

127.0.0.1:6379> MSET a 1 b 2
(error) CROSSSLOT Keys in request don't hash to the same slot

127.0.0.1:6379> MSET {u}:a 1 {u}:b 2
OK

127.0.0.1:6379> EVAL "return redis.call('GET','zzz')" 0
(error) ERR Script attempted to access a non local key in a cluster node script: ...`,
        },
        {
          type: "list",
          items: [
            "`MOVED slot host:port`: the slot lives elsewhere permanently. A cluster-aware client (go-redis `ClusterClient`) updates its slot map and retries by itself.",
            "`ASK`: the slot is being migrated; retry once on the target, without updating the map.",
            "`CROSSSLOT`: **your** key design is the bug. No client library can fix it.",
          ],
        },
        { type: "h", text: "Designing keys with hash tags" },
        {
          type: "p",
          text: "Put the entity id in braces on every key that must be used together: `{cart:1}`, `{cart:1}:items`, `{cart:1}:coupon`. They land in one slot, so a script or transaction over the whole cart is legal. The same trick that gives you atomicity also gives you a **hot slot**: everything for one tenant sits on one node, so tag by a high-cardinality id (cart, order, account), never by a low-cardinality or global one such as `{prod}` or `{tenant:1}` for a huge tenant.",
        },
        {
          type: "warn",
          text: "Two different tags can still land in the same slot by chance (16384 slots), and one tag always maps to one slot. So \"same tag\" is sufficient for co-location, not necessary. Compare **tags** in tests, and let the server be the final judge of CROSSSLOT.",
        },
        { type: "h", text: "Resharding, failover, limits" },
        {
          type: "list",
          items: [
            "Resharding moves slots between nodes online: `redis-cli --cluster reshard` or `rebalance` migrates keys slot by slot while clients get `ASK` redirections for keys already moved.",
            "Each primary has replicas; if a primary is unreachable for `cluster-node-timeout`, a replica is promoted by a majority of primaries. Writes can be lost on failover for the same asynchronous reason as before.",
            "Only database 0 exists (no `SELECT 5`), `KEYS`/`SCAN` run per node, and the cluster needs a majority of primaries reachable to serve.",
            "Run at least 3 primaries; with `cluster-require-full-coverage yes` (default) a single uncovered slot makes the whole cluster refuse queries.",
          ],
        },
        {
          type: "code",
          label: "illustrative Go: go-redis v9 ClusterClient and a same-slot transaction (not run)",
          code: `rdb := redis.NewClusterClient(&redis.ClusterOptions{
	Addrs:          []string{"n1:6379", "n2:6379", "n3:6379"},
	ReadOnly:       false,
	RouteByLatency: false,
	MaxRedirects:   3,
})

func cartKey(id int64, part string) string {
	return fmt.Sprintf("{cart:%d}:%s", id, part)
}

_, err := rdb.TxPipelined(ctx, func(p redis.Pipeliner) error {
	p.HSet(ctx, cartKey(id, "items"), "sku-1", 2)
	p.Set(ctx, cartKey(id, "coupon"), "SAVE10", 0)
	return nil
})`,
        },
        {
          type: "tip",
          text: "Migrating from standalone to Cluster? Audit every multi-key command and script first. Run your integration tests against a real 3-node cluster in CI (docker compose), because a standalone Redis will happily accept the cross-slot calls that Cluster rejects.",
        },
      ],
      example: {
        title: "Checking the first hash tag with Lua",
        code: `EVAL "local k=KEYS[1] local s=string.find(k,'{',1,true) local e=s and string.find(k,'}',s+1,true) return {s or 0, e or 0}" 1 {order:7}:items
EXISTS {order:7}:items {order:7}:coupon coupon:7`,
        notes: [
          "`string.find` with `true` as the fourth argument is a plain (non-pattern) search; the first `{` and the first `}` after it are the only positions the cluster rule looks at.",
          "Standalone Redis does not enforce slots at all; these keys are co-located only by naming discipline.",
        ],
        output: `1) (integer) 1
2) (integer) 9
(integer) 3`,
      },
      challenges: [
        {
          id: "colocate-cart",
          title: "Make a cart's keys share a slot",
          task: "`cart:1`, `cart:1:items` and `cart:1:coupon` hash to different slots, so a cart script would fail with CROSSSLOT in Cluster. Rename them to `{cart:1}`, `{cart:1}:items` and `{cart:1}:coupon` so they share a hash tag. Verified by checking the new names exist, the old ones are gone and the data moved.",
          check: "verify",
          starter: "RENAME cart:1 cart:one",
          verify: `EXISTS {cart:1} {cart:1}:items {cart:1}:coupon
EXISTS cart:1 cart:1:items cart:1:coupon
GET {cart:1}:coupon`,
          hints: [
            "`RENAME old new` moves a key of any type.",
            "Braces are just characters in the key name for `RENAME`, but they define the hash tag in Cluster.",
          ],
          solution: `RENAME cart:1 {cart:1}
RENAME cart:1:items {cart:1}:items
RENAME cart:1:coupon {cart:1}:coupon`,
          explain: "On a live cluster you cannot `RENAME` across slots (the old and new key hash differently, so `RENAME` itself returns CROSSSLOT). A real migration copies the data in the application with `DUMP`/`RESTORE` or read-and-write, then flips readers to the new names. Choosing tags up front is far cheaper.",
          expected: `(integer) 3
(integer) 0
"SAVE10"`,
        },
        {
          id: "extract-hash-tag",
          title: "Implement the hash-tag rule",
          task: "Write a script that returns, for each key passed in `ARGV`, the part of the key Redis Cluster actually hashes: the text between the first `{` and the first `}` after it when that text is not empty, otherwise the whole key. Run it on `{user:1}:cart`, `user:1:cart`, `{}x{y}`, `a{b}c{d}`, `{abc` and `{{x}}`.",
          starter: "EVAL \"local out={} for i,k in ipairs(ARGV) do out[i]=string.match(k,'{([^}]+)}') or k end return out\" 0 \"{user:1}:cart\" user:1:cart \"{}x{y}\" \"a{b}c{d}\" \"{abc\" \"{{x}}\"",
          hints: [
            "A naive pattern like `{([^}]+)}` finds the **first non-empty** brace pair; the cluster rule only looks at the **first** `{`.",
            "Use `string.find(k, '{', 1, true)` for the start and `string.find(k, '}', s+1, true)` for the end.",
            "The tag counts only when `e > s + 1` (at least one character inside); the result is `string.sub(k, s+1, e-1)`.",
          ],
          solution: "EVAL \"local function tag(k) local s=string.find(k,'{',1,true) if s then local e=string.find(k,'}',s+1,true) if e and e>s+1 then return string.sub(k,s+1,e-1) end end return k end local out={} for i,k in ipairs(ARGV) do out[i]=tag(k) end return out\" 0 \"{user:1}:cart\" user:1:cart \"{}x{y}\" \"a{b}c{d}\" \"{abc\" \"{{x}}\"",
          explain: "The tricky cases are `{}x{y}` (empty first pair, so the whole key is hashed, the later `{y}` is ignored) and `{{x}}` (the tag is `{x`, up to the first `}`). Getting this wrong in a key builder gives keys you believed co-located that are not.",
          expected: `1) "user:1"
2) "user:1:cart"
3) "{}x{y}"
4) "b"
5) "{abc"
6) "{x"`,
        },
        {
          id: "compute-slot",
          title: "Compute a key's hash slot",
          task: "Extend the tag rule to compute the real slot: `CRC16(tag) mod 16384`, using CRC16-XMODEM (polynomial 0x1021, start value 0, process each byte high bit first). Return the slots for `foo`, `user:1`, `{user:1}:cart`, `{user:1}:orders`, `{}x{y}` and `a{b}`. Expected values match a real cluster's `CLUSTER KEYSLOT`.",
          starter: `ECHO "TODO: crc16 over the hash tag, then mod 16384"
ECHO "known good: foo is slot 12182, user:1 and {user:1}:cart share slot 10778"`,
          hints: [
            "Redis Lua has the `bit` library: `bit.bxor`, `bit.lshift`, `bit.band`.",
            "For each byte: `crc = crc xor (byte << 8)`, then 8 times: if the top bit (`crc & 0x8000`) is set, `crc = (crc << 1) xor 0x1021`, else `crc = crc << 1`; mask with `0xFFFF` each round.",
            "Hash the **tag** (your previous function), not the whole key, then `% 16384`.",
          ],
          solution: "EVAL \"local function tag(k) local s=string.find(k,'{',1,true) if s then local e=string.find(k,'}',s+1,true) if e and e>s+1 then return string.sub(k,s+1,e-1) end end return k end local function crc16(s) local crc=0 for i=1,#s do crc=bit.bxor(crc,bit.lshift(string.byte(s,i),8)) for _=1,8 do if bit.band(crc,0x8000)~=0 then crc=bit.bxor(bit.lshift(crc,1),0x1021) else crc=bit.lshift(crc,1) end crc=bit.band(crc,0xFFFF) end end return crc end local out={} for i,k in ipairs(ARGV) do out[i]=crc16(tag(k))%16384 end return out\" 0 foo user:1 \"{user:1}:cart\" \"{user:1}:orders\" \"{}x{y}\" \"a{b}\"",
          explain: "The three `user:1` keys give the same number, which is the whole point of tags. The numbers equal what a real 3-node cluster reports (12182, 10778, 10778, 10778, 2166, 3300), so you now know the exact function that decides which shard owns your data, and can precompute where a hot key lives.",
          expected: `1) (integer) 12182
2) (integer) 10778
3) (integer) 10778
4) (integer) 10778
5) (integer) 2166
6) (integer) 3300`,
        },
        {
          id: "guarded-checkout",
          title: "A script that enforces same-slot keys",
          task: "`checkout` is a script over three keys: the items hash (line totals in cents), the coupon percent and the total key. Make it **refuse to run** the way Cluster would: if the tags of the keys differ, return the error `CROSSSLOT Keys in request do not hash to the same slot` (use `redis.error_reply`). Otherwise it stores `floor(sum * (100 - percent) / 100)` in the total key and returns it. Call it once with the three `{order:7}` keys, once with the untagged `coupon:7`, then read the total.",
          starter: `EVAL "local sum=0 for _,v in pairs(redis.call('HVALS',KEYS[1])) do sum=sum+tonumber(v) end local pct=tonumber(redis.call('GET',KEYS[2]) or '0') local total=math.floor(sum*(100-pct)/100) redis.call('SET',KEYS[3],total) return total" 3 {order:7}:items {order:7}:coupon {order:7}:total
EVAL "local sum=0 for _,v in pairs(redis.call('HVALS',KEYS[1])) do sum=sum+tonumber(v) end local pct=tonumber(redis.call('GET',KEYS[2]) or '0') local total=math.floor(sum*(100-pct)/100) redis.call('SET',KEYS[3],total) return total" 3 {order:7}:items coupon:7 {order:7}:total
GET {order:7}:total`,
          hints: [
            "Reuse the `tag` function from the earlier challenge and compare `tag(KEYS[i])` with `tag(KEYS[1])`.",
            "Put the guard **before** any write, and return `redis.error_reply('CROSSSLOT ...')`.",
            "The valid call computes 4000 * 90 / 100.",
          ],
          solution: `EVAL "local function tag(k) local s=string.find(k,'{',1,true) if s then local e=string.find(k,'}',s+1,true) if e and e>s+1 then return string.sub(k,s+1,e-1) end end return k end local t=tag(KEYS[1]) for i=2,#KEYS do if tag(KEYS[i])~=t then return redis.error_reply('CROSSSLOT Keys in request do not hash to the same slot') end end local sum=0 for _,v in pairs(redis.call('HVALS',KEYS[1])) do sum=sum+tonumber(v) end local pct=tonumber(redis.call('GET',KEYS[2]) or '0') local total=math.floor(sum*(100-pct)/100) redis.call('SET',KEYS[3],total) return total" 3 {order:7}:items {order:7}:coupon {order:7}:total
EVAL "local function tag(k) local s=string.find(k,'{',1,true) if s then local e=string.find(k,'}',s+1,true) if e and e>s+1 then return string.sub(k,s+1,e-1) end end return k end local t=tag(KEYS[1]) for i=2,#KEYS do if tag(KEYS[i])~=t then return redis.error_reply('CROSSSLOT Keys in request do not hash to the same slot') end end local sum=0 for _,v in pairs(redis.call('HVALS',KEYS[1])) do sum=sum+tonumber(v) end local pct=tonumber(redis.call('GET',KEYS[2]) or '0') local total=math.floor(sum*(100-pct)/100) redis.call('SET',KEYS[3],total) return total" 3 {order:7}:items coupon:7 {order:7}:total
GET {order:7}:total`,
          explain: "A real cluster rejects the second call before it runs; in a standalone test environment it would happily succeed and hide the bug until production. A guard like this (or running CI against a real cluster) catches it early. Note the guard compares tags; the final authority is the slot, which the server computes.",
          expected: `(integer) 3600
(error) CROSSSLOT Keys in request do not hash to the same slot
"3600"`,
        },
      ],
      interview: [
        {
          q: "How does Redis Cluster decide where a key lives, and what is a hash tag?",
          a: "slot = CRC16(key) mod 16384, and each primary owns ranges of slots. If the key contains a non-empty {...} section, only that part is hashed, so keys sharing a tag share a slot and can be used together in multi-key commands, transactions and Lua.",
        },
        {
          q: "Your MGET works on staging (single node) but returns CROSSSLOT in production Cluster. Fix?",
          a: "Redesign the keys so keys read together share a hash tag (user:{id}:profile and user:{id}:prefs), or issue per-slot commands or pipelines and merge client-side. Never wrap everything in one global tag, which creates a hot slot and defeats sharding. Add a cluster to CI.",
        },
        {
          q: "What is MOVED versus ASK and who handles them?",
          a: "MOVED means the slot permanently belongs to another node; the cluster client refreshes its slot map and retries. ASK means the slot is mid-migration; retry once on the target node with ASKING without updating the map. Cluster-aware clients like go-redis ClusterClient handle both within MaxRedirects.",
        },
      ],
    },
    {
      id: "memory-bigkeys",
      title: "Memory, encodings & big keys",
      summary: "Compact encodings, shrinking memory, finding and safely deleting big keys, and what happens at maxmemory.",
      minutes: 35,
      setup: `FLUSHDB
HSET hash:small name Asha city Pune
EVAL "for i=1,600 do redis.call('HSET',KEYS[1],'f'..i,i) end return 1" 1 hash:big
SADD set:ids 10 20 30
ZADD zset:small 1 a 2 b 3 c
EVAL "for i=1,700 do redis.call('ZADD',KEYS[1],i,'m'..i) end return 1" 1 zset:rank
EVAL "for i=1,1200 do redis.call('RPUSH',KEYS[1],'evt'..i) end return 1" 1 list:events
EVAL "for i=1,300 do redis.call('XADD',KEYS[1],i..'-0','n',i) end return 1" 1 stream:audit
SET str:int 12345
SET str:short hello
EVAL "redis.call('SET',KEYS[1],string.rep('x',60)) return 1" 1 str:long`,
      theory: [
        {
          type: "p",
          text: "Redis is limited by RAM, and memory is also what you pay for. The two skills that separate seniors here are knowing **how Redis stores small collections** and **finding and removing the few keys that hurt**.",
        },
        { type: "h", text: "Encodings: small things are stored compactly" },
        {
          type: "p",
          text: "Every value has an internal **encoding**, visible with `OBJECT ENCODING key`. Small collections use a flat, cache-friendly `listpack` (or `intset` for integer-only sets); when they grow past a configured size they convert to the general structure (`hashtable`, `skiplist`, `quicklist`). Conversion is automatic and one-way in practice: a collection that grew does not shrink back after you delete elements.",
        },
        {
          type: "code",
          label: "defaults of redis:7 (CONFIG GET, real)",
          code: `hash-max-listpack-entries 512
hash-max-listpack-value 64
zset-max-listpack-entries 128
zset-max-listpack-value 64
set-max-intset-entries 512
set-max-listpack-entries 128
list-max-listpack-size -2`,
        },
        {
          type: "list",
          items: [
            "**Strings**: `int` (a 64-bit integer), `embstr` (up to 44 bytes, one allocation), `raw` (longer).",
            "**Hash**: `listpack` up to 512 entries and values up to 64 bytes, then `hashtable`.",
            "**Sorted set**: `listpack` up to 128 members and 64-byte members, then `skiplist`.",
            "**Set**: `intset` for up to 512 integers, `listpack` for small non-integer sets in 7.2+, else `hashtable`.",
            "**List**: `quicklist` (a linked list of listpacks); small lists are a plain `listpack` from 7.2.",
          ],
        },
        { type: "h", text: "Memory optimisation that actually matters" },
        {
          type: "p",
          text: "Each top-level key costs roughly 50 to 100 bytes of overhead (dict entry, key string, object header, expiry). Millions of tiny keys are expensive; the same data packed into small hashes (buckets under the listpack limits) can be several times smaller. Measured with `MEMORY USAGE` on a real redis:7:",
        },
        {
          type: "code",
          label: "1000 counters as 1000 strings versus 11 small hashes of ~100 fields",
          code: `single:1 ... single:1000   (SET single:N N)       -> 56000 bytes total
bucket:0  ... bucket:10    (HSET bucket:N/100 N N) ->  6840 bytes total

127.0.0.1:6379> OBJECT ENCODING bucket:3
"listpack"
127.0.0.1:6379> OBJECT ENCODING hash:big       (600 fields)
"hashtable"
127.0.0.1:6379> MEMORY USAGE hash:big
(integer) 32304`,
        },
        {
          type: "list",
          items: [
            "Short, structured key names (`u:42:n`) help only when you have millions of keys, and cost readability, so measure first.",
            "Store numbers as numbers (`int` encoding) and use `HINCRBY`; avoid JSON blobs when you update single fields.",
            "Give everything transient a TTL; a missing TTL is the commonest memory leak.",
            "Prefer a bounded structure: `LTRIM` logs, `ZREMRANGEBYRANK` leaderboards, `XADD ... MAXLEN ~ 10000` streams.",
          ],
        },
        { type: "h", text: "Big keys and hot keys" },
        {
          type: "p",
          text: "A **big key** is a collection with hundreds of thousands of elements or a multi-megabyte value. Redis runs commands on one thread, so a big key causes latency spikes when read whole (`HGETALL`, `LRANGE 0 -1`), when deleted, when it expires, when it replicates, and (in Cluster) it makes one shard heavier than the rest. A **hot key** is one key getting a disproportionate share of traffic, which saturates a single core or shard no matter how many nodes you have.",
        },
        {
          type: "code",
          label: "real output: redis-cli --bigkeys and --memkeys on the same dataset",
          code: `$ redis-cli --bigkeys
Biggest   list found "list:events" has 1200 items
Biggest   hash found "hash:big" has 600 fields
Biggest string found "single:1000" has 4 bytes
12 hashs with 1600 fields (01.18% of keys, avg size 133.33)
1000 strings with 2893 bytes (98.72% of keys, avg size 2.89)

$ redis-cli --memkeys
Biggest   list found "list:events" has 9904 bytes
Biggest   hash found "hash:big" has 32304 bytes

$ redis-cli --hotkeys        # needs maxmemory-policy allkeys-lfu or volatile-lfu`,
        },
        {
          type: "tip",
          text: "`--bigkeys` and `--memkeys` use `SCAN`, so they are safe-ish on a live node but still add load: run them on a replica, off-peak. For one suspect key, `MEMORY USAGE key SAMPLES 0` is exact. Fix hot keys by caching in the app process, splitting the key (`counter:{n}` shards summed on read) or replicating reads.",
        },
        { type: "h", text: "Deleting big keys safely" },
        {
          type: "p",
          text: "`DEL` frees memory in the main thread, so deleting a 10-million-member set freezes Redis for seconds. `UNLINK` removes the key from the keyspace immediately and frees the memory in a **background thread**. For huge collections you cannot hold at all, delete in small chunks so other clients keep running.",
        },
        {
          type: "code",
          label: "illustrative Go: chunked HSCAN deletion plus UNLINK (not run)",
          code: `func purgeHash(ctx context.Context, rdb *redis.Client, key string) error {
	var cursor uint64
	for {
		fields, next, err := rdb.HScan(ctx, key, cursor, "*", 500).Result()
		if err != nil {
			return err
		}
		names := make([]string, 0, len(fields)/2)
		for i := 0; i < len(fields); i += 2 {
			names = append(names, fields[i])
		}
		if len(names) > 0 {
			if err := rdb.HDel(ctx, key, names...).Err(); err != nil {
				return err
			}
		}
		if next == 0 {
			return nil
		}
		cursor = next
		time.Sleep(5 * time.Millisecond)
	}
}`,
        },
        {
          type: "list",
          items: [
            "Hash: `HSCAN` then `HDEL` in chunks. Set: `SSCAN` then `SREM`. List: `LTRIM key 0 -N` repeatedly. Sorted set: `ZREMRANGEBYRANK key 0 N-1`.",
            "When a collection becomes empty Redis deletes the key automatically.",
            "Set `lazyfree-lazy-expire yes`, `lazyfree-lazy-eviction yes` and `lazyfree-lazy-user-del yes` so expiry, eviction and `DEL` free memory in the background too.",
          ],
        },
        { type: "h", text: "maxmemory and eviction" },
        {
          type: "p",
          text: "`maxmemory` caps the dataset. When it is reached, `maxmemory-policy` decides what happens. The default **`noeviction`** rejects writes, which is correct for a datastore and a nasty surprise for an app that assumed a cache.",
        },
        {
          type: "code",
          label: "real output (maxmemory 2mb, noeviction)",
          code: `127.0.0.1:6379> SET new v
(error) OOM command not allowed when used memory > 'maxmemory'.

127.0.0.1:6379> CONFIG SET maxmemory-policy allkeys-lru
OK
127.0.0.1:6379> SET new v
OK
127.0.0.1:6379> INFO stats
evicted_keys:97256`,
        },
        {
          type: "list",
          items: [
            "`allkeys-lru` / `allkeys-lfu`: evict any key; right for a pure cache.",
            "`volatile-lru` / `volatile-lfu` / `volatile-ttl`: evict only keys **with a TTL**. A mixed instance (cache plus data) can use this to protect keys without TTL, but if every key is persistent it behaves like `noeviction`.",
            "`allkeys-random`, `volatile-random`: rarely what you want.",
            "Watch `used_memory`, `used_memory_rss` and `mem_fragmentation_ratio` (RSS divided by used memory; well above 1.5 means fragmentation, below 1 means swapping). Alert at about 80 to 85 percent of `maxmemory`, leaving room for fork copy-on-write and replica buffers.",
          ],
        },
      ],
      example: {
        title: "Small versus big hash",
        code: `OBJECT ENCODING hash:small
OBJECT ENCODING hash:big
HLEN hash:big
EVAL "return redis.call('MEMORY','USAGE',KEYS[1]) > 10000" 1 hash:big`,
        notes: [
          "`hash:big` has 600 fields, past the 512-entry limit, so it is a `hashtable`; `hash:small` is a compact `listpack`.",
          "Exact `MEMORY USAGE` numbers differ between versions and platforms, so tests assert a range, as in the last line.",
        ],
        output: `"listpack"
"hashtable"
(integer) 600
(integer) 1`,
      },
      challenges: [
        {
          id: "read-encodings",
          title: "Read the encodings",
          task: "Print `OBJECT ENCODING` for these keys, in this order: `str:int`, `str:short`, `str:long`, `set:ids`, `zset:small`, `zset:rank`.",
          starter: `OBJECT ENCODING str:int
ECHO "TODO: the other five keys"`,
          hints: [
            "One `OBJECT ENCODING key` line per key, in the order of the task.",
          ],
          solution: `OBJECT ENCODING str:int
OBJECT ENCODING str:short
OBJECT ENCODING str:long
OBJECT ENCODING set:ids
OBJECT ENCODING zset:small
OBJECT ENCODING zset:rank`,
          explain: "`12345` is stored as a real integer (`int`), `hello` fits the single-allocation `embstr` form, a 60-byte string is `raw` (the limit is 44 bytes), a set of small integers is an `intset`, 3 members is a `listpack` sorted set, and 700 members exceeds the 128-member limit so `zset:rank` is a `skiplist`.",
          expected: `"int"
"embstr"
"raw"
"intset"
"listpack"
"skiplist"`,
        },
        {
          id: "force-conversion",
          title: "Push a sorted set past the listpack limit",
          task: "`zset:small` is a listpack. Add one member whose name is 65 characters long (the limit is 64 bytes) and then remove that member again. Verified by reading its encoding and size: it has **not** converted back.",
          check: "verify",
          starter: "ZADD zset:small 4 d",
          verify: `OBJECT ENCODING zset:small
ZCARD zset:small`,
          hints: [
            "Building a 65-character name in Lua is easier than typing it: `string.rep('x', 65)`.",
            "Use a script with a `local m = string.rep('x', 65)`, then `ZADD` it and `ZREM` it.",
          ],
          solution: "EVAL \"local m=string.rep('x',65) redis.call('ZADD',KEYS[1],4,m) redis.call('ZREM',KEYS[1],m) return 1\" 1 zset:small",
          explain: "One long member is enough to switch the encoding from `listpack` to `skiplist`, and removing it does not switch it back. This is why a single odd value in a collection that is otherwise tiny can balloon memory across millions of keys: measure encodings in production data, not just the typical case.",
          expected: `"skiplist"
(integer) 3`,
        },
        {
          id: "find-big-keys",
          title: "Find the big keys with SCAN",
          task: "Write a script that scans the keyspace and returns the **sorted** list of `key=count` for every key holding **more than 500** elements, using the right length command per type: `HLEN` for hash, `LLEN` for list, `SCARD` for set, `ZCARD` for zset, `XLEN` for stream, `STRLEN` for string.",
          starter: `SCAN 0 COUNT 100
ECHO "TODO: loop SCAN, TYPE each key, count its elements, keep counts over 500"`,
          hints: [
            "`redis.call('TYPE', key)` returns a status reply table, so read `.ok` to get the type name.",
            "Use a lookup table such as `{hash='HLEN', list='LLEN', set='SCARD', zset='ZCARD', stream='XLEN', string='STRLEN'}`.",
            "Collect `k..'='..n` strings and `table.sort` them before returning.",
          ],
          solution: "EVAL \"local len={hash='HLEN',list='LLEN',set='SCARD',zset='ZCARD',stream='XLEN',string='STRLEN'} local out={} local cur='0' repeat local r=redis.call('SCAN',cur,'COUNT',100) cur=r[1] for _,k in ipairs(r[2]) do local n=redis.call(len[redis.call('TYPE',k).ok],k) if n>500 then out[#out+1]=k..'='..n end end until cur=='0' table.sort(out) return out\" 0",
          explain: "Only the three collections above 500 elements are reported (`stream:audit` has 300 and the 60-byte string is far below). The script is a miniature of `redis-cli --bigkeys`: use `SCAN` (never `KEYS`), O(1) length commands, and a threshold. In production, run it from the client in small `COUNT` batches rather than as one blocking script.",
          expected: `1) "hash:big=600"
2) "list:events=1200"
3) "zset:rank=700"`,
        },
        {
          id: "chunked-delete",
          title: "Retire big keys without blocking",
          task: "Remove `hash:big` with the non-blocking delete. Then empty the 700-member sorted set `zset:rank` in **chunks of 250 members** from the lowest rank, using only `ZREMRANGEBYRANK`, and finally show whether the key still exists.",
          starter: `DEL hash:big
DEL zset:rank`,
          hints: [
            "The non-blocking delete is `UNLINK`.",
            "`ZREMRANGEBYRANK key 0 249` removes the 250 lowest members and replies with how many it removed.",
            "700 members need three chunks (250, 250, 200). Finish with `EXISTS zset:rank`.",
          ],
          solution: `UNLINK hash:big
ZREMRANGEBYRANK zset:rank 0 249
ZREMRANGEBYRANK zset:rank 0 249
ZREMRANGEBYRANK zset:rank 0 249
EXISTS zset:rank`,
          explain: "`UNLINK` returns immediately and reclaims memory in the background. The sorted set is removed in bounded steps (in an application you would pause or yield between chunks), and the key disappears on its own when the last member goes, so no final `DEL` is needed. The 200 in the third reply shows the last chunk is smaller.",
          expected: `(integer) 1
(integer) 250
(integer) 250
(integer) 200
(integer) 0`,
        },
      ],
      interview: [
        {
          q: "A Redis instance has latency spikes every few minutes. How do you look for big keys?",
          a: "Check SLOWLOG and LATENCY for slow commands, then run redis-cli --bigkeys / --memkeys (SCAN based) against a replica, and MEMORY USAGE on suspects. Typical culprits are HGETALL/SMEMBERS/LRANGE on huge keys, DEL of a big key, or mass expiry. Fix by paginating, UNLINK, lazyfree settings and splitting the key.",
        },
        {
          q: "DEL versus UNLINK?",
          a: "DEL frees memory synchronously on the main thread, so a huge value blocks every client. UNLINK unlinks the key immediately and frees memory in a background thread, so the command returns in O(1) for the caller. Use UNLINK for anything possibly large; also enable lazyfree-lazy-user-del.",
        },
        {
          q: "How would you cut the memory of 50 million small counters?",
          a: "Measure, then pack counters into hashes bucketed by id (id/100 as the key, id as the field) so each bucket stays a listpack under hash-max-listpack-entries, which removes the per-key overhead (several times smaller in practice). Add TTLs, use integer values, and set a maxmemory policy that matches whether the instance is a cache.",
        },
      ],
    },
    {
      id: "client-ops",
      title: "Go clients & running Redis in production",
      summary: "go-redis timeouts, retries, pipelines, SLOWLOG and monitoring, security, and a production-readiness review.",
      minutes: 40,
      setup: `FLUSHDB
SET config:fees v3
SET cache:rates:usd-inr 83.20 EX 300
SET cache:fees:v2 old
SET cache:legacy:profile stale
SET tmp 1
SET lastrun 2025-01-01
EVAL "for i=1,150 do redis.call('RPUSH',KEYS[1],'payout-'..i) end return 1" 1 queue:payouts
HSET payout:1001 status pending amount 5000`,
      theory: [
        {
          type: "p",
          text: "Most production Redis incidents are not Redis bugs: they are a client with no timeout, a retry storm, a slow command, an open port or an unmonitored memory graph. This lesson covers the client side in Go and then the operational checklist.",
        },
        { type: "h", text: "go-redis v9: a production client" },
        {
          type: "code",
          label: "illustrative Go: explicit options instead of defaults (not run)",
          code: `rdb := redis.NewClient(&redis.Options{
	Addr:            "redis.internal:6379",
	Username:        "payments-api",
	Password:        os.Getenv("REDIS_PASSWORD"),
	DB:              0,
	PoolSize:        10 * runtime.GOMAXPROCS(0),
	MinIdleConns:    4,
	PoolTimeout:     500 * time.Millisecond,
	DialTimeout:     2 * time.Second,
	ReadTimeout:     300 * time.Millisecond,
	WriteTimeout:    300 * time.Millisecond,
	ConnMaxLifetime: 30 * time.Minute,
	MaxRetries:      3,
	MinRetryBackoff: 8 * time.Millisecond,
	MaxRetryBackoff: 512 * time.Millisecond,
})`,
        },
        {
          type: "list",
          items: [
            "**Pool size** bounds concurrent connections per process; `PoolTimeout` is how long a goroutine waits for one. Total connections = pods x `PoolSize`, so check it against the server's `maxclients` (10000 by default).",
            "**Timeouts**: never leave them unbounded. A Redis call on a hot path should fail in hundreds of milliseconds, not hang the request. Pass a request-scoped `context.WithTimeout` so cancellation also reaches the Redis call.",
            "**Retries**: `MaxRetries` retries on network errors and some server errors with exponential backoff (go-redis adds jitter). Only retry **idempotent** commands blindly: a retried `INCR` after a timeout may increment twice, because the first attempt might have succeeded.",
            "**Circuit breaking**: if Redis is a cache, treat errors as a miss and fall back to the database; if it is a dependency of money movement, fail fast with a clear error.",
          ],
        },
        {
          type: "code",
          label: "illustrative Go: redis.Nil, pipelines and transactions (not run)",
          code: `val, err := rdb.Get(ctx, "cache:rates:usd-inr").Result()
switch {
case errors.Is(err, redis.Nil):
	val, err = loadFromDB(ctx)
case err != nil:
	return "", fmt.Errorf("redis get: %w", err)
}

cmds, err := rdb.Pipelined(ctx, func(p redis.Pipeliner) error {
	for _, id := range ids {
		p.Get(ctx, "payout:"+id)
	}
	return nil
})
if err != nil && !errors.Is(err, redis.Nil) {
	return err
}

_, err = rdb.TxPipelined(ctx, func(p redis.Pipeliner) error {
	p.IncrBy(ctx, "balance:42", 500)
	p.XAdd(ctx, &redis.XAddArgs{Stream: "ledger:42", Values: map[string]any{"type": "credit", "amount": 500}})
	return nil
})`,
        },
        {
          type: "p",
          text: "A **pipeline** sends many commands in one round trip but does not make them atomic; `TxPipelined` wraps them in `MULTI/EXEC` (atomic, but no rollback if one command errors at runtime). For read-then-write logic use a Lua script or `Watch` for optimistic locking. `redis.Nil` is not a failure: it means the key is absent, so always branch on it explicitly.",
        },
        {
          type: "code",
          label: "illustrative Go: Pub/Sub that survives reconnects (not run)",
          code: `sub := rdb.Subscribe(ctx, "events:payments")
defer sub.Close()
ch := sub.Channel(redis.WithChannelHealthCheckInterval(10*time.Second))
for msg := range ch {
	handle(msg.Payload)
}`,
        },
        {
          type: "p",
          text: "go-redis re-subscribes automatically after a reconnect, but Pub/Sub is **at-most-once**: messages sent while you were disconnected are gone. Use Streams with consumer groups when you cannot lose events.",
        },
        { type: "h", text: "Finding slowness: SLOWLOG and LATENCY" },
        {
          type: "code",
          label: "real output (slowlog-log-slower-than set to 0 for the demo)",
          code: `127.0.0.1:6379> SLOWLOG GET 1
1) 1) (integer) 1
   2) (integer) 1797577801      (unix time)
   3) (integer) 50              (microseconds)
   4) 1) "HGETALL"
      2) "hash:big"
   5) "127.0.0.1:35650"
127.0.0.1:6379> SLOWLOG RESET
OK`,
        },
        {
          type: "list",
          items: [
            "`slowlog-log-slower-than 10000` (10 ms, in microseconds) and `slowlog-max-len 128` are the defaults. Time covers **execution only**, not queueing, so also graph client-side latency.",
            "`LATENCY LATEST`, `LATENCY DOCTOR` and `latency-monitor-threshold 100` capture fork, AOF fsync and expiry stalls.",
            "`redis-cli --latency` and `--intrinsic-latency 5` separate Redis from host or network problems.",
          ],
        },
        { type: "h", text: "What to watch in INFO" },
        {
          type: "list",
          items: [
            "`INFO clients`: `connected_clients`, `blocked_clients`, `rejected_connections` (hit `maxclients`).",
            "`INFO memory`: `used_memory`, `maxmemory`, `mem_fragmentation_ratio`; `INFO stats`: `evicted_keys`, `expired_keys`, `keyspace_hits` / `keyspace_misses` (hit ratio), `instantaneous_ops_per_sec`, `latest_fork_usec`.",
            "`INFO persistence`: `rdb_last_bgsave_status`, `aof_last_write_status`, `aof_delayed_fsync`; `INFO replication`: `master_link_status`, lag, `connected_slaves`; `INFO commandstats` for per-command cost.",
          ],
        },
        { type: "h", text: "Connection and buffer limits" },
        {
          type: "code",
          label: "redis.conf",
          code: `timeout 300
tcp-keepalive 60
maxclients 10000
client-output-buffer-limit normal 0 0 0
client-output-buffer-limit replica 256mb 64mb 60
client-output-buffer-limit pubsub 32mb 8mb 60
slowlog-log-slower-than 10000
latency-monitor-threshold 100`,
        },
        {
          type: "p",
          text: "`timeout` closes idle clients (0 disables it, so leaked connections pile up). A slow consumer, such as a stuck Pub/Sub subscriber or a replica that cannot keep up, makes Redis buffer its output in memory; the `client-output-buffer-limit` classes disconnect it before it takes the server down.",
        },
        { type: "h", text: "Security" },
        {
          type: "list",
          items: [
            "**Never expose 6379** to the internet or a flat network. Bind to private interfaces (`bind 10.0.0.5`), keep `protected-mode yes`, and firewall by security group.",
            "Do not use the unauthenticated `default` user in production: set `requirepass` or, better, **ACL users** with least privilege per service. Rename or disable `FLUSHALL`, `CONFIG`, `DEBUG`, `KEYS` for app users.",
            "Use **TLS** (`tls-port 6379`, `port 0`, certificates, `tls-auth-clients yes`) across networks, and in go-redis set `TLSConfig`.",
            "Keep passwords in a secret store, never in the repository or image.",
          ],
        },
        {
          type: "code",
          label: "real output: an ACL user limited to app:* keys",
          code: `ACL SETUSER app on >s3cret ~app:* +get +set +incr

$ redis-cli --user app --pass s3cret SET other:k 1
(error) NOPERM No permissions to access a key
$ redis-cli --user app --pass s3cret SET app:k 1
OK
$ redis-cli --user app --pass s3cret FLUSHDB
(error) NOPERM User app has no permissions to run the 'flushdb' command

# with requirepass set
$ redis-cli PING
(error) NOAUTH Authentication required.`,
        },
        {
          type: "tip",
          text: "Monitoring checklist: instance up and `ROLE` as expected, replication link up and lag small, memory under 80 to 85 percent of maxmemory, evictions at 0 for a datastore, rejected connections at 0, slow commands count, persistence status ok, last successful backup age, fork time, hit ratio, and client-side p99 latency and error rate. Page on symptoms (latency, errors, memory), not on every counter.",
        },
      ],
      example: {
        title: "Asking Redis which arguments are keys",
        code: `COMMAND GETKEYS SET user:1 value
COMMAND GETKEYS ZUNIONSTORE dest 2 zset:a zset:b
TYPE queue:payouts
LLEN queue:payouts`,
        notes: [
          "`COMMAND GETKEYS` is what cluster clients, proxies and key-based ACLs use to find the keys of any command, including ones with variable arguments.",
        ],
        output: `1) "user:1"
1) "dest"
2) "zset:a"
3) "zset:b"
list
(integer) 150`,
      },
      challenges: [
        {
          id: "command-keys",
          title: "Which arguments are keys?",
          task: "Use `COMMAND GETKEYS` to list the keys of: `MSET a 1 b 2`, `EVAL \"return 1\" 2 x y a1 a2` (script with two keys), and `ZUNIONSTORE out 2 z1 z2`, in that order.",
          starter: `COMMAND GETKEYS MSET a 1 b 2
ECHO "TODO: the EVAL and ZUNIONSTORE cases"`,
          hints: [
            "`COMMAND GETKEYS` is followed by the complete command you want analysed.",
            "For `EVAL script numkeys key... arg...`, only the next `numkeys` words are keys.",
          ],
          solution: `COMMAND GETKEYS MSET a 1 b 2
COMMAND GETKEYS EVAL "return 1" 2 x y a1 a2
COMMAND GETKEYS ZUNIONSTORE out 2 z1 z2`,
          explain: "`MSET` keys are every other argument, `EVAL` declares its keys with a count, and `ZUNIONSTORE` has a destination plus a counted list of sources. Cluster clients rely on this metadata to route; it is also why scripts must declare every key in `KEYS` rather than build key names inside the script.",
          expected: `1) "a"
2) "b"
1) "x"
2) "y"
1) "out"
2) "z1"
3) "z2"`,
        },
        {
          id: "name-connection",
          title: "Name your connection",
          task: "When `CLIENT LIST` shows 400 anonymous connections nobody can tell which service leaks them. Name this connection `payments-api` and read the name back. The starter tries a name with a space, which Redis rejects.",
          starter: `CLIENT SETNAME "payments api"
CLIENT GETNAME`,
          hints: [
            "Connection names cannot contain spaces, so use a dash.",
            "Set it, then `CLIENT GETNAME`.",
          ],
          solution: `CLIENT SETNAME payments-api
CLIENT GETNAME`,
          explain: "A connection name appears in `CLIENT LIST` and in the SLOWLOG, so you can tie a leak or a slow command to a service. In go-redis set it once per connection with the `OnConnect` hook (or `ClientName` in the options).",
          expected: `OK
"payments-api"`,
        },
        {
          id: "health-check",
          title: "A one-script health check",
          task: "Write one Lua script for a readiness probe. It takes the queue key and a maximum depth, and returns four strings in this order: `ping=<reply of PING>`, `role=<role from INFO replication>`, `queue_depth=<LLEN>` and `status=OK` or `status=DEGRADED` (degraded if the depth is **over** the maximum or the role is not `master`). Call it with `queue:payouts` and a maximum of 100, then 500.",
          starter: `PING
ECHO "TODO: build the probe script and call it with max depth 100, then 500"`,
          hints: [
            "`redis.call('INFO', 'replication')` returns text; `string.match(info, 'role:(%a+)')` extracts the role.",
            "`redis.call('PING')` returns a status table; read its `.ok` field.",
            "Build the result as `{'ping='..p, 'role='..role, 'queue_depth='..depth, 'status='..status}`.",
          ],
          solution: `EVAL "local info=redis.call('INFO','replication') local role=string.match(info,'role:(%a+)') local depth=redis.call('LLEN',KEYS[1]) local status='OK' if role~='master' or depth>tonumber(ARGV[1]) then status='DEGRADED' end return {'ping='..redis.call('PING').ok,'role='..role,'queue_depth='..depth,'status='..status}" 1 queue:payouts 100
EVAL "local info=redis.call('INFO','replication') local role=string.match(info,'role:(%a+)') local depth=redis.call('LLEN',KEYS[1]) local status='OK' if role~='master' or depth>tonumber(ARGV[1]) then status='DEGRADED' end return {'ping='..redis.call('PING').ok,'role='..role,'queue_depth='..depth,'status='..status}" 1 queue:payouts 500`,
          explain: "A useful probe checks **business** health (queue depth), not only that the port answers, and it takes its threshold as an argument so the same script serves every environment. Keep probes cheap and read-only; a probe that scans the keyspace can itself take Redis down.",
          expected: `1) "ping=PONG"
2) "role=master"
3) "queue_depth=150"
4) "status=DEGRADED"
1) "ping=PONG"
2) "role=master"
3) "queue_depth=150"
4) "status=OK"`,
        },
        {
          id: "readiness-review",
          title: "Production readiness review of the keyspace",
          task: "Review this database against three rules and return one sorted list of violations as `rule:key`. Rule `no-ttl`: a key starting with `cache:` has no expiry. Rule `big`: a list, hash, set or sorted set has **more than 100** elements. Rule `no-namespace`: the key name contains no `:`. Use `SCAN`, `TYPE`, `TTL` and the length commands from the previous lesson.",
          starter: `SCAN 0 COUNT 100
ECHO "TODO: apply the three rules while scanning, collect rule:key, sort"`,
          hints: [
            "Check `string.sub(k, 1, 6) == 'cache:'` and `redis.call('TTL', k) == -1` for the first rule.",
            "A lookup table of `{hash='HLEN', list='LLEN', set='SCARD', zset='ZCARD'}` gives the size; keys of other types have no entry, so test for `nil`.",
            "`not string.find(k, ':', 1, true)` detects a missing namespace. Sort before returning.",
          ],
          solution: "EVAL \"local len={hash='HLEN',list='LLEN',set='SCARD',zset='ZCARD'} local out={} local cur='0' repeat local r=redis.call('SCAN',cur,'COUNT',100) cur=r[1] for _,k in ipairs(r[2]) do if string.sub(k,1,6)=='cache:' and redis.call('TTL',k)==-1 then out[#out+1]='no-ttl:'..k end local cmd=len[redis.call('TYPE',k).ok] if cmd and redis.call(cmd,k)>100 then out[#out+1]='big:'..k end if not string.find(k,':',1,true) then out[#out+1]='no-namespace:'..k end end until cur=='0' table.sort(out) return out\" 0",
          explain: "This is a real review in miniature: every cache key must expire, no unbounded collections, and every key must be namespaced so ACL key patterns (`~payments:*`), eviction analysis and ownership make sense. Turn such a script into a scheduled job against a replica and alert when it returns anything.",
          expected: `1) "big:queue:payouts"
2) "no-namespace:lastrun"
3) "no-namespace:tmp"
4) "no-ttl:cache:fees:v2"
5) "no-ttl:cache:legacy:profile"`,
        },
      ],
      interview: [
        {
          q: "Which go-redis settings do you always set explicitly, and why?",
          a: "Dial, read and write timeouts (defaults can let a hung node stall requests), PoolSize and PoolTimeout (bound connections per pod against maxclients), MaxRetries with backoff, and a request context with a deadline. Also credentials and TLS, and a client name for observability.",
        },
        {
          q: "A timeout fired on INCR. Is it safe to retry?",
          a: "Not blindly. The command may have executed before the reply was lost, so a retry can count twice. Make it idempotent (SET NX on a request id, or a Lua script that dedupes by id) or accept the risk only for counters where small error is fine.",
        },
        {
          q: "Redis memory is climbing and latency has spikes. What is your first 15 minutes?",
          a: "INFO memory/stats/clients and SLOWLOG/LATENCY to see the symptom; check evicted_keys and fragmentation; run --bigkeys on a replica and a TTL audit by SCAN; look for client-output-buffer growth (pubsub, replicas) and blocked clients; then fix the cause (TTLs, big keys, limits), not just add RAM.",
        },
      ],
    },
  ],
};

export default level;
