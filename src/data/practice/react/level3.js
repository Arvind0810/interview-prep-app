// React · Level 3 — Hooks, Refs & Performance. Schema: see src/data/practice/index.js.
const level = {
  id: "react-hooks",
  title: "Hooks, Refs & Performance",
  summary: "Effect cleanup & race conditions, memoization tradeoffs, custom hooks, and useRef.",
  lessons: [
    {
      id: "effects-and-cleanup",
      title: "Effects, cleanup & race conditions",
      summary: "When you actually need useEffect, how cleanup prevents memory leaks, and cancelling stale async fetches.",
      minutes: 25,
      theory: [
        { type: "p", text: "`useEffect` is for **synchronizing with an external system** (subscriptions, timers, `fetch`, DOM APIs) — not for transforming props into state or reacting to user clicks (handle those in event handlers)." },
        { type: "h", text: "Preventing race conditions in async effects" },
        { type: "p", text: "If a user types `\"a\"` then `\"ab\"` quickly, the request for `\"a\"` might resolve *after* `\"ab\"` and overwrite newer results. Always return a cleanup function that aborts an `AbortController` or sets `let ignore = true`." },
        { type: "code", label: "Safe async effect with cleanup", code: "useEffect(() => {\n  const controller = new AbortController();\n  fetch(`/api/search?q=${query}`, { signal: controller.signal })\n    .then(r => r.json())\n    .then(setResults)\n    .catch(err => { if (err.name !== \"AbortError\") setError(err); });\n  return () => controller.abort();\n}, [query]);" },
        { type: "warn", text: "In development, React StrictMode mounts, unmounts, and remounts components once to expose missing cleanups. If your effect breaks when run twice, the cleanup is missing." },
      ],
      example: {
        title: "Stale-response guard in async loaders",
        code: `function createLoader() {
  let activeToken = 0;
  return async function load(delayMs, value, onResult) {
    const token = ++activeToken;
    await new Promise((r) => setTimeout(r, delayMs));
    if (token === activeToken) onResult(value);
  };
}

const load = createLoader();
const seen = [];
await Promise.all([
  load(40, "stale-a", (v) => seen.push(v)),
  load(10, "fresh-ab", (v) => seen.push(v)),
]);
console.log(seen.join(","));`,
        output: `fresh-ab`,
        notes: [
          "Even though `stale-a` started first and finished last, the token check (just like `ignore` in `useEffect` cleanup) discards it.",
        ],
      },
      challenges: [
        {
          id: "effect-cleanup-tracker",
          title: "Track effect mount and cleanup order",
          task: "Implement `runEffectLifecycle(onMount)` that calls `onMount()`, stores its returned cleanup function, and returns a `unmount()` function that invokes that cleanup (if provided).",
          check: "test",
          starter: `export function runEffectLifecycle(onMount) {
  onMount();
  return () => {};
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { runEffectLifecycle } from "./main.js";

test("runs cleanup on unmount and handles void effects", () => {
  const log = [];
  const unmount1 = runEffectLifecycle(() => {
    log.push("sub");
    return () => log.push("unsub");
  });
  unmount1();
  assert.deepEqual(log, ["sub", "unsub"]);

  const unmount2 = runEffectLifecycle(() => { log.push("only"); });
  unmount2();
  assert.deepEqual(log, ["sub", "unsub", "only"]);
});`,
          hints: [
            "Capture `const cleanup = onMount();`.",
            "In the returned function, check `if (typeof cleanup === \"function\") cleanup();`.",
          ],
          solution: `export function runEffectLifecycle(onMount) {
  const cleanup = onMount();
  return () => {
    if (typeof cleanup === "function") cleanup();
  };
}`,
          explain: "React invokes the cleanup function before re-running the effect for new dependencies and when the component unmounts.",
        },
        {
          id: "abort-stale-request",
          title: "Cancel a previous request with AbortController",
          task: "Complete `createAbortableRunner(task)` so calling `run(arg)` aborts any previous in-flight `AbortController` before creating a new one and calling `task(arg, controller.signal)`.",
          check: "test",
          starter: `export function createAbortableRunner(task) {
  return (arg) => {
    const controller = new AbortController();
    return task(arg, controller.signal);
  };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createAbortableRunner } from "./main.js";

test("aborts previous signal when called again", () => {
  const signals = [];
  const run = createAbortableRunner((_arg, signal) => signals.push(signal));
  run("a");
  assert.equal(signals[0].aborted, false);
  run("b");
  assert.equal(signals[0].aborted, true);
  assert.equal(signals[1].aborted, false);
});`,
          hints: [
            "Keep `let prev = null;` in the closure.",
            "Before creating the new controller, call `prev?.abort();` and update `prev = controller;`.",
          ],
          solution: `export function createAbortableRunner(task) {
  let prev = null;
  return (arg) => {
    prev?.abort();
    const controller = new AbortController();
    prev = controller;
    return task(arg, controller.signal);
  };
}`,
          explain: "Aborting the previous `AbortController` before starting the next request is the standard `useEffect` cleanup pattern for `fetch`.",
        },
        {
          id: "deps-shallow-compare",
          title: "Implement dependency array comparison",
          task: "Write `depsChanged(prevDeps, nextDeps)` using `Object.is` (just like React's `useEffect` / `useMemo`). Return `true` if `prevDeps` is `null` or lengths differ or any element differs.",
          check: "test",
          starter: `export function depsChanged(prevDeps, nextDeps) {
  return true;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { depsChanged } from "./main.js";

test("uses Object.is per element", () => {
  assert.equal(depsChanged(null, [1]), true);
  assert.equal(depsChanged([1, NaN], [1, NaN]), false);
  assert.equal(depsChanged([0], [-0]), true);
  assert.equal(depsChanged([{}], [{}]), true);
  assert.equal(depsChanged([1], [1, 2]), true);
});`,
          hints: [
            "If `!prevDeps || prevDeps.length !== nextDeps.length`, return `true`.",
            "Use `prevDeps.some((dep, i) => !Object.is(dep, nextDeps[i]))`.",
          ],
          solution: `export function depsChanged(prevDeps, nextDeps) {
  if (!prevDeps || prevDeps.length !== nextDeps.length) return true;
  return prevDeps.some((dep, i) => !Object.is(dep, nextDeps[i]));
}`,
          explain: "React compares dependency arrays with `Object.is`, which is why a new `{}` literal on every render triggers the effect every time, while `NaN` equals `NaN`.",
        },
      ],
      interview: [
        { q: "When should you NOT use `useEffect`?", a: "For transforming data for rendering (compute during render), resetting state when a prop changes (use a `key` on the component), or handling user events (run logic directly in the event handler)." },
      ],
    },
    {
      id: "memo-and-identity",
      title: "Memoization & reference stability",
      summary: "useMemo, useCallback, React.memo, and when memoization actually helps vs hurts.",
      minutes: 25,
      theory: [
        { type: "p", text: "Every render creates new function and object references. Usually that is fast and harmless. Memoization (`useMemo`, `useCallback`, `React.memo`) only pays off in two cases: **expensive computations** (filtering/sorting thousands of rows) or **preserving reference equality** for a `React.memo` child or `useEffect` dependency." },
        { type: "tip", text: "Before reaching for `useMemo`, try **moving state down** into a smaller child component or **passing JSX as `children`**. That eliminates unnecessary child re-renders with zero memoization overhead." },
        { type: "warn", text: "`React.memo(Child)` is wasted if the parent passes an inline `onClick={() => ...}` or `style={{ color: 'red' }}` without `useCallback` / `useMemo`, because shallow prop comparison still sees a new reference." },
      ],
      example: {
        title: "Memoizing derived list work",
        code: `import { useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function SortedPrices({ prices }) {
  const sorted = useMemo(() => [...prices].sort((a, b) => a - b), [prices]);
  return <p>{sorted.join(",")}</p>;
}

console.log(renderToStaticMarkup(<SortedPrices prices={[300, 100, 200]} />));`,
        output: `<p>100,200,300</p>`,
        notes: [
          "Notice `[...prices].sort(...)` copies the array first — `.sort()` mutates in place, which would mutate props if not copied.",
        ],
      },
      challenges: [
        {
          id: "memo-compute-filter",
          title: "Memoize a filtered & sorted list",
          task: "Complete `FilteredNames` using `useMemo` to filter `names` containing `query` (case-insensitive) and sort alphabetically, rendering `<ul>` with `<li key={n}>{n}</li>`.",
          starter: `import { useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function FilteredNames({ names, query }) {
  return <ul></ul>;
}

console.log(renderToStaticMarkup(
  <FilteredNames names={["Zoya", "Asha", "Arvind", "Meera"]} query="ar" />
));`,
          expected: `<ul><li>Arvind</li></ul>`,
          hints: [
            "Normalize `query.toLowerCase()` inside `useMemo`.",
            "Dependency array should be `[names, query]`.",
          ],
          solution: `import { useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function FilteredNames({ names, query }) {
  const visible = useMemo(() => {
    const q = query.toLowerCase();
    return names.filter((n) => n.toLowerCase().includes(q)).sort();
  }, [names, query]);

  return (
    <ul>
      {visible.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}

console.log(renderToStaticMarkup(
  <FilteredNames names={["Zoya", "Asha", "Arvind", "Meera"]} query="ar" />
));`,
          explain: "`useMemo` caches the filtered/sorted array across re-renders as long as `names` and `query` keep the same references.",
        },
        {
          id: "shallow-equal-props",
          title: "Implement React.memo's shallowEqual",
          task: "Write `shallowEqual(prevProps, nextProps)` that returns `true` if both objects have the exact same keys and every value matches via `Object.is`.",
          check: "test",
          starter: `export function shallowEqual(prevProps, nextProps) {
  return false;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { shallowEqual } from "./main.js";

test("compares own keys with Object.is", () => {
  const fn = () => {};
  assert.equal(shallowEqual({ a: 1, fn }, { a: 1, fn }), true);
  assert.equal(shallowEqual({ a: 1, fn: () => {} }, { a: 1, fn: () => {} }), false);
  assert.equal(shallowEqual({ a: 1 }, { a: 1, b: 2 }), false);
  assert.equal(shallowEqual({ a: 1, b: 2 }, { a: 1 }), false);
});`,
          hints: [
            "Compare `Object.keys(prevProps)` and `Object.keys(nextProps)` lengths first.",
            "Then check `keys.every(k => Object.hasOwn(nextProps, k) && Object.is(prevProps[k], nextProps[k]))`.",
          ],
          solution: `export function shallowEqual(prevProps, nextProps) {
  if (Object.is(prevProps, nextProps)) return true;
  const keysA = Object.keys(prevProps);
  const keysB = Object.keys(nextProps);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => Object.hasOwn(nextProps, k) && Object.is(prevProps[k], nextProps[k]));
}`,
          explain: "This is the exact shallow comparison `React.memo` runs before deciding whether to skip re-rendering a child component.",
        },
        {
          id: "use-callback-stable",
          title: "Return a stable callback with useCallback",
          task: "Complete `SearchBox` using `useCallback` for `handleFormat` (depends on `[prefix]`) and `useId`? No — just format `label` with `handleFormat(label)` to render `<button>{handleFormat(label)}</button>`.",
          starter: `import { useCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function SearchBox({ prefix, label }) {
  return <button>{label}</button>;
}

console.log(renderToStaticMarkup(<SearchBox prefix="Search" label="Users" />));`,
          expected: `<button>Search: Users</button>`,
          hints: [
            "Define `const handleFormat = useCallback((text) => \`${prefix}: ${text}\`, [prefix]);`.",
            "Render `<button>{handleFormat(label)}</button>`.",
          ],
          solution: `import { useCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function SearchBox({ prefix, label }) {
  const handleFormat = useCallback((text) => \`\${prefix}: \${text}\`, [prefix]);
  return <button>{handleFormat(label)}</button>;
}

console.log(renderToStaticMarkup(<SearchBox prefix="Search" label="Users" />));`,
          explain: "`useCallback(fn, deps)` is equivalent to `useMemo(() => fn, deps)` — it preserves the function's identity across renders unless `deps` change.",
        },
      ],
      interview: [
        { q: "What is the React Compiler doing to `useMemo` and `useCallback`?", a: "The React Compiler automatically memoizes components and values at build time based on data-flow analysis, reducing the need for manual `useMemo`/`useCallback` except as explicit escape hatches." },
      ],
    },
    {
      id: "custom-hooks-and-refs",
      title: "Custom hooks & useRef",
      summary: "Extracting reusable hook logic, rules of hooks, and using useRef for mutable instance values without re-renders.",
      minutes: 20,
      theory: [
        { type: "p", text: "A **custom hook** is just a function whose name starts with `use` and that calls other hooks. Two components calling the same custom hook do **not** share state — each call gets its own isolated hook state." },
        { type: "h", text: "useRef vs useState" },
        { type: "list", items: [
          "Updating `ref.current` is synchronous and does **not** trigger a re-render (ideal for timer IDs, previous values, or DOM nodes).",
          "Updating `setState` schedules a re-render so the UI reflects the new value.",
          "Never read or write `ref.current` during render for values that affect JSX output — keep render pure.",
        ] },
      ],
      example: {
        title: "Custom hook for formatted pagination",
        code: `import { useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function usePagination(items, page, pageSize) {
  return useMemo(() => {
    const start = (page - 1) * pageSize;
    return {
      slice: items.slice(start, start + pageSize),
      totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
    };
  }, [items, page, pageSize]);
}

function PageView({ items, page }) {
  const { slice, totalPages } = usePagination(items, page, 2);
  return <p>{slice.join(",")} ({page}/{totalPages})</p>;
}

console.log(renderToStaticMarkup(<PageView items={["a", "b", "c", "d", "e"]} page={2} />));`,
        output: `<p>c,d (2/3)</p>`,
        notes: [
          "Custom hooks encapsulate reusable state/memoization cleanly and follow the `use*` naming convention so React's linter can enforce the Rules of Hooks.",
        ],
      },
      challenges: [
        {
          id: "use-debounce-helper",
          title: "Build a debounce controller",
          task: "Implement `createDebouncer(fn, delayMs)` returning `{ call(...args), cancel() }`. Calling `call` clears any pending timer and schedules `fn(...args)` after `delayMs`.",
          check: "test",
          starter: `export function createDebouncer(fn, delayMs) {
  return {
    call(...args) { fn(...args); },
    cancel() {},
  };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createDebouncer } from "./main.js";

test("only fires the last call after delay and supports cancel", async () => {
  const calls = [];
  const d = createDebouncer((v) => calls.push(v), 25);
  d.call("a");
  d.call("ab");
  d.call("abc");
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(calls, ["abc"]);

  d.call("ignored");
  d.cancel();
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(calls, ["abc"]);
});`,
          hints: [
            "Store `let timerId = null;` (just like `timerRef.current` in a React hook).",
            "In `cancel()`, call `if (timerId !== null) { clearTimeout(timerId); timerId = null; }`.",
          ],
          solution: `export function createDebouncer(fn, delayMs) {
  let timerId = null;
  const cancel = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };
  return {
    call(...args) {
      cancel();
      timerId = setTimeout(() => {
        timerId = null;
        fn(...args);
      }, delayMs);
    },
    cancel,
  };
}`,
          explain: "Inside a `useDebounce` hook, `timerId` lives in a `useRef` so clearing/replacing the timer never triggers an extra re-render.",
        },
        {
          id: "use-ref-initial",
          title: "Initialize a ref object",
          task: "Complete `IdStamp` using `useRef(\"stamp-1\")` to render `<span data-stamp=\"stamp-1\">{text}</span>`.",
          starter: `import { useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function IdStamp({ text }) {
  return <span>{text}</span>;
}

console.log(renderToStaticMarkup(<IdStamp text="Ready" />));`,
          expected: `<span data-stamp="stamp-1">Ready</span>`,
          hints: [
            "Call `const stampRef = useRef(\"stamp-1\");`.",
            "Pass `data-stamp={stampRef.current}` on `<span>`.",
          ],
          solution: `import { useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function IdStamp({ text }) {
  const stampRef = useRef("stamp-1");
  return <span data-stamp={stampRef.current}>{text}</span>;
}

console.log(renderToStaticMarkup(<IdStamp text="Ready" />));`,
          explain: "`useRef(initialValue)` returns `{ current: initialValue }` that persists for the full lifetime of the component.",
        },
        {
          id: "custom-hook-currency",
          title: "Extract a custom useFormattedMoney hook",
          task: "Extract `useFormattedMoney(paise)` that returns `₹` + `(paise / 100).toFixed(2)` and use it in `InvoiceLine` to render `<span>₹49.50</span>`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function InvoiceLine({ paise }) {
  return <span>{paise}</span>;
}

console.log(renderToStaticMarkup(<InvoiceLine paise={4950} />));`,
          expected: `<span>₹49.50</span>`,
          hints: [
            "Define `function useFormattedMoney(paise) { return \`₹\${(paise / 100).toFixed(2)}\`; }`.",
            "Call `const formatted = useFormattedMoney(paise);` inside `InvoiceLine`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function useFormattedMoney(paise) {
  return \`₹\${(paise / 100).toFixed(2)}\`;
}

function InvoiceLine({ paise }) {
  const formatted = useFormattedMoney(paise);
  return <span>{formatted}</span>;
}

console.log(renderToStaticMarkup(<InvoiceLine paise={4950} />));`,
          explain: "Naming reusable component logic `use*` keeps formatting/memoization/hook rules consistent across the codebase.",
        },
      ],
      interview: [
        { q: "Why can't you call a hook conditionally inside an `if` block?", a: "React tracks hooks by their **call order** in a linked list per component fiber. Skipping a hook on one render shifts every subsequent hook's slot and corrupts state." },
      ],
    },
  ],
};

export default level;
