// JavaScript · Level 4 — Advanced. Schema: see src/data/practice/index.js.
// Code runs with plain Node as ES modules (main.js, and main.test.js for check "test").
// Time-based challenges are tested with mock timers from node:test, so nothing really waits.
const level = {
  id: "js-advanced",
  title: "Advanced",
  summary: "Functional patterns, debounce and throttle, Proxy and Symbols, regular expressions, immutability and binary data.",
  lessons: [
    {
      id: "functional-patterns",
      title: "Functional patterns",
      summary: "Higher-order functions, currying, compose and pipe, memoization and once: the toolkit behind every utility library.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "Functions in JavaScript are **first-class values**: you can store them in variables, pass them as arguments and return them from other functions. A function that takes or returns a function is a **higher-order function**. `map`, `filter`, `reduce`, `setTimeout` and every Express middleware are higher-order functions, and almost every \"implement X from scratch\" interview question is one too.",
        },
        {
          type: "h",
          text: "Pure functions and side effects",
        },
        {
          type: "p",
          text: "A **pure function** returns the same output for the same input and touches nothing outside itself: no mutation of arguments, no `Date.now()`, no network, no logging. A **side effect** is anything else a call does besides returning a value. Pure functions are trivial to test, safe to cache and safe to run in any order, which is why the tools in this lesson (`memoize`, `compose`) only make sense for them.",
        },
        {
          type: "code",
          label: "Pure vs impure",
          code: `// impure: mutates its argument and depends on hidden state
let tax = 0.18;
const addTaxBad = (order) => { order.total = order.total * (1 + tax); return order; };

// pure: new object out, everything it needs comes in as an argument
const addTax = (order, rate) => ({ ...order, total: order.total * (1 + rate) });`,
        },
        {
          type: "h",
          text: "Currying and partial application",
        },
        {
          type: "p",
          text: "**Currying** turns `f(a, b, c)` into `f(a)(b)(c)`: a chain of functions that each take one argument. **Partial application** fixes some arguments now and leaves the rest for later (`f.bind(null, a)` does that). People mix the two up; a general `curry` helper supports both because it keeps collecting arguments until it has `fn.length` of them.",
        },
        {
          type: "code",
          label: "Curry, partial application and bind",
          code: `const add3 = (a, b, c) => a + b + c;
const curried = curry(add3);        // you will write curry in this lesson
curried(1)(2)(3);                    // 6
curried(1, 2)(3);                    // 6  (several arguments at once is fine)

const add10 = add3.bind(null, 10);   // partial application, no helper needed
add10(1, 2);                         // 13

// Currying pays off when the first argument is configuration:
const hasRole = (role) => (user) => user.roles.includes(role);
users.filter(hasRole("admin"));`,
        },
        {
          type: "warn",
          text: "`fn.length` counts only the parameters **before** the first default value or rest parameter, so `curry` cannot work out the arity of `(a, b = 2) => ...` or `(...args) => ...`. Real libraries let you pass the arity explicitly: `curry(fn, 3)`.",
        },
        {
          type: "h",
          text: "compose and pipe",
        },
        {
          type: "p",
          text: "`pipe(f, g, h)(x)` runs left to right: `h(g(f(x)))`. `compose(f, g, h)(x)` runs right to left, like mathematical notation: `f(g(h(x)))`. Both are a `reduce` over a list of functions. Use whichever reads better; `pipe` matches the order you would read the steps in.",
        },
        {
          type: "code",
          label: "pipe is a reduce",
          code: `const pipe = (...fns) => (x) => fns.reduce((acc, fn) => fn(acc), x);
const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);

const slug = pipe(
  (s) => s.trim(),
  (s) => s.toLowerCase(),
  (s) => s.replaceAll(" ", "-"),
);
slug("  Hello World ");   // "hello-world"`,
        },
        {
          type: "tip",
          text: "Only the **first** function in a pipeline may take several arguments; every other one receives exactly the previous result. That is why currying and compose go together: curry a function until it takes one argument, then drop it into the pipeline.",
        },
        {
          type: "h",
          text: "Point-free style, and when it hurts",
        },
        {
          type: "p",
          text: "**Point-free** code never names its data: `ids.map(String)` instead of `ids.map((id) => String(id))`. It is lovely when the function already has the right shape and a trap when it does not. The classic example is `[\"1\", \"2\", \"3\"].map(parseInt)`, which returns `[1, NaN, NaN]` because `map` passes `(value, index, array)` and `parseInt` reads the index as the radix. If a reader has to stop and work out which arguments flow where, add the arrow function.",
        },
        {
          type: "h",
          text: "Memoization",
        },
        {
          type: "p",
          text: "**Memoization** caches a function's results by its arguments, trading memory for speed. It is only correct for pure functions. The interesting design decision is the **cache key**: `JSON.stringify(args)` is a good default, but it drops `undefined`, cannot handle circular objects, and treats objects with the same content as the same key. When keys are objects and should be compared by identity, use a `WeakMap` so the cache does not keep them alive.",
        },
        {
          type: "code",
          label: "Pitfalls to name in an interview",
          code: `const slow = (n) => n * 2;
const fast = memoize(slow);

// 1. if (cache[key]) is wrong for results like 0, "" or undefined. Use cache.has(key).
// 2. An unbounded cache is a memory leak. Cap it (LRU) or give entries a TTL.
// 3. Memoizing an async function caches the *promise*, so a rejection is cached too.
// 4. Memoizing an impure function (Date.now, Math.random) freezes its first answer.
// 5. A Map keeps insertion order, which makes a cheap LRU: delete + set on every hit.`,
        },
        {
          type: "h",
          text: "once, immutability helpers and transducers",
        },
        {
          type: "p",
          text: "`once(fn)` runs `fn` on the first call and returns that same result forever after; it is the right tool for lazy initialisation and for \"close the connection\" handlers that might fire twice. Functional code also prefers **immutable updates**: spread (`{ ...user, age: 31 }`), `toSorted`, `with` and `structuredClone` return new values instead of changing old ones, so the previous state stays valid for undo and for change detection (`prev !== next`).",
        },
        {
          type: "p",
          text: "A **transducer** is a composable transformation (`map`, `filter`, `take`) that is independent of the collection it runs on. Chaining `.map().filter()` builds an intermediate array per step; a transducer, or a lazy iterator pipeline, does one pass with no intermediates. You rarely need one, but being able to say that in one sentence is a good signal.",
        },
      ],
      example: {
        title: "pipe, curry and memoize in one program",
        code: `const pipe = (...fns) => (x) => fns.reduce((acc, fn) => fn(acc), x);

const curry = (fn) => function curried(...args) {
  return args.length >= fn.length ? fn(...args) : (...more) => curried(...args, ...more);
};

const memoize = (fn) => {
  const cache = new Map();
  return (arg) => {
    if (!cache.has(arg)) cache.set(arg, fn(arg));
    return cache.get(arg);
  };
};

const add = curry((a, b) => a + b);
const multiply = curry((a, b) => a * b);
const addTax = pipe(multiply(2), add(5));
console.log(addTax(10));

let calls = 0;
const square = memoize((n) => { calls++; return n * n; });
console.log(square(4), square(4), square(5));
console.log("calls:", calls);

console.log(["1", "2", "3"].map(parseInt));
console.log(["1", "2", "3"].map((s) => parseInt(s, 10)));`,
        output: `25
16 16 25
calls: 2
[ 1, NaN, NaN ]
[ 1, 2, 3 ]`,
        notes: [
          "`multiply(2)` is a partially applied function waiting for its second argument, so it slots straight into `pipe`.",
          "`calls` is 2, not 3: the second `square(4)` came from the cache.",
          "The last two lines show why point-free is risky: `parseInt` receives the array index as its radix.",
        ],
      },
      challenges: [
        {
          id: "compose-pipe",
          title: "compose and pipe",
          task: "Implement `compose(...fns)` (right to left) and `pipe(...fns)` (left to right). Both return a function of one argument; with no functions they return their input unchanged.",
          starter: `// TODO: compose(f, g, h)(x) is f(g(h(x))); pipe(f, g, h)(x) is h(g(f(x)))
const compose = (...fns) => (x) => x;
const pipe = (...fns) => (x) => x;

const trim = (s) => s.trim();
const upper = (s) => s.toUpperCase();
const exclaim = (s) => s + "!";

console.log(compose(exclaim, upper, trim)("  hello "));
console.log(pipe(trim, upper, exclaim)("  hello "));
console.log(pipe()(42));
console.log(compose(Math.sqrt, Math.abs)(-16));
console.log(pipe(trim, (s) => s.length)("  four  "));`,
          expected: `HELLO!
HELLO!
42
4
4`,
          hints: [
            "Both are a `reduce` over the functions, with the input as the starting value.",
            "`pipe` uses `reduce` (left to right); `compose` uses `reduceRight`.",
            "With an empty list `reduce` returns the starting value, which gives the identity behaviour for free.",
          ],
          solution: `const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);
const pipe = (...fns) => (x) => fns.reduce((acc, fn) => fn(acc), x);

const trim = (s) => s.trim();
const upper = (s) => s.toUpperCase();
const exclaim = (s) => s + "!";

console.log(compose(exclaim, upper, trim)("  hello "));
console.log(pipe(trim, upper, exclaim)("  hello "));
console.log(pipe()(42));
console.log(compose(Math.sqrt, Math.abs)(-16));
console.log(pipe(trim, (s) => s.length)("  four  "));`,
          explain: "`compose` is `pipe` with the list reversed, so `reduceRight` is all the difference there is. Passing the input as the initial value of `reduce` means an empty list simply returns it. Note that `pipe(trim, ...)` hands each function exactly one argument, which is why `compose(Math.sqrt, Math.abs)` works even though `Math.abs` could accept more.",
        },
        {
          id: "curry",
          title: "Implement curry",
          task: "Export `curry(fn)` from `main.js`. The curried function collects arguments over any number of calls (one at a time or several at once) and calls `fn` as soon as it has at least `fn.length` of them. Partially applied functions must be reusable: calling one twice must not share state. Make the tests pass.",
          check: "test",
          starter: `export function curry(fn) {
  // TODO: collect arguments until there are fn.length of them
  return fn;
}`,
          tests: `import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { curry } from "./main.js";

const add3 = (a, b, c) => a + b + c;

test("accepts arguments one at a time", () => {
  assert.equal(curry(add3)(1)(2)(3), 6);
});

test("accepts several arguments at once", () => {
  const curried = curry(add3);
  assert.equal(curried(1, 2)(3), 6);
  assert.equal(curried(1)(2, 3), 6);
  assert.equal(curried(1, 2, 3), 6);
});

test("passes extra arguments through to the original function", () => {
  const spy = mock.fn((a, b) => [a, b]);
  assert.deepEqual(curry(spy)(1)(2), [1, 2]);
  assert.deepEqual(spy.mock.calls[0].arguments, [1, 2]);
});

test("a partially applied function can be reused", () => {
  const add1 = curry(add3)(1);
  assert.equal(add1(2)(3), 6);
  assert.equal(add1(10)(20), 31);
});

test("preserves this", () => {
  const counter = { base: 100, add: curry(function (a, b) { return this.base + a + b; }) };
  assert.equal(counter.add(1, 2), 103);
});
`,
          hints: [
            "Return a function `curried(...args)`. If `args.length >= fn.length`, call `fn` and return its result.",
            "Otherwise return a new function that takes `...more` and calls `curried` with `[...args, ...more]`.",
            "Use `fn.apply(this, args)` and an inner `function` (not an arrow) if you want `this` to survive.",
          ],
          solution: `export function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn.apply(this, args);
    return (...more) => curried.apply(this, [...args, ...more]);
  };
}`,
          explain: "Each call builds a fresh `args` array with the spread operator instead of pushing into a shared one, so `add1` can be called many times without interference. Comparing with `>=` rather than `===` lets callers pass extra arguments in one go. The inner arrow function inherits `this` from `curried`, which in turn gets it from the call site.",
        },
        {
          id: "once",
          title: "Implement once",
          task: "Export `once(fn)`. The first call runs `fn` with its arguments and `this`; every later call returns that **same result** and does not call `fn` again, even when the result was `undefined` and even when `fn` threw (the error is rethrown each time).",
          check: "test",
          starter: `export function once(fn) {
  // TODO: run fn only the first time
  return fn;
}`,
          tests: `import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { once } from "./main.js";

test("calls the function only once and caches the result", () => {
  const spy = mock.fn((a, b) => a + b);
  const init = once(spy);
  assert.equal(init(1, 2), 3);
  assert.equal(init(10, 20), 3);
  assert.equal(spy.mock.callCount(), 1);
});

test("a result of undefined still counts as called", () => {
  const spy = mock.fn(() => undefined);
  const run = once(spy);
  run();
  run();
  assert.equal(spy.mock.callCount(), 1);
});

test("keeps this from the first call", () => {
  const obj = { n: 7, get: once(function () { return this.n; }) };
  assert.equal(obj.get(), 7);
});

test("a throwing function is not retried and rethrows the same error", () => {
  const boom = new Error("boom");
  const spy = mock.fn(() => { throw boom; });
  const run = once(spy);
  assert.throws(run, (err) => err === boom);
  assert.throws(run, (err) => err === boom);
  assert.equal(spy.mock.callCount(), 1);
});
`,
          hints: [
            "A `called` boolean is more reliable than checking whether the stored result is `undefined`.",
            "Wrap the first call in `try`/`catch`, store the error, and rethrow it on every call.",
          ],
          solution: `export function once(fn) {
  let called = false;
  let result;
  let failure;
  return function (...args) {
    if (!called) {
      called = true;
      try {
        result = fn.apply(this, args);
      } catch (err) {
        failure = { err };
      }
    }
    if (failure) throw failure.err;
    return result;
  };
}`,
          explain: "The `called` flag is set **before** running `fn` so that a re-entrant call cannot run it twice. The error is wrapped in an object (`{ err }`) so that throwing a falsy value still counts as a failure. Lodash's `once` does not cache errors; deciding that is a design choice worth stating out loud.",
        },
        {
          id: "memoize",
          title: "Memoize with a resolver and an LRU limit",
          task: "Export `memoize(fn, { resolver, maxSize })`. The cache key is `resolver(...args)` and defaults to `JSON.stringify(args)`. Results of `undefined` must be cached. With `maxSize`, evict the **least recently used** entry when the cache grows past it; reading an entry refreshes it.",
          check: "test",
          starter: `export function memoize(fn, { resolver = (...args) => JSON.stringify(args), maxSize = Infinity } = {}) {
  // TODO: cache results by resolver(...args); evict the least recently used entry past maxSize
  return fn;
}`,
          tests: `import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { memoize } from "./main.js";

test("computes once per distinct arguments", () => {
  const spy = mock.fn((a, b) => a + b);
  const add = memoize(spy);
  assert.equal(add(1, 2), 3);
  assert.equal(add(1, 2), 3);
  assert.equal(add(2, 1), 3);
  assert.equal(spy.mock.callCount(), 2);
});

test("the default key tells 1 and \\"1\\" apart", () => {
  const spy = mock.fn((x) => typeof x);
  const kind = memoize(spy);
  assert.equal(kind(1), "number");
  assert.equal(kind("1"), "string");
  assert.equal(spy.mock.callCount(), 2);
});

test("caches undefined and falsy results", () => {
  const spy = mock.fn(() => undefined);
  const nothing = memoize(spy);
  nothing();
  nothing();
  assert.equal(spy.mock.callCount(), 1);
});

test("a custom resolver chooses the key", () => {
  const spy = mock.fn((user) => user.name.toUpperCase());
  const shout = memoize(spy, { resolver: (user) => user.id });
  assert.equal(shout({ id: 1, name: "ann" }), "ANN");
  assert.equal(shout({ id: 1, name: "changed" }), "ANN");
  assert.equal(spy.mock.callCount(), 1);
});

test("evicts the least recently used entry past maxSize", () => {
  const spy = mock.fn((n) => n * 10);
  const f = memoize(spy, { maxSize: 2 });
  f(1); f(2);
  f(1);            // refreshes 1, so 2 is now the oldest
  f(3);            // evicts 2
  assert.equal(spy.mock.callCount(), 3);
  f(1);            // still cached
  assert.equal(spy.mock.callCount(), 3);
  f(2);            // was evicted, recomputed
  assert.equal(spy.mock.callCount(), 4);
});
`,
          hints: [
            "Use a `Map` and `cache.has(key)` (not `if (cache.get(key))`) so falsy results are cached.",
            "A `Map` iterates in insertion order. On a hit, `delete` the key and `set` it again to move it to the end.",
            "After inserting, if `cache.size > maxSize`, delete `cache.keys().next().value`, the oldest key.",
          ],
          solution: `export function memoize(fn, { resolver = (...args) => JSON.stringify(args), maxSize = Infinity } = {}) {
  const cache = new Map();
  return function (...args) {
    const key = resolver(...args);
    if (cache.has(key)) {
      const hit = cache.get(key);
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    const value = fn.apply(this, args);
    cache.set(key, value);
    if (cache.size > maxSize) cache.delete(cache.keys().next().value);
    return value;
  };
}`,
          explain: "`Map` remembers insertion order, so the first key is always the least recently used one once hits re-insert their key at the end. That gives an O(1) LRU in a dozen lines. `has` instead of a truthiness check is what makes `undefined`, `0` and `\"\"` cacheable. If `fn` returns a promise, this caches the promise itself, so rejected promises stay cached; evict on rejection in real code.",
          leetcode: "lru-cache",
        },
      ],
      interview: [
        {
          q: "What is the difference between currying and partial application?",
          a: "Currying converts an n-ary function into a chain of unary functions: `f(a, b, c)` becomes `f(a)(b)(c)`. Partial application fixes some arguments and returns a function for the rest: `f.bind(null, a)`. A general `curry` helper supports both because it collects arguments across calls until it has enough.",
        },
        {
          q: "How would you implement memoize, and what can go wrong?",
          a: "Keep a `Map` from a cache key to the result, check it with `has`, and call the function on a miss. Pitfalls: the key (JSON.stringify drops undefined and fails on cycles), falsy results (use `has`), unbounded growth (LRU or TTL), caching rejected promises, and memoizing impure functions.",
        },
        {
          q: "Why does `[\"1\", \"2\", \"3\"].map(parseInt)` return `[1, NaN, NaN]`?",
          a: "`map` calls the callback with `(value, index, array)`, and `parseInt(string, radix)` takes the index as its radix: `parseInt(\"2\", 1)` is `NaN`, and radix 2 cannot parse `\"3\"`. Wrap it (`(s) => parseInt(s, 10)`) or use `Number`.",
        },
      ],
    },
    {
      id: "debounce-throttle",
      title: "Debounce, throttle & schedulers",
      summary: "Control how often a function runs: debounce, throttle, cancel and flush, and a rate-limited scheduler, tested with mock timers.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "Some events fire far more often than your code can afford to react to them: keystrokes, window resizes, scroll events, file-system watchers, retries. **Debounce** and **throttle** are the two standard ways to tame them. They look alike and are asked about together, so know the difference cold.",
        },
        {
          type: "list",
          items: [
            "**Debounce** waits for quiet: the function runs only after `wait` ms have passed **without a new call**. Every call resets the timer. Use it for search-as-you-type, auto-save and \"after the user stops resizing\".",
            "**Throttle** limits the rate: the function runs **at most once per `wait` ms**, no matter how many calls arrive. Use it for scroll handlers, progress reporting and mouse-move tracking, where you still want regular updates while events keep coming.",
          ],
        },
        {
          type: "code",
          label: "Timeline, wait = 100ms, calls at 0, 30, 60 and 90",
          code: `debounce:  calls  x    x    x    x
           runs                          ^ once, at 190ms (100ms after the last call)

throttle:  calls  x    x    x    x
           runs   ^                ^     at 0ms, and again at 100ms with the latest arguments`,
        },
        {
          type: "h",
          text: "Leading and trailing edge",
        },
        {
          type: "p",
          text: "The **trailing edge** (the default for debounce) runs the function at the end of the quiet period, with the **latest** arguments. The **leading edge** runs it immediately on the first call and ignores the rest until things go quiet; that suits \"disable the submit button on the first click\". Lodash exposes both as `{ leading, trailing }` options. A throttle is usually leading **and** trailing: it fires at once, then fires once more at the end of the window so the final value is never lost.",
        },
        {
          type: "h",
          text: "cancel and flush",
        },
        {
          type: "p",
          text: "A production debounce also needs two methods. `cancel()` drops the pending call (call it when a component unmounts, or you will run code against a dead page). `flush()` runs the pending call **now** (call it before navigating away so the last edit is saved). Both are properties on the returned function, which works because functions are objects.",
        },
        {
          type: "code",
          label: "Implementation shape of a debounce",
          code: `function debounce(fn, wait) {
  let timer = null;
  return function debounced(...args) {
    clearTimeout(timer);                       // every call restarts the countdown
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);                    // latest args, original this
    }, wait);
  };
}`,
        },
        {
          type: "warn",
          text: "Use a regular `function` (not an arrow) for the returned wrapper if you want to forward `this`, and use the **latest** arguments, not the first ones. Both are interview follow-ups.",
        },
        {
          type: "h",
          text: "Rate limiting vs debouncing",
        },
        {
          type: "p",
          text: "Debounce and throttle **drop** calls. A **rate limiter** does not drop anything: it **queues** work and starts at most N tasks per time window (an outbound API with a quota, a crawler that must stay polite). Server-side, the same idea appears as token bucket or sliding window limiters. If every call matters, you want a queue, not a debounce.",
        },
        {
          type: "h",
          text: "Testing timers without waiting",
        },
        {
          type: "p",
          text: "Real `setTimeout` makes tests slow and flaky. Node's test runner can replace the timer APIs with a fake clock: enable it, call your code, then advance time by hand. `mock.timers.tick(100)` fires every timer due within 100 ms, in order, and the code under test cannot tell the difference. Always `mock.timers.reset()` afterwards.",
        },
        {
          type: "code",
          label: "node:test mock timers",
          code: `import { test, mock, afterEach } from "node:test";

afterEach(() => mock.timers.reset());

test("fires after 100ms", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });   // fake timers and Date.now()
  const spy = mock.fn();
  setTimeout(spy, 100);
  mock.timers.tick(99);
  assert.equal(spy.mock.callCount(), 0);
  mock.timers.tick(1);
  assert.equal(spy.mock.callCount(), 1);
});`,
        },
        {
          type: "tip",
          text: "If you capture `setTimeout` in a variable at import time (`const { setTimeout } = globalThis`), the mock cannot replace it. Call the global at run time, as the examples here do.",
        },
      ],
      example: {
        title: "A debounce and a fake clock",
        code: `import { mock } from "node:test";

mock.timers.enable({ apis: ["setTimeout"] });

function debounce(fn, wait) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

const saved = [];
const save = debounce((text) => saved.push(text), 100);

save("h");
mock.timers.tick(50);
save("he");
mock.timers.tick(50);
save("hel");
console.log("after 100ms total:", saved);

mock.timers.tick(99);
console.log("99ms after last call:", saved);
mock.timers.tick(1);
console.log("100ms after last call:", saved);

mock.timers.reset();`,
        output: `after 100ms total: []
99ms after last call: []
100ms after last call: [ 'hel' ]`,
        notes: [
          "The fake clock makes the example instant and identical on every run: no real waiting.",
          "Three calls produced one save, with the **latest** text. The first two timers were cleared before they could fire.",
        ],
      },
      challenges: [
        {
          id: "debounce-basic",
          title: "Write debounce",
          task: "Export `debounce(fn, wait)`. The returned function postpones calling `fn` until `wait` ms after the **last** call, passing the arguments and `this` of that last call. Make the tests pass.",
          check: "test",
          starter: `export function debounce(fn, wait) {
  // TODO: clear the previous timer and start a new one on every call
  return fn;
}`,
          tests: `import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { debounce } from "./main.js";

afterEach(() => mock.timers.reset());
const useTimers = () => mock.timers.enable({ apis: ["setTimeout"] });

test("runs once, after the quiet period", () => {
  useTimers();
  const spy = mock.fn();
  const debounced = debounce(spy, 100);
  debounced();
  mock.timers.tick(99);
  assert.equal(spy.mock.callCount(), 0);
  mock.timers.tick(1);
  assert.equal(spy.mock.callCount(), 1);
});

test("every call restarts the timer and the latest arguments win", () => {
  useTimers();
  const spy = mock.fn();
  const debounced = debounce(spy, 100);
  debounced("a");
  mock.timers.tick(60);
  debounced("b");
  mock.timers.tick(60);
  assert.equal(spy.mock.callCount(), 0);
  debounced("c");
  mock.timers.tick(100);
  assert.equal(spy.mock.callCount(), 1);
  assert.deepEqual(spy.mock.calls[0].arguments, ["c"]);
});

test("separate bursts run separately", () => {
  useTimers();
  const spy = mock.fn();
  const debounced = debounce(spy, 50);
  debounced(1);
  mock.timers.tick(50);
  debounced(2);
  mock.timers.tick(50);
  assert.deepEqual(spy.mock.calls.map((call) => call.arguments[0]), [1, 2]);
});

test("forwards this", () => {
  useTimers();
  const box = { value: 5, read: debounce(function () { this.seen = this.value; }, 10) };
  box.read();
  mock.timers.tick(10);
  assert.equal(box.seen, 5);
});
`,
          hints: [
            "Keep `timer` in the closure. At the start of each call, `clearTimeout(timer)`; then assign a new `setTimeout`.",
            "Capture `args` (a rest parameter) and use `fn.apply(this, args)` inside the timer callback; an arrow callback keeps `this`.",
          ],
          solution: `export function debounce(fn, wait) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, wait);
  };
}`,
          explain: "Each call cancels the countdown the previous call started, so only the last call in a burst survives. The arrow function inside `setTimeout` closes over the outer `this` and `args`, which are the latest ones because older timers were cleared. Since `clearTimeout(null)` is a harmless no-op, no special case is needed for the first call.",
        },
        {
          id: "debounce-cancel-flush",
          title: "Add cancel and flush",
          task: "The `debounce` below already works. Add `debounced.cancel()` (drop the pending call) and `debounced.flush()` (run the pending call immediately and return its result; do nothing and return `undefined` if nothing is pending). After a cancel or flush, the old timer must never fire again.",
          check: "test",
          starter: `export function debounce(fn, wait) {
  let timer = null;
  let lastArgs;
  let lastThis;
  function invoke() {
    const args = lastArgs;
    const context = lastThis;
    timer = null;
    lastArgs = lastThis = undefined;
    return fn.apply(context, args);
  }
  function debounced(...args) {
    lastArgs = args;
    lastThis = this;
    clearTimeout(timer);
    timer = setTimeout(invoke, wait);
  }
  // TODO: debounced.cancel() drops the pending call
  // TODO: debounced.flush() runs the pending call now and returns its result
  return debounced;
}`,
          tests: `import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { debounce } from "./main.js";

afterEach(() => mock.timers.reset());
const useTimers = () => mock.timers.enable({ apis: ["setTimeout"] });

test("cancel drops the pending call", () => {
  useTimers();
  const spy = mock.fn();
  const debounced = debounce(spy, 100);
  debounced("x");
  debounced.cancel();
  mock.timers.tick(500);
  assert.equal(spy.mock.callCount(), 0);
});

test("the debounced function still works after cancel", () => {
  useTimers();
  const spy = mock.fn();
  const debounced = debounce(spy, 100);
  debounced("x");
  debounced.cancel();
  debounced("y");
  mock.timers.tick(100);
  assert.deepEqual(spy.mock.calls.map((call) => call.arguments[0]), ["y"]);
});

test("flush runs the pending call now, once, and returns its result", () => {
  useTimers();
  const spy = mock.fn((n) => n * 2);
  const debounced = debounce(spy, 100);
  debounced(21);
  assert.equal(debounced.flush(), 42);
  assert.equal(spy.mock.callCount(), 1);
  mock.timers.tick(500);
  assert.equal(spy.mock.callCount(), 1);
});

test("flush with nothing pending does nothing", () => {
  useTimers();
  const spy = mock.fn();
  const debounced = debounce(spy, 100);
  assert.equal(debounced.flush(), undefined);
  debounced("a");
  mock.timers.tick(100);
  assert.equal(debounced.flush(), undefined);
  assert.equal(spy.mock.callCount(), 1);
});
`,
          hints: [
            "`cancel` clears the timer, sets `timer = null` and forgets the saved arguments.",
            "`flush` should return early when `timer === null`; otherwise `clearTimeout(timer)` and call `invoke()` yourself.",
          ],
          solution: `export function debounce(fn, wait) {
  let timer = null;
  let lastArgs;
  let lastThis;
  function invoke() {
    const args = lastArgs;
    const context = lastThis;
    timer = null;
    lastArgs = lastThis = undefined;
    return fn.apply(context, args);
  }
  function debounced(...args) {
    lastArgs = args;
    lastThis = this;
    clearTimeout(timer);
    timer = setTimeout(invoke, wait);
  }
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
    lastArgs = lastThis = undefined;
  };
  debounced.flush = () => {
    if (timer === null) return undefined;
    clearTimeout(timer);
    return invoke();
  };
  return debounced;
}`,
          explain: "`timer === null` doubles as the \"is a call pending?\" flag, which is why `invoke` resets it first. `flush` must clear the timer before invoking, or the call would run twice. Note that the returned function cannot return `fn`'s result for a call that is still pending; `flush` is the way to get it.",
        },
        {
          id: "throttle",
          title: "Write throttle",
          task: "Export `throttle(fn, wait)` with leading and trailing edges. The first call runs immediately. Calls during the next `wait` ms are not run, but the **latest** of them runs once the window ends (and starts a new window). With no calls during the window, nothing extra runs.",
          check: "test",
          starter: `export function throttle(fn, wait) {
  // TODO: run now if no window is open; otherwise remember the latest call for the end of the window
  return fn;
}`,
          tests: `import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { throttle } from "./main.js";

afterEach(() => mock.timers.reset());
const useTimers = () => mock.timers.enable({ apis: ["setTimeout"] });

test("the first call runs immediately", () => {
  useTimers();
  const spy = mock.fn();
  const throttled = throttle(spy, 100);
  throttled("a");
  assert.equal(spy.mock.callCount(), 1);
});

test("calls inside the window collapse into one trailing call with the latest args", () => {
  useTimers();
  const spy = mock.fn();
  const throttled = throttle(spy, 100);
  throttled("a");
  mock.timers.tick(10);
  throttled("b");
  mock.timers.tick(10);
  throttled("c");
  assert.equal(spy.mock.callCount(), 1);
  mock.timers.tick(80);
  assert.deepEqual(spy.mock.calls.map((call) => call.arguments[0]), ["a", "c"]);
});

test("a trailing call opens a new window", () => {
  useTimers();
  const spy = mock.fn();
  const throttled = throttle(spy, 100);
  throttled(1);
  throttled(2);
  mock.timers.tick(100);          // trailing call with 2, new window until 200
  throttled(3);
  assert.equal(spy.mock.callCount(), 2);
  mock.timers.tick(100);
  assert.deepEqual(spy.mock.calls.map((call) => call.arguments[0]), [1, 2, 3]);
});

test("no calls in a window means no trailing call, and the next call is immediate", () => {
  useTimers();
  const spy = mock.fn();
  const throttled = throttle(spy, 100);
  throttled("a");
  mock.timers.tick(500);
  assert.equal(spy.mock.callCount(), 1);
  throttled("b");
  assert.equal(spy.mock.callCount(), 2);
});
`,
          hints: [
            "A non-null `timer` means a window is open. If it is `null`, call `fn` now and open a window.",
            "When a window is open, just store the latest `args` (and `this`) in variables.",
            "When the window timer fires: set `timer = null`; if there are stored arguments, run them through the same path as a fresh call so they open the next window.",
          ],
          solution: `export function throttle(fn, wait) {
  let timer = null;
  let pendingArgs = null;
  let pendingThis;

  function run(args, context) {
    timer = setTimeout(() => {
      timer = null;
      if (pendingArgs) {
        const nextArgs = pendingArgs;
        const nextThis = pendingThis;
        pendingArgs = null;
        run(nextArgs, nextThis);
      }
    }, wait);
    fn.apply(context, args);
  }

  return function (...args) {
    if (timer === null) {
      run(args, this);
    } else {
      pendingArgs = args;
      pendingThis = this;
    }
  };
}`,
          explain: "The timer is the window: while it exists, calls only overwrite the pending arguments, so a burst keeps just the latest one. When it fires, the trailing call goes through `run`, which opens a fresh window; that is what keeps the long-run rate at one call per `wait`. The window is opened before `fn` runs, so if `fn` calls the throttled function again, that call counts as inside the window instead of recursing.",
        },
        {
          id: "rate-limited-scheduler",
          title: "A rate-limited scheduler",
          task: "Export `createScheduler({ limit, interval })`, which returns `schedule(task)`. A task is a plain function. At most `limit` tasks may **start** per `interval` ms window; extra tasks wait in a FIFO queue and start as soon as the next window opens. The window begins when the first task starts. Nothing is dropped.",
          check: "test",
          starter: `export function createScheduler({ limit, interval }) {
  // TODO: queue tasks and start at most "limit" of them per interval
  return function schedule(task) {
    task();
  };
}`,
          tests: `import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createScheduler } from "./main.js";

afterEach(() => mock.timers.reset());
const useTimers = () => mock.timers.enable({ apis: ["setTimeout"] });

function makeRecorder() {
  const started = [];
  return { started, task: (name) => () => started.push(name) };
}

test("starts up to limit tasks immediately and queues the rest", () => {
  useTimers();
  const { started, task } = makeRecorder();
  const schedule = createScheduler({ limit: 2, interval: 100 });
  ["a", "b", "c", "d", "e"].forEach((name) => schedule(task(name)));
  assert.deepEqual(started, ["a", "b"]);
});

test("queued tasks start in order as windows open", () => {
  useTimers();
  const { started, task } = makeRecorder();
  const schedule = createScheduler({ limit: 2, interval: 100 });
  ["a", "b", "c", "d", "e"].forEach((name) => schedule(task(name)));
  mock.timers.tick(99);
  assert.deepEqual(started, ["a", "b"]);
  mock.timers.tick(1);
  assert.deepEqual(started, ["a", "b", "c", "d"]);
  mock.timers.tick(100);
  assert.deepEqual(started, ["a", "b", "c", "d", "e"]);
});

test("an idle scheduler starts new work immediately and keeps no timer running", () => {
  useTimers();
  const { started, task } = makeRecorder();
  const schedule = createScheduler({ limit: 1, interval: 100 });
  schedule(task("a"));
  mock.timers.tick(100);
  mock.timers.tick(100);
  schedule(task("b"));
  assert.deepEqual(started, ["a", "b"]);
});

test("tasks scheduled mid-window respect the budget", () => {
  useTimers();
  const { started, task } = makeRecorder();
  const schedule = createScheduler({ limit: 2, interval: 100 });
  schedule(task("a"));
  mock.timers.tick(40);
  schedule(task("b"));
  schedule(task("c"));
  assert.deepEqual(started, ["a", "b"]);
  mock.timers.tick(60);
  assert.deepEqual(started, ["a", "b", "c"]);
});
`,
          hints: [
            "Keep a `queue` array, a `startedInWindow` counter and a `timer`. A `drain()` function starts tasks while the queue is non-empty and the counter is below `limit`.",
            "Open the window (`setTimeout(reset, interval)`) when the first task of a window starts, if no timer exists.",
            "`reset` sets the counter to 0 and the timer to `null`, then calls `drain()` again.",
          ],
          solution: `export function createScheduler({ limit, interval }) {
  const queue = [];
  let startedInWindow = 0;
  let timer = null;

  function reset() {
    startedInWindow = 0;
    timer = null;
    drain();
  }

  function drain() {
    while (queue.length > 0 && startedInWindow < limit) {
      if (timer === null) timer = setTimeout(reset, interval);
      startedInWindow++;
      const task = queue.shift();
      task();
    }
  }

  return function schedule(task) {
    queue.push(task);
    drain();
  };
}`,
          explain: "This is a fixed-window limiter: a counter that a timer resets. `drain` is the single place where tasks start, called both when new work arrives and when a window ends, so queued tasks always go first. When the queue is empty at reset time no new timer is created, so an idle scheduler holds no timers and cannot keep Node alive. Fixed windows allow a burst of `2 * limit` across a boundary; a sliding window or token bucket smooths that out.",
        },
      ],
      interview: [
        {
          q: "What is the difference between debounce and throttle?",
          a: "Debounce waits until calls stop for `wait` ms and then runs once; a continuous stream of events can postpone it forever. Throttle runs at most once per `wait` ms while events keep arriving. Debounce suits \"react to the final value\" (search box), throttle suits \"react regularly during the activity\" (scroll position).",
        },
        {
          q: "How do you test code that uses setTimeout without waiting?",
          a: "Use a fake clock. In `node:test`, `mock.timers.enable({ apis: [\"setTimeout\", \"Date\"] })` replaces the timers, and `mock.timers.tick(ms)` advances time and fires due callbacks in order. Reset it after each test. Jest has `jest.useFakeTimers()` for the same job.",
        },
        {
          q: "How is a rate limiter different from a debounce?",
          a: "Debounce and throttle discard calls to reduce frequency. A rate limiter keeps every call and spaces them out, usually with a queue and a counter, token bucket or sliding window. Use it when each call is a real unit of work, such as requests to an API with a quota.",
        },
      ],
    },
    {
      id: "proxy-reflect-symbols",
      title: "Proxy, Reflect & Symbols",
      summary: "Intercept property access with Proxy and Reflect, build validation and reactive objects, and customise language behaviour with Symbols.",
      minutes: 45,
      theory: [
        {
          type: "p",
          text: "A **Proxy** wraps an object and lets you intercept the operations performed on it: reading a property, assigning one, `in`, `delete`, calling it as a function. It is the mechanism behind Vue 3's reactivity, MobX, validation layers and many mocking libraries. **Reflect** is its companion: a set of functions that perform the default version of each operation.",
        },
        {
          type: "code",
          label: "The shape of a Proxy",
          code: `const proxy = new Proxy(target, handler);

const handler = {
  get(target, key, receiver)          { return Reflect.get(target, key, receiver); },
  set(target, key, value, receiver)   { return Reflect.set(target, key, value, receiver); },
  has(target, key)                    { return Reflect.has(target, key); },          // key in proxy
  deleteProperty(target, key)         { return Reflect.deleteProperty(target, key); },
  ownKeys(target)                     { return Reflect.ownKeys(target); },           // Object.keys, for...in
  apply(target, thisArg, args)        { return Reflect.apply(target, thisArg, args); },   // proxy(...)
  construct(target, args)             { return Reflect.construct(target, args); },        // new proxy(...)
};`,
        },
        {
          type: "h",
          text: "Why Reflect?",
        },
        {
          type: "p",
          text: "Inside a trap, `Reflect.get(target, key, receiver)` does exactly what the unproxied operation would have done, including getters (`receiver` becomes `this`) and inheritance. Writing `target[key]` by hand loses the receiver and skips subtleties. `Reflect.set` also **returns a boolean** that the `set` trap must pass on.",
        },
        {
          type: "warn",
          text: "A `set` trap **must return `true`** for success. Returning a falsy value throws a `TypeError` in strict mode (which ES modules always are). Forgetting `return true` is the most common Proxy bug.",
        },
        {
          type: "h",
          text: "Common uses",
        },
        {
          type: "list",
          items: [
            "**Default values**: a `get` trap returns a fallback for missing keys instead of `undefined`.",
            "**Validation**: a `set` trap throws before an invalid value is stored.",
            "**Negative array indexes**: a `get` trap turns `arr[-1]` into `arr[arr.length - 1]`.",
            "**Observable / reactive objects**: a `set` trap notifies subscribers; a `get` trap can wrap nested objects lazily so changes deep in the tree are seen too.",
            "**Logging and tracing**: wrap an API object and log every method call; `apply` traps wrap functions the same way.",
          ],
        },
        {
          type: "code",
          label: "Negative indexes and default values",
          code: `const wrap = (arr) => new Proxy(arr, {
  get(target, key, receiver) {
    if (typeof key === "string" && /^-\\d+$/.test(key)) key = String(target.length + Number(key));
    return Reflect.get(target, key, receiver);
  },
});
wrap([1, 2, 3])[-1];   // 3

const counts = new Proxy({}, { get: (target, key) => (key in target ? target[key] : 0) });
counts.apples++;       // works without initialising: reads 0, writes 1`,
        },
        {
          type: "tip",
          text: "Property keys reach traps as **strings or symbols**, never numbers: `arr[1]` arrives as `\"1\"`. Always check `typeof key === \"string\"` before using string methods, because internals such as `Symbol.iterator` and `Symbol.toPrimitive` also flow through `get`.",
        },
        {
          type: "h",
          text: "Costs and limits",
        },
        {
          type: "p",
          text: "A proxied access is several times slower than a plain one and cannot be optimised like a normal property read, so keep proxies out of hot loops. Proxies are also invisible to identity: `proxy !== target`, and private fields (`#x`) and internal slots (`Map`, `Date`) break when `this` is a proxy because the proxy has no such slots; bind methods to the target for those. `Proxy.revocable` gives you a proxy you can switch off.",
        },
        {
          type: "h",
          text: "Symbols",
        },
        {
          type: "p",
          text: "A **Symbol** is a unique, immutable primitive used as a property key. `Symbol(\"id\")` is different from every other symbol even with the same description, so symbol keys never collide with string keys; they are skipped by `Object.keys`, `for...in` and `JSON.stringify`, which makes them a way to attach metadata without leaking it. `Symbol.for(\"app.id\")` looks up a **global registry**, so the same string gives the same symbol across modules.",
        },
        {
          type: "code",
          label: "Well-known symbols hook into the language",
          code: `class Temperature {
  constructor(celsius) { this.celsius = celsius; }

  [Symbol.toPrimitive](hint) {                // +t, String(t), t + 1 ...   hint: "number" | "string" | "default"
    return hint === "string" ? this.celsius + "C" : this.celsius;
  }
  get [Symbol.toStringTag]() { return "Temperature"; }   // Object.prototype.toString.call(t)
  *[Symbol.iterator]() { yield this.celsius; }           // for...of, spread, destructuring
  static [Symbol.hasInstance](value) {                   // value instanceof Temperature
    return typeof value?.celsius === "number";
  }
}`,
        },
        {
          type: "tip",
          text: "`Symbol.iterator` is how `for...of`, spread and `Array.from` work: any object with a `[Symbol.iterator]()` method returning an iterator is iterable. A generator method makes that a one-liner.",
        },
      ],
      example: {
        title: "A tracing proxy with default values",
        code: `const log = [];

function trace(target, name) {
  return new Proxy(target, {
    get(obj, key, receiver) {
      const value = Reflect.get(obj, key, receiver);
      if (typeof value !== "function") return value;
      return (...args) => {
        const result = value.apply(obj, args);
        log.push(name + "." + String(key) + "(" + args.join(",") + ") -> " + result);
        return result;
      };
    },
  });
}

const calculator = trace({ add: (a, b) => a + b, double: (n) => n * 2 }, "calc");
calculator.add(2, 3);
calculator.double(21);
console.log(log);

const withDefault = (obj, fallback) =>
  new Proxy(obj, { get: (target, key) => (key in target ? target[key] : fallback) });

const stock = withDefault({ apples: 3 }, 0);
console.log(stock.apples, stock.pears, "apples" in stock, "pears" in stock);

const id = Symbol("id");
const user = { name: "Asha", [id]: 42 };
console.log(Object.keys(user), JSON.stringify(user), user[id]);
console.log(Symbol("x") === Symbol("x"), Symbol.for("x") === Symbol.for("x"));`,
        output: `[ 'calc.add(2,3) -> 5', 'calc.double(21) -> 42' ]
3 0 true false
[ 'name' ] {"name":"Asha"} 42
false true`,
        notes: [
          "The tracing proxy wraps each method on read, so the log shows the arguments and the result of every call.",
          "`in` does not use the `get` trap: the default `has` still reports that \"pears\" is missing. You would add a `has` trap if you wanted `in` to agree.",
          "The symbol-keyed property is invisible to `Object.keys` and `JSON.stringify` but readable with the symbol.",
        ],
      },
      challenges: [
        {
          id: "well-known-symbols",
          title: "Make a class iterable and printable",
          task: "Finish `IntRange` (inclusive `start..end`) using well-known symbols: iterating yields each integer; `Object.prototype.toString.call(range)` gives `[object IntRange]`; converting to a string gives `\"2..5\"`; converting to a number (or using `+`) gives the count of integers in the range.",
          starter: `class IntRange {
  constructor(start, end) {
    this.start = start;
    this.end = end;
  }
  // TODO: Symbol.iterator, Symbol.toStringTag and Symbol.toPrimitive
}

const range = new IntRange(2, 5);
console.log([...range]);
console.log(Object.prototype.toString.call(range));
console.log(String(range));
console.log(+range);
console.log(range + 1);
console.log(Math.max(...new IntRange(7, 9)));`,
          expected: `[ 2, 3, 4, 5 ]
[object IntRange]
2..5
4
5
9`,
          hints: [
            "A generator method `*[Symbol.iterator]() { for (...) yield i; }` makes the class iterable.",
            "`get [Symbol.toStringTag]() { return \"IntRange\"; }` changes what `Object.prototype.toString` reports.",
            "`[Symbol.toPrimitive](hint)` receives `\"string\"`, `\"number\"` or `\"default\"`. `+range` uses `\"number\"`, while `range + 1` uses `\"default\"`.",
          ],
          solution: `class IntRange {
  constructor(start, end) {
    this.start = start;
    this.end = end;
  }
  *[Symbol.iterator]() {
    for (let i = this.start; i <= this.end; i++) yield i;
  }
  get [Symbol.toStringTag]() {
    return "IntRange";
  }
  [Symbol.toPrimitive](hint) {
    if (hint === "string") return this.start + ".." + this.end;
    return this.end - this.start + 1;
  }
}

const range = new IntRange(2, 5);
console.log([...range]);
console.log(Object.prototype.toString.call(range));
console.log(String(range));
console.log(+range);
console.log(range + 1);
console.log(Math.max(...new IntRange(7, 9)));`,
          explain: "Each symbol is a hook the engine looks up by name: spread calls `[Symbol.iterator]`, `String()` calls `toPrimitive` with hint `\"string\"`, and `+` with a number calls it with `\"default\"`, which this class treats like a number. Because `+` uses the default hint, `range + 1` is arithmetic (5), not string concatenation.",
        },
        {
          id: "negative-index",
          title: "Negative array indexes",
          task: "Write `withNegativeIndexes(array)` returning a Proxy so that `arr[-1]` is the last element, `arr[-2]` the one before it, and so on. Positive indexes, `length` and methods must keep working. Writing to a negative index should write to the matching element too.",
          starter: `function withNegativeIndexes(array) {
  // TODO: translate negative index keys in the get and set traps
  return array;
}

const letters = withNegativeIndexes(["a", "b", "c", "d"]);
console.log(letters[0], letters[-1], letters[-2], letters[-4]);
console.log(letters[-5]);
letters[-1] = "z";
console.log(letters.join(""), letters.length);
console.log(letters.map((x) => x.toUpperCase()).join(""));
console.log(Array.isArray(letters), letters.at(-2));`,
          expected: `a d c a
undefined
abcz 4
ABCZ
true c`,
          hints: [
            "Property keys arrive as strings. Test with a regular expression such as `/^-\\d+$/` after checking `typeof key === \"string\"`.",
            "Convert with `target.length + Number(key)`. If the result is below 0 the element does not exist, so leave the key alone and you get `undefined`.",
            "Write one helper `resolve(target, key)` and use it from both `get` and `set`; always finish with `Reflect.get` / `Reflect.set`, and return its result from `set`.",
          ],
          solution: `function withNegativeIndexes(array) {
  const resolve = (target, key) => {
    if (typeof key !== "string" || !/^-\\d+$/.test(key)) return key;
    const index = target.length + Number(key);
    return index >= 0 ? String(index) : key;
  };
  return new Proxy(array, {
    get: (target, key, receiver) => Reflect.get(target, resolve(target, key), receiver),
    set: (target, key, value, receiver) => Reflect.set(target, resolve(target, key), value, receiver),
  });
}

const letters = withNegativeIndexes(["a", "b", "c", "d"]);
console.log(letters[0], letters[-1], letters[-2], letters[-4]);
console.log(letters[-5]);
letters[-1] = "z";
console.log(letters.join(""), letters.length);
console.log(letters.map((x) => x.toUpperCase()).join(""));
console.log(Array.isArray(letters), letters.at(-2));`,
          explain: "Only keys that look like negative integers are rewritten; `length`, `\"0\"`, `Symbol.iterator` and method names pass straight through to `Reflect`. Out of range negatives (`-5`) are left as they are, so the read gives `undefined`. `Array.isArray` sees through the proxy to the array target, and `Array.prototype.map` works because it only needs `length` and indexed reads.",
        },
        {
          id: "validation-proxy",
          title: "A validating proxy",
          task: "Export `validated(target, schema)`. `schema` maps each allowed key to a predicate `(value) => boolean`. Assigning a key that is not in the schema throws `Error(\"Unknown property: <key>\")`; assigning a value whose predicate returns false throws `TypeError(\"Invalid value for <key>\")`. Valid assignments are stored and the trap reports success. Reads and `delete` are always allowed.",
          check: "test",
          starter: `export function validated(target, schema) {
  // TODO: return a Proxy whose set trap checks the schema
  return target;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { validated } from "./main.js";

const schema = {
  name: (v) => typeof v === "string" && v.length > 0,
  age: (v) => Number.isInteger(v) && v >= 0,
};

test("valid assignments are stored", () => {
  const user = validated({}, schema);
  user.name = "Asha";
  user.age = 31;
  assert.equal(user.name, "Asha");
  assert.equal(user.age, 31);
  assert.deepEqual({ ...user }, { name: "Asha", age: 31 });
});

test("invalid values throw TypeError and are not stored", () => {
  const user = validated({}, schema);
  assert.throws(() => { user.age = -1; }, { name: "TypeError", message: "Invalid value for age" });
  assert.throws(() => { user.name = ""; }, { name: "TypeError", message: "Invalid value for name" });
  assert.equal("age" in user, false);
});

test("unknown keys throw Error", () => {
  const user = validated({}, schema);
  assert.throws(() => { user.email = "a@b.c"; }, { name: "Error", message: "Unknown property: email" });
});

test("reads and delete still work", () => {
  const user = validated({ name: "Ravi" }, schema);
  assert.equal(user.name, "Ravi");
  assert.equal(delete user.name, true);
  assert.equal(user.name, undefined);
});

test("the original target is the one that changes", () => {
  const target = {};
  const user = validated(target, schema);
  user.age = 5;
  assert.equal(target.age, 5);
});
`,
          hints: [
            "Create the proxy with a handler that has only a `set(target, key, value, receiver)` trap; the other operations fall through to the target by default.",
            "Check `Object.hasOwn(schema, key)` first (this also keeps symbol and prototype keys out), then `schema[key](value)`.",
            "On success finish with `return Reflect.set(target, key, value, receiver);`.",
          ],
          solution: `export function validated(target, schema) {
  return new Proxy(target, {
    set(obj, key, value, receiver) {
      if (!Object.hasOwn(schema, key)) throw new Error("Unknown property: " + String(key));
      if (!schema[key](value)) throw new TypeError("Invalid value for " + key);
      return Reflect.set(obj, key, value, receiver);
    },
  });
}`,
          explain: "A trap that is not defined behaves like the plain object, so only `set` is needed. Throwing inside the trap aborts the assignment before anything is stored. `Object.hasOwn` guards against keys such as `toString` that exist on every object through the prototype chain. This is the core of how form libraries and ORMs validate on assignment.",
        },
        {
          id: "observable",
          title: "A deep observable",
          task: "Export `observable(target, onChange)`. Every write or delete, at any depth, calls `onChange({ path, type, oldValue, newValue })` where `path` is an array of keys (e.g. `[\"user\", \"address\", \"city\"]`) and `type` is `\"set\"` or `\"delete\"`. Setting a property to the value it already has must **not** notify. Nested objects are wrapped lazily when read, and reading the same nested object twice must return the same proxy.",
          check: "test",
          starter: `export function observable(target, onChange) {
  // TODO: wrap target in a Proxy; wrap nested objects on read; notify from set and deleteProperty
  return target;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { observable } from "./main.js";

function setup(initial) {
  const events = [];
  const state = observable(initial, (event) => events.push(event));
  return { state, events };
}

test("top-level set notifies with old and new value", () => {
  const { state, events } = setup({ count: 1 });
  state.count = 2;
  assert.deepEqual(events, [{ path: ["count"], type: "set", oldValue: 1, newValue: 2 }]);
});

test("setting the same value does not notify", () => {
  const { state, events } = setup({ count: 1 });
  state.count = 1;
  assert.deepEqual(events, []);
});

test("nested changes report the full path", () => {
  const { state, events } = setup({ user: { address: { city: "Pune" } } });
  state.user.address.city = "Mumbai";
  assert.deepEqual(events, [
    { path: ["user", "address", "city"], type: "set", oldValue: "Pune", newValue: "Mumbai" },
  ]);
});

test("delete notifies", () => {
  const { state, events } = setup({ a: 1, nested: { b: 2 } });
  delete state.a;
  delete state.nested.b;
  assert.deepEqual(events, [
    { path: ["a"], type: "delete", oldValue: 1, newValue: undefined },
    { path: ["nested", "b"], type: "delete", oldValue: 2, newValue: undefined },
  ]);
  assert.equal("a" in state, false);
});

test("arrays are observed too", () => {
  const { state, events } = setup({ items: [1] });
  state.items[1] = 2;
  assert.equal(events.length >= 1, true);
  assert.deepEqual(events[0], { path: ["items", "1"], type: "set", oldValue: undefined, newValue: 2 });
});

test("the same nested object yields the same proxy", () => {
  const { state } = setup({ nested: { n: 1 } });
  assert.equal(state.nested, state.nested);
});

test("the original data is updated", () => {
  const raw = { nested: { n: 1 } };
  const { state } = setup(raw);
  state.nested.n = 5;
  assert.equal(raw.nested.n, 5);
});
`,
          hints: [
            "Write an inner `wrap(obj, path)`. In `get`, if the value is a non-null object, return `wrap(value, [...path, key])` instead of the raw value.",
            "Cache proxies in a `WeakMap` keyed by the raw object so reading `state.nested` twice returns the same proxy.",
            "In `set`, read `oldValue` first, call `Reflect.set`, then notify only when `!Object.is(oldValue, value)`. Only handle string keys (skip symbols).",
            "For arrays, `state.items.push(x)` also sets `length`; that extra notification is fine, so the array test only checks the first event.",
          ],
          solution: `export function observable(target, onChange) {
  const proxies = new WeakMap();

  function wrap(obj, path) {
    if (proxies.has(obj)) return proxies.get(obj);
    const proxy = new Proxy(obj, {
      get(raw, key, receiver) {
        const value = Reflect.get(raw, key, receiver);
        const isNested = typeof value === "object" && value !== null;
        return isNested && typeof key === "string" ? wrap(value, [...path, key]) : value;
      },
      set(raw, key, newValue, receiver) {
        const oldValue = raw[key];
        const ok = Reflect.set(raw, key, newValue, receiver);
        if (ok && typeof key === "string" && !Object.is(oldValue, newValue)) {
          onChange({ path: [...path, key], type: "set", oldValue, newValue });
        }
        return ok;
      },
      deleteProperty(raw, key) {
        const had = Object.hasOwn(raw, key);
        const oldValue = raw[key];
        const ok = Reflect.deleteProperty(raw, key);
        if (ok && had && typeof key === "string") {
          onChange({ path: [...path, key], type: "delete", oldValue, newValue: undefined });
        }
        return ok;
      },
    });
    proxies.set(obj, proxy);
    return proxy;
  }

  return wrap(target, []);
}`,
          explain: "Nested objects are wrapped when they are read, not up front, so the cost is only paid for the parts of the tree that are used; this is exactly how Vue 3's `reactive` works. The `WeakMap` cache preserves identity (`state.a === state.a`) without keeping dead objects alive. `Object.is` is the right equality for the \"unchanged\" check because it treats `NaN` as equal to itself. One limit: the cached proxy remembers the path it was first reached by, so an object shared at two places in the tree reports one of them.",
        },
      ],
      interview: [
        {
          q: "Why use Reflect inside Proxy traps instead of target[key]?",
          a: "`Reflect` performs the default operation faithfully: it forwards the `receiver` so getters and setters see the right `this`, works with inherited properties, and returns the boolean success flag that the `set` and `deleteProperty` traps must return. Hand-written `target[key]` loses the receiver and can break subclasses and getters.",
        },
        {
          q: "How does Vue 3 (or any reactive library) track changes with Proxy, and what did it replace?",
          a: "A `get` trap records which effect read which property (dependency tracking) and a `set` trap re-runs those effects. Vue 2 used `Object.defineProperty`, which could not see added or deleted properties or array index writes; Proxy intercepts all of them, at the cost of a slower access path and no IE support.",
        },
        {
          q: "What is the difference between Symbol() and Symbol.for()?",
          a: "`Symbol(\"x\")` always creates a brand-new unique symbol. `Symbol.for(\"x\")` looks the key up in a global registry shared across modules and realms, creating the symbol the first time. Use `Symbol()` for private-ish keys, `Symbol.for` when different packages must agree on one key.",
        },
      ],
    },
    {
      id: "regex",
      title: "Regular expressions",
      summary: "Flags, groups, lookarounds, matchAll and replace, the lastIndex trap, and how to avoid catastrophic backtracking.",
      minutes: 45,
      theory: [
        {
          type: "p",
          text: "A regular expression describes a pattern of text. In JavaScript you write one as a literal, `/ab+c/i`, or build one from a string with `new RegExp(\"ab+c\", \"i\")` (remember to double every backslash in the string). Regexes are asked about in interviews because they are compact, easy to get subtly wrong, and one bad pattern can take a server down.",
        },
        {
          type: "h",
          text: "Flags",
        },
        {
          type: "list",
          items: [
            "`g` global: find **all** matches; makes `exec` and `test` **stateful** (see below).",
            "`i` ignore case; `m` multiline: `^` and `$` match at every line, not just the whole string; `s` dotAll: `.` also matches newlines.",
            "`u` unicode: treats astral characters (emoji) as one character and enables `\\p{L}` property escapes. Use it by default in new code.",
            "`y` sticky: match only **exactly at `lastIndex`**; the basis of hand-written tokenizers.",
            "`d` indices: adds `match.indices` with the start and end of every group.",
          ],
        },
        {
          type: "h",
          text: "Building blocks",
        },
        {
          type: "code",
          label: "Cheat sheet",
          code: `\\d \\w \\s         digit, word character [A-Za-z0-9_], whitespace      \\D \\W \\S are the opposites
.               any character except a newline (any character with the s flag)
[abc] [^abc] [a-f0-9]    a set, a negated set, ranges
^ $ \\b          start, end, word boundary
a* a+ a? a{2,4}          0+, 1+, 0 or 1, between 2 and 4      (greedy)
a*? a+? a??              the lazy versions: match as little as possible
(abc)  (?:abc)           capturing group, non-capturing group
(?<year>\\d{4})  \\k<year>  named group, and a backreference to it
a|b                      alternation
(?=x)  (?!x)             lookahead: followed by x, not followed by x
(?<=x) (?<!x)            lookbehind: preceded by x, not preceded by x`,
        },
        {
          type: "h",
          text: "Greedy vs lazy",
        },
        {
          type: "p",
          text: "Quantifiers are **greedy** by default: they grab as much as they can and give back only if the rest of the pattern fails. On `<b>one</b><b>two</b>`, `/<b>.*<\\/b>/` matches the **whole string**, while the lazy `/<b>.*?<\\/b>/` stops at the first `</b>`. Even better is to say what you mean: `/<b>[^<]*<\\/b>/`.",
        },
        {
          type: "h",
          text: "Groups, matchAll and replace",
        },
        {
          type: "p",
          text: "`str.match(/x/g)` returns every match but **no groups**. `str.matchAll(regex)` returns an iterator of full match objects, groups included, and requires the `g` flag. Named groups land on `match.groups`. `replace` accepts a string with `$1`, `$<name>` and `$&` placeholders, or a **function** that receives the match, the groups and, as its last argument, an object of named groups.",
        },
        {
          type: "code",
          label: "matchAll and replace",
          code: `const date = /(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})/g;
const text = "from 2024-03-05 to 2024-04-01";

for (const m of text.matchAll(date)) console.log(m.index, m.groups.year, m.groups.month);

text.replace(date, "$<day>/$<month>/$<year>");              // "from 05/03/2024 to 01/04/2024"
text.replace(date, (...args) => {
  const groups = args.at(-1);                               // the last argument is the groups object
  return groups.day + "." + groups.month;
});`,
        },
        {
          type: "h",
          text: "The stateful regex trap",
        },
        {
          type: "p",
          text: "A regex with the `g` or `y` flag remembers where it stopped in `lastIndex`. `regex.test(str)` and `regex.exec(str)` start from there, and reset it to 0 only after a **failure**. Reusing one global regex across many strings therefore gives alternating, wrong answers.",
        },
        {
          type: "warn",
          text: "`const re = /a/g; re.test(\"a\"); re.test(\"a\");` returns `true` then `false`. Never put a `g` flag on a regex you only use with `test`, and never share a global regex between unrelated calls. Creating the regex inside the function, or dropping `g`, fixes it.",
        },
        {
          type: "h",
          text: "Catastrophic backtracking (ReDoS)",
        },
        {
          type: "p",
          text: "A backtracking engine, which JavaScript's is, tries alternatives one after another. A pattern with **nested or overlapping quantifiers** such as `/^(a+)+$/` or `/^(\\w+\\s?)*$/` takes exponential time on an input that almost matches (`\"aaaaaaaaaaaaaaaaaaaaaaaa!\"`). Since Node runs JavaScript on one thread, one such request freezes the whole server: that is a **ReDoS** (regular expression denial of service).",
        },
        {
          type: "list",
          items: [
            "Avoid a quantified group whose contents can match the same text in several ways: `(a+)+`, `(a|a)*`, `(.*)*`.",
            "Make alternatives mutually exclusive and prefer negated classes (`[^\"]*`) to `.*?`.",
            "Limit input length before matching, and never build a regex from user input without escaping it.",
            "Prefer a small hand-written parser when the grammar is nested; regexes cannot count brackets.",
          ],
        },
        {
          type: "tip",
          text: "Anchor patterns you use for **validation** with `^` and `$`: without them `/\\d{10}/` happily accepts \"abc1234567890xyz\", because it only looks for a match somewhere inside. Unlike PCRE, JavaScript's `$` matches only at the very end of the string (or of a line with the `m` flag).",
        },
      ],
      example: {
        title: "Named groups, lookbehind, lazy matching and the lastIndex trap",
        code: `const text = "Invoice 2024-03-05: Rs. 1500, paid; Invoice 2024-04-01: Rs. 275";

const invoice = /(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2}): Rs\\. (?<amount>\\d+)/g;
for (const match of text.matchAll(invoice)) {
  const { year, month, day, amount } = match.groups;
  console.log(day + "/" + month + "/" + year, Number(amount), "at index", match.index);
}

console.log(text.replace(/(?<=Rs\\. )\\d+/g, (amount) => String(Number(amount) * 2)));
console.log(text.replace(invoice, "$<amount>@$<year>"));

const html = "<b>one</b><b>two</b>";
console.log(html.match(/<b>.*<\\/b>/)[0]);
console.log(html.match(/<b>.*?<\\/b>/)[0]);

const shared = /a/g;
console.log(shared.test("a"), shared.lastIndex, shared.test("a"), shared.lastIndex);

const sticky = /\\d+/y;
sticky.lastIndex = 3;
console.log(sticky.exec("abc123")[0], sticky.lastIndex);
console.log(sticky.exec("abc123"));`,
        output: `05/03/2024 1500 at index 8
01/04/2024 275 at index 44
Invoice 2024-03-05: Rs. 3000, paid; Invoice 2024-04-01: Rs. 550
Invoice 1500@2024, paid; Invoice 275@2024
<b>one</b><b>two</b>
<b>one</b>
true 1 false 0
123 6
null`,
        notes: [
          "`(?<=Rs\\. )\\d+` is a lookbehind: it checks the text before the number without consuming it, so only the digits are replaced.",
          "The shared global regex answers `true` then `false` for the very same input: `lastIndex` moved past the match, so the second search started at the end.",
          "A sticky match only succeeds at `lastIndex`: the first exec succeeds at index 3; the second begins at 6, where there is no digit, so it returns `null`.",
        ],
      },
      challenges: [
        {
          id: "lastindex-trap",
          title: "Fix the stateful test",
          task: "The program counts the error lines in a log, but prints the wrong number: the shared regex has the `g` flag and `test` is stateful. Fix it so it prints `3` and then the three matching lines.",
          starter: `const errorPattern = /error/g;
const lines = ["error: disk full", "ok", "error: timeout", "error: out of memory", "warn: slow"];

const errors = lines.filter((line) => errorPattern.test(line));
console.log(errors.length);
console.log(errors);`,
          expected: `3
[ 'error: disk full', 'error: timeout', 'error: out of memory' ]`,
          hints: [
            "Print `errorPattern.lastIndex` inside the filter to watch it move after every successful match.",
            "You only ask a yes/no question, so the `g` flag is not needed at all.",
          ],
          solution: `const errorPattern = /error/;
const lines = ["error: disk full", "ok", "error: timeout", "error: out of memory", "warn: slow"];

const errors = lines.filter((line) => errorPattern.test(line));
console.log(errors.length);
console.log(errors);`,
          explain: "With `g`, a successful `test` leaves `lastIndex` after the match, so the next line is searched from that offset and misses (which resets `lastIndex` to 0). Hits and misses alternate, so every second error was skipped. Without `g`, `test` always starts at 0. `line.includes(\"error\")` would be simpler still; a regex earns its place when the pattern is more than a literal.",
        },
        {
          id: "parse-logs",
          title: "Parse log lines with named groups",
          task: "Fill in `logPattern` (flags `g` and `m`) with the named groups `date`, `time`, `level`, `service` and `message`, matching lines such as `2024-03-05T10:15:30Z [ERROR] payments: card declined (code=402)`. Then print the count of lines per level as JSON, the `service: message` text of every ERROR as JSON, and the whole log with each parsed line rewritten as `service/LEVEL` using `$<name>` in `replace`. Lines that do not match stay untouched and are not counted.",
          starter: `const log = [
  "2024-03-05T10:15:30Z [INFO] gateway: request started",
  "2024-03-05T10:15:31Z [ERROR] payments: card declined (code=402)",
  "this line is garbage",
  "2024-03-05T10:15:32Z [WARN] auth-service: token expires soon",
  "2024-03-05T10:15:33Z [ERROR] auth-service: invalid signature",
  "2024-03-05T10:15:34Z [INFO] gateway: request finished",
].join("\\n");

const logPattern = /TODO/gm; // TODO: named groups date, time, level, service, message

const entries = [...log.matchAll(logPattern)].map((match) => match.groups);

const counts = {};
// TODO: count entries per level
console.log(JSON.stringify(counts));

// TODO: the "service: message" text of every ERROR entry
console.log(JSON.stringify([]));

// TODO: replace each parsed line with service/LEVEL using $<name>
console.log(log.split("\\n").join(" | "));`,
          expected: `{"INFO":2,"ERROR":2,"WARN":1}
["payments: card declined (code=402)","auth-service: invalid signature"]
gateway/INFO | payments/ERROR | this line is garbage | auth-service/WARN | auth-service/ERROR | gateway/INFO`,
          hints: [
            "One group per field: `(?<date>\\d{4}-\\d{2}-\\d{2})T(?<time>[\\d:]+)Z`, then `\\[(?<level>[A-Z]+)\\]`, then `(?<service>[\\w-]+): (?<message>.*)`.",
            "Anchor the pattern with `^` and `$`. With the `m` flag they work per line, and `.*` stops at the newline.",
            "`log.replace(logPattern, \"$<service>/$<level>\")` rewrites every matching line at once.",
          ],
          solution: `const log = [
  "2024-03-05T10:15:30Z [INFO] gateway: request started",
  "2024-03-05T10:15:31Z [ERROR] payments: card declined (code=402)",
  "this line is garbage",
  "2024-03-05T10:15:32Z [WARN] auth-service: token expires soon",
  "2024-03-05T10:15:33Z [ERROR] auth-service: invalid signature",
  "2024-03-05T10:15:34Z [INFO] gateway: request finished",
].join("\\n");

const logPattern = /^(?<date>\\d{4}-\\d{2}-\\d{2})T(?<time>[\\d:]+)Z \\[(?<level>[A-Z]+)\\] (?<service>[\\w-]+): (?<message>.*)$/gm;

const entries = [...log.matchAll(logPattern)].map((match) => match.groups);

const counts = {};
for (const { level } of entries) counts[level] = (counts[level] ?? 0) + 1;
console.log(JSON.stringify(counts));

const errors = entries.filter((entry) => entry.level === "ERROR");
console.log(JSON.stringify(errors.map((entry) => entry.service + ": " + entry.message)));

console.log(log.replace(logPattern, "$<service>/$<level>").split("\\n").join(" | "));`,
          explain: "`matchAll` is the right tool when you need every match with its groups; it requires `g` and does not disturb the regex's own `lastIndex`. Named groups make the destructuring self-documenting and survive reordering of the pattern. The `[\\w-]+` class admits hyphenated service names, and the garbage line is skipped because anchors with `m` require a whole line to match.",
        },
        {
          id: "mask-pan-phone",
          title: "Validate and mask PAN and mobile numbers",
          task: "Export three functions. `isIndianMobile(s)`: true for a 10-digit number starting with 6-9, optionally prefixed with `+91` (optionally followed by a space or hyphen) or `0`. `isPan(s)`: true for exactly five capital letters, four digits and a capital letter. `maskPan(text)`: replace every PAN inside free text with its first two characters, seven `*` and its last character (`ABCDE1234F` becomes `AB*******F`); PAN-like text that is part of a longer word must not be masked.",
          check: "test",
          starter: `export const isIndianMobile = (s) => false; // TODO
export const isPan = (s) => false; // TODO
export const maskPan = (text) => text; // TODO`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { isIndianMobile, isPan, maskPan } from "./main.js";

test("accepts valid mobile numbers", () => {
  for (const ok of ["9876543210", "+919876543210", "+91 9876543210", "+91-6000000000", "09876543210"]) {
    assert.equal(isIndianMobile(ok), true, ok);
  }
});

test("rejects invalid mobile numbers", () => {
  for (const bad of ["5876543210", "98765432", "98765432100", "+9198765432", "abc9876543210", "9876543210 ", "+92 9876543210", ""]) {
    assert.equal(isIndianMobile(bad), false, bad);
  }
});

test("isPan is strict about shape and case", () => {
  assert.equal(isPan("ABCDE1234F"), true);
  assert.equal(isPan("abcde1234f"), false);
  assert.equal(isPan("ABCDE12345"), false);
  assert.equal(isPan("ABCDE1234FX"), false);
  assert.equal(isPan("ABCD1234EF"), false);
});

test("maskPan masks every PAN in text", () => {
  assert.equal(maskPan("PAN: ABCDE1234F"), "PAN: AB*******F");
  assert.equal(maskPan("ABCDE1234F and PQRST9876Z."), "AB*******F and PQ*******Z.");
});

test("maskPan leaves other text and longer words alone", () => {
  assert.equal(maskPan("no pan here"), "no pan here");
  assert.equal(maskPan("XABCDE1234FY"), "XABCDE1234FY");
  assert.equal(maskPan("ABCDE12345F"), "ABCDE12345F");
});

test("calling the functions repeatedly gives the same answers", () => {
  for (let i = 0; i < 3; i++) {
    assert.equal(isPan("ABCDE1234F"), true);
    assert.equal(isIndianMobile("9876543210"), true);
  }
});
`,
          hints: [
            "For validation use anchors: `^(?:(?:\\+91[- ]?)|0)?[6-9]\\d{9}$`.",
            "The PAN shape is `[A-Z]{5}\\d{4}[A-Z]`. For `isPan` anchor it with `^` and `$`; for `maskPan` wrap it in `\\b`.",
            "In `maskPan`, put parentheses around the pieces you want to keep and use `replace` with a function, or with a string such as `\"$1*******$2\"`. Do not use `test` on a regex with the `g` flag.",
          ],
          solution: `const MOBILE = /^(?:\\+91[- ]?|0)?[6-9]\\d{9}$/;
const PAN = /^[A-Z]{5}\\d{4}[A-Z]$/;
const PAN_IN_TEXT = /\\b([A-Z]{2})[A-Z]{3}\\d{4}([A-Z])\\b/g;

export const isIndianMobile = (s) => MOBILE.test(s);
export const isPan = (s) => PAN.test(s);
export const maskPan = (text) => text.replace(PAN_IN_TEXT, "$1*******$2");`,
          explain: "The validators have no `g` flag, so they are stateless and safe to share at module level. The masking regex has `g` because `replace` needs all matches, which is fine since `replace` resets `lastIndex` itself. `\\b` on both sides stops the pattern from matching inside `XABCDE1234FY`, and `\\d{4}[A-Z]\\b` rejects five digits. Real PANs also constrain the fourth letter (the holder type); add that only if the product requires it.",
        },
        {
          id: "tokenizer",
          title: "A tokenizer with the sticky flag",
          task: "Export `tokenize(source)` returning an array of `{ type, value }` tokens. Whitespace is skipped. Types: `number` (integers or decimals), `string` (double-quoted, supports `\\\"` inside; `value` is the text between the quotes), `keyword` (`let`, `const`, `if`, `else`, `return`), `ident` (letters, digits and `_`, not starting with a digit), `op` (`+ - * / = == != < > <= >= ( )`) and `punct` (`; , { }`). Any other character, or an unterminated string, throws `SyntaxError(\"Unexpected character <c> at <index>\")` with the character in JSON quotes (so `@` at index 4 gives `Unexpected character \"@\" at 4`).",
          check: "test",
          starter: `export function tokenize(source) {
  // TODO: one sticky regex with a named group per token type; loop while pos < source.length
  return [];
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenize } from "./main.js";

test("tokenizes a declaration", () => {
  assert.deepEqual(tokenize("let x = 42 + y1;"), [
    { type: "keyword", value: "let" },
    { type: "ident", value: "x" },
    { type: "op", value: "=" },
    { type: "number", value: "42" },
    { type: "op", value: "+" },
    { type: "ident", value: "y1" },
    { type: "punct", value: ";" },
  ]);
});

test("two-character operators and decimals", () => {
  assert.deepEqual(tokenize("a>=3.14 != b"), [
    { type: "ident", value: "a" },
    { type: "op", value: ">=" },
    { type: "number", value: "3.14" },
    { type: "op", value: "!=" },
    { type: "ident", value: "b" },
  ]);
});

test("strings keep their contents and may contain escaped quotes", () => {
  assert.deepEqual(tokenize('return "a b" , "say \\\\"hi\\\\""'), [
    { type: "keyword", value: "return" },
    { type: "string", value: "a b" },
    { type: "punct", value: "," },
    { type: "string", value: 'say \\\\"hi\\\\"' },
  ]);
});

test("keywords are only whole words", () => {
  assert.deepEqual(tokenize("letter iffy"), [
    { type: "ident", value: "letter" },
    { type: "ident", value: "iffy" },
  ]);
});

test("empty and whitespace-only input", () => {
  assert.deepEqual(tokenize(""), []);
  assert.deepEqual(tokenize("  \\n\\t "), []);
});

test("unexpected characters report their position", () => {
  assert.throws(() => tokenize("a = @"), { name: "SyntaxError", message: 'Unexpected character "@" at 4' });
  assert.throws(() => tokenize('x = "open'), { name: "SyntaxError", message: "Unexpected character " + JSON.stringify('"') + " at 4" });
});

test("tokenize can be called repeatedly", () => {
  assert.equal(tokenize("1 2").length, 2);
  assert.equal(tokenize("1 2").length, 2);
});
`,
          hints: [
            "Build one regex with the `y` flag and a named group per token kind, in priority order: `(?<ws>\\s+)|(?<number>\\d+(?:\\.\\d+)?)|(?<string>\"(?:[^\"\\\\]|\\\\.)*\")|...`.",
            "Each step: set `pattern.lastIndex = pos`, call `pattern.exec(source)`. If it returns `null`, throw. Otherwise advance `pos` by `match[0].length`.",
            "`Object.entries(match.groups).find(([, text]) => text !== undefined)` tells you which group matched. For identifiers, check a `KEYWORDS` set. Order operators so `>=` is tried before `>` (use `[<>!=]=?`).",
          ],
          solution: `const KEYWORDS = new Set(["let", "const", "if", "else", "return"]);

const TOKEN = new RegExp(
  [
    /(?<ws>\\s+)/,
    /(?<number>\\d+(?:\\.\\d+)?)/,
    /(?<string>"(?:[^"\\\\]|\\\\.)*")/,
    /(?<ident>[A-Za-z_]\\w*)/,
    /(?<op>[<>!=]=?|[-+*/()])/,
    /(?<punct>[;,{}])/,
  ].map((part) => part.source).join("|"),
  "y"
);

export function tokenize(source) {
  const tokens = [];
  let position = 0;
  while (position < source.length) {
    TOKEN.lastIndex = position;
    const match = TOKEN.exec(source);
    if (match === null) {
      throw new SyntaxError("Unexpected character " + JSON.stringify(source[position]) + " at " + position);
    }
    position += match[0].length;
    const [type, text] = Object.entries(match.groups).find(([, value]) => value !== undefined);
    if (type === "ws") continue;
    if (type === "string") tokens.push({ type, value: text.slice(1, -1) });
    else if (type === "ident" && KEYWORDS.has(text)) tokens.push({ type: "keyword", value: text });
    else tokens.push({ type, value: text });
  }
  return tokens;
}`,
          explain: "The sticky flag makes `exec` anchor at `lastIndex`, so the regex can never skip over garbage the way a global one would: no match at the current position means a syntax error right there. Alternatives are tried in order, which is why numbers come before identifiers and two-character operators are written as `[<>!=]=?`. This single-regex loop is how many small lexers (and syntax highlighters) are built. The string pattern `\"(?:[^\"\\\\]|\\\\.)*\"` is safe from ReDoS because its two alternatives can never match the same character.",
        },
      ],
      interview: [
        {
          q: "What is catastrophic backtracking and how do you prevent it?",
          a: "When a pattern has nested or overlapping quantifiers like `(a+)+$`, an input that nearly matches forces the engine to try exponentially many ways to split the text before failing. On a single-threaded Node server that blocks every request. Prevent it by removing ambiguity (mutually exclusive alternatives, negated character classes), capping input length, and using a linear-time engine such as RE2 for untrusted patterns.",
        },
        {
          q: "Why does calling `regex.test()` twice on the same string sometimes return different results?",
          a: "Regexes with the `g` or `y` flag keep state in `lastIndex`. A successful `test` or `exec` moves it past the match, and the next call starts from there; only a failed match resets it to 0. Drop the `g` flag for yes/no checks, or create the regex per use, or reset `lastIndex` yourself.",
        },
        {
          q: "What is the difference between match, matchAll and exec?",
          a: "`str.match(re)` without `g` returns one match object with groups; with `g` it returns only the array of matched strings, without groups. `str.matchAll(re)` (requires `g`) yields a full match object per match, including groups and index. `re.exec(str)` returns one match object per call and advances `lastIndex` when `g` or `y` is set.",
        },
      ],
    },
    {
      id: "immutability-binary-data",
      title: "Immutability & binary data",
      summary: "Freezing and cloning objects, immutable updates, ArrayBuffer, typed arrays, DataView, text encoding, bit tricks and BigInt.",
      minutes: 45,
      theory: [
        {
          type: "h",
          text: "Immutability",
        },
        {
          type: "p",
          text: "Code that never changes data in place is easier to reason about: a function cannot surprise its caller by editing an argument, a previous state stays valid for undo, and change detection is a cheap `prev !== next`. JavaScript does not enforce this by default; you have to opt in.",
        },
        {
          type: "p",
          text: "`Object.freeze(obj)` makes an object's own properties read-only and blocks adding or deleting them. It is **shallow**: nested objects stay mutable. Writes to a frozen object are silently ignored in sloppy mode and throw a `TypeError` in strict mode, which every ES module is. `deepFreeze` is a recursive walk, and it needs a `WeakSet` of visited objects to survive cycles.",
        },
        {
          type: "code",
          label: "freeze is shallow",
          code: `const config = Object.freeze({ port: 8080, db: { host: "localhost" } });
config.port = 1;            // TypeError in a module
config.db.host = "evil";    // allowed: db was not frozen
Object.isFrozen(config.db); // false

// Object.freeze is also "free" documentation: constants that cannot be reassigned by accident.
// A typed array with elements cannot be frozen at all (TypeError); freeze the plain data around it.`,
        },
        {
          type: "h",
          text: "structuredClone and what it cannot clone",
        },
        {
          type: "p",
          text: "`structuredClone(value)` makes a **deep copy** and, unlike `JSON.parse(JSON.stringify(x))`, keeps `Date`, `Map`, `Set`, `RegExp`, typed arrays, `BigInt`, `undefined` and circular references. It cannot clone **functions** or **DOM nodes** (it throws a `DataCloneError`), it drops **class prototypes** (you get plain objects back), and it ignores getters, setters and symbol keys.",
        },
        {
          type: "h",
          text: "Immutable updates of nested state",
        },
        {
          type: "p",
          text: "To \"change\" nested state, copy every object **along the path** and share everything else. That is **structural sharing**: unchanged branches keep their identity, so `===` tells you what changed (this is what React and Redux rely on). Libraries like Immer let you write mutating code against a draft and produce this for you; underneath it is the same idea.",
        },
        {
          type: "code",
          label: "Spread, and the non-mutating array methods",
          code: `const next = { ...state, user: { ...state.user, address: { ...state.user.address, city: "Pune" } } };
next.cart === state.cart;      // true: untouched branches are shared

const list = [3, 1, 2];
list.toSorted();               // [1, 2, 3]   (sort() mutates, toSorted() does not)
list.toReversed();             // [2, 1, 3]
list.toSpliced(1, 1, 9, 9);    // [3, 9, 9, 2]
list.with(0, 100);             // [100, 1, 2]
list;                          // [3, 1, 2], unchanged`,
        },
        {
          type: "warn",
          text: "`[...a]`, `{ ...o }`, `Object.assign({}, o)` and `slice()` are all **shallow** copies. Copy an array of objects and then edit an element's field, and you edited the original too.",
        },
        {
          type: "h",
          text: "ArrayBuffer, typed arrays and DataView",
        },
        {
          type: "p",
          text: "An **ArrayBuffer** is a fixed-size block of raw bytes. You never touch it directly; you look at it through a **view**. A **typed array** (`Uint8Array`, `Int16Array`, `Float64Array`...) views the buffer as a sequence of one numeric type, using the machine's byte order. A **DataView** reads and writes any type at any byte offset with an **explicit endianness**, which is what you need for file formats and network protocols. Several views can share one buffer, and `subarray` shares memory while `slice` copies.",
        },
        {
          type: "code",
          label: "Views and endianness",
          code: `const buffer = new ArrayBuffer(8);
const view = new DataView(buffer);
view.setUint32(0, 0x01020304);                 // big-endian by default (network byte order)
view.setUint32(4, 0x01020304, true);           // true = little-endian
new Uint8Array(buffer);                        // [1, 2, 3, 4, 4, 3, 2, 1]
view.getUint16(0);                             // 0x0102 = 258

new Uint8Array([300, -1]);                     // values wrap modulo 256: [44, 255]
new Uint8ClampedArray([300, -1]);              // clamps instead: [255, 0]

// Gotcha: a Uint8Array can be a window into a bigger buffer (Node's Buffer pool does this).
const part = bytes.subarray(2, 6);
new DataView(part.buffer, part.byteOffset, part.byteLength);   // not new DataView(part.buffer)`,
        },
        {
          type: "h",
          text: "Text and base64",
        },
        {
          type: "p",
          text: "`new TextEncoder().encode(\"héllo\")` turns a string into UTF-8 bytes (a `Uint8Array`), and `new TextDecoder().decode(bytes)` reverses it. The **byte length differs from `string.length`** for anything outside ASCII. For base64, browsers and Node 16+ have `btoa` and `atob`, which only handle Latin-1 text; in Node, `Buffer.from(bytes).toString(\"base64\")` (or `\"base64url\"`, `\"hex\"`) is the practical choice. `Buffer` is Node's subclass of `Uint8Array` and works anywhere a `Uint8Array` does.",
        },
        {
          type: "h",
          text: "Bit manipulation and BigInt",
        },
        {
          type: "p",
          text: "Bitwise operators convert their operands to **32-bit signed integers**. `x & mask` tests bits, `x | mask` sets them, `x & ~mask` clears them and `x ^ mask` toggles them. The result is signed, so `1 << 31` is `-2147483648`. The unsigned right shift `x >>> 0` reinterprets the bits as an **unsigned** 32-bit number (`-1 >>> 0` is `4294967295`), and `>>>` is the shift that never copies the sign bit.",
        },
        {
          type: "p",
          text: "Numbers are exact only up to `Number.MAX_SAFE_INTEGER` (2^53 - 1). For larger integers (IDs from other systems, factorials, 64-bit values) use **BigInt**: `123n`, `BigInt(\"9007199254740993\")`. BigInt never mixes silently with numbers (`1n + 1` is a `TypeError`), cannot be used with `Math`, and is not supported by `JSON.stringify` unless you convert it.",
        },
        {
          type: "tip",
          text: "To read a 64-bit integer from a buffer use `view.getBigUint64(offset)`; reading it as two 32-bit halves and combining with `*` can silently lose precision once the value passes 2^53.",
        },
      ],
      example: {
        title: "Freeze, clone, DataView, text and BigInt",
        code: `"use strict";

const frozen = Object.freeze({ id: 1, tags: ["a"] });
try { frozen.id = 2; } catch (err) { console.log(err.name); }
frozen.tags.push("b");
console.log(frozen.tags, Object.isFrozen(frozen), Object.isFrozen(frozen.tags));

const original = { when: new Date(0), ids: new Set([1, 2]), nested: { n: 1 } };
const copy = structuredClone(original);
copy.nested.n = 99;
console.log(original.nested.n, copy.when instanceof Date, copy.ids.has(2));
try { structuredClone({ run() {} }); } catch (err) { console.log(err.name); }

const list = [3, 1, 2];
console.log(list.toSorted(), list.with(0, 100), list);

const buffer = new ArrayBuffer(8);
const view = new DataView(buffer);
view.setUint32(0, 0x01020304);
view.setUint32(4, 0x01020304, true);
console.log(Array.from(new Uint8Array(buffer)));
console.log(new Uint8Array([300, -1]), new Uint8ClampedArray([300, -1]));

const bytes = new TextEncoder().encode("héllo");
console.log("héllo".length, bytes.length, new TextDecoder().decode(bytes));
console.log(Buffer.from(bytes).toString("base64"), btoa("hi"));

console.log(1 << 31, (1 << 31) >>> 0, -1 >>> 0, 5 & 3, 5 | 3, 5 ^ 3);
console.log(2 ** 53 + 1, 2n ** 53n + 1n, typeof 10n);`,
        output: `TypeError
[ 'a', 'b' ] true false
1 true true
DataCloneError
[ 1, 2, 3 ] [ 100, 1, 2 ] [ 3, 1, 2 ]
[
  1, 2, 3, 4,
  4, 3, 2, 1
]
Uint8Array(2) [ 44, 255 ] Uint8ClampedArray(2) [ 255, 0 ]
5 6 héllo
aMOpbGxv aGk=
-2147483648 2147483648 4294967295 1 7 6
9007199254740992 9007199254740993n bigint`,
        notes: [
          "The example starts with `\"use strict\"` because a plain `.js` file run with `node` and no `\"type\": \"module\"` would otherwise be sloppy; ES modules are strict already.",
          "`frozen.tags.push(\"b\")` works: freezing is shallow, so the nested array is still mutable.",
          "`\"héllo\"` has 5 characters but 6 UTF-8 bytes because `é` takes two.",
          "`2 ** 53 + 1` loses the `+ 1`; the BigInt version keeps it.",
        ],
      },
      challenges: [
        {
          id: "deep-freeze",
          title: "Implement deepFreeze",
          task: "Export `deepFreeze(value)` that freezes an object and everything reachable from it (nested objects, arrays, and values behind symbol keys) and returns the same object. It must cope with circular references, and primitives are returned untouched.",
          check: "test",
          starter: `export function deepFreeze(value) {
  // TODO: freeze the value, then freeze every nested object
  return value;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { deepFreeze } from "./main.js";

test("freezes nested objects and arrays", () => {
  const config = deepFreeze({ db: { host: "localhost", ports: [1, 2] } });
  assert.throws(() => { config.db.host = "x"; }, TypeError);
  assert.throws(() => { config.db.ports.push(3); }, TypeError);
  assert.throws(() => { config.extra = 1; }, TypeError);
  assert.equal(Object.isFrozen(config.db.ports), true);
});

test("returns the same object, and leaves primitives alone", () => {
  const obj = { a: 1 };
  assert.equal(deepFreeze(obj), obj);
  assert.equal(deepFreeze(5), 5);
  assert.equal(deepFreeze(null), null);
  assert.equal(deepFreeze("s"), "s");
});

test("handles circular references", () => {
  const a = { name: "a" };
  const b = { name: "b", a };
  a.b = b;
  deepFreeze(a);
  assert.equal(Object.isFrozen(a), true);
  assert.equal(Object.isFrozen(b), true);
});

test("freezes children of an already frozen parent", () => {
  const inner = { n: 1 };
  const outer = Object.freeze({ inner });
  deepFreeze(outer);
  assert.equal(Object.isFrozen(inner), true);
});

test("freezes values behind symbol keys", () => {
  const key = Symbol("hidden");
  const obj = deepFreeze({ [key]: { secret: 1 } });
  assert.equal(Object.isFrozen(obj[key]), true);
});

test("does not trigger getters", () => {
  let reads = 0;
  const obj = { get lazy() { reads++; return {}; } };
  deepFreeze(obj);
  assert.equal(reads, 0);
});
`,
          hints: [
            "Return early for non-objects (`value === null || typeof value !== \"object\"`) and for objects already in a `WeakSet` of visited values.",
            "Add the object to the set, `Object.freeze` it, then recurse into its properties. Freezing before recursing is what makes cycles safe.",
            "`Reflect.ownKeys` includes symbol keys. Read each `Object.getOwnPropertyDescriptor(value, key)` and only recurse into `descriptor.value`, so getters are never called.",
          ],
          solution: `export function deepFreeze(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  Object.freeze(value);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if ("value" in descriptor) deepFreeze(descriptor.value, seen);
  }
  return value;
}`,
          explain: "The `WeakSet` is both the cycle breaker and the reason that an already frozen parent still gets its children frozen (an `Object.isFrozen` early return would skip them). Reading through descriptors avoids running getters, which could have side effects. Note that frozen is still only a **runtime** guarantee: TypeScript's `Readonly` and `as const` catch the same mistakes at compile time.",
        },
        {
          id: "set-in",
          title: "Immutable nested update with structural sharing",
          task: "Export `setIn(source, path, value)` that returns a new structure with `value` placed at `path` (an array of keys and array indexes). Never mutate `source` (it may be frozen). Copy only the objects and arrays along the path and **reuse** every other branch. Missing intermediate objects are created as plain objects. If the new value is identical (`Object.is`) to the old one, return `source` itself.",
          check: "test",
          starter: `export function setIn(source, path, value) {
  // TODO: copy along the path, share the rest
  return source;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { setIn } from "./main.js";

const freeze = (value) => Object.freeze(value);

test("updates a nested value without mutating the original", () => {
  const state = freeze({ user: freeze({ name: "Asha", address: freeze({ city: "Pune" }) }), cart: freeze({ items: freeze([1]) }) });
  const next = setIn(state, ["user", "address", "city"], "Mumbai");
  assert.equal(next.user.address.city, "Mumbai");
  assert.equal(state.user.address.city, "Pune");
});

test("shares every branch that was not on the path", () => {
  const state = { user: { name: "Asha", address: { city: "Pune" } }, cart: { items: [1] } };
  const next = setIn(state, ["user", "address", "city"], "Mumbai");
  assert.notEqual(next, state);
  assert.notEqual(next.user, state.user);
  assert.notEqual(next.user.address, state.user.address);
  assert.equal(next.cart, state.cart);
});

test("works with array indexes and keeps arrays as arrays", () => {
  const state = { list: [1, 2, 3] };
  const next = setIn(state, ["list", 1], 9);
  assert.deepEqual(next.list, [1, 9, 3]);
  assert.equal(Array.isArray(next.list), true);
  assert.deepEqual(state.list, [1, 2, 3]);
});

test("creates missing intermediate objects", () => {
  assert.deepEqual(setIn({}, ["a", "b", "c"], 1), { a: { b: { c: 1 } } });
  assert.deepEqual(setIn(undefined, ["a"], 1), { a: 1 });
});

test("an empty path replaces the whole value", () => {
  assert.equal(setIn({ a: 1 }, [], 5), 5);
});

test("an unchanged value returns the same root", () => {
  const state = { a: { b: 1 } };
  assert.equal(setIn(state, ["a", "b"], 1), state);
});
`,
          hints: [
            "Recursion fits: `const [key, ...rest] = path`. An empty path returns `value`.",
            "Compute `child = setIn(source?.[key], rest, value)`. If `source` exists and `Object.is(source[key], child)`, return `source` unchanged.",
            "Otherwise copy with `Array.isArray(source) ? source.slice() : { ...source }`, assign `copy[key] = child` and return the copy.",
          ],
          solution: `export function setIn(source, path, value) {
  if (path.length === 0) return value;
  const [key, ...rest] = path;
  const child = setIn(source?.[key], rest, value);
  if (source != null && Object.is(source[key], child)) return source;
  const copy = Array.isArray(source) ? source.slice() : { ...source };
  copy[key] = child;
  return copy;
}`,
          explain: "Each level of recursion copies exactly one object or array, so the cost is proportional to the depth of the path, not the size of the state. The `Object.is` check bubbles up: when the leaf does not change, no level creates a copy and the original root comes back, which keeps `===` based change detection (React's `memo`, Redux selectors) from re-rendering. Spreading `undefined` is allowed (`{ ...undefined }` is `{}`), which is what creates the missing objects.",
        },
        {
          id: "bit-flags",
          title: "Permission flags with bit operations",
          task: "Finish the helpers. `has(flags, mask)` is true only if **all** bits of `mask` are set; `add`, `remove` and `toggle` return the new flags; `toBits(flags)` returns the unsigned binary string padded to 8 digits; `countBits(n)` counts the set bits of a 32-bit value, including negative numbers (treated as unsigned).",
          starter: `const READ = 1 << 0;
const WRITE = 1 << 1;
const EXEC = 1 << 2;
const ADMIN = 1 << 3;

const has = (flags, mask) => false; // TODO: all bits of mask are set
const add = (flags, mask) => flags; // TODO
const remove = (flags, mask) => flags; // TODO
const toggle = (flags, mask) => flags; // TODO
const toBits = (flags) => String(flags); // TODO: unsigned, 8 digits, binary
const countBits = (n) => 0; // TODO

let perms = 0;
perms = add(perms, READ);
perms = add(perms, WRITE | EXEC);
console.log(toBits(perms), has(perms, WRITE), has(perms, ADMIN));
perms = remove(perms, WRITE);
console.log(toBits(perms));
perms = toggle(perms, ADMIN);
console.log(toBits(perms), countBits(perms));
console.log(has(READ | WRITE, READ | WRITE), has(READ, READ | WRITE));
console.log(-1 >>> 0, countBits(-1), toBits(-1 >>> 24));`,
          expected: `00000111 true false
00000101
00001101 3
true false
4294967295 32 11111111`,
          hints: [
            "`has` compares `(flags & mask) === mask`. `add` is `|`, `remove` is `& ~mask`, `toggle` is `^`.",
            "`(flags >>> 0).toString(2).padStart(8, \"0\")` converts to an unsigned binary string.",
            "For `countBits`, loop `while (n !== 0)`, add `n & 1`, then shift right with `n >>>= 1` so negative numbers terminate.",
          ],
          solution: `const READ = 1 << 0;
const WRITE = 1 << 1;
const EXEC = 1 << 2;
const ADMIN = 1 << 3;

const has = (flags, mask) => (flags & mask) === mask;
const add = (flags, mask) => flags | mask;
const remove = (flags, mask) => flags & ~mask;
const toggle = (flags, mask) => flags ^ mask;
const toBits = (flags) => (flags >>> 0).toString(2).padStart(8, "0");
const countBits = (n) => {
  let count = 0;
  while (n !== 0) {
    count += n & 1;
    n >>>= 1;
  }
  return count;
};

let perms = 0;
perms = add(perms, READ);
perms = add(perms, WRITE | EXEC);
console.log(toBits(perms), has(perms, WRITE), has(perms, ADMIN));
perms = remove(perms, WRITE);
console.log(toBits(perms));
perms = toggle(perms, ADMIN);
console.log(toBits(perms), countBits(perms));
console.log(has(READ | WRITE, READ | WRITE), has(READ, READ | WRITE));
console.log(-1 >>> 0, countBits(-1), toBits(-1 >>> 24));`,
          explain: "`(flags & mask) === mask` is the all-bits test; `(flags & mask) !== 0` would be \"any bit\". `remove` ANDs with the complement of the mask. In `countBits`, an arithmetic shift (`>>`) would keep the sign bit forever and loop endlessly on negatives; the unsigned shift `>>>` feeds in zeros, so after 32 steps `n` is 0. The same loop with `n &= n - 1` (clearing the lowest set bit) is the faster Kernighan variant.",
          leetcode: "number-of-1-bits",
        },
        {
          id: "binary-record",
          title: "Encode and decode a binary record",
          task: "Export `encodeRecord({ id, version, flags, score, name })` and `decodeRecord(bytes)` for this **big-endian** layout: `id` uint32 (4 bytes), `version` uint8, `flags` uint8, `score` float64 (8 bytes), `nameLength` uint16 (the number of UTF-8 **bytes** in the name), then the name bytes. `encodeRecord` returns a `Uint8Array` of exactly the needed size. `decodeRecord` accepts any `Uint8Array`, including a view into a larger buffer, and throws `RangeError(\"Truncated record\")` if the bytes are too short.",
          check: "test",
          starter: `export function encodeRecord({ id, version, flags, score, name }) {
  // TODO: size = 16 + byte length of the UTF-8 name; write the fields with a DataView
  return new Uint8Array(0);
}

export function decodeRecord(bytes) {
  // TODO: read the fields back with a DataView over the same bytes
  return {};
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeRecord, decodeRecord } from "./main.js";

const sample = { id: 258, version: 2, flags: 5, score: 3.5, name: "Asha" };

test("uses the big-endian layout", () => {
  const bytes = encodeRecord(sample);
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes.length, 16 + 4);
  assert.deepEqual([...bytes.subarray(0, 6)], [0, 0, 1, 2, 2, 5]);
  assert.deepEqual([...bytes.subarray(6, 14)], [0x40, 0x0c, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual([...bytes.subarray(14, 16)], [0, 4]);
  assert.deepEqual([...bytes.subarray(16)], [65, 115, 104, 97]);
});

test("round-trips a record", () => {
  assert.deepEqual(decodeRecord(encodeRecord(sample)), sample);
});

test("the name length counts bytes, not characters", () => {
  const record = { id: 4294967295, version: 255, flags: 0, score: -0.25, name: "Zoë € 😀" };
  const bytes = encodeRecord(record);
  const nameBytes = new TextEncoder().encode(record.name).length;
  assert.equal(nameBytes > record.name.length, true);
  assert.equal(bytes.length, 16 + nameBytes);
  assert.deepEqual(decodeRecord(bytes), record);
});

test("decodes from a view into a larger buffer", () => {
  const bytes = encodeRecord(sample);
  const padded = new Uint8Array(bytes.length + 7);
  padded.set(bytes, 3);
  assert.deepEqual(decodeRecord(padded.subarray(3, 3 + bytes.length)), sample);
});

test("rejects truncated input", () => {
  const bytes = encodeRecord(sample);
  assert.throws(() => decodeRecord(bytes.subarray(0, 10)), { name: "RangeError", message: "Truncated record" });
  assert.throws(() => decodeRecord(bytes.subarray(0, bytes.length - 1)), { name: "RangeError", message: "Truncated record" });
});

test("an empty name works", () => {
  const record = { id: 1, version: 1, flags: 1, score: 0, name: "" };
  assert.equal(encodeRecord(record).length, 16);
  assert.deepEqual(decodeRecord(encodeRecord(record)), record);
});
`,
          hints: [
            "Encode the name first with `new TextEncoder().encode(name)` so you know its byte length before allocating `new Uint8Array(16 + nameBytes.length)`.",
            "Create `new DataView(out.buffer, out.byteOffset, out.byteLength)` and use `setUint32(0, id)`, `setUint8(4, version)`, `setUint8(5, flags)`, `setFloat64(6, score)`, `setUint16(14, nameBytes.length)`; copy the name with `out.set(nameBytes, 16)`.",
            "When decoding, build the DataView with `bytes.byteOffset` and `bytes.byteLength`, otherwise a subarray is read from the start of its parent buffer. Check `bytes.length >= 16` and then `>= 16 + nameLength` before reading the name with `new TextDecoder().decode(bytes.subarray(16, 16 + nameLength))`.",
          ],
          solution: `const HEADER_BYTES = 16;

export function encodeRecord({ id, version, flags, score, name }) {
  const nameBytes = new TextEncoder().encode(name);
  const out = new Uint8Array(HEADER_BYTES + nameBytes.length);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  view.setUint32(0, id);
  view.setUint8(4, version);
  view.setUint8(5, flags);
  view.setFloat64(6, score);
  view.setUint16(14, nameBytes.length);
  out.set(nameBytes, HEADER_BYTES);
  return out;
}

export function decodeRecord(bytes) {
  if (bytes.length < HEADER_BYTES) throw new RangeError("Truncated record");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nameLength = view.getUint16(14);
  if (bytes.length < HEADER_BYTES + nameLength) throw new RangeError("Truncated record");
  return {
    id: view.getUint32(0),
    version: view.getUint8(4),
    flags: view.getUint8(5),
    score: view.getFloat64(6),
    name: new TextDecoder().decode(bytes.subarray(HEADER_BYTES, HEADER_BYTES + nameLength)),
  };
}`,
          explain: "A `DataView` takes an explicit offset and defaults to big-endian, so the layout is the same on every machine; a `Float64Array` over the same buffer would use the CPU's order and require 8-byte alignment. Passing `byteOffset` and `byteLength` is the classic fix for views into a shared or pooled buffer (Node's `Buffer.from` often hands you one). Never trust a length field: validating it against the real size before slicing is how binary parsers avoid out-of-bounds reads.",
        },
      ],
      interview: [
        {
          q: "What is the difference between Object.freeze, const and structuredClone?",
          a: "`const` prevents rebinding a variable, not mutating the object it points to. `Object.freeze` makes an object's own properties read-only, but only one level deep. `structuredClone` is about copying: it deep-copies most built-in types (Date, Map, Set, typed arrays, cycles) but throws on functions and drops prototypes, so you often combine copying with freezing.",
        },
        {
          q: "How do you update a deeply nested property immutably, and why does structural sharing matter?",
          a: "Copy each object or array along the path with spread or `slice` and reuse all other branches by reference. Unchanged subtrees keep their identity, so `prev === next` is a cheap, correct change check (React.memo, Redux selectors) and memory use is proportional to the path, not the tree. Immer automates the same thing.",
        },
        {
          q: "Why does `1 << 31` give a negative number, and what does `>>> 0` do?",
          a: "Bitwise operators work on signed 32-bit integers, so setting bit 31 yields a negative value. `x >>> 0` shifts by zero but reinterprets the result as an unsigned 32-bit integer, so `(1 << 31) >>> 0` is 2147483648. It is the idiom for getting unsigned values, for example when hashing or reading flags.",
        },
      ],
    },
  ],
};

export default level;
