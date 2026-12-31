// React · Level 4 — React 19, Server Rendering & Architecture. Schema: see src/data/practice/index.js.
const level = {
  id: "react-architecture",
  title: "React 19, SSR & Architecture",
  summary: "SSR vs static markup, hydration mismatches, useId, Error Boundaries, Suspense, and React 19's use() API.",
  lessons: [
    {
      id: "ssr-and-hydration",
      title: "SSR, hydration & useId",
      summary: "renderToString vs renderToStaticMarkup, why hydration mismatches happen, and generating deterministic IDs with useId.",
      minutes: 25,
      theory: [
        { type: "p", text: "`renderToString` generates HTML **plus** React's internal hydration markers (like `<!-- -->` comment boundaries) so the client can attach event listeners without re-creating DOM nodes. `renderToStaticMarkup` strips those markers for pure static HTML (emails, RSS, non-interactive pages)." },
        { type: "h", text: "Hydration mismatches" },
        { type: "p", text: "If the server renders `Date.now()`, `Math.random()`, or `typeof window !== \"undefined\"` branching, the client's first render produces different HTML than the server sent — causing a hydration mismatch warning and a forced client re-render." },
        { type: "tip", text: "Use `useId()` for accessible `htmlFor` / `id` pairs! Unlike `Math.random()`, `useId()` generates the **exact same** deterministic ID on both server and client." },
      ],
      example: {
        title: "Deterministic accessible IDs with useId",
        code: `import { useId } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function Field({ label, name }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} />
    </div>
  );
}

console.log(renderToStaticMarkup(<Field label="Email" name="email" />));`,
        output: `<div><label for="_R_0_">Email</label><input id="_R_0_" name="email"/></div>`,
        notes: [
          "React 19 generates `_R_0_` deterministically from the tree position, matching between SSR and client hydration.",
        ],
      },
      challenges: [
        {
          id: "accessible-field-useid",
          title: "Link label and input with useId",
          task: "Update `FormField` to call `useId()` and bind `htmlFor={id}` on `<label>` and `id={id}` on `<input>` (keep `type=\"text\"`).",
          starter: `import { useId } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function FormField({ label }) {
  return (
    <>
      <label>{label}</label>
      <input type="text" />
    </>
  );
}

console.log(renderToStaticMarkup(<FormField label="PAN" />));`,
          expected: `<label for="_R_0_">PAN</label><input type="text" id="_R_0_"/>`,
          hints: [
            "Call `const id = useId();` at the top of `FormField`.",
            "Set `htmlFor={id}` on `<label>` and `id={id}` on `<input>`.",
          ],
          solution: `import { useId } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function FormField({ label }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input type="text" id={id} />
    </>
  );
}

console.log(renderToStaticMarkup(<FormField label="PAN" />));`,
          explain: "`useId()` guarantees unique, SSR-safe IDs even if `<FormField>` is rendered multiple times on the same page.",
        },
        {
          id: "render-to-string-vs-static",
          title: "Compare renderToString and renderToStaticMarkup",
          task: "Complete `renderBoth(element)` so it returns `{ staticHtml, ssrHtml }` using `renderToStaticMarkup` and `renderToString`.",
          check: "test",
          starter: `import { renderToStaticMarkup, renderToString } from "react-dom/server";

export function renderBoth(element) {
  return { staticHtml: "", ssrHtml: "" };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderBoth } from "./main.js";

test("renderToString preserves hydration markers between text nodes", () => {
  const el = createElement("p", null, "Hi ", "Arvind");
  const { staticHtml, ssrHtml } = renderBoth(el);
  assert.equal(staticHtml, "<p>Hi Arvind</p>");
  assert.equal(ssrHtml, "<p>Hi <!-- -->Arvind</p>");
});`,
          hints: [
            "Call `renderToStaticMarkup(element)` and `renderToString(element)`.",
          ],
          solution: `import { renderToStaticMarkup, renderToString } from "react-dom/server";

export function renderBoth(element) {
  return {
    staticHtml: renderToStaticMarkup(element),
    ssrHtml: renderToString(element),
  };
}`,
          explain: "`renderToString` inserts `<!-- -->` markers between adjacent text nodes so client hydration can bind them separately without merging them.",
        },
        {
          id: "hydration-safe-date",
          title: "Make a date component hydration-safe",
          task: "`Stamp` reads `new Date().getFullYear()` when `year` is omitted, which can differ across midnight/timezones. Make `Stamp` require/accept an explicit `year` prop (default `\"\"`) and render `<time>{year || \"—\"}</time>`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function Stamp({ year }) {
  return <time>{new Date().getFullYear()}</time>;
}

console.log(renderToStaticMarkup(<Stamp />));
console.log(renderToStaticMarkup(<Stamp year={2026} />));`,
          expected: `<time>—</time>
<time>2026</time>`,
          hints: [
            "Remove `new Date().getFullYear()` from render.",
            "Render `<time>{year || \"—\"}</time>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function Stamp({ year }) {
  return <time>{year || "—"}</time>;
}

console.log(renderToStaticMarkup(<Stamp />));
console.log(renderToStaticMarkup(<Stamp year={2026} />));`,
          explain: "Passing timestamps as props from the server (or populating client-only values inside `useEffect`) eliminates server/client hydration mismatches.",
        },
      ],
      interview: [
        { q: "Why does `useEffect` fix a client-only hydration mismatch?", a: "`useEffect` never runs on the server and only runs *after* hydration on the client, so the initial client render matches the server HTML before updating." },
      ],
    },
    {
      id: "suspense-and-error-boundaries",
      title: "Error Boundaries & Suspense",
      summary: "Catching render errors with class Error Boundaries and streaming async UI with Suspense.",
      minutes: 25,
      theory: [
        { type: "p", text: "An **Error Boundary** is still the one place in React where a class component is required: it implements `static getDerivedStateFromError(error)` (to render a fallback UI) and `componentDidCatch(error, info)` (to log the error)." },
        { type: "warn", text: "Error Boundaries do **not** catch errors inside event handlers, `setTimeout`, or async promises — wrap those in `try/catch`." },
        { type: "h", text: "Suspense on the server" },
        { type: "p", text: "`<Suspense fallback={<Loading />}>` lets React stream the shell immediately and replace the fallback when the async child resolves (using `renderToReadableStream` on the server)." },
      ],
      example: {
        title: "ErrorBoundary static recovery method",
        code: `import { Component } from "react";
import { renderToStaticMarkup } from "react-dom/server";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: Boolean(props.initialError) };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const nextState = ErrorBoundary.getDerivedStateFromError(new Error("boom"));
console.log(renderToStaticMarkup(
  <ErrorBoundary initialError={nextState.hasError} fallback={<p>Something went wrong</p>}>
    <p>OK</p>
  </ErrorBoundary>
));`,
        output: `<p>Something went wrong</p>`,
        notes: [
          "During client rendering, React catches a descendant throw and calls `ErrorBoundary.getDerivedStateFromError(error)` to compute the fallback state.",
        ],
      },
      challenges: [
        {
          id: "error-boundary-message",
          title: "Implement getDerivedStateFromError",
          task: "Add `static getDerivedStateFromError(error)` to `ErrorBoundary` returning `{ error }` and update `render()` to output `<p role=\"alert\">{this.state.error.message}</p>` when `this.state.error` is set.",
          check: "test",
          starter: `import { Component } from "react";

export class ErrorBoundary extends Component {
  state = { error: null };
  render() {
    return this.props.children;
  }
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ErrorBoundary } from "./main.js";

test("derives error state and renders alert fallback", () => {
  const derived = ErrorBoundary.getDerivedStateFromError(new Error("API down"));
  assert.equal(derived.error.message, "API down");
  const instance = new ErrorBoundary({ children: createElement("p", null, "OK") });
  instance.state = derived;
  assert.equal(renderToStaticMarkup(instance.render()), '<p role="alert">API down</p>');
});`,
          hints: [
            "Add `static getDerivedStateFromError(error) { return { error }; }`.",
            "In `render()`, check `if (this.state.error) return <p role=\"alert\">{this.state.error.message}</p>;`.",
          ],
          solution: `import { Component } from "react";

export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) return <p role="alert">{this.state.error.message}</p>;
    return this.props.children;
  }
}`,
          explain: "`getDerivedStateFromError` runs during the render phase when a descendant throws, allowing a clean fallback without crashing the whole page.",
        },
        {
          id: "suspense-fallback-render",
          title: "Render a Suspense boundary",
          task: "Wrap `<LazyPanel />` in `<Suspense fallback={<span>Loading...</span>}>` inside `Page` so `renderToString` emits Suspense boundary markers around `<span>Loaded</span>`.",
          starter: `import { Suspense } from "react";
import { renderToString } from "react-dom/server";

function LazyPanel() {
  return <span>Loaded</span>;
}

function Page() {
  return <div><LazyPanel /></div>;
}

console.log(renderToString(<Page />));`,
          expected: `<div><!--$--><span>Loaded</span><!--/$--></div>`,
          hints: [
            "Wrap `<LazyPanel />` with `<Suspense fallback={<span>Loading...</span>}>...</Suspense>`.",
          ],
          solution: `import { Suspense } from "react";
import { renderToString } from "react-dom/server";

function LazyPanel() {
  return <span>Loaded</span>;
}

function Page() {
  return (
    <div>
      <Suspense fallback={<span>Loading...</span>}>
        <LazyPanel />
      </Suspense>
    </div>
  );
}

console.log(renderToString(<Page />));`,
          explain: "`Suspense` emits `<!--$-->...<!--/$-->` boundary markers in `renderToString` so client hydration knows where async streaming replacements belong.",
        },
        {
          id: "streaming-ssr",
          title: "Stream HTML with renderToReadableStream",
          task: "Complete `renderStreamToString(element)` using `renderToReadableStream(element)` from `react-dom/server`, wait for `stream.allReady`, and decode the stream to a string.",
          check: "test",
          starter: `import { renderToReadableStream } from "react-dom/server";

export async function renderStreamToString(element) {
  return "";
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderStreamToString } from "./main.js";

test("streams full HTML via renderToReadableStream", async () => {
  const html = await renderStreamToString(createElement("main", null, "Streamed"));
  assert.equal(html, "<main>Streamed</main>");
});`,
          hints: [
            "`const stream = await renderToReadableStream(element);`",
            "`await stream.allReady;` then `return await new Response(stream).text();`.",
          ],
          solution: `import { renderToReadableStream } from "react-dom/server";

export async function renderStreamToString(element) {
  const stream = await renderToReadableStream(element);
  await stream.allReady;
  return await new Response(stream).text();
}`,
          explain: "`renderToReadableStream` is React's Web Streams SSR API (used by Next.js App Router). Waiting for `stream.allReady` is useful for crawlers/SEO or static generation.",
        },
      ],
      interview: [
        { q: "What is the difference between `getDerivedStateFromError` and `componentDidCatch`?", a: "`getDerivedStateFromError` is static and returns the next state to render the fallback UI; `componentDidCatch` runs after commit for side effects like error logging." },
      ],
    },
    {
      id: "react-19-patterns",
      title: "React 19: use(), actions & optimistic UI",
      summary: "Reading promises and context conditionally with use(), form actions, and optimistic state patterns.",
      minutes: 25,
      theory: [
        { type: "p", text: "React 19 introduces `use(resource)`, which can read a **Promise** or a **Context** — and unlike `useContext`, `use()` **can be called inside `if` blocks and loops**!" },
        { type: "h", text: "Actions & optimistic updates" },
        { type: "p", text: "Form actions (`<form action={fn}>`), `useActionState`, and `useOptimistic` formalize async mutations: pending state is tracked automatically, and optimistic UI rolls back automatically if the async action rejects." },
        { type: "code", label: "Conditional Context with use()", code: "function Heading({ showTheme }) {\n  if (!showTheme) return <h1>Default</h1>;\n  const theme = use(ThemeContext); // legal in React 19!\n  return <h1 data-theme={theme}>Themed</h1>;\n}" },
      ],
      example: {
        title: "Conditional context read with React 19 use()",
        code: `import { createContext, use } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const BadgeColor = createContext("blue");

function Tag({ highlight, children }) {
  const color = highlight ? use(BadgeColor) : "gray";
  return <span data-color={color}>{children}</span>;
}

console.log(renderToStaticMarkup(
  <BadgeColor value="green">
    <Tag highlight={false}>Plain</Tag>
    <Tag highlight={true}>Featured</Tag>
  </BadgeColor>
));`,
        output: `<span data-color="gray">Plain</span><span data-color="green">Featured</span>`,
        notes: [
          "Notice `use(BadgeColor)` is inside a ternary branch — `useContext` would violate the Rules of Hooks here, but `use()` allows it.",
        ],
      },
      challenges: [
        {
          id: "use-promise-with-suspense",
          title: "Unwrap a resolved Promise with use()",
          task: "Complete `UserCard({ userPromise })` using `use(userPromise)` inside `<Suspense>` and `renderToReadableStream` so it outputs `<p>Asha</p>`.",
          starter: `import { Suspense, use } from "react";
import { renderToReadableStream } from "react-dom/server";

function UserCard({ userPromise }) {
  return <p>pending</p>;
}

const stream = await renderToReadableStream(
  <Suspense fallback={<p>loading</p>}>
    <UserCard userPromise={Promise.resolve({ name: "Asha" })} />
  </Suspense>
);
await stream.allReady;
console.log(await new Response(stream).text());`,
          expected: `<!--$--><p>Asha</p><!--/$-->`,
          hints: [
            "Call `const user = use(userPromise);` inside `UserCard`.",
            "Return `<p>{user.name}</p>`.",
          ],
          solution: `import { Suspense, use } from "react";
import { renderToReadableStream } from "react-dom/server";

function UserCard({ userPromise }) {
  const user = use(userPromise);
  return <p>{user.name}</p>;
}

const stream = await renderToReadableStream(
  <Suspense fallback={<p>loading</p>}>
    <UserCard userPromise={Promise.resolve({ name: "Asha" })} />
  </Suspense>
);
await stream.allReady;
console.log(await new Response(stream).text());`,
          explain: "`use(promise)` suspends the component until the promise resolves, integrating seamlessly with `<Suspense>` and streaming SSR.",
        },
        {
          id: "conditional-use-context",
          title: "Read Context conditionally with use()",
          task: "Complete `Price({ showCurrency })`: if `!showCurrency`, return `<span>100</span>`; otherwise read `CurrencyContext` with `use()` and return `<span>{currency}100</span>`.",
          starter: `import { createContext, use } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const CurrencyContext = createContext("₹");

function Price({ showCurrency }) {
  return <span>100</span>;
}

console.log(renderToStaticMarkup(
  <CurrencyContext value="₹">
    <Price showCurrency={false} />
    <Price showCurrency={true} />
  </CurrencyContext>
));`,
          expected: `<span>100</span><span>₹100</span>`,
          hints: [
            "Add an early return `if (!showCurrency) return <span>100</span>;`.",
            "Then `const currency = use(CurrencyContext); return <span>{currency}100</span>;`.",
          ],
          solution: `import { createContext, use } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const CurrencyContext = createContext("₹");

function Price({ showCurrency }) {
  if (!showCurrency) return <span>100</span>;
  const currency = use(CurrencyContext);
  return <span>{currency}100</span>;
}

console.log(renderToStaticMarkup(
  <CurrencyContext value="₹">
    <Price showCurrency={false} />
    <Price showCurrency={true} />
  </CurrencyContext>
));`,
          explain: "Unlike `useContext`, `use()` can appear after an early return, making conditional context reads clean.",
        },
        {
          id: "optimistic-reducer-sim",
          title: "Model optimistic state rollback",
          task: "Implement `applyOptimistic(baseItems, pendingAdds, committed)` that returns `[...baseItems, ...pendingAdds]` while an action is in-flight, or `baseItems` once `committed` is `false` (failed).",
          check: "test",
          starter: `export function applyOptimistic(baseItems, pendingAdds, inFlight) {
  return baseItems;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { applyOptimistic } from "./main.js";

test("shows optimistic items while inFlight, reverts when settled", () => {
  assert.deepEqual(applyOptimistic(["a"], ["b"], true), ["a", "b"]);
  assert.deepEqual(applyOptimistic(["a"], ["b"], false), ["a"]);
});`,
          hints: [
            "If `inFlight` is truthy, return `[...baseItems, ...pendingAdds]`; otherwise return `baseItems`.",
          ],
          solution: `export function applyOptimistic(baseItems, pendingAdds, inFlight) {
  return inFlight ? [...baseItems, ...pendingAdds] : baseItems;
}`,
          explain: "This is the core idea behind React 19's `useOptimistic`: temporary optimistic state overlays the committed state during an async transition and automatically disappears when the transition settles.",
        },
      ],
      interview: [
        { q: "What makes React 19's `use()` different from hooks like `useContext`?", a: "`use()` is a special API rather than a standard hook: it can be called inside conditionals and loops, and it works with both Context and Promises." },
      ],
    },
  ],
};

export default level;
