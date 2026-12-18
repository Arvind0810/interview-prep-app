// JavaScript · Level 6 — Expert. Schema: see src/data/practice/index.js.
// Code runs with plain Node as ES modules (main.js, and main.test.js for check "test").
const level = {
  id: "js-expert",
  title: "Expert",
  summary: "Build Promise from scratch, master async iterators, bound concurrency, hunt memory leaks, keep the event loop free and ship a tested library.",
  lessons: [
    {
      id: "promise-from-scratch",
      title: "Promise from scratch",
      summary: "Build a spec-shaped MyPromise: the state machine, async then, chaining, thenable adoption, finally and all.",
      minutes: 60,
      theory: [
        {
          type: "p",
          text: "A `Promise` is a small state machine plus a queue of callbacks. Building one is the best way to understand the event loop, because the only subtle rules are about **when** callbacks run. Interviewers love \"implement Promise\" because it exposes whether you know microtasks, the `then` contract and the resolution procedure.",
        },
        {
          type: "h",
          text: "The state machine",
        },
        {
          type: "list",
          items: [
            "A promise is **pending**, then settles exactly once to **fulfilled** (with a value) or **rejected** (with a reason). It never changes again.",
            "The executor runs **synchronously** inside the constructor and receives `resolve` and `reject`. If it throws, the promise rejects; a throw after `resolve` is ignored.",
            "Calling `resolve` or `reject` a second time does nothing. That includes calling `reject` after `resolve`.",
          ],
        },
        {
          type: "code",
          label: "The contract in five lines",
          code: `const p = new Promise((resolve, reject) => {
  console.log("executor runs now");   // synchronous
  resolve(1); reject(new Error()); resolve(2); // only the first call counts
});
p.then((v) => console.log(v));        // 1, but never synchronously`,
        },
        {
          type: "h",
          text: "then is always asynchronous",
        },
        {
          type: "p",
          text: "`then(onFulfilled, onRejected)` registers callbacks and **returns a new promise**. Even when the promise is already settled, the callback runs later, as a **microtask** (`queueMicrotask`). If it ran synchronously for settled promises and asynchronously for pending ones, code would behave differently depending on timing. That bug class is nicknamed \"releasing Zalgo\".",
        },
        {
          type: "list",
          items: [
            "Pending promise: push a reaction onto a list. When the promise settles, schedule every reaction as a microtask, in registration order.",
            "Settled promise: schedule the reaction as a microtask immediately.",
            "The reaction calls the matching handler. Its return value resolves the child promise; a throw rejects it.",
            "If the handler is not a function, the outcome passes through unchanged. That is how `p.then().then(f)` and `p.catch(g)` work.",
          ],
        },
        {
          type: "h",
          text: "The resolution procedure",
        },
        {
          type: "p",
          text: "`resolve(x)` is **not** just \"fulfill with x\". If `x` is a **thenable** (an object or function with a `then` method), the promise adopts it: it calls `x.then(resolveFn, rejectFn)` and follows whatever `x` does, recursively. That is what flattens `then(() => anotherPromise)` and why promises from different libraries interoperate.",
        },
        {
          type: "list",
          items: [
            "If `x === promise`, reject with a `TypeError` (a chaining cycle).",
            "Read `x.then` **once**; a throwing getter rejects. Wrap the call to `then` in try/catch.",
            "The `resolve`/`reject` you hand to a thenable may be called many times by a misbehaving thenable: only the **first call** counts, the rest are ignored.",
            "Native promises start adoption in a separate microtask (a `NewPromiseResolveThenableJob`). That is why returning a promise from `then` costs **extra ticks**.",
          ],
        },
        {
          type: "tip",
          text: "`return somePromise` from a `then` callback takes about three microtask ticks to propagate; returning a plain value takes one. It is also why two chains that look symmetrical do not interleave evenly. The tests in step 3 compare your log against a native `Promise` to prove your tick counts are right.",
        },
        {
          type: "h",
          text: "catch, finally and the statics",
        },
        {
          type: "code",
          label: "Everything else is sugar over then",
          code: `catch(onRejected) { return this.then(undefined, onRejected); }

finally(fn) {            // fn gets no arguments and cannot change the outcome...
  return this.then(
    (v) => Promise.resolve(fn()).then(() => v),          // ...unless it throws/rejects
    (e) => Promise.resolve(fn()).then(() => { throw e; })
  );
}

Promise.resolve(x)   // x if it is already this class, otherwise a promise resolved with x
Promise.all(items)   // results by input index; rejects with the first rejection; [] for empty`,
        },
        {
          type: "warn",
          text: "`all` must record results by **index**, not push them in completion order, and it must call `Promise.resolve` on each item so plain values and thenables are accepted. Forgetting the empty-array case leaves the promise pending forever.",
        },
        {
          type: "p",
          text: "In the challenges `state` and `value` are exposed as getters purely so the tests can inspect a promise synchronously. Real promises deliberately hide them: the only way to observe the outcome is a callback, which keeps the observation asynchronous.",
        },
      ],
      example: {
        title: "Microtasks run before timers, in queue order",
        code: `console.log("1 sync start");

setTimeout(() => console.log("8 timeout (a macrotask)"), 0);

Promise.resolve()
  .then(() => console.log("3 then A"))
  .then(() => console.log("6 then B"));

queueMicrotask(() => console.log("4 queueMicrotask"));
process.nextTick(() => console.log("7 nextTick (in an ES module it runs after the promise jobs)"));

const settled = Promise.resolve("done");
settled.then((value) => console.log("5 already-settled promise is still async:", value));

console.log("2 sync end");`,
        notes: [
          "The synchronous code finishes first. Then Node drains the microtask queue completely (including microtasks queued by microtasks) before it touches timers.",
          "`then B` waits for `then A` to settle its promise, so it lands after the other microtasks that were already queued: each hop in a chain costs one tick.",
          "In a CommonJS file `process.nextTick` would run before the promise jobs; in an ES module the whole module body runs inside a promise job, so it runs after them. Never depend on that distinction.",
          "The already-settled promise proves `then` is never synchronous. Your `MyPromise` must do the same.",
        ],
        output: `1 sync start
2 sync end
3 then A
4 queueMicrotask
5 already-settled promise is still async: done
6 then B
7 nextTick (in an ES module it runs after the promise jobs)
8 timeout (a macrotask)`,
      },
      challenges: [
        {
          id: "state-machine",
          title: "Step 1: the state machine",
          task: "Export `MyPromise` from `main.js`. The constructor takes an `executor(resolve, reject)` and runs it **synchronously**. The promise starts `\"pending\"` and settles once to `\"fulfilled\"` or `\"rejected\"`; later calls are ignored. A throwing executor rejects (unless it already resolved). Expose `state` and `value` getters. No `then` yet. Make the tests pass.",
          check: "test",
          starter: `export class MyPromise {
  constructor(executor) {
    // TODO: start "pending"; call executor(resolve, reject) synchronously;
    // an executor that throws rejects the promise.
  }

  get state() {
    return undefined; // "pending" | "fulfilled" | "rejected"
  }

  get value() {
    return undefined; // the fulfilment value or the rejection reason
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { MyPromise } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: state machine", () => {
  test("starts pending", () => {
    const p = new MyPromise(() => {});
    assert.equal(p.state, "pending");
    assert.equal(p.value, undefined);
  });

  test("runs the executor synchronously", () => {
    let ran = false;
    new MyPromise(() => {
      ran = true;
    });
    assert.equal(ran, true);
  });

  test("resolve fulfills", () => {
    const p = new MyPromise((resolve) => resolve("ok"));
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });

  test("reject rejects", () => {
    const reason = new Error("boom");
    const p = new MyPromise((_, reject) => reject(reason));
    assert.equal(p.state, "rejected");
    assert.equal(p.value, reason);
  });

  test("settles only once", () => {
    const p = new MyPromise((resolve, reject) => {
      resolve(1);
      reject(new Error("ignored"));
      resolve(2);
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, 1);
  });

  test("can settle later", () => {
    let resolveLater;
    const p = new MyPromise((resolve) => {
      resolveLater = resolve;
    });
    assert.equal(p.state, "pending");
    resolveLater("late");
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "late");
  });

  test("an executor that throws rejects", () => {
    const boom = new Error("boom");
    const p = new MyPromise(() => {
      throw boom;
    });
    assert.equal(p.state, "rejected");
    assert.equal(p.value, boom);
  });

  test("a throw after resolve is ignored", () => {
    const p = new MyPromise((resolve) => {
      resolve("ok");
      throw new Error("too late");
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });
});`,
          hints: [
            "Keep a `locked` flag inside the constructor, shared by the `resolve` and `reject` you hand out: whichever is called first wins.",
            "Put the state change in one private method `#settle(state, value)` that refuses to run unless the state is still pending.",
            "Wrap `executor(resolve, reject)` in try/catch and call `reject(error)`. Because of the lock, a throw after `resolve` is harmless.",
          ],
          solution: `const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

export class MyPromise {
  #state = PENDING;
  #value = undefined;

  constructor(executor) {
    let locked = false;
    const resolve = (value) => {
      if (locked) return;
      locked = true;
      this.#settle(FULFILLED, value);
    };
    const reject = (reason) => {
      if (locked) return;
      locked = true;
      this.#settle(REJECTED, reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  get state() {
    return this.#state;
  }

  get value() {
    return this.#value;
  }

  #settle(state, value) {
    if (this.#state !== PENDING) return;
    this.#state = state;
    this.#value = value;
  }
}`,
          explain: "There are two layers of protection against double settling. The `locked` flag stops a given executor from calling `resolve` and `reject` more than once; the `#settle` guard keeps the state machine itself honest. Step 3 will need both, because a promise can be locked to a thenable while still pending.",
        },
        {
          id: "then-async",
          title: "Step 2: then with microtask callbacks",
          task: "Add `then(onFulfilled, onRejected)`. It returns a **new** `MyPromise`. Callbacks must run via `queueMicrotask`, never synchronously, in registration order, also for promises that settle later. A handler's return value fulfills the child, a throw rejects it, and a missing (non-function) handler passes the outcome through. Don't worry about returned promises yet.",
          check: "test",
          starter: `// TODO (step 2): add then(). Keep a list of pending reactions and drain it from #settle.
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

export class MyPromise {
  #state = PENDING;
  #value = undefined;

  constructor(executor) {
    let locked = false;
    const resolve = (value) => {
      if (locked) return;
      locked = true;
      this.#settle(FULFILLED, value);
    };
    const reject = (reason) => {
      if (locked) return;
      locked = true;
      this.#settle(REJECTED, reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  get state() {
    return this.#state;
  }

  get value() {
    return this.#value;
  }

  #settle(state, value) {
    if (this.#state !== PENDING) return;
    this.#state = state;
    this.#value = value;
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { MyPromise } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: state machine", () => {
  test("starts pending", () => {
    const p = new MyPromise(() => {});
    assert.equal(p.state, "pending");
    assert.equal(p.value, undefined);
  });

  test("runs the executor synchronously", () => {
    let ran = false;
    new MyPromise(() => {
      ran = true;
    });
    assert.equal(ran, true);
  });

  test("resolve fulfills", () => {
    const p = new MyPromise((resolve) => resolve("ok"));
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });

  test("reject rejects", () => {
    const reason = new Error("boom");
    const p = new MyPromise((_, reject) => reject(reason));
    assert.equal(p.state, "rejected");
    assert.equal(p.value, reason);
  });

  test("settles only once", () => {
    const p = new MyPromise((resolve, reject) => {
      resolve(1);
      reject(new Error("ignored"));
      resolve(2);
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, 1);
  });

  test("can settle later", () => {
    let resolveLater;
    const p = new MyPromise((resolve) => {
      resolveLater = resolve;
    });
    assert.equal(p.state, "pending");
    resolveLater("late");
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "late");
  });

  test("an executor that throws rejects", () => {
    const boom = new Error("boom");
    const p = new MyPromise(() => {
      throw boom;
    });
    assert.equal(p.state, "rejected");
    assert.equal(p.value, boom);
  });

  test("a throw after resolve is ignored", () => {
    const p = new MyPromise((resolve) => {
      resolve("ok");
      throw new Error("too late");
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });
});

describe("step 2: then and async callbacks", () => {
  test("callbacks never run synchronously", async () => {
    const log = [];
    const p = new MyPromise((resolve) => resolve("v"));
    p.then((v) => log.push("then " + v));
    log.push("sync");
    assert.deepEqual(log, ["sync"]);
    await flush();
    assert.deepEqual(log, ["sync", "then v"]);
  });

  test("callbacks are microtasks, queued in order", async () => {
    const log = [];
    const p = new MyPromise((resolve) => resolve());
    queueMicrotask(() => log.push("micro 1"));
    p.then(() => log.push("then"));
    queueMicrotask(() => log.push("micro 2"));
    await flush();
    assert.deepEqual(log, ["micro 1", "then", "micro 2"]);
  });

  test("handlers registered while pending run after settling, in order", async () => {
    const log = [];
    let resolve;
    const p = new MyPromise((r) => {
      resolve = r;
    });
    p.then((v) => log.push("a" + v));
    p.then((v) => log.push("b" + v));
    await flush();
    assert.deepEqual(log, []);
    resolve(1);
    assert.deepEqual(log, []);
    await flush();
    assert.deepEqual(log, ["a1", "b1"]);
  });

  test("then returns a new promise holding the handler result", async () => {
    const p = new MyPromise((resolve) => resolve(10));
    const q = p.then((v) => v * 2);
    assert.ok(q instanceof MyPromise);
    assert.notEqual(q, p);
    assert.equal(q.state, "pending");
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, 20);
  });

  test("a throwing handler rejects the child", async () => {
    const boom = new Error("boom");
    const q = new MyPromise((resolve) => resolve(1)).then(() => {
      throw boom;
    });
    await flush();
    assert.equal(q.state, "rejected");
    assert.equal(q.value, boom);
  });

  test("onRejected can recover", async () => {
    const q = new MyPromise((_, reject) => reject(new Error("x"))).then(null, () => "recovered");
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, "recovered");
  });

  test("missing handlers pass the outcome through", async () => {
    const reason = new Error("nope");
    const ok = new MyPromise((resolve) => resolve("v")).then();
    const bad = new MyPromise((_, reject) => reject(reason)).then((v) => v);
    await flush();
    assert.equal(ok.state, "fulfilled");
    assert.equal(ok.value, "v");
    assert.equal(bad.state, "rejected");
    assert.equal(bad.value, reason);
  });
});`,
          hints: [
            "In `then`, return `new MyPromise((resolve, reject) => { ... })`; the child's `resolve`/`reject` are what you call with the handler's outcome.",
            "Write a `run` function that picks `onFulfilled` or `onRejected` from the current state, then wrap it in `queueMicrotask(run)`.",
            "While pending, push the scheduling function onto `#reactions`; in `#settle`, call every stored reaction after updating the state.",
          ],
          solution: `const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

export class MyPromise {
  #state = PENDING;
  #value = undefined;
  #reactions = [];

  constructor(executor) {
    let locked = false;
    const resolve = (value) => {
      if (locked) return;
      locked = true;
      this.#settle(FULFILLED, value);
    };
    const reject = (reason) => {
      if (locked) return;
      locked = true;
      this.#settle(REJECTED, reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  get state() {
    return this.#state;
  }

  get value() {
    return this.#value;
  }

  #settle(state, value) {
    if (this.#state !== PENDING) return;
    this.#state = state;
    this.#value = value;
    for (const reaction of this.#reactions.splice(0)) reaction();
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const run = () => {
        const fulfilled = this.#state === FULFILLED;
        const handler = fulfilled ? onFulfilled : onRejected;
        if (typeof handler !== "function") {
          (fulfilled ? resolve : reject)(this.#value);
          return;
        }
        try {
          resolve(handler(this.#value));
        } catch (error) {
          reject(error);
        }
      };
      const schedule = () => queueMicrotask(run);
      if (this.#state === PENDING) this.#reactions.push(schedule);
      else schedule();
    });
  }
}`,
          explain: "A reaction is just \"schedule `run` on the microtask queue\". When the promise is pending the reaction waits in an array; when it is settled it is scheduled immediately, which gives the same timing in both cases. The `try/catch` turns a throwing handler into a rejected child, and the pass-through branch is what makes `.catch` and `.finally` cheap to build later.",
        },
        {
          id: "thenable-adoption",
          title: "Step 3: chaining and the resolution procedure",
          task: "Make `resolve(x)` follow the spec: reject with a `TypeError` when `x` is the promise itself; adopt any thenable (MyPromise, native Promise or duck-typed) by calling `x.then` in a **separate microtask**; flatten recursively; honour only the thenable's first callback; reject if reading or calling `then` throws. The tests compare your log order with a native `Promise`.",
          check: "test",
          starter: `// TODO (step 3): resolve(x) must flatten thenables. Add #resolveWith(x) and call it from the constructor's resolve.
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

export class MyPromise {
  #state = PENDING;
  #value = undefined;
  #reactions = [];

  constructor(executor) {
    let locked = false;
    const resolve = (value) => {
      if (locked) return;
      locked = true;
      this.#settle(FULFILLED, value);
    };
    const reject = (reason) => {
      if (locked) return;
      locked = true;
      this.#settle(REJECTED, reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  get state() {
    return this.#state;
  }

  get value() {
    return this.#value;
  }

  #settle(state, value) {
    if (this.#state !== PENDING) return;
    this.#state = state;
    this.#value = value;
    for (const reaction of this.#reactions.splice(0)) reaction();
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const run = () => {
        const fulfilled = this.#state === FULFILLED;
        const handler = fulfilled ? onFulfilled : onRejected;
        if (typeof handler !== "function") {
          (fulfilled ? resolve : reject)(this.#value);
          return;
        }
        try {
          resolve(handler(this.#value));
        } catch (error) {
          reject(error);
        }
      };
      const schedule = () => queueMicrotask(run);
      if (this.#state === PENDING) this.#reactions.push(schedule);
      else schedule();
    });
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { MyPromise } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: state machine", () => {
  test("starts pending", () => {
    const p = new MyPromise(() => {});
    assert.equal(p.state, "pending");
    assert.equal(p.value, undefined);
  });

  test("runs the executor synchronously", () => {
    let ran = false;
    new MyPromise(() => {
      ran = true;
    });
    assert.equal(ran, true);
  });

  test("resolve fulfills", () => {
    const p = new MyPromise((resolve) => resolve("ok"));
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });

  test("reject rejects", () => {
    const reason = new Error("boom");
    const p = new MyPromise((_, reject) => reject(reason));
    assert.equal(p.state, "rejected");
    assert.equal(p.value, reason);
  });

  test("settles only once", () => {
    const p = new MyPromise((resolve, reject) => {
      resolve(1);
      reject(new Error("ignored"));
      resolve(2);
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, 1);
  });

  test("can settle later", () => {
    let resolveLater;
    const p = new MyPromise((resolve) => {
      resolveLater = resolve;
    });
    assert.equal(p.state, "pending");
    resolveLater("late");
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "late");
  });

  test("an executor that throws rejects", () => {
    const boom = new Error("boom");
    const p = new MyPromise(() => {
      throw boom;
    });
    assert.equal(p.state, "rejected");
    assert.equal(p.value, boom);
  });

  test("a throw after resolve is ignored", () => {
    const p = new MyPromise((resolve) => {
      resolve("ok");
      throw new Error("too late");
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });
});

describe("step 2: then and async callbacks", () => {
  test("callbacks never run synchronously", async () => {
    const log = [];
    const p = new MyPromise((resolve) => resolve("v"));
    p.then((v) => log.push("then " + v));
    log.push("sync");
    assert.deepEqual(log, ["sync"]);
    await flush();
    assert.deepEqual(log, ["sync", "then v"]);
  });

  test("callbacks are microtasks, queued in order", async () => {
    const log = [];
    const p = new MyPromise((resolve) => resolve());
    queueMicrotask(() => log.push("micro 1"));
    p.then(() => log.push("then"));
    queueMicrotask(() => log.push("micro 2"));
    await flush();
    assert.deepEqual(log, ["micro 1", "then", "micro 2"]);
  });

  test("handlers registered while pending run after settling, in order", async () => {
    const log = [];
    let resolve;
    const p = new MyPromise((r) => {
      resolve = r;
    });
    p.then((v) => log.push("a" + v));
    p.then((v) => log.push("b" + v));
    await flush();
    assert.deepEqual(log, []);
    resolve(1);
    assert.deepEqual(log, []);
    await flush();
    assert.deepEqual(log, ["a1", "b1"]);
  });

  test("then returns a new promise holding the handler result", async () => {
    const p = new MyPromise((resolve) => resolve(10));
    const q = p.then((v) => v * 2);
    assert.ok(q instanceof MyPromise);
    assert.notEqual(q, p);
    assert.equal(q.state, "pending");
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, 20);
  });

  test("a throwing handler rejects the child", async () => {
    const boom = new Error("boom");
    const q = new MyPromise((resolve) => resolve(1)).then(() => {
      throw boom;
    });
    await flush();
    assert.equal(q.state, "rejected");
    assert.equal(q.value, boom);
  });

  test("onRejected can recover", async () => {
    const q = new MyPromise((_, reject) => reject(new Error("x"))).then(null, () => "recovered");
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, "recovered");
  });

  test("missing handlers pass the outcome through", async () => {
    const reason = new Error("nope");
    const ok = new MyPromise((resolve) => resolve("v")).then();
    const bad = new MyPromise((_, reject) => reject(reason)).then((v) => v);
    await flush();
    assert.equal(ok.state, "fulfilled");
    assert.equal(ok.value, "v");
    assert.equal(bad.state, "rejected");
    assert.equal(bad.value, reason);
  });
});

async function scenario(P, build) {
  const log = [];
  const a = new P((resolve) => resolve());
  const b = new P((resolve) => resolve());
  build(P, a, b, log);
  log.push("sync");
  await flush();
  return log;
}

async function sameAsNative(build) {
  const mine = await scenario(MyPromise, build);
  const native = await scenario(Promise, build);
  assert.deepEqual(mine, native);
  return mine;
}

describe("step 3: chaining and thenable adoption", () => {
  test("values flow down a chain", async () => {
    const q = new MyPromise((resolve) => resolve(1))
      .then((v) => v + 1)
      .then((v) => v * 10)
      .then((v) => "got " + v);
    await flush();
    assert.equal(q.value, "got 20");
  });

  test("returning a MyPromise flattens it", async () => {
    const q = new MyPromise((resolve) => resolve(1)).then((v) => new MyPromise((r) => r(v + 1)));
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, 2);
  });

  test("returning a rejected promise rejects the child", async () => {
    const boom = new Error("boom");
    const q = new MyPromise((resolve) => resolve(1)).then(() => new MyPromise((_, reject) => reject(boom)));
    await flush();
    assert.equal(q.state, "rejected");
    assert.equal(q.value, boom);
  });

  test("adopts native promises and duck-typed thenables", async () => {
    const fromNative = new MyPromise((resolve) => resolve(Promise.resolve("native")));
    const fromDuck = new MyPromise((resolve) =>
      resolve({
        then(ok) {
          ok("duck");
        },
      })
    );
    await flush();
    assert.equal(fromNative.value, "native");
    assert.equal(fromDuck.value, "duck");
  });

  test("a thenable's first call wins", async () => {
    const p = new MyPromise((resolve) =>
      resolve({
        then(ok, fail) {
          ok("first");
          ok("second");
          fail(new Error("third"));
          throw new Error("fourth");
        },
      })
    );
    await flush();
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "first");
  });

  test("a throwing then getter or then method rejects", async () => {
    const boom = new Error("boom");
    const getter = new MyPromise((resolve) =>
      resolve({
        get then() {
          throw boom;
        },
      })
    );
    const method = new MyPromise((resolve) =>
      resolve({
        then() {
          throw boom;
        },
      })
    );
    await flush();
    assert.equal(getter.value, boom);
    assert.equal(method.value, boom);
  });

  test("a promise cannot resolve to itself", async () => {
    let q;
    q = new MyPromise((resolve) => resolve()).then(() => q);
    await flush();
    assert.equal(q.state, "rejected");
    assert.ok(q.value instanceof TypeError);
  });

  test("nested thenables are flattened recursively", async () => {
    const q = new MyPromise((resolve) =>
      resolve(new MyPromise((r) => r(Promise.resolve(new MyPromise((r2) => r2("deep"))))))
    );
    await flush();
    assert.equal(q.value, "deep");
  });

  test("ordering matches native: two interleaved chains", async () => {
    const log = await sameAsNative((P, a, b, out) => {
      a.then(() => out.push("a1")).then(() => out.push("a2")).then(() => out.push("a3"));
      b.then(() => out.push("b1")).then(() => out.push("b2")).then(() => out.push("b3"));
    });
    assert.deepEqual(log, ["sync", "a1", "b1", "a2", "b2", "a3", "b3"]);
  });

  test("ordering matches native: returning a promise costs extra ticks", async () => {
    await sameAsNative((P, a, b, out) => {
      a.then(() => new P((resolve) => resolve("x"))).then((v) => out.push("a:" + v));
      b.then(() => out.push("b1")).then(() => out.push("b2")).then(() => out.push("b3")).then(() => out.push("b4"));
    });
  });

  test("ordering matches native: returning a thenable", async () => {
    await sameAsNative((P, a, b, out) => {
      a.then(() => ({
        then(ok) {
          ok("t");
        },
      })).then((v) => out.push("a:" + v));
      b.then(() => out.push("b1")).then(() => out.push("b2")).then(() => out.push("b3"));
    });
  });
});`,
          hints: [
            "Primitives and `null` fulfil immediately. For objects and functions, read `x.then` inside try/catch and fulfil with `x` itself when `then` is not a function.",
            "Adopt in a microtask: `queueMicrotask(() => then.call(x, resolveFn, rejectFn))`. That extra hop is what native promises do, and the ordering tests will fail without it.",
            "Give the adoption its own `called` flag so a thenable that calls back twice is ignored. The resolve callback must call `#resolveWith` again, because `y` may be a thenable too.",
          ],
          solution: `const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

export class MyPromise {
  #state = PENDING;
  #value = undefined;
  #reactions = [];

  constructor(executor) {
    let locked = false;
    const resolve = (value) => {
      if (locked) return;
      locked = true;
      this.#resolveWith(value);
    };
    const reject = (reason) => {
      if (locked) return;
      locked = true;
      this.#settle(REJECTED, reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  get state() {
    return this.#state;
  }

  get value() {
    return this.#value;
  }

  #settle(state, value) {
    if (this.#state !== PENDING) return;
    this.#state = state;
    this.#value = value;
    for (const reaction of this.#reactions.splice(0)) reaction();
  }

  #resolveWith(x) {
    if (x === this) {
      this.#settle(REJECTED, new TypeError("Chaining cycle detected for promise"));
      return;
    }
    if (x === null || (typeof x !== "object" && typeof x !== "function")) {
      this.#settle(FULFILLED, x);
      return;
    }
    let then;
    try {
      then = x.then;
    } catch (error) {
      this.#settle(REJECTED, error);
      return;
    }
    if (typeof then !== "function") {
      this.#settle(FULFILLED, x);
      return;
    }
    // Native promises also start adopting in a separate microtask.
    queueMicrotask(() => {
      let called = false;
      const once = (fn) => (arg) => {
        if (called) return;
        called = true;
        fn(arg);
      };
      try {
        then.call(
          x,
          once((y) => this.#resolveWith(y)),
          once((reason) => this.#settle(REJECTED, reason))
        );
      } catch (error) {
        once((reason) => this.#settle(REJECTED, reason))(error);
      }
    });
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const run = () => {
        const fulfilled = this.#state === FULFILLED;
        const handler = fulfilled ? onFulfilled : onRejected;
        if (typeof handler !== "function") {
          (fulfilled ? resolve : reject)(this.#value);
          return;
        }
        try {
          resolve(handler(this.#value));
        } catch (error) {
          reject(error);
        }
      };
      const schedule = () => queueMicrotask(run);
      if (this.#state === PENDING) this.#reactions.push(schedule);
      else schedule();
    });
  }
}`,
          explain: "Only the constructor's `resolve` goes through `#resolveWith`; `reject` never adopts anything (rejecting with a promise just rejects with that promise object). The adoption microtask matches the native `NewPromiseResolveThenableJob`, and then `x.then(...)` adds a second reaction hop when `x` is already settled. Together with the final settle that is the three-tick cost of returning a promise, and it is why the interleaving tests pass against native output.",
        },
        {
          id: "catch-finally-all",
          title: "Step 4: catch, finally, resolve, reject, all",
          task: "Add `catch`, `finally` (callback gets no arguments, outcome passes through unless the callback throws or returns a rejected promise, and it waits for a returned promise) and the statics `MyPromise.resolve`, `MyPromise.reject` and `MyPromise.all`. `all` keeps input order, accepts plain values and thenables, rejects with the first rejection and resolves `[]` for empty input. Instances must work with `await` and native `Promise.all`.",
          check: "test",
          starter: `// TODO (step 4): add catch, finally and the static resolve/reject/all.
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

export class MyPromise {
  #state = PENDING;
  #value = undefined;
  #reactions = [];

  constructor(executor) {
    let locked = false;
    const resolve = (value) => {
      if (locked) return;
      locked = true;
      this.#resolveWith(value);
    };
    const reject = (reason) => {
      if (locked) return;
      locked = true;
      this.#settle(REJECTED, reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  get state() {
    return this.#state;
  }

  get value() {
    return this.#value;
  }

  #settle(state, value) {
    if (this.#state !== PENDING) return;
    this.#state = state;
    this.#value = value;
    for (const reaction of this.#reactions.splice(0)) reaction();
  }

  #resolveWith(x) {
    if (x === this) {
      this.#settle(REJECTED, new TypeError("Chaining cycle detected for promise"));
      return;
    }
    if (x === null || (typeof x !== "object" && typeof x !== "function")) {
      this.#settle(FULFILLED, x);
      return;
    }
    let then;
    try {
      then = x.then;
    } catch (error) {
      this.#settle(REJECTED, error);
      return;
    }
    if (typeof then !== "function") {
      this.#settle(FULFILLED, x);
      return;
    }
    // Native promises also start adopting in a separate microtask.
    queueMicrotask(() => {
      let called = false;
      const once = (fn) => (arg) => {
        if (called) return;
        called = true;
        fn(arg);
      };
      try {
        then.call(
          x,
          once((y) => this.#resolveWith(y)),
          once((reason) => this.#settle(REJECTED, reason))
        );
      } catch (error) {
        once((reason) => this.#settle(REJECTED, reason))(error);
      }
    });
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const run = () => {
        const fulfilled = this.#state === FULFILLED;
        const handler = fulfilled ? onFulfilled : onRejected;
        if (typeof handler !== "function") {
          (fulfilled ? resolve : reject)(this.#value);
          return;
        }
        try {
          resolve(handler(this.#value));
        } catch (error) {
          reject(error);
        }
      };
      const schedule = () => queueMicrotask(run);
      if (this.#state === PENDING) this.#reactions.push(schedule);
      else schedule();
    });
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { MyPromise } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: state machine", () => {
  test("starts pending", () => {
    const p = new MyPromise(() => {});
    assert.equal(p.state, "pending");
    assert.equal(p.value, undefined);
  });

  test("runs the executor synchronously", () => {
    let ran = false;
    new MyPromise(() => {
      ran = true;
    });
    assert.equal(ran, true);
  });

  test("resolve fulfills", () => {
    const p = new MyPromise((resolve) => resolve("ok"));
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });

  test("reject rejects", () => {
    const reason = new Error("boom");
    const p = new MyPromise((_, reject) => reject(reason));
    assert.equal(p.state, "rejected");
    assert.equal(p.value, reason);
  });

  test("settles only once", () => {
    const p = new MyPromise((resolve, reject) => {
      resolve(1);
      reject(new Error("ignored"));
      resolve(2);
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, 1);
  });

  test("can settle later", () => {
    let resolveLater;
    const p = new MyPromise((resolve) => {
      resolveLater = resolve;
    });
    assert.equal(p.state, "pending");
    resolveLater("late");
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "late");
  });

  test("an executor that throws rejects", () => {
    const boom = new Error("boom");
    const p = new MyPromise(() => {
      throw boom;
    });
    assert.equal(p.state, "rejected");
    assert.equal(p.value, boom);
  });

  test("a throw after resolve is ignored", () => {
    const p = new MyPromise((resolve) => {
      resolve("ok");
      throw new Error("too late");
    });
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "ok");
  });
});

describe("step 2: then and async callbacks", () => {
  test("callbacks never run synchronously", async () => {
    const log = [];
    const p = new MyPromise((resolve) => resolve("v"));
    p.then((v) => log.push("then " + v));
    log.push("sync");
    assert.deepEqual(log, ["sync"]);
    await flush();
    assert.deepEqual(log, ["sync", "then v"]);
  });

  test("callbacks are microtasks, queued in order", async () => {
    const log = [];
    const p = new MyPromise((resolve) => resolve());
    queueMicrotask(() => log.push("micro 1"));
    p.then(() => log.push("then"));
    queueMicrotask(() => log.push("micro 2"));
    await flush();
    assert.deepEqual(log, ["micro 1", "then", "micro 2"]);
  });

  test("handlers registered while pending run after settling, in order", async () => {
    const log = [];
    let resolve;
    const p = new MyPromise((r) => {
      resolve = r;
    });
    p.then((v) => log.push("a" + v));
    p.then((v) => log.push("b" + v));
    await flush();
    assert.deepEqual(log, []);
    resolve(1);
    assert.deepEqual(log, []);
    await flush();
    assert.deepEqual(log, ["a1", "b1"]);
  });

  test("then returns a new promise holding the handler result", async () => {
    const p = new MyPromise((resolve) => resolve(10));
    const q = p.then((v) => v * 2);
    assert.ok(q instanceof MyPromise);
    assert.notEqual(q, p);
    assert.equal(q.state, "pending");
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, 20);
  });

  test("a throwing handler rejects the child", async () => {
    const boom = new Error("boom");
    const q = new MyPromise((resolve) => resolve(1)).then(() => {
      throw boom;
    });
    await flush();
    assert.equal(q.state, "rejected");
    assert.equal(q.value, boom);
  });

  test("onRejected can recover", async () => {
    const q = new MyPromise((_, reject) => reject(new Error("x"))).then(null, () => "recovered");
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, "recovered");
  });

  test("missing handlers pass the outcome through", async () => {
    const reason = new Error("nope");
    const ok = new MyPromise((resolve) => resolve("v")).then();
    const bad = new MyPromise((_, reject) => reject(reason)).then((v) => v);
    await flush();
    assert.equal(ok.state, "fulfilled");
    assert.equal(ok.value, "v");
    assert.equal(bad.state, "rejected");
    assert.equal(bad.value, reason);
  });
});

async function scenario(P, build) {
  const log = [];
  const a = new P((resolve) => resolve());
  const b = new P((resolve) => resolve());
  build(P, a, b, log);
  log.push("sync");
  await flush();
  return log;
}

async function sameAsNative(build) {
  const mine = await scenario(MyPromise, build);
  const native = await scenario(Promise, build);
  assert.deepEqual(mine, native);
  return mine;
}

describe("step 3: chaining and thenable adoption", () => {
  test("values flow down a chain", async () => {
    const q = new MyPromise((resolve) => resolve(1))
      .then((v) => v + 1)
      .then((v) => v * 10)
      .then((v) => "got " + v);
    await flush();
    assert.equal(q.value, "got 20");
  });

  test("returning a MyPromise flattens it", async () => {
    const q = new MyPromise((resolve) => resolve(1)).then((v) => new MyPromise((r) => r(v + 1)));
    await flush();
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, 2);
  });

  test("returning a rejected promise rejects the child", async () => {
    const boom = new Error("boom");
    const q = new MyPromise((resolve) => resolve(1)).then(() => new MyPromise((_, reject) => reject(boom)));
    await flush();
    assert.equal(q.state, "rejected");
    assert.equal(q.value, boom);
  });

  test("adopts native promises and duck-typed thenables", async () => {
    const fromNative = new MyPromise((resolve) => resolve(Promise.resolve("native")));
    const fromDuck = new MyPromise((resolve) =>
      resolve({
        then(ok) {
          ok("duck");
        },
      })
    );
    await flush();
    assert.equal(fromNative.value, "native");
    assert.equal(fromDuck.value, "duck");
  });

  test("a thenable's first call wins", async () => {
    const p = new MyPromise((resolve) =>
      resolve({
        then(ok, fail) {
          ok("first");
          ok("second");
          fail(new Error("third"));
          throw new Error("fourth");
        },
      })
    );
    await flush();
    assert.equal(p.state, "fulfilled");
    assert.equal(p.value, "first");
  });

  test("a throwing then getter or then method rejects", async () => {
    const boom = new Error("boom");
    const getter = new MyPromise((resolve) =>
      resolve({
        get then() {
          throw boom;
        },
      })
    );
    const method = new MyPromise((resolve) =>
      resolve({
        then() {
          throw boom;
        },
      })
    );
    await flush();
    assert.equal(getter.value, boom);
    assert.equal(method.value, boom);
  });

  test("a promise cannot resolve to itself", async () => {
    let q;
    q = new MyPromise((resolve) => resolve()).then(() => q);
    await flush();
    assert.equal(q.state, "rejected");
    assert.ok(q.value instanceof TypeError);
  });

  test("nested thenables are flattened recursively", async () => {
    const q = new MyPromise((resolve) =>
      resolve(new MyPromise((r) => r(Promise.resolve(new MyPromise((r2) => r2("deep"))))))
    );
    await flush();
    assert.equal(q.value, "deep");
  });

  test("ordering matches native: two interleaved chains", async () => {
    const log = await sameAsNative((P, a, b, out) => {
      a.then(() => out.push("a1")).then(() => out.push("a2")).then(() => out.push("a3"));
      b.then(() => out.push("b1")).then(() => out.push("b2")).then(() => out.push("b3"));
    });
    assert.deepEqual(log, ["sync", "a1", "b1", "a2", "b2", "a3", "b3"]);
  });

  test("ordering matches native: returning a promise costs extra ticks", async () => {
    await sameAsNative((P, a, b, out) => {
      a.then(() => new P((resolve) => resolve("x"))).then((v) => out.push("a:" + v));
      b.then(() => out.push("b1")).then(() => out.push("b2")).then(() => out.push("b3")).then(() => out.push("b4"));
    });
  });

  test("ordering matches native: returning a thenable", async () => {
    await sameAsNative((P, a, b, out) => {
      a.then(() => ({
        then(ok) {
          ok("t");
        },
      })).then((v) => out.push("a:" + v));
      b.then(() => out.push("b1")).then(() => out.push("b2")).then(() => out.push("b3"));
    });
  });
});

describe("step 4: catch, finally and statics", () => {
  test("catch handles rejections", async () => {
    const q = new MyPromise((_, reject) => reject(new Error("x"))).catch((e) => "caught " + e.message);
    await flush();
    assert.equal(q.value, "caught x");
  });

  test("resolve wraps values, reuses MyPromise instances and adopts thenables", async () => {
    const p = new MyPromise((resolve) => resolve(1));
    assert.equal(MyPromise.resolve(p), p);
    assert.equal(MyPromise.resolve(5).value, 5);
    const adopted = MyPromise.resolve(Promise.resolve("n"));
    await flush();
    assert.equal(adopted.value, "n");
  });

  test("reject creates a rejected promise", () => {
    const reason = new Error("no");
    const p = MyPromise.reject(reason);
    assert.equal(p.state, "rejected");
    assert.equal(p.value, reason);
  });

  test("finally runs with no argument and passes the value through", async () => {
    const seen = [];
    const q = MyPromise.resolve("v").finally((...args) => {
      seen.push(args.length);
      return "ignored";
    });
    await flush();
    assert.deepEqual(seen, [0]);
    assert.equal(q.state, "fulfilled");
    assert.equal(q.value, "v");
  });

  test("finally passes a rejection through", async () => {
    const reason = new Error("r");
    let ran = false;
    const q = MyPromise.reject(reason).finally(() => {
      ran = true;
    });
    await flush();
    assert.equal(ran, true);
    assert.equal(q.state, "rejected");
    assert.equal(q.value, reason);
  });

  test("finally: a throw or a rejection replaces the outcome", async () => {
    const boom = new Error("boom");
    const thrown = MyPromise.resolve(1).finally(() => {
      throw boom;
    });
    const rejected = MyPromise.reject(new Error("old")).finally(() => MyPromise.reject(boom));
    await flush();
    assert.equal(thrown.value, boom);
    assert.equal(rejected.value, boom);
  });

  test("finally waits for a returned promise", async () => {
    const log = [];
    let release;
    const gate = new MyPromise((resolve) => {
      release = resolve;
    });
    MyPromise.resolve("v")
      .finally(() => gate)
      .then((v) => log.push("after " + v));
    await flush();
    assert.deepEqual(log, []);
    release();
    await flush();
    assert.deepEqual(log, ["after v"]);
  });

  test("all collects values in input order", async () => {
    let slow;
    const late = new MyPromise((resolve) => {
      slow = resolve;
    });
    const q = MyPromise.all([late, 2, MyPromise.resolve(3), { then: (ok) => ok(4) }]);
    await flush();
    assert.equal(q.state, "pending");
    slow(1);
    await flush();
    assert.deepEqual(q.value, [1, 2, 3, 4]);
  });

  test("all rejects with the first rejection", async () => {
    const first = new Error("first");
    const q = MyPromise.all([MyPromise.resolve(1), MyPromise.reject(first), MyPromise.reject(new Error("second"))]);
    await flush();
    assert.equal(q.state, "rejected");
    assert.equal(q.value, first);
  });

  test("all of nothing resolves to an empty array", async () => {
    const q = MyPromise.all([]);
    await flush();
    assert.deepEqual(q.value, []);
  });

  test("works with await and native Promise.all", async () => {
    assert.equal(await new MyPromise((resolve) => resolve(3)), 3);
    assert.deepEqual(await Promise.all([MyPromise.resolve("a"), "b"]), ["a", "b"]);
    await assert.rejects(Promise.resolve().then(() => MyPromise.reject(new Error("rejected"))), /rejected/);
  });
});`,
          hints: [
            "`catch(f)` is `this.then(undefined, f)`. `MyPromise.resolve(x)` returns `x` when it is already a `MyPromise`, otherwise `new MyPromise((resolve) => resolve(x))`.",
            "`finally(fn)`: on fulfil, `MyPromise.resolve(fn()).then(() => value)`; on reject, `MyPromise.resolve(fn()).then(() => { throw reason; })`.",
            "In `all`, copy the iterable into an array, keep a `remaining` counter and a pre-sized results array, and store each value at its own index.",
          ],
          solution: `const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

export class MyPromise {
  #state = PENDING;
  #value = undefined;
  #reactions = [];

  constructor(executor) {
    let locked = false;
    const resolve = (value) => {
      if (locked) return;
      locked = true;
      this.#resolveWith(value);
    };
    const reject = (reason) => {
      if (locked) return;
      locked = true;
      this.#settle(REJECTED, reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  get state() {
    return this.#state;
  }

  get value() {
    return this.#value;
  }

  #settle(state, value) {
    if (this.#state !== PENDING) return;
    this.#state = state;
    this.#value = value;
    for (const reaction of this.#reactions.splice(0)) reaction();
  }

  #resolveWith(x) {
    if (x === this) {
      this.#settle(REJECTED, new TypeError("Chaining cycle detected for promise"));
      return;
    }
    if (x === null || (typeof x !== "object" && typeof x !== "function")) {
      this.#settle(FULFILLED, x);
      return;
    }
    let then;
    try {
      then = x.then;
    } catch (error) {
      this.#settle(REJECTED, error);
      return;
    }
    if (typeof then !== "function") {
      this.#settle(FULFILLED, x);
      return;
    }
    // Native promises also start adopting in a separate microtask.
    queueMicrotask(() => {
      let called = false;
      const once = (fn) => (arg) => {
        if (called) return;
        called = true;
        fn(arg);
      };
      try {
        then.call(
          x,
          once((y) => this.#resolveWith(y)),
          once((reason) => this.#settle(REJECTED, reason))
        );
      } catch (error) {
        once((reason) => this.#settle(REJECTED, reason))(error);
      }
    });
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const run = () => {
        const fulfilled = this.#state === FULFILLED;
        const handler = fulfilled ? onFulfilled : onRejected;
        if (typeof handler !== "function") {
          (fulfilled ? resolve : reject)(this.#value);
          return;
        }
        try {
          resolve(handler(this.#value));
        } catch (error) {
          reject(error);
        }
      };
      const schedule = () => queueMicrotask(run);
      if (this.#state === PENDING) this.#reactions.push(schedule);
      else schedule();
    });
  }

  catch(onRejected) {
    return this.then(undefined, onRejected);
  }

  finally(onFinally) {
    if (typeof onFinally !== "function") return this.then(onFinally, onFinally);
    return this.then(
      (value) => MyPromise.resolve(onFinally()).then(() => value),
      (reason) =>
        MyPromise.resolve(onFinally()).then(() => {
          throw reason;
        })
    );
  }

  static resolve(value) {
    return value instanceof MyPromise ? value : new MyPromise((resolve) => resolve(value));
  }

  static reject(reason) {
    return new MyPromise((_, reject) => reject(reason));
  }

  static all(iterable) {
    return new MyPromise((resolve, reject) => {
      const items = [...iterable];
      const results = new Array(items.length);
      let remaining = items.length;
      if (remaining === 0) {
        resolve(results);
        return;
      }
      items.forEach((item, index) => {
        MyPromise.resolve(item).then((value) => {
          results[index] = value;
          remaining -= 1;
          if (remaining === 0) resolve(results);
        }, reject);
      });
    });
  }
}`,
          explain: "`finally` is two `then` calls so that the callback's own promise delays the chain, while the original value or reason is re-emitted afterwards. `all` shows why `index` matters: completion order is arbitrary, input order is the contract. Because `MyPromise` has a `then` method it is a thenable, so `await` and native combinators adopt it through exactly the procedure you built in step 3.",
        },
      ],
      interview: [
        {
          q: "Why must `then` callbacks run asynchronously even when the promise is already resolved?",
          a: "So a function has one timing behaviour: callers can rely on the code after `then(...)` running before the callback. If settled promises called back synchronously and pending ones asynchronously, you could observe half-initialised state depending on timing (\"releasing Zalgo\"). The spec fixes this by always going through the microtask queue.",
        },
        {
          q: "Why does `return promise` inside a `then` take more ticks than `return value`, and is `return await promise` different?",
          a: "Resolving with a thenable schedules a job that calls `promise.then(...)`, then that reaction runs in another tick, then the outer promise settles and its own reactions run in a third. A plain value settles in the same tick. Inside an `async` function, `return await p` waits for `p` before returning, so the outer promise resolves with a plain value and avoids the adoption job; the extra ticks rarely matter, but they do show up in ordering puzzles.",
        },
        {
          q: "What does `finally` do to the result, and what are the pitfalls?",
          a: "The callback receives no arguments and cannot change the value or reason, but if it throws or returns a rejected promise, that new rejection replaces the outcome. It also waits for a returned promise before passing the original outcome on. Pitfall: using `then(cleanup, cleanup)` instead swallows rejections and passes the wrong arguments.",
        },
      ],
    },
    {
      id: "async-iterators",
      title: "Async iterators & generators",
      summary: "Symbol.asyncIterator, async generators, for await, stream pipelines, merging, cancellation and channels.",
      minutes: 55,
      theory: [
        {
          type: "p",
          text: "An **async iterable** is an object with a `[Symbol.asyncIterator]()` method returning an **async iterator**: an object whose `next()` returns a promise of `{ value, done }`. `for await (const x of iterable)` calls `next()`, awaits the result, runs the loop body and repeats. Because the consumer asks for the next item only when it is ready, async iteration is naturally **pull-based**, which is what makes it backpressure friendly.",
        },
        {
          type: "code",
          label: "The protocol",
          code: `const iterable = {
  [Symbol.asyncIterator]() {
    let i = 0;
    return {
      next: async () => (i < 3 ? { value: i++, done: false } : { value: undefined, done: true }),
      return: async () => ({ value: undefined, done: true }), // optional cleanup hook
    };
  },
};
for await (const x of iterable) console.log(x);`,
        },
        {
          type: "h",
          text: "Async generators",
        },
        {
          type: "p",
          text: "`async function*` writes the iterator for you. `await` and `yield` can be mixed freely, a `yield` pauses the generator until the consumer calls `next()` again, and `try/finally` around the loop is where you release resources. Calls to `next()` are **queued**: a second `next()` made before the first settles waits its turn.",
        },
        {
          type: "list",
          items: [
            "`for await` over a sync iterable of promises also works: each item is awaited.",
            "`break`, `return` or a `throw` inside a `for await` calls the iterator's `return()`. For a generator that runs its `finally` blocks. This is the standard cancellation mechanism.",
            "`return()` on an async generator that is in the middle of an `await` is **queued behind** that pending `next()`. It cannot interrupt a promise that never settles.",
            "An error thrown by `next()` ends the loop; `return()` is **not** called, because the iterator has already failed.",
          ],
        },
        {
          type: "h",
          text: "Streams are async iterables",
        },
        {
          type: "p",
          text: "Every `Readable` implements `Symbol.asyncIterator`, so `for await (const chunk of readable)` replaces `data`/`end`/`error` listeners, reads one chunk at a time and applies backpressure for you. `Readable.from(iterable)` goes the other way. `stream/promises.pipeline` accepts async generator functions as transform stages and handles errors and destruction across the whole chain.",
        },
        {
          type: "code",
          label: "A pipeline built from async generators",
          code: `import { pipeline } from "node:stream/promises";
import { createReadStream } from "node:fs";

await pipeline(
  createReadStream("big.log", "utf8"),
  async function* (chunks) {            // transform stage
    for await (const chunk of chunks) yield chunk.toUpperCase();
  },
  async function (chunks) {             // final sink
    for await (const chunk of chunks) process.stdout.write(chunk);
  }
);`,
        },
        {
          type: "tip",
          text: "Operators such as `map`, `filter` and `take` over async iterables are three-line async generators. Because they pull lazily, `take(source, 3)` reads exactly three items and then triggers `source`'s cleanup. Node also ships these as experimental `Readable.prototype.map/filter/take`, but writing them yourself is the interview question.",
        },
        {
          type: "h",
          text: "Merging, channels and cancellation",
        },
        {
          type: "list",
          items: [
            "**Merge**: call `next()` on every source, `Promise.race` the pending results and re-arm only the source that answered. Close every source in a `finally`.",
            "**Channel / async queue**: producers `push`, consumers `await next()`. It bridges push-based sources (events, sockets) to `for await`. Cap the buffer and make `push` return a promise to give producers backpressure.",
            "**AbortSignal**: pass `{ signal }` to APIs such as `events.on`, `events.once`, `fs/promises`, `fetch` and `timers/promises`. For your own iterators, race `next()` against an abort promise and remove the listener afterwards.",
          ],
        },
        {
          type: "warn",
          text: "`Promise.race` does **not** cancel the losing `next()` calls; they stay pending and will still deliver their items. Re-arm only the source that answered. Calling `next()` again on a source that already has a request in flight merely queues a second request and breaks your one-at-a-time bookkeeping.",
        },
        {
          type: "tip",
          text: "`events.on(emitter, \"data\", { signal })` returns an async iterator of event argument arrays and ends when the signal aborts. It is the built-in way to turn an `EventEmitter` into a `for await` loop. It buffers unboundedly, so add your own limits for hot emitters.",
        },
      ],
      example: {
        title: "A hand-written async iterator, an async generator and a stream",
        code: `import { Readable } from "node:stream";

class Countdown {
  constructor(from) {
    this.from = from;
  }
  [Symbol.asyncIterator]() {
    let current = this.from;
    return {
      next: async () => (current > 0 ? { value: current--, done: false } : { value: undefined, done: true }),
      return: async () => {
        console.log("countdown closed early");
        return { value: undefined, done: true };
      },
    };
  }
}

async function* squares(limit) {
  try {
    for (let n = 1; n <= limit; n += 1) {
      await null; // pretend to wait for I/O
      yield n * n;
    }
  } finally {
    console.log("squares cleanup");
  }
}

for await (const n of new Countdown(3)) console.log("countdown", n);

for await (const n of new Countdown(10)) {
  console.log("countdown", n);
  if (n === 9) break; // calls return()
}

for await (const square of squares(10)) {
  console.log("square", square);
  if (square >= 9) break; // runs the finally block
}

const chunks = [];
for await (const chunk of Readable.from(["a", "b", "c"])) chunks.push(chunk);
console.log(JSON.stringify(chunks));`,
        notes: [
          "Finishing normally does not call `return()`; only leaving the loop early does. Both generators and hand-written iterators get the cleanup call.",
          "`Readable.from` turns any iterable into a stream, and the stream is itself iterated with `for await`.",
        ],
        output: `countdown 3
countdown 2
countdown 1
countdown 10
countdown 9
countdown closed early
square 1
square 4
square 9
squares cleanup
["a","b","c"]`,
      },
      challenges: [
        {
          id: "async-operators",
          title: "map, filter and take",
          task: "Export three async generator operators from `main.js`: `map(source, fn)` (fn may be async and receives `(item, index)`), `filter(source, predicate)` and `take(source, n)`. They must be lazy, `take` must not pull more than `n` items, and ending early must close the upstream so its `finally` runs. They must also work on a `Readable` stream.",
          check: "test",
          starter: `export async function* map(source, transform) {
  throw new Error("TODO");
}

export async function* filter(source, predicate) {
  throw new Error("TODO");
}

export async function* take(source, count) {
  throw new Error("TODO");
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { map, filter, take } from "./main.js";

async function collect(iterable) {
  const items = [];
  for await (const item of iterable) items.push(item);
  return items;
}

// An upstream that records how many items were pulled and whether it was closed.
function tracked(items) {
  const state = { pulled: 0, closed: false };
  async function* generate() {
    try {
      for (const item of items) {
        state.pulled += 1;
        yield item;
      }
    } finally {
      state.closed = true;
    }
  }
  return { source: generate(), state };
}

describe("map, filter, take", () => {
  test("map transforms with an async function and receives the index", async () => {
    const { source } = tracked([10, 20, 30]);
    const result = await collect(map(source, async (value, index) => value + index));
    assert.deepEqual(result, [10, 21, 32]);
  });

  test("filter keeps matching items", async () => {
    const { source } = tracked([1, 2, 3, 4, 5, 6]);
    assert.deepEqual(await collect(filter(source, (n) => n % 2 === 0)), [2, 4, 6]);
  });

  test("take stops after n items without pulling an extra one", async () => {
    const { source, state } = tracked([1, 2, 3, 4, 5]);
    assert.deepEqual(await collect(take(source, 2)), [1, 2]);
    assert.equal(state.pulled, 2);
  });

  test("take closes the upstream so its finally block runs", async () => {
    const { source, state } = tracked([1, 2, 3, 4, 5]);
    await collect(take(source, 3));
    assert.equal(state.closed, true);
  });

  test("take(0) pulls nothing", async () => {
    const { source, state } = tracked([1, 2, 3]);
    assert.deepEqual(await collect(take(source, 0)), []);
    assert.equal(state.pulled, 0);
  });

  test("operators are lazy and compose into a pipeline", async () => {
    const { source, state } = tracked([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const pipeline = take(map(filter(source, (n) => n % 2 === 1), (n) => n * n), 3);
    assert.equal(state.pulled, 0, "nothing runs until someone iterates");
    assert.deepEqual(await collect(pipeline), [1, 9, 25]);
    assert.equal(state.pulled, 5);
    assert.equal(state.closed, true);
  });

  test("a consumer that breaks early closes the whole chain", async () => {
    const { source, state } = tracked([1, 2, 3, 4]);
    for await (const value of map(source, (n) => n * 2)) {
      if (value >= 4) break;
    }
    assert.equal(state.closed, true);
    assert.equal(state.pulled, 2);
  });

  test("works on a Readable stream, which is an async iterable", async () => {
    const stream = Readable.from(["a", "bb", "ccc", "dddd"]);
    const result = await collect(take(filter(stream, (text) => text.length > 1), 2));
    assert.deepEqual(result, ["bb", "ccc"]);
  });
});`,
          hints: [
            "Each operator is a `for await (const item of source)` loop with a `yield` inside it. Keep an index counter next to the loop.",
            "In `take`, `return` out of the loop as soon as `count` items have been yielded. Leaving a `for await` calls `source.return()` for you.",
            "Handle `count <= 0` before touching the source, otherwise you pull an item that nobody asked for.",
          ],
          solution: `export async function* map(source, transform) {
  let index = 0;
  for await (const item of source) {
    yield await transform(item, index);
    index += 1;
  }
}

export async function* filter(source, predicate) {
  let index = 0;
  for await (const item of source) {
    if (await predicate(item, index)) yield item;
    index += 1;
  }
}

export async function* take(source, count) {
  if (count <= 0) return;
  let taken = 0;
  for await (const item of source) {
    yield item;
    taken += 1;
    if (taken >= count) return; // leaving a for-await calls source.return()
  }
}`,
          explain: "Generators do nothing until iterated, which gives you laziness for free, and `for await` inside a generator forwards cleanup: when the outer consumer breaks, the generator is `return()`ed at its `yield`, the inner `for await` exits and calls the upstream `return()`. `take` yields first and only then counts, so it never asks upstream for an item beyond the nth.",
        },
        {
          id: "merge-iterables",
          title: "Merge async iterables",
          task: "Export `merge(...sources)`: an async generator that yields values from all sources as they arrive (arrival order, not source order) and finishes when every source is done. Each source must have at most one pending `next()` at a time. When the consumer stops early or any source throws, all sources must be closed via `return()`, and the error must propagate.",
          check: "test",
          starter: `export async function* merge(...sources) {
  throw new Error("TODO");
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { merge } from "./main.js";

const rounds = async (count) => {
  for (let i = 0; i < count; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

// spec: [[roundsToWait, value], ...]; "log" receives an entry when the source is closed.
async function* timed(name, spec, log) {
  try {
    for (const [wait, value] of spec) {
      await rounds(wait);
      if (value instanceof Error) throw value;
      yield value;
    }
  } finally {
    log.push(name + " closed");
  }
}

async function collect(iterable) {
  const items = [];
  for await (const item of iterable) items.push(item);
  return items;
}

describe("merge", () => {
  test("emits values in arrival order, not source order", async () => {
    const log = [];
    const a = timed("a", [[1, "a1"], [5, "a2"]], log);
    const b = timed("b", [[3, "b1"], [5, "b2"]], log);
    assert.deepEqual(await collect(merge(a, b)), ["a1", "b1", "a2", "b2"]);
  });

  test("finishes when every source is done", async () => {
    const log = [];
    const slow = timed("slow", [[8, "s"]], log);
    const fast = timed("fast", [[1, "f1"], [1, "f2"]], log);
    assert.deepEqual(await collect(merge(slow, fast)), ["f1", "f2", "s"]);
  });

  test("merging nothing, or only empty sources, ends immediately", async () => {
    assert.deepEqual(await collect(merge()), []);
    assert.deepEqual(await collect(merge(timed("e", [], []), timed("f", [], []))), []);
  });

  test("accepts arrays of async iterables of different kinds", async () => {
    const log = [];
    async function* instant() {
      yield "x";
    }
    const result = await collect(merge(instant(), timed("t", [[2, "y"]], log)));
    assert.deepEqual(result, ["x", "y"]);
  });

  test("breaking out closes every source", async () => {
    const log = [];
    const a = timed("a", [[1, "a1"], [1, "a2"], [1, "a3"]], log);
    const b = timed("b", [[2, "b1"], [2, "b2"]], log);
    for await (const value of merge(a, b)) {
      if (value === "a1") break;
    }
    assert.deepEqual(log.slice().sort(), ["a closed", "b closed"]);
  });

  test("an error in one source rejects the merge and closes the others", async () => {
    const log = [];
    const boom = new Error("boom");
    const good = timed("good", [[1, "g1"], [20, "g2"]], log);
    const bad = timed("bad", [[3, boom]], log);
    await assert.rejects(collect(merge(good, bad)), boom);
    assert.ok(log.includes("good closed"));
    assert.ok(log.includes("bad closed"));
  });
});`,
          hints: [
            "Get an iterator from every source and start one `next()` on each. Store the pending promises in a `Map` keyed by index, and make each promise resolve to `{ index, result }` so you know who answered.",
            "Loop while the map is non-empty: `const { index, result } = await Promise.race(pending.values())`. If `result.done`, drop that source; otherwise yield the value and call `next()` on that same source again.",
            "Put the loop in `try { } finally { await Promise.allSettled(iterators.map((it) => it.return?.())) }`.",
          ],
          solution: `export async function* merge(...sources) {
  const iterators = sources.map((source) => source[Symbol.asyncIterator]());
  const pending = new Map(); // index -> promise of { index, result }

  const pull = (index) => {
    pending.set(
      index,
      iterators[index].next().then((result) => ({ index, result }))
    );
  };
  iterators.forEach((_, index) => pull(index));

  try {
    while (pending.size > 0) {
      const { index, result } = await Promise.race(pending.values());
      if (result.done) {
        pending.delete(index);
        continue;
      }
      pending.delete(index);
      yield result.value;
      pull(index); // only ask for more once the consumer asked for more
    }
  } finally {
    await Promise.allSettled(iterators.map((iterator) => iterator.return?.()));
  }
}`,
          explain: "The `Map` holds one in-flight `next()` per source, so `Promise.race` always answers with the earliest arrival. Re-arming only after the `yield` means a slow consumer slows every source down (backpressure) instead of letting results pile up. The `finally` handles both early exit and failure; `allSettled` makes sure one source failing to close does not prevent closing the others.",
        },
        {
          id: "async-channel",
          title: "An async channel with backpressure",
          task: "Export `class Channel` with `push(value)`, `next()`, `close()`, a `size` getter (buffered items) and `[Symbol.asyncIterator]`. `next()` waits when empty; `close()` lets consumers drain the buffer then end, and ends waiting consumers; `push` after close throws `Error(\"channel closed\")`. `new Channel({ highWaterMark })` makes `push` return a promise that stays pending while the buffer holds `highWaterMark` or more items, and resolves once consumers drain it below the mark. Breaking out of a `for await` over the channel must close it.",
          check: "test",
          starter: `export class Channel {
  constructor({ highWaterMark = Infinity } = {}) {
    // TODO
  }

  get size() {
    return 0;
  }

  push(value) {
    throw new Error("TODO");
  }

  next() {
    throw new Error("TODO");
  }

  close() {
    throw new Error("TODO");
  }

  async return() {
    throw new Error("TODO");
  }

  [Symbol.asyncIterator]() {
    return this;
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { Channel } from "./main.js";

const settled = (promise) =>
  Promise.race([promise.then(() => true), new Promise((resolve) => setImmediate(() => resolve(false)))]);

describe("Channel", () => {
  test("values come out in the order they went in", async () => {
    const channel = new Channel();
    channel.push("a");
    channel.push("b");
    assert.deepEqual(await channel.next(), { value: "a", done: false });
    assert.deepEqual(await channel.next(), { value: "b", done: false });
  });

  test("next() waits when the channel is empty", async () => {
    const channel = new Channel();
    const waiting = channel.next();
    assert.equal(await settled(waiting), false);
    channel.push("late");
    assert.deepEqual(await waiting, { value: "late", done: false });
  });

  test("several waiting consumers are served in order", async () => {
    const channel = new Channel();
    const first = channel.next();
    const second = channel.next();
    channel.push(1);
    channel.push(2);
    assert.equal((await first).value, 1);
    assert.equal((await second).value, 2);
  });

  test("close() lets the consumer drain the buffer, then ends", async () => {
    const channel = new Channel();
    channel.push("x");
    channel.close();
    assert.deepEqual(await channel.next(), { value: "x", done: false });
    assert.deepEqual(await channel.next(), { value: undefined, done: true });
    assert.deepEqual(await channel.next(), { value: undefined, done: true });
  });

  test("close() ends consumers that are already waiting", async () => {
    const channel = new Channel();
    const waiting = channel.next();
    channel.close();
    assert.deepEqual(await waiting, { value: undefined, done: true });
  });

  test("push after close throws", () => {
    const channel = new Channel();
    channel.close();
    assert.throws(() => channel.push(1), /closed/);
  });

  test("is an async iterable", async () => {
    const channel = new Channel();
    setImmediate(() => {
      channel.push(1);
      channel.push(2);
      channel.push(3);
      channel.close();
    });
    const seen = [];
    for await (const value of channel) seen.push(value);
    assert.deepEqual(seen, [1, 2, 3]);
  });

  test("breaking out of the loop closes the channel", async () => {
    const channel = new Channel();
    channel.push(1);
    channel.push(2);
    for await (const value of channel) {
      if (value === 1) break;
    }
    assert.throws(() => channel.push(3), /closed/);
  });

  test("push() returns a promise that applies backpressure at highWaterMark", async () => {
    const channel = new Channel({ highWaterMark: 2 });
    const a = channel.push("a");
    const b = channel.push("b");
    const c = channel.push("c");
    assert.equal(await settled(a), true, "room for the first item");
    assert.equal(await settled(b), false, "buffer is full");
    assert.equal(await settled(c), false);
    assert.equal(channel.size, 3);

    await channel.next();
    assert.equal(await settled(b), false, "still not below the mark");
    await channel.next();
    assert.equal(await settled(b), true, "drained below the mark");
    assert.equal(await settled(c), true);
  });

  test("a push that goes straight to a waiting consumer never blocks", async () => {
    const channel = new Channel({ highWaterMark: 1 });
    const waiting = channel.next();
    assert.equal(await settled(channel.push("direct")), true);
    assert.equal((await waiting).value, "direct");
    assert.equal(channel.size, 0);
  });
});`,
          hints: [
            "Keep three queues: buffered `values`, waiting consumers (the resolve functions of pending `next()` calls) and blocked producers (the resolve functions of pending `push()` calls).",
            "`push`: if a consumer is waiting, hand the value straight to it. Otherwise buffer it, and return `Promise.resolve()` only while `buffer.length < highWaterMark`.",
            "`next`: shift from the buffer, then release blocked producers if the buffer dropped below the mark. If empty and closed, return `done: true`; if empty and open, park the resolver. `return()` should close and clear the buffer.",
          ],
          solution: `export class Channel {
  #buffer = [];
  #takers = []; // resolvers of next() calls waiting for a value
  #pushers = []; // resolvers of push() calls waiting for room
  #closed = false;
  #highWaterMark;

  constructor({ highWaterMark = Infinity } = {}) {
    this.#highWaterMark = highWaterMark;
  }

  get size() {
    return this.#buffer.length;
  }

  push(value) {
    if (this.#closed) throw new Error("channel closed");
    const taker = this.#takers.shift();
    if (taker) {
      taker({ value, done: false });
      return Promise.resolve();
    }
    this.#buffer.push(value);
    if (this.#buffer.length < this.#highWaterMark) return Promise.resolve();
    return new Promise((resolve) => this.#pushers.push(resolve));
  }

  next() {
    if (this.#buffer.length > 0) {
      const value = this.#buffer.shift();
      if (this.#buffer.length < this.#highWaterMark) this.#releasePushers();
      return Promise.resolve({ value, done: false });
    }
    if (this.#closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.#takers.push(resolve));
  }

  close() {
    this.#closed = true;
    for (const taker of this.#takers.splice(0)) taker({ value: undefined, done: true });
    this.#releasePushers();
  }

  async return() {
    this.close();
    this.#buffer.length = 0;
    return { value: undefined, done: true };
  }

  [Symbol.asyncIterator]() {
    return this;
  }

  #releasePushers() {
    for (const release of this.#pushers.splice(0)) release();
  }
}`,
          explain: "A channel is two queues facing each other: whichever side arrives first parks, and the other side hands over directly. The returned promise from `push` is the entire backpressure API: a well-behaved producer does `await channel.push(x)` and is paused automatically while the consumer is slow. Implementing `return()` is what makes `break` in a `for await` release the producer instead of leaving it blocked forever.",
        },
        {
          id: "abortable-iteration",
          title: "Cancel an async iteration with AbortSignal",
          task: "Export `withAbort(source, signal)`, returning an async iterator over `source`. When `signal` aborts, a pending `next()` must reject **immediately** with `signal.reason`, even if the source is stuck forever, and the source's `return()` must be called (without awaiting it). An already-aborted signal must reject without calling the source at all. Exactly one `return()` on early exit, and always remove your `abort` listener when finished.",
          check: "test",
          starter: `export function withAbort(source, signal) {
  throw new Error("TODO");
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { withAbort } from "./main.js";

// A hand-written source so the test controls exactly what next() does.
function manualSource(values, { hangAfter = false } = {}) {
  const state = { nexts: 0, returns: 0 };
  const iterable = {
    [Symbol.asyncIterator]() {
      let index = 0;
      return {
        next() {
          state.nexts += 1;
          if (index < values.length) return Promise.resolve({ value: values[index++], done: false });
          if (hangAfter) return new Promise(() => {});
          return Promise.resolve({ value: undefined, done: true });
        },
        async return() {
          state.returns += 1;
          return { value: undefined, done: true };
        },
      };
    },
  };
  return { iterable, state };
}

const listeners = (signal) => getEventListeners(signal, "abort").length;

describe("withAbort", () => {
  test("passes values through and removes its listener when done", async () => {
    const controller = new AbortController();
    const { iterable } = manualSource([1, 2, 3]);
    const seen = [];
    for await (const value of withAbort(iterable, controller.signal)) seen.push(value);
    assert.deepEqual(seen, [1, 2, 3]);
    assert.equal(listeners(controller.signal), 0);
  });

  test("aborting rejects a pending next() immediately, even if the source is stuck", async () => {
    const controller = new AbortController();
    const { iterable, state } = manualSource([1], { hangAfter: true });
    const seen = [];
    setImmediate(() => controller.abort());
    await assert.rejects(
      (async () => {
        for await (const value of withAbort(iterable, controller.signal)) seen.push(value);
      })(),
      { name: "AbortError" }
    );
    assert.deepEqual(seen, [1]);
    assert.equal(state.returns, 1, "the source is told to clean up");
    assert.equal(listeners(controller.signal), 0);
  });

  test("rejects with the signal's custom reason", async () => {
    const controller = new AbortController();
    const { iterable } = manualSource([], { hangAfter: true });
    const iterator = withAbort(iterable, controller.signal)[Symbol.asyncIterator]();
    const pending = iterator.next();
    controller.abort(new Error("shutting down"));
    await assert.rejects(pending, /shutting down/);
  });

  test("an already-aborted signal never touches the source", async () => {
    const controller = new AbortController();
    controller.abort();
    const { iterable, state } = manualSource([1, 2]);
    const iterator = withAbort(iterable, controller.signal)[Symbol.asyncIterator]();
    await assert.rejects(iterator.next(), { name: "AbortError" });
    assert.equal(state.nexts, 0);
  });

  test("breaking out calls the source's return() exactly once", async () => {
    const controller = new AbortController();
    const { iterable, state } = manualSource([1, 2, 3]);
    for await (const value of withAbort(iterable, controller.signal)) {
      if (value === 2) break;
    }
    assert.equal(state.returns, 1);
    assert.equal(listeners(controller.signal), 0);
    controller.abort(); // too late to matter
    assert.equal(state.returns, 1);
  });

  test("after it has ended, next() keeps reporting done", async () => {
    const controller = new AbortController();
    const { iterable } = manualSource([1]);
    const iterator = withAbort(iterable, controller.signal)[Symbol.asyncIterator]();
    await iterator.next();
    assert.equal((await iterator.next()).done, true);
    assert.equal((await iterator.next()).done, true);
  });
});`,
          hints: [
            "Create a promise that rejects with `signal.reason` from an `abort` listener (`{ once: true }`), and `Promise.race([iterator.next(), thatPromise])` inside `next()`.",
            "Attach `.catch(() => {})` to the abort promise so an abort with nobody waiting does not become an unhandled rejection.",
            "Write a `finish()` helper that sets a `finished` flag and removes the listener. Call it on done, on error and in `return()`. Do not `await` the source's `return()` on the abort path: a stuck generator would never answer.",
          ],
          solution: `export function withAbort(source, signal) {
  const iterator = source[Symbol.asyncIterator]();
  let finished = false;
  let onAbort;

  const aborted = new Promise((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
  });
  aborted.catch(() => {}); // nobody may be waiting when it fires

  const finish = () => {
    finished = true;
    signal.removeEventListener("abort", onAbort);
  };

  return {
    async next() {
      if (finished) return { value: undefined, done: true };
      if (signal.aborted) {
        finish();
        iterator.return?.().catch(() => {});
        throw signal.reason;
      }
      try {
        const result = await Promise.race([iterator.next(), aborted]);
        if (result.done) finish();
        return result;
      } catch (error) {
        const wasFinished = finished;
        finish();
        // Do not await: a stuck source may never answer return().
        if (!wasFinished) iterator.return?.().catch(() => {});
        throw error;
      }
    },

    async return() {
      if (!finished) {
        finish();
        await iterator.return?.();
      }
      return { value: undefined, done: true };
    },

    [Symbol.asyncIterator]() {
      return this;
    },
  };
}`,
          explain: "Generators cannot be interrupted from outside while they await something, so cancellation has to be a race: the abort promise wins, the caller moves on, and `return()` is sent as a best-effort cleanup request. This is the same shape as `events.on(..., { signal })` and `timers/promises`. The listener bookkeeping matters in long-lived processes: every unremoved `abort` listener on a shared signal is a small leak (see the memory-leaks lesson).",
        },
      ],
      interview: [
        {
          q: "What happens when you `break` out of a `for await` loop, and what if the loop body throws?",
          a: "Both cases call the iterator's `return()` (if it has one) and await it before leaving the loop, so an async generator's `finally` blocks run and a `Readable` is destroyed. That is why cleanup belongs in `finally` or `return()`. If `next()` itself rejects, the iterator is considered broken and `return()` is not called.",
        },
        {
          q: "How does `for await` give you backpressure, and where does it break down?",
          a: "The consumer calls `next()` only after finishing the previous item, so a producer implemented as a generator or a stream is paused while the loop body is slow. It breaks down at push-based sources such as emitters and sockets: they keep producing whatever the consumer does, so an adapter (`events.on`, a channel) buffers without limit unless you add a high-water mark and make `push` return a promise or drop items on purpose.",
        },
        {
          q: "How do you cancel an async iteration that is blocked on an `await`?",
          a: "You cannot interrupt the generator itself. `return()` is queued behind the pending `next()`. Instead race `next()` against an abort promise from an `AbortSignal`, reject the consumer immediately, and ask the source to clean up without awaiting it. Better still, pass the signal down to the underlying I/O (`fetch`, `fs`, `events.on`) so the pending operation really stops.",
        },
      ],
    },
    {
      id: "concurrency-control",
      title: "Concurrency control",
      summary: "Promise pools, semaphores and mutexes, retry with backoff and jitter, single-flight and circuit breakers.",
      minutes: 60,
      theory: [
        {
          type: "p",
          text: "JavaScript runs your code on one thread, but I/O makes it **concurrent**: a thousand awaiting requests are all \"in flight\" at once. That is powerful and dangerous. `await Promise.all(items.map(fetchOne))` on 50,000 items opens 50,000 sockets at once and takes down the database or the API behind it. Senior engineers are expected to **bound** concurrency, **retry** sensibly and **protect** dependencies.",
        },
        {
          type: "h",
          text: "Bounded parallelism",
        },
        {
          type: "list",
          items: [
            "A **semaphore** holds N permits. `acquire()` takes one or waits in a FIFO queue; `release()` hands the permit to the next waiter. A **mutex** is a semaphore with one permit.",
            "A **promise pool** (`pLimit(n)`) is a semaphore that wraps a task: `limit(() => fetchOne(x))`. Tasks start in submission order, at most `n` run at once, and each caller gets its own result or error.",
            "To keep results in input order, map each item to `limit(...)` and `Promise.all` them. The array order is the input order even if completion order differs.",
            "Pick the limit from the **downstream**: connection-pool size, rate limits, file descriptors. Not from the number of CPU cores (this is I/O, not CPU).",
          ],
        },
        {
          type: "code",
          label: "A semaphore in a dozen lines",
          code: `class Semaphore {
  #permits; #waiters = [];
  constructor(permits) { this.#permits = permits; }
  async acquire() {
    if (this.#permits > 0) { this.#permits -= 1; return; }
    await new Promise((resolve) => this.#waiters.push(resolve));
  }
  release() {
    const next = this.#waiters.shift();
    if (next) next();          // hand the permit straight over
    else this.#permits += 1;
  }
  async run(fn) {
    await this.acquire();
    try { return await fn(); } finally { this.release(); }
  }
}`,
        },
        {
          type: "warn",
          text: "Always release in a `finally`. A permit lost to an exception shrinks the pool permanently and eventually everything deadlocks without any error message.",
        },
        {
          type: "h",
          text: "Races exist in single-threaded code",
        },
        {
          type: "p",
          text: "Between an `await` and the code after it, **anything** can run. A read-modify-write across an `await` (`const x = state.n; await save(); state.n = x + 1`) loses updates, exactly like a data race. A mutex around the critical section fixes it. Prefer making the operation atomic (a single SQL `UPDATE ... SET n = n + 1`) when the state lives in a database.",
        },
        {
          type: "h",
          text: "Retry with exponential backoff and jitter",
        },
        {
          type: "p",
          text: "Retrying immediately turns a short outage into a **retry storm**. Wait `min(maxDelay, base * factor^attempt)` between attempts. **Jitter** randomises the wait so that a thousand clients that failed together do not retry together: *full jitter* is `random() * ceiling`, *equal jitter* is `ceiling / 2 + random() * ceiling / 2`.",
        },
        {
          type: "list",
          items: [
            "Retry only **transient** errors (timeouts, 429, 503, connection resets), never validation errors or 4xx.",
            "Only retry **idempotent** operations, or send an idempotency key. A retried `POST /charge` can charge twice.",
            "Bound the total: a retry count and a maximum delay, ideally an overall deadline or an `AbortSignal`.",
            "Make time and randomness **injectable** (`sleep`, `random`) so tests are instant and exact.",
          ],
        },
        {
          type: "h",
          text: "Single-flight and circuit breakers",
        },
        {
          type: "p",
          text: "**Single-flight** (request coalescing) keeps a map of key to in-flight promise: concurrent callers for the same key share one execution. It stops a cache stampede, where a cache entry expires and 500 requests all hit the database for the same row. Delete the entry when the promise settles; do not cache failures.",
        },
        {
          type: "p",
          text: "A **circuit breaker** protects a failing dependency and your own latency. *Closed*: calls pass and failures are counted. After N consecutive failures it goes *open*: calls fail instantly without touching the dependency. After a cool-down it is *half-open*: **one** probe call decides whether to close or re-open it.",
        },
        {
          type: "tip",
          text: "Test time-dependent code without waiting: either inject the clock (`now`, `sleep`) or use `mock.timers.enable({ apis: [\"setTimeout\", \"Date\"] })` and `mock.timers.tick(ms)`. After each tick, `await` a `setImmediate` so promise callbacks run before you assert. Timers that you did not mock (`setImmediate`) keep working normally.",
        },
      ],
      example: {
        title: "Lost updates, and a semaphore that fixes them",
        code: `class Semaphore {
  #permits;
  #waiters = [];
  constructor(permits) {
    this.#permits = permits;
  }
  async acquire() {
    if (this.#permits > 0) {
      this.#permits -= 1;
      return;
    }
    await new Promise((resolve) => this.#waiters.push(resolve));
  }
  release() {
    const next = this.#waiters.shift();
    if (next) next();
    else this.#permits += 1;
  }
  async run(task) {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

// 1. read-modify-write across an await loses updates
let balance = 100;
const withdraw = async () => {
  const current = balance;
  await tick(); // anything can happen here
  balance = current - 10;
};
await Promise.all([withdraw(), withdraw(), withdraw()]);
console.log("unsafe balance:", balance);

// 2. a mutex (one permit) serialises the critical section
balance = 100;
const mutex = new Semaphore(1);
await Promise.all([0, 1, 2].map(() => mutex.run(withdraw)));
console.log("mutex balance:", balance);

// 3. a semaphore with two permits bounds parallelism
const pool = new Semaphore(2);
let running = 0;
let peak = 0;
await Promise.all(
  Array.from({ length: 6 }, () =>
    pool.run(async () => {
      running += 1;
      peak = Math.max(peak, running);
      await tick();
      running -= 1;
    })
  )
);
console.log("peak concurrency:", peak);`,
        notes: [
          "The unsafe version reads `balance` three times before any write, so all three subtract from 100.",
          "`run` releases in `finally`, so a throwing task cannot leak a permit.",
        ],
        output: `unsafe balance: 90
mutex balance: 70
peak concurrency: 2`,
      },
      challenges: [
        {
          id: "p-limit",
          title: "pLimit and mapLimit",
          task: "Export `pLimit(concurrency)`: it returns `limit(task, ...args)` which runs `task` when a slot is free and returns its promise. At most `concurrency` tasks run at once, queued tasks start FIFO, one failing task must not block the queue, and sync throws become rejections. `limit.activeCount` and `limit.pendingCount` expose the state; an invalid `concurrency` throws `TypeError`. Then export `mapLimit(items, concurrency, mapper)` built on it: results in input order, and **fail fast** (after the first error no new `mapper` call starts).",
          check: "test",
          starter: `export function pLimit(concurrency) {
  throw new Error("TODO");
}

export async function mapLimit(items, concurrency, mapper) {
  throw new Error("TODO");
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { pLimit, mapLimit } from "./main.js";

const tick = async (count = 1) => {
  for (let i = 0; i < count; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

// A task that stays "running" until the test releases it.
function gate() {
  let release;
  const promise = new Promise((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

describe("pLimit", () => {
  test("rejects an invalid concurrency", () => {
    assert.throws(() => pLimit(0), TypeError);
    assert.throws(() => pLimit(1.5), TypeError);
    assert.throws(() => pLimit("2"), TypeError);
  });

  test("runs at most N tasks at once and queues the rest in FIFO order", async () => {
    const limit = pLimit(2);
    const started = [];
    const gates = [gate(), gate(), gate(), gate()];
    const results = gates.map((g, i) =>
      limit(async () => {
        started.push(i);
        await g.promise;
        return "r" + i;
      })
    );
    await tick();
    assert.deepEqual(started, [0, 1]);
    assert.equal(limit.activeCount, 2);
    assert.equal(limit.pendingCount, 2);

    gates[1].release();
    await tick();
    assert.deepEqual(started, [0, 1, 2]);

    gates[0].release();
    gates[2].release();
    gates[3].release();
    assert.deepEqual(await Promise.all(results), ["r0", "r1", "r2", "r3"]);
    assert.equal(limit.activeCount, 0);
    assert.equal(limit.pendingCount, 0);
  });

  test("passes extra arguments through", async () => {
    const limit = pLimit(1);
    assert.equal(await limit((a, b) => a + b, 2, 3), 5);
  });

  test("a failing task rejects its own promise and frees its slot", async () => {
    const limit = pLimit(1);
    const boom = new Error("boom");
    const failing = limit(async () => {
      throw boom;
    });
    const after = limit(async () => "still runs");
    await assert.rejects(failing, boom);
    assert.equal(await after, "still runs");
    assert.equal(limit.activeCount, 0);
  });

  test("a synchronous throw is turned into a rejection", async () => {
    const limit = pLimit(1);
    await assert.rejects(
      limit(() => {
        throw new Error("sync");
      }),
      /sync/
    );
    assert.equal(await limit(() => "next"), "next");
  });
});

describe("mapLimit", () => {
  test("keeps result order while bounding parallelism", async () => {
    let inFlight = 0;
    let peak = 0;
    const items = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const results = await mapLimit(items, 3, async (item, index) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await tick(10 - index); // later items finish first
      inFlight -= 1;
      return item * 2;
    });
    assert.deepEqual(results, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
    assert.equal(peak, 3);
  });

  test("fails fast: after an error no new work is started", async () => {
    let calls = 0;
    const boom = new Error("boom");
    await assert.rejects(
      mapLimit([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 2, async (item) => {
        calls += 1;
        await tick();
        if (item === 2) throw boom;
        return item;
      }),
      boom
    );
    await tick(5);
    assert.equal(calls, 4, "items 0-3 started; 4..9 were skipped");
  });

  test("an empty input resolves to an empty array", async () => {
    assert.deepEqual(await mapLimit([], 2, async (x) => x), []);
  });
});`,
          hints: [
            "Keep a `queue` of start functions and an `active` counter. A `startNext()` helper starts the head of the queue only while `active < concurrency`.",
            "Run the task as `Promise.resolve().then(() => task(...args))` so sync throws become rejections, and in a `.finally` do `active -= 1; startNext();`.",
            "For fail-fast in `mapLimit`, set a `failed` flag in a catch block and let queued wrappers return early when it is set. Expose the counters with `Object.defineProperties(limit, { activeCount: { get } , ... })`.",
          ],
          solution: `export function pLimit(concurrency) {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new TypeError("concurrency must be a positive integer");
  }
  const queue = [];
  let active = 0;

  const startNext = () => {
    if (active >= concurrency || queue.length === 0) return;
    active += 1;
    const job = queue.shift();
    job();
  };

  const limit = (task, ...args) =>
    new Promise((resolve, reject) => {
      queue.push(() => {
        const finish = (settle) => (outcome) => {
          active -= 1; // free the slot before the caller's continuation runs
          startNext();
          settle(outcome);
        };
        Promise.resolve()
          .then(() => task(...args))
          .then(finish(resolve), finish(reject));
      });
      startNext();
    });

  Object.defineProperties(limit, {
    activeCount: { get: () => active },
    pendingCount: { get: () => queue.length },
  });
  return limit;
}

export async function mapLimit(items, concurrency, mapper) {
  const limit = pLimit(concurrency);
  let failed = false;
  return Promise.all(
    items.map((item, index) =>
      limit(async () => {
        if (failed) return undefined; // fail fast: skip work nobody will see
        try {
          return await mapper(item, index);
        } catch (error) {
          failed = true;
          throw error;
        }
      })
    )
  );
}`,
          explain: "The pool never starts work optimistically: every slot hand-over goes through `startNext`, so the invariant `active <= concurrency` is enforced in exactly one place. `mapLimit` uses `Promise.all`, which already keeps results in input order and rejects with the first error; the `failed` flag stops the queued tasks from doing wasted work after that rejection. The tasks that were already running are allowed to finish, which is the usual semantics.",
        },
        {
          id: "retry-backoff",
          title: "Retry with backoff and jitter",
          task: "Export `async retry(fn, options)`. It calls `fn(attempt)` (zero-based attempt number) and retries on failure up to `retries` times (default 3). Delay before retry number `attempt` is `ceiling = min(maxDelay, baseDelay * factor ** attempt)`; `jitter: \"none\"` waits `ceiling`, `\"full\"` waits `floor(random() * ceiling)`, `\"equal\"` waits `floor(ceiling / 2 + random() * ceiling / 2)`. Defaults: `baseDelay` 100, `factor` 2, `maxDelay` 30000, jitter `\"full\"`. `random`, `sleep(ms)` (default: a `setTimeout` promise) and `shouldRetry(error, attempt)` are injectable. After the last attempt, throw the last error.",
          check: "test",
          starter: `export async function retry(fn, options = {}) {
  throw new Error("TODO");
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { retry } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

// fails the first "failures" times, then succeeds
function flaky(failures, result = "ok") {
  const state = { calls: 0 };
  const fn = async (attempt) => {
    state.calls += 1;
    state.lastAttempt = attempt;
    if (state.calls <= failures) throw new Error("fail " + state.calls);
    return result;
  };
  return { fn, state };
}

function fakes() {
  const delays = [];
  return { delays, sleep: async (ms) => void delays.push(ms) };
}

describe("retry", () => {
  test("returns immediately when the first attempt works", async () => {
    const { fn, state } = flaky(0);
    const { delays, sleep } = fakes();
    assert.equal(await retry(fn, { sleep }), "ok");
    assert.equal(state.calls, 1);
    assert.deepEqual(delays, []);
  });

  test("passes the zero-based attempt number to fn", async () => {
    const { fn, state } = flaky(2);
    const { sleep } = fakes();
    await retry(fn, { sleep, jitter: "none" });
    assert.equal(state.lastAttempt, 2);
  });

  test("backs off exponentially (no jitter)", async () => {
    const { fn } = flaky(3);
    const { delays, sleep } = fakes();
    await retry(fn, { retries: 5, baseDelay: 100, factor: 2, jitter: "none", sleep });
    assert.deepEqual(delays, [100, 200, 400]);
  });

  test("caps the delay at maxDelay", async () => {
    const { fn } = flaky(5);
    const { delays, sleep } = fakes();
    await retry(fn, { retries: 5, baseDelay: 100, maxDelay: 300, jitter: "none", sleep });
    assert.deepEqual(delays, [100, 200, 300, 300, 300]);
  });

  test("full jitter picks between 0 and the ceiling using the injected random", async () => {
    const { fn } = flaky(3);
    const { delays, sleep } = fakes();
    const values = [0.5, 0, 0.99];
    await retry(fn, { retries: 3, baseDelay: 100, jitter: "full", random: () => values.shift(), sleep });
    assert.deepEqual(delays, [50, 0, 396]);
  });

  test("equal jitter keeps half the ceiling and randomises the rest", async () => {
    const { fn } = flaky(2);
    const { delays, sleep } = fakes();
    await retry(fn, { retries: 2, baseDelay: 100, jitter: "equal", random: () => 0.5, sleep });
    assert.deepEqual(delays, [75, 150]);
  });

  test("gives up after retries and throws the last error", async () => {
    const { fn, state } = flaky(Infinity);
    const { delays, sleep } = fakes();
    await assert.rejects(retry(fn, { retries: 2, baseDelay: 10, jitter: "none", sleep }), /fail 3/);
    assert.equal(state.calls, 3);
    assert.deepEqual(delays, [10, 20]);
  });

  test("shouldRetry can stop early", async () => {
    const { fn, state } = flaky(Infinity);
    const { delays, sleep } = fakes();
    await assert.rejects(retry(fn, { retries: 5, shouldRetry: () => false, sleep }), /fail 1/);
    assert.equal(state.calls, 1);
    assert.deepEqual(delays, []);
  });

  test("the default sleep uses setTimeout (checked with mock timers)", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { fn, state } = flaky(2);
    const promise = retry(fn, { baseDelay: 1000, jitter: "none" });
    await flush();
    assert.equal(state.calls, 1);
    t.mock.timers.tick(999);
    await flush();
    assert.equal(state.calls, 1, "still waiting");
    t.mock.timers.tick(1);
    await flush();
    assert.equal(state.calls, 2);
    t.mock.timers.tick(2000);
    await flush();
    assert.equal(state.calls, 3);
    assert.equal(await promise, "ok");
  });
});`,
          hints: [
            "Use a `for (let attempt = 0; ; attempt += 1)` loop with `try { return await fn(attempt); } catch (error) { ... }`.",
            "In the catch block, rethrow when `attempt >= retries` or `!shouldRetry(error, attempt)`; otherwise compute the delay and `await sleep(delay)`.",
            "Put the delay maths in its own small function with the three jitter modes. Default `sleep` is `(ms) => new Promise((resolve) => setTimeout(resolve, ms))`.",
          ],
          solution: `const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function computeDelay(attempt, { baseDelay, factor, maxDelay, jitter, random }) {
  const ceiling = Math.min(maxDelay, baseDelay * factor ** attempt);
  if (jitter === "full") return Math.floor(random() * ceiling);
  if (jitter === "equal") return Math.floor(ceiling / 2 + (random() * ceiling) / 2);
  return ceiling;
}

export async function retry(fn, options = {}) {
  const {
    retries = 3,
    baseDelay = 100,
    factor = 2,
    maxDelay = 30_000,
    jitter = "full",
    random = Math.random,
    sleep = defaultSleep,
    shouldRetry = () => true,
  } = options;

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      if (attempt >= retries || !shouldRetry(error, attempt)) throw error;
      await sleep(computeDelay(attempt, { baseDelay, factor, maxDelay, jitter, random }));
    }
  }
}`,
          explain: "Injecting `sleep` and `random` is what makes this testable: the unit tests record the requested delays and run in microseconds, and only one test exercises the real `setTimeout` through `mock.timers`. Note the attempt arithmetic: `retries: 3` means up to four calls in total (one try plus three retries), and the exponent uses the zero-based attempt so the first wait is exactly `baseDelay`.",
        },
        {
          id: "single-flight",
          title: "Single-flight request coalescing",
          task: "Export `singleFlight(fn, keyOf)`. It returns a function that behaves like `fn` but while a call for a key is in flight, further calls with the same key return **the same promise** instead of calling `fn` again. Once the promise settles (fulfilled or rejected) the key is forgotten, so nothing is cached. `keyOf(...args)` defaults to `JSON.stringify(args)`. A synchronous throw from `fn` must surface as a rejected promise.",
          check: "test",
          starter: `export function singleFlight(fn, keyOf = (...args) => JSON.stringify(args)) {
  throw new Error("TODO");
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { singleFlight } from "./main.js";

const tick = () => new Promise((resolve) => setImmediate(resolve));

function counted(result = (id) => "user-" + id) {
  const state = { calls: 0 };
  const fn = async (id) => {
    state.calls += 1;
    await tick();
    return result(id);
  };
  return { fn, state };
}

describe("singleFlight", () => {
  test("concurrent calls with the same key share one execution", async () => {
    const { fn, state } = counted();
    const load = singleFlight(fn);
    const results = await Promise.all([load(1), load(1), load(1)]);
    assert.deepEqual(results, ["user-1", "user-1", "user-1"]);
    assert.equal(state.calls, 1);
  });

  test("different keys run independently", async () => {
    const { fn, state } = counted();
    const load = singleFlight(fn);
    assert.deepEqual(await Promise.all([load(1), load(2), load(1)]), ["user-1", "user-2", "user-1"]);
    assert.equal(state.calls, 2);
  });

  test("results are not cached once the call has settled", async () => {
    const { fn, state } = counted();
    const load = singleFlight(fn);
    await load(1);
    await load(1);
    assert.equal(state.calls, 2);
  });

  test("a rejection is shared by waiters but not remembered", async () => {
    let calls = 0;
    const load = singleFlight(async () => {
      calls += 1;
      await tick();
      if (calls === 1) throw new Error("db down");
      return "recovered";
    });
    const [a, b] = await Promise.allSettled([load("k"), load("k")]);
    assert.equal(a.status, "rejected");
    assert.equal(b.status, "rejected");
    assert.equal(calls, 1);
    assert.equal(await load("k"), "recovered");
  });

  test("a synchronous throw becomes a rejected promise", async () => {
    const load = singleFlight(() => {
      throw new Error("sync");
    });
    await assert.rejects(load(), /sync/);
    await assert.rejects(load(), /sync/);
  });

  test("a custom key function decides what counts as the same request", async () => {
    const { fn, state } = counted();
    const load = singleFlight(fn, (id, options) => String(id));
    await Promise.all([load(7, { fresh: true }), load(7, { fresh: false })]);
    assert.equal(state.calls, 1);
  });

  test("the default key tells different arguments apart", async () => {
    const { fn, state } = counted();
    const load = singleFlight(fn);
    await Promise.all([load(1), load("1")]);
    assert.equal(state.calls, 2);
  });
});`,
          hints: [
            "Keep a `Map` from key to the in-flight promise. If the key is present, return that promise.",
            "Create the promise with `(async () => fn(...args))()` so a sync throw becomes a rejection and `fn` still starts synchronously.",
            "Remove the key from both handlers: `promise.then(forget, forget)`. That attaches a handler for rejections too, so cleanup itself never causes an unhandled rejection.",
          ],
          solution: `export function singleFlight(fn, keyOf = (...args) => JSON.stringify(args)) {
  const inFlight = new Map();

  return (...args) => {
    const key = keyOf(...args);
    const existing = inFlight.get(key);
    if (existing) return existing;

    const promise = (async () => fn(...args))();
    inFlight.set(key, promise);
    const forget = () => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
    };
    promise.then(forget, forget);
    return promise;
  };
}`,
          explain: "Sharing the promise object means every waiter sees the same fulfilment or the same failure, and exactly one execution happens. Deleting on settlement (not on success only) keeps failures from being cached, so the next call after an outage retries. The `inFlight.get(key) === promise` check guards against deleting a newer entry for the same key.",
        },
        {
          id: "circuit-breaker",
          title: "A circuit breaker with an injectable clock",
          task: "Export `CircuitOpenError` and `class CircuitBreaker(fn, { failureThreshold, resetTimeout, now })` with `async call(...args)` and a `state` getter returning `\"closed\"`, `\"open\"` or `\"half-open\"`. `failureThreshold` consecutive failures open the circuit; while open, `call` rejects with `CircuitOpenError` without invoking `fn`. After `resetTimeout` ms (measured with `now()`) the state is half-open and exactly **one** probe call is allowed (concurrent calls are rejected with `CircuitOpenError`). A successful probe closes the circuit and resets the count; a failed probe re-opens it for another full `resetTimeout`. A success in the closed state resets the failure count.",
          check: "test",
          starter: `export class CircuitOpenError extends Error {}

export class CircuitBreaker {
  constructor(fn, { failureThreshold = 5, resetTimeout = 30_000, now = Date.now } = {}) {
    // TODO
  }

  get state() {
    return "closed";
  }

  async call(...args) {
    throw new Error("TODO");
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { CircuitBreaker, CircuitOpenError } from "./main.js";

const tick = () => new Promise((resolve) => setImmediate(resolve));

function setup(options = {}) {
  const clock = { t: 0 };
  const state = { calls: 0, fail: false };
  const fn = async (value = "ok") => {
    state.calls += 1;
    if (state.fail) throw new Error("upstream down");
    return value;
  };
  const breaker = new CircuitBreaker(fn, {
    failureThreshold: 3,
    resetTimeout: 1000,
    now: () => clock.t,
    ...options,
  });
  return { breaker, clock, state };
}

async function failTimes(breaker, count) {
  for (let i = 0; i < count; i += 1) await assert.rejects(breaker.call(), /upstream down/);
}

describe("CircuitBreaker", () => {
  test("starts closed and forwards calls", async () => {
    const { breaker } = setup();
    assert.equal(breaker.state, "closed");
    assert.equal(await breaker.call("hello"), "hello");
  });

  test("opens after the failure threshold and then fails fast", async () => {
    const { breaker, state } = setup();
    state.fail = true;
    await failTimes(breaker, 3);
    assert.equal(breaker.state, "open");
    assert.equal(state.calls, 3);
    await assert.rejects(breaker.call(), CircuitOpenError);
    assert.equal(state.calls, 3, "no call reaches the upstream while open");
  });

  test("only consecutive failures count", async () => {
    const { breaker, state } = setup();
    state.fail = true;
    await failTimes(breaker, 2);
    state.fail = false;
    await breaker.call();
    state.fail = true;
    await failTimes(breaker, 2);
    assert.equal(breaker.state, "closed");
  });

  test("becomes half-open after resetTimeout and closes after a successful probe", async () => {
    const { breaker, clock, state } = setup();
    state.fail = true;
    await failTimes(breaker, 3);
    clock.t = 999;
    assert.equal(breaker.state, "open");
    clock.t = 1000;
    assert.equal(breaker.state, "half-open");
    state.fail = false;
    assert.equal(await breaker.call("probe"), "probe");
    assert.equal(breaker.state, "closed");
    state.fail = true;
    await failTimes(breaker, 2); // the failure counter started again from zero
    assert.equal(breaker.state, "closed");
  });

  test("a failed probe re-opens the circuit for a full timeout", async () => {
    const { breaker, clock, state } = setup();
    state.fail = true;
    await failTimes(breaker, 3);
    clock.t = 1000;
    await failTimes(breaker, 1); // the probe fails
    assert.equal(breaker.state, "open");
    clock.t = 1999;
    assert.equal(breaker.state, "open");
    clock.t = 2000;
    assert.equal(breaker.state, "half-open");
  });

  test("half-open lets exactly one probe through at a time", async () => {
    const { breaker, clock, state } = setup();
    state.fail = true;
    await failTimes(breaker, 3);
    clock.t = 1000;
    state.fail = false;
    const calls = state.calls;
    const probe = breaker.call("probe");
    await assert.rejects(breaker.call("second"), CircuitOpenError);
    assert.equal(await probe, "probe");
    assert.equal(state.calls, calls + 1);
    await tick();
    assert.equal(breaker.state, "closed");
  });

  test("a synchronous throw from the wrapped function counts as a failure", async () => {
    const breaker = new CircuitBreaker(
      () => {
        throw new Error("sync");
      },
      { failureThreshold: 1, resetTimeout: 10, now: () => 0 }
    );
    await assert.rejects(breaker.call(), /sync/);
    assert.equal(breaker.state, "open");
  });
});`,
          hints: [
            "Store `opened` (boolean), `openedAt` (a timestamp) and a `failures` counter. Compute `state` instead of storing it: closed if not opened; otherwise half-open when `now() - openedAt >= resetTimeout`, else open.",
            "At the start of `call`, read `state`. Reject when it is `open`; when it is `half-open`, reject if a probe is already running, otherwise mark `probing = true` and clear it in a `finally`.",
            "On success reset `failures` and `opened`. On failure increment `failures`; open (and record `openedAt = now()`) when the failed call was a half-open probe or the threshold is reached.",
          ],
          solution: `export class CircuitOpenError extends Error {
  constructor() {
    super("circuit open");
    this.name = "CircuitOpenError";
  }
}

export class CircuitBreaker {
  #fn;
  #failureThreshold;
  #resetTimeout;
  #now;
  #failures = 0;
  #opened = false;
  #openedAt = 0;
  #probing = false;

  constructor(fn, { failureThreshold = 5, resetTimeout = 30_000, now = Date.now } = {}) {
    this.#fn = fn;
    this.#failureThreshold = failureThreshold;
    this.#resetTimeout = resetTimeout;
    this.#now = now;
  }

  get state() {
    if (!this.#opened) return "closed";
    return this.#now() - this.#openedAt >= this.#resetTimeout ? "half-open" : "open";
  }

  async call(...args) {
    const state = this.state;
    if (state === "open") throw new CircuitOpenError();
    if (state === "half-open") {
      if (this.#probing) throw new CircuitOpenError();
      this.#probing = true;
    }
    try {
      const result = await this.#fn(...args);
      this.#failures = 0;
      this.#opened = false;
      return result;
    } catch (error) {
      this.#failures += 1;
      if (state === "half-open" || this.#failures >= this.#failureThreshold) {
        this.#opened = true;
        this.#openedAt = this.#now();
      }
      throw error;
    } finally {
      if (state === "half-open") this.#probing = false;
    }
  }
}`,
          explain: "Deriving `half-open` from the clock means no timer is needed, which makes the breaker trivial to test and safe to leave idle. The `probing` flag is the part people forget: without it, every request that arrives during half-open becomes a probe and the recovering service is hit by the full load again. Failing fast while open is what protects both the dependency and your own request latency.",
        },
      ],
      interview: [
        {
          q: "How would you process 100,000 items calling an API that allows 20 requests in flight?",
          a: "Use a bounded pool (`pLimit(20)` or a semaphore), not an unbounded `Promise.all`. Map each item to `limit(() => call(item))` and await them all (or stream results with an async generator to avoid holding 100,000 promises). Add retry with backoff and jitter for 429/503, honour `Retry-After`, and decide up front whether one failure should abort the batch (fail fast) or be collected (`Promise.allSettled`).",
        },
        {
          q: "Why add jitter to exponential backoff?",
          a: "Without it, all clients that failed at the same moment retry at the same moments (100 ms, 200 ms, 400 ms...), producing synchronised waves that keep the recovering service overloaded. Randomising the delay spreads the retries out. Full jitter gives the best spread; equal jitter keeps a minimum wait.",
        },
        {
          q: "What is the difference between single-flight, caching and a circuit breaker?",
          a: "Single-flight deduplicates *concurrent* identical requests and forgets the result when it settles. A cache remembers results across time and needs an invalidation policy. A circuit breaker does not care about identity; it counts failures of a whole dependency and fails fast to protect it and keep your latency bounded. Production systems often use all three: cache, then single-flight on a miss, then a breaker and retry around the call.",
        },
      ],
    },
    {
      id: "memory-leaks",
      title: "Memory & leaks",
      summary: "How garbage collection decides what lives, the classic leaks, weak references, bounded caches and cleanup patterns.",
      minutes: 55,
      theory: [
        {
          type: "p",
          text: "V8 does not free memory when you stop using something; it frees what is **unreachable**. Starting from the roots (global object, the current call stack, active timers, I/O handles and listeners registered with the runtime) the garbage collector marks everything it can reach by following references. Anything unmarked is reclaimed. A **memory leak** in JavaScript is therefore always the same bug: something you no longer need is still **reachable**.",
        },
        {
          type: "h",
          text: "How the collector works (enough for an interview)",
        },
        {
          type: "list",
          items: [
            "V8 is **generational**. New objects start in the small *young generation* and are collected often and cheaply (a *scavenge*). Survivors are promoted to the *old generation*, which is collected by a mark-sweep-compact cycle that is mostly incremental and concurrent.",
            "A leak shows up as a heap that **keeps growing between full GCs**: the sawtooth's baseline rises. Seeing RSS grow alone is not proof, because the allocator can hold on to freed memory.",
            "Buffers and typed arrays live **outside** the V8 heap (`external`/`arrayBuffers` in `process.memoryUsage()`), so a leak of `Buffer`s will not show up as heap growth.",
            "The heap has a limit (`--max-old-space-size`, in MB). Hitting it ends the process with `FATAL ERROR: ... JavaScript heap out of memory`.",
          ],
        },
        {
          type: "h",
          text: "The classic leaks",
        },
        {
          type: "list",
          items: [
            "**Unbounded caches and registries**: a module-level `Map`/object/array that only ever grows (`cache[userId] = ...`, request logs, memoization without eviction).",
            "**Listeners never removed**: `emitter.on(...)` in a per-request path, so the long-lived emitter retains every handler and everything the handler closes over. Node warns with `MaxListenersExceededWarning` at 11 listeners; never silence it with `setMaxListeners(0)` before understanding why.",
            "**Timers**: an active `setInterval` keeps its callback (and its closure) alive and keeps the process running. Clear it, or `unref()` it when it must not block exit.",
            "**Closures capturing too much**: V8 allocates **one context per scope** shared by all closures created in it, so a small callback can keep a huge sibling variable alive just because another closure in the same scope uses that variable.",
            "**Detached resources**: streams not destroyed after an error, `FileHandle`s and sockets not closed, promises that never settle holding their continuations, `AbortSignal` listeners that are never removed from a long-lived signal.",
          ],
        },
        {
          type: "code",
          label: "A closure that retains a big array",
          code: `function makeHandlers() {
  const huge = new Array(1e6).fill("x");          // retained by the shared context...
  const size = () => huge.length;                  // ...because THIS closure uses it
  const ping = () => "pong";                       // ping retains huge too
  return { size, ping };
}
const { ping } = makeHandlers(); // keep ping, and 1e6 strings stay alive
// Fix: copy what you need (const length = huge.length) so no closure references huge.`,
        },
        {
          type: "h",
          text: "Weak references",
        },
        {
          type: "list",
          items: [
            "`WeakMap` / `WeakSet`: keys must be objects and are held **weakly**; the entry vanishes when the key is collected. They are not iterable and have no `size`, precisely so that GC timing is unobservable. Use them to attach metadata to objects you do not own.",
            "`WeakRef` holds an object without keeping it alive: `ref.deref()` returns the object or `undefined`. Use it for optional caches of large derived data.",
            "`FinalizationRegistry` runs a callback after an object was collected. It is **best effort**: timing is unspecified and the callback may never run. Use it for cleanup of external resources as a safety net, never for program logic.",
          ],
        },
        {
          type: "warn",
          text: "Never write code whose correctness depends on a `WeakRef` still being alive or a finalizer having run. The collector's schedule differs between runs, versions and heap sizes, and the engine may keep a `WeakRef` target alive until the end of the current job. That is why this lesson's challenges check structure (counts, the data structure used), not collection.",
        },
        {
          type: "h",
          text: "Bounded caches, cleanup and diagnosis",
        },
        {
          type: "p",
          text: "Every cache needs a **bound** (max entries or max bytes) and usually an **expiry**. An LRU keeps recently used entries and evicts the stalest; a `Map` iterates in insertion order, so deleting and re-inserting a key on each hit gives you LRU in a few lines. To clean up several resources at once, tie them to one `AbortController` and register undo steps on its `signal`.",
        },
        {
          type: "code",
          label: "Finding a leak in a running process",
          code: `// 1. watch it: process.memoryUsage() -> { rss, heapTotal, heapUsed, external, arrayBuffers }
// 2. node --inspect app.js, open chrome://inspect, Memory tab:
//    take snapshot A, run the suspect workload N times, force GC, snapshot B, compare:
//    sort by "Objects allocated between A and B" and follow the retainers path to a root.
// 3. no DevTools in production: node --heapsnapshot-signal=SIGUSR2 app.js, or
//    require("node:v8").writeHeapSnapshot()  (blocks the loop and needs ~2x the heap in RAM)
// 4. node --trace-gc shows collections; node --expose-gc lets experiments call global.gc()`,
        },
        {
          type: "tip",
          text: "The three-snapshot technique: snapshot after warm-up, snapshot after N operations, snapshot after another N. Objects whose count grows by about N between the snapshots are your leak. Then read the **Retainers** panel: the path from the object up to a GC root tells you who to blame.",
        },
      ],
      example: {
        title: "Leaked listeners, cleanup, and a bounded cache",
        code: `import { EventEmitter } from "node:events";

const bus = new EventEmitter();

// A per-request subscription that is never removed leaks one listener per request.
function handleRequestLeaky(id) {
  bus.on("config", () => {});
}
for (let id = 0; id < 5; id += 1) handleRequestLeaky(id);
console.log("leaky listeners:", bus.listenerCount("config"));
bus.removeAllListeners("config");

// Tie the subscription to a lifetime and undo it explicitly.
function handleRequestClean(id) {
  const controller = new AbortController();
  const onConfig = () => {};
  bus.on("config", onConfig);
  controller.signal.addEventListener("abort", () => bus.off("config", onConfig), { once: true });
  return controller;
}
const requests = [0, 1, 2, 3, 4].map(handleRequestClean);
console.log("while requests run:", bus.listenerCount("config"));
for (const request of requests) request.abort();
console.log("after cleanup:", bus.listenerCount("config"));

// A Map keeps insertion order, so delete + set on every read gives an LRU.
const cache = new Map();
const MAX = 3;
function remember(key, value) {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size > MAX) cache.delete(cache.keys().next().value);
}
for (const key of ["a", "b", "c"]) remember(key, key.toUpperCase());
remember("a", "A again"); // "a" becomes the most recent
remember("d", "D");        // evicts the least recent: "b"
console.log(JSON.stringify([...cache.keys()]));

// WeakMap: metadata that disappears together with its object.
const metadata = new WeakMap();
const session = { user: "ada" };
metadata.set(session, { createdBy: "login" });
console.log(metadata.get(session).createdBy, typeof metadata.size, typeof metadata[Symbol.iterator]);`,
        notes: [
          "`EventEmitter` listeners are stored on the emitter, so a long-lived emitter keeps every handler (and its closure) reachable until you call `off`.",
          "A `WeakMap` has no `size` and cannot be iterated: either would reveal when the collector ran.",
        ],
        output: `leaky listeners: 5
while requests run: 5
after cleanup: 0
["c","a","d"]
login undefined undefined`,
      },
      challenges: [
        {
          id: "fix-dashboard-leaks",
          title: "Fix the leaking Dashboard",
          task: "`Dashboard.start(emitter)` subscribes to `tick` and `error` and starts a one-second refresh timer, but `stop()` does nothing, and calling `start()` twice registers everything twice. Fix it: `stop()` must remove exactly the listeners that `start()` added (other people's listeners stay), clear the timer, `start()` must be idempotent while running, and a start/stop cycle must be repeatable without accumulating anything.",
          check: "test",
          starter: `export class Dashboard {
  constructor(refresh) {
    this.refresh = refresh;
    this.lastTick = null;
    this.lastError = null;
  }

  start(emitter) {
    emitter.on("tick", (tick) => {
      this.lastTick = tick;
    });
    emitter.on("error", (error) => {
      this.lastError = error;
    });
    setInterval(() => this.refresh(), 1000);
  }

  stop() {
    // TODO: this forgets everything start() registered
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { Dashboard } from "./main.js";

describe("Dashboard lifecycle", () => {
  test("start() subscribes to tick and error", () => {
    const emitter = new EventEmitter();
    const dashboard = new Dashboard(() => {});
    dashboard.start(emitter);
    assert.equal(emitter.listenerCount("tick"), 1);
    assert.equal(emitter.listenerCount("error"), 1);
    emitter.emit("tick", 42);
    assert.equal(dashboard.lastTick, 42);
    dashboard.stop();
  });

  test("stop() removes exactly its own listeners", () => {
    const emitter = new EventEmitter();
    const foreign = () => {};
    emitter.on("tick", foreign);
    const dashboard = new Dashboard(() => {});
    dashboard.start(emitter);
    dashboard.stop();
    assert.equal(emitter.listenerCount("tick"), 1);
    assert.equal(emitter.listenerCount("error"), 0);
    assert.deepEqual(emitter.listeners("tick"), [foreign]);
  });

  test("stop() cancels the refresh timer", (t) => {
    t.mock.timers.enable({ apis: ["setInterval"] });
    let refreshes = 0;
    const dashboard = new Dashboard(() => {
      refreshes += 1;
    });
    dashboard.start(new EventEmitter());
    t.mock.timers.tick(3000);
    assert.equal(refreshes, 3);
    dashboard.stop();
    t.mock.timers.tick(5000);
    assert.equal(refreshes, 3, "no refreshes after stop");
  });

  test("calling start() twice does not register duplicates", () => {
    const emitter = new EventEmitter();
    const dashboard = new Dashboard(() => {});
    dashboard.start(emitter);
    dashboard.start(emitter);
    assert.equal(emitter.listenerCount("tick"), 1);
    dashboard.stop();
    assert.equal(emitter.listenerCount("tick"), 0);
  });

  test("it can be restarted after stop() without leaking", (t) => {
    t.mock.timers.enable({ apis: ["setInterval"] });
    const emitter = new EventEmitter();
    let refreshes = 0;
    const dashboard = new Dashboard(() => {
      refreshes += 1;
    });
    for (let i = 0; i < 20; i += 1) {
      dashboard.start(emitter);
      dashboard.stop();
    }
    assert.equal(emitter.listenerCount("tick"), 0);
    assert.equal(emitter.listenerCount("error"), 0);
    dashboard.start(emitter);
    t.mock.timers.tick(1000);
    assert.equal(refreshes, 1, "only one timer is alive");
    dashboard.stop();
  });
});`,
          hints: [
            "You cannot remove an anonymous arrow function you did not keep a reference to. Store the handlers (and the timer) so `stop()` can pass the same function to `emitter.off`.",
            "Make `start()` return early when it is already running; track that with a field that `stop()` resets.",
            "A neat way to keep all the undo steps in one place: an `AbortController` per run, with a single `abort` listener that calls `off` twice and `clearInterval`.",
          ],
          solution: `export class Dashboard {
  #controller = null;

  constructor(refresh) {
    this.refresh = refresh;
    this.lastTick = null;
    this.lastError = null;
  }

  start(emitter) {
    if (this.#controller) return; // already running: do not double-register
    const controller = new AbortController();
    this.#controller = controller;

    const onTick = (tick) => {
      this.lastTick = tick;
    };
    const onError = (error) => {
      this.lastError = error;
    };
    emitter.on("tick", onTick);
    emitter.on("error", onError);
    const timer = setInterval(() => this.refresh(), 1000);

    // One place that knows how to undo everything start() did.
    controller.signal.addEventListener(
      "abort",
      () => {
        emitter.off("tick", onTick);
        emitter.off("error", onError);
        clearInterval(timer);
      },
      { once: true }
    );
  }

  stop() {
    this.#controller?.abort();
    this.#controller = null;
  }
}`,
          explain: "The leak has three parts: untracked handler references (so they cannot be removed), a timer handle thrown away (so it can never be cleared, and it keeps the process alive), and no guard against double start. Tying the lifetime to one controller means `stop()` cannot forget one of the resources, and adding a fourth resource later is one more line in the abort handler.",
        },
        {
          id: "lru-ttl-cache",
          title: "A bounded LRU cache with TTL",
          task: "Export `class LRUCache({ max, ttl = Infinity, now = Date.now })` with `get`, `set` (chainable), `has`, `delete`, a `size` getter and `keys()` (least to most recently used). `max` must be a positive integer (`RangeError` otherwise). `get` refreshes recency; `has` does not. An entry expires `ttl` ms after its `set` (reads do not extend it) and must never be returned or counted once expired. When over `max`, purge expired entries first, then evict the least recently used.",
          check: "test",
          starter: `export class LRUCache {
  constructor({ max, ttl = Infinity, now = Date.now } = {}) {
    // TODO
  }

  get size() {
    return 0;
  }

  keys() {
    return [];
  }

  has(key) {
    return false;
  }

  get(key) {
    return undefined;
  }

  set(key, value) {
    return this;
  }

  delete(key) {
    return false;
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { LRUCache } from "./main.js";

function setup(options = {}) {
  const clock = { t: 0 };
  const cache = new LRUCache({ max: 3, now: () => clock.t, ...options });
  return { cache, clock };
}

describe("LRUCache", () => {
  test("validates max", () => {
    assert.throws(() => new LRUCache({ max: 0 }), RangeError);
    assert.throws(() => new LRUCache({}), RangeError);
  });

  test("stores and returns values", () => {
    const { cache } = setup();
    cache.set("a", 1).set("b", 2);
    assert.equal(cache.get("a"), 1);
    assert.equal(cache.get("missing"), undefined);
    assert.equal(cache.has("b"), true);
    assert.equal(cache.size, 2);
  });

  test("evicts the least recently used entry when full", () => {
    const { cache } = setup();
    cache.set("a", 1).set("b", 2).set("c", 3).set("d", 4);
    assert.equal(cache.has("a"), false);
    assert.deepEqual(cache.keys(), ["b", "c", "d"]);
  });

  test("get() refreshes recency", () => {
    const { cache } = setup();
    cache.set("a", 1).set("b", 2).set("c", 3);
    cache.get("a");
    cache.set("d", 4);
    assert.deepEqual(cache.keys(), ["c", "a", "d"]);
  });

  test("set() on an existing key updates the value and the recency without growing", () => {
    const { cache } = setup();
    cache.set("a", 1).set("b", 2).set("c", 3);
    cache.set("a", 10);
    assert.equal(cache.size, 3);
    assert.deepEqual(cache.keys(), ["b", "c", "a"]);
    assert.equal(cache.get("a"), 10);
  });

  test("has() does not refresh recency", () => {
    const { cache } = setup();
    cache.set("a", 1).set("b", 2).set("c", 3);
    cache.has("a");
    cache.set("d", 4);
    assert.equal(cache.has("a"), false);
  });

  test("entries expire after the ttl", () => {
    const { cache, clock } = setup({ ttl: 1000 });
    cache.set("a", 1);
    clock.t = 999;
    assert.equal(cache.get("a"), 1);
    clock.t = 1000;
    assert.equal(cache.get("a"), undefined);
    assert.equal(cache.has("a"), false);
  });

  test("the ttl counts from the last set(), not from reads", () => {
    const { cache, clock } = setup({ ttl: 1000 });
    cache.set("a", 1);
    clock.t = 900;
    cache.get("a");
    clock.t = 1100;
    assert.equal(cache.get("a"), undefined);
  });

  test("size and keys never include expired entries", () => {
    const { cache, clock } = setup({ ttl: 100 });
    cache.set("a", 1);
    clock.t = 50;
    cache.set("b", 2);
    clock.t = 120;
    assert.equal(cache.size, 1);
    assert.deepEqual(cache.keys(), ["b"]);
  });

  test("expired entries are purged before live ones are evicted", () => {
    const { cache, clock } = setup({ ttl: 100 });
    cache.set("a", 1);
    clock.t = 90;
    cache.set("b", 2).set("c", 3);
    clock.t = 100; // a is expired, b and c are fresh
    cache.set("d", 4);
    assert.deepEqual(cache.keys(), ["b", "c", "d"]);
  });

  test("delete removes an entry", () => {
    const { cache } = setup();
    cache.set("a", 1);
    assert.equal(cache.delete("a"), true);
    assert.equal(cache.delete("a"), false);
    assert.equal(cache.size, 0);
  });

  test("the cache never grows past max, however many keys it sees", () => {
    const { cache } = setup({ max: 50 });
    for (let i = 0; i < 5000; i += 1) {
      cache.set("key-" + i, { payload: i });
      assert.ok(cache.size <= 50);
    }
    assert.equal(cache.size, 50);
    assert.equal(cache.has("key-4999"), true);
    assert.equal(cache.has("key-4949"), false);
  });
});`,
          hints: [
            "A `Map` remembers insertion order. To mark a key as most recently used, `delete` it and `set` it again. The first key from `map.keys().next().value` is the least recently used.",
            "Store `{ value, expiresAt: now() + ttl }` per key and write one private `live(key)` helper that returns the entry, or deletes it and returns `undefined` when `now() >= expiresAt`.",
            "In `set`, when `size > max`, first sweep expired entries, then `while (size > max)` delete the oldest key.",
          ],
          solution: `export class LRUCache {
  #entries = new Map(); // a Map iterates in insertion order: oldest first
  #max;
  #ttl;
  #now;

  constructor({ max, ttl = Infinity, now = Date.now } = {}) {
    if (!Number.isInteger(max) || max < 1) throw new RangeError("max must be a positive integer");
    this.#max = max;
    this.#ttl = ttl;
    this.#now = now;
  }

  get size() {
    this.#purgeExpired();
    return this.#entries.size;
  }

  keys() {
    this.#purgeExpired();
    return [...this.#entries.keys()];
  }

  has(key) {
    return this.#live(key) !== undefined;
  }

  get(key) {
    const entry = this.#live(key);
    if (!entry) return undefined;
    this.#entries.delete(key); // re-insert to mark as most recently used
    this.#entries.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    this.#entries.delete(key);
    this.#entries.set(key, { value, expiresAt: this.#now() + this.#ttl });
    if (this.#entries.size > this.#max) this.#purgeExpired();
    while (this.#entries.size > this.#max) {
      const oldest = this.#entries.keys().next().value;
      this.#entries.delete(oldest);
    }
    return this;
  }

  delete(key) {
    return this.#entries.delete(key);
  }

  #live(key) {
    const entry = this.#entries.get(key);
    if (!entry) return undefined;
    if (this.#now() >= entry.expiresAt) {
      this.#entries.delete(key);
      return undefined;
    }
    return entry;
  }

  #purgeExpired() {
    const now = this.#now();
    for (const [key, entry] of this.#entries) {
      if (now >= entry.expiresAt) this.#entries.delete(key);
    }
  }
}`,
          explain: "The bound is the whole point: with `max` enforced on every write, the heap cost of the cache is capped no matter what key space the traffic has, which is what turns a leak into a cache. Reading the clock through an injected `now` keeps the TTL logic testable. Real implementations also purge lazily (as here) rather than with a timer per entry, because a timer per entry is itself a leak.",
        },
        {
          id: "weakmap-memoize",
          title: "Memoize by object without leaking",
          task: "Export `memoizeByObject(fn)`. The returned function takes one **object** argument and caches `fn`'s result per object identity (including an `undefined` result); it also exposes `.invalidate(object)`. Primitive arguments must throw `TypeError`. The tests check that the implementation never uses an object as a `Map` key or `Set` member (those would keep it alive forever) and that it does store the result in a `WeakMap`.",
          check: "test",
          starter: `export function memoizeByObject(fn) {
  const cache = new Map(); // keeps every key alive for as long as the memoized function lives
  const memoized = (object) => {
    if (!cache.has(object)) cache.set(object, fn(object));
    return cache.get(object);
  };
  memoized.invalidate = (object) => cache.delete(object);
  return memoized;
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { memoizeByObject } from "./main.js";

const isObject = (value) => (typeof value === "object" && value !== null) || typeof value === "function";

// Runs fn and returns every object that was used as a key of a Map or added to a Set meanwhile.
function strongKeysUsedBy(fn) {
  const mapSet = Map.prototype.set;
  const setAdd = Set.prototype.add;
  const offenders = [];
  Map.prototype.set = function (key, value) {
    if (isObject(key)) offenders.push(key);
    return mapSet.call(this, key, value);
  };
  Set.prototype.add = function (value) {
    if (isObject(value)) offenders.push(value);
    return setAdd.call(this, value);
  };
  try {
    fn();
  } finally {
    Map.prototype.set = mapSet;
    Set.prototype.add = setAdd;
  }
  return offenders;
}

function weakKeysUsedBy(fn) {
  const weakSet = WeakMap.prototype.set;
  const keys = [];
  WeakMap.prototype.set = function (key, value) {
    keys.push(key);
    return weakSet.call(this, key, value);
  };
  try {
    fn();
  } finally {
    WeakMap.prototype.set = weakSet;
  }
  return keys;
}

describe("memoizeByObject", () => {
  test("computes once per object identity", () => {
    let calls = 0;
    const area = memoizeByObject((rect) => {
      calls += 1;
      return rect.w * rect.h;
    });
    const a = { w: 2, h: 3 };
    const b = { w: 2, h: 3 }; // equal contents, different object
    assert.equal(area(a), 6);
    assert.equal(area(a), 6);
    assert.equal(area(b), 6);
    assert.equal(calls, 2);
  });

  test("caches undefined results too", () => {
    let calls = 0;
    const lookup = memoizeByObject(() => {
      calls += 1;
      return undefined;
    });
    const key = {};
    lookup(key);
    lookup(key);
    assert.equal(calls, 1);
  });

  test("invalidate() forces a recompute for that object only", () => {
    let calls = 0;
    const load = memoizeByObject((user) => {
      calls += 1;
      return user.id;
    });
    const alice = { id: 1 };
    const bob = { id: 2 };
    load(alice);
    load(bob);
    load.invalidate(alice);
    load(alice);
    load(bob);
    assert.equal(calls, 3);
  });

  test("primitive keys are rejected", () => {
    const memo = memoizeByObject((x) => x);
    assert.throws(() => memo("text"), TypeError);
    assert.throws(() => memo(42), TypeError);
  });

  test("never holds the key strongly in a Map or Set", () => {
    const memo = memoizeByObject((x) => x.id);
    const key = { id: 7 };
    const offenders = strongKeysUsedBy(() => {
      memo(key);
      memo(key);
      memo.invalidate(key);
    });
    assert.deepEqual(offenders, [], "an object used as a Map key can never be garbage collected");
  });

  test("stores results in a WeakMap keyed by the object", () => {
    const memo = memoizeByObject((x) => x.id);
    const key = { id: 7 };
    const weakKeys = weakKeysUsedBy(() => memo(key));
    assert.ok(weakKeys.includes(key));
  });
});`,
          hints: [
            "Replace the `Map` with a `WeakMap`; it has the same `get`, `set`, `has` and `delete`.",
            "Check `cache.has(object)` rather than `cache.get(object) !== undefined`, otherwise a cached `undefined` is recomputed every time.",
            "`WeakMap.prototype.set` already throws `TypeError` for primitive keys, so you get the required validation for free.",
          ],
          solution: `export function memoizeByObject(fn) {
  const cache = new WeakMap(); // keys are held weakly: the entry dies with the object

  const memoized = (object) => {
    if (cache.has(object)) return cache.get(object);
    const result = fn(object);
    cache.set(object, result); // throws TypeError for primitives
    return result;
  };
  memoized.invalidate = (object) => cache.delete(object);
  return memoized;
}`,
          explain: "With a `Map`, the cache itself is a GC root path to every object ever passed in: a request object memoized once is retained for the life of the process. A `WeakMap` entry is only reachable through its key, so when the request object is no longer used elsewhere, both the key and the cached value become garbage. The price is no `size`, no iteration and no `clear()`, which is exactly what makes it safe.",
        },
        {
          id: "wait-for-event",
          title: "waitForEvent that cleans up after itself",
          task: "Export `waitForEvent(emitter, eventName, { timeoutMs, signal, timers })` returning a promise of the event's argument array. It rejects when `\"error\"` is emitted, when `timeoutMs` elapses (`Error` with message `timed out after <n>ms`) or when `signal` aborts (reject with `signal.reason`; an already-aborted signal rejects immediately and registers nothing). In **every** outcome it must remove its `eventName` and `\"error\"` listeners, clear the timer (use `timers.setTimeout` / `timers.clearTimeout`, defaulting to the globals) and remove its `abort` listener from the signal.",
          check: "test",
          starter: `export function waitForEvent(emitter, eventName, { timeoutMs, signal, timers = { setTimeout, clearTimeout } } = {}) {
  return new Promise((resolve, reject) => {
    // TODO: this version leaves listeners and timers behind
    emitter.on(eventName, (...args) => resolve(args));
    if (timeoutMs !== undefined) {
      timers.setTimeout(() => reject(new Error("timed out after " + timeoutMs + "ms")), timeoutMs);
    }
  });
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter, getEventListeners } from "node:events";
import { waitForEvent } from "./main.js";

// A timer implementation the test fully controls.
function fakeTimers() {
  const pending = new Map();
  let nextId = 1;
  return {
    pending,
    setTimeout(callback, ms) {
      const id = nextId++;
      pending.set(id, { callback, ms });
      return id;
    },
    clearTimeout(id) {
      pending.delete(id);
    },
    fireAll() {
      for (const [id, { callback }] of [...pending]) {
        pending.delete(id);
        callback();
      }
    },
  };
}

const noListeners = (emitter, ...names) => names.every((name) => emitter.listenerCount(name) === 0);

describe("waitForEvent", () => {
  test("resolves with the event arguments and cleans up", async () => {
    const emitter = new EventEmitter();
    const timers = fakeTimers();
    const waiting = waitForEvent(emitter, "ready", { timeoutMs: 1000, timers });
    assert.equal(emitter.listenerCount("ready"), 1);
    assert.equal(timers.pending.size, 1);
    emitter.emit("ready", "a", "b");
    assert.deepEqual(await waiting, ["a", "b"]);
    assert.ok(noListeners(emitter, "ready", "error"));
    assert.equal(timers.pending.size, 0, "the timeout timer was cleared");
  });

  test("rejects on timeout and cleans up", async () => {
    const emitter = new EventEmitter();
    const timers = fakeTimers();
    const waiting = waitForEvent(emitter, "ready", { timeoutMs: 250, timers });
    assert.equal([...timers.pending.values()][0].ms, 250);
    timers.fireAll();
    await assert.rejects(waiting, /timed out after 250ms/);
    assert.ok(noListeners(emitter, "ready", "error"));
  });

  test("rejects when the signal aborts and cleans up everything", async () => {
    const emitter = new EventEmitter();
    const timers = fakeTimers();
    const controller = new AbortController();
    const waiting = waitForEvent(emitter, "ready", { timeoutMs: 1000, signal: controller.signal, timers });
    controller.abort(new Error("cancelled"));
    await assert.rejects(waiting, /cancelled/);
    assert.ok(noListeners(emitter, "ready", "error"));
    assert.equal(timers.pending.size, 0);
    assert.equal(getEventListeners(controller.signal, "abort").length, 0);
  });

  test("an already-aborted signal rejects without registering anything", async () => {
    const emitter = new EventEmitter();
    const timers = fakeTimers();
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(waitForEvent(emitter, "ready", { timeoutMs: 1000, signal: controller.signal, timers }), {
      name: "AbortError",
    });
    assert.ok(noListeners(emitter, "ready", "error"));
    assert.equal(timers.pending.size, 0);
  });

  test("an error event rejects and cleans up", async () => {
    const emitter = new EventEmitter();
    const timers = fakeTimers();
    const waiting = waitForEvent(emitter, "ready", { timeoutMs: 1000, timers });
    emitter.emit("error", new Error("socket hang up"));
    await assert.rejects(waiting, /socket hang up/);
    assert.ok(noListeners(emitter, "ready", "error"));
    assert.equal(timers.pending.size, 0);
  });

  test("without a timeout or signal it only needs the event", async () => {
    const emitter = new EventEmitter();
    const waiting = waitForEvent(emitter, "ready");
    emitter.emit("ready", 1);
    assert.deepEqual(await waiting, [1]);
  });

  test("a thousand sequential waits leave nothing behind", async () => {
    const emitter = new EventEmitter();
    const timers = fakeTimers();
    for (let i = 0; i < 1000; i += 1) {
      const waiting = waitForEvent(emitter, "ready", { timeoutMs: 10, timers });
      emitter.emit("ready", i);
      assert.deepEqual(await waiting, [i]);
    }
    assert.ok(noListeners(emitter, "ready", "error"));
    assert.equal(timers.pending.size, 0);
  });

  test("other listeners are left alone", async () => {
    const emitter = new EventEmitter();
    const keep = () => {};
    emitter.on("ready", keep);
    const waiting = waitForEvent(emitter, "ready");
    emitter.emit("ready");
    await waiting;
    assert.deepEqual(emitter.listeners("ready"), [keep]);
  });
});`,
          hints: [
            "Declare the three handlers (`onEvent`, `onError`, `onAbort`) as named functions so `cleanup()` can pass the same references to `off` and `removeEventListener`.",
            "Write one `settle(finish, value)` helper that calls `cleanup()` first and then `resolve` or `reject`, and use it for all four outcomes.",
            "Check `signal?.aborted` before registering anything, and only call `clearTimeout` when a timer was actually created.",
          ],
          solution: `export function waitForEvent(emitter, eventName, { timeoutMs, signal, timers = { setTimeout, clearTimeout } } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }

    let timer;
    const cleanup = () => {
      emitter.off(eventName, onEvent);
      emitter.off("error", onError);
      signal?.removeEventListener("abort", onAbort);
      if (timer !== undefined) timers.clearTimeout(timer);
    };
    const settle = (finish, value) => {
      cleanup();
      finish(value);
    };

    const onEvent = (...args) => settle(resolve, args);
    const onError = (error) => settle(reject, error);
    const onAbort = () => settle(reject, signal.reason);

    emitter.on(eventName, onEvent);
    emitter.on("error", onError);
    signal?.addEventListener("abort", onAbort, { once: true });
    if (timeoutMs !== undefined) {
      timer = timers.setTimeout(() => settle(reject, new Error("timed out after " + timeoutMs + "ms")), timeoutMs);
    }
  });
}`,
          explain: "A promise that waits on several sources (event, error, timeout, abort) leaks whichever sources did not win unless every path funnels through one cleanup function. This is the pattern behind `events.once` and the reason `MaxListenersExceededWarning` appears in services that call a naive version per request. Taking `timers` as a parameter made the timer cleanup directly observable without waiting for real time.",
        },
      ],
      interview: [
        {
          q: "A Node service's memory grows steadily over hours. How do you find the leak?",
          a: "First confirm it is the JS heap and not `external`/`arrayBuffers` or fragmentation, using `process.memoryUsage()` and metrics over time. Then take heap snapshots (DevTools via `--inspect`, or `--heapsnapshot-signal` in production) after warm-up and after a measured amount of traffic, and compare: the constructor whose instance count tracks the request count is the suspect. The Retainers panel shows the path from the leaked object to a GC root, which is usually a module-level Map, an emitter listener, a timer or a closure. Fix it, then repeat the measurement to prove it.",
        },
        {
          q: "When would you use a WeakMap, a WeakRef and a FinalizationRegistry, and what are their limits?",
          a: "A `WeakMap` attaches data to objects you do not control without extending their lifetime (private state, memoization keyed by object). A `WeakRef` is for an optional cache of something expensive that may be dropped under memory pressure; you must always handle `deref()` returning `undefined`. A `FinalizationRegistry` is a best-effort hook to release external resources. Its callback timing is unspecified and may never run, so it must never carry program logic. For deterministic cleanup use explicit `close()`/`dispose` methods, `try/finally` or `AbortSignal`.",
        },
        {
          q: "Why can a tiny closure keep a huge object alive?",
          a: "V8 creates one context object per scope containing every variable that any inner closure references. All closures created in that scope share it, so as long as any of them is reachable, all captured variables in the context stay reachable, even ones the surviving closure never uses. The fix is to restructure so large data is not captured (copy the small value you need, null the variable, or move the closure to a scope that does not see the big object).",
        },
      ],
    },
    {
      id: "performance-event-loop",
      title: "Performance & the event loop",
      summary: "Never block the loop: chunking, batching, algorithmic fixes, V8 shapes and how to measure.",
      minutes: 55,
      theory: [
        {
          type: "p",
          text: "A Node process serves every request from **one thread**. While your JavaScript runs, nothing else does: no other request is parsed, no timer fires, no response is flushed. A single 200 ms synchronous task adds 200 ms of latency to everything queued behind it. Most Node performance work is therefore about two things: **keeping the event loop free** and **doing less work per request**.",
        },
        {
          type: "h",
          text: "The event loop in one screen",
        },
        {
          type: "list",
          items: [
            "Each loop iteration visits phases: **timers** (`setTimeout`/`setInterval` callbacks that are due), **pending callbacks**, **poll** (I/O callbacks, and where the loop waits for new I/O), **check** (`setImmediate`) and **close callbacks**.",
            "After **every callback**, Node drains `process.nextTick` callbacks and then the **microtask queue** (promise reactions, `queueMicrotask`) completely before continuing.",
            "So a promise chain that keeps scheduling microtasks can **starve** I/O and timers forever. To really let other work run you must yield to a **macrotask**: `setImmediate` (or `setTimeout`, or `await scheduler.yield()` where available).",
            "`setImmediate` runs in the check phase right after poll, so it is the usual cheap yield. From the main module the order of `setTimeout(0)` and `setImmediate` is not guaranteed; inside an I/O callback `setImmediate` always wins.",
          ],
        },
        {
          type: "warn",
          text: "`await somePromise` does **not** yield to the event loop when the promise is already resolved: it only yields to the microtask queue. A loop `for (...) { await Promise.resolve(); heavy(); }` still blocks I/O. Yield with `await new Promise((r) => setImmediate(r))` instead.",
        },
        {
          type: "h",
          text: "What blocks the loop",
        },
        {
          type: "list",
          items: [
            "CPU-heavy loops, big sorts, image or PDF work, synchronous crypto (`pbkdf2Sync`, `scryptSync`), `zlib` sync APIs.",
            "`JSON.parse` and `JSON.stringify` of large payloads: both are synchronous and roughly linear, so a 50 MB body costs hundreds of milliseconds. Stream or paginate instead.",
            "Regexes with catastrophic backtracking (`/(a+)+$/` on user input). That is a denial-of-service vector (ReDoS).",
            "`fs.readFileSync` and other `*Sync` calls on a request path (fine at startup).",
          ],
        },
        {
          type: "p",
          text: "Fixes, in order of preference: **do less** (an index, a cache, pagination), **make it incremental** (chunk it and yield between chunks, or time-slice it), **move it elsewhere** (`worker_threads` for CPU work, a queue plus a worker process for jobs). Chunking keeps the loop responsive but makes the work slower in total; workers add real parallelism.",
        },
        {
          type: "h",
          text: "Algorithms before micro-optimisations",
        },
        {
          type: "list",
          items: [
            "**Quadratic hot paths**: `array.includes` or `array.find` inside a loop, `[...acc, x]` or `{ ...acc, [k]: v }` inside `reduce` (copies everything every time), `shift()` in a loop over a big queue. Build a `Map`/`Set` index once, push to an array, use an index pointer.",
            "**N+1**: one query or call per item in a loop. Batch the keys of one tick into a single call (`WHERE id = ANY($1)`), as DataLoader does.",
            "`Map` and `Set` give O(1) average lookups and are the right default for lookup tables and de-duplication; plain objects are fine for fixed small record shapes.",
            "Build big strings with an array and `join`, or stream them; avoid re-serialising the same data repeatedly (cache the JSON string).",
          ],
        },
        {
          type: "h",
          text: "How V8 makes your code fast (theory)",
        },
        {
          type: "p",
          text: "V8 gives every object a hidden **shape** (hidden class) describing its property names and order. Property reads are cached per call site (**inline caches**): a site that always sees one shape is **monomorphic** and very fast; with a few shapes it is polymorphic; with many it becomes megamorphic and slow. The optimising compiler (TurboFan) specialises hot code on the shapes and types it observed and **deoptimises** when a guess turns out wrong.",
        },
        {
          type: "code",
          label: "Keep shapes stable",
          code: `// Same property names, same order, same types -> one shape, monomorphic call sites
const a = { x: 1, y: 2 };
const b = { x: 3, y: 4 };

// Different order or extra properties added later -> different shapes
const c = { y: 5, x: 6 };
const d = { x: 7 }; d.y = 8;

// Prefer: initialise every field in the constructor, in the same order.
// Avoid: \`delete obj.key\` (switches to slow dictionary mode); use \`obj.key = undefined\` or a Map.
// Arrays: keep them dense and of one element kind (all small ints, all doubles, all objects).`,
        },
        {
          type: "tip",
          text: "Do not micro-optimise by guessing. Measure first: a flame graph usually shows one function taking most of the time and it is rarely the one you suspected. The wins from shapes and elements kinds are real, but they matter only on genuinely hot paths.",
        },
        {
          type: "h",
          text: "Measuring",
        },
        {
          type: "code",
          label: "Tools you should know by name",
          code: `import { performance, monitorEventLoopDelay } from "node:perf_hooks";

const t0 = performance.now();            // monotonic, sub-millisecond
doWork();
console.log(performance.now() - t0, "ms");

const delay = monitorEventLoopDelay({ resolution: 20 });
delay.enable();                            // histogram of event loop lag
// later: delay.percentile(99) / 1e6 -> p99 lag in ms. Alert on it.

// node --cpu-prof app.js        -> writes a .cpuprofile you can open in Chrome DevTools
// node --inspect app.js         -> Profiler and Memory tabs; 0x / clinic flame for flame graphs
// performance.eventLoopUtilization() -> how busy the loop is (0..1)`,
        },
        {
          type: "warn",
          text: "Wall-clock thresholds make flaky tests. In tests assert **algorithmic properties** instead: how many times a function ran, how many yields happened, how many queries were issued. The challenges in this lesson do exactly that.",
        },
      ],
      example: {
        title: "Blocking versus yielding, and counting lookups",
        code: `const log = [];
const yieldToLoop = () => new Promise((resolve) => setImmediate(resolve));

async function processItems(label, items, chunkSize) {
  for (let start = 0; start < items.length; start += chunkSize) {
    for (const item of items.slice(start, start + chunkSize)) log.push(label + " item " + item);
    const hasMore = start + chunkSize < items.length;
    if (hasMore && chunkSize < items.length) await yieldToLoop();
  }
}

// An unrelated task queued before the work starts (think: another request).
setImmediate(() => log.push("other request served"));

// chunkSize 4 over 6 items: the other request gets a turn after the first chunk.
await processItems("chunked", [1, 2, 3, 4, 5, 6], 4);
console.log(JSON.stringify(log));

// A lookup table beats scanning: count the comparisons.
const users = Array.from({ length: 1000 }, (_, i) => ({ id: i }));
let comparisons = 0;
users.find((user) => {
  comparisons += 1;
  return user.id === 999;
});
console.log("array scan comparisons:", comparisons);

const byId = new Map(users.map((user) => [user.id, user]));
console.log("map lookup finds it:", byId.get(999).id === 999);

// Spreading inside reduce copies the accumulator on every step.
let copies = 0;
[1, 2, 3, 4, 5].reduce((accumulator, value) => {
  copies += accumulator.length;
  return [...accumulator, value];
}, []);
console.log("elements copied by the spread version:", copies);`,
        notes: [
          "The `setImmediate` registered first runs when the chunked function yields, so \"other request served\" appears between the two chunks.",
          "The spread version copies 0+1+2+3+4 = 10 elements for 5 items: quadratic growth that is invisible with small inputs.",
        ],
        output: `["chunked item 1","chunked item 2","chunked item 3","chunked item 4","other request served","chunked item 5","chunked item 6"]
array scan comparisons: 1000
map lookup finds it: true
elements copied by the spread version: 10`,
      },
      challenges: [
        {
          id: "chunked-processing",
          title: "Process a big array without freezing the loop",
          task: "Export `async processInChunks(items, fn, { chunkSize = 100, yieldToLoop })`. It calls `fn(item, index)` for every item (synchronously, in order), collects the results, and after every `chunkSize` items awaits `yieldToLoop()` so other work can run. Do **not** yield after the final chunk. The default `yieldToLoop` must be a real macrotask yield (`setImmediate`). `chunkSize` must be a positive integer (`RangeError`). An error from `fn` rejects the returned promise.",
          check: "test",
          starter: `export async function processInChunks(items, fn, { chunkSize = 100, yieldToLoop } = {}) {
  // TODO: this blocks the event loop for the whole array
  return items.map((item, index) => fn(item, index));
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { processInChunks } from "./main.js";

const range = (n) => Array.from({ length: n }, (_, i) => i);

function countingYield() {
  const state = { yields: 0 };
  state.fn = async () => {
    state.yields += 1;
  };
  return state;
}

describe("processInChunks", () => {
  test("returns fn results in order and passes the index", async () => {
    const result = await processInChunks(["a", "b", "c"], (item, index) => item + index, { chunkSize: 2 });
    assert.deepEqual(result, ["a0", "b1", "c2"]);
  });

  test("yields between chunks, not after the last one", async () => {
    const spy = countingYield();
    await processInChunks(range(10), (n) => n, { chunkSize: 3, yieldToLoop: spy.fn });
    assert.equal(spy.yields, 3, "after items 3, 6 and 9");
  });

  test("an exact multiple does not yield after the final chunk", async () => {
    const spy = countingYield();
    await processInChunks(range(9), (n) => n, { chunkSize: 3, yieldToLoop: spy.fn });
    assert.equal(spy.yields, 2);
  });

  test("small inputs never yield", async () => {
    const spy = countingYield();
    await processInChunks(range(3), (n) => n, { chunkSize: 10, yieldToLoop: spy.fn });
    await processInChunks([], (n) => n, { chunkSize: 10, yieldToLoop: spy.fn });
    assert.equal(spy.yields, 0);
  });

  test("each chunk really is processed before the yield", async () => {
    const seen = [];
    const yieldToLoop = async () => {
      seen.push("yield after " + processed);
    };
    let processed = 0;
    await processInChunks(range(7), () => (processed += 1), { chunkSize: 3, yieldToLoop });
    assert.deepEqual(seen, ["yield after 3", "yield after 6"]);
  });

  test("the default yield lets other macrotasks run between chunks", async () => {
    let processed = 0;
    const observedByOtherTask = [];
    setImmediate(() => observedByOtherTask.push(processed));
    await processInChunks(range(20), () => (processed += 1), { chunkSize: 5 });
    assert.deepEqual(observedByOtherTask, [5], "the other task ran after the first chunk, not at the very end");
  });

  test("an error in fn rejects and stops processing", async () => {
    let calls = 0;
    await assert.rejects(
      processInChunks(range(10), (n) => {
        calls += 1;
        if (n === 4) throw new Error("bad item");
      }, { chunkSize: 3, yieldToLoop: async () => {} }),
      /bad item/
    );
    assert.equal(calls, 5);
  });

  test("rejects a non-positive chunkSize", async () => {
    await assert.rejects(processInChunks([1], (n) => n, { chunkSize: 0 }), RangeError);
  });
});`,
          hints: [
            "A plain `for` loop with an index is easiest: after finishing item `index`, check whether `(index + 1) % chunkSize === 0`.",
            "Only yield when there is more work left: `index + 1 < items.length`.",
            "The default yield is `() => new Promise((resolve) => setImmediate(resolve))`. A resolved promise or `queueMicrotask` would not let I/O or timers run.",
          ],
          solution: `const yieldToEventLoop = () => new Promise((resolve) => setImmediate(resolve));

export async function processInChunks(items, fn, { chunkSize = 100, yieldToLoop = yieldToEventLoop } = {}) {
  if (!Number.isInteger(chunkSize) || chunkSize < 1) throw new RangeError("chunkSize must be a positive integer");
  const results = new Array(items.length);
  for (let index = 0; index < items.length; index += 1) {
    results[index] = fn(items[index], index);
    const endOfChunk = (index + 1) % chunkSize === 0;
    if (endOfChunk && index + 1 < items.length) await yieldToLoop();
  }
  return results;
}`,
          explain: "Injecting `yieldToLoop` lets the test count yields exactly, and the one test with the default proves a real `setImmediate` callback gets to run after the first chunk (and not only at the end). Choosing the chunk size is a trade-off: small chunks keep latency low but add overhead per yield, so aim for chunks of a few milliseconds of work.",
        },
        {
          id: "indexed-join",
          title: "Replace the quadratic join",
          task: "Export `leftJoin(leftItems, rightItems, leftKey, rightKey)` returning, for every left item in order, `{ left, matches }` where `matches` are the right items with an equal key (in right order, empty array if none). It must call each key function **exactly once per item** (n + m calls in total), so it cannot rescan the right array for every left item.",
          check: "test",
          starter: `export function leftJoin(leftItems, rightItems, leftKey, rightKey) {
  // TODO: this rescans every right item for every left item
  return leftItems.map((left) => ({
    left,
    matches: rightItems.filter((right) => rightKey(right) === leftKey(left)),
  }));
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { leftJoin } from "./main.js";

function countedKeys(key) {
  const state = { calls: 0 };
  state.fn = (item) => {
    state.calls += 1;
    return item[key];
  };
  return state;
}

describe("leftJoin", () => {
  test("pairs each left item with its matches, in left order", () => {
    const users = [{ id: 2, name: "Bo" }, { id: 1, name: "Al" }, { id: 3, name: "Cy" }];
    const orders = [{ user: 1, sku: "x" }, { user: 2, sku: "y" }, { user: 1, sku: "z" }];
    const result = leftJoin(users, orders, (u) => u.id, (o) => o.user);
    assert.deepEqual(result, [
      { left: users[0], matches: [orders[1]] },
      { left: users[1], matches: [orders[0], orders[2]] },
      { left: users[2], matches: [] },
    ]);
  });

  test("duplicate left keys each get the matches", () => {
    const left = [{ k: 1, n: "a" }, { k: 1, n: "b" }];
    const right = [{ k: 1, v: "r" }];
    const result = leftJoin(left, right, (x) => x.k, (x) => x.k);
    assert.equal(result[0].matches.length, 1);
    assert.equal(result[1].matches.length, 1);
  });

  test("handles empty inputs", () => {
    assert.deepEqual(leftJoin([], [{ k: 1 }], (x) => x.k, (x) => x.k), []);
    assert.deepEqual(leftJoin([{ k: 1 }], [], (x) => x.k, (x) => x.k), [{ left: { k: 1 }, matches: [] }]);
  });

  test("calls each key function once per item: O(n + m), not O(n * m)", () => {
    const left = Array.from({ length: 1000 }, (_, i) => ({ id: i }));
    const right = Array.from({ length: 1000 }, (_, i) => ({ owner: i % 500 }));
    const leftKey = countedKeys("id");
    const rightKey = countedKeys("owner");
    const result = leftJoin(left, right, leftKey.fn, rightKey.fn);
    assert.equal(leftKey.calls, 1000);
    assert.equal(rightKey.calls, 1000);
    assert.equal(result[10].matches.length, 2);
    assert.equal(result[700].matches.length, 0);
  });
});`,
          hints: [
            "Build an index first: a `Map` from key to an array of right items. One pass over `rightItems`.",
            "Then one pass over `leftItems`, looking the key up with `index.get(key) ?? []`.",
            "Remember `Map` compares keys with SameValueZero, so `1` and `\"1\"` are different keys, the same as `===` in the starter.",
          ],
          solution: `export function leftJoin(leftItems, rightItems, leftKey, rightKey) {
  const index = new Map(); // key -> matching right items, in right order
  for (const item of rightItems) {
    const key = rightKey(item);
    const bucket = index.get(key);
    if (bucket) bucket.push(item);
    else index.set(key, [item]);
  }
  return leftItems.map((left) => ({ left, matches: index.get(leftKey(left)) ?? [] }));
}`,
          explain: "The nested version does n * m key computations (a million for the test's 1000 x 1000 input) and `filter` allocates an array per left item. Two linear passes with a `Map` do n + m. This is the hash join every database uses, and it is the single most common fix for slow request handlers that merge two lists.",
        },
        {
          id: "request-batcher",
          title: "Batch N+1 loads into one call",
          task: "Export `createBatcher(loadMany, { maxBatchSize = Infinity })`, returning `load(key)` that resolves to the value for that key. Every `load` made in the same tick must be collected into **one** `loadMany(keys)` call (keys de-duplicated, in first-seen order; `loadMany` resolves to an array aligned with `keys`). With `maxBatchSize`, send a batch as soon as it holds that many unique keys. If `loadMany` rejects, reject every waiter of that batch; if an array entry is an `Error`, reject only the waiters of that key.",
          check: "test",
          starter: `export function createBatcher(loadMany, { maxBatchSize = Infinity } = {}) {
  // TODO: this issues one loadMany call per key
  return async function load(key) {
    const [value] = await loadMany([key]);
    return value;
  };
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createBatcher } from "./main.js";

function fakeDb() {
  const calls = [];
  const loadMany = async (keys) => {
    calls.push(keys);
    return keys.map((key) => "row-" + key);
  };
  return { calls, loadMany };
}

describe("createBatcher", () => {
  test("loads made in the same tick become one loadMany call", async () => {
    const { calls, loadMany } = fakeDb();
    const load = createBatcher(loadMany);
    const values = await Promise.all([load("a"), load("b"), load("c")]);
    assert.deepEqual(values, ["row-a", "row-b", "row-c"]);
    assert.deepEqual(calls, [["a", "b", "c"]]);
  });

  test("duplicate keys in a batch are loaded once and shared", async () => {
    const { calls, loadMany } = fakeDb();
    const load = createBatcher(loadMany);
    const values = await Promise.all([load("a"), load("b"), load("a"), load("a"), load("b")]);
    assert.deepEqual(values, ["row-a", "row-b", "row-a", "row-a", "row-b"]);
    assert.deepEqual(calls, [["a", "b"]]);
  });

  test("loads in different ticks make separate batches", async () => {
    const { calls, loadMany } = fakeDb();
    const load = createBatcher(loadMany);
    await load("a");
    await load("b");
    assert.deepEqual(calls, [["a"], ["b"]]);
  });

  test("maxBatchSize splits a big batch", async () => {
    const { calls, loadMany } = fakeDb();
    const load = createBatcher(loadMany, { maxBatchSize: 2 });
    const values = await Promise.all([1, 2, 3, 4, 5].map(load));
    assert.deepEqual(values, ["row-1", "row-2", "row-3", "row-4", "row-5"]);
    assert.deepEqual(calls, [[1, 2], [3, 4], [5]]);
  });

  test("a failing loadMany rejects every waiter in that batch", async () => {
    const load = createBatcher(async () => {
      throw new Error("db down");
    });
    const results = await Promise.allSettled([load(1), load(2)]);
    assert.deepEqual(results.map((r) => r.status), ["rejected", "rejected"]);
    assert.match(results[0].reason.message, /db down/);
  });

  test("an Error in the result array rejects only that key", async () => {
    const load = createBatcher(async (keys) => keys.map((k) => (k === 2 ? new Error("missing " + k) : k * 10)));
    const results = await Promise.allSettled([load(1), load(2), load(3)]);
    assert.equal(results[0].value, 10);
    assert.equal(results[1].status, "rejected");
    assert.match(results[1].reason.message, /missing 2/);
    assert.equal(results[2].value, 30);
  });

  test("the N+1 pattern: one query per page of ids, not one per id", async () => {
    const { calls, loadMany } = fakeDb();
    const load = createBatcher(loadMany);
    const posts = Array.from({ length: 50 }, (_, i) => ({ id: i, authorId: i % 5 }));
    const authors = await Promise.all(posts.map((post) => load(post.authorId)));
    assert.equal(authors.length, 50);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], [0, 1, 2, 3, 4]);
  });
});`,
          hints: [
            "Keep a `current` batch holding a `Map` from key to a list of waiters (`{ resolve, reject }`). The first `load` of a tick creates it and schedules `queueMicrotask(() => send(batch))`.",
            "`send` marks the batch as sent, clears `current`, and calls `loadMany([...batch.waiters.keys()])`. Guard against sending twice (a full batch is sent early, and its microtask still fires).",
            "On success loop over the keys by position and settle every waiter of that key; on failure reject all waiters in the batch.",
          ],
          solution: `export function createBatcher(loadMany, { maxBatchSize = Infinity } = {}) {
  let current = null; // the batch that is still collecting keys

  const send = (batch) => {
    if (batch.sent) return;
    batch.sent = true;
    if (current === batch) current = null;
    const keys = [...batch.waiters.keys()];

    Promise.resolve()
      .then(() => loadMany(keys))
      .then(
        (values) => {
          keys.forEach((key, position) => {
            const value = values[position];
            for (const waiter of batch.waiters.get(key)) {
              if (value instanceof Error) waiter.reject(value);
              else waiter.resolve(value);
            }
          });
        },
        (error) => {
          for (const list of batch.waiters.values()) for (const waiter of list) waiter.reject(error);
        }
      );
  };

  return function load(key) {
    return new Promise((resolve, reject) => {
      if (!current) {
        const batch = { sent: false, waiters: new Map() };
        current = batch;
        queueMicrotask(() => send(batch)); // end of the current tick
      }
      const batch = current;
      const list = batch.waiters.get(key) ?? [];
      list.push({ resolve, reject });
      batch.waiters.set(key, list);
      if (batch.waiters.size >= maxBatchSize) send(batch);
    });
  };
}`,
          explain: "A microtask runs after the current synchronous code finishes but before any I/O, so it is the right place to close a batch: everything that was requested during one pass of the event loop (for example a `Promise.all(posts.map(...))`) lands in the same call. That turns 51 queries into 2 without changing the calling code. This is exactly how DataLoader works.",
        },
        {
          id: "time-sliced-map",
          title: "A time-sliced scheduler",
          task: "Export `async mapTimeSliced(items, fn, { budgetMs = 8, now, yieldToLoop, signal })`. It runs `fn(item, index)` synchronously for each item and collects results. After an item, if `now() - sliceStart >= budgetMs`, await `yieldToLoop()` and start a **new slice** (re-read `now()`). Never yield after the last item. `signal.throwIfAborted()` must be checked before each item. Defaults: `now` is `performance.now()`, `yieldToLoop` is a `setImmediate` promise.",
          check: "test",
          starter: `export async function mapTimeSliced(items, fn, { budgetMs = 8, now = () => performance.now(), yieldToLoop, signal } = {}) {
  // TODO: runs everything in one go
  return items.map((item, index) => fn(item, index));
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mapTimeSliced } from "./main.js";

const range = (n) => Array.from({ length: n }, (_, i) => i);

// A fake clock: every item costs "cost" ms, every yield lets "away" ms pass (other tasks running).
function harness({ cost = 4, away = 100 } = {}) {
  const clock = { t: 0 };
  const state = { yields: 0, clock };
  state.now = () => clock.t;
  state.work = (n) => {
    clock.t += cost;
    return n * 2;
  };
  state.yieldToLoop = async () => {
    state.yields += 1;
    clock.t += away;
  };
  return state;
}

describe("mapTimeSliced", () => {
  test("returns results in order", async () => {
    const h = harness();
    const result = await mapTimeSliced(range(5), h.work, { budgetMs: 10, now: h.now, yieldToLoop: h.yieldToLoop });
    assert.deepEqual(result, [0, 2, 4, 6, 8]);
  });

  test("yields once the time budget of a slice is used up", async () => {
    const h = harness({ cost: 4 });
    await mapTimeSliced(range(10), h.work, { budgetMs: 10, now: h.now, yieldToLoop: h.yieldToLoop });
    assert.equal(h.yields, 3, "after items 3, 6 and 9 (3 * 4ms = 12ms >= 10ms)");
  });

  test("a new slice starts after each yield, even though time passed meanwhile", async () => {
    const h = harness({ cost: 4, away: 1000 });
    await mapTimeSliced(range(10), h.work, { budgetMs: 10, now: h.now, yieldToLoop: h.yieldToLoop });
    assert.equal(h.yields, 3);
  });

  test("never yields when everything fits in one slice", async () => {
    const h = harness({ cost: 1 });
    await mapTimeSliced(range(5), h.work, { budgetMs: 100, now: h.now, yieldToLoop: h.yieldToLoop });
    assert.equal(h.yields, 0);
  });

  test("a zero budget yields between every pair of items, but not after the last", async () => {
    const h = harness();
    await mapTimeSliced(range(6), h.work, { budgetMs: 0, now: h.now, yieldToLoop: h.yieldToLoop });
    assert.equal(h.yields, 5);
  });

  test("an abort signal stops work between items", async () => {
    const h = harness();
    const controller = new AbortController();
    let calls = 0;
    await assert.rejects(
      mapTimeSliced(
        range(10),
        (n) => {
          calls += 1;
          if (n === 2) controller.abort();
          return h.work(n);
        },
        { budgetMs: 1000, now: h.now, yieldToLoop: h.yieldToLoop, signal: controller.signal }
      ),
      { name: "AbortError" }
    );
    assert.equal(calls, 3);
  });

  test("works with the real clock and real yields", async () => {
    const result = await mapTimeSliced(range(50), (n) => n + 1, { budgetMs: 0 });
    assert.equal(result.length, 50);
    assert.equal(result[49], 50);
  });
});`,
          hints: [
            "Remember `sliceStart = now()` before the loop. After each item compare `now() - sliceStart` with `budgetMs`.",
            "Skip the yield when `index === items.length - 1`, there is nothing left to be polite about.",
            "After `await yieldToLoop()` assign `sliceStart = now()` again. Other tasks used the time in between, and counting it would make every following item yield.",
          ],
          solution: `const yieldToEventLoop = () => new Promise((resolve) => setImmediate(resolve));

export async function mapTimeSliced(
  items,
  fn,
  { budgetMs = 8, now = () => performance.now(), yieldToLoop = yieldToEventLoop, signal } = {}
) {
  const results = new Array(items.length);
  let sliceStart = now();

  for (let index = 0; index < items.length; index += 1) {
    signal?.throwIfAborted();
    results[index] = fn(items[index], index);

    const isLast = index === items.length - 1;
    if (!isLast && now() - sliceStart >= budgetMs) {
      await yieldToLoop();
      sliceStart = now(); // the slice budget restarts after other work had its turn
    }
  }
  return results;
}`,
          explain: "Time slicing is how UI frameworks and long-running servers share one thread: work for about one budget, then give everyone else a turn. Making `now` and `yieldToLoop` injectable lets the tests use a fake clock where each item costs 4 ms, so the number of yields is exact and the test never depends on how fast the machine is. The `AbortSignal` check at item boundaries gives the work a cheap, safe cancellation point.",
        },
      ],
      interview: [
        {
          q: "One endpoint does heavy CPU work and p99 latency of the whole service has spiked. How do you diagnose and fix it?",
          a: "Confirm event loop lag with `monitorEventLoopDelay` or `eventLoopUtilization`, then capture a CPU profile (`node --cpu-prof`, or the DevTools profiler through `--inspect`) and look at the flame graph for the long synchronous frame. Fix by removing work (index, cache, pagination), then by chunking with a real macrotask yield, and for genuinely CPU-bound work by moving it to `worker_threads` or a separate worker service fed by a queue. Verify with the lag histogram, not with a single timing.",
        },
        {
          q: "`setTimeout(fn, 0)`, `setImmediate`, `process.nextTick` and `queueMicrotask`: which would you use to yield between chunks, and why?",
          a: "`setImmediate` (or `setTimeout`): they are macrotasks, so the loop can process I/O and timers before the continuation. `nextTick` and `queueMicrotask` run before the loop moves on, so a loop that re-queues itself that way starves I/O completely. Microtasks are for ordering within the current turn, macrotasks are for yielding.",
        },
        {
          q: "What are hidden classes and why do they matter for Node performance?",
          a: "V8 gives objects with the same property names added in the same order a shared shape, so property access can be a cached offset instead of a dictionary lookup. Call sites that always see one shape are monomorphic and the optimiser can inline them. Creating objects with varying property order, adding properties later, or using `delete` produces many shapes (or dictionary mode) and megamorphic, slower code. Initialise all fields in the constructor in a fixed order, keep types consistent, and only worry about it on measured hot paths.",
        },
      ],
    },
    {
      id: "event-bus-capstone",
      title: "Capstone: a tested event bus",
      summary: "Design and build a small library: topics with wildcards, error isolation, async emit, AbortSignal and a backpressure-aware stream.",
      minutes: 75,
      theory: [
        {
          type: "p",
          text: "This capstone is how a senior interview often looks: \"design a small library, then make these tests pass\". The skill being tested is not syntax but **API design**: which guarantees the library makes, what happens on the unhappy path, and how you prove it with tests. You will build an in-process event bus in four steps; the test suite grows with every step.",
        },
        {
          type: "h",
          text: "Designing the API",
        },
        {
          type: "list",
          items: [
            "**Return an unsubscribe function** from `on`. It captures the exact subscription, so callers never need to keep the handler reference or call `off` with matching arguments, and it is the natural thing to return from a React `useEffect`.",
            "**Make cleanup composable**: accept `{ signal }` so one `AbortController` can tear down many subscriptions at once, and remove your own abort listeners when a subscription ends.",
            "**Document ordering**: handlers run in **registration order**, across exact and wildcard subscriptions. Predictable beats clever; if ordering is not guaranteed, people will depend on it anyway.",
            "**Define re-entrancy**: what happens when a handler subscribes, unsubscribes or emits during an emit? A good default: iterate over a **snapshot**, skip subscriptions that were removed in the meantime, and let newly added handlers see only later events.",
            "Keep the surface small. Every method (`on`, `once`, `off`, `emit`, `emitAsync`, `listenerCount`, `stream`) must justify itself, because each is a promise you must keep.",
          ],
        },
        {
          type: "h",
          text: "Error semantics",
        },
        {
          type: "p",
          text: "Node's `EventEmitter` lets the first throwing listener abort the emit, so later listeners silently never run. For a bus shared by independent modules that is a bug magnet. The better contract is **error isolation**: every matching handler runs, and failures are **collected and reported** once at the end as an `AggregateError` (a standard error type with an `errors` array).",
        },
        {
          type: "list",
          items: [
            "Synchronous `emit` runs handlers in order and throws an `AggregateError` afterwards if any failed. It returns how many handlers ran, which is handy in tests.",
            "`emitAsync` starts handlers in registration order, lets them run **concurrently**, waits for all of them with `Promise.allSettled` and rejects with an `AggregateError` if any threw or rejected. Do not use `Promise.all`: it rejects on the first failure and leaves the rest running unobserved.",
            "A handler that returns a promise to synchronous `emit` is a footgun: a rejection becomes an unhandled rejection. Document it and point people at `emitAsync`.",
          ],
        },
        {
          type: "warn",
          text: "Never swallow handler errors silently to \"be safe\". Isolation means every handler gets its turn, not that failures vanish. Surface them (`AggregateError`, an `error` hook or a logger) so that a broken subscriber is visible.",
        },
        {
          type: "h",
          text: "Topics and wildcards",
        },
        {
          type: "p",
          text: "Use dot-separated topics (`user.profile.updated`). In patterns, `*` matches exactly one segment and a trailing `#` matches everything below a prefix (this follows AMQP/MQTT-style routing). Matching splits both strings into segments and compares them one by one. If subscriptions grow into the thousands, replace the linear scan with a trie keyed by segment.",
        },
        {
          type: "h",
          text: "A pull-based stream with backpressure",
        },
        {
          type: "p",
          text: "Events are **push**-based, `for await` is **pull**-based. Bridging them needs a buffer, and an unbounded buffer is a memory leak waiting for a slow consumer. `stream(pattern, { highWaterMark, overflow })` returns an async iterator that subscribes immediately and buffers events. When the buffer is full it either **drops the oldest** events (good for telemetry and UI state where only the latest matters) or **fails** the stream (good when losing data is unacceptable). Closing the iterator (`break`, `return()`, an aborted signal) must unsubscribe.",
        },
        {
          type: "h",
          text: "Testing strategy",
        },
        {
          type: "list",
          items: [
            "Test **behaviours and guarantees**, not private fields: ordering, isolation, re-entrancy, cleanup, bounds.",
            "Count things instead of timing things: handler calls, `listenerCount`, `getEventListeners(signal, \"abort\").length`, dropped events.",
            "Test every unhappy path: throwing handlers, double unsubscribe, already-aborted signals, emitting with no subscribers.",
            "Grow the suite with the API (one `describe` per capability) and keep earlier tests green: that is what protects the guarantees when you add features.",
          ],
        },
        {
          type: "tip",
          text: "Before coding, write the one-paragraph contract for each method, including what it returns and when it throws. In an interview, saying the contract out loud while you write the first test is worth more than the implementation.",
        },
      ],
      example: {
        title: "A tiny bus: the contract the challenges extend",
        code: `class MiniBus {
  #handlers = new Map(); // topic -> Set of handlers, in insertion order

  on(topic, handler) {
    const set = this.#handlers.get(topic) ?? new Set();
    set.add(handler);
    this.#handlers.set(topic, set);
    return () => set.delete(handler);
  }

  emit(topic, payload) {
    const errors = [];
    for (const handler of [...(this.#handlers.get(topic) ?? [])]) {
      try {
        handler(payload, topic);
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length > 0) throw new AggregateError(errors, errors.length + " handler(s) failed");
  }
}

const bus = new MiniBus();
const unsubscribe = bus.on("greet", (name) => console.log("hello " + name));
bus.on("greet", () => {
  throw new Error("handler two is broken");
});
bus.on("greet", (name) => console.log("bye " + name));

try {
  bus.emit("greet", "ada");
} catch (error) {
  console.log(error.name, error.message);
  console.log(JSON.stringify(error.errors.map((e) => e.message)));
}

unsubscribe();
try {
  bus.emit("greet", "grace");
} catch (error) {
  console.log("still isolated:", error.errors.length);
}`,
        notes: [
          "The broken second handler does not prevent the third from running, and the failure is reported afterwards instead of being lost.",
          "Iterating over a copy (`[...set]`) is what makes unsubscribing or subscribing inside a handler safe.",
        ],
        output: `hello ada
bye ada
AggregateError 1 handler(s) failed
["handler two is broken"]
bye grace
still isolated: 1`,
      },
      challenges: [
        {
          id: "bus-core",
          title: "Step 1: on, once, off, emit",
          task: "Export `class EventBus` with: `on(pattern, handler)` and `once(pattern, handler)` returning an unsubscribe function (safe to call twice); `off(pattern, handler)`; `emit(topic, payload)` which calls `handler(payload, topic)` for matching handlers in **registration order** and returns how many ran; `listenerCount(pattern?)` (per pattern, or total without argument). An emit iterates a snapshot: handlers added during it wait for the next emit, handlers removed during it are skipped. Non-function handlers throw `TypeError`. In this step a topic matches only an identical pattern.",
          check: "test",
          starter: `export class EventBus {
  on(pattern, handler) {
    // TODO: register the handler; return a function that unsubscribes it
    throw new Error("TODO");
  }

  once(pattern, handler) {
    throw new Error("TODO");
  }

  off(pattern, handler) {
    throw new Error("TODO");
  }

  emit(topic, payload) {
    // TODO: call handler(payload, topic) for each match, in registration order; return how many ran
    throw new Error("TODO");
  }

  listenerCount(pattern) {
    throw new Error("TODO");
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { EventBus } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: on, once, off, emit", () => {
  test("delivers payload and topic to handlers and returns how many ran", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.created", (payload, topic) => seen.push([payload, topic]));
    assert.equal(bus.emit("user.created", { id: 1 }), 1);
    assert.deepEqual(seen, [[{ id: 1 }, "user.created"]]);
  });

  test("emitting a topic with no handlers returns 0", () => {
    assert.equal(new EventBus().emit("nobody.listens", 1), 0);
  });

  test("handlers run in registration order", () => {
    const bus = new EventBus();
    const order = [];
    bus.on("t", () => order.push("first"));
    bus.on("t", () => order.push("second"));
    bus.on("t", () => order.push("third"));
    bus.emit("t");
    assert.deepEqual(order, ["first", "second", "third"]);
  });

  test("topics are isolated", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("a", () => seen.push("a"));
    bus.on("b", () => seen.push("b"));
    bus.emit("b");
    assert.deepEqual(seen, ["b"]);
  });

  test("on() returns an unsubscribe function that is safe to call twice", () => {
    const bus = new EventBus();
    let calls = 0;
    const unsubscribe = bus.on("t", () => (calls += 1));
    bus.emit("t");
    unsubscribe();
    unsubscribe();
    bus.emit("t");
    assert.equal(calls, 1);
    assert.equal(bus.listenerCount("t"), 0);
  });

  test("off() removes a handler by reference", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.on("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 0);
  });

  test("once() fires a single time and off() accepts the original handler", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.once("t", handler);
    bus.emit("t");
    bus.emit("t");
    assert.equal(calls, 1);
    bus.once("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 1);
  });

  test("handlers added during an emit wait for the next emit", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("t", () => {
      seen.push("outer");
      bus.on("t", () => seen.push("added"));
    });
    bus.emit("t");
    assert.deepEqual(seen, ["outer"]);
    bus.emit("t");
    assert.deepEqual(seen, ["outer", "outer", "added"]);
  });

  test("a handler removed during an emit is skipped", () => {
    const bus = new EventBus();
    const seen = [];
    let unsubscribeSecond;
    bus.on("t", () => {
      seen.push("first");
      unsubscribeSecond();
    });
    unsubscribeSecond = bus.on("t", () => seen.push("second"));
    bus.emit("t");
    assert.deepEqual(seen, ["first"]);
  });

  test("listenerCount counts per pattern and in total", () => {
    const bus = new EventBus();
    bus.on("a", () => {});
    bus.on("a", () => {});
    bus.on("b", () => {});
    assert.equal(bus.listenerCount("a"), 2);
    assert.equal(bus.listenerCount("c"), 0);
    assert.equal(bus.listenerCount(), 3);
  });

  test("rejects handlers that are not functions", () => {
    assert.throws(() => new EventBus().on("t", "nope"), TypeError);
  });
});`,
          hints: [
            "Keep one array of subscription records `{ pattern, handler, once, active }`. Registration order is then simply array order.",
            "In `emit`, take a `filter`ed copy first. Inside the loop, skip records whose `active` flag is already false (removed by an earlier handler).",
            "For `once`, remove the record **before** invoking the handler. Return `() => this.#remove(record)` from `#add` and make `#remove` idempotent by checking `active`.",
          ],
          solution: `export class EventBus {
  #subscriptions = []; // registration order is delivery order

  on(pattern, handler) {
    return this.#add(pattern, handler, false);
  }

  once(pattern, handler) {
    return this.#add(pattern, handler, true);
  }

  off(pattern, handler) {
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === pattern && s.handler === handler)) {
      this.#remove(subscription);
    }
  }

  emit(topic, payload) {
    let invoked = 0;
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === topic)) {
      if (!subscription.active) continue; // removed by an earlier handler of this emit
      if (subscription.once) this.#remove(subscription);
      subscription.handler(payload, topic);
      invoked += 1;
    }
    return invoked;
  }

  listenerCount(pattern) {
    if (pattern === undefined) return this.#subscriptions.length;
    return this.#subscriptions.filter((s) => s.pattern === pattern).length;
  }

  #add(pattern, handler, once) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    const subscription = { pattern, handler, once, active: true };
    this.#subscriptions.push(subscription);
    return () => this.#remove(subscription);
  }

  #remove(subscription) {
    if (!subscription.active) return;
    subscription.active = false;
    const index = this.#subscriptions.indexOf(subscription);
    if (index >= 0) this.#subscriptions.splice(index, 1);
  }
}`,
          explain: "The `active` flag on each record is what makes re-entrancy cheap: the snapshot decides who is considered, the flag decides whether they still deserve to run. Removing a `once` subscription before calling it means a handler that emits the same topic again cannot trigger itself twice. One idempotent `#remove` shared by `off`, the unsubscribe function and `once` keeps all removal paths consistent.",
        },
        {
          id: "bus-wildcards",
          title: "Step 2: wildcard topics",
          task: "Patterns now support wildcards. Topics are dot-separated: `*` matches exactly **one** segment, and a trailing `#` matches the rest of the topic, including nothing (`user.#` matches `user`, `user.created` and `user.a.b`; `#` alone matches everything). Delivery order is still registration order across **all** matching subscriptions, exact and wildcard alike. `listenerCount` and `off` keep comparing the pattern string exactly.",
          check: "test",
          starter: `// TODO (step 2): teach emit to match wildcard patterns (write a matches(pattern, topic) helper).
export class EventBus {
  #subscriptions = []; // registration order is delivery order

  on(pattern, handler) {
    return this.#add(pattern, handler, false);
  }

  once(pattern, handler) {
    return this.#add(pattern, handler, true);
  }

  off(pattern, handler) {
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === pattern && s.handler === handler)) {
      this.#remove(subscription);
    }
  }

  emit(topic, payload) {
    let invoked = 0;
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === topic)) {
      if (!subscription.active) continue; // removed by an earlier handler of this emit
      if (subscription.once) this.#remove(subscription);
      subscription.handler(payload, topic);
      invoked += 1;
    }
    return invoked;
  }

  listenerCount(pattern) {
    if (pattern === undefined) return this.#subscriptions.length;
    return this.#subscriptions.filter((s) => s.pattern === pattern).length;
  }

  #add(pattern, handler, once) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    const subscription = { pattern, handler, once, active: true };
    this.#subscriptions.push(subscription);
    return () => this.#remove(subscription);
  }

  #remove(subscription) {
    if (!subscription.active) return;
    subscription.active = false;
    const index = this.#subscriptions.indexOf(subscription);
    if (index >= 0) this.#subscriptions.splice(index, 1);
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { EventBus } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: on, once, off, emit", () => {
  test("delivers payload and topic to handlers and returns how many ran", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.created", (payload, topic) => seen.push([payload, topic]));
    assert.equal(bus.emit("user.created", { id: 1 }), 1);
    assert.deepEqual(seen, [[{ id: 1 }, "user.created"]]);
  });

  test("emitting a topic with no handlers returns 0", () => {
    assert.equal(new EventBus().emit("nobody.listens", 1), 0);
  });

  test("handlers run in registration order", () => {
    const bus = new EventBus();
    const order = [];
    bus.on("t", () => order.push("first"));
    bus.on("t", () => order.push("second"));
    bus.on("t", () => order.push("third"));
    bus.emit("t");
    assert.deepEqual(order, ["first", "second", "third"]);
  });

  test("topics are isolated", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("a", () => seen.push("a"));
    bus.on("b", () => seen.push("b"));
    bus.emit("b");
    assert.deepEqual(seen, ["b"]);
  });

  test("on() returns an unsubscribe function that is safe to call twice", () => {
    const bus = new EventBus();
    let calls = 0;
    const unsubscribe = bus.on("t", () => (calls += 1));
    bus.emit("t");
    unsubscribe();
    unsubscribe();
    bus.emit("t");
    assert.equal(calls, 1);
    assert.equal(bus.listenerCount("t"), 0);
  });

  test("off() removes a handler by reference", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.on("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 0);
  });

  test("once() fires a single time and off() accepts the original handler", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.once("t", handler);
    bus.emit("t");
    bus.emit("t");
    assert.equal(calls, 1);
    bus.once("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 1);
  });

  test("handlers added during an emit wait for the next emit", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("t", () => {
      seen.push("outer");
      bus.on("t", () => seen.push("added"));
    });
    bus.emit("t");
    assert.deepEqual(seen, ["outer"]);
    bus.emit("t");
    assert.deepEqual(seen, ["outer", "outer", "added"]);
  });

  test("a handler removed during an emit is skipped", () => {
    const bus = new EventBus();
    const seen = [];
    let unsubscribeSecond;
    bus.on("t", () => {
      seen.push("first");
      unsubscribeSecond();
    });
    unsubscribeSecond = bus.on("t", () => seen.push("second"));
    bus.emit("t");
    assert.deepEqual(seen, ["first"]);
  });

  test("listenerCount counts per pattern and in total", () => {
    const bus = new EventBus();
    bus.on("a", () => {});
    bus.on("a", () => {});
    bus.on("b", () => {});
    assert.equal(bus.listenerCount("a"), 2);
    assert.equal(bus.listenerCount("c"), 0);
    assert.equal(bus.listenerCount(), 3);
  });

  test("rejects handlers that are not functions", () => {
    assert.throws(() => new EventBus().on("t", "nope"), TypeError);
  });
});

describe("step 2: wildcard topics", () => {
  test("* matches exactly one segment", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.*", (_, topic) => seen.push(topic));
    bus.emit("user.created");
    bus.emit("user.deleted");
    bus.emit("user");
    bus.emit("user.profile.updated");
    bus.emit("order.created");
    assert.deepEqual(seen, ["user.created", "user.deleted"]);
  });

  test("* can sit in the middle", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.on("order.*.paid", () => (calls += 1));
    bus.emit("order.42.paid");
    bus.emit("order.42.shipped");
    bus.emit("order.paid");
    assert.equal(calls, 1);
  });

  test("a trailing # matches the rest, including nothing", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.#", (_, topic) => seen.push(topic));
    for (const topic of ["user", "user.created", "user.profile.updated", "users", "order.created"]) bus.emit(topic);
    assert.deepEqual(seen, ["user", "user.created", "user.profile.updated"]);
  });

  test("# alone receives everything", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.on("#", () => (calls += 1));
    bus.emit("a");
    bus.emit("a.b.c");
    assert.equal(calls, 2);
  });

  test("exact and wildcard handlers run in registration order across patterns", () => {
    const bus = new EventBus();
    const order = [];
    bus.on("user.*", () => order.push("wildcard 1"));
    bus.on("user.created", () => order.push("exact"));
    bus.on("#", () => order.push("catch-all"));
    bus.on("user.*", () => order.push("wildcard 2"));
    assert.equal(bus.emit("user.created"), 4);
    assert.deepEqual(order, ["wildcard 1", "exact", "catch-all", "wildcard 2"]);
  });

  test("handlers receive the concrete topic, and once works with wildcards", () => {
    const bus = new EventBus();
    const topics = [];
    bus.once("job.*", (_, topic) => topics.push(topic));
    bus.emit("job.started");
    bus.emit("job.finished");
    assert.deepEqual(topics, ["job.started"]);
  });

  test("listenerCount and off use the pattern string exactly", () => {
    const bus = new EventBus();
    const handler = () => {};
    bus.on("user.*", handler);
    assert.equal(bus.listenerCount("user.*"), 1);
    assert.equal(bus.listenerCount("user.created"), 0);
    bus.off("user.created", handler);
    assert.equal(bus.listenerCount("user.*"), 1);
    bus.off("user.*", handler);
    assert.equal(bus.listenerCount("user.*"), 0);
  });
});`,
          hints: [
            "Write `matches(pattern, topic)`: split both on `\".\"` and walk the pattern's segments.",
            "Inside the walk: a `#` segment succeeds only when it is the last one; otherwise the topic must still have a segment at that position, and it must equal the pattern's segment unless that is `*`. At the end, both must have the same length.",
            "Because all subscriptions live in one array, using `matches` in the `filter` automatically preserves registration order across patterns.",
          ],
          solution: `// "*" matches exactly one segment; a trailing "#" matches the rest (including nothing).
function matches(pattern, topic) {
  if (pattern === topic) return true;
  const patternParts = pattern.split(".");
  const topicParts = topic.split(".");
  for (let i = 0; i < patternParts.length; i += 1) {
    const part = patternParts[i];
    if (part === "#") return i === patternParts.length - 1;
    if (i >= topicParts.length) return false;
    if (part !== "*" && part !== topicParts[i]) return false;
  }
  return patternParts.length === topicParts.length;
}

export class EventBus {
  #subscriptions = []; // registration order is delivery order

  on(pattern, handler) {
    return this.#add(pattern, handler, false);
  }

  once(pattern, handler) {
    return this.#add(pattern, handler, true);
  }

  off(pattern, handler) {
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === pattern && s.handler === handler)) {
      this.#remove(subscription);
    }
  }

  emit(topic, payload) {
    let invoked = 0;
    for (const subscription of this.#subscriptions.filter((s) => matches(s.pattern, topic))) {
      if (!subscription.active) continue; // removed by an earlier handler of this emit
      if (subscription.once) this.#remove(subscription);
      subscription.handler(payload, topic);
      invoked += 1;
    }
    return invoked;
  }

  listenerCount(pattern) {
    if (pattern === undefined) return this.#subscriptions.length;
    return this.#subscriptions.filter((s) => s.pattern === pattern).length;
  }

  #add(pattern, handler, once) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    const subscription = { pattern, handler, once, active: true };
    this.#subscriptions.push(subscription);
    return () => this.#remove(subscription);
  }

  #remove(subscription) {
    if (!subscription.active) return;
    subscription.active = false;
    const index = this.#subscriptions.indexOf(subscription);
    if (index >= 0) this.#subscriptions.splice(index, 1);
  }
}`,
          explain: "Keeping a single ordered list (rather than a map per topic) is what gives the cross-pattern ordering guarantee for free. The cost is a linear scan per emit, which is fine for tens or hundreds of subscriptions; the theory section mentions the trie you would reach for at scale. Pure helpers like `matches` are also trivially unit-testable on their own.",
        },
        {
          id: "bus-errors-async",
          title: "Step 3: error isolation and emitAsync",
          task: "Add **error isolation** to `emit`: a throwing handler must not stop the others. After all matching handlers ran, if any threw, throw an `AggregateError` whose `errors` are the thrown values in handler order and whose message is `<n> handler(s) failed for topic <topic>`. A `once` handler that throws is still removed. Add `async emitAsync(topic, payload)`: start all matching handlers in registration order **without waiting for each other**, await all of them (`Promise.allSettled`), resolve with the number of handlers, or reject with the same kind of `AggregateError` (sync throws and async rejections alike, in handler order).",
          check: "test",
          starter: `// TODO (step 3): isolate handler errors in emit and add emitAsync.
// "*" matches exactly one segment; a trailing "#" matches the rest (including nothing).
function matches(pattern, topic) {
  if (pattern === topic) return true;
  const patternParts = pattern.split(".");
  const topicParts = topic.split(".");
  for (let i = 0; i < patternParts.length; i += 1) {
    const part = patternParts[i];
    if (part === "#") return i === patternParts.length - 1;
    if (i >= topicParts.length) return false;
    if (part !== "*" && part !== topicParts[i]) return false;
  }
  return patternParts.length === topicParts.length;
}

export class EventBus {
  #subscriptions = []; // registration order is delivery order

  on(pattern, handler) {
    return this.#add(pattern, handler, false);
  }

  once(pattern, handler) {
    return this.#add(pattern, handler, true);
  }

  off(pattern, handler) {
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === pattern && s.handler === handler)) {
      this.#remove(subscription);
    }
  }

  emit(topic, payload) {
    let invoked = 0;
    for (const subscription of this.#subscriptions.filter((s) => matches(s.pattern, topic))) {
      if (!subscription.active) continue; // removed by an earlier handler of this emit
      if (subscription.once) this.#remove(subscription);
      subscription.handler(payload, topic);
      invoked += 1;
    }
    return invoked;
  }

  listenerCount(pattern) {
    if (pattern === undefined) return this.#subscriptions.length;
    return this.#subscriptions.filter((s) => s.pattern === pattern).length;
  }

  #add(pattern, handler, once) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    const subscription = { pattern, handler, once, active: true };
    this.#subscriptions.push(subscription);
    return () => this.#remove(subscription);
  }

  #remove(subscription) {
    if (!subscription.active) return;
    subscription.active = false;
    const index = this.#subscriptions.indexOf(subscription);
    if (index >= 0) this.#subscriptions.splice(index, 1);
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { EventBus } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: on, once, off, emit", () => {
  test("delivers payload and topic to handlers and returns how many ran", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.created", (payload, topic) => seen.push([payload, topic]));
    assert.equal(bus.emit("user.created", { id: 1 }), 1);
    assert.deepEqual(seen, [[{ id: 1 }, "user.created"]]);
  });

  test("emitting a topic with no handlers returns 0", () => {
    assert.equal(new EventBus().emit("nobody.listens", 1), 0);
  });

  test("handlers run in registration order", () => {
    const bus = new EventBus();
    const order = [];
    bus.on("t", () => order.push("first"));
    bus.on("t", () => order.push("second"));
    bus.on("t", () => order.push("third"));
    bus.emit("t");
    assert.deepEqual(order, ["first", "second", "third"]);
  });

  test("topics are isolated", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("a", () => seen.push("a"));
    bus.on("b", () => seen.push("b"));
    bus.emit("b");
    assert.deepEqual(seen, ["b"]);
  });

  test("on() returns an unsubscribe function that is safe to call twice", () => {
    const bus = new EventBus();
    let calls = 0;
    const unsubscribe = bus.on("t", () => (calls += 1));
    bus.emit("t");
    unsubscribe();
    unsubscribe();
    bus.emit("t");
    assert.equal(calls, 1);
    assert.equal(bus.listenerCount("t"), 0);
  });

  test("off() removes a handler by reference", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.on("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 0);
  });

  test("once() fires a single time and off() accepts the original handler", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.once("t", handler);
    bus.emit("t");
    bus.emit("t");
    assert.equal(calls, 1);
    bus.once("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 1);
  });

  test("handlers added during an emit wait for the next emit", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("t", () => {
      seen.push("outer");
      bus.on("t", () => seen.push("added"));
    });
    bus.emit("t");
    assert.deepEqual(seen, ["outer"]);
    bus.emit("t");
    assert.deepEqual(seen, ["outer", "outer", "added"]);
  });

  test("a handler removed during an emit is skipped", () => {
    const bus = new EventBus();
    const seen = [];
    let unsubscribeSecond;
    bus.on("t", () => {
      seen.push("first");
      unsubscribeSecond();
    });
    unsubscribeSecond = bus.on("t", () => seen.push("second"));
    bus.emit("t");
    assert.deepEqual(seen, ["first"]);
  });

  test("listenerCount counts per pattern and in total", () => {
    const bus = new EventBus();
    bus.on("a", () => {});
    bus.on("a", () => {});
    bus.on("b", () => {});
    assert.equal(bus.listenerCount("a"), 2);
    assert.equal(bus.listenerCount("c"), 0);
    assert.equal(bus.listenerCount(), 3);
  });

  test("rejects handlers that are not functions", () => {
    assert.throws(() => new EventBus().on("t", "nope"), TypeError);
  });
});

describe("step 2: wildcard topics", () => {
  test("* matches exactly one segment", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.*", (_, topic) => seen.push(topic));
    bus.emit("user.created");
    bus.emit("user.deleted");
    bus.emit("user");
    bus.emit("user.profile.updated");
    bus.emit("order.created");
    assert.deepEqual(seen, ["user.created", "user.deleted"]);
  });

  test("* can sit in the middle", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.on("order.*.paid", () => (calls += 1));
    bus.emit("order.42.paid");
    bus.emit("order.42.shipped");
    bus.emit("order.paid");
    assert.equal(calls, 1);
  });

  test("a trailing # matches the rest, including nothing", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.#", (_, topic) => seen.push(topic));
    for (const topic of ["user", "user.created", "user.profile.updated", "users", "order.created"]) bus.emit(topic);
    assert.deepEqual(seen, ["user", "user.created", "user.profile.updated"]);
  });

  test("# alone receives everything", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.on("#", () => (calls += 1));
    bus.emit("a");
    bus.emit("a.b.c");
    assert.equal(calls, 2);
  });

  test("exact and wildcard handlers run in registration order across patterns", () => {
    const bus = new EventBus();
    const order = [];
    bus.on("user.*", () => order.push("wildcard 1"));
    bus.on("user.created", () => order.push("exact"));
    bus.on("#", () => order.push("catch-all"));
    bus.on("user.*", () => order.push("wildcard 2"));
    assert.equal(bus.emit("user.created"), 4);
    assert.deepEqual(order, ["wildcard 1", "exact", "catch-all", "wildcard 2"]);
  });

  test("handlers receive the concrete topic, and once works with wildcards", () => {
    const bus = new EventBus();
    const topics = [];
    bus.once("job.*", (_, topic) => topics.push(topic));
    bus.emit("job.started");
    bus.emit("job.finished");
    assert.deepEqual(topics, ["job.started"]);
  });

  test("listenerCount and off use the pattern string exactly", () => {
    const bus = new EventBus();
    const handler = () => {};
    bus.on("user.*", handler);
    assert.equal(bus.listenerCount("user.*"), 1);
    assert.equal(bus.listenerCount("user.created"), 0);
    bus.off("user.created", handler);
    assert.equal(bus.listenerCount("user.*"), 1);
    bus.off("user.*", handler);
    assert.equal(bus.listenerCount("user.*"), 0);
  });
});

describe("step 3: error isolation and emitAsync", () => {
  test("a throwing handler does not stop the others; errors arrive as an AggregateError", () => {
    const bus = new EventBus();
    const seen = [];
    const boom = new Error("boom");
    bus.on("t", () => seen.push("first"));
    bus.on("t", () => {
      throw boom;
    });
    bus.on("t", () => seen.push("third"));
    assert.throws(
      () => bus.emit("t"),
      (error) => {
        assert.ok(error instanceof AggregateError);
        assert.deepEqual(error.errors, [boom]);
        assert.match(error.message, /1 handler\\(s\\) failed for topic t/);
        return true;
      }
    );
    assert.deepEqual(seen, ["first", "third"]);
  });

  test("all errors are collected in handler order", () => {
    const bus = new EventBus();
    const a = new Error("a");
    const b = new Error("b");
    bus.on("t", () => {
      throw a;
    });
    bus.on("t", () => {});
    bus.on("t", () => {
      throw b;
    });
    try {
      bus.emit("t");
      assert.fail("should have thrown");
    } catch (error) {
      assert.deepEqual(error.errors, [a, b]);
    }
  });

  test("a once handler that throws is still removed", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.once("t", () => {
      calls += 1;
      throw new Error("x");
    });
    assert.throws(() => bus.emit("t"), AggregateError);
    bus.emit("t");
    assert.equal(calls, 1);
  });

  test("emit without errors still returns the handler count", () => {
    const bus = new EventBus();
    bus.on("t", () => {});
    bus.on("t", () => {});
    assert.equal(bus.emit("t"), 2);
  });

  test("emitAsync waits for every handler and resolves with the count", async () => {
    const bus = new EventBus();
    const log = [];
    bus.on("t", async () => {
      await flush();
      log.push("slow done");
    });
    bus.on("t", async () => {
      log.push("fast done");
    });
    const count = await bus.emitAsync("t");
    assert.equal(count, 2);
    assert.deepEqual(log, ["fast done", "slow done"]);
  });

  test("emitAsync starts handlers in registration order without waiting for each other", async () => {
    const bus = new EventBus();
    const log = [];
    bus.on("t", async () => {
      log.push("start 1");
      await flush();
      log.push("end 1");
    });
    bus.on("t", async () => {
      log.push("start 2");
      await flush();
      log.push("end 2");
    });
    await bus.emitAsync("t");
    assert.deepEqual(log, ["start 1", "start 2", "end 1", "end 2"]);
  });

  test("emitAsync collects sync throws and async rejections, and every handler still finishes", async () => {
    const bus = new EventBus();
    const syncError = new Error("sync");
    const asyncError = new Error("async");
    let finished = false;
    bus.on("t", () => {
      throw syncError;
    });
    bus.on("t", async () => {
      await flush();
      throw asyncError;
    });
    bus.on("t", async () => {
      await flush();
      await flush();
      finished = true;
    });
    await assert.rejects(bus.emitAsync("t"), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.deepEqual(error.errors, [syncError, asyncError]);
      return true;
    });
    assert.equal(finished, true, "the slow healthy handler was awaited too");
  });

  test("emitAsync supports wildcards and once", async () => {
    const bus = new EventBus();
    let calls = 0;
    bus.once("job.*", async () => {
      calls += 1;
    });
    assert.equal(await bus.emitAsync("job.a"), 1);
    assert.equal(await bus.emitAsync("job.b"), 0);
    assert.equal(calls, 1);
  });
});`,
          hints: [
            "Wrap `subscription.handler(payload, topic)` in try/catch and push the error to an array; throw the `AggregateError` only after the loop.",
            "For `emitAsync`, convert each handler call into a promise with a helper that does `try { return Promise.resolve(handler(...)) } catch (e) { return Promise.reject(e) }`, so sync throws and async rejections look the same.",
            "`Promise.allSettled` never rejects. Filter its results for `status === \"rejected\"` and map to `reason`; the order matches the order the handlers were started in.",
          ],
          solution: `// "*" matches exactly one segment; a trailing "#" matches the rest (including nothing).
function matches(pattern, topic) {
  if (pattern === topic) return true;
  const patternParts = pattern.split(".");
  const topicParts = topic.split(".");
  for (let i = 0; i < patternParts.length; i += 1) {
    const part = patternParts[i];
    if (part === "#") return i === patternParts.length - 1;
    if (i >= topicParts.length) return false;
    if (part !== "*" && part !== topicParts[i]) return false;
  }
  return patternParts.length === topicParts.length;
}

export class EventBus {
  #subscriptions = []; // registration order is delivery order

  on(pattern, handler) {
    return this.#add(pattern, handler, false);
  }

  once(pattern, handler) {
    return this.#add(pattern, handler, true);
  }

  off(pattern, handler) {
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === pattern && s.handler === handler)) {
      this.#remove(subscription);
    }
  }

  emit(topic, payload) {
    const errors = [];
    let invoked = 0;
    for (const subscription of this.#matching(topic)) {
      if (!subscription.active) continue;
      if (subscription.once) this.#remove(subscription);
      invoked += 1;
      try {
        subscription.handler(payload, topic);
      } catch (error) {
        errors.push(error); // isolate: the remaining handlers must still run
      }
    }
    if (errors.length > 0) throw this.#aggregate(topic, errors);
    return invoked;
  }

  async emitAsync(topic, payload) {
    const started = [];
    for (const subscription of this.#matching(topic)) {
      if (!subscription.active) continue;
      if (subscription.once) this.#remove(subscription);
      started.push(this.#start(subscription, payload, topic));
    }
    const outcomes = await Promise.allSettled(started);
    const errors = outcomes.filter((o) => o.status === "rejected").map((o) => o.reason);
    if (errors.length > 0) throw this.#aggregate(topic, errors);
    return started.length;
  }

  listenerCount(pattern) {
    if (pattern === undefined) return this.#subscriptions.length;
    return this.#subscriptions.filter((s) => s.pattern === pattern).length;
  }

  #matching(topic) {
    return this.#subscriptions.filter((s) => matches(s.pattern, topic));
  }

  #start(subscription, payload, topic) {
    try {
      return Promise.resolve(subscription.handler(payload, topic));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  #aggregate(topic, errors) {
    return new AggregateError(errors, errors.length + " handler(s) failed for topic " + topic);
  }

  #add(pattern, handler, once) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    const subscription = { pattern, handler, once, active: true };
    this.#subscriptions.push(subscription);
    return () => this.#remove(subscription);
  }

  #remove(subscription) {
    if (!subscription.active) return;
    subscription.active = false;
    const index = this.#subscriptions.indexOf(subscription);
    if (index >= 0) this.#subscriptions.splice(index, 1);
  }
}`,
          explain: "Isolation turns \"first error wins and silently disables everyone after it\" into \"every subscriber is served and every failure is reported\". `allSettled` is the async counterpart: with `Promise.all` the first rejection would reject early while slower handlers still ran with nobody watching them. Both paths share the same snapshot, `once` and aggregate helpers, so the sync and async variants cannot drift apart.",
        },
        {
          id: "bus-signal-stream",
          title: "Step 4: AbortSignal and a backpressure-aware stream",
          task: "(1) `on` and `once` accept `{ signal }` as a third argument: aborting unsubscribes, an already-aborted signal never subscribes, and the bus removes its own `abort` listener when the subscription ends in any way (manual unsubscribe, `once` firing). (2) `stream(pattern, { signal, highWaterMark = Infinity, overflow = \"drop-oldest\" })` returns an async iterator yielding `{ topic, payload }`. It **subscribes immediately**, buffers events while nobody is waiting, waits when empty, and exposes a `dropped` getter. When the buffer already holds `highWaterMark` events: `\"drop-oldest\"` discards the oldest (counting it in `dropped`); `\"error\"` fails the stream (the next `next()` rejects with an error whose message contains `overflow`) and unsubscribes. `return()` (e.g. `break`) and aborting `signal` unsubscribe and end the stream.",
          check: "test",
          starter: `// TODO (step 4): add { signal } support to on/once and the stream() method.
// "*" matches exactly one segment; a trailing "#" matches the rest (including nothing).
function matches(pattern, topic) {
  if (pattern === topic) return true;
  const patternParts = pattern.split(".");
  const topicParts = topic.split(".");
  for (let i = 0; i < patternParts.length; i += 1) {
    const part = patternParts[i];
    if (part === "#") return i === patternParts.length - 1;
    if (i >= topicParts.length) return false;
    if (part !== "*" && part !== topicParts[i]) return false;
  }
  return patternParts.length === topicParts.length;
}

export class EventBus {
  #subscriptions = []; // registration order is delivery order

  on(pattern, handler) {
    return this.#add(pattern, handler, false);
  }

  once(pattern, handler) {
    return this.#add(pattern, handler, true);
  }

  off(pattern, handler) {
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === pattern && s.handler === handler)) {
      this.#remove(subscription);
    }
  }

  emit(topic, payload) {
    const errors = [];
    let invoked = 0;
    for (const subscription of this.#matching(topic)) {
      if (!subscription.active) continue;
      if (subscription.once) this.#remove(subscription);
      invoked += 1;
      try {
        subscription.handler(payload, topic);
      } catch (error) {
        errors.push(error); // isolate: the remaining handlers must still run
      }
    }
    if (errors.length > 0) throw this.#aggregate(topic, errors);
    return invoked;
  }

  async emitAsync(topic, payload) {
    const started = [];
    for (const subscription of this.#matching(topic)) {
      if (!subscription.active) continue;
      if (subscription.once) this.#remove(subscription);
      started.push(this.#start(subscription, payload, topic));
    }
    const outcomes = await Promise.allSettled(started);
    const errors = outcomes.filter((o) => o.status === "rejected").map((o) => o.reason);
    if (errors.length > 0) throw this.#aggregate(topic, errors);
    return started.length;
  }

  listenerCount(pattern) {
    if (pattern === undefined) return this.#subscriptions.length;
    return this.#subscriptions.filter((s) => s.pattern === pattern).length;
  }

  #matching(topic) {
    return this.#subscriptions.filter((s) => matches(s.pattern, topic));
  }

  #start(subscription, payload, topic) {
    try {
      return Promise.resolve(subscription.handler(payload, topic));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  #aggregate(topic, errors) {
    return new AggregateError(errors, errors.length + " handler(s) failed for topic " + topic);
  }

  #add(pattern, handler, once) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    const subscription = { pattern, handler, once, active: true };
    this.#subscriptions.push(subscription);
    return () => this.#remove(subscription);
  }

  #remove(subscription) {
    if (!subscription.active) return;
    subscription.active = false;
    const index = this.#subscriptions.indexOf(subscription);
    if (index >= 0) this.#subscriptions.splice(index, 1);
  }
}`,
          tests: `import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { EventBus } from "./main.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("step 1: on, once, off, emit", () => {
  test("delivers payload and topic to handlers and returns how many ran", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.created", (payload, topic) => seen.push([payload, topic]));
    assert.equal(bus.emit("user.created", { id: 1 }), 1);
    assert.deepEqual(seen, [[{ id: 1 }, "user.created"]]);
  });

  test("emitting a topic with no handlers returns 0", () => {
    assert.equal(new EventBus().emit("nobody.listens", 1), 0);
  });

  test("handlers run in registration order", () => {
    const bus = new EventBus();
    const order = [];
    bus.on("t", () => order.push("first"));
    bus.on("t", () => order.push("second"));
    bus.on("t", () => order.push("third"));
    bus.emit("t");
    assert.deepEqual(order, ["first", "second", "third"]);
  });

  test("topics are isolated", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("a", () => seen.push("a"));
    bus.on("b", () => seen.push("b"));
    bus.emit("b");
    assert.deepEqual(seen, ["b"]);
  });

  test("on() returns an unsubscribe function that is safe to call twice", () => {
    const bus = new EventBus();
    let calls = 0;
    const unsubscribe = bus.on("t", () => (calls += 1));
    bus.emit("t");
    unsubscribe();
    unsubscribe();
    bus.emit("t");
    assert.equal(calls, 1);
    assert.equal(bus.listenerCount("t"), 0);
  });

  test("off() removes a handler by reference", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.on("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 0);
  });

  test("once() fires a single time and off() accepts the original handler", () => {
    const bus = new EventBus();
    let calls = 0;
    const handler = () => (calls += 1);
    bus.once("t", handler);
    bus.emit("t");
    bus.emit("t");
    assert.equal(calls, 1);
    bus.once("t", handler);
    bus.off("t", handler);
    bus.emit("t");
    assert.equal(calls, 1);
  });

  test("handlers added during an emit wait for the next emit", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("t", () => {
      seen.push("outer");
      bus.on("t", () => seen.push("added"));
    });
    bus.emit("t");
    assert.deepEqual(seen, ["outer"]);
    bus.emit("t");
    assert.deepEqual(seen, ["outer", "outer", "added"]);
  });

  test("a handler removed during an emit is skipped", () => {
    const bus = new EventBus();
    const seen = [];
    let unsubscribeSecond;
    bus.on("t", () => {
      seen.push("first");
      unsubscribeSecond();
    });
    unsubscribeSecond = bus.on("t", () => seen.push("second"));
    bus.emit("t");
    assert.deepEqual(seen, ["first"]);
  });

  test("listenerCount counts per pattern and in total", () => {
    const bus = new EventBus();
    bus.on("a", () => {});
    bus.on("a", () => {});
    bus.on("b", () => {});
    assert.equal(bus.listenerCount("a"), 2);
    assert.equal(bus.listenerCount("c"), 0);
    assert.equal(bus.listenerCount(), 3);
  });

  test("rejects handlers that are not functions", () => {
    assert.throws(() => new EventBus().on("t", "nope"), TypeError);
  });
});

describe("step 2: wildcard topics", () => {
  test("* matches exactly one segment", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.*", (_, topic) => seen.push(topic));
    bus.emit("user.created");
    bus.emit("user.deleted");
    bus.emit("user");
    bus.emit("user.profile.updated");
    bus.emit("order.created");
    assert.deepEqual(seen, ["user.created", "user.deleted"]);
  });

  test("* can sit in the middle", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.on("order.*.paid", () => (calls += 1));
    bus.emit("order.42.paid");
    bus.emit("order.42.shipped");
    bus.emit("order.paid");
    assert.equal(calls, 1);
  });

  test("a trailing # matches the rest, including nothing", () => {
    const bus = new EventBus();
    const seen = [];
    bus.on("user.#", (_, topic) => seen.push(topic));
    for (const topic of ["user", "user.created", "user.profile.updated", "users", "order.created"]) bus.emit(topic);
    assert.deepEqual(seen, ["user", "user.created", "user.profile.updated"]);
  });

  test("# alone receives everything", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.on("#", () => (calls += 1));
    bus.emit("a");
    bus.emit("a.b.c");
    assert.equal(calls, 2);
  });

  test("exact and wildcard handlers run in registration order across patterns", () => {
    const bus = new EventBus();
    const order = [];
    bus.on("user.*", () => order.push("wildcard 1"));
    bus.on("user.created", () => order.push("exact"));
    bus.on("#", () => order.push("catch-all"));
    bus.on("user.*", () => order.push("wildcard 2"));
    assert.equal(bus.emit("user.created"), 4);
    assert.deepEqual(order, ["wildcard 1", "exact", "catch-all", "wildcard 2"]);
  });

  test("handlers receive the concrete topic, and once works with wildcards", () => {
    const bus = new EventBus();
    const topics = [];
    bus.once("job.*", (_, topic) => topics.push(topic));
    bus.emit("job.started");
    bus.emit("job.finished");
    assert.deepEqual(topics, ["job.started"]);
  });

  test("listenerCount and off use the pattern string exactly", () => {
    const bus = new EventBus();
    const handler = () => {};
    bus.on("user.*", handler);
    assert.equal(bus.listenerCount("user.*"), 1);
    assert.equal(bus.listenerCount("user.created"), 0);
    bus.off("user.created", handler);
    assert.equal(bus.listenerCount("user.*"), 1);
    bus.off("user.*", handler);
    assert.equal(bus.listenerCount("user.*"), 0);
  });
});

describe("step 3: error isolation and emitAsync", () => {
  test("a throwing handler does not stop the others; errors arrive as an AggregateError", () => {
    const bus = new EventBus();
    const seen = [];
    const boom = new Error("boom");
    bus.on("t", () => seen.push("first"));
    bus.on("t", () => {
      throw boom;
    });
    bus.on("t", () => seen.push("third"));
    assert.throws(
      () => bus.emit("t"),
      (error) => {
        assert.ok(error instanceof AggregateError);
        assert.deepEqual(error.errors, [boom]);
        assert.match(error.message, /1 handler\\(s\\) failed for topic t/);
        return true;
      }
    );
    assert.deepEqual(seen, ["first", "third"]);
  });

  test("all errors are collected in handler order", () => {
    const bus = new EventBus();
    const a = new Error("a");
    const b = new Error("b");
    bus.on("t", () => {
      throw a;
    });
    bus.on("t", () => {});
    bus.on("t", () => {
      throw b;
    });
    try {
      bus.emit("t");
      assert.fail("should have thrown");
    } catch (error) {
      assert.deepEqual(error.errors, [a, b]);
    }
  });

  test("a once handler that throws is still removed", () => {
    const bus = new EventBus();
    let calls = 0;
    bus.once("t", () => {
      calls += 1;
      throw new Error("x");
    });
    assert.throws(() => bus.emit("t"), AggregateError);
    bus.emit("t");
    assert.equal(calls, 1);
  });

  test("emit without errors still returns the handler count", () => {
    const bus = new EventBus();
    bus.on("t", () => {});
    bus.on("t", () => {});
    assert.equal(bus.emit("t"), 2);
  });

  test("emitAsync waits for every handler and resolves with the count", async () => {
    const bus = new EventBus();
    const log = [];
    bus.on("t", async () => {
      await flush();
      log.push("slow done");
    });
    bus.on("t", async () => {
      log.push("fast done");
    });
    const count = await bus.emitAsync("t");
    assert.equal(count, 2);
    assert.deepEqual(log, ["fast done", "slow done"]);
  });

  test("emitAsync starts handlers in registration order without waiting for each other", async () => {
    const bus = new EventBus();
    const log = [];
    bus.on("t", async () => {
      log.push("start 1");
      await flush();
      log.push("end 1");
    });
    bus.on("t", async () => {
      log.push("start 2");
      await flush();
      log.push("end 2");
    });
    await bus.emitAsync("t");
    assert.deepEqual(log, ["start 1", "start 2", "end 1", "end 2"]);
  });

  test("emitAsync collects sync throws and async rejections, and every handler still finishes", async () => {
    const bus = new EventBus();
    const syncError = new Error("sync");
    const asyncError = new Error("async");
    let finished = false;
    bus.on("t", () => {
      throw syncError;
    });
    bus.on("t", async () => {
      await flush();
      throw asyncError;
    });
    bus.on("t", async () => {
      await flush();
      await flush();
      finished = true;
    });
    await assert.rejects(bus.emitAsync("t"), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.deepEqual(error.errors, [syncError, asyncError]);
      return true;
    });
    assert.equal(finished, true, "the slow healthy handler was awaited too");
  });

  test("emitAsync supports wildcards and once", async () => {
    const bus = new EventBus();
    let calls = 0;
    bus.once("job.*", async () => {
      calls += 1;
    });
    assert.equal(await bus.emitAsync("job.a"), 1);
    assert.equal(await bus.emitAsync("job.b"), 0);
    assert.equal(calls, 1);
  });
});

async function take(iterator, count) {
  const items = [];
  for (let i = 0; i < count; i += 1) {
    const result = await iterator.next();
    if (result.done) break;
    items.push(result.value);
  }
  return items;
}

describe("step 4: AbortSignal and stream()", () => {
  test("on() with a signal unsubscribes when the signal aborts", () => {
    const bus = new EventBus();
    const controller = new AbortController();
    let calls = 0;
    bus.on("t", () => (calls += 1), { signal: controller.signal });
    bus.emit("t");
    controller.abort();
    bus.emit("t");
    assert.equal(calls, 1);
    assert.equal(bus.listenerCount("t"), 0);
  });

  test("an already-aborted signal never subscribes", () => {
    const bus = new EventBus();
    const controller = new AbortController();
    controller.abort();
    const unsubscribe = bus.on("t", () => {}, { signal: controller.signal });
    assert.equal(bus.listenerCount("t"), 0);
    unsubscribe();
  });

  test("abort listeners are removed after manual unsubscribe and after once fires", () => {
    const bus = new EventBus();
    const controller = new AbortController();
    const unsubscribe = bus.on("a", () => {}, { signal: controller.signal });
    bus.once("b", () => {}, { signal: controller.signal });
    assert.equal(getEventListeners(controller.signal, "abort").length, 2);
    unsubscribe();
    bus.emit("b");
    assert.equal(getEventListeners(controller.signal, "abort").length, 0);
  });

  test("stream() yields { topic, payload } events in order and waits when empty", async () => {
    const bus = new EventBus();
    const stream = bus.stream("job.*");
    const pending = stream.next();
    bus.emit("job.started", 1);
    bus.emit("job.finished", 2);
    assert.deepEqual((await pending).value, { topic: "job.started", payload: 1 });
    assert.deepEqual((await stream.next()).value, { topic: "job.finished", payload: 2 });
    await stream.return();
  });

  test("stream() subscribes immediately, so early events are buffered", async () => {
    const bus = new EventBus();
    const stream = bus.stream("t");
    bus.emit("t", "early");
    assert.equal(bus.listenerCount("t"), 1);
    assert.equal((await stream.next()).value.payload, "early");
    await stream.return();
  });

  test("breaking out of for await unsubscribes", async () => {
    const bus = new EventBus();
    const stream = bus.stream("t");
    setImmediate(() => {
      bus.emit("t", 1);
      bus.emit("t", 2);
    });
    for await (const event of stream) {
      if (event.payload === 1) break;
    }
    assert.equal(bus.listenerCount("t"), 0);
  });

  test("aborting the signal ends the stream and unsubscribes", async () => {
    const bus = new EventBus();
    const controller = new AbortController();
    const stream = bus.stream("t", { signal: controller.signal });
    const pending = stream.next();
    controller.abort();
    assert.deepEqual(await pending, { value: undefined, done: true });
    assert.equal(bus.listenerCount("t"), 0);
    assert.equal(getEventListeners(controller.signal, "abort").length, 0);
  });

  test("backpressure: drop-oldest keeps the newest highWaterMark events", async () => {
    const bus = new EventBus();
    const stream = bus.stream("t", { highWaterMark: 2 });
    for (let i = 1; i <= 5; i += 1) bus.emit("t", i);
    assert.equal(stream.dropped, 3);
    assert.deepEqual((await take(stream, 2)).map((event) => event.payload), [4, 5]);
    await stream.return();
  });

  test("backpressure: overflow 'error' fails the stream and unsubscribes", async () => {
    const bus = new EventBus();
    const stream = bus.stream("t", { highWaterMark: 1, overflow: "error" });
    bus.emit("t", 1);
    bus.emit("t", 2);
    await assert.rejects(stream.next(), /overflow/);
    assert.equal(bus.listenerCount("t"), 0);
    assert.deepEqual(await stream.next(), { value: undefined, done: true });
  });

  test("a consumer that keeps up never triggers overflow", async () => {
    const bus = new EventBus();
    const stream = bus.stream("t", { highWaterMark: 1, overflow: "error" });
    for (let i = 0; i < 10; i += 1) {
      const next = stream.next();
      bus.emit("t", i);
      assert.equal((await next).value.payload, i);
    }
    await stream.return();
  });

  test("a failing handler elsewhere does not break a stream subscriber", async () => {
    const bus = new EventBus();
    const stream = bus.stream("t");
    bus.on("t", () => {
      throw new Error("other handler");
    });
    assert.throws(() => bus.emit("t", "x"), AggregateError);
    assert.equal((await stream.next()).value.payload, "x");
    await stream.return();
  });
});`,
          hints: [
            "In `#add`, return a no-op when `signal.aborted`. Otherwise register `signal.addEventListener(\"abort\", unsubscribe, { once: true })` and store a `cleanup` function on the record that removes it again; call `cleanup` from `#remove`.",
            "For `stream`, keep a `buffer` array and a `waiting` array of resolvers. The subscription handler hands the event to a waiting consumer if there is one, otherwise applies the overflow policy and pushes onto the buffer.",
            "Write one `finish()` that marks the stream closed, unsubscribes, removes the abort listener and resolves any waiting `next()` with `done: true`. Use it for `return()`, abort and the `\"error\"` overflow.",
          ],
          solution: `// "*" matches exactly one segment; a trailing "#" matches the rest (including nothing).
function matches(pattern, topic) {
  if (pattern === topic) return true;
  const patternParts = pattern.split(".");
  const topicParts = topic.split(".");
  for (let i = 0; i < patternParts.length; i += 1) {
    const part = patternParts[i];
    if (part === "#") return i === patternParts.length - 1;
    if (i >= topicParts.length) return false;
    if (part !== "*" && part !== topicParts[i]) return false;
  }
  return patternParts.length === topicParts.length;
}

export class EventBus {
  #subscriptions = []; // registration order is delivery order

  on(pattern, handler, options = {}) {
    return this.#add(pattern, handler, false, options.signal);
  }

  once(pattern, handler, options = {}) {
    return this.#add(pattern, handler, true, options.signal);
  }

  off(pattern, handler) {
    for (const subscription of this.#subscriptions.filter((s) => s.pattern === pattern && s.handler === handler)) {
      this.#remove(subscription);
    }
  }

  emit(topic, payload) {
    const errors = [];
    let invoked = 0;
    for (const subscription of this.#matching(topic)) {
      if (!subscription.active) continue;
      if (subscription.once) this.#remove(subscription);
      invoked += 1;
      try {
        subscription.handler(payload, topic);
      } catch (error) {
        errors.push(error); // isolate: the remaining handlers must still run
      }
    }
    if (errors.length > 0) throw this.#aggregate(topic, errors);
    return invoked;
  }

  async emitAsync(topic, payload) {
    const started = [];
    for (const subscription of this.#matching(topic)) {
      if (!subscription.active) continue;
      if (subscription.once) this.#remove(subscription);
      started.push(this.#start(subscription, payload, topic));
    }
    const outcomes = await Promise.allSettled(started);
    const errors = outcomes.filter((o) => o.status === "rejected").map((o) => o.reason);
    if (errors.length > 0) throw this.#aggregate(topic, errors);
    return started.length;
  }

  listenerCount(pattern) {
    if (pattern === undefined) return this.#subscriptions.length;
    return this.#subscriptions.filter((s) => s.pattern === pattern).length;
  }

  stream(pattern, { signal, highWaterMark = Infinity, overflow = "drop-oldest" } = {}) {
    const buffer = [];
    const waiting = [];
    let closed = false;
    let failure = null;
    let dropped = 0;

    const finish = () => {
      if (closed) return;
      closed = true;
      unsubscribe();
      signal?.removeEventListener("abort", finish);
      for (const resolve of waiting.splice(0)) resolve({ value: undefined, done: true });
    };

    const unsubscribe = this.on(pattern, (payload, topic) => {
      const event = { topic, payload };
      const consumer = waiting.shift();
      if (consumer) {
        consumer({ value: event, done: false });
        return;
      }
      if (buffer.length >= highWaterMark) {
        if (overflow === "error") {
          failure = new Error("stream overflow: consumer is too slow");
          buffer.length = 0;
          finish();
          return;
        }
        buffer.shift(); // drop-oldest keeps the freshest events
        dropped += 1;
      }
      buffer.push(event);
    });

    if (signal?.aborted) finish();
    else signal?.addEventListener("abort", finish, { once: true });

    return {
      next() {
        if (failure) {
          const error = failure;
          failure = null;
          return Promise.reject(error);
        }
        if (buffer.length > 0) return Promise.resolve({ value: buffer.shift(), done: false });
        if (closed) return Promise.resolve({ value: undefined, done: true });
        return new Promise((resolve) => waiting.push(resolve));
      },
      async return() {
        finish();
        buffer.length = 0;
        return { value: undefined, done: true };
      },
      get dropped() {
        return dropped;
      },
      [Symbol.asyncIterator]() {
        return this;
      },
    };
  }

  #matching(topic) {
    return this.#subscriptions.filter((s) => matches(s.pattern, topic));
  }

  #start(subscription, payload, topic) {
    try {
      return Promise.resolve(subscription.handler(payload, topic));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  #aggregate(topic, errors) {
    return new AggregateError(errors, errors.length + " handler(s) failed for topic " + topic);
  }

  #add(pattern, handler, once, signal) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    if (signal?.aborted) return () => {};
    const subscription = { pattern, handler, once, active: true, cleanup: undefined };
    const unsubscribe = () => this.#remove(subscription);
    if (signal) {
      signal.addEventListener("abort", unsubscribe, { once: true });
      subscription.cleanup = () => signal.removeEventListener("abort", unsubscribe);
    }
    this.#subscriptions.push(subscription);
    return unsubscribe;
  }

  #remove(subscription) {
    if (!subscription.active) return;
    subscription.active = false;
    const index = this.#subscriptions.indexOf(subscription);
    if (index >= 0) this.#subscriptions.splice(index, 1);
    subscription.cleanup?.(); // do not leave abort listeners on long-lived signals
  }
}`,
          explain: "The bus now has the three cleanup paths production code needs: an unsubscribe function, an `AbortSignal` for bulk teardown, and iterator `return()`. Bounding the buffer converts the stream from a latent memory leak into an explicit policy decision (lose old data, or fail loudly). Notice how little new machinery step 4 needed: the signal support reuses `#remove`, and the stream is built on the public `on`, which is a good sign the core API was designed well.",
        },
      ],
      interview: [
        {
          q: "Compare your bus's error semantics with Node's `EventEmitter`. Why choose isolation plus `AggregateError`?",
          a: "With `EventEmitter`, a listener that throws aborts `emit`, so later listeners are skipped and the emitter's caller sees an error that belongs to someone else's subscriber. That couples unrelated modules through ordering. Isolation runs every handler, then reports all failures together in an `AggregateError` so nothing is lost and the caller can log, rethrow or ignore them deliberately. The trade-off is that `emit` can now throw after side effects have happened, so callers must treat it as \"delivered, with failures\", not \"not delivered\".",
        },
        {
          q: "How would you stop a slow subscriber from exhausting memory in an event-driven system?",
          a: "Bound every buffer and choose a policy: drop oldest (latest-wins data such as metrics or UI state), drop newest, block the producer through a promise-returning `push`, or fail the subscription. Expose the drop count so it is observable, and unsubscribe consumers that stop. For cross-process systems the same idea appears as queue length limits, consumer lag alerts and dead-letter queues.",
        },
        {
          q: "What would you change to make this bus scale to 50,000 subscriptions or run across processes?",
          a: "Replace the linear pattern scan with a segment trie so a publish touches only matching branches; keep a registration sequence number to preserve ordering when merging results. Across processes an in-memory bus becomes a broker (Redis pub/sub or Streams, NATS, Kafka). Then you must add what the in-process version gets for free: serialisation, at-least-once delivery with idempotent handlers, ordering per key, and backpressure through consumer groups.",
        },
      ],
    },
  ],
};

export default level;
