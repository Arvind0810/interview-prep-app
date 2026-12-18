// MongoDB · Level 5 — Atomicity & consistency. Schema: see src/data/practice/index.js.
// Every setup starts with db.dropDatabase() and declares no variables. Transactions and change streams need a replica set;
// the run instructions start a one-node replica set, and so does the verifier.
const level = {
  id: "mongo-atomicity-consistency",
  title: "Atomicity & consistency",
  summary: "Atomic single-document updates, optimistic concurrency, multi-document transactions, read and write concern, idempotent writes and change streams.",
  lessons: [
    {
      id: "atomic-updates",
      title: "Atomic updates: findOneAndUpdate & guarded writes",
      summary: "Claim work, decrement stock and number invoices safely when many clients write at once.",
      minutes: 30,
      setup: `db.dropDatabase()
db.jobs.insertMany([
  { _id: 1, status: "queued", priority: 1, task: "resize-image" },
  { _id: 2, status: "queued", priority: 5, task: "send-email" },
  { _id: 3, status: "queued", priority: 3, task: "build-report" }
])
db.stock.insertOne({ _id: "sku-1", qty: 5 })
db.counters.insertOne({ _id: "invoice", seq: 41 })`,
      theory: [
        { type: "p", text: "Every write to **one document** in MongoDB is atomic: a client sees either all of an update or none of it, even when the update touches many fields or array elements. That guarantee is the foundation of safe concurrent code, and it is why modeling related data inside one document often removes the need for transactions." },
        { type: "p", text: "The danger is **read, decide, write** done in the application. Between your read and your write, another client can change the document, and your decision is stale. The cure is to make the check and the change **one operation**, so the server does both atomically." },
        { type: "code", label: "the atomic building blocks", code: `// check and change in one step: only matches (and updates) if there is enough stock
db.stock.updateOne({ _id: "sku-1", qty: { $gte: 3 } }, { $inc: { qty: -3 } })

// update one document AND get it back, in one atomic step
db.jobs.findOneAndUpdate(
  { status: "queued" },
  { $set: { status: "running" } },
  { sort: { priority: -1 }, returnDocument: "after" }   // highest priority first, return the updated document
)` },
        { type: "list", items: [
          "`findOneAndUpdate`, `findOneAndDelete` and `findOneAndReplace` find, change and return **one** document atomically. By default they return the document **as it was before** the change; pass `returnDocument: \"after\"` to get the new one.",
          "Their `sort` option decides which matching document is picked, which is how you build a work queue: `{ sort: { priority: -1 } }`.",
          "For a guarded write, put the condition in the **filter** and check `matchedCount` / `modifiedCount`: `0` means someone else got there first or the condition failed.",
        ] },
        { type: "warn", text: "Never write `const doc = findOne(...)` then `updateOne({ _id }, { $set: { qty: doc.qty - 3 } })`. Two clients that both read 5 will both write 2, and three units vanish. Use `$inc` with a guard in the filter." },
        { type: "tip", text: "The atomic counter is one of the oldest MongoDB patterns: a document `{ _id: \"invoice\", seq: 41 }` and `findOneAndUpdate({ _id: \"invoice\" }, { $inc: { seq: 1 } }, { returnDocument: \"after\" })` hands out unique, gap-free numbers across any number of clients." },
      ],
      example: {
        title: "Claiming the next job",
        code: `const job = db.jobs.findOneAndUpdate(
  { status: "queued" },
  { $set: { status: "running" } },
  { sort: { priority: -1 }, returnDocument: "after" }
)
print(job._id, job.task, job.status)
print(db.jobs.countDocuments({ status: "queued" }))`,
        output: `2 send-email running
2`,
        notes: [
          "Job 2 has the highest priority, so it is picked and marked `running` in the same operation. Two workers calling this at the same moment can never claim the same job.",
          "`returnDocument: \"after\"` makes the returned document already show `running`.",
        ],
      },
      challenges: [
        {
          id: "claim-next-job",
          title: "Claim the highest-priority job",
          task: "The starter reads the first queued job, which is not the most important one and does not mark it taken. Atomically claim the **highest-priority** queued job, setting its status to `running`, and print its `_id` and its new `status`.",
          starter: `const job = db.jobs.findOne({ status: "queued" })
print(job._id, job.status)`,
          expected: `2 running`,
          hints: [
            "`findOneAndUpdate(filter, update, options)` finds, updates and returns in one step.",
            "Options: `{ sort: { priority: -1 }, returnDocument: \"after\" }`.",
          ],
          solution: `const job = db.jobs.findOneAndUpdate(
  { status: "queued" },
  { $set: { status: "running" } },
  { sort: { priority: -1 }, returnDocument: "after" }
)
print(job._id, job.status)`,
          explain: "Because the filter and the update are one atomic operation, two competing workers can never both claim job 2: the second one's filter no longer matches it and it moves on to job 3. A `findOne` followed by `updateOne` would let both succeed.",
        },
        {
          id: "no-oversell",
          title: "Never sell stock you do not have",
          task: "Two customers each try to buy 3 units of `sku-1`, and only 5 are in stock. Make the second purchase fail instead of driving stock negative, by putting the check in the filter. Print the two `modifiedCount`s and the final `qty`.",
          starter: `const first = db.stock.updateOne({ _id: "sku-1" }, { $inc: { qty: -3 } })
const second = db.stock.updateOne({ _id: "sku-1" }, { $inc: { qty: -3 } })
print(first.modifiedCount, second.modifiedCount, db.stock.findOne({ _id: "sku-1" }).qty)`,
          expected: `1 0 2`,
          hints: [
            "Add a condition on `qty` to the filter so the update only matches when there is enough.",
            "`{ _id: \"sku-1\", qty: { $gte: 3 } }`.",
          ],
          solution: `const first = db.stock.updateOne({ _id: "sku-1", qty: { $gte: 3 } }, { $inc: { qty: -3 } })
const second = db.stock.updateOne({ _id: "sku-1", qty: { $gte: 3 } }, { $inc: { qty: -3 } })
print(first.modifiedCount, second.modifiedCount, db.stock.findOne({ _id: "sku-1" }).qty)`,
          explain: "After the first sale only 2 units remain, so the second filter matches nothing and `modifiedCount` is 0, which your code treats as \"sold out\". The check and the decrement are one operation, so no interleaving of clients can oversell.",
        },
        {
          id: "next-invoice-number",
          title: "Hand out the next invoice number",
          task: "The `invoice` counter currently holds `41`. Take the next number atomically and print it. The starter increments but prints the **old** value.",
          starter: `const counter = db.counters.findOneAndUpdate({ _id: "invoice" }, { $inc: { seq: 1 } })
print(counter.seq)`,
          expected: `42`,
          hints: [
            "`findOneAndUpdate` returns the document as it was before the update by default.",
            "Add the option `{ returnDocument: \"after\" }`.",
          ],
          solution: `const counter = db.counters.findOneAndUpdate({ _id: "invoice" }, { $inc: { seq: 1 } }, { returnDocument: "after" })
print(counter.seq)`,
          explain: "The increment and the read of the new value happen in one atomic step, so every caller gets a distinct number, with no gaps and no duplicates. Without `returnDocument: \"after\"`, you receive the pre-image, which is why the starter printed 41.",
        },
        {
          id: "pop-the-queue",
          title: "Take a job off the queue",
          task: "Remove the highest-priority job from the collection and print its `_id` and how many jobs remain. The starter only peeks at the first job and leaves everything in place.",
          starter: `const job = db.jobs.findOne({ status: "queued" })
print(job._id, db.jobs.countDocuments())`,
          expected: `2 2`,
          hints: [
            "`findOneAndDelete(filter, options)` removes one document and returns it.",
            "Use the `sort` option: `{ sort: { priority: -1 } }`.",
          ],
          solution: `const job = db.jobs.findOneAndDelete({ status: "queued" }, { sort: { priority: -1 } })
print(job._id, db.jobs.countDocuments())`,
          explain: "`findOneAndDelete` returns the deleted document, so the worker has the job data and nobody else can ever receive the same job. This is the simplest correct work queue in MongoDB.",
        },
      ],
      interview: [
        { q: "What does atomicity mean for a single document write in MongoDB?", a: "A write to one document, even one that modifies many fields, embedded documents or array elements, is all-or-nothing, and concurrent readers see either the old or the new version, never a half-applied one. This holds without transactions, so grouping data that changes together into one document gives you atomicity for free." },
        { q: "How do you decrement stock without ever overselling?", a: "Put the condition in the update filter and apply the change with an operator: updateOne({ _id: sku, qty: { $gte: n } }, { $inc: { qty: -n } }), then check matchedCount or modifiedCount. The check and the change are one atomic operation, so concurrent buyers cannot both succeed when only one unit set remains." },
        { q: "What does findOneAndUpdate give you that updateOne followed by findOne does not?", a: "Atomicity: it finds, updates and returns the same document in one step, so no other client can change it in between. It also supports sort to pick which document, which is how you implement queues and claim-next-item patterns, and returnDocument to choose the before or after version." },
      ],
    },
    {
      id: "optimistic-concurrency",
      title: "Optimistic concurrency with version fields",
      summary: "Detect conflicting edits with a version number, retry, and guard state transitions.",
      minutes: 25,
      setup: `db.dropDatabase()
db.pages.insertOne({ _id: "home", text: "v1", version: 1 })
db.counters.insertOne({ _id: "visits", n: 5, version: 1 })
db.posts.insertOne({ _id: 1, status: "draft" })`,
      theory: [
        { type: "p", text: "When two users edit the same document, the second save can silently overwrite the first: the **lost update**. Locking would fix it but is slow and fragile. **Optimistic concurrency** assumes conflicts are rare, lets everyone read, and makes the **write** conditional: \"apply my change only if nobody changed the document since I read it\"." },
        { type: "code", label: "the version pattern", code: `// 1. read, remembering the version
const doc = db.pages.findOne({ _id: "home" })

// 2. write only if the version is still the one we read, and bump it
const result = db.pages.updateOne(
  { _id: "home", version: doc.version },
  { $set: { text: "my edit" }, $inc: { version: 1 } }
)

// 3. matchedCount 0 means someone else won: reload and retry, or tell the user
if (result.matchedCount === 0) { /* conflict */ }` },
        { type: "list", items: [
          "The version can be an integer you `$inc`, a timestamp, or any value that changes on every write.",
          "On conflict you can **retry** (re-read, re-apply the change, write again, for automatic merges like counters) or **fail** to the user (\"this page changed, review and save again\", for human edits).",
          "A state machine is the same idea without a number: `updateOne({ _id, status: \"draft\" }, { $set: { status: \"published\" } })` only moves a document out of the state you expect.",
        ] },
        { type: "warn", text: "Retry loops need a limit. Under heavy contention, an unbounded loop can spin for a long time. Retry a few times with a short random delay, then give up with an error." },
        { type: "tip", text: "Optimistic concurrency needs no replica set and no transaction: it relies only on the atomicity of a single-document update, which every deployment has." },
      ],
      example: {
        title: "A guarded write and a conflict",
        code: `const doc = db.pages.findOne({ _id: "home" })
const win = db.pages.updateOne({ _id: "home", version: doc.version }, { $set: { text: "v2" }, $inc: { version: 1 } })
const lose = db.pages.updateOne({ _id: "home", version: doc.version }, { $set: { text: "v3" }, $inc: { version: 1 } })
print(win.matchedCount, lose.matchedCount, db.pages.findOne({ _id: "home" }).text)`,
        output: `1 0 v2`,
        notes: [
          "The second writer still holds version 1, which no longer exists, so its filter matches nothing and its change is not applied.",
        ],
      },
      challenges: [
        {
          id: "stop-the-lost-update",
          title: "Stop the lost update",
          task: "Editors A and B both load the page, then both save. Make B's save fail by putting each editor's loaded `version` in its update filter. Print A's and B's `modifiedCount` and the final text.",
          starter: `const a = db.pages.findOne({ _id: "home" })
const b = db.pages.findOne({ _id: "home" })
const saveA = db.pages.updateOne({ _id: "home" }, { $set: { text: "edited by A" }, $inc: { version: 1 } })
const saveB = db.pages.updateOne({ _id: "home" }, { $set: { text: "edited by B" }, $inc: { version: 1 } })
print(saveA.modifiedCount, saveB.modifiedCount, db.pages.findOne({ _id: "home" }).text)`,
          expected: `1 0 edited by A`,
          hints: [
            "Each save should only match if the page still has the version that editor loaded.",
            "Add `version: a.version` to A's filter and `version: b.version` to B's.",
          ],
          solution: `const a = db.pages.findOne({ _id: "home" })
const b = db.pages.findOne({ _id: "home" })
const saveA = db.pages.updateOne({ _id: "home", version: a.version }, { $set: { text: "edited by A" }, $inc: { version: 1 } })
const saveB = db.pages.updateOne({ _id: "home", version: b.version }, { $set: { text: "edited by B" }, $inc: { version: 1 } })
print(saveA.modifiedCount, saveB.modifiedCount, db.pages.findOne({ _id: "home" }).text)`,
          explain: "Both editors loaded version 1. A saved first and bumped the version to 2, so B's filter (`version: 1`) matches nothing. In the starter, B silently overwrote A's work. Now B's code sees `modifiedCount: 0` and can ask the user to reload.",
        },
        {
          id: "retry-on-conflict",
          title: "Retry until the write wins",
          task: "The loop below adds 1 to a counter while a concurrent writer sneaks in on the first attempt. Make the write conditional on the version that was read, so the first attempt fails and the loop retries. Print the number of attempts and the final `n`.",
          starter: `let attempts = 0
let done = false
while (!done) {
  attempts++
  const doc = db.counters.findOne({ _id: "visits" })
  if (attempts === 1) db.counters.updateOne({ _id: "visits" }, { $inc: { n: 10, version: 1 } })
  const result = db.counters.updateOne({ _id: "visits" }, { $inc: { n: 1, version: 1 } })
  done = result.modifiedCount === 1
}
print(attempts, db.counters.findOne({ _id: "visits" }).n)`,
          expected: `2 16`,
          hints: [
            "The write must only match when the version is still the one you read.",
            "Use `{ _id: \"visits\", version: doc.version }` as the filter.",
          ],
          solution: `let attempts = 0
let done = false
while (!done) {
  attempts++
  const doc = db.counters.findOne({ _id: "visits" })
  if (attempts === 1) db.counters.updateOne({ _id: "visits" }, { $inc: { n: 10, version: 1 } })
  const result = db.counters.updateOne({ _id: "visits", version: doc.version }, { $inc: { n: 1, version: 1 } })
  done = result.modifiedCount === 1
}
print(attempts, db.counters.findOne({ _id: "visits" }).n)`,
          explain: "On attempt 1 the intruder changed the version after the read, so the guarded write matched nothing and the loop went round again. On attempt 2 it re-read the fresh version and succeeded. Final value: 5 + 10 + 1 = 16, with nothing lost. (For a plain counter, `$inc` alone would be atomic; the version pattern matters when your new value depends on what you read.)",
        },
        {
          id: "publish-only-drafts",
          title: "Guard a state transition",
          task: "Publishing a post twice must only work once. Make the update match only posts whose `status` is still `draft`. Print each call's `matchedCount`.",
          starter: `const first = db.posts.updateOne({ _id: 1 }, { $set: { status: "published" } })
const second = db.posts.updateOne({ _id: 1 }, { $set: { status: "published" } })
print(first.matchedCount, second.matchedCount)`,
          expected: `1 0`,
          hints: [
            "Add the status you expect to the filter.",
            "`{ _id: 1, status: \"draft\" }`.",
          ],
          solution: `const first = db.posts.updateOne({ _id: 1, status: "draft" }, { $set: { status: "published" } })
const second = db.posts.updateOne({ _id: 1, status: "draft" }, { $set: { status: "published" } })
print(first.matchedCount, second.matchedCount)`,
          explain: "The first call finds a draft and publishes it. The second no longer finds a draft, so it matches nothing, which is how a double-click or a retried request is made harmless. Encoding the allowed transition in the filter makes the database enforce the state machine.",
        },
      ],
      interview: [
        { q: "What is optimistic concurrency control and how do you implement it in MongoDB?", a: "Instead of locking, you let clients read freely and make each write conditional on the document being unchanged since it was read. Store a version (or updatedAt) field, include the version you read in the update filter and increment it in the update. If matchedCount is 0, someone else changed the document first, so you reload and retry or report a conflict." },
        { q: "What is a lost update?", a: "Two clients read the same document, each computes a change and writes it back, and the second write overwrites the first without incorporating it. Atomic operators ($inc, $push), guarded filters and version fields are the standard ways to prevent it." },
        { q: "When should you retry on a conflict, and when should you not?", a: "Retry automatically when the change can be recomputed from fresh data without a human decision, such as counters, merges and idempotent updates, with a small bounded number of attempts. For human edits, surface the conflict so the user can review the other change instead of silently overwriting it." },
      ],
    },
    {
      id: "transactions",
      title: "Multi-document transactions",
      summary: "Commit or roll back several writes across collections, and what snapshot isolation guarantees.",
      minutes: 35,
      setup: `db.dropDatabase()
db.accounts.insertMany([{ _id: "A", balance: 100 }, { _id: "B", balance: 50 }])`,
      theory: [
        { type: "p", text: "Single-document writes are atomic, but some operations must change **several documents or collections together** or not at all: moving money, creating an order and reducing stock. MongoDB supports **multi-document ACID transactions** for that. They require a **replica set** (or a sharded cluster); a standalone server has no transactions." },
        { type: "code", label: "withTransaction", code: `const session = db.getMongo().startSession()
const accounts = session.getDatabase(db.getName()).accounts   // use THIS handle inside the transaction

session.withTransaction(() => {
  accounts.updateOne({ _id: "A" }, { $inc: { balance: -30 } })
  accounts.updateOne({ _id: "B" }, { $inc: { balance: 30 } })
})
session.endSession()` },
        { type: "list", items: [
          "`withTransaction(fn)` starts a transaction, runs `fn`, and **commits**. If `fn` throws, it **aborts** (rolls everything back) and rethrows. It also retries on transient errors such as write conflicts.",
          "For manual control: `session.startTransaction()`, then `session.commitTransaction()` or `session.abortTransaction()`.",
          "Every operation that must be part of the transaction goes through the **session's** database handle. Operations on plain `db` run **outside** it and are not rolled back.",
          "Transactions provide **snapshot isolation**: reads inside see a consistent snapshot from when the transaction began and ignore writes committed by others after that.",
        ] },
        { type: "warn", text: "Transactions are not free. They hold resources, have a default lifetime limit of 60 seconds, add contention, and cannot create or drop indexes. Keep them short, touch few documents, and prefer a single-document design (embed the data that changes together) whenever you can." },
        { type: "tip", text: "A transaction that fails with a `TransientTransactionError` or `UnknownTransactionCommitResult` label is safe to retry. `withTransaction` does that for you, which is the main reason to prefer it over manual `startTransaction`." },
      ],
      example: {
        title: "A committed transfer",
        code: `const session = db.getMongo().startSession()
const accounts = session.getDatabase(db.getName()).accounts
session.withTransaction(() => {
  accounts.updateOne({ _id: "A" }, { $inc: { balance: -30 } })
  accounts.updateOne({ _id: "B" }, { $inc: { balance: 30 } })
})
session.endSession()
print(db.accounts.find().sort({ _id: 1 }).toArray().map((a) => a._id + "=" + a.balance).join(" "))`,
        output: `A=70 B=80`,
        notes: [
          "Both updates become visible together when the transaction commits. No reader sees A debited but B not yet credited.",
        ],
      },
      challenges: [
        {
          id: "rollback-on-crash",
          title: "A crash in the middle must undo the debit",
          task: "The transfer below crashes after debiting A and before crediting B, and money disappears. Wrap both updates in a transaction so that the failed transfer changes nothing. Print the balances.",
          starter: `const crash = () => { throw new Error("crash before crediting B") }
try {
  db.accounts.updateOne({ _id: "A" }, { $inc: { balance: -30 } })
  crash()
  db.accounts.updateOne({ _id: "B" }, { $inc: { balance: 30 } })
} catch (err) {
  // the transfer failed halfway
}
print(db.accounts.find().sort({ _id: 1 }).toArray().map((a) => a._id + "=" + a.balance).join(" "))`,
          expected: `A=100 B=50`,
          hints: [
            "Start a session and use `session.withTransaction(() => { ... })`.",
            "Inside it, use the session's collection handle: `session.getDatabase(db.getName()).accounts`.",
          ],
          solution: `const crash = () => { throw new Error("crash before crediting B") }
const session = db.getMongo().startSession()
const accounts = session.getDatabase(db.getName()).accounts
try {
  session.withTransaction(() => {
    accounts.updateOne({ _id: "A" }, { $inc: { balance: -30 } })
    crash()
    accounts.updateOne({ _id: "B" }, { $inc: { balance: 30 } })
  })
} catch (err) {
  // the transfer failed halfway
}
session.endSession()
print(db.accounts.find().sort({ _id: 1 }).toArray().map((a) => a._id + "=" + a.balance).join(" "))`,
          explain: "When the callback throws, `withTransaction` aborts and the debit is rolled back, so both balances are as before. In the starter, the debit was applied immediately and permanently, leaving A short by 30 and B unchanged.",
        },
        {
          id: "commit-transfer-and-ledger",
          title: "Commit a transfer and its ledger entry",
          task: "In **one transaction**, move 30 from A to B and insert a ledger document `{ from: \"A\", to: \"B\", amount: 30 }` into `ledger`. This changes data, so a second query prints the balances and the ledger size.",
          check: "verify",
          starter: `print("transfer not done yet")`,
          verify: `print(db.accounts.find().sort({ _id: 1 }).toArray().map((a) => a._id + "=" + a.balance).join(" "), "ledger=" + db.ledger.countDocuments())`,
          expected: `A=70 B=80 ledger=1`,
          hints: [
            "Three writes: debit A, credit B and the ledger insert, all through the session's database handle.",
            "`const database = session.getDatabase(db.getName())`, then `database.accounts`, `database.ledger`.",
          ],
          solution: `const session = db.getMongo().startSession()
const database = session.getDatabase(db.getName())
session.withTransaction(() => {
  database.accounts.updateOne({ _id: "A" }, { $inc: { balance: -30 } })
  database.accounts.updateOne({ _id: "B" }, { $inc: { balance: 30 } })
  database.ledger.insertOne({ from: "A", to: "B", amount: 30 })
})
session.endSession()`,
          explain: "A ledger that can disagree with the balances is the classic reason for transactions: either all three writes are visible, or none. Note that the `ledger` collection did not exist beforehand; transactions can create it implicitly.",
        },
        {
          id: "abort-by-hand",
          title: "Start a transaction, then abort it",
          task: "Open a transaction manually, insert order `{ _id: 1, total: 500 }` inside it, then **abort**. Print how many orders exist afterwards. The starter inserts with no transaction.",
          starter: `db.orders.insertOne({ _id: 1, total: 500 })
print(db.orders.countDocuments())`,
          expected: `0`,
          hints: [
            "`session.startTransaction()` begins, `session.abortTransaction()` throws everything away.",
            "Insert through `session.getDatabase(db.getName()).orders`, and end the session afterwards.",
          ],
          solution: `const session = db.getMongo().startSession()
const orders = session.getDatabase(db.getName()).orders
session.startTransaction()
orders.insertOne({ _id: 1, total: 500 })
session.abortTransaction()
session.endSession()
print(db.orders.countDocuments())`,
          explain: "Inside the transaction the insert is visible only to that session, and the abort discards it. Manual control is useful when your own code decides, after doing some work, that the transaction should not commit.",
        },
        {
          id: "snapshot-isolation",
          title: "See what snapshot isolation guarantees",
          task: "Inside a snapshot transaction, read A's balance, then change it from **outside** the transaction (plain `db`), then read it again inside. Abort at the end. Print the two inside readings and the outside balance as `first second outside`. The starter does it all without a transaction.",
          starter: `const first = db.accounts.findOne({ _id: "A" }).balance
db.accounts.updateOne({ _id: "A" }, { $set: { balance: 999 } })
const second = db.accounts.findOne({ _id: "A" }).balance
print(first, second, db.accounts.findOne({ _id: "A" }).balance)`,
          expected: `100 100 999`,
          hints: [
            "Start the transaction with `session.startTransaction({ readConcern: { level: \"snapshot\" } })`.",
            "Read inside through `session.getDatabase(db.getName()).accounts`; write outside through `db.accounts`.",
          ],
          solution: `const session = db.getMongo().startSession()
const accounts = session.getDatabase(db.getName()).accounts
session.startTransaction({ readConcern: { level: "snapshot" } })
const first = accounts.findOne({ _id: "A" }).balance
db.accounts.updateOne({ _id: "A" }, { $set: { balance: 999 } })
const second = accounts.findOne({ _id: "A" }).balance
session.abortTransaction()
session.endSession()
print(first, second, db.accounts.findOne({ _id: "A" }).balance)`,
          explain: "The transaction keeps reading from the snapshot taken at its first read, so it still sees 100 even though the committed value is now 999. That repeatable view is what lets a transaction compute a consistent result, and it is also why a transaction that later writes to A would hit a write conflict.",
        },
      ],
      interview: [
        { q: "When do you need a multi-document transaction in MongoDB?", a: "When several writes across documents or collections must succeed or fail together and cannot be combined into one document, such as transferring money between accounts or creating an order and decrementing stock. If you can embed the data that changes together in one document, single-document atomicity is simpler and faster." },
        { q: "What does withTransaction do beyond startTransaction and commit?", a: "It runs your callback in a transaction, commits on success, aborts and rethrows on an error, and automatically retries the whole callback on transient errors (such as write conflicts) and the commit on unknown commit results. That removes the error-handling boilerplate that manual transactions require." },
        { q: "What isolation level do transactions provide, and what does it mean?", a: "Snapshot isolation: reads inside the transaction see a consistent snapshot as of the transaction's start, unaffected by concurrent commits, and writes that conflict with another committed change fail with a write conflict and are retried. Changes become visible to others only when the transaction commits." },
      ],
    },
    {
      id: "write-and-read-concern",
      title: "Write concern & read concern",
      summary: "How many nodes must confirm a write, what a read may see, and the errors you get when the guarantee cannot be met.",
      minutes: 25,
      setup: `db.dropDatabase()
db.events.insertOne({ _id: 0, type: "boot" })`,
      theory: [
        { type: "p", text: "In a replica set, data is copied from the **primary** to **secondaries**. **Write concern** and **read concern** let each operation choose its own trade-off between speed and safety." },
        { type: "h", text: "Write concern" },
        { type: "list", items: [
          "`w: 1`: the primary has applied the write. `w: \"majority\"`: most nodes have it, so it survives a failover. This is the default in modern versions.",
          "`w: 0`: **fire and forget**. The driver does not wait for any acknowledgement, and the result has `acknowledged: false`. Use it only for data you can afford to lose.",
          "`j: true`: wait until the write is in the **journal** on disk, so it survives a crash of that node.",
          "`wtimeout`: give up waiting after this many milliseconds (the write may still be applied).",
          "Asking for more nodes than exist (`w: 2` on a one-node set) fails immediately with code **100**, `UnsatisfiableWriteConcern`.",
        ] },
        { type: "code", label: "per-operation write concern", code: `db.orders.insertOne(doc, { writeConcern: { w: "majority", j: true, wtimeout: 5000 } })` },
        { type: "h", text: "Read concern" },
        { type: "list", items: [
          "`local` (default): returns the node's latest data, which might be rolled back if the node loses an election.",
          "`majority`: returns only data acknowledged by a majority, which can never be rolled back.",
          "`snapshot` (in transactions) and `linearizable` (strongest, slowest, reads the latest majority-committed value) are for stricter needs.",
        ] },
        { type: "p", text: "**Read preference** is a separate setting: it chooses *which node* serves a read (`primary`, `secondaryPreferred`, `nearest`). Reading from secondaries scales reads but can return slightly **stale** data, because of replication lag." },
        { type: "warn", text: "`w: 1` is not durable across a failover: if the primary dies before replicating, a new primary may not have your write, and it is rolled back. Use `w: \"majority\"` for data you cannot lose, and pair it with `majority` reads if you must read your own writes." },
        { type: "tip", text: "You rarely set these per call. Set sensible defaults on the connection string (`w=majority`) and override only for the exceptions: relaxed for high-volume logs, strict for payments." },
      ],
      example: {
        title: "Acknowledged and unacknowledged writes",
        code: `print(db.events.insertOne({ type: "a" }).acknowledged)
print(db.events.insertOne({ type: "b" }, { writeConcern: { w: 0 } }).acknowledged)`,
        output: `true
false`,
        notes: [
          "With `w: 0` the driver returns immediately and cannot tell you whether the write succeeded, which is why it is rare.",
        ],
      },
      challenges: [
        {
          id: "fire-and-forget",
          title: "Do not wait for an acknowledgement",
          task: "Debug log lines may be lost, and speed matters more. Insert one with write concern `w: 0` and print whether the result is acknowledged.",
          starter: `const result = db.events.insertOne({ type: "debug-line" })
print(result.acknowledged)`,
          expected: `false`,
          hints: [
            "Write concern is an option of the insert call.",
            "`{ writeConcern: { w: 0 } }`.",
          ],
          solution: `const result = db.events.insertOne({ type: "debug-line" }, { writeConcern: { w: 0 } })
print(result.acknowledged)`,
          explain: "With `w: 0` nothing confirms the write, so `acknowledged` is `false` and you will never learn about a failure. The trade-off is a faster, lighter request, acceptable for telemetry and not for business data.",
        },
        {
          id: "unsatisfiable-concern",
          title: "Ask for more nodes than exist",
          task: "This server is a single-node replica set. Insert with write concern `w: 2` inside the `try` block, so it fails, and print the error code.",
          starter: `try {
  db.events.insertOne({ type: "audit" }, { writeConcern: { w: 1 } })
  print("inserted")
} catch (err) {
  print(err.code)
}`,
          expected: `100`,
          hints: [
            "Change the number of nodes that must acknowledge.",
            "`{ writeConcern: { w: 2 } }`.",
          ],
          solution: `try {
  db.events.insertOne({ type: "audit" }, { writeConcern: { w: 2 } })
  print("inserted")
} catch (err) {
  print(err.code)
}`,
          explain: "Code 100 (`UnsatisfiableWriteConcern`) means the requested number of data-bearing nodes can never be reached. Seeing it in production usually means a node is down or the replica set is smaller than your configuration assumes.",
        },
        {
          id: "durable-write",
          title: "A write that survives a failover",
          task: "Insert an important event with majority write concern, journaled, and a 5000 ms timeout, and print whether it was acknowledged.",
          starter: `const result = db.events.insertOne({ type: "payment" }, { writeConcern: { w: 0 } })
print(result.acknowledged)`,
          expected: `true`,
          hints: [
            "Replace `w: 0` with the majority setting.",
            "`{ w: \"majority\", j: true, wtimeout: 5000 }`.",
          ],
          solution: `const result = db.events.insertOne({ type: "payment" }, { writeConcern: { w: "majority", j: true, wtimeout: 5000 } })
print(result.acknowledged)`,
          explain: "`w: \"majority\"` waits until most nodes have the write, `j: true` until it is on disk, and `wtimeout` stops the client from waiting forever if a majority is unavailable. This is the setting for data you cannot afford to lose.",
        },
      ],
      interview: [
        { q: "What do w: 1, w: \"majority\" and w: 0 mean?", a: "w: 1 acknowledges once the primary has applied the write; w: \"majority\" waits until a majority of data-bearing nodes have it, so it survives a primary failover and cannot be rolled back; w: 0 does not wait for any acknowledgement, so the client cannot know whether the write succeeded." },
        { q: "What is the difference between write concern, read concern and read preference?", a: "Write concern says how many nodes must confirm a write (and whether it is journaled). Read concern says how up to date and durable the data returned by a read must be (local, majority, snapshot, linearizable). Read preference says which node (primary, secondary, nearest) serves the read." },
        { q: "Why can a w: 1 write be lost?", a: "If the primary acknowledges the write and then fails before replicating it, a secondary elected as the new primary does not have it, and when the old primary rejoins it rolls that write back. A majority write concern avoids this because a majority of nodes already hold the write." },
      ],
    },
    {
      id: "idempotency-and-change-streams",
      title: "Idempotent writes & change streams",
      summary: "Make retries harmless with unique keys and dedupe records, and react to changes with a change stream.",
      minutes: 30,
      setup: `db.dropDatabase()
db.wallet.insertOne({ _id: "asha", balance: 100 })`,
      theory: [
        { type: "p", text: "Networks fail and clients retry, so the same request will sometimes arrive twice: a webhook delivered again, a payment button double-clicked, a message queue redelivering. A write is **idempotent** if doing it twice has the same effect as doing it once. MongoDB gives you the pieces to build that." },
        { type: "list", items: [
          "**A unique index on an idempotency key** (`requestId`, a webhook's event id) makes the second insert fail with error 11000, which you catch and treat as \"already done\".",
          "**A dedupe (\"inbox\") collection** keyed by event id: insert the id first, and only do the side effect if the insert succeeded.",
          "**Upsert with `$setOnInsert`** creates a document once and leaves it alone afterwards: `updateOne({ requestId }, { $setOnInsert: { ... } }, { upsert: true })`.",
        ] },
        { type: "code", label: "dedupe with an inbox", code: `try {
  db.processed.insertOne({ _id: event.id })        // fails with 11000 if we have seen this event
  db.wallet.updateOne({ _id: "asha" }, { $inc: { balance: event.amount } })
} catch (err) {
  if (err.code !== 11000) throw err                // a real error: do not swallow it
}` },
        { type: "warn", text: "Two separate writes (record the id, then credit) are not atomic: a crash between them leaves the event recorded but not applied. Put both in a transaction, or design the side effect itself to be the idempotent step." },
        { type: "h", text: "Change streams" },
        { type: "p", text: "A **change stream** lets you subscribe to changes in a collection, a database or a whole deployment, and receive each insert, update, replace and delete as an event (`operationType`, `documentKey`, `fullDocument`, `updateDescription`). It is built on the replica set's oplog, so it needs a replica set, survives restarts through **resume tokens**, and is the standard way to build notifications, cache invalidation and outbox publishers." },
        { type: "code", label: "watching a collection", code: `const cursor = db.events.watch([], { maxAwaitTimeMS: 2000 })
cursor.disableBlockWarnings()
cursor.tryNext()                       // opens the stream so no later change is missed
// ... changes happen ...
const change = cursor.next()           // { operationType: "insert", fullDocument: {...}, ... }
cursor.close()` },
        { type: "tip", text: "Persist the stream's resume token (the `_id` of each event) after you process it. If your consumer restarts, `watch([], { resumeAfter: token })` continues exactly where it stopped, with no missed or repeated events." },
      ],
      example: {
        title: "A unique key turns a retry into a no-op",
        code: `db.payments.createIndex({ requestId: 1 }, { unique: true })
const attempt = () => {
  try {
    db.payments.insertOne({ requestId: "req-1", amount: 250 })
    return "created"
  } catch (err) {
    if (err.code === 11000) return "duplicate"
    throw err
  }
}
print(attempt(), attempt(), db.payments.countDocuments())`,
        output: `created duplicate 1`,
        notes: [
          "The second attempt is rejected by the index, not by application logic, so it holds even when two requests arrive at the same instant.",
        ],
      },
      challenges: [
        {
          id: "credit-once",
          title: "Credit a webhook only once",
          task: "The payment provider delivers webhook `evt_1` (credit 50) **three times**. Record each event id in a `processed` collection (as its `_id`) and credit the wallet only when the insert succeeds. Print Asha's balance.",
          starter: `const webhook = { id: "evt_1", amount: 50 }
for (let attempt = 0; attempt < 3; attempt++) {
  db.wallet.updateOne({ _id: "asha" }, { $inc: { balance: webhook.amount } })
}
print(db.wallet.findOne({ _id: "asha" }).balance)`,
          expected: `150`,
          hints: [
            "Insert `{ _id: webhook.id }` into `processed` before crediting. A repeat fails with 11000.",
            "Put the insert and the credit inside `try`, and in `catch` rethrow anything that is not code 11000.",
          ],
          solution: `const webhook = { id: "evt_1", amount: 50 }
for (let attempt = 0; attempt < 3; attempt++) {
  try {
    db.processed.insertOne({ _id: webhook.id })
    db.wallet.updateOne({ _id: "asha" }, { $inc: { balance: webhook.amount } })
  } catch (err) {
    if (err.code !== 11000) throw err
  }
}
print(db.wallet.findOne({ _id: "asha" }).balance)`,
          explain: "Only the first delivery manages to insert `evt_1`, so only it credits the wallet: 100 + 50 = 150. The starter credited three times (250). Wrapping the insert and the credit in a transaction would also protect against a crash between them.",
        },
        {
          id: "one-payment-per-request",
          title: "One payment per request id",
          task: "A flaky client submits the payment `{ requestId: \"req-7\", amount: 500 }` three times. Add a unique index on `requestId` and make the loop ignore only duplicate-key errors, so exactly one payment is stored. Print the payment count.",
          starter: `for (let attempt = 0; attempt < 3; attempt++) {
  db.payments.insertOne({ requestId: "req-7", amount: 500 })
}
print(db.payments.countDocuments())`,
          expected: `1`,
          hints: [
            "Create the unique index before the loop.",
            "Catch errors in the loop and rethrow unless `err.code === 11000`.",
          ],
          solution: `db.payments.createIndex({ requestId: 1 }, { unique: true })
for (let attempt = 0; attempt < 3; attempt++) {
  try {
    db.payments.insertOne({ requestId: "req-7", amount: 500 })
  } catch (err) {
    if (err.code !== 11000) throw err
  }
}
print(db.payments.countDocuments())`,
          explain: "The index is the real guard: it is enforced by the database even when two requests race. Catching only 11000 matters: swallowing every error would hide real failures such as a network drop or a validation error.",
        },
        {
          id: "watch-three-changes",
          title: "Read three change events",
          task: "A change stream is already open and three changes are made (insert, update, delete). Read three events from the cursor and collect their `operationType`s. Print them separated by spaces.",
          starter: `const cursor = db.events.watch([], { maxAwaitTimeMS: 2000 })
cursor.disableBlockWarnings()
cursor.tryNext()
db.events.insertOne({ _id: 1, type: "signup" })
db.events.updateOne({ _id: 1 }, { $set: { type: "login" } })
db.events.deleteOne({ _id: 1 })
const seen = []
// TODO: read three change events from the cursor and push each operationType into seen
cursor.close()
print(seen.join(" "))`,
          expected: `insert update delete`,
          hints: [
            "`cursor.next()` returns the next change event and waits for one if needed.",
            "Loop until `seen.length` is 3, pushing `cursor.next().operationType`.",
          ],
          solution: `const cursor = db.events.watch([], { maxAwaitTimeMS: 2000 })
cursor.disableBlockWarnings()
cursor.tryNext()
db.events.insertOne({ _id: 1, type: "signup" })
db.events.updateOne({ _id: 1 }, { $set: { type: "login" } })
db.events.deleteOne({ _id: 1 })
const seen = []
while (seen.length < 3) seen.push(cursor.next().operationType)
cursor.close()
print(seen.join(" "))`,
          explain: "Each write produced one event, in commit order. The first `tryNext()` call matters: it opens the stream, so changes made afterwards are not missed. A real consumer would run a loop like this forever, storing each event's resume token as it goes.",
        },
      ],
      interview: [
        { q: "What does it mean for a write to be idempotent, and how do you achieve it in MongoDB?", a: "Applying it twice has the same effect as applying it once, so retries and duplicate deliveries are harmless. Achieve it with a unique index on an idempotency key (catching duplicate key error 11000), a dedupe collection keyed by event id, or upserts with $setOnInsert, and make side effects conditional on first-time success." },
        { q: "What is a change stream and what does it need?", a: "A change stream is a subscription to insert, update, replace and delete events on a collection, database or deployment, built on the oplog. It requires a replica set (or sharded cluster), delivers events in order, and supports resuming after a restart with a resume token. Typical uses are cache invalidation, notifications and outbox publishing." },
        { q: "Why catch only error code 11000 in an idempotent insert loop?", a: "Code 11000 specifically means the key already exists, which is the expected, harmless outcome of a retry. Swallowing every error would hide genuine failures (network errors, validation, permissions), so anything else must be rethrown or handled separately." },
      ],
    },
  ],
};

export default level;
