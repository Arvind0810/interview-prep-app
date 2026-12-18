// MongoDB · Level 6 — Production patterns. Schema: see src/data/practice/index.js.
// Every setup starts with db.dropDatabase() and declares no variables. Sharding cannot run on the one-node verifier, so the
// shard-key lesson evaluates candidate keys against real data with ordinary queries; the sh.* commands appear in theory only.
const level = {
  id: "mongo-production",
  title: "Production patterns",
  summary: "Keyset pagination, bulk writes, time series collections, shard key design and a capstone that ties modeling, validation, indexing, transactions and aggregation together.",
  lessons: [
    {
      id: "keyset-pagination",
      title: "Keyset pagination",
      summary: "Page through large result sets in constant time, handle ties in the sort key, and back it with the right index.",
      minutes: 30,
      setup: `db.dropDatabase()
db.feed.insertMany(Array.from({ length: 100 }, (_, i) => ({ _id: i + 1, createdAt: new Date(Date.UTC(2024, 0, 1 + Math.floor(i / 10))), title: "post " + (i + 1) })))`,
      theory: [
        { type: "p", text: "`skip(n).limit(size)` is the obvious way to page, but `skip` makes the server walk past `n` index entries before returning anything, so page 1,000 is a thousand times slower than page 1. It also drifts: if a row is inserted while someone pages, items repeat or vanish." },
        { type: "p", text: "**Keyset (cursor, or range) pagination** remembers where the last page ended and asks for what comes **after that point**. The cost of every page is the same, because the index seeks straight to the starting key." },
        { type: "code", label: "keyset on a unique key", code: `// page 1
db.feed.find().sort({ _id: 1 }).limit(5)
// next page: everything after the last _id we returned
db.feed.find({ _id: { $gt: lastId } }).sort({ _id: 1 }).limit(5)` },
        { type: "h", text: "Sorting by a field that has ties" },
        { type: "p", text: "Real feeds sort by a timestamp, and many documents share the same value. Filtering with `createdAt < lastCreatedAt` would skip every remaining document that has **exactly** that timestamp. The cursor needs a **tie-breaker**, usually `_id`, in both the sort and the filter." },
        { type: "code", label: "newest first, with a tie-breaker", code: `db.feed.find({
  $or: [
    { createdAt: { $lt: last.createdAt } },
    { createdAt: last.createdAt, _id: { $lt: last._id } }
  ]
}).sort({ createdAt: -1, _id: -1 }).limit(7)` },
        { type: "list", items: [
          "Back it with a compound index in the **same order and direction** as the sort: `{ createdAt: -1, _id: -1 }`. Without it, every page does an in-memory sort.",
          "Hand the client an **opaque cursor** (the last `createdAt` and `_id`, encoded), not raw field names, so you can change the internals later.",
          "To know whether another page exists, fetch `limit + 1` rows and report `hasNext` when the extra row comes back, instead of running a separate count.",
        ] },
        { type: "warn", text: "Keyset pagination cannot jump to \"page 57\" and cannot show a total page count cheaply. For feeds, infinite scroll and APIs that is the right trade-off; for a table with page numbers, use `skip` only for shallow pages." },
        { type: "tip", text: "When you measure paging, look at `totalKeysExamined` in `explain(\"executionStats\")`. A skipped page shows `skip + limit` keys examined, while a keyset page shows only `limit`." },
      ],
      example: {
        title: "Two ways to fetch page 5",
        code: `const keys = (cursor) => cursor.explain("executionStats").executionStats.totalKeysExamined
print(keys(db.feed.find().sort({ _id: 1 }).skip(20).limit(5)))
print(keys(db.feed.find({ _id: { $gt: 20 } }).sort({ _id: 1 }).limit(5)))`,
        output: `25
5`,
        notes: [
          "Both return documents 21 to 25. The `skip` version examined 25 index keys; the keyset version examined only 5.",
          "At page 10,000 with a page size of 20, the skip version would examine 200,020 keys per request.",
        ],
      },
      challenges: [
        {
          id: "cheap-page-five",
          title: "Fetch page five without skipping",
          task: "The starter fetches documents 21 to 25 with `skip`. Fetch the same page using the last `_id` of page four (`20`), and print `totalKeysExamined`. It should be exactly the page size.",
          starter: `const ex = db.feed.find().sort({ _id: 1 }).skip(20).limit(5).explain("executionStats").executionStats
print(ex.totalKeysExamined)`,
          expected: `5`,
          hints: [
            "Filter for everything after the last seen `_id`.",
            "`find({ _id: { $gt: 20 } }).sort({ _id: 1 }).limit(5)`.",
          ],
          solution: `const ex = db.feed.find({ _id: { $gt: 20 } }).sort({ _id: 1 }).limit(5).explain("executionStats").executionStats
print(ex.totalKeysExamined)`,
          explain: "The index seeks directly to `_id: 21` and reads 5 entries. The `skip(20)` version reads 20 entries to throw away and 5 to return, and that wasted work grows with every page.",
        },
        {
          id: "tie-breaker",
          title: "Do not skip documents that share a timestamp",
          task: "Pages are 7 documents, newest first, sorted by `createdAt` then `_id` (both descending). Page one ends in the middle of a day, so several posts share the last `createdAt`. The starter's page two skips them. Add the tie-breaker and print the ids of page two.",
          starter: `const page1 = db.feed.find().sort({ createdAt: -1, _id: -1 }).limit(7).toArray()
const last = page1[page1.length - 1]
const page2 = db.feed.find({ createdAt: { $lt: last.createdAt } }).sort({ createdAt: -1, _id: -1 }).limit(7).toArray()
print(page2.map((d) => d._id).join(","))`,
          expected: `93,92,91,90,89,88,87`,
          hints: [
            "Page one ends at id 94, but ids 93, 92 and 91 have the same `createdAt` and must come first on page two.",
            "Match either an older `createdAt`, or the same `createdAt` with a smaller `_id`, using `$or`.",
          ],
          solution: `const page1 = db.feed.find().sort({ createdAt: -1, _id: -1 }).limit(7).toArray()
const last = page1[page1.length - 1]
const page2 = db.feed.find({
  $or: [
    { createdAt: { $lt: last.createdAt } },
    { createdAt: last.createdAt, _id: { $lt: last._id } }
  ]
}).sort({ createdAt: -1, _id: -1 }).limit(7).toArray()
print(page2.map((d) => d._id).join(","))`,
          explain: "Ten posts share each day's timestamp. Page one is 100 down to 94, so 93, 92 and 91 still belong to the same day. The starter's strict `createdAt <` filter jumped to 90 and lost those three posts. Comparing the `(createdAt, _id)` pair keeps the cursor exact.",
        },
        {
          id: "index-the-cursor",
          title: "Back the feed with an index",
          task: "The feed of posts created before 5 January 2024, newest first, sorts in memory. Create the compound index that lets the index deliver that order, and print whether the plan still has a `SORT` stage.",
          starter: `const plan = db.feed.find({ createdAt: { $lt: ISODate("2024-01-05T00:00:00Z") } }).sort({ createdAt: -1, _id: -1 }).limit(7).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          expected: `false`,
          hints: [
            "The index must list the sort fields in the same order and direction.",
            "`db.feed.createIndex({ createdAt: -1, _id: -1 })`.",
          ],
          solution: `db.feed.createIndex({ createdAt: -1, _id: -1 })
const plan = db.feed.find({ createdAt: { $lt: ISODate("2024-01-05T00:00:00Z") } }).sort({ createdAt: -1, _id: -1 }).limit(7).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          explain: "With the index, the server walks to the cutoff and reads 7 entries in order, then stops. Without it, it must collect every matching post, sort them and keep 7, which defeats the point of paging cheaply.",
        },
      ],
      interview: [
        { q: "Why is skip/limit pagination slow for deep pages?", a: "skip(n) still reads (and discards) the first n index entries or documents before returning the page, so the work grows linearly with the page number. It also gives unstable results when data is inserted or removed between requests." },
        { q: "How does keyset pagination work, and what are its trade-offs?", a: "You remember the sort key of the last returned item and request items after it (find({ key: { $gt: last } }).sort({ key: 1 }).limit(n)). Each page costs the same because the index seeks to the start. The trade-offs are that you cannot jump to an arbitrary page and cannot cheaply show a total page count." },
        { q: "How do you handle ties when paginating by a non-unique field such as a timestamp?", a: "Add a unique tie-breaker (usually _id) to both the sort and the cursor condition: match items with an older value, or the same value and a smaller _id. Back it with a compound index on the same fields and directions, otherwise documents sharing the cursor value are skipped or repeated." },
      ],
    },
    {
      id: "bulk-operations",
      title: "Bulk writes with bulkWrite",
      summary: "Send many mixed operations in one round trip, upsert in bulk, and understand ordered versus unordered failures.",
      minutes: 25,
      setup: `db.dropDatabase()
db.prices.insertMany([
  { _id: "sku-1", price: 5 },
  { _id: "sku-2", price: 6 },
  { _id: "sku-3", price: 7 }
])`,
      theory: [
        { type: "p", text: "Sending one operation per network request is slow when you have thousands. `insertMany` batches inserts, and **`bulkWrite`** batches a **mix** of inserts, updates, replaces and deletes into a single request (the driver splits very large batches for you, at 100,000 operations per batch)." },
        { type: "code", label: "bulkWrite", code: `db.prices.bulkWrite([
  { insertOne: { document: { _id: "sku-4", price: 1 } } },
  { updateOne: { filter: { _id: "sku-1" }, update: { $set: { price: 50 } } } },
  { updateOne: { filter: { _id: "sku-9" }, update: { $set: { price: 9 } }, upsert: true } },
  { deleteOne: { filter: { _id: "sku-3" } } }
])` },
        { type: "p", text: "The result reports `insertedCount`, `matchedCount`, `modifiedCount`, `deletedCount` and `upsertedCount`, so you can check that the batch did what you expected." },
        { type: "h", text: "Ordered or unordered" },
        { type: "list", items: [
          "**Ordered** (the default): operations run in sequence and the batch **stops at the first error**. Use it when later operations depend on earlier ones.",
          "**Unordered** (`{ ordered: false }`): MongoDB may run operations in any order or in parallel, and **continues past errors**, which is faster for independent operations.",
          "When some operations fail, `bulkWrite` throws a `MongoBulkWriteError`. Its `writeErrors` array lists each failure with the operation's index, and `result` holds the counts for the operations that **did** succeed.",
        ] },
        { type: "warn", text: "A failed bulk write is **not rolled back**: the operations that succeeded before (or alongside) the failure stay applied. Wrap it in a transaction if the whole batch must be all-or-nothing." },
        { type: "tip", text: "Batch sizes of a few hundred to a few thousand operations per call are usually the sweet spot. Beyond that, memory and request-size limits grow with little extra speedup." },
      ],
      example: {
        title: "Insert, update and delete in one call",
        code: `const result = db.prices.bulkWrite([
  { insertOne: { document: { _id: "sku-4", price: 1 } } },
  { updateOne: { filter: { _id: "sku-1" }, update: { $set: { price: 50 } } } },
  { deleteOne: { filter: { _id: "sku-3" } } }
])
print(result.insertedCount, result.matchedCount, result.modifiedCount, result.deletedCount)`,
        output: `1 1 1 1`,
        notes: [
          "One network round trip carried three different kinds of operation.",
        ],
      },
      challenges: [
        {
          id: "mixed-bulk",
          title: "Three changes, one call",
          task: "The starter only inserts `sku-4`. Add an `updateOne` that sets `sku-1`'s price to 50 and a `deleteOne` that removes `sku-3`, all in the same `bulkWrite`. Print inserted, matched, modified and deleted counts.",
          starter: `const result = db.prices.bulkWrite([
  { insertOne: { document: { _id: "sku-4", price: 1 } } }
])
print(result.insertedCount, result.matchedCount, result.modifiedCount, result.deletedCount)`,
          expected: `1 1 1 1`,
          hints: [
            "Each operation is an object with one key naming the operation type.",
            "`{ updateOne: { filter, update } }` and `{ deleteOne: { filter } }`.",
          ],
          solution: `const result = db.prices.bulkWrite([
  { insertOne: { document: { _id: "sku-4", price: 1 } } },
  { updateOne: { filter: { _id: "sku-1" }, update: { $set: { price: 50 } } } },
  { deleteOne: { filter: { _id: "sku-3" } } }
])
print(result.insertedCount, result.matchedCount, result.modifiedCount, result.deletedCount)`,
          explain: "The result aggregates over every operation in the batch, which makes it easy to assert in code that exactly the expected number of documents changed.",
        },
        {
          id: "bulk-upsert",
          title: "Sync a price list with upserts",
          task: "Apply a price list for `sku-1` (exists), `sku-8` and `sku-9` (new) in one `bulkWrite`, so new SKUs are created and existing ones updated. Print the `upsertedCount` and `matchedCount`.",
          starter: `const prices = { "sku-1": 51, "sku-8": 8, "sku-9": 9 }
const result = db.prices.bulkWrite(
  Object.entries(prices).map(([id, price]) => ({ updateOne: { filter: { _id: id }, update: { $set: { price } } } }))
)
print(result.upsertedCount, result.matchedCount)`,
          expected: `2 1`,
          hints: [
            "Each `updateOne` operation takes an `upsert` flag next to `filter` and `update`.",
            "`{ updateOne: { filter, update, upsert: true } }`.",
          ],
          solution: `const prices = { "sku-1": 51, "sku-8": 8, "sku-9": 9 }
const result = db.prices.bulkWrite(
  Object.entries(prices).map(([id, price]) => ({ updateOne: { filter: { _id: id }, update: { $set: { price } }, upsert: true } }))
)
print(result.upsertedCount, result.matchedCount)`,
          explain: "`sku-1` matched and was updated, while `sku-8` and `sku-9` matched nothing and were inserted. This idempotent \"make the database look like this list\" import is one of the most common uses of `bulkWrite`.",
        },
        {
          id: "unordered-failure",
          title: "Keep going past a failure",
          task: "The batch inserts `n1`, then a duplicate of `sku-1`, then `n2`. The default ordered batch stops at the duplicate and never inserts `n2`. Make it unordered, and print the number of write errors, the inserted count from the error's `result`, and the collection size.",
          starter: `try {
  db.prices.bulkWrite([
    { insertOne: { document: { _id: "n1", price: 1 } } },
    { insertOne: { document: { _id: "sku-1", price: 1 } } },
    { insertOne: { document: { _id: "n2", price: 1 } } }
  ])
} catch (err) {
  print(err.writeErrors.length, err.result.insertedCount, db.prices.countDocuments())
}`,
          expected: `1 2 5`,
          hints: [
            "`bulkWrite` takes an options object after the operations array.",
            "`{ ordered: false }`.",
          ],
          solution: `try {
  db.prices.bulkWrite([
    { insertOne: { document: { _id: "n1", price: 1 } } },
    { insertOne: { document: { _id: "sku-1", price: 1 } } },
    { insertOne: { document: { _id: "n2", price: 1 } } }
  ], { ordered: false })
} catch (err) {
  print(err.writeErrors.length, err.result.insertedCount, db.prices.countDocuments())
}`,
          explain: "Ordered mode stopped after `n1` (1 inserted, 4 documents in total). Unordered mode reported the one failed operation but still inserted `n2`, giving 2 inserted and 5 documents. Nothing is rolled back either way.",
        },
      ],
      interview: [
        { q: "What does bulkWrite offer over a loop of single operations?", a: "It sends many operations, of mixed types (insert, update, replace, delete, upsert), in one or a few network round trips, which cuts latency dramatically, and it returns aggregate counts. It also lets you choose ordered or unordered execution." },
        { q: "What is the difference between ordered and unordered bulk writes?", a: "Ordered runs the operations sequentially and stops at the first error. Unordered can run them in any order or in parallel and continues past errors, collecting all failures at the end. Unordered is faster and right for independent operations; ordered is right when later operations depend on earlier ones." },
        { q: "If a bulk write partly fails, what happens to the operations that succeeded?", a: "They stay applied: bulkWrite is not a transaction. The thrown MongoBulkWriteError tells you which operations failed (writeErrors) and what succeeded (result). If you need all-or-nothing, run the bulk write inside a transaction." },
      ],
    },
    {
      id: "time-series-collections",
      title: "Time series collections",
      summary: "Store measurements efficiently, query them by sensor and time, and expire old data automatically.",
      minutes: 30,
      setup: `db.dropDatabase()
db.createCollection("readings", { timeseries: { timeField: "ts", metaField: "sensor" } })
db.readings.insertMany([
  { sensor: "s1", ts: ISODate("2024-05-01T10:00:00Z"), temp: 20 },
  { sensor: "s1", ts: ISODate("2024-05-01T10:20:00Z"), temp: 22 },
  { sensor: "s1", ts: ISODate("2024-05-01T10:40:00Z"), temp: 24 },
  { sensor: "s1", ts: ISODate("2024-05-01T11:00:00Z"), temp: 21 },
  { sensor: "s1", ts: ISODate("2024-05-01T11:20:00Z"), temp: 23 },
  { sensor: "s1", ts: ISODate("2024-05-01T11:40:00Z"), temp: 25 },
  { sensor: "s2", ts: ISODate("2024-05-01T10:00:00Z"), temp: 30 },
  { sensor: "s2", ts: ISODate("2024-05-01T10:30:00Z"), temp: 31 },
  { sensor: "s2", ts: ISODate("2024-05-01T11:00:00Z"), temp: 32 }
])`,
      theory: [
        { type: "p", text: "Measurements that arrive continuously, such as sensor readings, metrics, prices and logs, are a special workload: huge volumes, written once, queried by time range and by source. A **time series collection** is a collection type that MongoDB stores in an optimized, compressed, **bucketed** layout, the same idea as the bucket pattern but managed by the database." },
        { type: "code", label: "creating one", code: `db.createCollection("metrics", {
  timeseries: {
    timeField: "ts",          // required: a Date in every document
    metaField: "sensor",      // optional: identifies the source; documents with the same value are stored together
    granularity: "minutes"    // seconds | minutes | hours: how far apart readings usually are
  },
  expireAfterSeconds: 86400   // optional: automatically delete data older than a day
})` },
        { type: "list", items: [
          "You insert and query it like any collection. The bucketing is invisible.",
          "Put **identifying, rarely changing** values (sensor id, location) in `metaField`, and the **measured** values (temperature) as normal fields.",
          "MongoDB creates a **compound index on the metaField and time** automatically. Add secondary indexes only for other query patterns.",
          "Updates and deletes on time series collections are limited (they must target the metaField), because data is stored in buckets. These collections are for **append-mostly** data.",
        ] },
        { type: "h", text: "Querying" },
        { type: "p", text: "Range queries by source and time use that built-in index. For summaries, `$dateTrunc` rounds a date down to a unit (`hour`, `day`), which makes hourly or daily rollups a simple `$group`. `$setWindowFields` (Level 3) gives running averages and rates." },
        { type: "warn", text: "`granularity` is a hint that controls bucket sizes. Set it to match your real arrival rate: a wrong value produces buckets that are far too small or too large and loses much of the storage and query benefit." },
        { type: "tip", text: "If you only need one value per sensor per day and your volume is modest, an ordinary collection with the bucket pattern may be enough. Choose time series collections when the volume makes storage and index size the main cost." },
      ],
      example: {
        title: "Readings per sensor",
        code: `const rows = db.readings.aggregate([
  { $group: { _id: "$sensor", n: { $sum: 1 }, hottest: { $max: "$temp" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((r) => r._id + ":" + r.n + ":" + r.hottest).join(" "))`,
        output: `s1:6:25 s2:3:32`,
        notes: [
          "Nothing in the query shows that `readings` is a time series collection. The buckets are internal.",
        ],
      },
      challenges: [
        {
          id: "create-metrics",
          title: "Create a time series collection with retention",
          task: "Create a time series collection named `metrics` with `timeField: \"ts\"`, `metaField: \"sensor\"` and a retention of one day (86400 seconds). Print its collection `type` and its `expireAfterSeconds`.",
          starter: `const info = db.getCollectionInfos({ name: "metrics" })[0]
print(info ? info.type + " " + Number(info.options.expireAfterSeconds) : "missing")`,
          expected: `timeseries 86400`,
          hints: [
            "`db.createCollection(name, options)` with a `timeseries` option document.",
            "Put `expireAfterSeconds: 86400` next to `timeseries`, not inside it.",
          ],
          solution: `db.createCollection("metrics", { timeseries: { timeField: "ts", metaField: "sensor" }, expireAfterSeconds: 86400 })
const info = db.getCollectionInfos({ name: "metrics" })[0]
print(info ? info.type + " " + Number(info.options.expireAfterSeconds) : "missing")`,
          explain: "A time series collection must be created explicitly; you cannot convert a normal one. With `expireAfterSeconds`, MongoDB removes buckets whose newest reading is older than the retention period, so you do not need to write a clean-up job.",
        },
        {
          id: "hourly-average",
          title: "Hourly averages for one sensor",
          task: "Compute the average `temp` of sensor `s1` per hour using `$dateTrunc` with `unit: \"hour\"`. Print `HH:MM=average` for each hour in order, separated by spaces.",
          starter: `const rows = db.readings.aggregate([{ $match: { sensor: "s1" } }]).toArray()
print(rows.length)`,
          expected: `10:00=22 11:00=23`,
          hints: [
            "Group by `{ $dateTrunc: { date: \"$ts\", unit: \"hour\" } }` and average `\"$temp\"`.",
            "Sort by `_id`, and print `r._id.toISOString().slice(11, 16)` for the hour.",
          ],
          solution: `const rows = db.readings.aggregate([
  { $match: { sensor: "s1" } },
  { $group: { _id: { $dateTrunc: { date: "$ts", unit: "hour" } }, avg: { $avg: "$temp" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((r) => r._id.toISOString().slice(11, 16) + "=" + r.avg).join(" "))`,
          explain: "Readings of 20, 22 and 24 average 22 for the 10:00 hour, and 21, 23 and 25 average 23 for 11:00. `$dateTrunc` is what makes rollups to any time unit a one-line group key.",
        },
        {
          id: "sensor-time-range",
          title: "Count readings in a time window",
          task: "Count the readings of sensor `s2` from `10:15` up to (not including) `11:30` on 1 May 2024 (UTC). Print the number.",
          starter: `print(db.readings.countDocuments({ sensor: "s2" }))`,
          expected: `2`,
          hints: [
            "Combine the sensor with a half-open range on `ts`.",
            "`ts: { $gte: ISODate(\"2024-05-01T10:15:00Z\"), $lt: ISODate(\"2024-05-01T11:30:00Z\") }`.",
          ],
          solution: `print(db.readings.countDocuments({
  sensor: "s2",
  ts: { $gte: ISODate("2024-05-01T10:15:00Z"), $lt: ISODate("2024-05-01T11:30:00Z") }
}))`,
          explain: "Only the 10:30 and 11:00 readings fall in the window (the 10:00 reading is too early). A filter on the meta field plus a time range is exactly what the automatic index is built for.",
        },
      ],
      interview: [
        { q: "What is a time series collection and when should you use one?", a: "A collection type optimized for measurements over time. MongoDB stores the data in compressed buckets grouped by a metaField and time, creates the supporting index automatically, and supports automatic expiry. Use it for high-volume, append-mostly data such as sensor readings, metrics or prices, queried by source and time range." },
        { q: "What goes in the metaField?", a: "Values that identify the source of the measurements and rarely change, such as a sensor id, device or location. Readings with the same metaField value are bucketed together, so putting a frequently changing value there defeats the bucketing. The measured values should be normal top-level fields." },
        { q: "How do you roll up time series data into hourly or daily summaries?", a: "Aggregate with $group on a $dateTrunc expression (date: the time field, unit: hour or day) and accumulators such as $avg, $min and $max. For rolling values use $setWindowFields, and for permanent summaries write the results into another collection with $merge." },
      ],
    },
    {
      id: "shard-key-design",
      title: "Sharding and choosing a shard key",
      summary: "How sharding spreads data, what makes a shard key good, and how to test candidate keys against your own data.",
      minutes: 30,
      setup: `db.dropDatabase()
db.events.insertMany(Array.from({ length: 300 }, (_, i) => ({ _id: i + 1, userId: 1 + (i % 50), country: i % 10 < 6 ? "IN" : ["US", "DE", "BR", "JP"][i % 4], createdAt: new Date(Date.UTC(2024, 0, 1) + i * 60000) })))`,
      theory: [
        { type: "p", text: "A replica set holds a full copy of the data on each node, so it scales **reads** and availability but not the size of the data set or the write throughput of a single primary. **Sharding** splits a collection across several replica sets (**shards**), so data size and writes scale **horizontally**. Applications connect to a **`mongos`** router, which sends each operation to the shards that hold the relevant data." },
        { type: "p", text: "Which shard holds a document is decided by the **shard key**: one or more fields that every document has. MongoDB divides the key space into **chunks** and spreads them over the shards, and a **balancer** moves chunks to keep the shards even." },
        { type: "code", label: "enabling sharding (a sharded cluster is required; not run here)", code: `sh.shardCollection("shop.events", { userId: "hashed" })     // hashed key: even spread
sh.shardCollection("shop.orders", { customerId: 1, _id: 1 }) // ranged compound key: range queries stay on few shards` },
        { type: "h", text: "What makes a good shard key" },
        { type: "list", items: [
          "**High cardinality**: many distinct values. With only 5 countries you can never spread data over more than 5 chunks, no matter how many shards you add.",
          "**Low frequency**: no single value dominates. If 60% of documents share one value, all of them land in one chunk (a *jumbo chunk*) that cannot be split.",
          "**Non-monotonic**: a key that only increases (a timestamp, an ObjectId) sends **every new insert to the last chunk**, so one shard takes all writes: a hot shard. Hash the key, or add a high-cardinality prefix.",
          "**Matches your queries**: a query that includes the shard key is **targeted** at one shard; one that does not is **scatter-gather** across all of them.",
        ] },
        { type: "warn", text: "The shard key is hard to change: you can **reshard** since MongoDB 5.0, but it copies the whole collection and is a heavy operation. Test candidate keys on real data before you shard, and do not shard until a single replica set can no longer cope." },
        { type: "tip", text: "A **hashed** shard key spreads inserts evenly but turns range queries on that key into scatter-gather. A **compound ranged** key such as `{ customerId: 1, _id: 1 }` keeps one customer's data together while the `_id` suffix keeps it splittable." },
      ],
      example: {
        title: "How many distinct values does each candidate have?",
        code: `const distinct = (field) => db.events.distinct(field).length
print(distinct("country"), distinct("userId"), distinct("createdAt"))`,
        output: `5 50 300`,
        notes: [
          "`country` has only 5 values, so it is a poor shard key by itself. `userId` has 50, and `createdAt` has one per document.",
          "Cardinality is necessary but not sufficient: `createdAt` has the most values, but it only ever increases.",
        ],
      },
      challenges: [
        {
          id: "check-cardinality",
          title: "Measure the cardinality of each candidate",
          task: "For the candidate shard keys `country`, `userId` and `createdAt`, print the number of distinct values of each, in that order, separated by spaces.",
          starter: `// TODO: count the distinct values of country, userId and createdAt
print("not measured yet")`,
          expected: `5 50 300`,
          hints: [
            "`distinct(field)` returns an array of the unique values.",
            "Print the `.length` of each result.",
          ],
          solution: `print(db.events.distinct("country").length, db.events.distinct("userId").length, db.events.distinct("createdAt").length)`,
          explain: "With 5 values, `country` allows at most 5 chunks. `userId` offers 50 and `createdAt` 300, so by cardinality alone either of those two would spread well.",
        },
        {
          id: "find-the-hot-value",
          title: "Find the value that dominates",
          task: "Find the most frequent `country` and how many events carry it. Print it as `country=count`.",
          starter: `const rows = db.events.aggregate([{ $group: { _id: "$country", n: { $sum: 1 } } }]).toArray()
print(rows.length)`,
          expected: `IN=180`,
          hints: [
            "Group by country and count, then sort by the count descending.",
            "`{ $sort: { n: -1 } }` then `{ $limit: 1 }`.",
          ],
          solution: `const rows = db.events.aggregate([
  { $group: { _id: "$country", n: { $sum: 1 } } },
  { $sort: { n: -1 } },
  { $limit: 1 }
]).toArray()
print(rows[0]._id + "=" + rows[0].n)`,
          explain: "180 of 300 events (60%) are from India. Sharded on `country`, all of those documents would hash to the same chunk, which could neither split nor move, and one shard would carry most of the data and the load.",
        },
        {
          id: "monotonic-key",
          title: "Is the timestamp a safe shard key?",
          task: "Events are inserted in `_id` order. Check whether `createdAt` **strictly increases** with `_id` across all events and print `true` or `false`. If it does, a ranged shard key on it would send every new insert to the same shard.",
          starter: `// TODO: decide whether createdAt always increases with _id
print("unknown")`,
          expected: `true`,
          hints: [
            "Load the events sorted by `_id`.",
            "Use `every` and compare each event's `createdAt` with the previous one's.",
          ],
          solution: `const docs = db.events.find().sort({ _id: 1 }).toArray()
print(docs.every((d, i) => i === 0 || d.createdAt > docs[i - 1].createdAt))`,
          explain: "A key that only grows is a **monotonic** key. All new documents fall into the highest chunk, so one shard takes every write while the others sit idle. Hashing the key, or leading a compound key with a well-spread field such as `userId`, avoids the hot shard.",
        },
      ],
      interview: [
        { q: "What makes a good shard key?", a: "High cardinality (many distinct values so data can spread across many chunks), low frequency (no value dominates and creates an unsplittable jumbo chunk), non-monotonic (so inserts spread across shards instead of piling onto the last chunk), and alignment with your common queries so most operations include the key and are routed to one shard." },
        { q: "What is the difference between a hashed and a ranged shard key?", a: "A hashed key distributes documents pseudo-randomly, which spreads inserts evenly and suits monotonically increasing values, but range queries on it must go to every shard. A ranged key keeps adjacent values together, which makes range queries targeted, but can create hot spots if the values are skewed or monotonic." },
        { q: "What is the difference between a targeted query and a scatter-gather query?", a: "A targeted query includes the shard key (or a prefix of it), so mongos routes it to only the shards that hold that data. A query without the shard key must be sent to every shard and the results merged, which costs more and scales worse as shards are added." },
      ],
    },
    {
      id: "capstone-order-system",
      title: "Capstone: an order system",
      summary: "Validation, an all-or-nothing order transaction, an index for the status feed, and a revenue report: the whole track in one scenario.",
      minutes: 40,
      setup: `db.dropDatabase()
db.products.insertMany([
  { _id: "sku-1", name: "Notebook", price: 120, stock: 10 },
  { _id: "sku-2", name: "Pen", price: 10, stock: 3 },
  { _id: "sku-3", name: "Folder", price: 35, stock: 25 }
])
db.orders.insertMany([
  { _id: "o1", status: "placed", placed: ISODate("2024-06-01T10:00:00Z"), lines: [{ sku: "sku-1", qty: 2, price: 120 }, { sku: "sku-2", qty: 1, price: 10 }] },
  { _id: "o2", status: "shipped", placed: ISODate("2024-06-02T10:00:00Z"), lines: [{ sku: "sku-3", qty: 4, price: 35 }] },
  { _id: "o3", status: "placed", placed: ISODate("2024-06-03T10:00:00Z"), lines: [{ sku: "sku-1", qty: 1, price: 120 }, { sku: "sku-3", qty: 2, price: 35 }] },
  { _id: "o4", status: "placed", placed: ISODate("2024-06-04T10:00:00Z"), lines: [{ sku: "sku-2", qty: 5, price: 10 }] }
])`,
      theory: [
        { type: "p", text: "This lesson has no new concepts. It asks you to apply four of the earlier ones to one small shop, the way they combine in a real service. Each challenge is independent; together they cover the decisions you would make building an order backend." },
        { type: "list", items: [
          "**Modeling.** Orders **embed** their lines, copying the unit `price` onto each line (an extended reference), because an order must keep the price that was charged even if the product price later changes. Products are **referenced** by `sku`.",
          "**Validation.** The database should refuse an invoice with no lines or an unknown status, whatever service sends it (Level 2).",
          "**Atomicity.** Placing an order touches several products and the orders collection, and it must be all or nothing, so it needs a **transaction** (Level 5). The stock check lives in the update **filter** so stock can never go negative (Level 5).",
          "**Indexes and aggregation.** A \"newest orders by status\" feed needs an equality-then-sort index (Level 4), and the revenue report is `$unwind` and `$group` (Level 3).",
        ] },
        { type: "warn", text: "A transaction callback must **throw** to roll back. Returning a normal error value, or catching the error inside the callback, makes the transaction commit the partial work. Catch outside `withTransaction`, as the exercise does." },
        { type: "tip", text: "When a design decision is unclear, write down the queries first: placing an order, listing orders by status, reporting revenue. The queries tell you what to embed, what to reference and what to index." },
      ],
      example: {
        title: "Order totals from the embedded lines",
        code: `const rows = db.orders.aggregate([
  { $set: { total: { $sum: { $map: { input: "$lines", as: "l", in: { $multiply: ["$$l.qty", "$$l.price"] } } } } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((o) => o._id + "=" + o.total).join(" "))`,
        output: `o1=250 o2=140 o3=190 o4=50`,
        notes: [
          "Because each line carries its own price, the total of an old order never changes when a product's current price does.",
        ],
      },
      challenges: [
        {
          id: "validate-invoices",
          title: "Reject an invoice with no lines",
          task: "Create an `invoices` collection with a `$jsonSchema` validator: `lines` must be an array with at least one element (`minItems: 1`), and `status` must be one of `draft`, `sent`, `paid`. Then the insert below must fail; print its error code.",
          starter: `try {
  db.invoices.insertOne({ number: "INV-1", lines: [], status: "draft" })
  print("inserted")
} catch (err) {
  print(err.code)
}`,
          expected: `121`,
          hints: [
            "Create the collection with `db.createCollection(\"invoices\", { validator: { $jsonSchema: { ... } } })` before the insert.",
            "Under `properties`: `lines: { bsonType: \"array\", minItems: 1 }` and `status: { enum: [\"draft\", \"sent\", \"paid\"] }`.",
          ],
          solution: `db.createCollection("invoices", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["number", "lines", "status"],
      properties: {
        lines: { bsonType: "array", minItems: 1 },
        status: { enum: ["draft", "sent", "paid"] }
      }
    }
  }
})
try {
  db.invoices.insertOne({ number: "INV-1", lines: [], status: "draft" })
  print("inserted")
} catch (err) {
  print(err.code)
}`,
          explain: "An invoice without lines is meaningless, and now no client, script or future service can create one. The database enforces the invariant once, instead of every application re-implementing it.",
        },
        {
          id: "all-or-nothing-order",
          title: "Place an order all or nothing",
          task: "`placeOrder` checks stock with a guarded update per line, then inserts the order. Order `o6` asks for 3 notebooks and 5 pens, and only 2 pens remain, so it must fail **without keeping the 3 notebooks it already took**. Run the lines and the insert inside one transaction (use the session's database handle) and keep the outer `try`/`catch`. The program prints both results and the final stock.",
          starter: `const placeOrder = (orderId, lines) => {
  try {
    for (const line of lines) {
      const result = db.products.updateOne({ _id: line.sku, stock: { $gte: line.qty } }, { $inc: { stock: -line.qty } })
      if (result.modifiedCount !== 1) throw new Error("out of stock: " + line.sku)
    }
    db.orders.insertOne({ _id: orderId, status: "placed", placed: new Date(), lines })
    return "placed"
  } catch (err) {
    return err.message
  }
}
print(placeOrder("o5", [{ sku: "sku-1", qty: 2, price: 120 }, { sku: "sku-2", qty: 1, price: 10 }]), "|", placeOrder("o6", [{ sku: "sku-1", qty: 3, price: 120 }, { sku: "sku-2", qty: 5, price: 10 }]))
print(db.products.find().sort({ _id: 1 }).toArray().map((p) => p._id + "=" + p.stock).join(" "))`,
          expected: `placed | out of stock: sku-2
sku-1=8 sku-2=2 sku-3=25`,
          hints: [
            "Open a session, use `session.getDatabase(db.getName())` for the products and orders collections, and wrap the loop and the insert in `session.withTransaction(() => { ... })`.",
            "Keep the `try`/`catch` outside `withTransaction`, and end the session in a `finally` block.",
          ],
          solution: `const placeOrder = (orderId, lines) => {
  const session = db.getMongo().startSession()
  const database = session.getDatabase(db.getName())
  try {
    session.withTransaction(() => {
      for (const line of lines) {
        const result = database.products.updateOne({ _id: line.sku, stock: { $gte: line.qty } }, { $inc: { stock: -line.qty } })
        if (result.modifiedCount !== 1) throw new Error("out of stock: " + line.sku)
      }
      database.orders.insertOne({ _id: orderId, status: "placed", placed: new Date(), lines })
    })
    return "placed"
  } catch (err) {
    return err.message
  } finally {
    session.endSession()
  }
}
print(placeOrder("o5", [{ sku: "sku-1", qty: 2, price: 120 }, { sku: "sku-2", qty: 1, price: 10 }]), "|", placeOrder("o6", [{ sku: "sku-1", qty: 3, price: 120 }, { sku: "sku-2", qty: 5, price: 10 }]))
print(db.products.find().sort({ _id: 1 }).toArray().map((p) => p._id + "=" + p.stock).join(" "))`,
          explain: "`o5` succeeds: 10 notebooks become 8 and 3 pens become 2. `o6` takes 3 notebooks, then fails on the pens, and the transaction rolls the notebooks back, so `sku-1` stays at 8. Without the transaction (the starter) `sku-1` ends at 5: stock that no order owns.",
        },
        {
          id: "status-feed-index",
          title: "Index the newest-orders-by-status feed",
          task: "The orders page lists the newest `placed` orders first: `find({ status: \"placed\" }).sort({ placed: -1 })`. Create the index that serves it without an in-memory sort, and print whether the plan has a `SORT` stage.",
          starter: `const plan = db.orders.find({ status: "placed" }).sort({ placed: -1 }).limit(3).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          expected: `false`,
          hints: [
            "Equality field first, then the sort field.",
            "`db.orders.createIndex({ status: 1, placed: -1 })`.",
          ],
          solution: `db.orders.createIndex({ status: 1, placed: -1 })
const plan = db.orders.find({ status: "placed" }).sort({ placed: -1 }).limit(3).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          explain: "The ESR rule from Level 4 in one line: `status` is the equality, `placed` the sort. The index already holds each status's orders newest first, so the page reads three entries and stops.",
        },
        {
          id: "top-sellers",
          title: "Report the two best-selling products",
          task: "Unwind the order lines and compute revenue per `sku` (`qty` times the line's `price`). Print the top two as `sku=revenue`, biggest first, separated by spaces.",
          starter: `const rows = db.orders.aggregate([{ $unwind: "$lines" }]).toArray()
print(rows.length)`,
          expected: `sku-1=360 sku-3=210`,
          hints: [
            "After `$unwind`, group by `\"$lines.sku\"` and sum `{ $multiply: [\"$lines.qty\", \"$lines.price\"] }`.",
            "Sort by the revenue descending and `$limit: 2`.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $unwind: "$lines" },
  { $group: { _id: "$lines.sku", revenue: { $sum: { $multiply: ["$lines.qty", "$lines.price"] } } } },
  { $sort: { revenue: -1 } },
  { $limit: 2 }
]).toArray()
print(rows.map((r) => r._id + "=" + r.revenue).join(" "))`,
          explain: "`sku-1` sold 2 + 1 notebooks (360), `sku-3` sold 4 + 2 folders (210) and `sku-2` sold 1 + 5 pens (60). Using each line's own copied price means the report reflects what customers actually paid.",
        },
      ],
      interview: [
        { q: "In an order system, why copy the product price onto each order line instead of referencing the product?", a: "An order is a historical record: it must show the price that was charged at the time. If it only referenced the product, a later price change would silently rewrite the total of every past order. Copying the price (and often the name) onto the line is the extended reference pattern, applied deliberately." },
        { q: "How do you make placing an order safe when it decrements stock for several products?", a: "Put the stock check in each update's filter (stock >= qty) so stock cannot go negative, and run all the decrements plus the order insert in one transaction, throwing on any shortage so everything rolls back. Keep the transaction short, and retry on transient transaction errors." },
        { q: "How would you decide the indexes for the order service?", a: "List the queries the service runs: order by id, the orders of a customer newest first, the orders in a status newest first, and reports. Then design compound indexes with equality fields first, then the sort field, then ranges, check each with explain, and drop indexes that no query uses." },
      ],
    },
  ],
};

export default level;
