// MongoDB · Level 4 — Indexes & performance. Schema: see src/data/practice/index.js.
// Every setup starts with db.dropDatabase() and declares no variables (bulk data is generated with one Array.from expression).
// Plans are checked through numbers and stage names that are stable across the classic and slot-based engines:
// executionStats counters, and a JSON text search of the winning plan for "COLLSCAN", "IXSCAN" or "SORT".
const level = {
  id: "mongo-indexes",
  title: "Indexes & performance",
  summary: "How indexes work, compound index design (ESR), multikey and text indexes, partial and TTL indexes, and reading explain().",
  lessons: [
    {
      id: "single-field-indexes",
      title: "Indexes and explain() basics",
      summary: "Why a query scans the whole collection, how an index fixes it, and how to prove it with explain.",
      minutes: 30,
      setup: `db.dropDatabase()
db.users.insertMany(Array.from({ length: 200 }, (_, i) => ({ _id: i + 1, email: "user" + (i + 1) + "@corp.com", city: ["Mumbai", "Delhi", "Pune", "Chennai"][i % 4], age: 20 + (i % 41), plan: ["free", "pro", "team"][i % 3], active: i % 5 !== 0 })))`,
      theory: [
        { type: "p", text: "Without an index, MongoDB answers a query by reading **every document** in the collection and testing it against the filter: a **collection scan** (`COLLSCAN`). That is fine for 200 documents and a disaster for 200 million. An **index** is a sorted structure (a B-tree) of one or more fields, each entry pointing at its document, so the server can jump straight to the matches." },
        { type: "code", label: "creating and listing indexes", code: `db.users.createIndex({ email: 1 })                  // ascending index on email
db.users.createIndex({ email: 1 }, { unique: true }) // reject duplicates
db.users.getIndexes()                                // [ { name: "_id_" ... }, { name: "email_1" ... } ]
db.users.dropIndex("email_1")                        // by name` },
        { type: "p", text: "Every collection already has a unique index on `_id`. The default index name is the fields joined with their direction, such as `email_1` or `age_-1`." },
        { type: "h", text: "Proving it with explain" },
        { type: "p", text: "`find(...).explain(\"executionStats\")` runs the query and reports what happened. Two things matter most: the **winning plan** (`COLLSCAN` means no index was used, `IXSCAN` means one was) and the counters in `executionStats`." },
        { type: "list", items: [
          "`nReturned`: documents the query returned.",
          "`totalKeysExamined`: index entries read.",
          "`totalDocsExamined`: documents read from the collection.",
          "A healthy query has `totalDocsExamined` close to `nReturned`. A big gap means the server did a lot of work to throw most of it away.",
        ] },
        { type: "warn", text: "Indexes are not free. Every insert, update of an indexed field and delete must also update **every index**, and indexes take memory and disk. Index the queries you actually run, check that each index is used, and drop the ones that are not." },
        { type: "tip", text: "Plan output differs between server versions (the \"slot-based\" engine nests the plan one level deeper). The examples here avoid reading the plan's structure: they check the counters, or search the plan text for a stage name, which works everywhere." },
      ],
      example: {
        title: "Before and after an index",
        code: `const explainOf = (filter) => db.users.find(filter).explain("executionStats")
const usedStage = (explain, name) => JSON.stringify(explain.queryPlanner.winningPlan).includes('"' + name + '"')
const before = explainOf({ email: "user77@corp.com" })
print(before.executionStats.totalDocsExamined, usedStage(before, "COLLSCAN"))
db.users.createIndex({ email: 1 })
const after = explainOf({ email: "user77@corp.com" })
print(after.executionStats.totalDocsExamined, usedStage(after, "IXSCAN"))`,
        output: `200 true
1 true`,
        notes: [
          "Without an index, finding one user read all 200 documents. With the index, it read exactly one.",
          "`usedStage` searches the plan's JSON text for a stage name. It is a handy trick that does not depend on how deep the plan is nested.",
        ],
      },
      challenges: [
        {
          id: "index-the-lookup",
          title: "Index a lookup by email",
          task: "Print how many documents the query for `user42@corp.com` examines. Make it examine exactly one.",
          starter: `const ex = db.users.find({ email: "user42@corp.com" }).explain("executionStats")
print(ex.executionStats.totalDocsExamined)`,
          expected: `1`,
          hints: [
            "Create the index before running the explained query.",
            "`db.users.createIndex({ email: 1 })`.",
          ],
          solution: `db.users.createIndex({ email: 1 })
const ex = db.users.find({ email: "user42@corp.com" }).explain("executionStats")
print(ex.executionStats.totalDocsExamined)`,
          explain: "The index maps each email straight to its document, so the server reads one index entry and one document instead of all 200. The same query on 20 million users would go from a scan of 20 million to one lookup.",
        },
        {
          id: "index-names",
          title: "Two indexes and their names",
          task: "Create an ascending index on `city` and a descending index on `age`. Print the names of all indexes on `users`, joined by commas.",
          starter: `print(db.users.getIndexes().map((i) => i.name).join(","))`,
          expected: `_id_,city_1,age_-1`,
          hints: [
            "Direction is `1` for ascending and `-1` for descending.",
            "Two `createIndex` calls, then the print.",
          ],
          solution: `db.users.createIndex({ city: 1 })
db.users.createIndex({ age: -1 })
print(db.users.getIndexes().map((i) => i.name).join(","))`,
          explain: "The default name is each field followed by its direction. Keep the defaults unless a name would exceed the length limit, because tools and `hint()` rely on them.",
        },
        {
          id: "unique-email",
          title: "Make duplicates impossible",
          task: "Product rules say emails must be unique. Add a unique index on `email`, so the duplicate insert below fails and prints its error code.",
          starter: `try {
  db.users.insertOne({ _id: 999, email: "user1@corp.com", city: "Pune", age: 30 })
  print("inserted")
} catch (err) {
  print(err.code)
}`,
          expected: `11000`,
          hints: [
            "`createIndex` takes an options object as its second argument.",
            "`{ unique: true }`, created before the insert.",
          ],
          solution: `db.users.createIndex({ email: 1 }, { unique: true })
try {
  db.users.insertOne({ _id: 999, email: "user1@corp.com", city: "Pune", age: 30 })
  print("inserted")
} catch (err) {
  print(err.code)
}`,
          explain: "A unique index is how MongoDB enforces uniqueness, and it is the only race-free way: checking with a `find` first lets two concurrent requests both pass. The error is the same 11000 you met with `_id`.",
        },
        {
          id: "drop-redundant",
          title: "Drop the redundant index",
          task: "A teammate created `{ city: 1 }` and `{ city: 1, age: 1 }`. The compound index already serves every query the first one does, so drop the redundant one. Print the remaining index names, joined by commas.",
          starter: `db.users.createIndex({ city: 1 })
db.users.createIndex({ city: 1, age: 1 })
print(db.users.getIndexes().map((i) => i.name).join(","))`,
          expected: `_id_,city_1_age_1`,
          hints: [
            "`dropIndex` takes the index name.",
            "The redundant one is `\"city_1\"`.",
          ],
          solution: `db.users.createIndex({ city: 1 })
db.users.createIndex({ city: 1, age: 1 })
db.users.dropIndex("city_1")
print(db.users.getIndexes().map((i) => i.name).join(","))`,
          explain: "An index on `{ city, age }` can answer any query on its **prefix** `city`, so a separate `{ city }` index only adds write cost and memory. Auditing for prefixes like this is the cheapest performance win in many databases.",
        },
      ],
      interview: [
        { q: "What is a collection scan and when is it a problem?", a: "With no usable index, MongoDB reads every document in the collection and tests the filter against each one (COLLSCAN in explain). It is fine for tiny collections and a serious problem as data grows, because the cost is proportional to the collection size on every query." },
        { q: "How do you check that a query uses an index and is efficient?", a: "Run explain(\"executionStats\"). The winning plan should show IXSCAN rather than COLLSCAN, and totalDocsExamined should be close to nReturned. A large gap between documents examined and returned, or a blocking SORT, means the index does not fit the query." },
        { q: "What does an index cost?", a: "Every write that touches an indexed field must update the index, and indexes consume RAM and disk. So each index slows writes and adds memory pressure; you want only the indexes your queries use, and you should drop redundant ones such as a single-field index that is a prefix of a compound index." },
      ],
    },
    {
      id: "compound-indexes-esr",
      title: "Compound indexes & the ESR rule",
      summary: "Field order in a compound index, serving a sort from the index, and the Equality-Sort-Range guideline.",
      minutes: 35,
      setup: `db.dropDatabase()
db.orders.insertMany(Array.from({ length: 300 }, (_, i) => ({ _id: i + 1, customerId: 1 + (i % 15), status: ["paid", "pending", "cancelled"][(i + Math.floor(i / 15)) % 3], total: 100 + ((i * 37) % 900), placed: new Date(Date.UTC(2024, 0, 1 + (i % 60), i % 24)) })))`,
      theory: [
        { type: "p", text: "A **compound index** covers several fields in a fixed order, for example `{ customerId: 1, status: 1, placed: -1 }`. Entries are sorted by `customerId`, then within each customer by `status`, then within that by `placed` descending. That order decides which queries the index can serve." },
        { type: "list", items: [
          "**Prefix rule**: the index serves queries on its leading fields: `customerId`; `customerId` and `status`; or all three. A query on `status` alone cannot use it, because entries are not sorted by `status` globally.",
          "**Sort support**: if the index order matches the requested sort, MongoDB reads results already ordered and skips the expensive in-memory `SORT` stage. After equality conditions on the leading fields, the next index field can provide the sort.",
          "**Direction**: a single-field index serves a sort in either direction (it can be read backwards). In a compound index, directions must match the sort or its exact reverse.",
        ] },
        { type: "h", text: "The ESR rule" },
        { type: "p", text: "For a query that filters and sorts, put the fields in this order: **E**quality fields first, then the **S**ort field, then **R**ange fields. Equality narrows to one contiguous slice, the sort field keeps that slice in the requested order, and the range is checked last, inside the already-sorted slice." },
        { type: "code", label: "ESR in practice", code: `// find({ status: "paid", total: { $gte: 500 } }).sort({ placed: -1 })
//         Equality        Range                          Sort
db.orders.createIndex({ status: 1, placed: -1, total: 1 })   // E, S, R: no SORT stage` },
        { type: "warn", text: "ESR avoids the blocking in-memory sort, but it is a guideline, not a law. With the range field before the sort field, the index scans fewer keys but MongoDB must sort the results itself. If the query is `limit`ed, or the range is very selective, measure both with `explain` before deciding." },
        { type: "tip", text: "Design indexes from your most frequent queries: list the filters and sort of each, apply ESR, then look for one compound index that serves several queries through its prefixes." },
      ],
      example: {
        title: "A sort served by the index",
        code: `const hasStage = (explain, name) => JSON.stringify(explain.queryPlanner.winningPlan).includes('"' + name + '"')
const feed = () => db.orders.find({ customerId: 7, status: "paid" }).sort({ placed: -1 }).explain()
print(hasStage(feed(), "SORT"))
db.orders.createIndex({ customerId: 1, status: 1, placed: -1 })
print(hasStage(feed(), "SORT"), hasStage(feed(), "IXSCAN"))`,
        output: `true
false true`,
        notes: [
          "Without the index the server collects matching orders and sorts them in memory (a `SORT` stage).",
          "With equality fields first and `placed` last, the index already holds each customer's paid orders newest first, so no sort is needed.",
        ],
      },
      challenges: [
        {
          id: "esr-order",
          title: "Put the sort before the range",
          task: "The query `find({ status: \"paid\", total: { $gte: 500 } }).sort({ placed: -1 })` needs an index that avoids an in-memory sort. The starter's field order forces one. Reorder the index fields by ESR and print whether the plan has a `SORT` stage.",
          starter: `db.orders.createIndex({ status: 1, total: 1, placed: -1 })
const plan = db.orders.find({ status: "paid", total: { $gte: 500 } }).sort({ placed: -1 }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          expected: `false`,
          hints: [
            "Equality is `status`, sort is `placed`, range is `total`.",
            "`{ status: 1, placed: -1, total: 1 }`.",
          ],
          solution: `db.orders.createIndex({ status: 1, placed: -1, total: 1 })
const plan = db.orders.find({ status: "paid", total: { $gte: 500 } }).sort({ placed: -1 }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          explain: "With `total` before `placed`, entries are ordered by total first, so the index cannot deliver them by `placed` and a SORT stage is needed. Moving `placed` ahead of the range lets the index return paid orders already sorted, and `total` is checked as a filter on the index keys.",
        },
        {
          id: "customer-feed",
          title: "A customer's newest pending orders",
          task: "The query below finds a customer's five newest pending orders. Create the single compound index that serves it, with no sort stage and no wasted reads. Print whether there is a `SORT`, the documents examined and the number returned.",
          starter: `const ex = db.orders.find({ customerId: 3, status: "pending" }).sort({ placed: -1 }).limit(5).explain("executionStats")
const sorted = JSON.stringify(ex.queryPlanner.winningPlan).includes('"SORT"')
print(sorted, ex.executionStats.totalDocsExamined, ex.executionStats.nReturned)`,
          expected: `false 5 5`,
          hints: [
            "Both filters are equalities, and the sort is on `placed`.",
            "`{ customerId: 1, status: 1, placed: -1 }`.",
          ],
          solution: `db.orders.createIndex({ customerId: 1, status: 1, placed: -1 })
const ex = db.orders.find({ customerId: 3, status: "pending" }).sort({ placed: -1 }).limit(5).explain("executionStats")
const sorted = JSON.stringify(ex.queryPlanner.winningPlan).includes('"SORT"')
print(sorted, ex.executionStats.totalDocsExamined, ex.executionStats.nReturned)`,
          explain: "Before the index, the server read all 300 orders to find and sort the matches. With it, MongoDB jumps to the customer and status slice, reads the first five entries (already newest first) and stops: five documents examined for five returned.",
        },
        {
          id: "read-index-backwards",
          title: "One direction serves both",
          task: "Create a single-field **ascending** index on `placed`, then print whether the plan for the **newest three** orders (`sort({ placed: -1 }).limit(3)`) has a `SORT` stage.",
          starter: `const plan = db.orders.find().sort({ placed: -1 }).limit(3).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          expected: `false`,
          hints: [
            "You only need an ascending index; a descending sort can read it backwards.",
            "`db.orders.createIndex({ placed: 1 })` before the explain.",
          ],
          solution: `db.orders.createIndex({ placed: 1 })
const plan = db.orders.find().sort({ placed: -1 }).limit(3).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"SORT"'))`,
          explain: "A B-tree can be walked in either direction, so a single-field index serves both sort orders. Direction only matters in a compound index, where mixed directions (`a: 1, b: -1`) must match the query's sort or its exact reverse.",
        },
        {
          id: "prefix-covers",
          title: "One compound index, several queries",
          task: "Create one compound index on `customerId` then `status`, and print how many of these three filters use an index scan: `{ customerId: 4 }`, `{ customerId: 4, status: \"paid\" }` and `{ status: \"paid\" }`.",
          starter: `const filters = [{ customerId: 4 }, { customerId: 4, status: "paid" }, { status: "paid" }]
const usingIndex = filters.filter((f) => JSON.stringify(db.orders.find(f).explain().queryPlanner.winningPlan).includes('"IXSCAN"'))
print(usingIndex.length)`,
          expected: `2`,
          hints: [
            "The index serves queries on its leading fields.",
            "`{ customerId: 1, status: 1 }` serves the first two filters but not the third.",
          ],
          solution: `db.orders.createIndex({ customerId: 1, status: 1 })
const filters = [{ customerId: 4 }, { customerId: 4, status: "paid" }, { status: "paid" }]
const usingIndex = filters.filter((f) => JSON.stringify(db.orders.find(f).explain().queryPlanner.winningPlan).includes('"IXSCAN"'))
print(usingIndex.length)`,
          explain: "`customerId` alone and `customerId` plus `status` are prefixes of the index. A query on `status` alone is not: entries are ordered by customer first, so matching `status` would mean reading the whole index, and the planner falls back to a collection scan.",
        },
      ],
      interview: [
        { q: "What is the ESR rule?", a: "A guideline for ordering fields in a compound index for queries that filter and sort: Equality fields first, then the Sort field, then Range fields. Equality narrows to a contiguous slice, the sort field keeps that slice in order (no in-memory sort), and the range is applied last within it." },
        { q: "Why can't an index on (a, b) help a query that filters only on b?", a: "Entries are sorted by a first, and b only within each value of a. The matching b values are scattered across the whole index, so MongoDB cannot seek to them. Compound indexes serve queries on a prefix of their fields: a, or a and b." },
        { q: "Does the sort direction in an index matter?", a: "For a single-field index, no: the index can be read in either direction. For a compound index, the directions must match the requested sort or be its exact reverse, so { a: 1, b: -1 } serves sort({ a: 1, b: -1 }) and sort({ a: -1, b: 1 }) but not sort({ a: 1, b: 1 })." },
      ],
    },
    {
      id: "multikey-and-text",
      title: "Multikey & text indexes",
      summary: "Indexing array fields, and searching natural-language text with a text index and relevance scores.",
      minutes: 30,
      setup: `db.dropDatabase()
db.articles.insertMany([
  { _id: 1, title: "Introduction to indexes", body: "An index speeds up queries", tags: ["db", "beginner"] },
  { _id: 2, title: "Query performance tuning", body: "Use explain to find slow queries and missing indexes", tags: ["db", "performance"] },
  { _id: 3, title: "Cooking with cast iron", body: "Season the pan and cook slowly", tags: ["food"] },
  { _id: 4, title: "Schema design basics", body: "Model documents around the queries you run", tags: ["db", "modeling"] },
  { _id: 5, title: "Slow pan fried noodles", body: "Fry the noodles in a hot pan", tags: ["food", "quick"] },
  { _id: 6, title: "Replica set basics", body: "A replica set keeps copies of data on several servers", tags: ["db", "ops"] }
])`,
      theory: [
        { type: "h", text: "Multikey indexes" },
        { type: "p", text: "Create an index on an **array field** and MongoDB automatically makes it a **multikey index**: one index entry per array element. A query for `{ tags: \"db\" }` then finds the documents through the entry for `\"db\"`. Nothing special is needed in the query." },
        { type: "list", items: [
          "A compound index can contain **at most one array field**, otherwise the number of entries would be the product of the array lengths.",
          "Indexes on arrays of embedded documents work through dot notation: `{ \"items.sku\": 1 }`.",
          "Multikey indexes are bigger than ordinary ones, since each document adds one entry per element.",
        ] },
        { type: "h", text: "Text indexes" },
        { type: "p", text: "A **text index** supports word search over string fields. It tokenizes the text, drops stop words (\"the\", \"and\"), and **stems** words so that `indexes`, `indexed` and `index` all match each other. You search with `$text`, and a collection can have only **one** text index (covering as many fields as you like)." },
        { type: "code", label: "text search", code: `db.articles.createIndex({ title: "text", body: "text" })
db.articles.find({ $text: { $search: "index" } })               // any of the words
db.articles.find({ $text: { $search: "pan -noodles" } })        // "pan" but not "noodles"
db.articles.find({ $text: { $search: "\\"replica set\\"" } })      // an exact phrase
db.articles.find({ $text: { $search: "pan noodles" } }, { score: { $meta: "textScore" } }).sort({ score: { $meta: "textScore" } })` },
        { type: "warn", text: "Text search is basic: no typo tolerance, no custom analyzers, and weak ranking. For real search features (autocomplete, fuzzy matching, facets), use **Atlas Search** or a dedicated search engine." },
        { type: "tip", text: "`textScore` ranks results by how often and where the terms occur. Project it with `{ $meta: \"textScore\" }` and sort by the same expression to get best matches first." },
      ],
      example: {
        title: "A multikey lookup and a text search",
        code: `db.articles.createIndex({ tags: 1 })
const plan = db.articles.find({ tags: "db" }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"isMultiKey":true'))
db.articles.createIndex({ title: "text", body: "text" })
const ids = db.articles.find({ $text: { $search: "replica" } }).toArray().map((a) => a._id)
print(ids.join(", "))`,
        output: `true
6`,
        notes: [
          "`isMultiKey: true` in the plan confirms the index holds one entry per tag.",
          "The text search found the \"Replica set basics\" article using the word in its title and body.",
        ],
      },
      challenges: [
        {
          id: "index-the-tags",
          title: "Index an array field",
          task: "Create an index on `tags` so the query for `{ tags: \"db\" }` runs as a **multikey** index scan. Print whether the plan reports `isMultiKey: true`.",
          starter: `const plan = db.articles.find({ tags: "db" }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"isMultiKey":true'))`,
          expected: `true`,
          hints: [
            "You create it exactly as for any other field.",
            "`db.articles.createIndex({ tags: 1 })` before the explain.",
          ],
          solution: `db.articles.createIndex({ tags: 1 })
const plan = db.articles.find({ tags: "db" }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"isMultiKey":true'))`,
          explain: "MongoDB detects the array values and turns the index into a multikey index on its own. There is no setting to choose: indexing an array field simply gives one entry per element.",
        },
        {
          id: "text-search-index",
          title: "Search the text",
          task: "Create a text index on `title` and `body`, then search for the word `index`. Print the matching article ids in order, separated by commas.",
          starter: `const ids = db.articles.find({ title: /index/i }).sort({ _id: 1 }).toArray().map((a) => a._id)
print(ids.join(", "))`,
          expected: `1, 2`,
          hints: [
            "A text index lists each field with the value `\"text\"`.",
            "Query with `{ $text: { $search: \"index\" } }`, and sort by `_id` for a stable order.",
          ],
          solution: `db.articles.createIndex({ title: "text", body: "text" })
const ids = db.articles.find({ $text: { $search: "index" } }).sort({ _id: 1 }).toArray().map((a) => a._id)
print(ids.join(", "))`,
          explain: "Stemming makes `index`, `indexes` and `indexed` the same term, so article 2 (\"missing indexes\" in its body) matches along with article 1. The regex in the starter only looked at titles and only for the literal text.",
        },
        {
          id: "exclude-a-term",
          title: "Include one word, exclude another",
          task: "With the text index in place, search for articles about `pan` that do **not** mention `noodles`. Print the ids, separated by commas.",
          starter: `db.articles.createIndex({ title: "text", body: "text" })
const ids = db.articles.find({ body: /pan/ }).sort({ _id: 1 }).toArray().map((a) => a._id)
print(ids.join(", "))`,
          expected: `3`,
          hints: [
            "In a `$search` string, a leading minus removes documents containing that word.",
            "`{ $text: { $search: \"pan -noodles\" } }`.",
          ],
          solution: `db.articles.createIndex({ title: "text", body: "text" })
const ids = db.articles.find({ $text: { $search: "pan -noodles" } }).sort({ _id: 1 }).toArray().map((a) => a._id)
print(ids.join(", "))`,
          explain: "Articles 3 and 5 both contain `pan`, but article 5 also contains `noodles` (in its title and body), so the `-noodles` term removes it, leaving only the cast iron article.",
        },
        {
          id: "best-match-first",
          title: "Rank by relevance",
          task: "Search for `pan noodles` and return the best matches first, using the `textScore` metadata for both the projection and the sort. Print the ids in score order, separated by commas.",
          starter: `db.articles.createIndex({ title: "text", body: "text" })
const ids = db.articles.find({ $text: { $search: "pan noodles" } }).sort({ _id: 1 }).toArray().map((a) => a._id)
print(ids.join(", "))`,
          expected: `5, 3`,
          hints: [
            "Project the score: `{ score: { $meta: \"textScore\" } }` as the second argument of `find`.",
            "Then `.sort({ score: { $meta: \"textScore\" } })`.",
          ],
          solution: `db.articles.createIndex({ title: "text", body: "text" })
const ids = db.articles
  .find({ $text: { $search: "pan noodles" } }, { score: { $meta: "textScore" } })
  .sort({ score: { $meta: "textScore" } })
  .toArray()
  .map((a) => a._id)
print(ids.join(", "))`,
          explain: "Article 5 contains both words several times, article 3 only `pan`, so its score is higher and it comes first. Without the sort, text search results have no relevance order, so you must ask for one.",
        },
      ],
      interview: [
        { q: "What is a multikey index?", a: "An index on an array field, where MongoDB stores one index entry per array element so queries that match an element can use the index. It is created automatically when you index an array field; a compound index may include at most one array field, and multikey indexes are larger than regular ones." },
        { q: "How does a MongoDB text index work, and what are its limits?", a: "It tokenizes string fields, removes stop words and stems terms, so $text searches match word variants. You can have one text index per collection, searches support phrases, exclusions and textScore ranking. It has no fuzzy matching, limited language control and basic relevance, so product search usually needs Atlas Search or a search engine." },
        { q: "Can you build a compound index on two array fields?", a: "No. A compound index may contain at most one array field, because MongoDB would have to store an entry for every combination of elements from both arrays (a Cartesian product), which would explode in size. Create separate indexes or restructure the data." },
      ],
    },
    {
      id: "partial-ttl-hidden",
      title: "Partial, TTL & hidden indexes",
      summary: "Index only the documents you query, expire documents automatically, and test dropping an index safely.",
      minutes: 30,
      setup: `db.dropDatabase()
db.accounts.insertMany([
  { _id: 1, email: "a@x.com", active: true },
  { _id: 2, email: "a@x.com", active: false },
  { _id: 3, email: "b@x.com", active: true }
])
db.sessions.insertMany([
  { _id: 1, userId: 1, createdAt: ISODate("2024-05-01T10:00:00Z") },
  { _id: 2, userId: 2, createdAt: ISODate("2024-05-01T11:00:00Z") }
])
db.users.insertMany(Array.from({ length: 100 }, (_, i) => ({ _id: i + 1, email: "user" + (i + 1) + "@corp.com", city: ["Mumbai", "Delhi", "Pune", "Chennai"][i % 4], active: i % 4 !== 0 })))
db.users.createIndex({ city: 1 })`,
      theory: [
        { type: "p", text: "An index does not have to cover every document, or live forever. Index options let you shrink an index, make it expire data, and turn it off without losing it." },
        { type: "h", text: "Partial indexes" },
        { type: "p", text: "`partialFilterExpression` indexes only documents that match a filter. The index is smaller and cheaper to maintain, and it can also enforce a **conditional unique** rule such as \"email is unique among active accounts\". The planner uses a partial index only when the query's filter **implies** the index's filter, so the query must repeat the condition." },
        { type: "code", label: "partial and unique-partial", code: `db.users.createIndex({ email: 1 }, { partialFilterExpression: { active: true } })
db.accounts.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { active: true } })` },
        { type: "h", text: "TTL indexes" },
        { type: "p", text: "A **TTL index** on a date field deletes documents once that date is older than `expireAfterSeconds`. It is the built-in way to expire sessions, tokens and temporary data. A background task runs about once a minute, so deletion is not instant." },
        { type: "code", label: "TTL", code: `db.sessions.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 })   // delete 1 hour after createdAt` },
        { type: "h", text: "Hidden indexes" },
        { type: "p", text: "`db.users.hideIndex(\"city_1\")` makes the planner ignore an index while it **keeps maintaining it**. If nothing gets slower after a few days, drop it; if something does, `unhideIndex` brings it back instantly. Rebuilding a dropped index on a big collection can take hours, so hiding is the safe way to test." },
        { type: "warn", text: "A TTL index only works on a field holding a **date** (or an array of dates) and only deletes by that field. A missing field or a non-date value means the document never expires." },
        { type: "tip", text: "Sparse indexes (`sparse: true`) skip documents that lack the field, but partial indexes are more flexible and are the recommended replacement." },
      ],
      example: {
        title: "A partial index only helps queries that match its filter",
        code: `const usesIndex = (filter) => JSON.stringify(db.users.find(filter).explain().queryPlanner.winningPlan).includes('"IXSCAN"')
db.users.createIndex({ email: 1 }, { partialFilterExpression: { active: true } })
print(usesIndex({ email: "user5@corp.com", active: true }), usesIndex({ email: "user5@corp.com" }))`,
        output: `true false`,
        notes: [
          "With `active: true` in the query, MongoDB knows every match is in the index.",
          "Without it, a match might be an inactive document that the index does not contain, so the planner scans the collection instead.",
        ],
      },
      challenges: [
        {
          id: "partial-active-only",
          title: "Index only the active users",
          task: "Create an index on `email` that holds only active users. Print whether the query `{ email, active: true }` uses it, then whether the query `{ email }` (without `active`) does, as `first second`.",
          starter: `const usesIndex = (filter) => JSON.stringify(db.users.find(filter).explain().queryPlanner.winningPlan).includes('"IXSCAN"')
print(usesIndex({ email: "user5@corp.com", active: true }), usesIndex({ email: "user5@corp.com" }))`,
          expected: `true false`,
          hints: [
            "Use the `partialFilterExpression` option.",
            "`db.users.createIndex({ email: 1 }, { partialFilterExpression: { active: true } })`.",
          ],
          solution: `db.users.createIndex({ email: 1 }, { partialFilterExpression: { active: true } })
const usesIndex = (filter) => JSON.stringify(db.users.find(filter).explain().queryPlanner.winningPlan).includes('"IXSCAN"')
print(usesIndex({ email: "user5@corp.com", active: true }), usesIndex({ email: "user5@corp.com" }))`,
          explain: "The index skips the inactive users, which makes it smaller. The cost is that only queries that include `active: true` can use it, so a partial index suits a hot path you control, such as \"active customers\".",
        },
        {
          id: "unique-among-active",
          title: "Unique only among active accounts",
          task: "Accounts 1 and 2 share `a@x.com`, but account 2 is inactive. Create a unique index on `email` that only applies to active accounts, so it builds successfully. Then try to insert another **active** `a@x.com`; print `index created`, then the error code.",
          starter: `try {
  db.accounts.createIndex({ email: 1 }, { unique: true })
  print("index created")
} catch (err) {
  print("index failed", err.code)
}`,
          expected: `index created
11000`,
          hints: [
            "A plain unique index fails to build because two documents share the email.",
            "Add `partialFilterExpression: { active: true }`, then insert `{ email: \"a@x.com\", active: true }` and print `err.code`.",
          ],
          solution: `db.accounts.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { active: true } })
print("index created")
try {
  db.accounts.insertOne({ email: "a@x.com", active: true })
} catch (err) {
  print(err.code)
}`,
          explain: "Uniqueness is checked only among documents the partial filter selects, so the inactive duplicate is allowed and a second active `a@x.com` is rejected with 11000. This pattern is common for soft-deleted records that keep their old unique values.",
        },
        {
          id: "expire-sessions",
          title: "Expire sessions after an hour",
          task: "Create a TTL index on `sessions.createdAt` that expires documents 3600 seconds after that date. Print the `expireAfterSeconds` stored on the index.",
          starter: `const index = db.sessions.getIndexes().find((i) => i.name === "createdAt_1")
print(index?.expireAfterSeconds)`,
          expected: `3600`,
          hints: [
            "The option is named `expireAfterSeconds`.",
            "`db.sessions.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 })`.",
          ],
          solution: `db.sessions.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 })
const index = db.sessions.getIndexes().find((i) => i.name === "createdAt_1")
print(index?.expireAfterSeconds)`,
          explain: "The server's TTL task deletes expired documents roughly every minute, so a session can outlive its limit by up to about a minute. For exact expiry, also check the date in the application.",
        },
        {
          id: "hide-before-drop",
          title: "Hide an index before dropping it",
          task: "Hide the `city_1` index on `users`, then print whether the query `{ city: \"Pune\" }` still uses an index scan. The index must remain in place.",
          starter: `const plan = db.users.find({ city: "Pune" }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"IXSCAN"'))`,
          expected: `false`,
          hints: [
            "There is a collection helper that hides an index by name.",
            "`db.users.hideIndex(\"city_1\")`.",
          ],
          solution: `db.users.hideIndex("city_1")
const plan = db.users.find({ city: "Pune" }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"IXSCAN"'))`,
          explain: "A hidden index is still kept up to date on every write, but the planner ignores it, so the query falls back to a collection scan. If monitoring shows the slowdown is unacceptable, `unhideIndex` restores it instantly; if not, drop it for real.",
        },
      ],
      interview: [
        { q: "What is a partial index and when would you use one?", a: "An index built only over documents matching a partialFilterExpression. It is smaller and cheaper to maintain, and it can enforce conditional uniqueness (for example unique email among active accounts). The planner uses it only when the query filter implies the index filter, so the query has to include the same condition." },
        { q: "How does a TTL index work?", a: "You create an index on a date field with expireAfterSeconds. A background task removes documents once the date plus that many seconds has passed. It runs about once a minute, so expiry is approximate, and it only works for date values in a single-field index." },
        { q: "How can you check whether an index is safe to drop?", a: "Hide it (hideIndex). The planner stops using it but the index is still maintained, so you can monitor query performance and unhide it instantly if something regresses. Once you are confident nothing needs it, drop it. Dropping a big index and rebuilding it can take a long time." },
      ],
    },
    {
      id: "explain-covered-hint",
      title: "Reading explain: covered queries, hint & wildcard",
      summary: "Spot wasted work, make a query covered, force an index to compare plans, and index fields you cannot predict.",
      minutes: 30,
      setup: `db.dropDatabase()
db.users.insertMany(Array.from({ length: 200 }, (_, i) => ({ _id: i + 1, email: "user" + (i + 1) + "@corp.com", city: ["Mumbai", "Delhi", "Pune", "Chennai"][i % 4], age: 20 + (i % 41), plan: ["free", "pro", "team"][i % 3], active: i % 5 !== 0 })))
db.users.createIndex({ city: 1 })
db.users.createIndex({ age: 1 })
db.items.insertMany([
  { _id: 1, name: "Shirt", attrs: { color: "red", size: "M" } },
  { _id: 2, name: "Phone", attrs: { storage: "128GB", color: "black" } },
  { _id: 3, name: "Book", attrs: { pages: 320 } },
  { _id: 4, name: "Mug", attrs: { color: "red", material: "ceramic" } }
])`,
      theory: [
        { type: "p", text: "`explain(\"executionStats\")` is your main tool for performance work. The habit is simple: run the query, compare **documents examined** with **documents returned**, and ask what index would make them equal." },
        { type: "h", text: "Selectivity and wasted work" },
        { type: "p", text: "With only `{ city: 1 }` indexed, the query `{ city: \"Mumbai\", age: { $gte: 50 } }` reads every Mumbai document (50) to find the 12 that are old enough. A compound index `{ city: 1, age: 1 }` filters on both fields **inside the index**, so it reads only the 12 it returns." },
        { type: "h", text: "Covered queries" },
        { type: "p", text: "If every field the query filters on **and** returns is in the index, MongoDB can answer from the index alone and never read a document: `totalDocsExamined` is **0**. Two conditions: the projection includes only indexed fields, and it excludes `_id` (unless `_id` is in the index)." },
        { type: "code", label: "covered", code: `db.users.createIndex({ city: 1, age: 1 })
db.users.find({ city: "Delhi" }, { _id: 0, city: 1, age: 1 })     // covered: nothing fetched` },
        { type: "h", text: "hint() and wildcard indexes" },
        { type: "list", items: [
          "`.hint({ age: 1 })` forces the query to use a given index (by key pattern or name). It is how you compare two plans, or work around a bad choice, but it makes the query depend on that index existing.",
          "A **wildcard index** (`{ \"attrs.$**\": 1 }`) indexes every field under a path. It suits documents with unpredictable keys, such as product attributes. It is not a substitute for designed indexes: it supports single-field queries well and cannot support compound filters or sorts across fields.",
        ] },
        { type: "warn", text: "Do not leave `hint()` in code unless you have to. If the hinted index is dropped or renamed, the query fails instead of falling back to another plan." },
        { type: "tip", text: "`explain(\"allPlansExecution\")` also shows the plans the optimizer rejected, with their stats. It answers \"why did it not use the index I expected?\"." },
      ],
      example: {
        title: "Wasted work, measured",
        code: `const stats = () => {
  const ex = db.users.find({ city: "Mumbai", age: { $gte: 50 } }).explain("executionStats").executionStats
  return ex.totalDocsExamined + " examined, " + ex.nReturned + " returned"
}
print(stats())
db.users.createIndex({ city: 1, age: 1 })
print(stats())`,
        output: `50 examined, 12 returned
12 examined, 12 returned`,
        notes: [
          "Before: the `city_1` index finds the 50 Mumbai documents, and 38 of them are fetched only to be rejected by the age filter.",
          "After: the compound index answers both conditions, so the examined count equals the returned count.",
        ],
      },
      challenges: [
        {
          id: "no-wasted-reads",
          title: "Examine only what you return",
          task: "The query `{ city: \"Mumbai\", age: { $gte: 50 } }` reads more documents than it returns. Add the index that fixes it and print whether `totalDocsExamined` equals `nReturned`.",
          starter: `const ex = db.users.find({ city: "Mumbai", age: { $gte: 50 } }).explain("executionStats").executionStats
print(ex.totalDocsExamined === ex.nReturned)`,
          expected: `true`,
          hints: [
            "Equality on `city`, range on `age`: both belong in one index, equality first.",
            "`db.users.createIndex({ city: 1, age: 1 })`.",
          ],
          solution: `db.users.createIndex({ city: 1, age: 1 })
const ex = db.users.find({ city: "Mumbai", age: { $gte: 50 } }).explain("executionStats").executionStats
print(ex.totalDocsExamined === ex.nReturned)`,
          explain: "Each single-field index can narrow by only one condition, so the other is checked after fetching the document. The compound index applies both while still scanning index keys, which is much cheaper than reading documents.",
        },
        {
          id: "make-it-covered",
          title: "Answer from the index alone",
          task: "Make the query for `city: \"Delhi\"` returning only `city` and `age` a **covered** query: create the index it needs, and change the projection so no document is read. Print `totalDocsExamined`.",
          starter: `const ex = db.users.find({ city: "Delhi" }, { city: 1, age: 1 }).explain("executionStats").executionStats
print(ex.totalDocsExamined)`,
          expected: `0`,
          hints: [
            "The index must contain every field in the filter and the projection.",
            "Create `{ city: 1, age: 1 }`, and add `_id: 0` to the projection, because `_id` is not in that index.",
          ],
          solution: `db.users.createIndex({ city: 1, age: 1 })
const ex = db.users.find({ city: "Delhi" }, { _id: 0, city: 1, age: 1 }).explain("executionStats").executionStats
print(ex.totalDocsExamined)`,
          explain: "Without `_id: 0`, MongoDB must fetch each document to get its `_id`, so nothing is covered. Covered queries are the fastest reads there are, and they are why projections and indexes should be designed together.",
        },
        {
          id: "force-an-index",
          title: "Compare plans with hint",
          task: "The starter forces the `city_1` index. Force the `age_1` index instead, and print the name of the index the winning plan used.",
          starter: `const plan = db.users.find({ city: "Delhi", age: 30 }).hint({ city: 1 }).explain()
print(/"indexName":"([^"]+)"/.exec(JSON.stringify(plan.queryPlanner.winningPlan))[1])`,
          expected: `age_1`,
          hints: [
            "`hint` takes the key pattern of the index to use.",
            "`.hint({ age: 1 })`.",
          ],
          solution: `const plan = db.users.find({ city: "Delhi", age: 30 }).hint({ age: 1 }).explain()
print(/"indexName":"([^"]+)"/.exec(JSON.stringify(plan.queryPlanner.winningPlan))[1])`,
          explain: "With a hint, the planner skips choosing and uses the index you name. Run the same query with each hint and compare `executionStats` to decide which index to keep.",
        },
        {
          id: "wildcard-attrs",
          title: "Index fields you cannot predict",
          task: "Product `attrs` hold different keys per item. Create a wildcard index over everything under `attrs`, then print whether the query `{ \"attrs.color\": \"red\" }` uses an index scan.",
          starter: `const plan = db.items.find({ "attrs.color": "red" }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"IXSCAN"'))`,
          expected: `true`,
          hints: [
            "A wildcard index uses `$**` as the field name, under a path.",
            "`db.items.createIndex({ \"attrs.$**\": 1 })`.",
          ],
          solution: `db.items.createIndex({ "attrs.$**": 1 })
const plan = db.items.find({ "attrs.color": "red" }).explain()
print(JSON.stringify(plan.queryPlanner.winningPlan).includes('"IXSCAN"'))`,
          explain: "One wildcard index covers `attrs.color`, `attrs.size`, `attrs.pages` and any key added later, so you do not need an index per attribute. It is a good fit for the attribute pattern, but queries that combine several attributes will still be better served by a purpose-built compound index.",
        },
      ],
      interview: [
        { q: "What is a covered query?", a: "A query answered entirely from an index: every field in the filter and in the projection is in the index (and _id is either in the index or excluded). The server reads no documents, so explain shows totalDocsExamined of 0. It is the fastest way to read data." },
        { q: "How do you decide whether a query is well served by its index?", a: "Compare executionStats: totalDocsExamined (and totalKeysExamined) against nReturned. They should be close. If the server examines many more than it returns, or the plan has a blocking SORT, an index that matches the filter and sort (equality, sort, range) would help." },
        { q: "What is a wildcard index and what are its limits?", a: "An index over all fields under a path (for example attrs.$**), useful for documents with arbitrary or changing keys. It handles single-field queries on any of those keys but cannot efficiently serve compound filters or sorts across several fields, so it complements designed indexes and does not replace them." },
      ],
    },
  ],
};

export default level;
