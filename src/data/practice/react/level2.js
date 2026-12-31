// React · Level 2 — State, Reducers & Context. Schema: see src/data/practice/index.js.
const level = {
  id: "react-state",
  title: "State, Reducers & Context",
  summary: "Immutable state updates, functional updaters, useReducer state machines, and Context provider patterns.",
  lessons: [
    {
      id: "state-and-immutability",
      title: "State updates & immutability",
      summary: "Why React compares state by reference, batching multiple updates, and updating nested objects/arrays cleanly.",
      minutes: 25,
      theory: [
        { type: "p", text: "React decides whether state changed using `Object.is(prev, next)`. If you mutate an array (`items.push(x)`) or object (`user.name = \"X\"`) in place and pass the same reference to `setState`, React sees the same reference and **skips the re-render**." },
        { type: "h", text: "Batching and functional updaters" },
        { type: "p", text: "In React 18+, all state updates (even inside `setTimeout`, promises, or native event listeners) are **automatically batched** into a single re-render. When the next state depends on the previous state, pass an updater function `setCount(c => c + 1)` so multiple queued updates in the same render cycle don't read stale `count`." },
        { type: "code", label: "Immutable array and object updates", code: "// Add:    [...items, newItem]\n// Remove: items.filter(x => x.id !== id)\n// Update: items.map(x => x.id === id ? { ...x, done: true } : x)\n// Nested: { ...state, profile: { ...state.profile, city: \"Mumbai\" } }" },
      ],
      example: {
        title: "Immutable cart state transitions",
        code: `function addItem(cart, item) {
  const existing = cart.find((x) => x.id === item.id);
  if (existing) {
    return cart.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x));
  }
  return [...cart, { ...item, qty: 1 }];
}

const s1 = addItem([], { id: "book", price: 300 });
const s2 = addItem(s1, { id: "book", price: 300 });
console.log(s1 !== s2, s1[0].qty, s2[0].qty);`,
        output: `true 1 2`,
        notes: [
          "`s1` is untouched (`qty: 1`) while `s2` is a new array with a new item object (`qty: 2`).",
        ],
      },
      challenges: [
        {
          id: "toggle-todo-immutable",
          title: "Toggle a nested item immutably",
          task: "Write `toggleTodo(todos, id)` that returns a new array where the matching todo has `done` flipped, without mutating the input array or its objects.",
          check: "test",
          starter: `export function toggleTodo(todos, id) {
  return todos;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { toggleTodo } from "./main.js";

test("toggles matching todo without mutating input", () => {
  const orig = [{ id: 1, done: false }, { id: 2, done: true }];
  const next = toggleTodo(orig, 1);
  assert.notEqual(next, orig);
  assert.notEqual(next[0], orig[0]);
  assert.equal(next[0].done, true);
  assert.equal(orig[0].done, false);
  assert.equal(next[1], orig[1]);
});`,
          hints: [
            "Use `.map()` over `todos`.",
            "For `t.id === id`, return `{ ...t, done: !t.done }`; otherwise return `t`.",
          ],
          solution: `export function toggleTodo(todos, id) {
  return todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
}`,
          explain: "Returning a new object only for the changed item preserves structural sharing for unchanged items (`next[1] === orig[1]`) while giving React a new reference for the changed row.",
        },
        {
          id: "updater-queue",
          title: "Simulate React's updater queue",
          task: "Implement `applyUpdates(initial, updates)` where `updates` is an array of either plain values or updater functions `(prev) => next` (just like `setState`).",
          check: "test",
          starter: `export function applyUpdates(initial, updates) {
  return initial;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { applyUpdates } from "./main.js";

test("processes values and functional updaters in order", () => {
  const result = applyUpdates(0, [(n) => n + 1, (n) => n + 1, 10, (n) => n * 2]);
  assert.equal(result, 20);
});`,
          hints: [
            "Reduce over `updates` starting from `initial`.",
            "If `typeof u === \"function\"`, call `u(acc)`, else return `u`.",
          ],
          solution: `export function applyUpdates(initial, updates) {
  return updates.reduce((acc, u) => (typeof u === "function" ? u(acc) : u), initial);
}`,
          explain: "This is literally how React's hook queue works between renders: plain values replace the state, while functional updaters receive the latest queued value.",
        },
        {
          id: "render-derived-state",
          title: "Derived values instead of duplicate state",
          task: "Complete `CartSummary` so it computes `totalCount` and `totalAmount` directly from `items` during render (no extra state needed) and renders `<p>2 items — ₹550</p>`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function CartSummary({ items }) {
  return <p></p>;
}

console.log(renderToStaticMarkup(
  <CartSummary items={[{ qty: 1, price: 250 }, { qty: 1, price: 300 }]} />
));`,
          expected: `<p>2 items — ₹550</p>`,
          hints: [
            "Compute `totalCount` and `totalAmount` with `.reduce()` before `return`.",
            "Render `<p>{totalCount} items — ₹{totalAmount}</p>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function CartSummary({ items }) {
  const totalCount = items.reduce((s, x) => s + x.qty, 0);
  const totalAmount = items.reduce((s, x) => s + x.qty * x.price, 0);
  return <p>{totalCount} items — ₹{totalAmount}</p>;
}

console.log(renderToStaticMarkup(
  <CartSummary items={[{ qty: 1, price: 250 }, { qty: 1, price: 300 }]} />
));`,
          explain: "Anything you can compute from props or existing state should be derived during render — storing it in separate `useState` risks out-of-sync bugs.",
        },
      ],
      interview: [
        { q: "Why does calling `setCount(count + 1)` three times in one click handler only increment by 1?", a: "`count` is a constant snapshot for that render. All three calls pass the same `count + 1`. Passing `setCount(c => c + 1)` queues three updater functions that each receive the previous result, incrementing by 3." },
      ],
    },
    {
      id: "reducers-and-actions",
      title: "useReducer & state machines",
      summary: "Structuring complex state transitions as pure reducers, exhaustive action handling, and avoiding impossible states.",
      minutes: 25,
      theory: [
        { type: "p", text: "When multiple pieces of state change together (like `status`, `data`, and `error` in an async fetch), `useReducer` keeps transitions in one pure `(state, action) => nextState` function that can be unit-tested without rendering any UI." },
        { type: "tip", text: "Model mutually exclusive states with a single `status` field (`\"idle\" | \"loading\" | \"success\" | \"error\"`) rather than separate `isLoading` and `isError` booleans, which can accidentally both be `true`." },
        { type: "code", label: "Pure reducer pattern", code: "function reducer(state, action) {\n  switch (action.type) {\n    case \"FETCH_START\": return { status: \"loading\", data: null, error: null };\n    case \"FETCH_OK\":    return { status: \"success\", data: action.payload, error: null };\n    case \"FETCH_ERR\":   return { status: \"error\", data: null, error: action.error };\n    default:            return state;\n  }\n}" },
      ],
      example: {
        title: "Async fetch state machine",
        code: `function fetchReducer(state, action) {
  switch (action.type) {
    case "START": return { status: "loading", data: null, error: null };
    case "OK":    return { status: "success", data: action.data, error: null };
    case "ERR":   return { status: "error", data: null, error: action.error };
    default:      return state;
  }
}

let s = { status: "idle", data: null, error: null };
s = fetchReducer(s, { type: "START" });
s = fetchReducer(s, { type: "OK", data: [1, 2, 3] });
console.log(s.status, s.data.length);`,
        output: `success 3`,
        notes: [
          "Every transition clears stale `error` or `data` from previous requests.",
        ],
      },
      challenges: [
        {
          id: "counter-reducer",
          title: "Step-based counter reducer",
          task: "Implement `counterReducer(state, action)` supporting `\"INC\"`, `\"DEC\"`, and `\"RESET\"` (resets `count` to `0`). Unknown actions must return `state` unchanged.",
          check: "test",
          starter: `export function counterReducer(state, action) {
  return state;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { counterReducer } from "./main.js";

test("handles INC, DEC, RESET and unknown", () => {
  let s = { count: 0, step: 5 };
  s = counterReducer(s, { type: "INC" });
  assert.equal(s.count, 5);
  s = counterReducer(s, { type: "DEC" });
  assert.equal(s.count, 0);
  s = counterReducer({ count: 15, step: 5 }, { type: "RESET" });
  assert.deepEqual(s, { count: 0, step: 5 });
  assert.equal(counterReducer(s, { type: "NOOP" }), s);
});`,
          hints: [
            "Use `switch (action.type)`.",
            "Spread `...state` so `step` is preserved on every transition.",
          ],
          solution: `export function counterReducer(state, action) {
  switch (action.type) {
    case "INC":
      return { ...state, count: state.count + state.step };
    case "DEC":
      return { ...state, count: state.count - state.step };
    case "RESET":
      return { ...state, count: 0 };
    default:
      return state;
  }
}`,
          explain: "Because `step` lives in state, `INC` and `DEC` can read it directly without needing the caller to pass it on every dispatch.",
        },
        {
          id: "filter-reducer",
          title: "Search & filter reducer with page reset",
          task: "Implement `filterReducer(state, action)`: `SET_QUERY` updates `query` AND resets `page` to `1`; `SET_PAGE` updates `page`.",
          check: "test",
          starter: `export function filterReducer(state, action) {
  return state;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { filterReducer } from "./main.js";

test("SET_QUERY resets page to 1", () => {
  const s1 = { query: "", page: 4 };
  const s2 = filterReducer(s1, { type: "SET_QUERY", query: "go" });
  assert.deepEqual(s2, { query: "go", page: 1 });
  const s3 = filterReducer(s2, { type: "SET_PAGE", page: 2 });
  assert.deepEqual(s3, { query: "go", page: 2 });
});`,
          hints: [
            "In `SET_QUERY`, return `{ ...state, query: action.query, page: 1 }`.",
            "In `SET_PAGE`, return `{ ...state, page: action.page }`.",
          ],
          solution: `export function filterReducer(state, action) {
  switch (action.type) {
    case "SET_QUERY":
      return { ...state, query: action.query, page: 1 };
    case "SET_PAGE":
      return { ...state, page: action.page };
    default:
      return state;
  }
}`,
          explain: "Coupling `SET_QUERY` with `page: 1` inside the reducer guarantees you never forget to reset pagination when the search term changes.",
        },
        {
          id: "render-with-reducer",
          title: "Use useReducer during initial render",
          task: "Complete `Stepper` using `useReducer` with `initialCount` so it renders `<span>Count: 10</span>`.",
          starter: `import { useReducer } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function reducer(state, action) {
  return action.type === "inc" ? state + 1 : state;
}

function Stepper({ initialCount }) {
  return <span>Count: 0</span>;
}

console.log(renderToStaticMarkup(<Stepper initialCount={10} />));`,
          expected: `<span>Count: 10</span>`,
          hints: [
            "Call `const [count] = useReducer(reducer, initialCount);`.",
            "Render `<span>Count: {count}</span>`.",
          ],
          solution: `import { useReducer } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function reducer(state, action) {
  return action.type === "inc" ? state + 1 : state;
}

function Stepper({ initialCount }) {
  const [count] = useReducer(reducer, initialCount);
  return <span>Count: {count}</span>;
}

console.log(renderToStaticMarkup(<Stepper initialCount={10} />));`,
          explain: "`useReducer` works during server rendering too, returning the initial state on the first pass.",
        },
      ],
      interview: [
        { q: "When do you pick `useReducer` over `useState`?", a: "When multiple fields change together, when the next state depends on complex previous state, or when you want to pass a stable `dispatch` down without recreating callbacks." },
      ],
    },
    {
      id: "context-and-composition",
      title: "Context & provider patterns",
      summary: "Sharing values across a subtree with createContext and useContext, nested providers, and avoiding unnecessary re-renders.",
      minutes: 25,
      theory: [
        { type: "p", text: "Context lets a parent component provide data (`theme`, `auth`, `locale`) to any descendant without passing props through every intermediate layer. When a `<MyContext value={...}>` (or `<MyContext.Provider value={...}>`) updates, every consumer calling `useContext(MyContext)` re-renders." },
        { type: "tip", text: "In React 19, you can render `<ThemeContext value=\"dark\">` directly without `.Provider` — both forms work." },
        { type: "warn", text: "Passing a fresh inline object `<AuthContext value={{ user, login }}>` on every parent render forces **every** context consumer to re-render even when `user` didn't change. Memoize the value or split state and dispatch into two separate contexts." },
      ],
      example: {
        title: "Nested Context providers",
        code: `import { createContext, useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const ThemeContext = createContext("light");

function Banner() {
  const theme = useContext(ThemeContext);
  return <div data-theme={theme}>Hello</div>;
}

console.log(renderToStaticMarkup(
  <ThemeContext value="dark">
    <Banner />
  </ThemeContext>
));`,
        output: `<div data-theme="dark">Hello</div>`,
        notes: [
          "The nearest ancestor provider wins; if there is none, `useContext` returns the default passed to `createContext`.",
        ],
      },
      challenges: [
        {
          id: "locale-context",
          title: "Consume a LocaleContext",
          task: "Create `LocaleContext` with default `\"en\"`, update `Greeting` to read it with `useContext`, and wrap the second `<Greeting />` in `<LocaleContext value=\"hi\">`.",
          starter: `import { createContext, useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function Greeting() {
  return <p>lang:en</p>;
}

console.log(renderToStaticMarkup(
  <div>
    <Greeting />
    <Greeting />
  </div>
));`,
          expected: `<div><p>lang:en</p><p>lang:hi</p></div>`,
          hints: [
            "Define `const LocaleContext = createContext(\"en\");`.",
            "Wrap the second `<Greeting />` in `<LocaleContext value=\"hi\"><Greeting /></LocaleContext>`.",
          ],
          solution: `import { createContext, useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const LocaleContext = createContext("en");

function Greeting() {
  const locale = useContext(LocaleContext);
  return <p>lang:{locale}</p>;
}

console.log(renderToStaticMarkup(
  <div>
    <Greeting />
    <LocaleContext value="hi">
      <Greeting />
    </LocaleContext>
  </div>
));`,
          explain: "The first `<Greeting />` has no ancestor provider so it receives the default `\"en\"`; the second reads `\"hi\"` from its enclosing `LocaleContext`.",
        },
        {
          id: "custom-context-guard",
          title: "Guard a custom useAuth hook",
          task: "Create `AuthContext = createContext(null)` and `useAuth()` that throws `new Error(\"useAuth must be used inside AuthProvider\")` when the context value is `null`.",
          check: "test",
          starter: `import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AuthContext, useAuth } from "./main.js";

function Probe() {
  const auth = useAuth();
  return createElement("span", null, auth.user);
}

test("throws outside provider and reads inside provider", () => {
  assert.throws(() => renderToStaticMarkup(createElement(Probe)), /AuthProvider/);
  const html = renderToStaticMarkup(
    createElement(AuthContext, { value: { user: "Arvind" } }, createElement(Probe))
  );
  assert.equal(html, "<span>Arvind</span>");
});`,
          hints: [
            "Read `const ctx = useContext(AuthContext);`.",
            "If `!ctx`, throw `new Error(\"useAuth must be used inside AuthProvider\")`.",
          ],
          solution: `import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}`,
          explain: "Failing fast with a clear error message when a context hook is called outside its provider prevents silent `Cannot read properties of null` bugs downstream.",
        },
        {
          id: "split-state-dispatch",
          title: "Split state and dispatch contexts",
          task: "Complete `App` using `StateContext` and `DispatchContext` so `CountDisplay` reads `StateContext` and renders `<span>42</span>`.",
          starter: `import { createContext, useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const StateContext = createContext(0);
const DispatchContext = createContext(() => {});

function CountDisplay() {
  return <span>0</span>;
}

console.log(renderToStaticMarkup(
  <StateContext value={42}>
    <DispatchContext value={() => {}}>
      <CountDisplay />
    </DispatchContext>
  </StateContext>
));`,
          expected: `<span>42</span>`,
          hints: [
            "Call `const count = useContext(StateContext);` inside `CountDisplay`.",
          ],
          solution: `import { createContext, useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const StateContext = createContext(0);
const DispatchContext = createContext(() => {});

function CountDisplay() {
  const count = useContext(StateContext);
  return <span>{count}</span>;
}

console.log(renderToStaticMarkup(
  <StateContext value={42}>
    <DispatchContext value={() => {}}>
      <CountDisplay />
    </DispatchContext>
  </StateContext>
));`,
          explain: "Splitting state and dispatch into separate contexts means components that only call `dispatch` never re-render when `state` changes.",
        },
      ],
      interview: [
        { q: "Does React Context replace Redux or Zustand?", a: "Context is a dependency-injection mechanism, not a state manager. Every consumer re-renders whenever the context value reference changes, so high-frequency updates (like mouse coordinates or large stores with selectors) belong in external stores or split contexts." },
      ],
    },
  ],
};

export default level;
