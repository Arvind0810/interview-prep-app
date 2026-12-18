// JavaScript · Level 3 — Async JavaScript. Schema: see src/data/practice/index.js.
// Code runs with plain Node as ES modules (main.js, and main.test.js for check "test").
// Async lessons print the ORDER of events (never durations); timers stay tiny and tests use mock timers.
const level = {
  id: "js-async",
  title: "Async JavaScript",
  summary: "Callbacks, promises, async/await, combinators, error handling, the event loop, timers and cancellation.",
  lessons: [
    {
      id: "callbacks-promises",
      title: "Callbacks & promises",
      summary: "Error-first callbacks, why they hurt, and how promises replace them: states, chaining, creating and promisifying.",
      minutes: 30,
      theory: [
        { type: "p", text: "JavaScript runs your code on a single thread, so anything slow (a timer, a file read, a network call) is started and then **finished later** by calling a function you supplied: a **callback**. Node standardised the shape: the **error-first callback**, where the first argument is an error (or `null`) and the rest is the result." },
        { type: "code", label: "Error-first callback", code: `import { readFile } from "node:fs";

readFile("data.json", "utf8", (err, text) => {
  if (err) {              // always check the error first
    console.error(err);
    return;               // and return, or the success path runs too
  }
  console.log(text.length);
});` },
        { type: "h", text: "Callback hell and inversion of control" },
        { type: "p", text: "Run three dependent steps with callbacks and the code drifts right (**callback hell**), with an error check at every level. The deeper problem is **inversion of control**: you hand your continuation to code you do not control. It might call it twice, never, synchronously one day and asynchronously the next, or swallow the error. Promises fix this by giving you a value that *you* attach handlers to." },
        { type: "h", text: "Promise states" },
        { type: "list", items: [
          "A promise starts **pending** and settles exactly once: **fulfilled** with a value or **rejected** with a reason.",
          "Once settled it never changes. Calling `resolve` or `reject` again is silently ignored.",
          "Handlers attached with `then`, `catch` or `finally` always run **asynchronously**, as microtasks, even if the promise is already settled.",
        ] },
        { type: "h", text: "Chaining" },
        { type: "p", text: "`then(onFulfilled, onRejected)` returns a **new promise**. Whatever the handler returns becomes the next promise's value; if it returns a promise, the chain waits for it (**flattening**); if it throws, the next promise is rejected. A rejection skips every `then` until a `catch` handles it, and a `catch` that returns normally **recovers** the chain." },
        { type: "code", label: "then / catch / finally cheat-sheet", code: `p.then((v) => v + 1)            // returns a value  -> next then gets v + 1
 .then((v) => fetchMore(v))     // returns a promise -> chain waits, next then gets its value
 .then((v) => { throw new Error("x"); })  // throwing -> chain is now rejected
 .then(() => console.log("skipped"))      // skipped while rejected
 .catch((err) => "fallback")    // handles the error; chain continues fulfilled with "fallback"
 .finally(() => cleanup())      // runs either way; its return value is ignored
 .then((v) => console.log(v));  // "fallback" passes straight through finally` },
        { type: "warn", text: "The classic bug is a `then` handler that **forgets to return**. The next step then receives `undefined` and does not wait for the work you started, so errors in it become unhandled rejections. In a chain, every handler should `return` its promise." },
        { type: "h", text: "Creating promises" },
        { type: "code", label: "Four ways to make one", code: `const a = new Promise((resolve, reject) => {  // executor runs synchronously
  setTimeout(resolve, 10, "later");             // settle it when the work finishes
});
const b = Promise.resolve(42);                  // already fulfilled
const c = Promise.reject(new Error("no"));      // already rejected
const { promise, resolve, reject } = Promise.withResolvers();  // Node 22+: resolve from outside` },
        { type: "tip", text: "A throw inside the `new Promise` executor rejects the promise, but a throw inside a callback it **registered** (a `setTimeout`, say) does not; it crashes the process. Wrap callback-style APIs so they call `reject`, and never put work after `resolve` assuming it stops execution." },
        { type: "h", text: "Promisifying callback APIs" },
        { type: "code", label: "util.promisify and the manual wrapper", code: `import { promisify } from "node:util";
import { readFile } from "node:fs";

const readFileAsync = promisify(readFile);       // works for error-first callbacks
const text = await readFileAsync("a.txt", "utf8");

const manual = (path) => new Promise((resolve, reject) => {
  readFile(path, "utf8", (err, data) => (err ? reject(err) : resolve(data)));
});` },
        { type: "tip", text: "Prefer chains to nesting. `getUser().then((u) => getOrders(u.id).then((o) => ...))` rebuilds callback hell with extra steps; `return` the inner promise and keep the chain flat. Nesting is only right when the inner step needs variables from the outer one." },
      ],
      example: {
        title: "A chain that recovers",
        code: `const wait = (ms, value) => new Promise((resolve) => setTimeout(resolve, ms, value));

console.log("start");
wait(5, 10)
  .then((n) => {
    console.log("got", n);
    return n * 2;
  })
  .then((n) => {
    console.log("doubled", n);
    throw new Error("boom");
  })
  .then(() => console.log("skipped"))
  .catch((err) => {
    console.log("caught", err.message);
    return "recovered";
  })
  .finally(() => console.log("finally"))
  .then((value) => console.log("value", value));
console.log("end");`,
        output: `start
end
got 10
doubled 20
caught boom
finally
value recovered`,
        notes: [
          "`start` and `end` print first: the chain's handlers always run later, after the current synchronous code finishes.",
          "The third `then` is skipped because the chain was rejected; `catch` returns a value, so the chain is fulfilled again.",
          "`finally` receives no argument and does not change the value, so the last `then` still sees `recovered`.",
        ],
      },
      challenges: [
        {
          id: "promisify-callback-api",
          title: "Promisify an error-first function",
          task: "`getUser(id, callback)` is an error-first callback API. Use `promisify` from `node:util` to make `getUserAsync`, then print the name for user 1 and the error message for user -1.",
          starter: `import { promisify } from "node:util";

function getUser(id, callback) {
  setTimeout(() => {
    if (id < 0) callback(new Error("invalid id " + id));
    else callback(null, { id, name: "user-" + id });
  }, 1);
}

const getUserAsync = null; // TODO: promisify getUser

const user = await getUserAsync(1);
console.log(user.name);
try {
  await getUserAsync(-1);
} catch (err) {
  console.log(err.message);
}`,
          expected: `user-1
invalid id -1`,
          hints: [
            "`promisify(fn)` returns a function with the same arguments minus the last (the callback), and it returns a promise.",
            "`getUserAsync = promisify(getUser)`. The error argument becomes a rejection, so `try/catch` with `await` works.",
          ],
          solution: `import { promisify } from "node:util";

function getUser(id, callback) {
  setTimeout(() => {
    if (id < 0) callback(new Error("invalid id " + id));
    else callback(null, { id, name: "user-" + id });
  }, 1);
}

const getUserAsync = promisify(getUser);

const user = await getUserAsync(1);
console.log(user.name);
try {
  await getUserAsync(-1);
} catch (err) {
  console.log(err.message);
}`,
          explain: "`promisify` relies on the error-first convention: a non-null first argument rejects, otherwise the second argument fulfils. It only works for functions whose last parameter is such a callback.",
        },
        {
          id: "fix-the-chain",
          title: "The handler that forgot to return",
          task: "Each step should receive the previous step's result and the chain should print `10`, `11` and `22` on separate lines. Right now the handlers forget to `return`, so later steps get `undefined`. Fix the chain without changing the helper functions.",
          starter: `const later = (value) => new Promise((resolve) => setTimeout(resolve, 1, value));
const addOne = (n) => later(n + 1);
const double = (n) => later(n * 2);

later(10)
  .then((n) => {
    console.log(n);
    addOne(n);
  })
  .then((n) => {
    console.log(n);
    double(n);
  })
  .then((n) => console.log(n));`,
          expected: `10
11
22`,
          hints: [
            "A `then` handler passes its **return value** to the next step. Without `return`, that value is `undefined`.",
            "Return the promise from `addOne(n)` and from `double(n)`; the chain waits for it.",
          ],
          solution: `const later = (value) => new Promise((resolve) => setTimeout(resolve, 1, value));
const addOne = (n) => later(n + 1);
const double = (n) => later(n * 2);

later(10)
  .then((n) => {
    console.log(n);
    return addOne(n);
  })
  .then((n) => {
    console.log(n);
    return double(n);
  })
  .then((n) => console.log(n));`,
          explain: "Returning the inner promise makes the outer promise follow it, so the chain stays flat and sequential. A missing `return` is silent: the next step runs immediately with `undefined`, and if the forgotten promise rejects nobody handles it.",
        },
        {
          id: "memoize-async",
          title: "Share one in-flight call",
          task: "Export `memoizeAsync(fn)`. It wraps an async function of one argument: calls with the same argument while a call is **pending or fulfilled** share the same promise (so `fn` runs once per key), but a **rejected** call must be forgotten so the next call retries. Make the tests in `main.test.js` pass.",
          check: "test",
          starter: `export function memoizeAsync(fn) {
  return (key) => fn(key); // TODO: cache the promise per key
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { memoizeAsync } from "./main.js";

test("concurrent calls with the same key share one call", async () => {
  let calls = 0;
  const load = memoizeAsync(async (id) => {
    calls++;
    return "user-" + id;
  });
  const [a, b] = await Promise.all([load(1), load(1)]);
  assert.equal(a, "user-1");
  assert.equal(b, "user-1");
  assert.equal(calls, 1);
});

test("different keys are independent, and results stay cached", async () => {
  let calls = 0;
  const load = memoizeAsync(async (id) => {
    calls++;
    return id * 2;
  });
  assert.equal(await load(1), 2);
  assert.equal(await load(2), 4);
  assert.equal(await load(1), 2);
  assert.equal(calls, 2);
});

test("a rejected call is not cached", async () => {
  let calls = 0;
  const load = memoizeAsync(async () => {
    calls++;
    if (calls === 1) throw new Error("flaky");
    return "ok";
  });
  await assert.rejects(load("k"), /flaky/);
  assert.equal(await load("k"), "ok");
  assert.equal(calls, 2);
});`,
          hints: [
            "Keep a `Map` from key to **promise**, not to the resolved value. Storing the promise is what lets concurrent callers share the in-flight call.",
            "On a cache miss, call `fn(key)`, store the promise, and attach a `.catch` that deletes the key (only if the cached promise is still that one).",
            "Return the stored promise, not the one produced by `.catch`, or callers will see the failure swallowed.",
          ],
          solution: `export function memoizeAsync(fn) {
  const cache = new Map();
  return (key) => {
    if (cache.has(key)) return cache.get(key);
    const promise = fn(key);
    cache.set(key, promise);
    promise.catch(() => {
      if (cache.get(key) === promise) cache.delete(key);
    });
    return promise;
  };
}`,
          explain: "Caching the promise rather than the value closes the race where two callers both miss the cache while the first call is still running. The `.catch` is a side branch that only evicts: the caller still gets the original rejecting promise. Without the eviction, one transient failure would be cached forever.",
        },
        {
          id: "promisify-manual",
          title: "Write promisify yourself",
          task: "Export `promisify(fn)`: it returns a function that forwards its arguments plus an error-first callback to `fn` and returns a promise. A non-null error rejects; otherwise the first result value fulfils. It must also reject (not throw) if `fn` throws synchronously, and keep `this`. Make the tests in `main.test.js` pass.",
          check: "test",
          starter: `export function promisify(fn) {
  return (...args) => fn(...args); // TODO: return a promise
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { promisify } from "./main.js";

test("fulfils with the first result value", async () => {
  const add = (a, b, cb) => queueMicrotask(() => cb(null, a + b));
  assert.equal(await promisify(add)(2, 3), 5);
});

test("rejects with the callback error", async () => {
  const fail = (cb) => queueMicrotask(() => cb(new Error("nope")));
  await assert.rejects(promisify(fail)(), /nope/);
});

test("a synchronous throw becomes a rejection", async () => {
  const bad = () => {
    throw new Error("sync");
  };
  const promise = promisify(bad)();
  assert.ok(promise instanceof Promise);
  await assert.rejects(promise, /sync/);
});

test("keeps this", async () => {
  const counter = {
    n: 41,
    next(cb) {
      queueMicrotask(() => cb(null, this.n + 1));
    },
  };
  counter.nextAsync = promisify(counter.next);
  assert.equal(await counter.nextAsync(), 42);
});`,
          hints: [
            "Use a regular `function` (not an arrow) for the returned wrapper so it can capture `this`, and call `fn.call(this, ...args, callback)`.",
            "Inside `new Promise((resolve, reject) => { ... })` a synchronous throw from `fn` already turns into a rejection.",
            "The callback is `(err, value) => (err ? reject(err) : resolve(value))`.",
          ],
          solution: `export function promisify(fn) {
  return function (...args) {
    return new Promise((resolve, reject) => {
      fn.call(this, ...args, (err, value) => (err ? reject(err) : resolve(value)));
    });
  };
}`,
          explain: "The executor runs synchronously, so an exception thrown by `fn` is caught by the Promise constructor and becomes a rejection. `util.promisify` does the same plus extras (custom symbols, multiple result values for a few core APIs).",
        },
      ],
      interview: [
        { q: "What is callback hell and what does \"inversion of control\" mean?", a: "Callback hell is deeply nested continuations with repeated error handling. Inversion of control is the trust problem behind it: you pass your continuation to third-party code, which may call it twice, never, or at an unexpected time. A promise returns control to you: a single-settlement value you attach handlers to." },
        { q: "What does `.then()` return, and what happens if the handler returns a promise or throws?", a: "It always returns a new promise. A returned value fulfils it; a returned promise is flattened (the new promise adopts its outcome); a thrown error rejects it. That is why rejections skip later `then`s until a `catch`." },
        { q: "Why do `then` handlers run asynchronously even on an already-resolved promise?", a: "The spec queues them as microtasks so that code is never sometimes sync and sometimes async (the \"zalgo\" problem). Handlers run after the current synchronous code completes, before the next timer or I/O callback." },
      ],
    },
    {
      id: "async-await",
      title: "async / await",
      summary: "Promises with synchronous-looking syntax: what await really does, the sequential-await trap, for await and top-level await.",
      minutes: 30,
      theory: [
        { type: "p", text: "`async`/`await` is syntax over promises, not a new mechanism. An `async` function **always returns a promise**: a returned value fulfils it, a thrown error rejects it. `await x` pauses *that function* until `x` settles and resumes it with the value (or throws the rejection), while the rest of the program keeps running." },
        { type: "code", label: "The basics", code: `async function f() { return 1; }        // same as: return Promise.resolve(1)
async function g() { throw new Error("x"); }  // returns a rejected promise, does not throw to the caller

const value = await f();                  // await unwraps a promise
const plain = await 42;                   // awaiting a non-promise still yields once
try { await g(); } catch (err) { /* handled like synchronous code */ }` },
        { type: "h", text: "await yields to the microtask queue" },
        { type: "p", text: "Even `await null` suspends the function. The code after it runs as a **microtask**, after the current synchronous code and everything already queued before it. So the caller of an async function always regains control at the first `await`: the part before it runs synchronously, the rest does not." },
        { type: "h", text: "Sequential vs parallel" },
        { type: "p", text: "`await` in a loop runs the iterations **one after another**. That is right when each step depends on the previous one, and a performance bug when the steps are independent. Start all the promises first, then await them together." },
        { type: "code", label: "The await-in-a-loop trap", code: `// sequential: total time = sum of the delays
for (const id of ids) results.push(await fetchUser(id));

// parallel: total time = the slowest one; results stay in input order
const results = await Promise.all(ids.map((id) => fetchUser(id)));

// sequential on purpose (order of side effects matters, rate limits)
for (const job of jobs) await job.run();` },
        { type: "warn", text: "`array.forEach(async (x) => { await ... })` does **not** wait: `forEach` ignores the returned promises, so the code after it runs immediately and errors become unhandled rejections. Use `for...of` with `await`, or `Promise.all(array.map(...))`." },
        { type: "h", text: "for await and async iteration" },
        { type: "p", text: "`for await (const x of source)` consumes an **async iterable**: an async generator (`async function*`), a readable stream, or an array of promises. Each iteration awaits the next value, so you process results one at a time, in order, as they arrive, and a `break` stops the producer early." },
        { type: "code", label: "Async generators", code: `async function* countdown(n) {
  while (n > 0) {
    await sleep(10);
    yield n--;            // each yield produces one value for the for-await loop
  }
}
for await (const n of countdown(3)) console.log(n);   // 3, 2, 1` },
        { type: "h", text: "Top-level await" },
        { type: "p", text: "In an ES module (`.mjs`, or `\"type\": \"module\"`) you can use `await` at the top level, which is how the examples in this track run. It makes the module itself asynchronous: anything that imports it waits. Inside CommonJS you still need an async function." },
        { type: "tip", text: "To convert a promise chain: each `.then(fn)` becomes `const x = await ...` on the next line, `.catch` becomes `try/catch`, and `.finally` becomes `finally`. An `async` function that returns `await promise` inside a `try` catches its rejection; returning the promise without `await` does not." },
      ],
      example: {
        title: "await yields, parallel beats sequential",
        code: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function task(name, ms) {
  await sleep(ms);
  console.log("done " + name);
  return name;
}

async function f() {
  console.log("f start");
  await null;
  console.log("f after await");
}
f();
console.log("sync after f()");
await sleep(1);

const promise = task("x", 1);
console.log(promise instanceof Promise);
await promise;

console.log("-- sequential");
const a = await task("a", 10);
const b = await task("b", 2);
console.log(JSON.stringify([a, b]));

console.log("-- parallel");
const results = await Promise.all([task("c", 10), task("d", 2)]);
console.log(JSON.stringify(results));`,
        output: `f start
sync after f()
f after await
true
done x
-- sequential
done a
done b
["a","b"]
-- parallel
done d
done c
["c","d"]`,
        notes: [
          "`f start` prints synchronously; `f after await` waits for the microtask queue, so `sync after f()` comes first.",
          "Sequentially, `a` finishes before `b` starts. In parallel, `d` (2 ms) finishes before `c` (10 ms), yet the results array is still in **input order**.",
          "`await promise` at the top level pauses the module; the timers ran meanwhile.",
        ],
      },
      challenges: [
        {
          id: "chain-to-await",
          title: "Convert a promise chain",
          task: "Rewrite `run()` using `async`/`await` instead of `.then` so the program prints `user Asha`, `orders 2` and `total 350`. `getUser`, `getOrders` and the printing must stay as they are; call `run()` at the end.",
          starter: `const later = (value) => new Promise((resolve) => setTimeout(resolve, 1, value));
const getUser = (id) => later({ id, name: "Asha" });
const getOrders = (userId) => later([{ total: 100 }, { total: 250 }]);

async function run() {
  // TODO: await getUser(1), print "user " + name
  // then await getOrders(user.id), print "orders " + count
  // then print "total " + the sum of the totals
}

await run();`,
          expected: `user Asha
orders 2
total 350`,
          hints: [
            "`const user = await getUser(1);` replaces the first `.then`.",
            "`getOrders(user.id)` depends on the user, so awaiting sequentially is correct here.",
            "`orders.reduce((sum, order) => sum + order.total, 0)` gives the total.",
          ],
          solution: `const later = (value) => new Promise((resolve) => setTimeout(resolve, 1, value));
const getUser = (id) => later({ id, name: "Asha" });
const getOrders = (userId) => later([{ total: 100 }, { total: 250 }]);

async function run() {
  const user = await getUser(1);
  console.log("user " + user.name);
  const orders = await getOrders(user.id);
  console.log("orders " + orders.length);
  console.log("total " + orders.reduce((sum, order) => sum + order.total, 0));
}

await run();`,
          explain: "Dependent steps read top to bottom, and each variable is in scope for the lines below it, which a flat `.then` chain cannot do without passing values along. The final `await run()` matters: without it the program would exit its top level while `run` was still pending (and an error inside `run` would be unhandled).",
        },
        {
          id: "parallel-fetch",
          title: "Stop awaiting in a loop",
          task: "Three independent jobs take 18, 2 and 10 ms. The loop runs them one after another. Run them **concurrently** instead so the completion log reads `b`, `c`, `a` (fastest first), then print the results in **input order**.",
          starter: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function job(name, ms) {
  await sleep(ms);
  console.log("done " + name);
  return name.toUpperCase();
}

const specs = [["a", 18], ["b", 2], ["c", 10]];
const results = [];
for (const [name, ms] of specs) {
  results.push(await job(name, ms)); // TODO: run these concurrently
}
console.log(JSON.stringify(results));`,
          expected: `done b
done c
done a
["A","B","C"]`,
          hints: [
            "Start every job first (without awaiting in between), then wait for them all.",
            "`Promise.all(specs.map(([name, ms]) => job(name, ms)))` starts all three and resolves with an array in the order of the input.",
          ],
          solution: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function job(name, ms) {
  await sleep(ms);
  console.log("done " + name);
  return name.toUpperCase();
}

const specs = [["a", 18], ["b", 2], ["c", 10]];
const results = await Promise.all(specs.map(([name, ms]) => job(name, ms)));
console.log(JSON.stringify(results));`,
          explain: "`map` calls every `job` immediately, so all three timers run at once and total time is the slowest job, not the sum. `Promise.all` preserves input order regardless of which finished first. Mind the downside: with thousands of items you would start thousands of requests at once; the last challenge fixes that.",
        },
        {
          id: "paginate-generator",
          title: "Lazy pagination with an async generator",
          task: "Export `paginate(fetchPage)`, an async generator that yields every item from a paged API. `fetchPage(cursor)` returns a promise of `{ items, next }`; start with `cursor` `undefined`, and stop when `next` is `null`. It must be **lazy**: if the consumer breaks out of the loop, no further page is fetched. Make the tests in `main.test.js` pass.",
          check: "test",
          starter: `export async function* paginate(fetchPage) {
  const page = await fetchPage(undefined);
  yield* page.items; // TODO: keep following page.next
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { paginate } from "./main.js";

const pages = {
  start: { items: [1, 2], next: "p2" },
  p2: { items: [3, 4], next: "p3" },
  p3: { items: [5], next: null },
};
const makeFetch = (cursors) => async (cursor) => {
  cursors.push(cursor);
  return pages[cursor ?? "start"];
};

test("yields the items of every page in order", async () => {
  const items = [];
  for await (const item of paginate(makeFetch([]))) items.push(item);
  assert.deepEqual(items, [1, 2, 3, 4, 5]);
});

test("passes the cursor from the previous page", async () => {
  const cursors = [];
  for await (const item of paginate(makeFetch(cursors))) void item;
  assert.deepEqual(cursors, [undefined, "p2", "p3"]);
});

test("is lazy: breaking stops fetching", async () => {
  const cursors = [];
  for await (const item of paginate(makeFetch(cursors))) {
    if (item === 2) break;
  }
  assert.deepEqual(cursors, [undefined]);
});`,
          hints: [
            "Loop with a `cursor` variable: fetch a page, yield its items, then set `cursor = page.next` until it is `null`.",
            "An async generator only runs when the consumer asks for the next value, so fetching *inside* the loop is already lazy.",
            "Use `do { ... } while (cursor !== null)` or `while (true)` with a `break`; remember the first cursor is `undefined`.",
          ],
          solution: `export async function* paginate(fetchPage) {
  let cursor;
  do {
    const page = await fetchPage(cursor);
    yield* page.items;
    cursor = page.next;
  } while (cursor !== null);
}`,
          explain: "Everything after a `yield` only runs when the consumer calls `next()` again, so after the `break` at item 2 the generator is closed before it can fetch page two. That laziness is the point of async iteration: process a huge result set with constant memory and stop early for free.",
        },
        {
          id: "map-limit",
          title: "Bounded concurrency with mapLimit",
          task: "Export `mapLimit(items, limit, fn)`: like `Promise.all(items.map(fn))` but never more than `limit` calls of `fn(item, index)` run at the same time. Results are in input order, and the first rejection rejects the whole call. Make the tests in `main.test.js` pass.",
          check: "test",
          starter: `export async function mapLimit(items, limit, fn) {
  return Promise.all(items.map((item, index) => fn(item, index))); // TODO: respect limit
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { mapLimit } from "./main.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

test("results keep input order", async () => {
  const out = await mapLimit([30, 1, 10], 2, async (n) => {
    await tick();
    return n * 2;
  });
  assert.deepEqual(out, [60, 2, 20]);
});

test("never exceeds the limit but does use it", async () => {
  let active = 0;
  let peak = 0;
  await mapLimit([1, 2, 3, 4, 5, 6], 2, async () => {
    active++;
    peak = Math.max(peak, active);
    await tick();
    active--;
  });
  assert.equal(peak, 2);
});

test("passes the index", async () => {
  const out = await mapLimit(["a", "b", "c"], 2, async (item, index) => item + index);
  assert.deepEqual(out, ["a0", "b1", "c2"]);
});

test("rejects when a call rejects", async () => {
  await assert.rejects(
    mapLimit([1, 2, 3], 2, async (n) => {
      if (n === 2) throw new Error("bad " + n);
      return n;
    }),
    /bad 2/,
  );
});

test("empty input", async () => {
  assert.deepEqual(await mapLimit([], 3, async (x) => x), []);
});`,
          hints: [
            "Start `limit` workers. Each worker repeatedly takes the next unclaimed index and awaits `fn` for it, until the indexes run out.",
            "Share one `next` counter between workers; since JavaScript is single-threaded, `const i = next++` is safe with no locking.",
            "Write each result into `results[i]` and finally `await Promise.all(workers)`; `Math.min(limit, items.length)` workers is enough.",
          ],
          solution: `export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  }
  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
  return results;
}`,
          explain: "A worker pool: `limit` loops pull from one shared cursor, so a new job starts the instant one finishes (better than processing in fixed batches). Because JavaScript never preempts between `next < length` and `next++`, no lock is needed. If a call rejects, `Promise.all` rejects immediately; the other workers keep going until the queue is empty, so real code would also stop handing out work after the first failure.",
        },
      ],
      interview: [
        { q: "What does `await` do, and what does an `async` function return?", a: "An `async` function always returns a promise. `await` suspends only that function until the awaited promise settles, then resumes it as a microtask with the value or throws the rejection. The thread is never blocked; other code runs while it waits." },
        { q: "Why is `for (const id of ids) { await fetch(id) }` slow, and how do you fix it?", a: "Each iteration waits for the previous request, so total time is the sum. Independent work should be started together with `Promise.all(ids.map(fetch))`, bounded with a concurrency limit when the list is large or the backend has rate limits." },
        { q: "Does `array.forEach(async ...)` wait for the callbacks?", a: "No. `forEach` ignores return values, so the promises are fire-and-forget: the code after the loop runs early and rejections go unhandled. Use `for...of` with `await` for sequential work, or `Promise.all` with `map` for parallel work." },
      ],
    },
    {
      id: "promise-combinators",
      title: "Promise combinators",
      summary: "all, allSettled, race and any: choosing the right one, adding timeouts and fallbacks, and building a retry helper with backoff.",
      minutes: 30,
      theory: [
        { type: "p", text: "Four static methods combine many promises into one. Each takes an iterable of promises (plain values are treated as already fulfilled) and differs in **when it settles** and **what it does with failures**." },
        { type: "list", items: [
          "`Promise.all` fulfils with an array of all values **in input order**; it rejects as soon as **any** input rejects (**fail-fast**).",
          "`Promise.allSettled` never rejects. It waits for everything and gives `{ status: \"fulfilled\", value }` or `{ status: \"rejected\", reason }` per input, in input order.",
          "`Promise.race` settles with the **first settled** promise, success or failure.",
          "`Promise.any` fulfils with the **first fulfilled** promise and ignores rejections, unless all reject: then it rejects with an `AggregateError` whose `errors` array holds every reason.",
        ] },
        { type: "code", label: "Choosing one", code: `await Promise.all([a(), b(), c()]);          // need everything, any failure is fatal
await Promise.allSettled([a(), b(), c()]);     // need a report on every one, partial failure is OK
await Promise.race([work(), timeout(500)]);    // first to finish wins: timeouts
await Promise.any([mirror1(), mirror2()]);     // first success wins: fallbacks and hedging` },
        { type: "h", text: "Fail-fast does not cancel" },
        { type: "warn", text: "When `Promise.all` rejects, the **other promises keep running**. Promises cannot be cancelled; you have simply stopped listening. The same goes for the loser of a `race`. To really stop the work, pass an `AbortSignal` into it (see the timers and abort lesson)." },
        { type: "h", text: "Timeouts with race" },
        { type: "code", label: "A timeout helper", code: `function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out after " + ms + "ms")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}` },
        { type: "tip", text: "Always `clearTimeout` when the race ends. A forgotten timer keeps the Node process alive until it fires, so a 30 s timeout turns a fast script into a 30 s one." },
        { type: "h", text: "Order of results" },
        { type: "p", text: "All four array-returning forms preserve **input order** in their results, no matter which promise settled first. `race` and `any` just return one value. If you need results in completion order, use `for await` over the promises as they settle or collect them in `.then` callbacks yourself." },
        { type: "h", text: "Retry with backoff" },
        { type: "p", text: "Transient failures (a 503, a dropped connection) deserve a retry, but retrying instantly hammers a struggling service. **Exponential backoff** waits longer each time (100 ms, 200 ms, 400 ms...), usually with random **jitter** so many clients do not retry in lockstep. Only retry errors that can succeed later (network, 5xx, 429), never a 400, and cap the attempts." },
        { type: "code", label: "The shape of a retry loop", code: `for (let attempt = 0; ; attempt++) {
  try {
    return await fn(attempt);
  } catch (err) {
    if (attempt >= retries || !shouldRetry(err)) throw err;
    await sleep(baseDelayMs * 2 ** attempt);   // 100, 200, 400, ...
  }
}` },
        { type: "tip", text: "Make the delay function an **injectable parameter** (`sleep = realSleep`). Tests then pass a fake that records the delays and returns immediately, so a test of five retries takes microseconds." },
      ],
      example: {
        title: "All four combinators side by side",
        code: `const delay = (ms, label, fail = false) =>
  new Promise((resolve, reject) => {
    setTimeout(() => (fail ? reject(new Error(label)) : resolve(label)), ms);
  });
const show = (r) => (r.status === "fulfilled" ? r.value : "x:" + r.reason.message);

const all = await Promise.all([delay(10, "a"), delay(2, "b")]);
console.log("all", JSON.stringify(all));

try {
  await Promise.all([delay(2, "boom", true), delay(10, "slow")]);
} catch (err) {
  console.log("all rejected:", err.message);
}

const settled = await Promise.allSettled([delay(2, "ok"), delay(4, "bad", true)]);
console.log("allSettled", JSON.stringify(settled.map(show)));

console.log("race", await Promise.race([delay(12, "slow"), delay(2, "fast")]));
console.log("any", await Promise.any([delay(2, "e1", true), delay(8, "first-ok"), delay(14, "later-ok")]));

try {
  await Promise.any([delay(2, "e1", true), delay(4, "e2", true)]);
} catch (err) {
  console.log(err.name, err.errors.map((e) => e.message).join(","));
}`,
        output: `all ["a","b"]
all rejected: boom
allSettled ["ok","x:bad"]
race fast
any first-ok
AggregateError e1,e2`,
        notes: [
          "`all` returns `[\"a\",\"b\"]` even though `b` finished first: results follow input order, not completion order.",
          "`any` skips the early rejection and returns the first fulfilment. It only rejects, with an `AggregateError`, when every input failed.",
          "The slow promise in the rejected `all` is still running when the error is caught; the program waits for its timer before exiting.",
        ],
      },
      challenges: [
        {
          id: "settled-report",
          title: "Report partial failures",
          task: "`Promise.all` rejects as soon as one lookup fails, so the report never prints. Use `Promise.allSettled` and print `2 ok, 1 failed`, then the name of each failed lookup on its own line (`failed: <name>`).",
          starter: `const lookup = (name, ok) =>
  new Promise((resolve, reject) => {
    setTimeout(() => (ok ? resolve(name) : reject(new Error(name))), 2);
  });

const results = await Promise.all([lookup("a", true), lookup("b", false), lookup("c", true)]);
const failed = results.filter((r) => r.status === "rejected");
console.log(results.length - failed.length + " ok, " + failed.length + " failed");
for (const r of failed) console.log("failed: " + r.reason.message);`,
          expected: `2 ok, 1 failed
failed: b`,
          hints: [
            "`Promise.allSettled` fulfils with one `{ status, value | reason }` object per input, in input order.",
            "Replace `Promise.all` with `Promise.allSettled`; the filtering code below it already expects those objects.",
          ],
          solution: `const lookup = (name, ok) =>
  new Promise((resolve, reject) => {
    setTimeout(() => (ok ? resolve(name) : reject(new Error(name))), 2);
  });

const results = await Promise.allSettled([lookup("a", true), lookup("b", false), lookup("c", true)]);
const failed = results.filter((r) => r.status === "rejected");
console.log(results.length - failed.length + " ok, " + failed.length + " failed");
for (const r of failed) console.log("failed: " + r.reason.message);`,
          explain: "`allSettled` never rejects, so one bad lookup cannot hide the other results. Use it for batch jobs where partial success is useful (sending notifications, warming caches) and `all` where a single failure makes the whole result worthless.",
        },
        {
          id: "first-success",
          title: "First mirror to succeed wins",
          task: "A file is available from three mirrors. Write `fetchFromMirrors(mirrors)` that returns the **first mirror to succeed**, ignoring faster failures. If every mirror fails, throw an error whose message is `all mirrors failed: ` followed by the individual error messages joined with `, ` (in input order). The two prints show both outcomes.",
          starter: `const mirror = (name, ms, ok) => () =>
  new Promise((resolve, reject) => {
    setTimeout(() => (ok ? resolve(name) : reject(new Error(name + " down"))), ms);
  });

async function fetchFromMirrors(mirrors) {
  return Promise.race(mirrors.map((start) => start())); // TODO: ignore failures until one succeeds
}

console.log(await fetchFromMirrors([mirror("eu", 2, false), mirror("us", 8, true), mirror("asia", 16, true)]));
try {
  await fetchFromMirrors([mirror("eu", 2, false), mirror("us", 6, false)]);
} catch (err) {
  console.log(err.message);
}`,
          expected: `us
all mirrors failed: eu down, us down`,
          hints: [
            "`Promise.any` resolves with the first fulfilment and skips rejections.",
            "When all inputs reject, `Promise.any` rejects with an `AggregateError`; read `error.errors` (in input order) and rethrow a new `Error` with the combined message.",
          ],
          solution: `const mirror = (name, ms, ok) => () =>
  new Promise((resolve, reject) => {
    setTimeout(() => (ok ? resolve(name) : reject(new Error(name + " down"))), ms);
  });

async function fetchFromMirrors(mirrors) {
  try {
    return await Promise.any(mirrors.map((start) => start()));
  } catch (err) {
    if (!(err instanceof AggregateError)) throw err;
    throw new Error("all mirrors failed: " + err.errors.map((e) => e.message).join(", "));
  }
}

console.log(await fetchFromMirrors([mirror("eu", 2, false), mirror("us", 8, true), mirror("asia", 16, true)]));
try {
  await fetchFromMirrors([mirror("eu", 2, false), mirror("us", 6, false)]);
} catch (err) {
  console.log(err.message);
}`,
          explain: "`race` would have rejected on the fast `eu` failure. `any` waits for a success. Its `AggregateError` is an odd, generic error, so wrap it in one with a message that names the real problem. Note the slower mirror (`asia`) is still running when `us` wins: you stopped listening, you did not cancel it.",
        },
        {
          id: "with-timeout",
          title: "Add a timeout to any promise",
          task: "Export `withTimeout(promise, ms)`. It resolves or rejects like `promise` if that settles within `ms`; otherwise it rejects with `Error(\"timed out after \" + ms + \"ms\")`. Clear the timer once the race is decided. The tests use mock timers, so they run instantly. Make them pass.",
          check: "test",
          starter: `export function withTimeout(promise, ms) {
  return promise; // TODO: race against a timer
}`,
          tests: `import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { withTimeout } from "./main.js";

afterEach(() => mock.timers.reset());

test("passes through a fast success", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  assert.equal(await withTimeout(Promise.resolve("ok"), 100), "ok");
});

test("passes through a fast failure", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  await assert.rejects(withTimeout(Promise.reject(new Error("db down")), 100), /db down/);
});

test("rejects when the promise is too slow", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const never = new Promise(() => {});
  const guarded = withTimeout(never, 100);
  const outcome = assert.rejects(guarded, { message: "timed out after 100ms" });
  mock.timers.tick(100);
  await outcome;
});

test("does not time out before ms have passed", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const { promise, resolve } = Promise.withResolvers();
  const guarded = withTimeout(promise, 100);
  mock.timers.tick(99);
  resolve("just in time");
  assert.equal(await guarded, "just in time");
});`,
          hints: [
            "Create a second promise that rejects inside `setTimeout(..., ms)`, then `Promise.race([promise, timeout])`.",
            "Keep the timer id in a variable declared outside the executor, so a `finally` on the race can call `clearTimeout(timer)`.",
          ],
          solution: `export function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out after " + ms + "ms")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}`,
          explain: "The race settles with whichever finishes first, and `finally` removes the timer in both outcomes so it cannot keep the process alive. The original promise is **not** cancelled when the timeout wins; for a real HTTP call you would also pass an `AbortSignal`. `mock.timers.tick` moves the fake clock without waiting.",
        },
        {
          id: "retry-backoff",
          title: "Retry with exponential backoff",
          task: "Export `retry(fn, options)`. It calls `fn(attempt)` (attempt starts at 0) and, on failure, waits `baseDelayMs * 2 ** attempt` via the injected `sleep(ms)` and tries again, up to `retries` retries (so at most `retries + 1` calls). If `shouldRetry(err)` returns false, or the retries run out, throw the last error. Defaults: `retries` 3, `baseDelayMs` 100, `shouldRetry` always true, `sleep` a real `setTimeout` promise. Make the tests pass.",
          check: "test",
          starter: `const realSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function retry(fn, { retries = 3, baseDelayMs = 100, shouldRetry = () => true, sleep = realSleep } = {}) {
  return fn(0); // TODO: loop, back off between attempts
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { retry } from "./main.js";

const recorder = () => {
  const delays = [];
  return { delays, sleep: async (ms) => void delays.push(ms) };
};

test("returns the value without sleeping when the first call works", async () => {
  const { delays, sleep } = recorder();
  assert.equal(await retry(async () => "fine", { sleep }), "fine");
  assert.deepEqual(delays, []);
});

test("retries with doubling delays until it succeeds", async () => {
  const { delays, sleep } = recorder();
  const attempts = [];
  const result = await retry(
    async (attempt) => {
      attempts.push(attempt);
      if (attempt < 2) throw new Error("try again");
      return "done";
    },
    { sleep, baseDelayMs: 100 },
  );
  assert.equal(result, "done");
  assert.deepEqual(attempts, [0, 1, 2]);
  assert.deepEqual(delays, [100, 200]);
});

test("gives up after retries and throws the last error", async () => {
  const { delays, sleep } = recorder();
  let calls = 0;
  await assert.rejects(
    retry(async () => { throw new Error("fail #" + ++calls); }, { retries: 2, baseDelayMs: 10, sleep }),
    /fail #3/,
  );
  assert.equal(calls, 3);
  assert.deepEqual(delays, [10, 20]);
});

test("does not retry errors that shouldRetry rejects", async () => {
  const { delays, sleep } = recorder();
  let calls = 0;
  const notFound = Object.assign(new Error("404"), { status: 404 });
  await assert.rejects(
    retry(async () => { calls++; throw notFound; }, { sleep, shouldRetry: (err) => err.status !== 404 }),
    /404/,
  );
  assert.equal(calls, 1);
  assert.deepEqual(delays, []);
});`,
          hints: [
            "A `for (let attempt = 0; ; attempt++)` loop with `try { return await fn(attempt) } catch (err) { ... }` is the whole skeleton.",
            "In the `catch`, rethrow when `attempt >= retries` or `!shouldRetry(err)`; otherwise `await sleep(...)` and let the loop continue.",
            "The delay for attempt `n` (0-based) is `baseDelayMs * 2 ** n`. Use `return await` so a rejection is caught by your `try`.",
          ],
          solution: `const realSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function retry(fn, { retries = 3, baseDelayMs = 100, shouldRetry = () => true, sleep = realSleep } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (attempt >= retries || !shouldRetry(err)) throw err;
      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
}`,
          explain: "The `return await` inside `try` is essential: a bare `return fn(attempt)` would hand the promise out before it settles and the `catch` would never see the rejection. Injecting `sleep` makes the delays observable and the test instant. In production add jitter (a random factor on each delay) and a maximum delay cap, and retry only idempotent operations.",
        },
      ],
      interview: [
        { q: "Compare `Promise.all`, `allSettled`, `race` and `any`.", a: "`all` fulfils with every value and rejects on the first rejection. `allSettled` always fulfils with a status object per input. `race` settles with the first settled promise (success or failure). `any` fulfils with the first success and rejects with an `AggregateError` only if all fail." },
        { q: "If `Promise.all` rejects, are the other promises cancelled?", a: "No. Promises have no cancellation; `all` just stops waiting and rejects. The remaining work continues in the background, so use `AbortController` signals to actually stop it, and handle their later rejections so they are not unhandled." },
        { q: "How would you design a retry helper for an HTTP client?", a: "Retry only transient failures (network errors, 429, 5xx) on idempotent requests, with exponential backoff plus jitter, a cap on delay and attempts, and honouring `Retry-After`. Inject the sleep function for tests and pass an `AbortSignal` so callers can stop waiting." },
      ],
    },
    {
      id: "async-errors",
      title: "Async error handling",
      summary: "try/catch with await, unhandled rejections, error causes, cleanup with finally, and handling partial failure in batches.",
      minutes: 30,
      theory: [
        { type: "p", text: "Errors in async code are **rejections**. `await` turns a rejection back into a thrown exception, so `try/catch/finally` works the way it does in synchronous code. The danger is the places where a rejection has **no one waiting for it**." },
        { type: "code", label: "try / catch / finally with await", code: `async function load(id) {
  const conn = await open();
  try {
    return await query(conn, id);    // "return await" so the catch sees a rejection
  } catch (err) {
    throw new Error("load failed for " + id, { cause: err });   // wrap, keep the original
  } finally {
    await conn.close();              // runs on success, failure and early return
  }
}` },
        { type: "warn", text: "Inside a `try`, write `return await promise`, not `return promise`. Without the `await` the function returns before the promise settles, so a rejection escapes your `catch` and your `finally` runs too early." },
        { type: "h", text: "Unhandled rejections" },
        { type: "p", text: "A promise that rejects with no handler attached by the time the microtask queue drains is an **unhandled rejection**. Since Node 15 the default is to **crash the process** with exit code 1. You can observe them with `process.on(\"unhandledRejection\", (reason, promise) => ...)`, which is the right place to log and shut down, **not** a place to silence them." },
        { type: "code", label: "Typical ways to create one", code: `saveAudit(user);                      // forgot await: its rejection has no handler
items.forEach(async (i) => { await send(i); });   // rejections vanish into forEach
const p = failingCall();              // rejected now...
await somethingElse();
await p;                              // ...handled too late: flagged as unhandled` },
        { type: "tip", text: "Fire-and-forget is fine only if you attach a handler on purpose: `saveAudit(user).catch((err) => log.error(err))`. Better, make the decision visible with a `void` and a comment." },
        { type: "h", text: "Errors are Error objects" },
        { type: "p", text: "Reject with an `Error` (or subclass), never a string or plain object: only `Error` carries a **stack trace**, works with `instanceof`, and supports `cause`. Add context as you rethrow, so the final message reads like a story: `new Error(\"could not load config\", { cause: err })`. Log the whole chain, not just `err.message`." },
        { type: "h", text: "AggregateError" },
        { type: "p", text: "`AggregateError` carries several errors in its `errors` array. `Promise.any` throws one when everything failed, and you can throw your own when a batch had multiple failures: `new AggregateError(errors, \"3 of 10 tasks failed\")`." },
        { type: "h", text: "Partial failure in batches" },
        { type: "p", text: "When you process many items, decide the policy up front: **fail-fast** (`Promise.all`: stop at the first error) or **collect** (`allSettled`: run everything, then report). For jobs like imports and notifications, collect results, return which items succeeded and which failed (with the error), and let the caller decide what to retry." },
        { type: "tip", text: "Never swallow an error with an empty `catch {}` or `catch (e) { return null }` unless that is a deliberate, commented fallback. A swallowed error shows up later as a baffling `undefined`. Handle it, wrap and rethrow it, or let it propagate." },
      ],
      example: {
        title: "cause chains, finally, and the unhandledRejection event",
        code: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parse(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error("invalid config", { cause: err });
  }
}

async function run() {
  try {
    parse("{not json");
  } catch (err) {
    console.log(err.message, "<-", err.cause.name);
  } finally {
    console.log("cleanup");
  }
}
await run();

process.on("unhandledRejection", (reason) => {
  console.log("unhandled:", reason.message);
});
Promise.reject(new Error("nobody is listening"));
await sleep(5);
console.log("still running");`,
        output: `invalid config <- SyntaxError
cleanup
unhandled: nobody is listening
still running`,
        notes: [
          "`cause` keeps the low-level `SyntaxError` attached to the friendly error, so nothing is lost when you wrap.",
          "With the `unhandledRejection` listener installed, Node reports the event instead of crashing. Without any listener it would print the error and exit with code 1.",
          "Use the listener for logging and a graceful shutdown. Treat an unhandled rejection as a bug in your code.",
        ],
      },
      challenges: [
        {
          id: "dont-swallow",
          title: "Stop swallowing the error",
          task: "`loadConfig` swallows the parse failure and returns `undefined`, so the caller prints `config: undefined`. Make it throw `Error(\"invalid config\")` with the original error as its `cause`; the caller should then print `failed: invalid config` followed by `cause: SyntaxError`.",
          starter: `async function readText() {
  return "{ broken json";
}

async function loadConfig() {
  try {
    return JSON.parse(await readText());
  } catch (err) {
    console.log("could not parse"); // TODO: wrap and rethrow instead
  }
}

try {
  const config = await loadConfig();
  console.log("config:", config);
} catch (err) {
  console.log("failed:", err.message);
  console.log("cause:", err.cause.name);
}`,
          expected: `failed: invalid config
cause: SyntaxError`,
          hints: [
            "In the `catch`, `throw new Error(message, { cause: err })` instead of logging.",
            "The caller's `catch` already prints `err.message` and `err.cause.name`, so only `loadConfig` changes.",
          ],
          solution: `async function readText() {
  return "{ broken json";
}

async function loadConfig() {
  try {
    return JSON.parse(await readText());
  } catch (err) {
    throw new Error("invalid config", { cause: err });
  }
}

try {
  const config = await loadConfig();
  console.log("config:", config);
} catch (err) {
  console.log("failed:", err.message);
  console.log("cause:", err.cause.name);
}`,
          explain: "Catching an error and continuing is only correct when you can actually recover. Here the caller cannot do anything with `undefined`, so the function should fail loudly with context. The `cause` option keeps the original error and stack so debugging is still possible.",
        },
        {
          id: "finally-cleanup",
          title: "Always close the connection",
          task: "`withConnection(work)` opens a connection, runs `work(conn)` and must **always** close it, even when `work` throws. The expected output shows `open`, `close` and then the result for the successful run, and `open`, `close`, `error: query failed` for the failing one.",
          starter: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withConnection(work) {
  console.log("open");
  const conn = { query: async (sql) => sql.toUpperCase() };
  const result = await work(conn);
  await sleep(1);
  console.log("close"); // TODO: this must run even when work throws
  return result;
}

console.log(await withConnection((conn) => conn.query("select 1")));
try {
  await withConnection(async () => {
    throw new Error("query failed");
  });
} catch (err) {
  console.log("error:", err.message);
}`,
          expected: `open
close
SELECT 1
open
close
error: query failed`,
          hints: [
            "Wrap the `await work(conn)` in `try { ... } finally { ... }`.",
            "A `finally` block runs when the `try` returns or throws, and the error then keeps propagating to the caller.",
          ],
          solution: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withConnection(work) {
  console.log("open");
  const conn = { query: async (sql) => sql.toUpperCase() };
  try {
    return await work(conn);
  } finally {
    await sleep(1);
    console.log("close");
  }
}

console.log(await withConnection((conn) => conn.query("select 1")));
try {
  await withConnection(async () => {
    throw new Error("query failed");
  });
} catch (err) {
  console.log("error:", err.message);
}`,
          explain: "`finally` is the async version of `defer`: it can itself `await`, and the original result or error is preserved afterwards. Note `return await work(conn)`: the `await` keeps the `try` active until the work has really finished, so `close` happens after it, not while it is still running. This is the pattern behind transactions, file handles and locks.",
        },
        {
          id: "process-batch",
          title: "Process a batch, report partial failure",
          task: "Export `processBatch(items, handler)`. It runs `handler(item)` for every item **concurrently**, never rejects, and returns `{ ok, failed }`: `ok` is a list of `{ item, value }` and `failed` a list of `{ item, error }`, both in input order. A failure must not stop the others. Make the tests pass.",
          check: "test",
          starter: `export async function processBatch(items, handler) {
  const values = await Promise.all(items.map((item) => handler(item))); // TODO: collect failures instead of rejecting
  return { ok: values.map((value, i) => ({ item: items[i], value })), failed: [] };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { processBatch } from "./main.js";

test("everything succeeds", async () => {
  const result = await processBatch([1, 2, 3], async (n) => n * 10);
  assert.deepEqual(result, {
    ok: [{ item: 1, value: 10 }, { item: 2, value: 20 }, { item: 3, value: 30 }],
    failed: [],
  });
});

test("failures are collected, the rest still complete", async () => {
  const seen = [];
  const err = new Error("odd");
  const result = await processBatch([1, 2, 3, 4], async (n) => {
    seen.push(n);
    if (n % 2) throw err;
    return n;
  });
  assert.deepEqual(seen, [1, 2, 3, 4]);
  assert.deepEqual(result.ok, [{ item: 2, value: 2 }, { item: 4, value: 4 }]);
  assert.deepEqual(result.failed, [{ item: 1, error: err }, { item: 3, error: err }]);
});

test("order follows the input even when completion order differs", async () => {
  const delays = { a: 8, b: 1, c: 4 };
  const result = await processBatch(["a", "b", "c"], (k) => new Promise((resolve) => setTimeout(resolve, delays[k], k)));
  assert.deepEqual(result.ok.map((r) => r.item), ["a", "b", "c"]);
});

test("a handler that throws synchronously is a failure too", async () => {
  const result = await processBatch([1], () => {
    throw new Error("sync");
  });
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].error.message, "sync");
});`,
          hints: [
            "`Promise.allSettled` waits for everything and does not reject; map its results back to the items by index.",
            "A synchronous throw from `handler` would escape `items.map` before `allSettled` runs. Call the handler inside an `async` function (`async (item) => handler(item)`) to turn it into a rejection.",
            "Split the settled array into `ok` (status `fulfilled`, use `value`) and `failed` (status `rejected`, use `reason`).",
          ],
          solution: `export async function processBatch(items, handler) {
  const settled = await Promise.allSettled(items.map(async (item) => handler(item)));
  const ok = [];
  const failed = [];
  settled.forEach((result, index) => {
    const item = items[index];
    if (result.status === "fulfilled") ok.push({ item, value: result.value });
    else failed.push({ item, error: result.reason });
  });
  return { ok, failed };
}`,
          explain: "`allSettled` gives a per-item verdict while keeping input order, so pairing results with items by index is safe. Wrapping the handler in an `async` arrow makes a synchronous throw behave exactly like a rejection. Returning `{ ok, failed }` lets the caller retry only what failed instead of redoing the whole batch.",
        },
        {
          id: "run-all-aggregate",
          title: "Fail with every error, not just the first",
          task: "Export `runAll(tasks)`: `tasks` is an array of functions returning promises. Run them concurrently. If all succeed, return their values in order. If any fail, wait for **all** of them and throw an `AggregateError` with message `N of M tasks failed` whose `errors` are the individual errors in input order. Make the tests pass.",
          check: "test",
          starter: `export async function runAll(tasks) {
  return Promise.all(tasks.map((task) => task())); // TODO: report every failure, not just the first
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { runAll } from "./main.js";

test("returns values in order when everything succeeds", async () => {
  assert.deepEqual(await runAll([async () => 1, async () => 2]), [1, 2]);
});

test("throws an AggregateError listing every failure", async () => {
  const done = [];
  const tasks = [
    async () => { done.push("a"); throw new Error("a failed"); },
    async () => { done.push("b"); return "b"; },
    async () => { done.push("c"); throw new Error("c failed"); },
  ];
  await assert.rejects(runAll(tasks), (err) => {
    assert.ok(err instanceof AggregateError);
    assert.equal(err.message, "2 of 3 tasks failed");
    assert.deepEqual(err.errors.map((e) => e.message), ["a failed", "c failed"]);
    return true;
  });
  assert.deepEqual(done, ["a", "b", "c"]);
});

test("waits for the slow task before rejecting", async () => {
  let slowFinished = false;
  const tasks = [
    async () => { throw new Error("fast failure"); },
    () => new Promise((resolve) => setTimeout(() => { slowFinished = true; resolve("slow"); }, 5)),
  ];
  await assert.rejects(runAll(tasks), AggregateError);
  assert.equal(slowFinished, true);
});`,
          hints: [
            "`Promise.allSettled` waits for every task, so use it instead of `Promise.all`.",
            "Collect the `reason` of every rejected entry; if the list is empty, return `settled.map((r) => r.value)`.",
            "`new AggregateError(errors, failures.length + \" of \" + tasks.length + \" tasks failed\")`.",
          ],
          solution: `export async function runAll(tasks) {
  const settled = await Promise.allSettled(tasks.map(async (task) => task()));
  const errors = settled.filter((r) => r.status === "rejected").map((r) => r.reason);
  if (errors.length > 0) {
    throw new AggregateError(errors, errors.length + " of " + tasks.length + " tasks failed");
  }
  return settled.map((r) => r.value);
}`,
          explain: "This is the middle road between `all` (first error only, others become invisible) and `allSettled` (never fails): it waits for everything, and fails once with the complete picture. Callers can inspect `err.errors` to log each problem or decide what to retry.",
        },
      ],
      interview: [
        { q: "What happens when a promise rejects and nobody handles it?", a: "Node emits `unhandledRejection` and, since v15, crashes the process with exit code 1 unless a listener handles the event. Log and exit from that listener, but fix the cause: a missing `await`, a missing `.catch`, or a handler attached too late." },
        { q: "Why write `return await` inside a `try` block?", a: "Without `await`, the function returns the promise before it settles, so a rejection bypasses the local `catch`, and `finally` runs before the work is done. With `return await`, the `try` stays active until the promise settles." },
        { q: "What is `Error.cause` for, and why reject with `Error` objects rather than strings?", a: "`cause` chains a lower-level error to a higher-level one so you can add context without losing the original stack. Only `Error` objects have stack traces, work with `instanceof` checks and tooling, and support `cause`; a rejected string has none of that." },
      ],
    },
    {
      id: "event-loop",
      title: "The event loop",
      summary: "Call stack, microtasks, timers and setImmediate: the exact order things run in, and how to avoid blocking the loop.",
      minutes: 35,
      theory: [
        { type: "p", text: "JavaScript executes on **one thread**. Concurrency comes from the **event loop**: a loop that runs one piece of code to completion, then picks the next piece of waiting work. Understanding exactly *what waits where* lets you predict the order of any async program." },
        { type: "list", items: [
          "**Call stack**: the synchronous code currently running. It always runs to completion; nothing can interrupt it (**run-to-completion**).",
          "**Microtask queue**: promise reactions (`then`, `await` continuations) and `queueMicrotask`. Drained **completely** after every task, before anything else.",
          "**`process.nextTick` queue**: Node-specific and even higher priority than promise microtasks; also drained fully.",
          "**Timers phase**: callbacks of `setTimeout` and `setInterval` whose time has come.",
          "**Poll phase**: I/O callbacks (file reads, sockets).",
          "**Check phase**: `setImmediate` callbacks, run right after the poll phase.",
        ] },
        { type: "h", text: "The order that is guaranteed" },
        { type: "code", label: "After any callback finishes", code: `1. the rest of the synchronous code      (the callback itself, to the end)
2. process.nextTick callbacks            (all of them)
3. promise microtasks / queueMicrotask   (all of them, including ones queued while draining)
4. then the loop moves on: timers -> poll (I/O) -> check (setImmediate) -> repeat` },
        { type: "warn", text: "`setTimeout(fn, 0)` versus `setImmediate(fn)` scheduled from the **main module** is **not deterministic**: it depends on how fast the process starts. Inside an **I/O callback** it is: `setImmediate` always runs first, because the check phase comes right after the poll phase. Another trap: in an ES module the main file itself runs inside a microtask, so promise callbacks queued there run *before* `process.nextTick` callbacks, the reverse of a nextTick/promise race inside a timer or I/O callback. Don't build logic on that." },
        { type: "h", text: "Starving the loop" },
        { type: "p", text: "Because microtasks are drained completely, a function that keeps queuing new microtasks (`function loop() { queueMicrotask(loop) }`) **never lets the loop advance**: timers, I/O and `setImmediate` all starve and the process looks frozen. `nextTick` is worse. Use `setImmediate` (or `setTimeout`) to give the loop a turn." },
        { type: "h", text: "Long synchronous work blocks everything" },
        { type: "p", text: "A tight loop over a million items, a huge `JSON.parse`, a synchronous `fs.readFileSync` or a catastrophic regex holds the single thread: every other request, timer and socket waits. A server's latency for *all* users spikes. Options: move CPU-heavy work to `worker_threads` or another process, use async APIs, or **chunk** the work and yield between chunks." },
        { type: "code", label: "Chunking and yielding", code: `import { setImmediate as yieldToLoop } from "node:timers/promises";

async function processAll(items, handle, chunkSize = 500) {
  for (let i = 0; i < items.length; i += chunkSize) {
    for (const item of items.slice(i, i + chunkSize)) handle(item);
    await yieldToLoop();     // let timers, I/O and other requests run
  }
}
// Node also has scheduler.yield() in timers/promises, the same idea.` },
        { type: "tip", text: "Interview shortcut: **sync code, then nextTick, then microtasks, then (timers, I/O, setImmediate) in loop order**. Every `await` splits a function: the code after it is a microtask. Draw the queues on paper and run the program in your head, one callback at a time." },
      ],
      example: {
        title: "Predicting the order",
        code: `console.log("sync 1");

setTimeout(() => {
  console.log("timer");
  setTimeout(() => console.log("timeout 0 (next loop)"), 0);
  setImmediate(() => console.log("immediate"));
  Promise.resolve().then(() => console.log("promise"));
  queueMicrotask(() => console.log("queueMicrotask"));
  process.nextTick(() => console.log("nextTick"));
  console.log("end of timer callback");
}, 5);

Promise.resolve().then(() => console.log("microtask from main"));
console.log("sync 2");`,
        output: `sync 1
sync 2
microtask from main
timer
end of timer callback
nextTick
promise
queueMicrotask
immediate
timeout 0 (next loop)`,
        notes: [
          "Both `sync` lines come first, then the microtask queued by the main module, then (5 ms later) the timer.",
          "Inside the timer callback: the rest of its synchronous code, then `nextTick`, then the promise microtasks (in the order queued), and only then the loop moves on.",
          "`setImmediate` beats a `setTimeout(..., 0)` queued from inside the timer callback because the check phase comes before the next timers phase.",
        ],
      },
      challenges: [
        {
          id: "fix-the-order",
          title: "Make the order right",
          task: "The program must print `1 sync`, `2 sync`, `3 microtask`, `4 timer`, in that order. Change **how the lines are scheduled** (not their text) using `queueMicrotask` and `setTimeout` so the output matches.",
          starter: `console.log("1 sync");
console.log("4 timer");      // TODO: run later, as a timer (5 ms)
console.log("3 microtask");  // TODO: run as a microtask
console.log("2 sync");`,
          expected: `1 sync
2 sync
3 microtask
4 timer`,
          hints: [
            "Wrap a line in `queueMicrotask(() => ...)` to run it after the current synchronous code finishes.",
            "Wrap another in `setTimeout(() => ..., 5)`. Timers run after all microtasks are drained, whatever order you write them in.",
          ],
          solution: `console.log("1 sync");
setTimeout(() => console.log("4 timer"), 5);
queueMicrotask(() => console.log("3 microtask"));
console.log("2 sync");`,
          explain: "Synchronous code always finishes first. Then the microtask queue is drained completely, and only after that does the event loop reach the timers phase. So the microtask prints before the timer even though the timer was written first.",
        },
        {
          id: "yield-between-chunks",
          title: "Let other work in between chunks",
          task: "`other work` is queued with `setImmediate` before the batch starts. Right now the batch loop hogs the thread, so `other work` prints last. Make `processInChunks` yield to the event loop after each chunk of 2 items (`await new Promise((resolve) => setImmediate(resolve))`) so the output interleaves as shown.",
          starter: `async function processInChunks(items, chunkSize) {
  for (let i = 0; i < items.length; i += chunkSize) {
    for (const item of items.slice(i, i + chunkSize)) console.log("item " + item);
    // TODO: yield to the event loop here
  }
}

setImmediate(() => console.log("other work"));
await processInChunks([1, 2, 3, 4, 5], 2);
console.log("finished");`,
          expected: `item 1
item 2
other work
item 3
item 4
item 5
finished`,
          hints: [
            "A promise that resolves from inside `setImmediate` gives the loop a turn: `await new Promise((resolve) => setImmediate(resolve))`.",
            "Put the `await` at the end of the outer loop body, so it happens after every chunk.",
          ],
          solution: `async function processInChunks(items, chunkSize) {
  for (let i = 0; i < items.length; i += chunkSize) {
    for (const item of items.slice(i, i + chunkSize)) console.log("item " + item);
    await new Promise((resolve) => setImmediate(resolve));
  }
}

setImmediate(() => console.log("other work"));
await processInChunks([1, 2, 3, 4, 5], 2);
console.log("finished");`,
          explain: "The first chunk runs synchronously, then the `await` hands control back. The earlier-queued immediate (`other work`) runs next, then the continuation of our loop. Without the yield, one long task monopolises the thread. In a server, that `other work` would be other users' requests.",
        },
        {
          id: "io-callback-order",
          title: "Order inside an I/O callback",
          task: "Inside an I/O callback the order is fully deterministic. The callback below prints its lines in the wrong order. Reschedule them so it prints `sync`, `nextTick`, `promise`, `immediate`, `timeout` (without changing the text), using `process.nextTick`, `Promise.resolve().then`, `setImmediate` and `setTimeout(..., 0)`.",
          starter: `import { readFile } from "node:fs";

readFile(import.meta.filename, () => {
  console.log("timeout");   // TODO: setTimeout 0
  console.log("immediate"); // TODO: setImmediate
  console.log("promise");   // TODO: promise microtask
  console.log("nextTick");  // TODO: process.nextTick
  console.log("sync");
});`,
          expected: `sync
nextTick
promise
immediate
timeout`,
          hints: [
            "Only `sync` stays a plain `console.log`; wrap each of the other four in the API named in its TODO.",
            "Order after the callback ends: nextTick queue, promise microtasks, then the check phase (`setImmediate`), then the next timers phase (`setTimeout`).",
          ],
          solution: `import { readFile } from "node:fs";

readFile(import.meta.filename, () => {
  setTimeout(() => console.log("timeout"), 0);
  setImmediate(() => console.log("immediate"));
  Promise.resolve().then(() => console.log("promise"));
  process.nextTick(() => console.log("nextTick"));
  console.log("sync");
});`,
          explain: "From an I/O callback the loop is in the poll phase. When the callback returns, Node drains `nextTick`, then promise microtasks, then proceeds to the check phase (`setImmediate`), and the timer only gets its turn on the next iteration. From the main module the immediate-versus-timeout order is not guaranteed, which is why this challenge uses an I/O callback.",
        },
        {
          id: "microtask-batcher",
          title: "Batch calls made in the same tick",
          task: "Export `createLoader(batchFn)`, a tiny DataLoader. `load(key)` returns a promise of that key's value. All `load` calls made in the **same synchronous tick** must be collected and sent to **one** call `batchFn(keys)` (keys in call order), which returns a promise of an array of values in the same order. Calls from a later tick start a new batch. If `batchFn` rejects, every pending `load` rejects. Make the tests pass.",
          check: "test",
          starter: `export function createLoader(batchFn) {
  return {
    load: async (key) => (await batchFn([key]))[0], // TODO: collect keys and batch them
  };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { createLoader } from "./main.js";

test("loads made in the same tick share one batch", async () => {
  const batches = [];
  const loader = createLoader(async (keys) => {
    batches.push(keys);
    return keys.map((k) => k * 10);
  });
  const results = await Promise.all([loader.load(1), loader.load(2), loader.load(3)]);
  assert.deepEqual(results, [10, 20, 30]);
  assert.deepEqual(batches, [[1, 2, 3]]);
});

test("loads from a later tick start a new batch", async () => {
  const batches = [];
  const loader = createLoader(async (keys) => {
    batches.push(keys);
    return keys.map((k) => k + 1);
  });
  assert.equal(await loader.load(1), 2);
  assert.equal(await loader.load(5), 6);
  assert.deepEqual(batches, [[1], [5]]);
});

test("a failing batch rejects every pending load", async () => {
  const loader = createLoader(async () => {
    throw new Error("db down");
  });
  const a = assert.rejects(loader.load("a"), /db down/);
  const b = assert.rejects(loader.load("b"), /db down/);
  await Promise.all([a, b]);
});`,
          hints: [
            "Keep a `queue` of `{ key, resolve, reject }`. The first `load` of a tick schedules a flush with `queueMicrotask`; later loads in the same tick just push.",
            "`Promise.withResolvers()` gives you `promise`, `resolve` and `reject` to store in the queue entry.",
            "In the flush, swap the queue for an empty one *first*, call `batchFn(keys)`, then resolve entry `i` with `values[i]`, or reject all entries on failure.",
          ],
          solution: `export function createLoader(batchFn) {
  let queue = [];

  async function flush() {
    const batch = queue;
    queue = [];
    try {
      const values = await batchFn(batch.map((entry) => entry.key));
      batch.forEach((entry, index) => entry.resolve(values[index]));
    } catch (err) {
      batch.forEach((entry) => entry.reject(err));
    }
  }

  return {
    load(key) {
      const { promise, resolve, reject } = Promise.withResolvers();
      if (queue.length === 0) queueMicrotask(flush);
      queue.push({ key, resolve, reject });
      return promise;
    },
  };
}`,
          explain: "A microtask runs after the current synchronous code but before the loop moves on, so it is the perfect \"end of this tick\" hook: every `load` in the same tick has already pushed its key by then. This is the trick behind DataLoader, which turns N+1 queries in a GraphQL resolver into one query. Swapping the queue before the `await` makes sure a `load` made while the batch is in flight starts a fresh batch.",
        },
      ],
      interview: [
        { q: "Explain the event loop and the order of `nextTick`, promises, timers and `setImmediate`.", a: "One thread runs a callback to completion, then Node drains the `nextTick` queue, then promise microtasks, then the loop continues through timers, poll (I/O) and check (`setImmediate`). Microtasks always run between callbacks; timers and immediates are separate loop phases." },
        { q: "What happens if you recursively schedule microtasks or `nextTick` callbacks forever?", a: "The microtask queue is drained until empty before the loop continues, so timers, I/O and `setImmediate` starve and the process appears hung. To loop without starving, yield with `setImmediate` or `setTimeout`." },
        { q: "Your Node API's latency spikes for everyone when one endpoint runs. What do you suspect?", a: "Synchronous CPU-bound work blocking the event loop (a big loop, `JSON.parse`, sync fs, regex backtracking). Confirm with event-loop-delay metrics or a profile, then move the work to a worker thread or another service, make it async, or chunk it with yields." },
      ],
    },
    {
      id: "timers-abort",
      title: "Timers & AbortController",
      summary: "Timers, timers/promises, and cooperative cancellation with AbortController and AbortSignal.",
      minutes: 30,
      theory: [
        { type: "p", text: "Timers schedule a callback for **at least** a given delay later. They are not precise: the callback runs when the delay has elapsed *and* the event loop is free, so a busy thread makes every timer late. Never rely on exact timing, only on ordering and \"no sooner than\"." },
        { type: "code", label: "The classic timer API", code: `const id = setTimeout(fn, 100, "arg");   // run once; extra args are passed to fn
clearTimeout(id);                         // cancel before it fires

const tick = setInterval(fn, 1000);       // run repeatedly
clearInterval(tick);                      // you must stop it, or the process never exits

timer.unref();                            // do not keep the process alive just for this timer` },
        { type: "warn", text: "`setInterval` does not wait for the callback to finish, so a slow async callback can overlap with the next run. For polling, prefer a loop that awaits the work and *then* sleeps, which guarantees one run at a time." },
        { type: "h", text: "timers/promises" },
        { type: "p", text: "`node:timers/promises` gives promise versions: `setTimeout(ms, value, options)` resolves with `value`, `setImmediate`, and `setInterval(ms)` which is an **async iterator** yielding on every tick, ideal for polling with `for await` and `break`. All accept `{ signal }` to cancel." },
        { type: "code", label: "Promise timers", code: `import { setTimeout as sleep, setInterval as every } from "node:timers/promises";

await sleep(100);                                  // pause an async function
for await (const _ of every(1000)) {               // one iteration per second
  if (await isDone()) break;                       // break stops the timer
}` },
        { type: "h", text: "AbortController and AbortSignal" },
        { type: "p", text: "Promises cannot be cancelled, so Node (and the web) use **cooperative cancellation**: the caller creates an `AbortController`, passes `controller.signal` to the work, and later calls `controller.abort(reason)`. The work watches the signal and stops itself. `fetch`, `fs`, `timers/promises`, `http` and `events.once` all accept `{ signal }`." },
        { type: "list", items: [
          "`signal.aborted` is a boolean; `signal.reason` is what you passed to `abort(reason)` (default: a `DOMException` named `AbortError`).",
          "`signal.addEventListener(\"abort\", fn, { once: true })` runs `fn` on abort. It does **not** fire if the signal was already aborted, so check `signal.aborted` first.",
          "`signal.throwIfAborted()` throws `signal.reason` when aborted, a cheap checkpoint inside loops.",
          "`AbortSignal.timeout(ms)` aborts by itself after `ms` with a `TimeoutError` reason (its timer does not keep the process alive).",
          "`AbortSignal.any([a, b])` aborts when the first of several signals does: ideal for \"user cancel **or** timeout\".",
        ] },
        { type: "code", label: "A cancellable async function", code: `function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);        // already aborted
    const onAbort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);          // clean up on the normal path
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}` },
        { type: "tip", text: "Cleanup is half of cancellation: clear the timer, **remove the abort listener** when the work finishes normally (a long-lived signal would otherwise collect one leaked listener per call), and release resources in `finally`." },
        { type: "h", text: "Cancelling stale work" },
        { type: "p", text: "A search box, an autocomplete or a refresh button starts new work while old work is still running. The pattern: keep the current `AbortController`; on each new request abort the previous one and start another. Only the latest result is ever used, which also avoids the race where a slow old response overwrites a newer one." },
      ],
      example: {
        title: "Abort, timeout and the interval iterator",
        code: `import { setTimeout as sleep, setInterval as every } from "node:timers/promises";

const controller = new AbortController();
controller.signal.addEventListener("abort", () => console.log("abort event:", controller.signal.reason.name), { once: true });

const pending = sleep(1000, "finished", { signal: controller.signal }).catch((err) => console.log("sleep rejected:", err.name, err.code));
controller.abort();
await pending;
console.log("aborted:", controller.signal.aborted);

try {
  await sleep(1000, null, { signal: AbortSignal.timeout(5) });
} catch (err) {
  console.log("timeout cause:", err.cause.name);
}

const user = new AbortController();
const either = AbortSignal.any([user.signal, AbortSignal.timeout(100)]);
setTimeout(() => user.abort(new Error("user cancelled")), 2);
try {
  await sleep(1000, null, { signal: either });
} catch {
  console.log("any reason:", either.reason.message);
}

let ticks = 0;
for await (const _ of every(2)) {
  ticks++;
  console.log("tick", ticks);
  if (ticks === 3) break;
}`,
        output: `abort event: AbortError
sleep rejected: AbortError ABORT_ERR
aborted: true
timeout cause: TimeoutError
any reason: user cancelled
tick 1
tick 2
tick 3`,
        notes: [
          "Aborting rejects the pending `sleep` with an `AbortError`; the original reason is available as `err.cause` and `signal.reason`.",
          "`AbortSignal.timeout` aborts with a `TimeoutError` reason, so you can tell a deadline from a user cancel.",
          "`break` inside `for await` ends the interval; there is no timer left to clear.",
        ],
      },
      challenges: [
        {
          id: "ticker-iterator",
          title: "Poll with the interval iterator",
          task: "Use the async iterator from `timers/promises` (`setInterval(ms)`) to print `tick 1`, `tick 2`, `tick 3`, then break out and print `stopped`. The starter only prints the last line.",
          starter: `import { setInterval as every } from "node:timers/promises";

let ticks = 0;
// TODO: use "for await (const _ of every(2))" to print "tick 1", "tick 2", "tick 3", then break
void every;
void ticks;
console.log("stopped");`,
          expected: `tick 1
tick 2
tick 3
stopped`,
          hints: [
            "`for await (const _ of every(2)) { ... }` runs its body once per interval, forever.",
            "Count the ticks inside the body and `break` after the third.",
          ],
          solution: `import { setInterval as every } from "node:timers/promises";

let ticks = 0;
for await (const _ of every(2)) {
  ticks++;
  console.log("tick " + ticks);
  if (ticks === 3) break;
}
console.log("stopped");`,
          explain: "The iterator waits for the interval before each iteration and awaits your loop body, so runs never overlap. Leaving the loop with `break` (or an exception) closes the iterator and clears the timer. That is the safest way to write a poller.",
        },
        {
          id: "cancellable-sleep",
          title: "A sleep you can cancel",
          task: "Export `sleep(ms, signal)`. It resolves after `ms`. If `signal` aborts first, it rejects with `signal.reason` and clears the timer; if the signal is already aborted it rejects immediately and never starts a timer. When it finishes normally it must remove its abort listener. The tests use mock timers. Make them pass.",
          check: "test",
          starter: `export function sleep(ms, signal) {
  return new Promise((resolve) => setTimeout(resolve, ms)); // TODO: honour the signal
}`,
          tests: `import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { sleep } from "./main.js";

afterEach(() => mock.timers.reset());

test("resolves after the delay", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const done = sleep(100);
  mock.timers.tick(100);
  await done;
});

test("rejects with the reason when aborted while waiting", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const controller = new AbortController();
  const waiting = sleep(100, controller.signal);
  const outcome = assert.rejects(waiting, { message: "stop" });
  controller.abort(new Error("stop"));
  await outcome;
});

test("rejects immediately if the signal is already aborted", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(sleep(100, controller.signal), { name: "AbortError" });
});

test("removes its abort listener after finishing normally", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const controller = new AbortController();
  const done = sleep(100, controller.signal);
  assert.equal(getEventListeners(controller.signal, "abort").length, 1);
  mock.timers.tick(100);
  await done;
  assert.equal(getEventListeners(controller.signal, "abort").length, 0);
});

test("an abort after completion does nothing", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const controller = new AbortController();
  const done = sleep(10, controller.signal);
  mock.timers.tick(10);
  await done;
  controller.abort();
});`,
          hints: [
            "Check `signal?.aborted` first and `reject(signal.reason)` straight away.",
            "Define `onAbort` as a named function that clears the timer and rejects; register it with `{ once: true }`.",
            "In the timer callback, remove the listener before `resolve()`.",
          ],
          solution: `export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}`,
          explain: "Three paths, three cleanups: aborted early (no timer is created), aborted while waiting (timer cleared), finished normally (listener removed). Skipping the last one leaks a listener per call on a long-lived signal such as an application-wide shutdown signal.",
        },
        {
          id: "timeout-or-cancel",
          title: "Cancel on user abort or deadline",
          task: "`run(signal)` does 500 ms of fake work that stops when its signal aborts. Combine the user's signal and a 10 ms deadline with `AbortSignal.any` and `AbortSignal.timeout`, so run 1 (nobody cancels) prints `run 1: TimeoutError` and run 2 (the user cancels after 2 ms, deadline 200 ms) prints `run 2: AbortError`.",
          starter: `import { setTimeout as sleep } from "node:timers/promises";

async function run(signal) {
  try {
    await sleep(500, null, { signal });
    return "done";
  } catch {
    return signal.reason.name;
  }
}

const idle = new AbortController();
console.log("run 1: " + (await run(idle.signal))); // TODO: also stop after 10 ms

const user = new AbortController();
setTimeout(() => user.abort(), 2);
console.log("run 2: " + (await run(user.signal))); // TODO: deadline 200 ms`,
          expected: `run 1: TimeoutError
run 2: AbortError`,
          hints: [
            "`AbortSignal.timeout(ms)` makes a signal that aborts with a `TimeoutError` reason after `ms`.",
            "`AbortSignal.any([userSignal, AbortSignal.timeout(ms)])` aborts with whichever reason came first, so `signal.reason.name` tells you which.",
          ],
          solution: `import { setTimeout as sleep } from "node:timers/promises";

async function run(signal) {
  try {
    await sleep(500, null, { signal });
    return "done";
  } catch {
    return signal.reason.name;
  }
}

const idle = new AbortController();
console.log("run 1: " + (await run(AbortSignal.any([idle.signal, AbortSignal.timeout(10)]))));

const user = new AbortController();
setTimeout(() => user.abort(), 2);
console.log("run 2: " + (await run(AbortSignal.any([user.signal, AbortSignal.timeout(200)]))));`,
          explain: "`AbortSignal.any` merges cancellation sources into one signal that `run` never needs to know about. The reason on the combined signal is the reason of the first source to abort: `TimeoutError` for the deadline, `AbortError` (the default) for a bare `controller.abort()`. Reading `signal.reason` rather than guessing is how you distinguish a timeout from a cancel in logs and in HTTP status codes.",
        },
        {
          id: "latest-only",
          title: "Cancel stale work: latest wins",
          task: "Export `latestOnly(task)`. It returns a function `search(arg)` that calls `task(arg, signal)` with a fresh `AbortSignal`. Calling `search` again **aborts the previous call's signal** first, so only the newest call can finish; the superseded call's promise rejects with whatever `task` does on abort. Make the tests pass (they use mock timers).",
          check: "test",
          starter: `export function latestOnly(task) {
  return (arg) => task(arg, new AbortController().signal); // TODO: abort the previous call
}`,
          tests: `import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { latestOnly } from "./main.js";

afterEach(() => mock.timers.reset());

// A fake slow lookup that honours the signal.
const lookup = (query, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve("results for " + query), 50);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });

test("a single call resolves normally", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const search = latestOnly(lookup);
  const result = search("go");
  mock.timers.tick(50);
  assert.equal(await result, "results for go");
});

test("a newer call cancels the older one", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const search = latestOnly(lookup);
  const first = search("g");
  const firstOutcome = assert.rejects(first, { name: "AbortError" });
  const second = search("go");
  mock.timers.tick(50);
  assert.equal(await second, "results for go");
  await firstOutcome;
});

test("passes each task its own signal", async () => {
  const signals = [];
  const search = latestOnly(async (arg, signal) => {
    signals.push(signal);
    return arg;
  });
  await search(1);
  await search(2);
  assert.notEqual(signals[0], signals[1]);
  assert.equal(signals[0].aborted, true);
  assert.equal(signals[1].aborted, false);
});`,
          hints: [
            "Keep `let current` (an `AbortController` or `undefined`) in the closure of `latestOnly`.",
            "On every call: `current?.abort()`, then `current = new AbortController()`, then `return task(arg, current.signal)`.",
            "Capture the new controller in a local const so the signal you pass is exactly the one the *next* call will abort.",
          ],
          solution: `export function latestOnly(task) {
  let current;
  return (arg) => {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    return task(arg, controller.signal);
  };
}`,
          explain: "Each call owns one controller, and the next call aborts it. The task must cooperate (watch the signal, clear its timer, rethrow the reason) because aborting a signal cancels nothing by itself. Callers of superseded searches see a rejection with an `AbortError`, which UI code typically ignores. This is the same pattern as cancelling a stale `fetch` in a React effect cleanup.",
        },
      ],
      interview: [
        { q: "How do you cancel an async operation in Node?", a: "Promises are not cancellable, so use cooperative cancellation: pass an `AbortSignal` (from an `AbortController`) into the operation. APIs like `fetch`, `fs.promises`, `timers/promises` and `events.once` accept `{ signal }`; for your own functions, check `signal.aborted`, listen for `abort`, clean up, and reject with `signal.reason`." },
        { q: "How do you give an operation both a user cancel and a timeout?", a: "Combine them with `AbortSignal.any([userSignal, AbortSignal.timeout(ms)])` and pass the result down. `signal.reason` then tells you whether it was a `TimeoutError` or the user's abort." },
        { q: "What is wrong with `setInterval` for polling an API?", a: "It fires on schedule regardless of whether the previous callback finished, so slow responses overlap and requests pile up, and you must remember to clear it. A loop that awaits the call and then sleeps (or the `timers/promises` interval iterator) guarantees one call at a time and stops with `break` or an abort." },
      ],
    },
  ],
};

export default level;
