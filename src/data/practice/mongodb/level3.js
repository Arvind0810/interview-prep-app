// MongoDB · Level 3 — Aggregation. Schema: see src/data/practice/index.js.
// Every setup starts with db.dropDatabase() and declares no variables. Answers print one stable line; dates are fixed
// ISODate values in UTC so $month / $dayOfMonth never depend on the machine's time zone.
const level = {
  id: "mongo-aggregation",
  title: "Aggregation",
  summary: "The aggregation pipeline: filter, reshape, group, unwind, join, bucket, window and materialize results on the server.",
  lessons: [
    {
      id: "pipeline-basics",
      title: "Pipeline basics",
      summary: "Chain $match, $sort, $limit, $project and $set, build expressions, and order stages for speed.",
      minutes: 30,
      setup: `db.dropDatabase()
db.orders.insertMany([
  { _id: 1, customer: "Asha", status: "paid", total: 1200, items: 3, placed: ISODate("2024-01-05T10:00:00Z"), city: "Mumbai" },
  { _id: 2, customer: "Ravi", status: "paid", total: 450, items: 1, placed: ISODate("2024-01-07T09:30:00Z"), city: "Delhi" },
  { _id: 3, customer: "Meera", status: "cancelled", total: 2300, items: 5, placed: ISODate("2024-01-09T14:00:00Z"), city: "Chennai" },
  { _id: 4, customer: "Asha", status: "paid", total: 800, items: 2, placed: ISODate("2024-02-02T11:00:00Z"), city: "Mumbai" },
  { _id: 5, customer: "Kabir", status: "pending", total: 150, items: 1, placed: ISODate("2024-02-10T16:45:00Z"), city: "Mumbai" },
  { _id: 6, customer: "Ravi", status: "paid", total: 3100, items: 4, placed: ISODate("2024-02-15T08:15:00Z"), city: "Delhi" },
  { _id: 7, customer: "Nisha", status: "paid", total: 600, items: 2, placed: ISODate("2024-03-01T12:00:00Z"), city: "Pune" },
  { _id: 8, customer: "Asha", status: "paid", total: 950, items: 3, placed: ISODate("2024-03-12T13:20:00Z"), city: "Mumbai" }
])`,
      theory: [
        { type: "p", text: "`find` filters and projects. The **aggregation pipeline** goes much further: `db.collection.aggregate([stage1, stage2, ...])` passes the documents through a sequence of stages, and each stage transforms the stream the previous one produced. Filtering, reshaping, grouping, joining and computing all happen **inside the database**, so only the final result crosses the network." },
        { type: "code", label: "a pipeline", code: `db.orders.aggregate([
  { $match: { status: "paid" } },               // keep matching documents
  { $sort: { total: -1 } },                      // order them
  { $limit: 2 },                                 // keep the first two
  { $project: { customer: 1, total: 1 } }        // reshape what is left
])` },
        { type: "h", text: "The everyday stages" },
        { type: "list", items: [
          "`$match` filters, using the same syntax as `find`. `$sort`, `$limit`, `$skip` work as you expect, and `$count: \"n\"` returns `{ n: <number> }`.",
          "`$project` keeps, drops or computes fields. `$set` (alias `$addFields`) adds computed fields and keeps everything else; `$unset` removes fields.",
          "`$group`, `$unwind`, `$lookup`, `$bucket`, `$facet`, `$setWindowFields`, `$merge` come in the next lessons.",
        ] },
        { type: "h", text: "Expressions" },
        { type: "p", text: "Inside stages like `$project` and `$set`, a string starting with `$` is a **field path** (`\"$total\"`) and `$$` introduces a variable. Operators are written as one-key documents and nest freely: arithmetic (`$add`, `$multiply`, `$divide`, `$round`), strings (`$concat`, `$toUpper`), conditions (`$cond`, `$switch`), dates (`$month`, `$dateToString`) and many more." },
        { type: "code", label: "computed fields", code: `{ $set: { perItem: { $round: [{ $divide: ["$total", "$items"] }, 0] } } }
{ $set: { size: { $cond: [{ $gte: ["$total", 1000] }, "big", "small"] } } }
{ $set: { month: { $dateToString: { format: "%Y-%m", date: "$placed" } } } }` },
        { type: "warn", text: "Stage order changes the cost. Put `$match` and `$limit` as early as possible: a `$match` at the very start of a pipeline can use an index, while a `$match` after `$group` or `$project` works on already-transformed documents and cannot. MongoDB rewrites some orders for you, but do not rely on it." },
        { type: "tip", text: "A stage has a 100 MB memory limit unless you pass `{ allowDiskUse: true }`. If a pipeline fails with a memory error, first try to filter and project earlier; then allow disk use." },
      ],
      example: {
        title: "Filter, sort, limit and project",
        code: `const result = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $sort: { total: -1 } },
  { $limit: 2 },
  { $project: { customer: 1, total: 1 } }
]).toArray()
print(JSON.stringify(result))`,
        output: `[{"_id":6,"customer":"Ravi","total":3100},{"_id":1,"customer":"Asha","total":1200}]`,
        notes: [
          "`$project` keeps `_id` unless you switch it off with `_id: 0`, exactly like a `find` projection.",
          "The result of `aggregate` is a cursor, so call `.toArray()` to read it in a script.",
        ],
      },
      challenges: [
        {
          id: "top-three-paid",
          title: "The three biggest paid orders",
          task: "Print the `_id`s of the three paid orders with the highest `total`, biggest first, separated by commas.",
          starter: `const rows = db.orders.aggregate([{ $match: { status: "paid" } }]).toArray()
print(rows.map((o) => o._id).join(", "))`,
          expected: `6, 1, 8`,
          hints: [
            "After the `$match`, add a `$sort` on `total` descending.",
            "Then a `$limit` of 3.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $sort: { total: -1 } },
  { $limit: 3 }
]).toArray()
print(rows.map((o) => o._id).join(", "))`,
          explain: "The order matters: sorting before limiting returns the top three; limiting first would keep three arbitrary documents and sort only those.",
        },
        {
          id: "per-item-average",
          title: "Compute a field",
          task: "For paid orders, add `perItem`: the `total` divided by `items`, rounded to a whole number. Print `id:perItem` for each, in `_id` order, separated by spaces.",
          starter: `const rows = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((o) => o._id + ":" + o.perItem).join(" "))`,
          expected: `1:400 2:450 4:400 6:775 7:300 8:317`,
          hints: [
            "`$set` adds a field to each document.",
            "`{ $round: [{ $divide: [\"$total\", \"$items\"] }, 0] }`.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $set: { perItem: { $round: [{ $divide: ["$total", "$items"] }, 0] } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((o) => o._id + ":" + o.perItem).join(" "))`,
          explain: "Order 8 is 950 / 3 = 316.67, which rounds to 317. `$round` takes the number of decimal places as its second argument, and 0 means a whole number.",
        },
        {
          id: "size-label",
          title: "Label orders with $cond",
          task: "Add a `label` to every order: `\"big\"` when `total` is at least 1000, otherwise `\"small\"`. Print `id:label` for all orders in `_id` order, separated by spaces.",
          starter: `const rows = db.orders.aggregate([{ $sort: { _id: 1 } }]).toArray()
print(rows.map((o) => o._id + ":" + o.label).join(" "))`,
          expected: `1:big 2:small 3:big 4:small 5:small 6:big 7:small 8:small`,
          hints: [
            "`$cond` takes `[condition, valueIfTrue, valueIfFalse]`.",
            "The condition is an expression: `{ $gte: [\"$total\", 1000] }`.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $set: { label: { $cond: [{ $gte: ["$total", 1000] }, "big", "small"] } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((o) => o._id + ":" + o.label).join(" "))`,
          explain: "Comparison operators inside an expression take an array of two operands, unlike the `{ field: { $gte: value } }` shape of a query filter. Cancelled order 3 is labelled too, because there was no `$match` to remove it.",
        },
        {
          id: "february-paid-count",
          title: "Count paid orders in February",
          task: "Count the paid orders placed during February 2024 (from 1 February up to, but not including, 1 March), using a `$count` stage. Print the number.",
          starter: `const result = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $count: "n" }
]).toArray()
print(result[0].n)`,
          expected: `2`,
          hints: [
            "Add the date range to the `$match`: `placed: { $gte: ..., $lt: ... }`.",
            "`ISODate(\"2024-02-01T00:00:00Z\")` and `ISODate(\"2024-03-01T00:00:00Z\")`.",
          ],
          solution: `const result = db.orders.aggregate([
  { $match: { status: "paid", placed: { $gte: ISODate("2024-02-01T00:00:00Z"), $lt: ISODate("2024-03-01T00:00:00Z") } } },
  { $count: "n" }
]).toArray()
print(result[0].n)`,
          explain: "Orders 4 and 6 are paid and fall in February. Use a half-open range (`$gte` start, `$lt` next start) for date windows, so nothing on the last day is lost and nothing is counted twice.",
        },
      ],
      interview: [
        { q: "What is the aggregation pipeline and why use it instead of fetching documents and processing them in the application?", a: "It is a sequence of stages that each transform the document stream (filter, reshape, group, join, compute). It runs inside the database, close to the data and indexes, so only the final, usually much smaller, result is sent over the network, and it avoids loading large collections into application memory." },
        { q: "Why does the order of stages matter?", a: "Each stage works on the output of the previous one. A $match or $limit early on shrinks the stream for everything after it, and a $match at the start of the pipeline can use an index. Placing them after $group or $project loses both benefits. Sorting before limiting also decides which documents survive." },
        { q: "What is the difference between $project and $set (or $addFields)?", a: "$project specifies exactly which fields the output contains (inclusion, exclusion or computed), so fields you do not mention are dropped in an inclusion projection. $set adds or overwrites fields and keeps all the other fields of the document as they are." },
      ],
    },
    {
      id: "group-accumulators",
      title: "Grouping with $group",
      summary: "Summarize documents with $sum, $avg, $min, $max, $first, $push and group by one or several keys.",
      minutes: 30,
      setup: `db.dropDatabase()
db.orders.insertMany([
  { _id: 1, customer: "Asha", status: "paid", total: 1200, items: 3, placed: ISODate("2024-01-05T10:00:00Z"), city: "Mumbai" },
  { _id: 2, customer: "Ravi", status: "paid", total: 450, items: 1, placed: ISODate("2024-01-07T09:30:00Z"), city: "Delhi" },
  { _id: 3, customer: "Meera", status: "cancelled", total: 2300, items: 5, placed: ISODate("2024-01-09T14:00:00Z"), city: "Chennai" },
  { _id: 4, customer: "Asha", status: "paid", total: 800, items: 2, placed: ISODate("2024-02-02T11:00:00Z"), city: "Mumbai" },
  { _id: 5, customer: "Kabir", status: "pending", total: 150, items: 1, placed: ISODate("2024-02-10T16:45:00Z"), city: "Mumbai" },
  { _id: 6, customer: "Ravi", status: "paid", total: 3100, items: 4, placed: ISODate("2024-02-15T08:15:00Z"), city: "Delhi" },
  { _id: 7, customer: "Nisha", status: "paid", total: 600, items: 2, placed: ISODate("2024-03-01T12:00:00Z"), city: "Pune" },
  { _id: 8, customer: "Asha", status: "paid", total: 950, items: 3, placed: ISODate("2024-03-12T13:20:00Z"), city: "Mumbai" }
])`,
      theory: [
        { type: "p", text: "`$group` collapses many documents into one per **group key**. Its `_id` says what to group by, and every other field is an **accumulator** that summarizes the group. It is the SQL `GROUP BY` of MongoDB." },
        { type: "code", label: "group syntax", code: `{ $group: {
    _id: "$customer",                       // the group key (any expression)
    revenue: { $sum: "$total" },            // add a field across the group
    orders: { $sum: 1 },                    // count the documents
    biggest: { $max: "$total" },
    avgTotal: { $avg: "$total" }
} }` },
        { type: "h", text: "Accumulators" },
        { type: "list", items: [
          "`$sum`, `$avg`, `$min`, `$max`: numeric summaries. `{ $sum: 1 }` counts documents.",
          "`$first` / `$last`: a value from the first / last document of the group. **Only meaningful after a `$sort`**, because a group has no inherent order.",
          "`$push` collects values into an array (with duplicates), `$addToSet` collects unique values.",
          "`$top` / `$bottom` (MongoDB 5.2+) return a value from the best or worst document by a sort you specify, in the same stage.",
        ] },
        { type: "h", text: "Group keys" },
        { type: "list", items: [
          "`_id: null` puts every document in one group: a grand total.",
          "A **compound key** groups by several things: `_id: { city: \"$city\", status: \"$status\" }`.",
          "A **computed key** groups by an expression: `_id: { $month: \"$placed\" }`. Date operators work in UTC unless you give a `timezone`.",
        ] },
        { type: "warn", text: "The output of `$group` has no guaranteed order. Always add a `$sort` afterwards if you print or paginate the result, and remember that `$group` is a blocking stage: it must read its whole input before it emits anything, so filter with `$match` first." },
        { type: "tip", text: "`$group` can only use the fields it names: after it, fields such as `status` are gone unless you accumulate them (`$first`, `$push`). Plan what you need downstream before you group." },
      ],
      example: {
        title: "Order counts per status",
        code: `const rows = db.orders.aggregate([
  { $group: { _id: "$status", orders: { $sum: 1 }, revenue: { $sum: "$total" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((r) => r._id + ":" + r.orders + ":" + r.revenue).join(" "))`,
        output: `cancelled:1:2300 paid:6:7100 pending:1:150`,
        notes: [
          "Six orders are paid: 1200 + 450 + 800 + 3100 + 600 + 950 = 7100.",
          "`{ $sum: 1 }` adds one per document, so it counts the group's size.",
        ],
      },
      challenges: [
        {
          id: "revenue-per-customer",
          title: "Revenue per customer",
          task: "For paid orders only, total the `total` per customer. Print `customer=revenue`, biggest revenue first, separated by spaces.",
          starter: `const rows = db.orders.aggregate([{ $match: { status: "paid" } }]).toArray()
print(rows.map((r) => r._id + "=" + r.revenue).join(" "))`,
          expected: `Ravi=3550 Asha=2950 Nisha=600`,
          hints: [
            "Group by `\"$customer\"` and add up `\"$total\"` with `$sum`.",
            "Sort by the new `revenue` field, descending, after the group.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $group: { _id: "$customer", revenue: { $sum: "$total" } } },
  { $sort: { revenue: -1 } }
]).toArray()
print(rows.map((r) => r._id + "=" + r.revenue).join(" "))`,
          explain: "Ravi has 450 + 3100, Asha 1200 + 800 + 950 and Nisha 600. Meera and Kabir have no paid orders, so the `$match` keeps them out of the groups entirely.",
        },
        {
          id: "grand-total",
          title: "One group for everything",
          task: "For paid orders, compute in a single group the number of orders (`n`), the largest total (`max`) and the smallest total (`min`). Print them as `n max min`.",
          starter: `const [stats] = db.orders.aggregate([{ $match: { status: "paid" } }]).toArray()
print(stats.n, stats.max, stats.min)`,
          expected: `6 3100 450`,
          hints: [
            "`_id: null` puts all documents into one group.",
            "`n: { $sum: 1 }`, `max: { $max: \"$total\" }`, `min: { $min: \"$total\" }`.",
          ],
          solution: `const [stats] = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $group: { _id: null, n: { $sum: 1 }, max: { $max: "$total" }, min: { $min: "$total" } } }
]).toArray()
print(stats.n, stats.max, stats.min)`,
          explain: "A group with `_id: null` is the aggregation way to compute grand totals. Notice that three accumulators ran in one pass over the data instead of three separate queries.",
        },
        {
          id: "first-order-per-customer",
          title: "A customer's first order",
          task: "Find each customer's earliest order (by `placed`). Print `customer=orderId`, sorted by customer name, separated by spaces.",
          starter: `const rows = db.orders.aggregate([{ $sort: { placed: 1 } }]).toArray()
print(rows.map((r) => r.customer + "=" + r.first).join(" "))`,
          expected: `Asha=1 Kabir=5 Meera=3 Nisha=7 Ravi=2`,
          hints: [
            "`$first` only makes sense after a sort: sort by `placed` ascending first.",
            "Group by customer and take `{ $first: \"$_id\" }`, then sort the groups by `_id`.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $sort: { placed: 1 } },
  { $group: { _id: "$customer", first: { $first: "$_id" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((r) => r._id + "=" + r.first).join(" "))`,
          explain: "Inside a group, documents arrive in the order the previous stage produced them, so `$sort` followed by `$first` picks the earliest order. Without the sort, `$first` would be arbitrary.",
        },
        {
          id: "monthly-revenue",
          title: "Revenue per month",
          task: "For paid orders, total the revenue per **month of `placed`** (1 to 12). Print `month:revenue` in month order, separated by spaces.",
          starter: `const rows = db.orders.aggregate([{ $match: { status: "paid" } }]).toArray()
print(rows.map((r) => r._id + ":" + r.revenue).join(" "))`,
          expected: `1:1650 2:3900 3:1550`,
          hints: [
            "The group key can be an expression: `{ $month: \"$placed\" }`.",
            "Sum `\"$total\"` and sort the groups by `_id` ascending.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $group: { _id: { $month: "$placed" }, revenue: { $sum: "$total" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((r) => r._id + ":" + r.revenue).join(" "))`,
          explain: "January has orders 1 and 2 (1650), February 4 and 6 (3900), March 7 and 8 (1550). For real reports use `$dateTrunc` or group by year and month together, otherwise January 2024 and January 2025 would merge.",
        },
      ],
      interview: [
        { q: "How does $group differ from SQL GROUP BY?", a: "It plays the same role: _id defines the group key (any expression, including a compound document) and the other fields are accumulators such as $sum, $avg, $max, $push. Differences: the key can be an arbitrary expression, results are unordered, and fields not accumulated are dropped from the output." },
        { q: "Why must you sort before using $first or $last?", a: "Within a group, documents have no inherent order; they arrive in whatever order the previous stage produced them. $first and $last return the first and last of that stream, so a preceding $sort (or the $top/$bottom accumulators, which carry their own sort) is needed to make the result meaningful." },
        { q: "What does _id: null mean in $group?", a: "Every document gets the same key (null), so the whole input collapses into one group. It is how you compute totals, averages or counts over the entire (filtered) collection in one stage." },
      ],
    },
    {
      id: "unwind-and-arrays",
      title: "Arrays: $unwind and array operators",
      summary: "Flatten arrays into rows, regroup them, and compute on arrays in place with $filter, $size and $avg.",
      minutes: 30,
      setup: `db.dropDatabase()
db.posts.insertMany([
  { _id: 1, title: "Intro to MongoDB", author: "asha", tags: ["mongodb", "beginner", "database"], scores: [4, 5, 3] },
  { _id: 2, title: "Indexes explained", author: "ravi", tags: ["mongodb", "performance"], scores: [5, 5] },
  { _id: 3, title: "Schema design", author: "asha", tags: ["mongodb", "modeling", "database"], scores: [4] },
  { _id: 4, title: "Draft post", author: "meera", tags: [], scores: [] },
  { _id: 5, title: "Go concurrency", author: "ravi", tags: ["go", "performance"], scores: [3, 4, 4, 5] }
])`,
      theory: [
        { type: "p", text: "`$unwind` takes a document with an array and emits **one copy of the document per element**, with the array field replaced by that single element. It is how you group or count by array contents, such as \"how many posts per tag\"." },
        { type: "code", label: "$unwind", code: `{ $unwind: "$tags" }
// { title: "Intro", tags: ["a", "b"] }  becomes  { title: "Intro", tags: "a" } and { title: "Intro", tags: "b" }

{ $unwind: { path: "$tags", preserveNullAndEmptyArrays: true } }   // keep documents whose array is empty or missing
{ $unwind: { path: "$tags", includeArrayIndex: "position" } }       // also emit each element's index` },
        { type: "warn", text: "A plain `$unwind` **drops** documents whose array is empty or missing (the Draft post vanishes). Add `preserveNullAndEmptyArrays: true` if those documents must survive, and remember that unwinding multiplies the document count by the array length." },
        { type: "h", text: "Often you do not need $unwind" },
        { type: "p", text: "Array operators compute on the array **in place**, without changing the number of documents. They are cheaper and usually clearer when you want one result per document." },
        { type: "list", items: [
          "`$size` counts elements, `$sum` / `$avg` / `$max` / `$min` summarize a numeric array (an empty array gives `null` for `$avg`).",
          "`$filter` keeps the elements that satisfy a condition: `{ $filter: { input: \"$scores\", as: \"s\", cond: { $gte: [\"$$s\", 4] } } }`. Inside `cond`, `$$s` is the current element.",
          "`$map` transforms every element, `$reduce` folds an array into one value, `$arrayElemAt` picks an element by index, `$in` tests membership.",
        ] },
        { type: "tip", text: "The pattern \"count per array value\" is always `$unwind` then `$group` then `$sort`. If you only need a per-document answer (average score, how many high scores), reach for the array operators instead." },
      ],
      example: {
        title: "Posts per tag",
        code: `const rows = db.posts.aggregate([
  { $unwind: "$tags" },
  { $group: { _id: "$tags", posts: { $sum: 1 } } },
  { $sort: { posts: -1, _id: 1 } },
  { $limit: 3 }
]).toArray()
print(rows.map((r) => r._id + "=" + r.posts).join(" "))`,
        output: `mongodb=3 database=2 performance=2`,
        notes: [
          "Ties on the count are broken by the tag name, so the output is deterministic.",
          "The Draft post has no tags and contributes nothing to the unwound stream.",
        ],
      },
      challenges: [
        {
          id: "tag-frequency",
          title: "How often is each tag used?",
          task: "Count how many posts carry each tag. Print `tag=count` for every tag, highest count first, ties broken alphabetically, separated by spaces.",
          starter: `const rows = db.posts.aggregate([{ $sort: { _id: 1 } }]).toArray()
print(rows.map((r) => r._id + "=" + r.posts).join(" "))`,
          expected: `mongodb=3 database=2 performance=2 beginner=1 go=1 modeling=1`,
          hints: [
            "Flatten the tags first with `$unwind`.",
            "Then `$group` by `\"$tags\"` with `{ $sum: 1 }`, and `$sort: { posts: -1, _id: 1 }`.",
          ],
          solution: `const rows = db.posts.aggregate([
  { $unwind: "$tags" },
  { $group: { _id: "$tags", posts: { $sum: 1 } } },
  { $sort: { posts: -1, _id: 1 } }
]).toArray()
print(rows.map((r) => r._id + "=" + r.posts).join(" "))`,
          explain: "Unwinding turns each post-and-tag pair into its own document, so grouping by tag counts posts. The two-key sort (`posts` descending, `_id` ascending) is what makes the equal counts come out in a stable order.",
        },
        {
          id: "keep-untagged",
          title: "Do not lose the draft",
          task: "Count the documents produced by unwinding `tags` when posts with **no tags** must still be counted once. Print the number from a `$count` stage.",
          starter: `const result = db.posts.aggregate([
  { $unwind: "$tags" },
  { $count: "n" }
]).toArray()
print(result[0].n)`,
          expected: `11`,
          hints: [
            "The plain form loses the post with an empty `tags` array (10 rows).",
            "`{ $unwind: { path: \"$tags\", preserveNullAndEmptyArrays: true } }`.",
          ],
          solution: `const result = db.posts.aggregate([
  { $unwind: { path: "$tags", preserveNullAndEmptyArrays: true } },
  { $count: "n" }
]).toArray()
print(result[0].n)`,
          explain: "Ten rows come from posts that have tags (3 + 2 + 3 + 2). With `preserveNullAndEmptyArrays`, the Draft post is kept as one extra row with no `tags` field, giving 11. This is the array equivalent of a left join.",
        },
        {
          id: "average-score",
          title: "Average an array in place",
          task: "Without unwinding, compute each post's average score (`avg`). Print `id:avg` in `_id` order, separated by spaces (a post with no scores averages to `null`).",
          starter: `const rows = db.posts.aggregate([{ $sort: { _id: 1 } }]).toArray()
print(rows.map((p) => p._id + ":" + p.avg).join(" "))`,
          expected: `1:4 2:5 3:4 4:null 5:4`,
          hints: [
            "`$avg` accepts an array expression and averages its elements.",
            "`{ $set: { avg: { $avg: \"$scores\" } } }`.",
          ],
          solution: `const rows = db.posts.aggregate([
  { $set: { avg: { $avg: "$scores" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((p) => p._id + ":" + p.avg).join(" "))`,
          explain: "Used in `$set` or `$project`, `$avg` takes one array and averages it, producing one result per document. In a `$group` stage, the same operator averages across documents. The empty array in post 4 gives `null`.",
        },
        {
          id: "high-scores",
          title: "Count the high scores",
          task: "For each post, count how many of its `scores` are **4 or higher** using `$filter` and `$size`. Print `id:count` in `_id` order, separated by spaces.",
          starter: `const rows = db.posts.aggregate([{ $sort: { _id: 1 } }]).toArray()
print(rows.map((p) => p._id + ":" + p.high).join(" "))`,
          expected: `1:2 2:2 3:1 4:0 5:3`,
          hints: [
            "`$filter` returns the elements that pass a condition. `$size` counts the result.",
            "`{ $size: { $filter: { input: \"$scores\", as: \"s\", cond: { $gte: [\"$$s\", 4] } } } }`.",
          ],
          solution: `const rows = db.posts.aggregate([
  { $set: { high: { $size: { $filter: { input: "$scores", as: "s", cond: { $gte: ["$$s", 4] } } } } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((p) => p._id + ":" + p.high).join(" "))`,
          explain: "`as: \"s\"` names the current element and `$$s` refers to it inside `cond`. This answers a per-document question without multiplying documents, which is exactly when to prefer `$filter` over `$unwind`.",
        },
      ],
      interview: [
        { q: "What does $unwind do, and what happens to documents with an empty or missing array?", a: "It outputs one document per array element, replacing the array with that element. By default documents whose array is empty or missing are dropped; set preserveNullAndEmptyArrays: true to keep them (like a left join). Because it multiplies documents, filter first." },
        { q: "When would you use $filter or $map instead of $unwind?", a: "When you want one output document per input document: counting or selecting some elements, transforming each element, or summarizing the array. They work in place and avoid the cost of exploding and regrouping the stream. Use $unwind when you need to group or join by the elements themselves." },
        { q: "How do you count the number of posts per tag?", a: "$unwind the tags array, $group by the tag with { $sum: 1 }, then $sort by the count descending (with the tag as a tie-breaker). Each post contributes one row per tag, so the group counts posts per tag." },
      ],
    },
    {
      id: "lookup-joins",
      title: "Joining collections with $lookup",
      summary: "Left outer joins, finding orphans, and filtered joins with a sub-pipeline.",
      minutes: 30,
      setup: `db.dropDatabase()
db.customers.insertMany([
  { _id: 1, name: "Asha Rao", tier: "gold" },
  { _id: 2, name: "Ravi Kumar", tier: "silver" },
  { _id: 3, name: "Meera Iyer", tier: "gold" },
  { _id: 4, name: "Nisha Patel", tier: "bronze" }
])
db.orders.insertMany([
  { _id: "o1", customerId: 1, total: 1200 },
  { _id: "o2", customerId: 2, total: 450 },
  { _id: "o3", customerId: 1, total: 800 },
  { _id: "o4", customerId: 3, total: 2300 },
  { _id: "o5", customerId: 2, total: 3100 },
  { _id: "o6", customerId: 9, total: 50 }
])`,
      theory: [
        { type: "p", text: "`$lookup` joins another collection into the pipeline. For each input document it finds the matching documents in the other collection and adds them as an **array**. It is a **left outer join**: documents with no match are kept, with an empty array." },
        { type: "code", label: "the basic form", code: `db.orders.aggregate([
  { $lookup: {
      from: "customers",          // the other collection
      localField: "customerId",   // field in the current documents
      foreignField: "_id",        // field in the other collection
      as: "customer"              // name of the new array field
  } },
  { $unwind: "$customer" }        // one customer per order, so flatten the array
])` },
        { type: "list", items: [
          "The result is **always an array**, even when at most one document can match. Follow it with `$unwind` (an inner join: orders without a customer disappear) or read `$arrayElemAt: [\"$customer\", 0]`.",
          "To find documents with no match (orphans), `$match` on `{ customer: { $size: 0 } }` right after the lookup.",
          "Put an **index on `foreignField`** in the other collection (here `customers._id`, which always has one). Without it, every lookup scans the whole foreign collection.",
        ] },
        { type: "h", text: "A lookup with a sub-pipeline" },
        { type: "p", text: "When you need more than field equality, use `let` to pass fields from the current document in as variables, and a `pipeline` to filter or shape the joined documents. Inside the sub-pipeline, refer to the variables with `$$` and compare with `$expr`." },
        { type: "code", label: "let + pipeline", code: `{ $lookup: {
    from: "orders",
    let: { id: "$_id" },
    pipeline: [
      { $match: { $expr: { $and: [{ $eq: ["$customerId", "$$id"] }, { $gt: ["$total", 1000] }] } } }
    ],
    as: "bigOrders"
} }` },
        { type: "warn", text: "`$lookup` is convenient, not free. Joining a large collection per document is expensive, and if you do it in every read, the data probably belongs in the same document (embed) or needs an extended reference. Use lookups for reports and occasional reads, not as the hot path." },
        { type: "tip", text: "Order matters here too: `$match` and `$limit` **before** the `$lookup`, so you only join the documents you will actually return." },
      ],
      example: {
        title: "Orders with their customer's name",
        code: `const rows = db.orders.aggregate([
  { $lookup: { from: "customers", localField: "customerId", foreignField: "_id", as: "customer" } },
  { $unwind: "$customer" },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((o) => o._id + ":" + o.customer.name).join(" "))`,
        output: `o1:Asha Rao o2:Ravi Kumar o3:Asha Rao o4:Meera Iyer o5:Ravi Kumar`,
        notes: [
          "Order `o6` points to customer 9, who does not exist. After `$unwind`, it is dropped: that makes this an inner join.",
          "Add `preserveNullAndEmptyArrays: true` to the `$unwind` to keep it as an order with no customer.",
        ],
      },
      challenges: [
        {
          id: "order-count-per-customer",
          title: "Orders per customer, including none",
          task: "Join each customer to their orders and add `n`, the number of orders. Print `name=n` for every customer in `_id` order, separated by spaces. Nisha has no orders and must still appear.",
          starter: `const rows = db.customers.aggregate([{ $sort: { _id: 1 } }]).toArray()
print(rows.map((c) => c.name + "=" + c.n).join(" "))`,
          expected: `Asha Rao=2 Ravi Kumar=2 Meera Iyer=1 Nisha Patel=0`,
          hints: [
            "Start from `customers`, and look up `orders` where `customerId` equals the customer's `_id`.",
            "`$lookup: { from: \"orders\", localField: \"_id\", foreignField: \"customerId\", as: \"orders\" }`, then `$set` with `$size`.",
          ],
          solution: `const rows = db.customers.aggregate([
  { $lookup: { from: "orders", localField: "_id", foreignField: "customerId", as: "orders" } },
  { $set: { n: { $size: "$orders" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((c) => c.name + "=" + c.n).join(" "))`,
          explain: "Because `$lookup` keeps unmatched documents with an empty array, Nisha shows up with `$size` 0. Skipping the `$unwind` here is deliberate: an `$unwind` would have dropped her.",
        },
        {
          id: "find-orphans",
          title: "Find orders with no customer",
          task: "Find the orders whose customer does not exist. Print their `_id`s separated by commas.",
          starter: `const rows = db.orders.aggregate([{ $sort: { _id: 1 } }]).toArray()
print(rows.map((o) => o._id).join(", "))`,
          expected: `o6`,
          hints: [
            "Look up the customer, then keep the orders where the joined array is empty.",
            "`{ $match: { customer: { $size: 0 } } }` after the `$lookup`.",
          ],
          solution: `const rows = db.orders.aggregate([
  { $lookup: { from: "customers", localField: "customerId", foreignField: "_id", as: "customer" } },
  { $match: { customer: { $size: 0 } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((o) => o._id).join(", "))`,
          explain: "MongoDB has no foreign keys, so dangling references can appear. A lookup plus an empty-array match is the standard integrity check, and it is a good job to schedule as a periodic report.",
        },
        {
          id: "big-orders-per-customer",
          title: "A filtered join",
          task: "For each customer, join only their orders **over 1000** (use `let` and a sub-`pipeline`), and add `big`, how many there are. Print `name=big` in `_id` order, separated by spaces.",
          starter: `const rows = db.customers.aggregate([{ $sort: { _id: 1 } }]).toArray()
print(rows.map((c) => c.name + "=" + c.big).join(" "))`,
          expected: `Asha Rao=1 Ravi Kumar=1 Meera Iyer=1 Nisha Patel=0`,
          hints: [
            "Pass the customer's `_id` in as a variable with `let: { id: \"$_id\" }`.",
            "Inside the `pipeline`, `$match` with `$expr` and `$and` of `$eq` on `customerId` and `$gt` on `total`.",
          ],
          solution: `const rows = db.customers.aggregate([
  { $lookup: {
      from: "orders",
      let: { id: "$_id" },
      pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$customerId", "$$id"] }, { $gt: ["$total", 1000] }] } } }],
      as: "bigOrders"
  } },
  { $set: { big: { $size: "$bigOrders" } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((c) => c.name + "=" + c.big).join(" "))`,
          explain: "Asha's 1200, Ravi's 3100 and Meera's 2300 qualify; Asha's 800 and Ravi's 450 do not. Filtering inside the lookup keeps the joined arrays small, instead of joining everything and filtering afterwards.",
        },
      ],
      interview: [
        { q: "What does $lookup return and how do you turn it into a normal one-to-one join?", a: "It adds an array field with the matching documents from the other collection, and keeps input documents that have no match (an empty array), so it is a left outer join. Add $unwind on the array for one document per match (an inner join, dropping unmatched ones unless preserveNullAndEmptyArrays is set), or use $arrayElemAt to take the first match." },
        { q: "How do you make $lookup fast?", a: "Index the foreignField in the joined collection so each lookup is an index seek and not a collection scan, and shrink the input first with $match and $limit before the $lookup. For hot reads, consider embedding or copying the needed fields instead of joining every time." },
        { q: "When would you use $lookup with let and pipeline instead of localField and foreignField?", a: "When the join needs more than field equality: extra filters on the joined documents, multiple join conditions, ranges, or reshaping and limiting the joined results. let passes current-document fields into the sub-pipeline as variables, referenced with $$ inside $expr." },
      ],
    },
    {
      id: "buckets-and-facets",
      title: "Buckets, facets & $top",
      summary: "Counting by category, histograms with $bucket, several summaries in one pass with $facet, and the $top accumulator.",
      minutes: 30,
      setup: `db.dropDatabase()
db.products.insertMany([
  { _id: 1, name: "Keyboard", category: "electronics", price: 2499, rating: 4.2 },
  { _id: 2, name: "Mouse", category: "electronics", price: 899, rating: 4.5 },
  { _id: 3, name: "Monitor", category: "electronics", price: 14999, rating: 4.7 },
  { _id: 4, name: "Notebook", category: "stationery", price: 120, rating: 4.0 },
  { _id: 5, name: "Pen", category: "stationery", price: 10, rating: 3.8 },
  { _id: 6, name: "Backpack", category: "bags", price: 1999, rating: 4.3 },
  { _id: 7, name: "Laptop Bag", category: "bags", price: 2999, rating: 4.1 },
  { _id: 8, name: "Headphones", category: "electronics", price: 3499, rating: 4.6 },
  { _id: 9, name: "Marker", category: "stationery", price: 45, rating: 3.9 },
  { _id: 10, name: "Desk Lamp", category: "home", price: 1299, rating: 4.4 }
])`,
      theory: [
        { type: "p", text: "Several stages exist for the very common report shapes, so you do not hand-roll them with `$group`." },
        { type: "list", items: [
          "`{ $sortByCount: \"$category\" }` is shorthand for group-by-value, count, sort descending: the classic \"how many per category\".",
          "`$bucket` builds a **histogram**: `groupBy` an expression, with sorted `boundaries`. A value falls into the bucket whose lower bound is `<=` it and whose upper bound is `>` it. Values outside the boundaries need a `default` bucket or the stage errors.",
          "`$bucketAuto` picks boundaries for you so buckets hold roughly equal numbers of documents.",
          "`$facet` runs **several sub-pipelines over the same input in one pass** and returns one document with an array per facet: categories, price ranges and totals for a search results page, from a single query.",
        ] },
        { type: "code", label: "$bucket and $facet", code: `{ $bucket: { groupBy: "$price", boundaries: [0, 100, 1000, 5000, 20000], default: "other", output: { n: { $sum: 1 } } } }

{ $facet: {
    byCategory: [{ $sortByCount: "$category" }],
    priceRange: [{ $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } }]
} }` },
        { type: "h", text: "$top and $bottom" },
        { type: "p", text: "`$group` can return the best document's value directly with `$top` (or the worst with `$bottom`): `{ $top: { sortBy: { price: -1 }, output: \"$name\" } }`. It replaces the `$sort` plus `$first` pattern, and it sorts only within each group." },
        { type: "warn", text: "A `$facet` returns **one document**, and that document must fit in 16 MB. Its sub-pipelines cannot use indexes after the facet starts, so run `$match` before it." },
        { type: "tip", text: "Make the bucket boundaries part of your application's configuration (price bands, age groups), so the report and the filter UI always agree." },
      ],
      example: {
        title: "Products per category",
        code: `const rows = db.products.aggregate([{ $sortByCount: "$category" }]).toArray()
print(rows.map((r) => r._id + "=" + r.count).join(" "))`,
        output: `electronics=4 stationery=3 bags=2 home=1`,
        notes: [
          "`$sortByCount` always names its counter `count`, and the group key `_id`.",
        ],
      },
      challenges: [
        {
          id: "price-bands",
          title: "A price histogram",
          task: "Group the products into price bands with the boundaries `0, 100, 1000, 5000, 20000` and count them. Print `lowerBound=count` for each band, in band order, separated by spaces.",
          starter: `const rows = db.products.aggregate([{ $sort: { price: 1 } }]).toArray()
print(rows.map((r) => r._id + "=" + r.n).join(" "))`,
          expected: `0=2 100=2 1000=5 5000=1`,
          hints: [
            "`$bucket` needs `groupBy` and `boundaries`; add `output` for the counter.",
            "`output: { n: { $sum: 1 } }`.",
          ],
          solution: `const rows = db.products.aggregate([
  { $bucket: { groupBy: "$price", boundaries: [0, 100, 1000, 5000, 20000], output: { n: { $sum: 1 } } } }
]).toArray()
print(rows.map((r) => r._id + "=" + r.n).join(" "))`,
          explain: "Each bucket's `_id` is its inclusive lower bound. Pen (10) and Marker (45) fall in 0 to 99, Notebook and Mouse in 100 to 999, five products in 1000 to 4999 and only the Monitor in 5000 and up. Prices outside every band would raise an error unless you add a `default`.",
        },
        {
          id: "category-and-price-summary",
          title: "Two summaries in one pass",
          task: "With a single `$facet`, compute `byCategory` (`$sortByCount` on category) and `priceRange` (the minimum and maximum price). Print the number of categories, then the minimum and maximum price, as `categories min max`.",
          starter: `// TODO: replace this with one $facet that also returns the price range
const rows = db.products.aggregate([{ $sortByCount: "$category" }]).toArray()
print(rows.length)`,
          expected: `4 10 14999`,
          hints: [
            "Each facet is a named sub-pipeline (an array of stages).",
            "`priceRange` is `[{ $group: { _id: null, min: { $min: \"$price\" }, max: { $max: \"$price\" } } }]`.",
          ],
          solution: `const [report] = db.products.aggregate([
  { $facet: {
      byCategory: [{ $sortByCount: "$category" }],
      priceRange: [{ $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } }]
  } }
]).toArray()
print(report.byCategory.length, report.priceRange[0].min, report.priceRange[0].max)`,
          explain: "Both sub-pipelines read the same input in one pass, which is why `$facet` is the usual engine behind a search page with filters and counts. The result is one document holding an array per facet.",
        },
        {
          id: "priciest-per-category",
          title: "The priciest product per category",
          task: "Use `$top` in a `$group` to find the most expensive product's name in each category. Print `category=name` sorted by category, separated by spaces.",
          starter: `const rows = db.products.aggregate([{ $sort: { category: 1 } }]).toArray()
print(rows.map((r) => r._id + "=" + r.best).join(" "))`,
          expected: `bags=Laptop Bag electronics=Monitor home=Desk Lamp stationery=Notebook`,
          hints: [
            "Group by `\"$category\"`.",
            "`best: { $top: { sortBy: { price: -1 }, output: \"$name\" } }`, then sort the groups by `_id`.",
          ],
          solution: `const rows = db.products.aggregate([
  { $group: { _id: "$category", best: { $top: { sortBy: { price: -1 }, output: "$name" } } } },
  { $sort: { _id: 1 } }
]).toArray()
print(rows.map((r) => r._id + "=" + r.best).join(" "))`,
          explain: "`$top` carries its own sort, so you do not need a separate `$sort` stage before the group. `price: -1` makes the highest price come first, and `output` says what to return from that document.",
        },
      ],
      interview: [
        { q: "What does $facet do and what are its limits?", a: "It runs several independent sub-pipelines over the same set of input documents in one pass and returns a single document with one array per sub-pipeline, ideal for a results page with filters, counts and totals. The result must fit in 16 MB, and the sub-pipelines cannot use indexes, so you should $match before the $facet." },
        { q: "How does $bucket work and what happens to values outside the boundaries?", a: "You give groupBy and a sorted list of boundaries; each document goes into the bucket whose lower bound is <= its value and upper bound is > its value, and each bucket is identified by its lower bound. A value outside all boundaries raises an error unless you supply a default bucket." },
        { q: "Why prefer $top over $sort followed by $first in $group?", a: "$top specifies its own sort and output inside the accumulator, so the group does not depend on a separate global sort stage, the intent is clearer and MongoDB can optimise it. $top and $bottom (5.2+) also have N variants ($topN, $bottomN) for the best several documents per group." },
      ],
    },
    {
      id: "windows-and-merge",
      title: "Window functions & materializing results",
      summary: "Running totals, moving averages and ranks with $setWindowFields, and saving results with $merge.",
      minutes: 30,
      setup: `db.dropDatabase()
db.daily_sales.insertMany([
  { _id: 1, day: ISODate("2024-03-01T00:00:00Z"), region: "north", amount: 100 },
  { _id: 2, day: ISODate("2024-03-02T00:00:00Z"), region: "north", amount: 150 },
  { _id: 3, day: ISODate("2024-03-03T00:00:00Z"), region: "north", amount: 180 },
  { _id: 4, day: ISODate("2024-03-01T00:00:00Z"), region: "south", amount: 80 },
  { _id: 5, day: ISODate("2024-03-02T00:00:00Z"), region: "south", amount: 200 },
  { _id: 6, day: ISODate("2024-03-03T00:00:00Z"), region: "south", amount: 90 },
  { _id: 7, day: ISODate("2024-03-04T00:00:00Z"), region: "north", amount: 130 },
  { _id: 8, day: ISODate("2024-03-04T00:00:00Z"), region: "south", amount: 110 }
])`,
      theory: [
        { type: "p", text: "`$group` collapses documents. **Window functions** keep every document and add a value computed from its **neighbours**: a running total, a moving average, a rank. In MongoDB (5.0+) that is the `$setWindowFields` stage." },
        { type: "code", label: "$setWindowFields", code: `{ $setWindowFields: {
    partitionBy: "$region",                    // restart for each region (like GROUP BY, but rows stay)
    sortBy: { day: 1 },                        // the order inside each partition
    output: {
      running: { $sum: "$amount", window: { documents: ["unbounded", "current"] } },
      last2avg: { $avg: "$amount", window: { documents: [-1, 0] } },
      rank: { $rank: {} }
    }
} }` },
        { type: "h", text: "Windows" },
        { type: "list", items: [
          "`documents: [from, to]` counts **rows** relative to the current one: `\"unbounded\"`, `\"current\"` or an offset. `[\"unbounded\", \"current\"]` is a running total; `[-1, 0]` is the current row and the one before it.",
          "`range` and `unit` build windows on values (the last 7 days) instead of row counts.",
          "Ranking operators `$rank`, `$denseRank` and `$documentNumber` use the `sortBy` order and take no window.",
          "`$shift` reads a value from another row (the previous day), and `$derivative` / `$integral` compute rates over time.",
        ] },
        { type: "h", text: "Saving a result with $merge" },
        { type: "p", text: "`$merge` as the **last** stage writes the pipeline's output into a collection: it inserts new documents and can update, replace or fail on existing ones, chosen with `whenMatched` and `whenNotMatched`. `$out` is the older, simpler form that replaces the whole target collection. Together they let you precompute a report once and read it cheaply, instead of aggregating on every request." },
        { type: "warn", text: "Windows are computed per partition **after** sorting, so each partition must fit in memory (or be allowed on disk). Filter with `$match` before `$setWindowFields`, never after, or you will compute windows over rows you throw away." },
        { type: "tip", text: "To keep a precomputed collection fresh, schedule the `$merge` pipeline (cron, Atlas Triggers) with a `$match` on only the recent period, and let `whenMatched: \"replace\"` overwrite the changed rows." },
      ],
      example: {
        title: "A running total per region",
        code: `const rows = db.daily_sales.aggregate([
  { $setWindowFields: { partitionBy: "$region", sortBy: { day: 1 }, output: { running: { $sum: "$amount", window: { documents: ["unbounded", "current"] } } } } },
  { $match: { region: "south" } },
  { $sort: { day: 1 } }
]).toArray()
print(rows.map((r) => r.running).join(","))`,
        output: `80,280,370,480`,
        notes: [
          "South's daily amounts are 80, 200, 90 and 110. Each row's `running` is the sum from the first day up to that row.",
          "Here the `$match` sits after the window stage only to keep the example short; in real pipelines filter first.",
        ],
      },
      challenges: [
        {
          id: "running-total",
          title: "Running totals for both regions",
          task: "Add a `running` total of `amount` (from each region's first day up to the current day) to every row. Print `region=list` for each region, where the list is that region's running totals in day order, joined by commas.",
          starter: `const rows = db.daily_sales.aggregate([{ $sort: { region: 1, day: 1 } }]).toArray()
const byRegion = {}
for (const r of rows) (byRegion[r.region] ??= []).push(r.running)
print(Object.keys(byRegion).map((k) => k + "=" + byRegion[k].join(",")).join(" "))`,
          expected: `north=100,250,430,560 south=80,280,370,480`,
          hints: [
            "`$setWindowFields` with `partitionBy: \"$region\"` and `sortBy: { day: 1 }`.",
            "`running: { $sum: \"$amount\", window: { documents: [\"unbounded\", \"current\"] } }`, then sort by region and day.",
          ],
          solution: `const rows = db.daily_sales.aggregate([
  { $setWindowFields: { partitionBy: "$region", sortBy: { day: 1 }, output: { running: { $sum: "$amount", window: { documents: ["unbounded", "current"] } } } } },
  { $sort: { region: 1, day: 1 } }
]).toArray()
const byRegion = {}
for (const r of rows) (byRegion[r.region] ??= []).push(r.running)
print(Object.keys(byRegion).map((k) => k + "=" + byRegion[k].join(",")).join(" "))`,
          explain: "North's amounts are 100, 150, 180 and 130, so the running totals are 100, 250, 430, 560. The partition restarts the total for south, so the two regions never mix. The window kept all eight documents; `$group` would have left two.",
        },
        {
          id: "moving-average",
          title: "A two-day moving average",
          task: "Add `avg2`, the average of `amount` over the current day and the **previous** day within the same region. Print `region=list` for each region as before.",
          starter: `const rows = db.daily_sales.aggregate([{ $sort: { region: 1, day: 1 } }]).toArray()
const byRegion = {}
for (const r of rows) (byRegion[r.region] ??= []).push(r.avg2)
print(Object.keys(byRegion).map((k) => k + "=" + byRegion[k].join(",")).join(" "))`,
          expected: `north=100,125,165,155 south=80,140,145,100`,
          hints: [
            "The window `documents: [-1, 0]` means one row back up to the current row.",
            "`avg2: { $avg: \"$amount\", window: { documents: [-1, 0] } }`.",
          ],
          solution: `const rows = db.daily_sales.aggregate([
  { $setWindowFields: { partitionBy: "$region", sortBy: { day: 1 }, output: { avg2: { $avg: "$amount", window: { documents: [-1, 0] } } } } },
  { $sort: { region: 1, day: 1 } }
]).toArray()
const byRegion = {}
for (const r of rows) (byRegion[r.region] ??= []).push(r.avg2)
print(Object.keys(byRegion).map((k) => k + "=" + byRegion[k].join(",")).join(" "))`,
          explain: "On the first day there is no previous row, so the average is just that day (100). Day 2 is (100 + 150) / 2 = 125, day 3 is (150 + 180) / 2 = 165, and so on. The window slides over rows, not over time, so missing days would shorten it.",
        },
        {
          id: "best-day",
          title: "The best day in each region",
          task: "Rank each region's days by `amount`, highest first (`$rank`), keep rank 1, and print `region=dayOfMonth` sorted by region, separated by spaces. Use `$dayOfMonth` on `day`.",
          starter: `const rows = db.daily_sales.aggregate([{ $sort: { region: 1 } }]).toArray()
print(rows.map((r) => r.region + "=" + r.dom).join(" "))`,
          expected: `north=3 south=2`,
          hints: [
            "`$setWindowFields` with `partitionBy: \"$region\"`, `sortBy: { amount: -1 }` and `output: { rank: { $rank: {} } }`.",
            "Then `$match: { rank: 1 }` and `$project` the day of the month with `{ $dayOfMonth: \"$day\" }`.",
          ],
          solution: `const rows = db.daily_sales.aggregate([
  { $setWindowFields: { partitionBy: "$region", sortBy: { amount: -1 }, output: { rank: { $rank: {} } } } },
  { $match: { rank: 1 } },
  { $project: { _id: 0, region: 1, dom: { $dayOfMonth: "$day" } } },
  { $sort: { region: 1 } }
]).toArray()
print(rows.map((r) => r.region + "=" + r.dom).join(" "))`,
          explain: "North's best day is 3 March (180) and south's is 2 March (200). Ranking, then filtering on the rank, is the standard top-1-per-group pattern, and it extends to top-N with `rank <= N`.",
        },
        {
          id: "materialize-totals",
          title: "Save the totals with $merge",
          task: "Compute the total `amount` per region and write the results into a collection called `region_totals` with `$merge` (the group `_id` becomes each document's `_id`). A second query prints `region=total` from that collection.",
          check: "verify",
          starter: `db.daily_sales.aggregate([
  { $group: { _id: "$region", total: { $sum: "$amount" } } }
]).toArray()`,
          verify: `print(db.region_totals.find().sort({ _id: 1 }).toArray().map((d) => d._id + "=" + d.total).join(" "))`,
          expected: `north=560 south=480`,
          hints: [
            "`$merge` must be the last stage of the pipeline.",
            "`{ $merge: { into: \"region_totals\" } }`.",
          ],
          solution: `db.daily_sales.aggregate([
  { $group: { _id: "$region", total: { $sum: "$amount" } } },
  { $merge: { into: "region_totals" } }
])`,
          explain: "Without `$merge` the starter computes the totals and throws them away. With it, they are stored, so a dashboard can read `region_totals` instantly. Re-running the pipeline updates existing documents by `_id` and inserts new ones, by default.",
        },
      ],
      interview: [
        { q: "What is the difference between $group and $setWindowFields?", a: "$group collapses each group into a single document. $setWindowFields keeps every input document and adds computed fields based on a window of related rows within a partition, such as running totals, moving averages and ranks. Use windows when you need the detail rows plus a value derived from their neighbours." },
        { q: "How do you compute a running total or a rolling average in MongoDB?", a: "Use $setWindowFields with partitionBy (the group to restart on), sortBy (the order) and an output field such as { $sum: \"$amount\", window: { documents: [\"unbounded\", \"current\"] } } for a running total, or documents: [-1, 0] / [-6, 0] for a rolling window. Use range with a unit for windows defined by time instead of row count." },
        { q: "What are $out and $merge for, and how do they differ?", a: "Both write an aggregation's results to a collection, as the last stage, so expensive reports can be precomputed. $out replaces the target collection wholesale. $merge is incremental: it can insert, update, replace, merge or fail per document using whenMatched and whenNotMatched, and can target an existing collection, so it suits refreshing a summary." },
      ],
    },
  ],
};

export default level;
