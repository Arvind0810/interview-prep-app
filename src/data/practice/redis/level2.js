// Redis · Level 2 — Data structures. Schema: see src/data/practice/index.js.
// Runnable Redis code has no comment lines (redis-cli would run `#` as a command) and one command per line.
const level = {
  lessons: [
    {
      id: "sorted-sets",
      title: "Sorted sets",
      summary: "Members ranked by a score: leaderboards, top-N, time windows, tie-breaks and combining rankings.",
      minutes: 30,
      setup: `FLUSHDB
ZADD leaderboard 1500 asha 1200 ravi 1800 meera 900 kiran 1200 dev
ZADD events:login 1700000000 u1 1700000060 u2 1700000120 u3 1700000300 u4 1700000600 u5
ZADD scores:math 80 asha 90 ravi 70 meera
ZADD scores:science 60 asha 75 ravi 95 meera`,
      theory: [
        { type: "p", text: "A **sorted set** (zset) is a set of unique members where each member has a numeric **score**, and the set is always ordered by score. Lookups by member, by rank and by score range are all O(log N), so it is Redis's answer to leaderboards, priority queues, rate-limit windows, time-ordered indexes and schedulers." },
        { type: "code", label: "sorted-set cheat-sheet", code: `ZADD key [NX|XX] [GT|LT] [CH] score member [score member ...]
ZSCORE key member               -- the score
ZRANK key member                -- 0-based rank, lowest score first
ZREVRANK key member             -- 0-based rank, highest score first
ZINCRBY key delta member        -- atomic score change
ZRANGE key start stop [REV] [WITHSCORES]       -- by rank
ZRANGE key min max BYSCORE [REV] [LIMIT off n] -- by score
ZCOUNT key min max              -- members in a score range
ZCARD key                       -- size
ZREM key member [member ...]
ZREMRANGEBYSCORE key min max    -- delete a score range
ZUNIONSTORE dest n k1 k2 [WEIGHTS w1 w2] [AGGREGATE SUM|MIN|MAX]
ZINTERSTORE dest n k1 k2 ...` },
        { type: "h", text: "ZADD flags" },
        { type: "list", items: [
            "`NX` only adds new members, `XX` only updates existing ones.",
            "`GT` / `LT` only update when the new score is greater / lower than the current one. \"Keep the best score\" is one command.",
            "`CH` makes the reply count **changed** members (added or updated); by default it counts only new ones.",
          ] },
        { type: "h", text: "Ranges, ranks and exclusive bounds" },
        { type: "p", text: "Rank ranges (`ZRANGE key 0 9`) take inclusive indexes; add `REV` to count from the highest score. Score ranges use `BYSCORE`; a bound can be `-inf`, `+inf`, or exclusive with a leading parenthesis: `(1700000200` means strictly greater than. `LIMIT offset count` pages through the result. Older code uses `ZREVRANGE` and `ZRANGEBYSCORE`; they still work, `ZRANGE` with options is the modern unified form." },
        { type: "h", text: "Time windows" },
        { type: "p", text: "Use a timestamp as the score and a sorted set becomes a time-ordered index: `ZCOUNT key since now` counts recent events, and `ZREMRANGEBYSCORE key -inf cutoff` expires old ones. This is the core of a sliding-window rate limiter, which you will build later in this track." },
        { type: "h", text: "Ties and tie-breaking" },
        { type: "p", text: "Equal scores are ordered by member name, byte by byte, which is rarely the order you want. To rank \"earlier achiever wins\", encode the tie-breaker into the score: `score = points * 10^10 + (10^10 - timestamp)`. Points dominate, and for equal points the earlier timestamp yields the larger score. Scores are 64-bit doubles that are exact for integers up to 2^53 (about 9 * 10^15), so keep the encoded value below that." },
        { type: "h", text: "Combining sets" },
        { type: "p", text: "`ZUNIONSTORE` and `ZINTERSTORE` merge sorted sets into a new key, summing scores by default. `WEIGHTS` multiplies each input first, so a final ranking of `1 * math + 2 * science` is a single command." },
        { type: "warn", text: "`ZRANGE key 0 -1` on a big zset is O(N) like any full read. Page with `LIMIT` or small rank ranges, and use `ZSCAN` to walk huge sets. Also remember scores are doubles: money should be stored as integer paise, not floats." },
        { type: "tip", text: "A leaderboard of 10 million players is not a problem: ZADD, ZINCRBY, ZRANK and ZRANGE are all O(log N), and the top 100 is a tiny read. What you must not do is fetch everything." },
      ],
      example: {
        title: "Ranks, scores and ties",
        code: `ZSCORE leaderboard asha
ZREVRANK leaderboard meera
ZRANGE leaderboard 0 2 REV WITHSCORES
ZRANGE leaderboard 1200 1200 BYSCORE
ZCOUNT leaderboard 1000 1600
ZINCRBY leaderboard 50 ravi`,
        output: `"1500"
(integer) 0
1) "meera"
2) "1800"
3) "asha"
4) "1500"
5) "ravi"
6) "1200"
1) "dev"
2) "ravi"
(integer) 3
"1250"`,
        notes: [
          "`ravi` and `dev` both have 1200, and equal scores are ordered by member name, so `dev` comes first.",
          "`WITHSCORES` returns a flat list: member, score, member, score. Scores are returned as strings.",
          "`ZINCRBY` replies with the new score.",
        ],
      },
      challenges: [
        {
          id: "top-and-rank",
          title: "Top 2, and where does Asha stand?",
          task: "Show the top two players of `leaderboard` with their scores (highest first), then Asha's rank counting from the top (0 is first place), and Ravi's score.",
          starter: `ZRANGE leaderboard 0 1 WITHSCORES
ECHO "TODO: reverse it, then ZREVRANK asha and ZSCORE ravi"`,
          expected: `1) "meera"
2) "1800"
3) "asha"
4) "1500"
(integer) 1
"1200"`,
          hints: [
            "Without `REV` the lowest scores come first.",
            "`ZRANGE leaderboard 0 1 REV WITHSCORES`.",
            "`ZREVRANK` counts from the highest score; `ZRANK` counts from the lowest.",
          ],
          solution: `ZRANGE leaderboard 0 1 REV WITHSCORES
ZREVRANK leaderboard asha
ZSCORE leaderboard ravi`,
          explain: "Rank is 0-based and direction matters: `ZRANK` is from the lowest score, `ZREVRANK` from the highest. For a leaderboard you nearly always want the `REV` forms. Add 1 when displaying \"#2\" to a human.",
        },
        {
          id: "keep-best-score",
          title: "Only ever raise a personal best",
          task: "Three score submissions arrive: Asha scores 1000 (lower than her 1500), Ravi scores 2000 (higher than his 1200), and a brand new player `neha` scores 500. Update `leaderboard` so an existing player's score only changes if the new score is higher, and make each `ZADD` reply with the number of members that were added **or changed**. Then print the three players' scores.",
          starter: `ZADD leaderboard 1000 asha
ZADD leaderboard 2000 ravi
ZADD leaderboard 500 neha
ZMSCORE leaderboard asha ravi neha`,
          expected: `(integer) 0
(integer) 1
(integer) 1
1) "1500"
2) "2000"
3) "500"`,
          hints: [
            "The starter overwrites Asha's best with a lower score.",
            "`GT` only updates an existing member when the new score is greater. New members are still added.",
            "Add `CH` so the reply counts changed members; without it only new members are counted.",
          ],
          solution: `ZADD leaderboard GT CH 1000 asha
ZADD leaderboard GT CH 2000 ravi
ZADD leaderboard GT CH 500 neha
ZMSCORE leaderboard asha ravi neha`,
          explain: "`GT` makes \"keep the maximum\" atomic, so concurrent submissions cannot lower a record. Without `CH` the replies would be 0, 0, 1 (only the new member counts); with it they are 0, 1, 1: Asha unchanged, Ravi updated, Neha added.",
        },
        {
          id: "login-window",
          title: "Logins in a time window, then expire the old ones",
          task: "`events:login` uses the Unix time as the score. Count the logins with timestamps from 1700000100 to 1700000400 inclusive, list the first two of them (oldest first), then delete every login older than 1700000200 (strictly less) and print how many remain.",
          starter: `ZRANGE events:login 0 -1 WITHSCORES
ECHO "TODO: ZCOUNT, ZRANGE BYSCORE LIMIT, ZREMRANGEBYSCORE, ZCARD"`,
          expected: `(integer) 2
1) "u3"
2) "u4"
(integer) 3
(integer) 2`,
          hints: [
            "`ZCOUNT events:login 1700000100 1700000400`.",
            "`ZRANGE events:login 1700000100 1700000400 BYSCORE LIMIT 0 2`.",
            "`ZREMRANGEBYSCORE events:login -inf (1700000200` where `(` makes the bound exclusive, then `ZCARD`.",
          ],
          solution: `ZCOUNT events:login 1700000100 1700000400
ZRANGE events:login 1700000100 1700000400 BYSCORE LIMIT 0 2
ZREMRANGEBYSCORE events:login -inf (1700000200
ZCARD events:login`,
          explain: "Score ranges are inclusive unless you add `(`. Counting, listing and trimming by score window are each O(log N + M), so a sliding window over millions of events stays cheap. The oldest-first listing returned `u3` and `u4`; the purge then removed `u1`, `u2` and `u3`, leaving `u4` and `u5`.",
        },
        {
          id: "weighted-final",
          title: "Combine two rankings with weights",
          task: "The final grade is `1 x math + 2 x science`. Store it in `scores:final` with a single command using the two score sets, then print all three students, best first, with their final scores.",
          starter: `ZRANGE scores:math 0 -1 WITHSCORES
ECHO "TODO: ZUNIONSTORE with WEIGHTS, then ZRANGE REV"`,
          expected: `(integer) 3
1) "meera"
2) "260"
3) "ravi"
4) "240"
5) "asha"
6) "200"`,
          hints: [
            "`ZUNIONSTORE dest numkeys key [key ...] WEIGHTS w1 w2`.",
            "numkeys is 2, the weights follow the keys in the same order: `1 2`.",
            "Read the result with `ZRANGE scores:final 0 -1 REV WITHSCORES`.",
          ],
          solution: `ZUNIONSTORE scores:final 2 scores:math scores:science WEIGHTS 1 2
ZRANGE scores:final 0 -1 REV WITHSCORES`,
          explain: "Each member's score becomes the weighted sum across the inputs (the default `AGGREGATE SUM`). Use `ZINTERSTORE` instead when a member must exist in every set, and `AGGREGATE MAX` for \"best of\". Recompute on a schedule and cache the result, rather than on every page view.",
        },
      ],
      interview: [
        { q: "How do you build a real-time leaderboard in Redis?", a: "A sorted set with the player as member and the score as score. ZINCRBY or ZADD GT to update, ZREVRANGE (ZRANGE REV) for the top N, ZREVRANK for a player's position and ZSCORE for their score. All are O(log N), so it scales to millions of players." },
        { q: "How do you break ties in a sorted set ranking?", a: "By default equal scores sort by member name, which is usually arbitrary. Encode the tie-breaker into the score, for example points * 10^10 + (10^10 - timestamp), keeping the value below 2^53 so the double stays exact. Then decode points with integer division on read." },
        { q: "How would a sliding-window rate limiter use a sorted set?", a: "Store each request with its timestamp as the score. On each request ZREMRANGEBYSCORE removes entries older than the window, ZCARD counts what is left, and the request is allowed if the count is under the limit, then ZADD records it. Do it in a Lua script so it is atomic." },
      ],
    },
    {
      id: "bitmaps",
      title: "Bitmaps",
      summary: "One bit per user: daily active users, retention and streaks with a fraction of the memory of a set.",
      minutes: 25,
      setup: `FLUSHDB
SETBIT active:2024-06-01 1 1
SETBIT active:2024-06-01 2 1
SETBIT active:2024-06-01 3 1
SETBIT active:2024-06-01 5 1
SETBIT active:2024-06-01 8 1
SETBIT active:2024-06-02 2 1
SETBIT active:2024-06-02 3 1
SETBIT active:2024-06-02 8 1
SETBIT active:2024-06-02 9 1
SETBIT active:2024-06-03 3 1
SETBIT active:2024-06-03 8 1
SETBIT active:2024-06-03 9 1
SETBIT active:2024-06-03 12 1`,
      theory: [
        { type: "p", text: "A **bitmap** is not a separate type: it is a normal string treated as an array of bits. `SETBIT key offset 1` sets bit number `offset` (growing the string as needed), and `GETBIT` reads it. If your users have dense integer ids, \"user 4821 was active today\" costs one bit." },
        { type: "code", label: "bitmap cheat-sheet", code: `SETBIT key offset 0|1         -- returns the previous bit
GETBIT key offset
BITCOUNT key [start end [BYTE|BIT]]   -- number of 1 bits
BITPOS key 0|1 [start [end [BYTE|BIT]]] -- first bit with that value
BITOP AND|OR|XOR|NOT dest k1 [k2 ...]  -- combine bitmaps into dest
BITFIELD key GET|SET|INCRBY type offset [value] ...  -- small integers packed in a string` },
        { type: "h", text: "The memory maths" },
        { type: "p", text: "Ten million users is ten million bits, about **1.2 MB** per day. A set of ten million user ids would take several hundred MB. A year of daily bitmaps for ten million users is about 450 MB, and answering \"how many users were active on both day A and day B\" is one `BITOP AND` plus a `BITCOUNT` over a megabyte." },
        { type: "list", items: [
            "**Daily active users**: `SETBIT active:2024-06-01 <userId> 1` on each visit, `BITCOUNT` for the total.",
            "**Retention and cohorts**: `BITOP AND` of two days = users active on both; `OR` = active on either; `XOR` = differences.",
            "**Streaks**: AND the last N daily bitmaps; the surviving bits are users active every day.",
            "**Feature flags / seen markers**: one bit per user per flag or per item.",
          ] },
        { type: "warn", text: "The offset decides the size. `SETBIT active 4000000000 1` allocates **500 MB** immediately, blocking the server while it zero-fills. Bitmaps only make sense with small dense ids (use an incrementing integer, not a UUID or a sparse database id). For sparse ids use a set, or hash the id into a bounded range." },
        { type: "h", text: "Reading results" },
        { type: "p", text: "`BITPOS key 1` finds the first set bit, and with a range you can walk the set bits: `BITPOS key 1 start end BIT` finds the first 1 at or after a bit position (the `BIT` unit needs Redis 7.0+). `BITCOUNT` and `BITPOS` are O(N) in the bytes scanned, fast but not free on huge bitmaps, so scan a range when you can." },
        { type: "h", text: "BITFIELD" },
        { type: "p", text: "`BITFIELD` treats the string as packed small integers, e.g. many 4-bit or 8-bit counters, so you can read and increment them atomically with overflow control. Think per-user daily counters with a cap, in a fraction of the memory of one key each." },
        { type: "tip", text: "Set an `EXPIRE` on daily bitmaps (say 35 days) so old data cleans itself. Because expiry applies to the whole key, one bitmap per day is also the natural retention unit." },
      ],
      example: {
        title: "Reading bits",
        code: `GETBIT active:2024-06-01 3
GETBIT active:2024-06-01 4
BITCOUNT active:2024-06-01
BITPOS active:2024-06-01 1
STRLEN active:2024-06-01
BITFIELD usage:demo INCRBY u8 0 5 INCRBY u8 0 7 GET u8 0`,
        output: `(integer) 1
(integer) 0
(integer) 5
(integer) 1
(integer) 2
1) (integer) 5
2) (integer) 12
3) (integer) 12`,
        notes: [
          "The bitmap for day 1 is 2 bytes long (`STRLEN`), because the highest bit set is user 8, which lives in the second byte.",
          "`BITFIELD` here treats `usage:demo` as an 8-bit unsigned counter at offset 0: it adds 5, adds 7 and reads 12.",
        ],
      },
      challenges: [
        {
          id: "daily-active-count",
          title: "Daily active users for three days",
          task: "Print the number of active users on 2024-06-01, 2024-06-02 and 2024-06-03, in that order.",
          starter: `BITCOUNT active:2024-06-01
ECHO "TODO: the other two days"`,
          expected: `(integer) 5
(integer) 4
(integer) 4`,
          hints: ["`BITCOUNT key` counts the 1 bits.", "One `BITCOUNT` per day."],
          solution: `BITCOUNT active:2024-06-01
BITCOUNT active:2024-06-02
BITCOUNT active:2024-06-03`,
          explain: "`BITCOUNT` is a population count over the whole string, which Redis does with optimised CPU instructions, so even a megabyte bitmap answers in microseconds to a few milliseconds. This is the whole \"DAU\" metric.",
        },
        {
          id: "mark-active",
          title: "Mark users active",
          task: "Users 4 and 10 opened the app on 2024-06-01. Record both. Checked with a second query.",
          check: "verify",
          starter: `GETBIT active:2024-06-01 4`,
          verify: `BITCOUNT active:2024-06-01
GETBIT active:2024-06-01 4
GETBIT active:2024-06-01 10
STRLEN active:2024-06-01`,
          expected: `(integer) 7
(integer) 1
(integer) 1
(integer) 2`,
          hints: [
            "`SETBIT key offset 1`, one per user.",
            "The user id is the offset.",
          ],
          solution: `SETBIT active:2024-06-01 4 1
SETBIT active:2024-06-01 10 1`,
          explain: "`SETBIT` replies with the bit's **previous** value, so a 0 means this user was not yet counted that day (useful for \"first visit today\" logic). Bits 4 and 10 fell inside the two bytes the string already had; setting a bit past the end grows the string automatically and Redis zero-fills the gap.",
        },
        {
          id: "returning-users",
          title: "Retention: who came back?",
          task: "Store the users active on **both** 2024-06-01 and 2024-06-02 as `retained:d1`, and the users active on **either** day as `reach:d1d2`. Print the size of each result (BITCOUNT).",
          starter: `BITCOUNT active:2024-06-01
ECHO "TODO: BITOP AND, BITOP OR, BITCOUNT each"`,
          expected: `(integer) 2
(integer) 2
(integer) 3
(integer) 6`,
          hints: [
            "`BITOP AND destination key1 key2` and `BITOP OR destination key1 key2`.",
            "`BITOP` replies with the length in bytes of the result, not a count of users.",
            "Then `BITCOUNT retained:d1` and `BITCOUNT reach:d1d2`.",
          ],
          solution: `BITOP AND retained:d1 active:2024-06-01 active:2024-06-02
BITOP OR reach:d1d2 active:2024-06-01 active:2024-06-02
BITCOUNT retained:d1
BITCOUNT reach:d1d2`,
          explain: "Retention for day 1 is `retained / DAU(day1)`. `BITOP` works on whole strings, so the cost scales with bitmap size, not with the number of users in the result. Always follow it with `BITCOUNT` to get a user count.",
        },
        {
          id: "three-day-streak",
          title: "Who was active three days in a row?",
          task: "Find the users active on all three days. Store them in `streak:3`, print how many there are, then print the user ids: the first set bit with `BITPOS`, and the next set bit at or after bit position 4 (use the `BIT` unit).",
          starter: `BITCOUNT active:2024-06-03
ECHO "TODO: BITOP AND of three days, BITCOUNT, BITPOS twice"`,
          expected: `(integer) 2
(integer) 2
(integer) 3
(integer) 8`,
          hints: [
            "`BITOP AND streak:3 key1 key2 key3` takes any number of source keys.",
            "`BITPOS streak:3 1` gives the first user id.",
            "To continue from bit 4: `BITPOS streak:3 1 4 -1 BIT`.",
          ],
          solution: `BITOP AND streak:3 active:2024-06-01 active:2024-06-02 active:2024-06-03
BITCOUNT streak:3
BITPOS streak:3 1
BITPOS streak:3 1 4 -1 BIT`,
          explain: "The AND leaves a 1 only for users present in every input, and you can slide the window each day by ANDing the latest N daily bitmaps. `BITPOS` with a bit range lets you enumerate the set bits one by one without downloading the bitmap. Users 3 and 8 are the streak holders.",
        },
      ],
      interview: [
        { q: "How would you track daily active users for 50 million users?", a: "A bitmap per day with the user's integer id as the bit offset: SETBIT on each visit and BITCOUNT for the total. 50 million bits is about 6 MB per day, versus hundreds of MB for a set. It needs small dense integer ids; with sparse ids use a set or HyperLogLog." },
        { q: "How do you compute retention or a 7-day streak with bitmaps?", a: "BITOP AND over the relevant daily bitmaps leaves a 1 for users active on every day, BITOP OR gives users active on any day, and BITCOUNT on the result gives the number. Compare against the first day's count for a retention rate." },
        { q: "What is the main danger of SETBIT?", a: "The offset determines the allocated size, so a large or sparse id (such as 4 billion) allocates hundreds of MB and blocks Redis while it zero-fills. Keep ids dense and bounded, or map them into a compact range first." },
      ],
    },
    {
      id: "hyperloglog",
      title: "HyperLogLog",
      summary: "Count unique things approximately in about 12 KB, however many there are.",
      minutes: 20,
      setup: `FLUSHDB
PFADD visitors:mon u1 u2 u3 u4 u5
PFADD visitors:tue u4 u5 u6 u7
EVAL "for i=1,10000 do redis.call('PFADD','visitors:big','user-'..i) end return 'ok'" 0`,
      theory: [
        { type: "p", text: "A **HyperLogLog** (HLL) estimates how many **distinct** elements you have added, using a small fixed amount of memory: at most about **12 KB** per counter, whether you add a thousand or a billion elements. The price is accuracy: the standard error is **0.81%**, so a true count of 1,000,000 is reported within roughly 8,100 either way most of the time." },
        { type: "code", label: "HyperLogLog cheat-sheet", code: `PFADD key e1 [e2 ...]        -- add elements, 1 if the estimate changed, else 0
PFCOUNT key [key ...]        -- estimated distinct count (several keys = union)
PFMERGE dest k1 [k2 ...]     -- store the union of several HLLs` },
        { type: "h", text: "How it differs from a set" },
        { type: "list", items: [
            "A set stores every element: exact, but memory grows with the number of unique elements, and you can list or test members.",
            "An HLL stores only a statistical sketch: approximate, **constant** memory, and you cannot list the elements or ask \"is X in there?\".",
            "Both ignore duplicates, so adding the same element twice does not change the count.",
          ] },
        { type: "p", text: "For small cardinalities Redis stores a compact **sparse** encoding, and in that range the count is in practice exact. Past a few thousand elements it converts to the fixed 12 KB **dense** encoding and the estimate becomes approximate. Do not depend on exactness; treat every HLL count as an estimate." },
        { type: "h", text: "Unions are free" },
        { type: "p", text: "`PFCOUNT a b c` returns the distinct count of the **union**, with no temporary key. `PFMERGE week mon tue wed` stores the merged sketch, so you can keep one HLL per day and answer \"unique visitors this week\" by merging, something that would require a stored set per day otherwise." },
        { type: "warn", text: "The estimate is probabilistic. Never use an HLL where the number must be exact: billing, unique-coupon redemption or fraud limits. Use a set (or a database) there. Also note `PFADD` returns 1 when the sketch changed, not when the element was \"new\"." },
        { type: "tip", text: "Typical uses: unique visitors per page, unique searchers, unique devices per day, distinct IPs hitting an endpoint. Pick an HLL when the count is huge and a 1% error is acceptable; pick a set when the count is under about a few hundred thousand and you want exact answers or membership tests." },
        { type: "p", text: "An HLL is stored as a normal string under the key, so `TYPE` says `string`, `EXPIRE` works, and it can be copied or deleted like any other key." },
      ],
      example: {
        title: "Counting uniques, with overlap",
        code: `PFCOUNT visitors:mon
PFADD visitors:mon u1 u9
PFCOUNT visitors:mon
PFCOUNT visitors:mon visitors:tue
PFMERGE visitors:both visitors:mon visitors:tue
PFCOUNT visitors:both
TYPE visitors:both`,
        output: `(integer) 5
(integer) 1
(integer) 6
(integer) 8
OK
(integer) 8
string`,
        notes: [
          "`u1` was already counted, `u9` is new, so the count moved from 5 to 6, and the `PFADD` reply of 1 means the sketch changed.",
          "`PFCOUNT` on two keys is the union: 6 + 4 minus the 2 shared visitors (`u4`, `u5`) = 8.",
        ],
      },
      challenges: [
        {
          id: "unique-across-days",
          title: "Unique visitors across Monday and Tuesday",
          task: "How many distinct visitors were there on Monday, on Tuesday, and across both days together? Use three commands and no temporary key for the last one.",
          starter: `PFCOUNT visitors:mon
ECHO "TODO: Tuesday, then Monday and Tuesday together"`,
          expected: `(integer) 5
(integer) 4
(integer) 7`,
          hints: [
            "`PFCOUNT key` for one day.",
            "`PFCOUNT key1 key2` counts the union and does not double count `u4` and `u5`.",
          ],
          solution: `PFCOUNT visitors:mon
PFCOUNT visitors:tue
PFCOUNT visitors:mon visitors:tue`,
          explain: "Because sketches merge losslessly, the union count (7) is less than the sum of the two days (9), since two visitors returned. With plain counters you could not tell. Multi-key `PFCOUNT` does a temporary merge each time; for repeated queries store the result with `PFMERGE`.",
        },
        {
          id: "track-search-terms",
          title: "Count distinct search terms",
          task: "Record the searches `phone`, `laptop`, `phone`, `watch`, `laptop`, `shoes` into the HLL `search:terms` (a single command). Checked by reading the distinct count.",
          check: "verify",
          starter: `PFADD search:terms phone`,
          verify: `PFCOUNT search:terms
TYPE search:terms`,
          expected: `(integer) 4
string`,
          hints: [
            "`PFADD` accepts many elements at once.",
            "Duplicates are fine; just pass all six words.",
          ],
          solution: `PFADD search:terms phone laptop phone watch laptop shoes`,
          explain: "The reply (1) means the sketch changed. The distinct count is 4 because duplicates never increase it. The same element added a million times costs no extra memory, which is the point of the structure.",
        },
        {
          id: "weekly-merge",
          title: "Store the week's unique visitors",
          task: "Merge `visitors:mon` and `visitors:tue` into a new HLL `visitors:week` so it can be extended later. Then add visitor `u100` to the week only. Checked with a second query on the three keys.",
          check: "verify",
          starter: `PFCOUNT visitors:mon visitors:tue`,
          verify: `PFCOUNT visitors:week
PFCOUNT visitors:mon
PFCOUNT visitors:tue`,
          expected: `(integer) 8
(integer) 5
(integer) 4`,
          hints: [
            "`PFMERGE destination source [source ...]` writes the union into `destination`.",
            "After merging, `PFADD visitors:week u100` only changes the week.",
          ],
          solution: `PFMERGE visitors:week visitors:mon visitors:tue
PFADD visitors:week u100`,
          explain: "`PFMERGE` produces an independent sketch: the week now counts 8 and the daily ones stay at 5 and 4. This is how a rollup works in practice: one HLL per day, merged into a week or month key on a schedule, with a TTL on the daily keys.",
        },
        {
          id: "inspect-big-hll",
          title: "Estimate 10,000 users and see the memory",
          task: "`visitors:big` received 10,000 distinct ids. Print the estimated count, then the size of the key in bytes (`STRLEN`). Notice that the estimate is close but not necessarily exactly 10000, and the size is tiny and fixed.",
          starter: `TYPE visitors:big`,
          expected: `(integer) 9959
(integer) 12304`,
          hints: [
            "`PFCOUNT visitors:big` for the estimate.",
            "The HLL is a string, so `STRLEN` returns its size in bytes.",
          ],
          solution: `PFCOUNT visitors:big
STRLEN visitors:big`,
          explain: "At this size the sketch has switched to its dense encoding: 12,304 bytes (a 16 byte header plus 12,288 bytes of registers) no matter whether the true count is ten thousand or ten billion. A set of 10,000 ids of 10 bytes would already be larger, and would keep growing. Check the estimate against the exact value of 10,000 to see the error is well inside 0.81 percent here.",
        },
      ],
      interview: [
        { q: "When would you choose a HyperLogLog over a set?", a: "When you only need the number of distinct elements, can tolerate about 1% error, and the cardinality is large. An HLL uses at most 12 KB regardless of size and merges cheaply. A set is right when you need exact counts, membership tests or the list of members." },
        { q: "What is the accuracy and memory of Redis HyperLogLog?", a: "Standard error 0.81 percent, using up to 12 KB per key (dense encoding), with a smaller sparse encoding at low cardinality. It can count up to 2^64 distinct elements." },
        { q: "How would you report weekly uniques from daily counters?", a: "Keep one HLL per day (PFADD on each event) and PFCOUNT several daily keys, or PFMERGE them into a weekly key. Summing daily PFCOUNTs would overcount returning users, but merging sketches counts each user once." },
      ],
    },
    {
      id: "geo",
      title: "Geospatial",
      summary: "Index locations and answer \"what is near me?\" with GEOADD and GEOSEARCH, built on a sorted set.",
      minutes: 25,
      setup: `FLUSHDB
GEOADD stores 72.8296 19.0596 bandra 72.8697 19.1136 andheri 72.8147 18.9067 colaba 72.9051 19.1176 powai 72.9781 19.2183 thane 73.8567 18.5204 pune 77.2090 28.6139 delhi`,
      theory: [
        { type: "p", text: "Redis geospatial commands store points (longitude, latitude) in a normal **sorted set**: the score is a 52-bit **geohash** of the coordinates. That is all you need for \"stores near me\", \"nearest driver\" and \"is this branch within 5 km?\" queries, and it means every sorted-set command (`ZRANGE`, `ZREM`, `ZCARD`, `ZSCORE`) also works on a geo key." },
        { type: "code", label: "geo cheat-sheet", code: `GEOADD key lon lat member [lon lat member ...]   -- note: longitude FIRST
GEOPOS key member [member ...]                    -- coordinates back
GEODIST key m1 m2 [m|km|mi|ft]                    -- distance between two members
GEOSEARCH key FROMLONLAT lon lat | FROMMEMBER m
          BYRADIUS r unit | BYBOX w h unit
          [ASC|DESC] [COUNT n [ANY]] [WITHDIST] [WITHCOORD] [WITHHASH]
GEOSEARCHSTORE dest src <same options> [STOREDIST]
ZREM key member                                   -- remove a point` },
        { type: "warn", text: "The order is **longitude, latitude**, the reverse of how most people say it and of Google Maps. Swapping them gives valid-looking but wrong results, and coordinates outside about +-85.05 degrees latitude are rejected with an error." },
        { type: "h", text: "Searching" },
        { type: "list", items: [
            "`FROMLONLAT lon lat` searches around a point you supply (the user's phone); `FROMMEMBER name` searches around an existing member.",
            "`BYRADIUS 5 km` is a circle; `BYBOX 10 10 km` is a rectangle. `ASC` sorts nearest first. `COUNT n` limits results (sorting happens before the limit unless you pass `ANY`).",
            "`WITHDIST` adds the distance in the unit you chose, `WITHCOORD` the position.",
            "`GEOSEARCHSTORE` writes the matches into another key, with `STOREDIST` storing distance as the score.",
          ] },
        { type: "h", text: "Precision and cost" },
        { type: "p", text: "Coordinates are stored in 52 bits, accurate to about a metre, so `GEOPOS` returns slightly different digits from what you inserted. Distances use a spherical Earth model, with an error up to about 0.5% that is irrelevant for \"nearest store\" but not for surveying." },
        { type: "p", text: "A search is O(N + log M) in the points inside the searched area plus a log factor, so a tiny radius over millions of points is cheap, and a huge radius that matches half the key is not. Always pass a sensible `COUNT` for user-facing queries." },
        { type: "tip", text: "Shard by city or region (`stores:mumbai`, `stores:pune`) once a single key holds a lot of points. A \"near me\" query then only ever touches the local key, and the keys spread across a cluster." },
        { type: "p", text: "`GEORADIUS` and `GEORADIUSBYMEMBER` are the older commands. They still work but are deprecated in favour of `GEOSEARCH`, which you should use in new code." },
      ],
      example: {
        title: "Distance and the nearest stores",
        code: `GEODIST stores bandra andheri km
GEOSEARCH stores FROMLONLAT 72.8777 19.0760 BYRADIUS 10 km ASC WITHDIST
ZRANGE stores 0 -1
ZCARD stores`,
        output: `"7.3378"
1) 1) "andheri"
   2) "4.2659"
2) 1) "bandra"
   2) "5.3754"
3) 1) "powai"
   2) "5.4501"
1) "colaba"
2) "bandra"
3) "andheri"
4) "powai"
5) "thane"
6) "pune"
7) "delhi"
(integer) 7`,
        notes: [
          "`GEOSEARCH` returns each match with its distance in kilometres, nearest first. Pune and Delhi are hundreds of kilometres away and are not returned.",
          "`ZRANGE` works because the geo key is a sorted set; members come back in geohash (score) order, which is geographic locality, not alphabetical.",
        ],
      },
      challenges: [
        {
          id: "distance-between-stores",
          title: "How far is Colaba from Bandra?",
          task: "Print the distance between the `bandra` and `colaba` stores in kilometres, then the distance between `bandra` and `pune` in kilometres.",
          starter: `GEODIST stores bandra colaba
ECHO "TODO: use km, then add pune"`,
          expected: `"17.0785"
"123.6668"`,
          hints: [
            "The default unit is metres. Add `km` as the last argument.",
            "`GEODIST stores bandra colaba km` and `GEODIST stores bandra pune km`.",
          ],
          solution: `GEODIST stores bandra colaba km
GEODIST stores bandra pune km`,
          explain: "`GEODIST` returns the straight-line (great-circle) distance as a string with four decimals, not the driving distance. If either member does not exist it replies `(nil)`. Remember the default unit is metres.",
        },
        {
          id: "stores-near-me",
          title: "Stores within 10 km, nearest first",
          task: "A customer stands at longitude 72.8777, latitude 19.0760. List the stores within 10 km with their distance in km, nearest first.",
          starter: `GEOSEARCH stores FROMLONLAT 72.8777 19.0760 BYRADIUS 10 km`,
          expected: `1) 1) "andheri"
   2) "4.2659"
2) 1) "bandra"
   2) "5.3754"
3) 1) "powai"
   2) "5.4501"`,
          hints: [
            "The starter finds the right stores but not in the right order, and without distances.",
            "Add `ASC` to sort nearest first.",
            "Add `WITHDIST` to return the distance next to each name.",
          ],
          solution: `GEOSEARCH stores FROMLONLAT 72.8777 19.0760 BYRADIUS 10 km ASC WITHDIST`,
          explain: "Without `ASC` or `DESC` the reply is not sorted by distance, so a \"near me\" list always needs `ASC`. Each element becomes a pair of name and distance because of `WITHDIST`. Longitude comes first in `FROMLONLAT`.",
        },
        {
          id: "delivery-box",
          title: "Search a box and limit results",
          task: "A rider covers a rectangle 30 km wide and 30 km tall centred on the `thane` store. List the 3 closest stores inside that box, nearest first, with distances in km.",
          starter: `GEOSEARCH stores FROMMEMBER thane BYRADIUS 30 km ASC WITHDIST`,
          expected: `1) 1) "thane"
   2) "0.0000"
2) 1) "powai"
   2) "13.5745"
3) 1) "andheri"
   2) "16.2884"`,
          hints: [
            "Replace `BYRADIUS` with `BYBOX width height unit`.",
            "`BYBOX 30 30 km` and keep `ASC WITHDIST`.",
            "Add `COUNT 3` to keep only the three closest.",
          ],
          solution: `GEOSEARCH stores FROMMEMBER thane BYBOX 30 30 km ASC COUNT 3 WITHDIST`,
          explain: "`FROMMEMBER` reuses a stored point as the centre, and the member itself is included at distance 0. With `COUNT` and `ASC` Redis finds all matches, sorts, then truncates, so a very large box is still expensive: keep boxes and radii realistic.",
        },
        {
          id: "open-and-close-stores",
          title: "Open a store, close one, find its neighbours",
          task: "A new store `dadar` opens at longitude 72.8426, latitude 19.0178, and `colaba` closes. Remove it using a command that works on sorted sets. Then store every store within 15 km of `dadar` (not including closed ones) in the key `near:dadar`, with the distance as the score. Checked with a second query.",
          check: "verify",
          starter: `GEOADD stores 72.8426 19.0178 dadar`,
          verify: `ZCARD stores
ZRANGE near:dadar 0 -1
ZCARD near:dadar`,
          expected: `(integer) 7
1) "dadar"
2) "bandra"
3) "andheri"
4) "powai"
(integer) 4`,
          hints: [
            "A geo key is a sorted set, so `ZREM stores colaba` deletes a point.",
            "`GEOSEARCHSTORE destination source FROMMEMBER dadar BYRADIUS 15 km ...`.",
            "Add `STOREDIST` so the stored scores are distances instead of geohashes.",
          ],
          solution: `GEOADD stores 72.8426 19.0178 dadar
ZREM stores colaba
GEOSEARCHSTORE near:dadar stores FROMMEMBER dadar BYRADIUS 15 km ASC STOREDIST`,
          explain: "There is no `GEOREM`: you remove points with `ZREM`. With `STOREDIST` the destination is a sorted set ordered by distance, so a plain `ZRANGE` returns the stores nearest first, ready to cache for a short time. `dadar` is included, at distance 0.",
        },
      ],
      interview: [
        { q: "How does Redis implement geospatial indexes?", a: "As a sorted set where the score is a 52-bit geohash of longitude and latitude. Nearby points share hash prefixes, so a radius search becomes a few score range lookups plus an exact distance filter. Any ZSET command works on the key." },
        { q: "How would you find the nearest 5 drivers for a rider?", a: "Keep drivers in a geo key updated with GEOADD as they move (shard by city), and run GEOSEARCH FROMLONLAT with BYRADIUS, ASC and COUNT 5. Remove offline drivers with ZREM or keep a heartbeat set. For large fleets also bound the radius." },
        { q: "What are common pitfalls with GEOADD?", a: "Passing latitude before longitude, forgetting that distances are straight-line on a sphere (not road distance), putting too many points in one key so wide searches are slow, and expecting to delete with a GEO command (use ZREM)." },
      ],
    },
    {
      id: "streams-basics",
      title: "Streams basics",
      summary: "An append-only event log with ordered ids: add, read ranges, tail new events and keep the log bounded.",
      minutes: 30,
      setup: `FLUSHDB
XADD orders:events 1700000000000-0 type created order 1001 amount 2500
XADD orders:events 1700000001000-0 type paid order 1001
XADD orders:events 1700000002000-0 type created order 1002 amount 900
XADD orders:events 1700000003000-0 type shipped order 1001
XADD orders:events 1700000004000-0 type cancelled order 1002`,
      theory: [
        { type: "p", text: "A **stream** is an append-only log of entries. Each entry has a unique, ordered **id** and a set of field-value pairs, like a tiny hash. Entries are never modified, only appended, read back by id range, trimmed or deleted. It is Redis's event-log and message-queue structure." },
        { type: "code", label: "stream cheat-sheet", code: `XADD key [MAXLEN [~] n] id|* field value [field value ...]
XLEN key
XRANGE key start end [COUNT n]       -- oldest to newest ( - and + are the extremes)
XREVRANGE key end start [COUNT n]     -- newest to oldest
XREAD [COUNT n] [BLOCK ms] STREAMS key id   -- entries with an id GREATER than id
XTRIM key MAXLEN [~] n | MINID [~] id
XDEL key id [id ...]` },
        { type: "h", text: "Entry ids" },
        { type: "p", text: "An id looks like `1700000000000-0`: a millisecond timestamp, a dash and a sequence number. With `*`, Redis generates it from the server clock, and ids are always strictly increasing within a stream. In this lab we pass explicit ids so the output is repeatable; in production you almost always use `*` and read the generated id from the reply. Ids can be used as time filters: `XRANGE key 1700000001000 1700000003000` selects by time (the sequence number is filled in for you)." },
        { type: "h", text: "Reading" },
        { type: "list", items: [
            "`XRANGE key - +` returns everything oldest first, `XREVRANGE key + -` newest first. Always add `COUNT` on big streams.",
            "`XREAD STREAMS key <id>` returns entries **after** that id, so keep the last id you processed and pass it next time. Use `0-0` to read from the start. `BLOCK ms` waits for new entries (a positive timeout; `BLOCK 0` waits forever).",
            "`XDEL` removes one entry by id but leaves the id sequence intact; `XLEN` is O(1).",
          ] },
        { type: "h", text: "Keeping it bounded" },
        { type: "p", text: "A stream grows forever unless you trim it. `XADD key MAXLEN 1000 * ...` or `XTRIM key MAXLEN 1000` keeps only the newest 1000 entries. The approximate form `MAXLEN ~ 1000` lets Redis remove whole internal blocks (about 100 entries each) only, which is much cheaper, but it may keep a few more than 1000, and on a tiny stream it removes nothing at all. `MINID` trims by age instead of count." },
        { type: "h", text: "Stream vs list vs pub/sub" },
        { type: "list", items: [
            "**Pub/Sub** is fire and forget: if no subscriber is connected, the message is gone, and nothing is stored.",
            "**List** as a queue: each element goes to one consumer and disappears once popped. No history, no replay, no acknowledgement.",
            "**Stream**: messages are persisted in order, many readers can read the same entries independently, you can replay from any id, and **consumer groups** (covered in Level 5) add acknowledgements and work sharing.",
          ] },
        { type: "warn", text: "Do not use `XRANGE - +` or `XREAD` without `COUNT` on a stream with millions of entries, and never forget to trim. An unbounded stream is a memory leak." },
        { type: "tip", text: "Entries are stored as compact blocks, so streams are memory-efficient for many small events. Model each event with a few short fields, and put big payloads elsewhere, storing only an id." },
      ],
      example: {
        title: "Length, ranges and an approximate trim",
        code: `XLEN orders:events
XRANGE orders:events - + COUNT 2
XREVRANGE orders:events + - COUNT 1
XREAD COUNT 1 STREAMS orders:events 1700000003000-0
XTRIM orders:events MAXLEN ~ 2
XLEN orders:events`,
        output: `(integer) 5
1) 1) "1700000000000-0"
   2) 1) "type"
      2) "created"
      3) "order"
      4) "1001"
      5) "amount"
      6) "2500"
2) 1) "1700000001000-0"
   2) 1) "type"
      2) "paid"
      3) "order"
      4) "1001"
1) 1) "1700000004000-0"
   2) 1) "type"
      2) "cancelled"
      3) "order"
      4) "1002"
1) 1) "orders:events"
   2) 1) 1) "1700000004000-0"
         2) 1) "type"
            2) "cancelled"
            3) "order"
            4) "1002"
(integer) 0
(integer) 5`,
        notes: [
          "`XREAD` returns entries with ids **greater** than the id you pass, so it gives the cancelled event (id ...4000).",
          "The approximate trim removed nothing: 5 entries is far below one internal block, so `MAXLEN ~ 2` leaves all 5. Use exact `MAXLEN` when the limit must be precise.",
        ],
      },
      challenges: [
        {
          id: "events-in-window",
          title: "Events in a time window",
          task: "List the events whose id timestamp is between 1700000001000 and 1700000003000, both inclusive, oldest first.",
          starter: `XRANGE orders:events - +`,
          expected: `1) 1) "1700000001000-0"
   2) 1) "type"
      2) "paid"
      3) "order"
      4) "1001"
2) 1) "1700000002000-0"
   2) 1) "type"
      2) "created"
      3) "order"
      4) "1002"
      5) "amount"
      6) "900"
3) 1) "1700000003000-0"
   2) 1) "type"
      2) "shipped"
      3) "order"
      4) "1001"`,
          hints: [
            "`XRANGE key start end` is inclusive on both ends.",
            "You can pass just the millisecond part as the id: `1700000001000`.",
          ],
          solution: `XRANGE orders:events 1700000001000 1700000003000`,
          explain: "Because ids embed the time, a stream doubles as a time index. A bare millisecond timestamp as the start means sequence 0, and as the end it means the maximum sequence, so all entries in those milliseconds are included. Prefix a bound with `(` for exclusive (Redis 6.2+).",
        },
        {
          id: "latest-and-length",
          title: "Newest event and log size",
          task: "Show only the newest entry of `orders:events` and then the total number of entries.",
          starter: `XRANGE orders:events - + COUNT 1
ECHO "TODO: newest first, then XLEN"`,
          expected: `1) 1) "1700000004000-0"
   2) 1) "type"
      2) "cancelled"
      3) "order"
      4) "1002"
(integer) 5`,
          hints: [
            "`XRANGE` goes oldest to newest, so `COUNT 1` gives the oldest.",
            "`XREVRANGE orders:events + - COUNT 1` starts at the newest.",
            "Then `XLEN orders:events`.",
          ],
          solution: `XREVRANGE orders:events + - COUNT 1
XLEN orders:events`,
          explain: "`XREVRANGE` takes the **end** first and the start second (`+ -`), the reverse of `XRANGE`. Asking for \"the last event\" this way is O(log N), and `XLEN` is O(1), so both are safe to call often.",
        },
        {
          id: "tail-new-events",
          title: "Append events and read what's new",
          task: "Append a `refunded` event for order 1001 with id `1700000005000-0` and a `created` event for order 1003 (amount 1500) with id `1700000006000-0`. A consumer has already processed up to `1700000004000-0`: read all entries after that id (at most 10).",
          starter: `XADD orders:events 1700000005000-0 type refunded order 1001
XREAD COUNT 10 STREAMS orders:events 1700000004000-0`,
          expected: `"1700000005000-0"
"1700000006000-0"
1) 1) "orders:events"
   2) 1) 1) "1700000005000-0"
         2) 1) "type"
            2) "refunded"
            3) "order"
            4) "1001"
      2) 1) "1700000006000-0"
         2) 1) "type"
            2) "created"
            3) "order"
            4) "1003"
            5) "amount"
            6) "1500"`,
          hints: [
            "The starter only adds the first event.",
            "`XADD key id field value [field value ...]`. Order 1003 has fields `type`, `order` and `amount`.",
            "`XREAD COUNT 10 STREAMS orders:events 1700000004000-0` returns entries with a greater id.",
          ],
          solution: `XADD orders:events 1700000005000-0 type refunded order 1001
XADD orders:events 1700000006000-0 type created order 1003 amount 1500
XREAD COUNT 10 STREAMS orders:events 1700000004000-0`,
          explain: "`XADD` replies with the id it stored. A consumer keeps the last id it handled and passes it back, so it never re-reads old events and never misses new ones: that is the basis of a simple tail. With `BLOCK` it would wait for new entries instead of returning empty. Consumer groups, in a later level, track that last id for you on the server.",
        },
        {
          id: "bounded-log",
          title: "Keep the order log to four entries",
          task: "Append two more events, `1700000007000-0` (`type paid order 1003`) and `1700000008000-0` (`type shipped order 1003`), so that the log never holds more than **4** entries, using the trim option of `XADD` itself (an exact limit). Checked with a second query.",
          check: "verify",
          starter: `XADD orders:events 1700000007000-0 type paid order 1003`,
          verify: `XLEN orders:events
XRANGE orders:events - + COUNT 1`,
          expected: `(integer) 4
1) 1) "1700000003000-0"
   2) 1) "type"
      2) "shipped"
      3) "order"
      4) "1001"`,
          hints: [
            "`XADD key MAXLEN n id field value` appends and trims in the same command.",
            "Use the exact form `MAXLEN 4`, not `MAXLEN ~ 4`, because on this tiny stream the approximate form would trim nothing.",
            "Add both events with the same `MAXLEN 4` option.",
          ],
          solution: `XADD orders:events MAXLEN 4 1700000007000-0 type paid order 1003
XADD orders:events MAXLEN 4 1700000008000-0 type shipped order 1003`,
          explain: "Trimming inside `XADD` is atomic and means the log can never grow past its cap, even if a trimming cron job dies. After the two appends the oldest remaining entry is the one at `...3000-0`. In production prefer `MAXLEN ~ 10000` or `MINID ~` with a large number, because the approximate form is far cheaper.",
        },
      ],
      interview: [
        { q: "When would you pick a stream instead of pub/sub or a list?", a: "When messages must survive a consumer being offline, be replayed, or be shared between several independent readers or a worker group with acknowledgement. Pub/sub is fire and forget, and a list pop deletes the message with no replay or ack." },
        { q: "What do the entry ids mean, and how do you read only new entries?", a: "An id is a millisecond timestamp plus a sequence number, strictly increasing per stream. A consumer remembers the last id it processed and calls XREAD STREAMS key <lastId> (optionally BLOCK) to get only newer entries. Consumer groups let the server track that position." },
        { q: "How do you stop a stream from growing forever, and what does MAXLEN ~ do?", a: "Trim with XADD ... MAXLEN n or XTRIM, or by age with MINID. The tilde makes trimming approximate: Redis only drops whole internal blocks, which is much cheaper but may leave slightly more than n entries. Use an exact limit only when the cap must be strict." },
      ],
    },
  ],
  id: "redis-structures",
  title: "Data structures",
  summary: "Sorted sets, bitmaps, HyperLogLog, geospatial indexes and streams: the structures that make Redis more than a cache.",
};

export default level;
