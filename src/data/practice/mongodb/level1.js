// MongoDB · Level 1 — Basics. Schema: see src/data/practice/index.js.
// Every setup starts with db.dropDatabase() and declares no variables. Answers print with print() / JSON.stringify()
// so the output is one stable line; printjson() is shown in theory because it is what the shell uses.
const level = {
  id: "mongo-basics",
  title: "Basics",
  summary: "Documents, inserting, finding, projecting, sorting, updating and deleting: the everyday mongosh vocabulary.",
  lessons: [
    {
      id: "documents-and-inserting",
      title: "Documents, collections & inserting",
      summary: "How MongoDB stores data as BSON documents, what _id does, and how inserts succeed or fail.",
      minutes: 25,
      setup: `db.dropDatabase()
db.products.insertMany([
  { _id: 1, name: "Keyboard", price: 2499, stock: 40, tags: ["usb", "mechanical"] },
  { _id: 2, name: "Mouse", price: 899, stock: 120, tags: ["usb", "wireless"] },
  { _id: 3, name: "Monitor", price: 14999, stock: 15, tags: ["hdmi"] }
])`,
      theory: [
        { type: "p", text: "MongoDB stores **documents**: field and value pairs that look like JSON but are saved in a binary format called **BSON**. Documents live in **collections** (the rough equivalent of a table), and collections live in a **database**. Unlike a table row, two documents in the same collection do not have to share the same fields, and a field can hold a nested document or an array." },
        { type: "code", label: "one document", code: `{
  _id: 1,
  name: "Keyboard",
  price: 2499,
  tags: ["usb", "mechanical"],
  dimensions: { width: 44, depth: 14 }
}` },
        { type: "h", text: "You never create databases or collections by hand" },
        { type: "p", text: "In the shell, `db` is the database you connected to, and `db.products` is the collection called `products`. Both are created the first time you write to them. That is convenient, and it is also why a typo in a collection name silently creates a new, empty collection." },
        { type: "h", text: "_id: every document has one" },
        { type: "list", items: [
          "`_id` is the **primary key**. It is unique within the collection and is indexed automatically.",
          "If you leave it out, the driver generates an **ObjectId**: 12 bytes made of a timestamp, a random value and a counter. ObjectIds are roughly increasing, so they sort by creation time.",
          "You can supply your own `_id` (a number, string, or anything unique). It cannot be changed afterwards and it cannot be an array.",
        ] },
        { type: "h", text: "Inserting" },
        { type: "code", label: "the two insert calls", code: `db.products.insertOne({ name: "Webcam", price: 3499 })     // returns { acknowledged, insertedId }
db.products.insertMany([{ name: "Cable" }, { name: "Hub" }]) // returns { acknowledged, insertedIds }` },
        { type: "p", text: "`insertMany` is **ordered** by default: documents are inserted one after another and the first failure stops the rest. Pass `{ ordered: false }` to keep going past failures; MongoDB then attempts every document and reports all the errors at the end." },
        { type: "warn", text: "Inserting a document whose `_id` already exists throws a `MongoServerError` with **code 11000** (duplicate key). The documents inserted before the failure stay inserted: an `insertMany` is not a transaction." },
        { type: "h", text: "BSON has more types than JSON" },
        { type: "list", items: [
          "Numbers: `Int32`, `Int64` (`Long`), `Double` and `Decimal128`. The shell stores a whole number in 32-bit range as an int and a number with a fraction as a double. Use `Decimal128` for money you must add up exactly.",
          "`Date` (`ISODate(\"2024-01-05T00:00:00Z\")`), `ObjectId`, `Boolean`, `String`, `null`, arrays and embedded documents.",
          "Use the `$type` operator to find values of a given BSON type, for example `{ price: { $type: \"int\" } }`.",
        ] },
        { type: "tip", text: "Inside `mongosh --file`, shell helpers such as `show collections` do not work (they are not JavaScript). Use the function forms instead: `db.getCollectionNames()`." },
      ],
      example: {
        title: "An insert result and BSON types",
        code: `const result = db.products.insertOne({ name: "Headset", price: 1999.5, stock: 30 })
print(typeof result.insertedId, result.acknowledged)
print(db.products.countDocuments())
print(db.products.countDocuments({ price: { $type: "int" } }), db.products.countDocuments({ price: { $type: "double" } }))`,
        output: `object true
4
3 1`,
        notes: [
          "No `_id` was given, so the driver generated an ObjectId and returned it as `insertedId`.",
          "Three prices are whole numbers (stored as `int`), and 1999.5 has a fraction so it is stored as a `double`.",
        ],
      },
      challenges: [
        {
          id: "insert-one",
          title: "Insert a single product",
          task: "Add a Webcam with `_id: 4`, `price: 3499`, `stock: 25` and `tags: [\"usb\"]`, then print how many products there are.",
          starter: `// TODO: insert the webcam
print(db.products.countDocuments())`,
          expected: `4`,
          hints: [
            "`db.products.insertOne(document)` adds one document.",
            "Keep the `print` line after the insert so it counts the new document.",
          ],
          solution: `db.products.insertOne({ _id: 4, name: "Webcam", price: 3499, stock: 25, tags: ["usb"] })
print(db.products.countDocuments())`,
          explain: "`countDocuments()` with no filter counts every document in the collection. Because the statements run in order, the insert has finished before the count starts.",
        },
        {
          id: "insert-many",
          title: "Insert two products in one call",
          task: "Insert a Cable (`_id: 4`, price 299) and a Hub (`_id: 5`, price 1299) with a single call. This changes data, so a second query checks the product names.",
          check: "verify",
          starter: `// TODO: insert the cable and the hub
print("nothing inserted yet")`,
          verify: `print(db.products.find().sort({ _id: 1 }).toArray().map((p) => p.name).join(", "))`,
          expected: `Keyboard, Mouse, Monitor, Cable, Hub`,
          hints: [
            "`insertMany` takes an array of documents.",
            "Give each document its `_id`, `name` and `price`.",
          ],
          solution: `db.products.insertMany([
  { _id: 4, name: "Cable", price: 299 },
  { _id: 5, name: "Hub", price: 1299 }
])`,
          explain: "One `insertMany` is a single round trip to the server instead of two. The two documents do not need the same fields as the existing products: Cable and Hub have no `stock` or `tags`.",
        },
        {
          id: "duplicate-key",
          title: "Catch a duplicate key",
          task: "Product 2 already exists. Try to insert `{ _id: 2, name: \"Mouse Pro\" }` inside the `try` block, and let the `catch` print the error code.",
          starter: `try {
  // TODO: insert the duplicate
} catch (err) {
  print(err.code)
}`,
          expected: `11000`,
          hints: [
            "Put the `insertOne` call inside the `try` block.",
            "The `catch` block already prints `err.code`; you only need to provoke the error.",
          ],
          solution: `try {
  db.products.insertOne({ _id: 2, name: "Mouse Pro" })
} catch (err) {
  print(err.code)
}`,
          explain: "Error code 11000 is MongoDB's duplicate key error. In real code you branch on `err.code === 11000` to turn it into a friendly \"already exists\" response instead of a 500.",
        },
        {
          id: "unordered-insert",
          title: "Keep inserting past a failure",
          task: "The batch below contains a duplicate `_id: 1` in the middle. With the default ordered insert the last document is never tried. Make the batch unordered so only the duplicate is skipped, and print the product count.",
          starter: `try {
  db.products.insertMany([
    { _id: 10, name: "Cable" },
    { _id: 1, name: "Duplicate keyboard" },
    { _id: 11, name: "Hub" }
  ])
} catch (err) {
  // the duplicate is expected
}
print(db.products.countDocuments())`,
          expected: `5`,
          hints: [
            "`insertMany` accepts an options object as its second argument.",
            "`{ ordered: false }` makes MongoDB attempt every document.",
          ],
          solution: `try {
  db.products.insertMany([
    { _id: 10, name: "Cable" },
    { _id: 1, name: "Duplicate keyboard" },
    { _id: 11, name: "Hub" }
  ], { ordered: false })
} catch (err) {
  // the duplicate is expected
}
print(db.products.countDocuments())`,
          explain: "Ordered (the default) stops at the first error, so only `_id: 10` goes in and the count is 4. Unordered tries all three, skips the duplicate and the count is 5. Unordered is also faster on large batches because the server can process them in parallel.",
        },
      ],
      interview: [
        { q: "What is the _id field and what happens if you do not supply one?", a: "It is the document's primary key: unique within the collection and automatically indexed. If you omit it, the driver generates an ObjectId (a 12-byte value built from a timestamp, a random value and a counter), so ids are unique across machines without any coordination and roughly sort by creation time." },
        { q: "How is a MongoDB collection different from a relational table?", a: "A collection does not enforce a schema by default: documents can have different fields, and fields can be nested documents or arrays. You can add validation rules with a $jsonSchema validator, but flexibility is the default, so the application (or validation) has to keep the shape consistent." },
        { q: "What does insertMany do when one document fails?", a: "By default it is ordered and stops at the first failure, leaving earlier documents inserted (it is not atomic). With ordered: false it keeps going and reports every failure at the end. Either way, use a transaction if the batch must be all-or-nothing." },
      ],
    },
    {
      id: "finding-documents",
      title: "Finding documents with filters",
      summary: "Equality, comparison, $in, $or, $exists and the missing-field traps in find().",
      minutes: 25,
      setup: `db.dropDatabase()
db.customers.insertMany([
  { _id: 1, name: "Asha Rao", city: "Mumbai", age: 31, plan: "pro", active: true, spent: 12500 },
  { _id: 2, name: "Ravi Kumar", city: "Delhi", age: 27, plan: "free", active: true, spent: 0 },
  { _id: 3, name: "Meera Iyer", city: "Chennai", age: 45, plan: "team", active: false, spent: 48000 },
  { _id: 4, name: "Kabir Shah", city: "Mumbai", age: 38, plan: "pro", active: true, spent: 21000 },
  { _id: 5, name: "Nisha Patel", city: "Pune", age: 24, plan: "free", active: false, spent: 300 },
  { _id: 6, name: "Dev Menon", city: "Delhi", age: 52, plan: "team", active: true, spent: 67000 },
  { _id: 7, name: "Isha Nair", city: "Mumbai", age: 29, plan: "pro", active: true },
  { _id: 8, name: "Omar Khan", city: "Pune", age: 41, plan: "free", active: true, spent: 150 }
])`,
      theory: [
        { type: "p", text: "`db.collection.find(filter, projection)` returns a **cursor** over every document that matches the filter. The filter is itself a document: each field says what that field must look like. `find()` with no filter, or `find({})`, matches everything, and `findOne(filter)` returns the first match (or `null`)." },
        { type: "code", label: "filters", code: `db.customers.find({ city: "Mumbai" })                       // equality
db.customers.find({ city: "Mumbai", plan: "pro" })           // several fields: AND
db.customers.find({ age: { $gte: 30, $lt: 40 } })            // comparison operators
db.customers.find({ city: { $in: ["Delhi", "Pune"] } })      // any of a list
db.customers.find({ $or: [{ plan: "free" }, { age: { $gt: 50 } }] })` },
        { type: "h", text: "The operators you need" },
        { type: "list", items: [
          "Comparison: `$eq`, `$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$nin`.",
          "Logical: `$and`, `$or`, `$nor`, `$not`. Several fields in one filter are already an implicit AND; reach for `$and` only when you need the same field twice.",
          "Element: `$exists` tests whether a field is present, `$type` tests its BSON type.",
        ] },
        { type: "h", text: "Turning a cursor into something printable" },
        { type: "p", text: "A cursor is lazy: the shell prints the first 20 documents of an interactive result, but a script has to consume it. Call `.toArray()` to get a JavaScript array, or `.forEach(fn)` to loop. The answers in this track use `.toArray().map(...)` and `print(...)` so every result is one predictable line." },
        { type: "warn", text: "Missing fields trip people up. `{ spent: null }` matches documents where `spent` is `null` **or missing**. `{ spent: { $ne: 0 } }` also matches documents with no `spent` at all. Use `{ spent: { $exists: false } }` when you mean \"the field is not there\"." },
        { type: "tip", text: "Filters on a field that only some documents have are a sign to decide what \"missing\" means for your data. Either always store the field (with a default) or write the query so the missing case is handled on purpose." },
      ],
      example: {
        title: "$or and a comparison",
        code: `const names = db.customers.find({ $or: [{ plan: "free" }, { spent: { $gt: 40000 } }] }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))
print(db.customers.countDocuments({ age: { $lt: 30 } }))`,
        output: `Ravi Kumar, Meera Iyer, Nisha Patel, Dev Menon, Omar Khan
3`,
        notes: [
          "`sort({ _id: 1 })` makes the order explicit. Without a sort, MongoDB gives no guarantee about the order of results.",
          "`countDocuments(filter)` counts matches on the server and returns only a number.",
        ],
      },
      challenges: [
        {
          id: "pro-in-mumbai",
          title: "Combine two equalities",
          task: "Print the names of customers who are on the `pro` plan **and** live in Mumbai, in `_id` order, separated by commas.",
          starter: `const names = db.customers.find({}).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          expected: `Asha Rao, Kabir Shah, Isha Nair`,
          hints: [
            "Put both fields in one filter object.",
            "`{ city: \"Mumbai\", plan: \"pro\" }`.",
          ],
          solution: `const names = db.customers.find({ city: "Mumbai", plan: "pro" }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          explain: "Two fields in one filter document mean both must match. There is no need for `$and`.",
        },
        {
          id: "age-range",
          title: "A range on one field",
          task: "Print the names of customers aged 30 to 45 **inclusive**, in `_id` order.",
          starter: `const names = db.customers.find({}).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          expected: `Asha Rao, Meera Iyer, Kabir Shah, Omar Khan`,
          hints: [
            "Both bounds go in the same operator object: `{ age: { ... } }`.",
            "Inclusive bounds are `$gte` and `$lte`.",
          ],
          solution: `const names = db.customers.find({ age: { $gte: 30, $lte: 45 } }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          explain: "Putting `$gte` and `$lte` in the same object for `age` applies both to that one field. Writing `age: ...` twice in one filter would not work, because the second key silently replaces the first.",
        },
        {
          id: "active-delhi-or-pune",
          title: "A list of values plus a flag",
          task: "Print the names of **active** customers who live in Delhi or Pune, in `_id` order.",
          starter: `const names = db.customers.find({}).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          expected: `Ravi Kumar, Dev Menon, Omar Khan`,
          hints: [
            "`$in` matches any value from a list.",
            "Add `active: true` as a second field.",
          ],
          solution: `const names = db.customers.find({ city: { $in: ["Delhi", "Pune"] }, active: true }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          explain: "`$in` is shorter and indexes better than an `$or` of two equalities on the same field. Nisha Patel lives in Pune but is not active, so the second condition leaves her out.",
        },
        {
          id: "missing-spent",
          title: "Find the document that lacks a field",
          task: "One customer has no `spent` field at all. Print their name.",
          starter: `const names = db.customers.find({ spent: 0 }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          expected: `Isha Nair`,
          hints: [
            "The starter finds customers who spent exactly 0, which is a different thing.",
            "`{ spent: { $exists: false } }` matches documents where the field is absent.",
          ],
          solution: `const names = db.customers.find({ spent: { $exists: false } }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          explain: "A field that is missing is not the same as a field that is zero or `null`. `$exists: false` is the precise test. `{ spent: null }` would also find her, but it would match an explicit `null` too.",
        },
      ],
      interview: [
        { q: "How do you express AND and OR in a MongoDB filter?", a: "Several fields in one filter document are an implicit AND. Use $or (an array of filters) for OR, and $and only when you need the same field twice or want to combine $or groups. Prefer $in over an $or of equalities on one field." },
        { q: "What does find() return, and why can a script not just print it?", a: "A cursor: a lazy handle that fetches results in batches. The interactive shell prints the first batch, but in a script you consume it with toArray(), forEach(), or a for-await loop. This also means you should limit and project so you do not pull a huge collection into memory." },
        { q: "What is the difference between { field: null }, { field: { $exists: false } } and { field: { $ne: x } } for documents that lack the field?", a: "{ field: null } matches both an explicit null and a missing field. { $exists: false } matches only a missing field. { $ne: x } matches every document whose value is not x, and that includes documents where the field is missing, which often surprises people." },
      ],
    },
    {
      id: "projection-sort-paginate",
      title: "Projection, sorting & pagination",
      summary: "Return only the fields you need, order results, and page through them with limit and skip.",
      minutes: 25,
      setup: `db.dropDatabase()
db.books.insertMany([
  { _id: 1, title: "Dune", author: "Frank Herbert", year: 1965, rating: 4.5, pages: 412, publisher: { name: "Chilton", country: "US" } },
  { _id: 2, title: "Neuromancer", author: "William Gibson", year: 1984, rating: 4.0, pages: 271, publisher: { name: "Ace", country: "US" } },
  { _id: 3, title: "Foundation", author: "Isaac Asimov", year: 1951, rating: 4.3, pages: 255, publisher: { name: "Gnome Press", country: "US" } },
  { _id: 4, title: "Hyperion", author: "Dan Simmons", year: 1989, rating: 4.4, pages: 482, publisher: { name: "Doubleday", country: "US" } },
  { _id: 5, title: "The Dispossessed", author: "Ursula K. Le Guin", year: 1974, rating: 4.2, pages: 387, publisher: { name: "Harper & Row", country: "US" } },
  { _id: 6, title: "Solaris", author: "Stanislaw Lem", year: 1961, rating: 4.1, pages: 204, publisher: { name: "MON", country: "PL" } },
  { _id: 7, title: "Snow Crash", author: "Neal Stephenson", year: 1992, rating: 4.0, pages: 480, publisher: { name: "Bantam", country: "US" } },
  { _id: 8, title: "The Left Hand of Darkness", author: "Ursula K. Le Guin", year: 1969, rating: 4.3, pages: 304, publisher: { name: "Ace", country: "US" } }
])`,
      theory: [
        { type: "p", text: "The second argument to `find` is a **projection**: it says which fields to return. Fetching only what you need means less data over the network and, with the right index, no need to read the documents at all (a *covered query*, covered in Level 4)." },
        { type: "code", label: "projection", code: `db.books.find({}, { title: 1, year: 1 })              // include only title, year (and _id)
db.books.find({}, { title: 1, year: 1, _id: 0 })       // drop _id too
db.books.find({}, { pages: 0, publisher: 0 })           // exclude these, keep the rest
db.books.find({}, { "publisher.name": 1 })              // a nested field with dot notation` },
        { type: "warn", text: "Do not mix inclusion and exclusion in one projection (`{ title: 1, pages: 0 }` is an error). The one exception is `_id`, which you can always switch off with `_id: 0`." },
        { type: "h", text: "Sort, limit and skip" },
        { type: "list", items: [
          "`.sort({ year: 1 })` sorts ascending, `-1` descending. Several keys sort in the order you list them: `{ rating: -1, year: 1 }`.",
          "`.limit(n)` caps the number of documents returned, `.skip(n)` skips the first n.",
          "Whatever order you write them in, the server applies **sort, then skip, then limit**.",
          "Without a `sort`, the order of results is not guaranteed. Add a unique tie-breaker such as `_id` to make paging stable.",
        ] },
        { type: "p", text: "A page of results is `find(filter).sort(order).skip((page - 1) * size).limit(size)`. It is easy to write, but `skip` still walks past every skipped document, so deep pages get slower. Level 6 replaces it with keyset pagination." },
        { type: "h", text: "Counting and distinct values" },
        { type: "list", items: [
          "`countDocuments(filter)` is an exact count of matches. `estimatedDocumentCount()` reads collection metadata, is instant, and ignores filters.",
          "`distinct(\"field\", filter)` returns the unique values of one field as an array, in no guaranteed order.",
        ] },
        { type: "tip", text: "Reach into a nested document with **dot notation in quotes**: `find({ \"publisher.country\": \"US\" })`. Without the quotes, JavaScript would read it as a property access and fail." },
      ],
      example: {
        title: "Exclusion projection and distinct values",
        code: `print(JSON.stringify(db.books.findOne({ _id: 6 }, { _id: 0, publisher: 0, rating: 0, pages: 0 })))
print(db.books.distinct("author").sort().join(" | "))`,
        output: `{"title":"Solaris","author":"Stanislaw Lem","year":1961}
Dan Simmons | Frank Herbert | Isaac Asimov | Neal Stephenson | Stanislaw Lem | Ursula K. Le Guin | William Gibson`,
        notes: [
          "Excluding fields keeps everything else, in the order the fields are stored.",
          "`distinct` returns each author once even though Ursula K. Le Guin wrote two of the books. The `.sort()` here is plain JavaScript, applied to the returned array.",
        ],
      },
      challenges: [
        {
          id: "title-and-year",
          title: "Return only two fields",
          task: "Fetch book 3 so the document has only `title` and `year` (no `_id`), and print it with `JSON.stringify`.",
          starter: `const book = db.books.findOne({ _id: 3 })
print(JSON.stringify(book))`,
          expected: `{"title":"Foundation","year":1951}`,
          hints: [
            "`findOne` takes a projection as its second argument.",
            "`{ title: 1, year: 1, _id: 0 }`.",
          ],
          solution: `const book = db.books.findOne({ _id: 3 }, { title: 1, year: 1, _id: 0 })
print(JSON.stringify(book))`,
          explain: "Inclusion projection returns only the listed fields, plus `_id` unless you turn it off. `_id: 0` is the single exclusion allowed alongside inclusions.",
        },
        {
          id: "top-rated",
          title: "The top three by rating",
          task: "Print the titles of the three best-rated books. Break ties by the **earlier** publication year.",
          starter: `const titles = db.books.find({}).sort({ _id: 1 }).toArray().map((b) => b.title)
print(titles.join(", "))`,
          expected: `Dune, Hyperion, Foundation`,
          hints: [
            "Sort by rating descending first.",
            "A second sort key breaks ties: `{ rating: -1, year: 1 }`.",
            "Then `.limit(3)`.",
          ],
          solution: `const titles = db.books.find({}).sort({ rating: -1, year: 1 }).limit(3).toArray().map((b) => b.title)
print(titles.join(", "))`,
          explain: "Foundation (1951) and The Left Hand of Darkness (1969) are both rated 4.3. The `year: 1` tie-breaker puts Foundation first, so it takes the third place. Without a tie-breaker the order of equal ratings would be arbitrary.",
        },
        {
          id: "page-two",
          title: "Page two of the catalogue",
          task: "Show page 2 of the books sorted by `year` ascending, with 3 books per page. Print the titles.",
          starter: `const titles = db.books.find({}).sort({ year: 1 }).limit(3).toArray().map((b) => b.title)
print(titles.join(", "))`,
          expected: `The Left Hand of Darkness, The Dispossessed, Neuromancer`,
          hints: [
            "Page 2 means skipping the first page's 3 books.",
            "`.skip(3)` before `.limit(3)`, after the sort.",
          ],
          solution: `const titles = db.books.find({}).sort({ year: 1 }).skip(3).limit(3).toArray().map((b) => b.title)
print(titles.join(", "))`,
          explain: "The sorted order is Foundation, Solaris, Dune | The Left Hand of Darkness, The Dispossessed, Neuromancer | Hyperion, Snow Crash. `skip` throws away the first page and `limit` keeps the next three. The server always sorts first, so the order in which you chain them does not matter.",
        },
        {
          id: "us-publishers",
          title: "Count with a nested field",
          task: "Count the books whose `publisher.country` is `US` and print the number.",
          starter: `print(db.books.countDocuments({}))`,
          expected: `7`,
          hints: [
            "Nested fields use dot notation inside quotes.",
            "`{ \"publisher.country\": \"US\" }`.",
          ],
          solution: `print(db.books.countDocuments({ "publisher.country": "US" }))`,
          explain: "Dot notation walks into the embedded `publisher` document. Matching `{ publisher: { country: \"US\" } }` instead would compare the whole embedded document and find nothing, because the stored one also has a `name`.",
        },
      ],
      interview: [
        { q: "What is a projection and why use one?", a: "It is the second argument of find() and lists the fields to return. It cuts the data transferred and deserialized, and when an index contains all the projected fields (and _id is excluded or indexed) the server can answer from the index without reading documents at all." },
        { q: "Why can skip/limit pagination get slow, and what is the alternative?", a: "skip(n) still has to walk over n documents (or index entries) before returning the page, so the cost grows with the page number. Keyset (range) pagination filters on the last seen sort key, for example find({ _id: { $gt: lastId } }).limit(n), and stays fast at any depth." },
        { q: "In what order are sort, skip and limit applied?", a: "Always sort, then skip, then limit, regardless of the order you chain the methods in the shell. That is why paging needs a deterministic sort: with ties or no sort, pages can overlap or miss documents between requests." },
      ],
    },
    {
      id: "updating-and-deleting",
      title: "Updating, upserting & deleting",
      summary: "$set, $inc, $unset, $rename, updateMany, upsert, and deleting with write results.",
      minutes: 30,
      setup: `db.dropDatabase()
db.inventory.insertMany([
  { _id: "sku-1", name: "Notebook", qty: 100, price: 120, status: "active", location: "A1" },
  { _id: "sku-2", name: "Pen", qty: 500, price: 10, status: "active", location: "A2" },
  { _id: "sku-3", name: "Stapler", qty: 0, price: 250, status: "inactive", location: "B1" },
  { _id: "sku-4", name: "Folder", qty: 60, price: 35, status: "active", location: "B2" }
])`,
      theory: [
        { type: "p", text: "An update has two parts: a **filter** that picks the documents, and an **update document** built from update operators that says what to change. `updateOne` changes the first match, `updateMany` changes all of them. The change is applied by the server, atomically per document." },
        { type: "code", label: "update operators", code: `db.inventory.updateOne({ _id: "sku-1" }, { $set: { price: 130 } })          // set or add a field
db.inventory.updateOne({ _id: "sku-1" }, { $inc: { qty: -3 } })            // add a number (negative to subtract)
db.inventory.updateMany({ qty: 0 }, { $set: { status: "inactive" } })      // every match
db.inventory.updateOne({ _id: "sku-2" }, { $unset: { location: "" } })     // remove a field
db.inventory.updateMany({}, { $rename: { qty: "stock" } })                 // rename a field` },
        { type: "list", items: [
          "`$set` / `$unset` write and remove fields. `$inc` and `$mul` change numbers atomically with no read-modify-write race.",
          "`$min` / `$max` set a field only if the new value is lower / higher than the stored one. Handy for \"lowest price seen\".",
          "`$currentDate` stamps the server's time; `$setOnInsert` (below) applies only when an upsert creates a document.",
        ] },
        { type: "warn", text: "An update **document without operators** is a different operation: `updateOne(filter, { qty: 5 })` is rejected, and `replaceOne(filter, { qty: 5 })` swaps the *entire* document, dropping every other field except `_id`. Always use an operator unless replacing is exactly what you want." },
        { type: "h", text: "Upsert" },
        { type: "p", text: "With `{ upsert: true }`, an update that matches nothing **inserts** a document built from the filter's equality fields plus your update. Use `$setOnInsert` for fields that should only be set on creation. The result tells you which happened: `matchedCount`, `modifiedCount`, `upsertedCount`, and `insertedId` (the new `_id`, or `null`). The Node driver names that last field `upsertedId`; `mongosh` calls it `insertedId`." },
        { type: "h", text: "Deleting" },
        { type: "code", label: "delete", code: `db.inventory.deleteOne({ _id: "sku-3" })       // { acknowledged: true, deletedCount: 1 }
db.inventory.deleteMany({ status: "inactive" }) // every match
db.inventory.deleteMany({})                      // empties the collection but keeps its indexes` },
        { type: "tip", text: "Run the same filter through `find()` or `countDocuments()` before you run an `updateMany` or `deleteMany` on real data. There is no undo, and an empty filter `{}` matches every document." },
      ],
      example: {
        title: "Write results from update, upsert and delete",
        code: `const bump = db.inventory.updateOne({ _id: "sku-4" }, { $inc: { qty: 10 }, $set: { status: "restocked" } })
print(bump.matchedCount, bump.modifiedCount)
const none = db.inventory.updateOne({ _id: "sku-99" }, { $set: { qty: 1 } })
print(none.matchedCount, none.modifiedCount, none.insertedId)
print(db.inventory.deleteMany({ qty: 0 }).deletedCount)`,
        output: `1 1
0 0 null
1`,
        notes: [
          "`matchedCount` is how many documents the filter found; `modifiedCount` is how many actually changed. They differ when the update would not change anything.",
          "Without `upsert`, a filter that matches nothing is not an error: the call simply reports `0 0`.",
        ],
      },
      challenges: [
        {
          id: "sell-notebooks",
          title: "Sell three notebooks",
          task: "Subtract 3 from the `qty` of `sku-1` using an operator that cannot lose updates, then print its new `qty`.",
          starter: `print(db.inventory.findOne({ _id: "sku-1" }).qty)`,
          expected: `97`,
          hints: [
            "Use an update operator, not read-then-write in JavaScript.",
            "`$inc` with a negative number subtracts.",
          ],
          solution: `db.inventory.updateOne({ _id: "sku-1" }, { $inc: { qty: -3 } })
print(db.inventory.findOne({ _id: "sku-1" }).qty)`,
          explain: "`$inc` runs inside the server in one step, so two sales at the same moment both count. Reading `qty`, subtracting in JavaScript and writing it back could lose one of them.",
        },
        {
          id: "flag-low-stock",
          title: "Flag every low-stock item",
          task: "Set `status` to `\"low\"` for every item whose `qty` is below 100, and print how many documents were modified.",
          starter: `const result = db.inventory.updateMany({ _id: "none" }, { $set: { status: "low" } })
print(result.modifiedCount)`,
          expected: `2`,
          hints: [
            "`updateMany` changes every match.",
            "The filter is `{ qty: { $lt: 100 } }`.",
          ],
          solution: `const result = db.inventory.updateMany({ qty: { $lt: 100 } }, { $set: { status: "low" } })
print(result.modifiedCount)`,
          explain: "Stapler (qty 0) and Folder (qty 60) match; Notebook is exactly 100 so `$lt` leaves it out. `modifiedCount` reports 2 because both statuses really changed.",
        },
        {
          id: "upsert-new-sku",
          title: "Update-or-create with upsert",
          task: "Set `name` to `\"Marker\"` on `sku-9`, creating the document if it does not exist. Print the `insertedId` of the result.",
          starter: `const result = db.inventory.updateOne({ _id: "sku-9" }, { $set: { name: "Marker" } })
print(result.insertedId)`,
          expected: `sku-9`,
          hints: [
            "The third argument of `updateOne` is an options object.",
            "`{ upsert: true }`.",
          ],
          solution: `const result = db.inventory.updateOne({ _id: "sku-9" }, { $set: { name: "Marker" } }, { upsert: true })
print(result.insertedId)`,
          explain: "With no match and `upsert: true`, MongoDB inserts a document made from the filter (`_id: \"sku-9\"`) plus the `$set`. Without it, the starter just reports `null`, because nothing was created.",
        },
        {
          id: "unset-and-rename",
          title: "Remove one field and rename another",
          task: "Remove `location` from `sku-2`, and rename `qty` to `stock` in **every** document. This changes data, so a query then prints the field names of `sku-2`, sorted.",
          check: "verify",
          starter: `print("nothing changed yet")`,
          verify: `print(Object.keys(db.inventory.findOne({ _id: "sku-2" })).sort().join(","))`,
          expected: `_id,name,price,status,stock`,
          hints: [
            "`$unset` takes the field with any value, for example an empty string.",
            "`$rename` takes `{ oldName: \"newName\" }`.",
            "Two calls: one `updateOne`, one `updateMany` with an empty filter.",
          ],
          solution: `db.inventory.updateOne({ _id: "sku-2" }, { $unset: { location: "" } })
db.inventory.updateMany({}, { $rename: { qty: "stock" } })`,
          explain: "`$unset` and `$rename` are schema changes done one document at a time by the server. Renaming across a whole collection with `updateMany({}, ...)` is the standard way to migrate a field name without a script.",
        },
        {
          id: "delete-inactive",
          title: "Delete the inactive items",
          task: "Delete every item whose `status` is `inactive` and print the `deletedCount`.",
          starter: `const result = db.inventory.deleteMany({ _id: "none" })
print(result.deletedCount)`,
          expected: `1`,
          hints: [
            "`deleteMany` takes a filter like `find` does.",
            "`{ status: \"inactive\" }`.",
          ],
          solution: `const result = db.inventory.deleteMany({ status: "inactive" })
print(result.deletedCount)`,
          explain: "Only the Stapler is inactive. `deletedCount` is the quick way to confirm a bulk delete did what you expected, so check it in code instead of trusting the filter.",
        },
      ],
      interview: [
        { q: "Why use $inc instead of reading a value, adding to it and writing it back?", a: "$inc is applied inside the server as one atomic operation on the document, so concurrent updates never overwrite each other. Read-modify-write in the application has a race window where two clients read the same value and one update is lost." },
        { q: "What is the difference between updateOne with $set and replaceOne?", a: "$set changes only the fields you name and leaves the rest of the document alone. replaceOne swaps the whole document (except _id) for the one you provide, so any field you leave out is deleted. Replacing is right for a full rewrite and dangerous as a partial update." },
        { q: "What does upsert do and what does the result tell you?", a: "If the filter matches nothing, an upsert inserts a new document built from the filter's equality fields and the update. The result shows matchedCount, modifiedCount, upsertedCount and the new _id (insertedId in mongosh, upsertedId in the Node driver), so you can tell whether it updated an existing document or created one. Combine it with a unique index to make it safe under concurrency." },
      ],
    },
    {
      id: "array-updates",
      title: "Updating arrays",
      summary: "$push, $addToSet, $pull, $each, $slice, and updating elements with the positional operators.",
      minutes: 30,
      setup: `db.dropDatabase()
db.projects.insertMany([
  { _id: 1, title: "Launch site", tags: ["web", "urgent"], assignees: ["asha", "ravi"], recent: [1, 2, 3], checklist: [{ item: "design", done: true }, { item: "build", done: false }, { item: "test", done: false }] },
  { _id: 2, title: "Mobile app", tags: ["mobile"], assignees: ["ravi", "meera"], recent: [], checklist: [{ item: "wireframes", done: false }] },
  { _id: 3, title: "Data migration", tags: ["backend", "urgent"], assignees: ["meera"], recent: [10], checklist: [] }
])`,
      theory: [
        { type: "p", text: "Arrays are first-class in MongoDB, and there are update operators that change them **in place on the server**: no need to read the array, edit it in JavaScript and write it back (which races with other writers)." },
        { type: "code", label: "array update operators", code: `{ $push: { tags: "new" } }                              // append (duplicates allowed)
{ $addToSet: { tags: "new" } }                          // append only if not already present
{ $pull: { assignees: "ravi" } }                        // remove every element equal to "ravi"
{ $pop: { recent: 1 } }                                 // remove the last element (-1: the first)
{ $push: { recent: { $each: [4, 5], $slice: -3 } } }    // append several, then keep only the last 3` },
        { type: "h", text: "Updating one element in an array of documents" },
        { type: "list", items: [
          "**Positional `$`**: updates the *first* element that matched the query filter. The array field must appear in the filter. `updateOne({ _id: 1, \"checklist.item\": \"build\" }, { $set: { \"checklist.$.done\": true } })`.",
          "**All elements `$[]`**: `{ $set: { \"checklist.$[].done\": true } }` touches every element.",
          "**Filtered `$[name]`**: update only the elements an `arrayFilters` condition selects: `{ $set: { \"checklist.$[el].done\": true } }` with `{ arrayFilters: [{ \"el.done\": false }] }`.",
        ] },
        { type: "warn", text: "`$push` happily adds duplicates, and an unbounded `$push` makes a document grow without limit. A document can be at most **16 MB**, and arrays that keep growing are a classic modeling mistake. Bound them with `$slice`, or move the items into their own collection." },
        { type: "tip", text: "To treat an array as a set, use `$addToSet` and `$pull`. For \"the last N items\" (recent searches, latest log lines) use `$push` with `$each` and a negative `$slice`." },
      ],
      example: {
        title: "$addToSet, $pull and a bounded $push",
        code: `db.projects.updateOne({ _id: 1 }, { $addToSet: { tags: "urgent" } })
db.projects.updateOne({ _id: 1 }, { $push: { recent: { $each: [4, 5], $slice: -3 } } })
db.projects.updateMany({}, { $pull: { assignees: "ravi" } })
const p = db.projects.findOne({ _id: 1 })
print(p.tags.join(","), "|", p.recent.join(","), "|", p.assignees.join(","))`,
        output: `web,urgent | 3,4,5 | asha`,
        notes: [
          "\"urgent\" was already in `tags`, so `$addToSet` did nothing; `$push` would have added a second copy.",
          "`$slice: -3` keeps the last three elements after the push, so `recent` went from `[1, 2, 3]` to `[3, 4, 5]`.",
        ],
      },
      challenges: [
        {
          id: "add-unique-tag",
          title: "Add tags without duplicating",
          task: "Add the tags `urgent` and `q3` to project 1 so each appears only once, then print its tags joined by commas.",
          starter: `print(db.projects.findOne({ _id: 1 }).tags.join(","))`,
          expected: `web,urgent,q3`,
          hints: [
            "`$addToSet` skips values already in the array.",
            "To add several values at once, wrap them: `{ $each: [ ... ] }`.",
          ],
          solution: `db.projects.updateOne({ _id: 1 }, { $addToSet: { tags: { $each: ["urgent", "q3"] } } })
print(db.projects.findOne({ _id: 1 }).tags.join(","))`,
          explain: "`urgent` is already there so it is skipped; `q3` is appended at the end. `$push` with `$each` would have produced `urgent` twice.",
        },
        {
          id: "remove-assignee",
          title: "Remove a person from every project",
          task: "Remove `ravi` from the `assignees` of **every** project, then print each project's assignees as `id:name+name`, separated by spaces.",
          starter: `const rows = db.projects.find().sort({ _id: 1 }).toArray().map((p) => p._id + ":" + p.assignees.join("+"))
print(rows.join(" "))`,
          expected: `1:asha 2:meera 3:meera`,
          hints: [
            "Use `updateMany` so no project is missed.",
            "`{ $pull: { assignees: \"ravi\" } }` with an empty filter.",
          ],
          solution: `db.projects.updateMany({}, { $pull: { assignees: "ravi" } })
const rows = db.projects.find().sort({ _id: 1 }).toArray().map((p) => p._id + ":" + p.assignees.join("+"))
print(rows.join(" "))`,
          explain: "`$pull` removes every matching element from every array it reaches, and does nothing to documents where the value is absent (project 3), so no filter is needed.",
        },
        {
          id: "keep-last-three",
          title: "Keep only the last three entries",
          task: "Append `4` and `5` to project 1's `recent` array in one update so that it keeps only its **last three** elements. Print the array joined by commas.",
          starter: `print(db.projects.findOne({ _id: 1 }).recent.join(","))`,
          expected: `3,4,5`,
          hints: [
            "`$push` can take `$each` and `$slice`.",
            "A negative `$slice` keeps elements from the end.",
          ],
          solution: `db.projects.updateOne({ _id: 1 }, { $push: { recent: { $each: [4, 5], $slice: -3 } } })
print(db.projects.findOne({ _id: 1 }).recent.join(","))`,
          explain: "`[1, 2, 3]` plus `4, 5` is `[1, 2, 3, 4, 5]`, and `$slice: -3` trims it to the last three. This is the standard pattern for a bounded \"recent items\" list that cannot grow forever.",
        },
        {
          id: "check-off-item",
          title: "Tick one checklist item",
          task: "In project 1, set `done` to `true` for the checklist item named `build` using the positional operator. Print how many items are done afterwards.",
          starter: `const checklist = db.projects.findOne({ _id: 1 }).checklist
print(checklist.filter((c) => c.done).length)`,
          expected: `2`,
          hints: [
            "The filter must include the array field you want to match: `\"checklist.item\": \"build\"`.",
            "The update path uses `$`: `\"checklist.$.done\"`.",
          ],
          solution: `db.projects.updateOne({ _id: 1, "checklist.item": "build" }, { $set: { "checklist.$.done": true } })
const checklist = db.projects.findOne({ _id: 1 }).checklist
print(checklist.filter((c) => c.done).length)`,
          explain: "The positional `$` stands for the index of the first array element that matched the filter. Design was already done, build is now done, test is still open, so 2 of 3.",
        },
        {
          id: "complete-checklist",
          title: "Complete everything still open",
          task: "Using `arrayFilters`, set `done` to `true` for every checklist item in project 1 that is not done yet. Print how many items are done.",
          starter: `const checklist = db.projects.findOne({ _id: 1 }).checklist
print(checklist.filter((c) => c.done).length)`,
          expected: `3`,
          hints: [
            "Name the element in the update path: `\"checklist.$[open].done\"`.",
            "The options object takes `{ arrayFilters: [{ \"open.done\": false }] }`.",
          ],
          solution: `db.projects.updateOne({ _id: 1 }, { $set: { "checklist.$[open].done": true } }, { arrayFilters: [{ "open.done": false }] })
const checklist = db.projects.findOne({ _id: 1 }).checklist
print(checklist.filter((c) => c.done).length)`,
          explain: "`$[open]` is a placeholder for \"every element the `open` filter selects\". Here that is build and test, both with `done: false`. The plain `$` would only have changed the first match.",
        },
      ],
      interview: [
        { q: "What is the difference between $push and $addToSet?", a: "$push always appends, so you can end up with duplicates. $addToSet appends only when the value is not already in the array, which makes the array behave like a set. Both can take $each to add several values at once." },
        { q: "How do you update a single element inside an array of subdocuments?", a: "Match the element in the filter and use the positional $ operator for the first match (\"items.$.done\"), $[] to touch every element, or $[name] with arrayFilters to change only the elements a condition selects. All of them happen atomically on the server." },
        { q: "Why are unbounded arrays a modeling problem?", a: "A document is limited to 16 MB, every update to a big array rewrites more data, and the array's index entries grow with it. If an array can grow without a limit (comments, events), store the items in their own collection or bound the array with $slice or the bucket pattern." },
      ],
    },
  ],
};

export default level;
