// React · Level 5 — Capstone Project. Schema: see src/data/practice/index.js.
const level = {
  id: "react-capstone",
  title: "Capstone Project",
  summary: "Build a complete Expense & Budget Tracker combining JSX, props, lists/keys, reducers, Context, hooks, useId, Error Boundaries, and SSR.",
  lessons: [
    {
      id: "capstone-expense-tracker",
      title: "Project: Expense & Budget Tracker",
      summary: "Assemble a full React application in four progressive steps covering state reducers, Context, accessible forms, memoized lists, and Error Boundaries.",
      minutes: 45,
      theory: [
        { type: "p", text: "This capstone brings every React level together into one cohesive **Expense & Budget Tracker**. Instead of isolated snippets, each challenge builds one layer of the app:" },
        { type: "list", items: [
          "**Step 1 (State & Reducers)**: Build `expenseReducer` with immutable updates (`ADD`, `TOGGLE`, `SET_FILTER`).",
          "**Step 2 (Context & Custom Hooks)**: Build `BudgetContext`, a guarded `useBudget()` hook, and `useFormattedINR(paise)`.",
          "**Step 3 (JSX, Keys, `useId` & `useMemo`)**: Build accessible `<ExpenseForm />` and memoized `<ExpenseList />` with safe empty-state rendering.",
          "**Step 4 (Error Boundary & Full App Assembly)**: Wrap `<ExpenseTracker />` in an `ErrorBoundary` + `Suspense` shell and render the complete app.",
        ] },
        { type: "tip", text: "You can copy all four parts into one `main.jsx` (or separate component files in a Vite/Next.js project) after finishing to run the full tracker in the browser." },
      ],
      example: {
        title: "End-to-end architecture preview",
        code: `import { createContext, useContext, useId, useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const CurrencyCtx = createContext("₹");

function Summary({ items }) {
  const sym = useContext(CurrencyCtx);
  const id = useId();
  const total = useMemo(() => items.reduce((s, x) => s + x.paise, 0), [items]);
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>Total</h2>
      <p>{sym}{(total / 100).toFixed(2)}</p>
    </section>
  );
}

console.log(renderToStaticMarkup(
  <CurrencyCtx value="₹">
    <Summary items={[{ paise: 12500 }, { paise: 25000 }]} />
  </CurrencyCtx>
));`,
        output: `<section aria-labelledby="_R_0_"><h2 id="_R_0_">Total</h2><p>₹375.00</p></section>`,
        notes: [
          "Context, `useId`, `useMemo`, and SSR markup all compose cleanly in one tree.",
        ],
      },
      challenges: [
        {
          id: "capstone-step-1-reducer",
          title: "Step 1: Expense state reducer",
          task: "Implement `expenseReducer(state, action)` for `{ items, filter }` supporting `ADD` (`{ type: \"ADD\", item }`), `TOGGLE` (`{ type: \"TOGGLE\", id }` flipping `paid`), and `SET_FILTER` (`{ type: \"SET_FILTER\", filter }`). Keep all updates immutable.",
          check: "test",
          starter: `export function expenseReducer(state, action) {
  return state;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { expenseReducer } from "./main.js";

test("handles ADD, TOGGLE, SET_FILTER immutably", () => {
  const s0 = { items: [], filter: "all" };
  const s1 = expenseReducer(s0, { type: "ADD", item: { id: "e1", title: "Rent", paise: 1500000, paid: false } });
  assert.equal(s0.items.length, 0);
  assert.equal(s1.items.length, 1);

  const s2 = expenseReducer(s1, { type: "TOGGLE", id: "e1" });
  assert.equal(s2.items[0].paid, true);
  assert.equal(s1.items[0].paid, false);

  const s3 = expenseReducer(s2, { type: "SET_FILTER", filter: "paid" });
  assert.equal(s3.filter, "paid");
});`,
          hints: [
            "For `ADD`: `{ ...state, items: [...state.items, action.item] }`.",
            "For `TOGGLE`: `{ ...state, items: state.items.map(x => x.id === action.id ? { ...x, paid: !x.paid } : x) }`.",
          ],
          solution: `export function expenseReducer(state, action) {
  switch (action.type) {
    case "ADD":
      return { ...state, items: [...state.items, action.item] };
    case "TOGGLE":
      return {
        ...state,
        items: state.items.map((x) => (x.id === action.id ? { ...x, paid: !x.paid } : x)),
      };
    case "SET_FILTER":
      return { ...state, filter: action.filter };
    default:
      return state;
  }
}`,
          explain: "Keeping `expenseReducer` pure lets you test every state transition independently of the UI.",
        },
        {
          id: "capstone-step-2-context-hooks",
          title: "Step 2: BudgetContext & custom hooks",
          task: "Export `BudgetContext = createContext(null)`, `useBudget()` (throws `\"useBudget must be used inside BudgetContext\"` if `null`), and `useFormattedINR(paise)` returning `\"₹\" + (paise / 100).toFixed(2)`.",
          check: "test",
          starter: `import { createContext, useContext } from "react";

export const BudgetContext = createContext(null);

export function useBudget() {
  return useContext(BudgetContext);
}

export function useFormattedINR(paise) {
  return String(paise);
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BudgetContext, useBudget, useFormattedINR } from "./main.js";

function Probe() {
  const { limitPaise } = useBudget();
  return createElement("span", null, useFormattedINR(limitPaise));
}

test("guards useBudget and formats INR", () => {
  assert.throws(() => renderToStaticMarkup(createElement(Probe)), /BudgetContext/);
  const html = renderToStaticMarkup(
    createElement(BudgetContext, { value: { limitPaise: 500000 } }, createElement(Probe))
  );
  assert.equal(html, "<span>₹5000.00</span>");
});`,
          hints: [
            "In `useBudget()`, check `if (!ctx) throw new Error(\"useBudget must be used inside BudgetContext\");`.",
            "In `useFormattedINR(paise)`, return `\`₹\${(paise / 100).toFixed(2)}\``.",
          ],
          solution: `import { createContext, useContext } from "react";

export const BudgetContext = createContext(null);

export function useBudget() {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error("useBudget must be used inside BudgetContext");
  return ctx;
}

export function useFormattedINR(paise) {
  return \`₹\${(paise / 100).toFixed(2)}\`;
}`,
          explain: "Guarding custom context hooks catches missing providers immediately during development.",
        },
        {
          id: "capstone-step-3-ui-components",
          title: "Step 3: Accessible form & memoized list",
          task: "Complete `ExpenseForm` (using `useId()` for `<label htmlFor={id}>Amount</label><input id={id} name=\"amount\" />`) and `ExpenseList` (using `useMemo` to filter by `filter` (`\"all\"` | `\"paid\"` | `\"unpaid\"`), rendering `<p>No expenses</p>` when empty, or `<ul>` with `<li key={x.id}>{x.title}</li>`).",
          check: "test",
          starter: `import { useId, useMemo } from "react";

export function ExpenseForm() {
  return <form><label>Amount</label><input name="amount" /></form>;
}

export function ExpenseList({ items, filter }) {
  return <ul></ul>;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExpenseForm, ExpenseList } from "./main.js";

test("renders accessible form and filtered list with empty state", () => {
  const formHtml = renderToStaticMarkup(createElement(ExpenseForm));
  assert.match(formHtml, /<label for="([^"]+)">Amount<\\/label><input id="\\1" name="amount"\\/>/);

  assert.equal(renderToStaticMarkup(createElement(ExpenseList, { items: [], filter: "all" })), "<p>No expenses</p>");

  const items = [
    { id: "1", title: "Internet", paid: true },
    { id: "2", title: "Power", paid: false },
  ];
  assert.equal(
    renderToStaticMarkup(createElement(ExpenseList, { items, filter: "paid" })),
    "<ul><li>Internet</li></ul>"
  );
});`,
          hints: [
            "In `ExpenseForm`, call `const id = useId();` and bind `htmlFor={id}` and `id={id}`.",
            "In `ExpenseList`, filter with `useMemo` and return `<p>No expenses</p>` if `visible.length === 0`.",
          ],
          solution: `import { useId, useMemo } from "react";

export function ExpenseForm() {
  const id = useId();
  return (
    <form>
      <label htmlFor={id}>Amount</label>
      <input id={id} name="amount" />
    </form>
  );
}

export function ExpenseList({ items, filter }) {
  const visible = useMemo(() => {
    if (filter === "paid") return items.filter((x) => x.paid);
    if (filter === "unpaid") return items.filter((x) => !x.paid);
    return items;
  }, [items, filter]);

  if (visible.length === 0) return <p>No expenses</p>;
  return (
    <ul>
      {visible.map((x) => (
        <li key={x.id}>{x.title}</li>
      ))}
    </ul>
  );
}`,
          explain: "Combining `useId`, `useMemo`, early empty-state returns, and stable `key`s covers accessibility, performance, and rendering correctness.",
        },
        {
          id: "capstone-step-4-full-app",
          title: "Step 4: ErrorBoundary, Suspense & full app SSR",
          task: "Assemble `ExpenseTrackerApp({ items, limitPaise })`: wrap the main `<main>` inside `BudgetContext`, `AppErrorBoundary`, and `Suspense`, displaying `<h1>Budget: ₹...</h1>` and the list of items, and render it with `renderToStaticMarkup`.",
          starter: `import { Component, Suspense, createContext, useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const BudgetContext = createContext(null);

class AppErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() { return this.state.hasError ? <p>Error</p> : this.props.children; }
}

function TrackerBody({ items }) {
  return <main></main>;
}

function ExpenseTrackerApp({ items, limitPaise }) {
  return <TrackerBody items={items} />;
}

console.log(renderToStaticMarkup(
  <ExpenseTrackerApp
    limitPaise={200000}
    items={[{ id: "1", title: "Rent", paise: 150000 }]}
  />
));`,
          expected: `<main><h1>Budget: ₹2000.00</h1><ul><li>Rent: ₹1500.00</li></ul></main>`,
          hints: [
            "In `TrackerBody`, read `limitPaise` via `useContext(BudgetContext)` and format `(paise / 100).toFixed(2)`.",
            "In `ExpenseTrackerApp`, wrap `<TrackerBody items={items} />` in `<AppErrorBoundary>`, `<Suspense fallback={<p>Loading</p>}>`, and `<BudgetContext value={{ limitPaise }}>`.",
          ],
          solution: `import { Component, Suspense, createContext, useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const BudgetContext = createContext(null);

class AppErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() { return this.state.hasError ? <p>Error</p> : this.props.children; }
}

const fmt = (paise) => \`₹\${(paise / 100).toFixed(2)}\`;

function TrackerBody({ items }) {
  const { limitPaise } = useContext(BudgetContext);
  return (
    <main>
      <h1>Budget: {fmt(limitPaise)}</h1>
      <ul>
        {items.map((x) => (
          <li key={x.id}>{x.title}: {fmt(x.paise)}</li>
        ))}
      </ul>
    </main>
  );
}

function ExpenseTrackerApp({ items, limitPaise }) {
  return (
    <AppErrorBoundary>
      <Suspense fallback={<p>Loading</p>}>
        <BudgetContext value={{ limitPaise }}>
          <TrackerBody items={items} />
        </BudgetContext>
      </Suspense>
    </AppErrorBoundary>
  );
}

console.log(renderToStaticMarkup(
  <ExpenseTrackerApp
    limitPaise={200000}
    items={[{ id: "1", title: "Rent", paise: 150000 }]}
  />
));`,
          explain: "The finished app layers ErrorBoundary -> Suspense -> Context -> Server-rendered UI, tying together every React pattern from Levels 1 through 4.",
        },
      ],
      interview: [
        { q: "How would you extend this Expense Tracker if the list grew to 10,000 items?", a: "Virtualize the list window (render only visible rows), keep `expenseReducer` state normalized by ID, and move heavy filtering/sorting to a memoized selector or server query." },
      ],
    },
  ],
};

export default level;
