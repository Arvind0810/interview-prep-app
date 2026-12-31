// Next.js · Level 1 — Routing, Layouts & Server/Client Components. Schema: see src/data/practice/index.js.
const level = {
  id: "nextjs-routing",
  title: "Routing, Layouts & Server/Client",
  summary: "App Router file conventions, async params & searchParams in Next.js 16, and the Server/Client component boundary.",
  lessons: [
    {
      id: "app-router-and-layouts",
      title: "App Router, layouts & templates",
      summary: "How layout.js, template.js, loading.js, and error.js compose around page.js across nested segments.",
      minutes: 20,
      theory: [
        { type: "p", text: "In the Next.js App Router, folders define URL segments and special files define the UI hierarchy for that segment: `layout.js` wraps `template.js`, which wraps `error.js` (an Error Boundary), `loading.js` (a `Suspense` boundary), and finally `page.js`." },
        { type: "list", items: [
          "**`layout.js`**: persists across navigations between sibling routes — state is preserved and it does **not** re-mount.",
          "**`template.js`**: creates a **new** instance on every navigation (useful for per-page enter animations or resetting form/effect state).",
          "**Route groups `(marketing)`**: parentheses group routes for separate layouts without adding anything to the URL path.",
        ] },
        { type: "tip", text: "Because `layout.js` stays mounted across child navigations, it cannot read `searchParams` (only `page.js` receives `searchParams`)." },
      ],
      example: {
        title: "Composing nested App Router layouts",
        code: `import { renderToStaticMarkup } from "react-dom/server";

function RootLayout({ children }) {
  return <div className="root"><header>Nav</header>{children}</div>;
}

function DashboardLayout({ children }) {
  return <section className="dash"><aside>Sidebar</aside><main>{children}</main></section>;
}

function AnalyticsPage() {
  return <h1>Analytics</h1>;
}

console.log(renderToStaticMarkup(
  <RootLayout>
    <DashboardLayout>
      <AnalyticsPage />
    </DashboardLayout>
  </RootLayout>
));`,
        output: `<div class="root"><header>Nav</header><section class="dash"><aside>Sidebar</aside><main><h1>Analytics</h1></main></section></div>`,
        notes: [
          "Next.js automatically nests `layout.js` files from the root down to the matched `page.js`.",
        ],
      },
      challenges: [
        {
          id: "compose-layout-tree",
          title: "Compose nested layouts around a page",
          task: "Complete `renderRoute(layouts, page)` that wraps `page` in `layouts` from innermost to outermost (so `layouts[0]` is the outermost root layout).",
          check: "test",
          starter: `import { createElement } from "react";

export function renderRoute(layouts, page) {
  return page;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { renderRoute } from "./main.js";

const Root = ({ children }) => createElement("div", { id: "root" }, children);
const Docs = ({ children }) => createElement("section", { id: "docs" }, children);
const Page = createElement("h1", null, "Intro");

test("nests layouts with layouts[0] outermost", () => {
  const html = renderToStaticMarkup(renderRoute([Root, Docs], Page));
  assert.equal(html, '<div id="root"><section id="docs"><h1>Intro</h1></section></div>');
});`,
          hints: [
            "Use `reduceRight` over `layouts`, starting with `page`.",
            "`layouts.reduceRight((child, Layout) => createElement(Layout, null, child), page)`.",
          ],
          solution: `import { createElement } from "react";

export function renderRoute(layouts, page) {
  return layouts.reduceRight((child, Layout) => createElement(Layout, null, child), page);
}`,
          explain: "`reduceRight` wraps the innermost `page` with each parent layout up to the root layout at index 0.",
        },
        {
          id: "loading-suspense-shell",
          title: "Wrap page in a loading Suspense boundary",
          task: "Complete `RouteShell({ fallback, children })` using `Suspense` so `renderToString` emits Suspense boundary markers around `<article>Post</article>`.",
          starter: `import { Suspense } from "react";
import { renderToString } from "react-dom/server";

function RouteShell({ fallback, children }) {
  return <div className="route">{children}</div>;
}

function Page() {
  return <article>Post</article>;
}

console.log(renderToString(
  <RouteShell fallback={<p>Loading...</p>}><Page /></RouteShell>
));`,
          expected: `<div class="route"><!--$--><article>Post</article><!--/$--></div>`,
          hints: [
            "Wrap `{children}` inside `<Suspense fallback={fallback}>{children}</Suspense>`.",
          ],
          solution: `import { Suspense } from "react";
import { renderToString } from "react-dom/server";

function RouteShell({ fallback, children }) {
  return (
    <div className="route">
      <Suspense fallback={fallback}>{children}</Suspense>
    </div>
  );
}

function Page() {
  return <article>Post</article>;
}

console.log(renderToString(
  <RouteShell fallback={<p>Loading...</p>}><Page /></RouteShell>
));`,
          explain: "This is the exact mechanism behind Next.js's `loading.js` convention: it wraps `page.js` in a `<Suspense>` boundary.",
        },
        {
          id: "route-group-strip",
          title: "Resolve URL path from App Router segments",
          task: "Write `toUrlPath(segments)` that joins folder segments into a URL path, stripping route groups like `\"(marketing)\"` or `\"(auth)\"`.",
          check: "test",
          starter: `export function toUrlPath(segments) {
  return "/" + segments.join("/");
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { toUrlPath } from "./main.js";

test("omits parenthesized route groups", () => {
  assert.equal(toUrlPath(["(marketing)", "pricing"]), "/pricing");
  assert.equal(toUrlPath(["(app)", "dashboard", "(overview)", "stats"]), "/dashboard/stats");
  assert.equal(toUrlPath(["(marketing)"]), "/");
});`,
          hints: [
            "Filter out segments matching `/^\\(.*\\)$/`.",
            "Join the remaining segments with `\"/\"` and prepend `\"/\"`.",
          ],
          solution: `export function toUrlPath(segments) {
  const clean = segments.filter((s) => !(s.startsWith("(") && s.endsWith(")")));
  return "/" + clean.join("/");
}`,
          explain: "Parenthesized folders `(group)` organize files and layouts in `app/` without affecting the public URL.",
        },
      ],
      interview: [
        { q: "When would you use `template.js` instead of `layout.js`?", a: "When you need state or effects to reset on every route change — for example, per-page view tracking in `useEffect`, CSS enter animations, or independent form state across dynamic `[id]` pages." },
      ],
    },
    {
      id: "dynamic-routes-and-params",
      title: "Dynamic routes & async params (Next 16)",
      summary: "Await params and searchParams in Next.js 16, catch-all segments, and generateStaticParams.",
      minutes: 25,
      theory: [
        { type: "p", text: "In Next.js 15/16, `params` and `searchParams` passed to `page.js`, `layout.js`, and `route.js` are **Promises** — you must `await params` and `await searchParams` (or unwrap with `use()` in Client Components)." },
        { type: "code", label: "Next.js 16 async page params", code: "export default async function FundPage({ params, searchParams }) {\n  const { slug } = await params;\n  const { tab = \"overview\" } = await searchParams;\n  return <main>{slug} — {tab}</main>;\n}" },
        { type: "list", items: [
          "`[slug]` matches one segment (`/funds/nifty-50`).",
          "`[...slug]` matches one or more segments (`/docs/a/b`, NOT `/docs`).",
          "`[[...slug]]` (optional catch-all) matches zero or more segments (including `/docs`).",
          "`generateStaticParams()` returns an array of param objects to pre-render dynamic routes at build time.",
        ] },
      ],
      example: {
        title: "Awaiting params and searchParams in a Server Page",
        code: `import { renderToStaticMarkup } from "react-dom/server";

async function FundPage({ params, searchParams }) {
  const { slug } = await params;
  const { view = "summary" } = await searchParams;
  return <article data-slug={slug} data-view={view}>{slug}</article>;
}

const el = await FundPage({
  params: Promise.resolve({ slug: "nifty-50" }),
  searchParams: Promise.resolve({ view: "risk" }),
});
console.log(renderToStaticMarkup(el));`,
        output: `<article data-slug="nifty-50" data-view="risk">nifty-50</article>`,
        notes: [
          "Server Components can be `async` functions and `await` `params` and `searchParams` directly.",
        ],
      },
      challenges: [
        {
          id: "async-page-params",
          title: "Await async params and searchParams",
          task: "Complete `ProductPage({ params, searchParams })` (an `async` Server Component) to `await` `params` (`id`) and `searchParams` (`currency`, default `\"INR\"`) and render `<section>{id}:{currency}</section>`.",
          check: "test",
          starter: `export async function ProductPage({ params, searchParams }) {
  return <section>todo</section>;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductPage } from "./main.js";

test("awaits params and defaults currency", async () => {
  const el = await ProductPage({
    params: Promise.resolve({ id: "card-1" }),
    searchParams: Promise.resolve({}),
  });
  assert.equal(renderToStaticMarkup(el), "<section>card-1:INR</section>");
});`,
          hints: [
            "`const { id } = await params;` and `const { currency = \"INR\" } = await searchParams;`.",
          ],
          solution: `export async function ProductPage({ params, searchParams }) {
  const { id } = await params;
  const { currency = "INR" } = await searchParams;
  return <section>{id}:{currency}</section>;
}`,
          explain: "Making `params` and `searchParams` async allows Next.js to stream static shells before dynamic request data is read.",
        },
        {
          id: "generate-static-params",
          title: "Implement generateStaticParams",
          task: "Write `generateStaticParams(posts)` that maps an array of `{ slug, published }` objects into Next.js's expected `[{ slug }]` array, including only `published === true` posts.",
          check: "test",
          starter: `export function generateStaticParams(posts) {
  return [];
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { generateStaticParams } from "./main.js";

test("returns { slug } for published posts only", () => {
  const out = generateStaticParams([
    { slug: "a", published: true },
    { slug: "b", published: false },
    { slug: "c", published: true },
  ]);
  assert.deepEqual(out, [{ slug: "a" }, { slug: "c" }]);
});`,
          hints: [
            "Filter `posts` by `p.published`, then map to `{ slug: p.slug }`.",
          ],
          solution: `export function generateStaticParams(posts) {
  return posts.filter((p) => p.published).map((p) => ({ slug: p.slug }));
}`,
          explain: "`generateStaticParams` tells Next.js which dynamic segment combinations to pre-render at build time.",
        },
        {
          id: "catch-all-matcher",
          title: "Parse optional catch-all [[...slug]]",
          task: "Write `formatBreadcrumbs(slug)` where `slug` is `undefined` (root `/docs`) or an array of segments `[\"api\", \"auth\"]`, returning `\"Home\"` or `\"Home > api > auth\"`.",
          check: "test",
          starter: `export function formatBreadcrumbs(slug) {
  return "Home";
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { formatBreadcrumbs } from "./main.js";

test("handles undefined and array segments", () => {
  assert.equal(formatBreadcrumbs(undefined), "Home");
  assert.equal(formatBreadcrumbs([]), "Home");
  assert.equal(formatBreadcrumbs(["api", "auth"]), "Home > api > auth");
});`,
          hints: [
            "If `!slug || slug.length === 0`, return `\"Home\"`.",
            "Otherwise return `[\"Home\", ...slug].join(\" > \")`.",
          ],
          solution: `export function formatBreadcrumbs(slug) {
  if (!slug || slug.length === 0) return "Home";
  return ["Home", ...slug].join(" > ");
}`,
          explain: "With optional catch-all `[[...slug]]`, `params.slug` is `undefined` at the root path and an array of strings for nested paths.",
        },
      ],
      interview: [
        { q: "Why did Next.js make `params` and `searchParams` async Promises?", a: "So Next.js can start rendering static parts of a route without blocking on request-specific data until the component actually `await`s them." },
      ],
    },
    {
      id: "server-vs-client-components",
      title: "Server vs Client component boundary",
      summary: "Keeping heavy code on the server, serializable props, and passing Server Components as children to Client wrappers.",
      minutes: 25,
      theory: [
        { type: "p", text: "In the App Router, every component is a **Server Component** by default. Only add `'use client'` when a component needs state (`useState`), effects (`useEffect`), event handlers (`onClick`), or browser APIs (`window`, `localStorage`)." },
        { type: "warn", text: "Props crossed from a Server Component to a Client Component **must be JSON-serializable** (strings, numbers, plain objects, arrays, Dates). Functions, class instances, and Symbols cannot cross the boundary — except Server Actions (`'use server'`)." },
        { type: "tip", text: "You can pass a **Server Component** as `children` into a **Client Component** (`<ClientModal><ServerContent /></ClientModal>`). Next.js renders `<ServerContent />` on the server and passes the serialized React tree into the Client wrapper!" },
      ],
      example: {
        title: "Pushing the Client boundary to the leaves",
        code: `import { renderToStaticMarkup } from "react-dom/server";

// Server Component: formats data on the server with zero client JS
function ReportBody({ rows }) {
  return <ul>{rows.map((r) => <li key={r.id}>{r.label}</li>)}</ul>;
}

// Client wrapper: only adds interactive shell, receives Server Component as children
function ExpandableCard({ title, children }) {
  return <details open><summary>{title}</summary>{children}</details>;
}

console.log(renderToStaticMarkup(
  <ExpandableCard title="Q4 Report">
    <ReportBody rows={[{ id: 1, label: "Revenue: ₹12L" }]} />
  </ExpandableCard>
));`,
        output: `<details open=""><summary>Q4 Report</summary><ul><li>Revenue: ₹12L</li></ul></details>`,
        notes: [
          "`ReportBody` stays a Server Component even though `ExpandableCard` wraps it, because `ExpandableCard` renders `{children}` without importing `ReportBody`.",
        ],
      },
      challenges: [
        {
          id: "serializable-props-check",
          title: "Validate Server → Client prop serializability",
          task: "Implement `isSerializable(value)` that returns `false` if `value` (or any nested array/object property) is a `function` or `symbol`, and `true` for primitives, `null`, arrays, and plain objects.",
          check: "test",
          starter: `export function isSerializable(value) {
  return true;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { isSerializable } from "./main.js";

test("rejects functions and symbols anywhere in props", () => {
  assert.equal(isSerializable({ a: 1, b: ["ok", null] }), true);
  assert.equal(isSerializable({ onClick: () => {} }), false);
  assert.equal(isSerializable([1, { sym: Symbol("x") }]), false);
});`,
          hints: [
            "Check `if (typeof value === \"function\" || typeof value === \"symbol\") return false;`.",
            "Recurse on `Array.isArray(value)` and `Object.values(value)` for non-null objects.",
          ],
          solution: `export function isSerializable(value) {
  if (typeof value === "function" || typeof value === "symbol") return false;
  if (value === null || typeof value !== "object") return true;
  if (Array.isArray(value)) return value.every(isSerializable);
  return Object.values(value).every(isSerializable);
}`,
          explain: "Every prop passed from a Server Component to a `'use client'` component is serialized over the RSC wire format, which cannot serialize arbitrary functions or symbols.",
        },
        {
          id: "strip-server-secrets",
          title: "Project a safe DTO before crossing to Client",
          task: "Write `toClientUser(dbUser)` that picks only `{ id, name, role }` and never leaks `passwordHash` or `totpSecret` into the client bundle/payload.",
          check: "test",
          starter: `export function toClientUser(dbUser) {
  return dbUser;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { toClientUser } from "./main.js";

test("strips sensitive fields", () => {
  const safe = toClientUser({ id: 7, name: "Arvind", role: "admin", passwordHash: "x", totpSecret: "y" });
  assert.deepEqual(safe, { id: 7, name: "Arvind", role: "admin" });
  assert.equal("passwordHash" in safe, false);
});`,
          hints: [
            "Destructure `{ id, name, role }` and return `{ id, name, role }`.",
          ],
          solution: `export function toClientUser(dbUser) {
  const { id, name, role } = dbUser;
  return { id, name, role };
}`,
          explain: "Server Components can read full DB rows, but passing the whole row to a Client Component serializes every field into the HTML/RSC payload visible in the browser.",
        },
        {
          id: "children-slot-composition",
          title: "Pass Server content as children",
          task: "Complete `ClientTabs({ label, children })` so it renders `<div data-client=\"tabs\"><span>{label}</span>{children}</div>` without importing `ServerStats`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function ServerStats({ count }) {
  return <strong>{count}</strong>;
}

function ClientTabs({ label, children }) {
  return <div></div>;
}

console.log(renderToStaticMarkup(
  <ClientTabs label="Metrics"><ServerStats count={99} /></ClientTabs>
));`,
          expected: `<div data-client="tabs"><span>Metrics</span><strong>99</strong></div>`,
          hints: [
            "Render `<div data-client=\"tabs\"><span>{label}</span>{children}</div>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function ServerStats({ count }) {
  return <strong>{count}</strong>;
}

function ClientTabs({ label, children }) {
  return <div data-client="tabs"><span>{label}</span>{children}</div>;
}

console.log(renderToStaticMarkup(
  <ClientTabs label="Metrics"><ServerStats count={99} /></ClientTabs>
));`,
          explain: "By accepting `children`, `ClientTabs` never pulls `ServerStats` (or its server-only dependencies) into the client JS bundle.",
        },
      ],
      interview: [
        { q: "If a Server Component imports a Client Component, does the Server Component become a Client Component?", a: "No. The `'use client'` directive creates a boundary: the imported Client Component (and its imports) goes to the client bundle, while the parent Server Component stays on the server." },
      ],
    },
  ],
};

export default level;
