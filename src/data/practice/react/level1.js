// React · Level 1 — Components, JSX & Props. Schema: see src/data/practice/index.js.
const level = {
  id: "react-basics",
  title: "Components, JSX & Props",
  summary: "JSX compilation, fragments, props composition, children slots, lists with keys, and conditional rendering traps.",
  lessons: [
    {
      id: "jsx-and-elements",
      title: "JSX, expressions & escaping",
      summary: "How JSX compiles to function calls, why expressions differ from statements, and automatic XSS escaping.",
      minutes: 20,
      theory: [
        { type: "p", text: "JSX is syntax sugar, not HTML. With the modern `react-jsx` transform, `<h1>Hello</h1>` compiles to `jsx(\"h1\", { children: \"Hello\" })`. Every React component is just a function that returns these lightweight element objects." },
        { type: "code", label: "JSX to element object", code: "const el = <button className=\"btn\">Save</button>;\n// compiles to:\n// jsx(\"button\", { className: \"btn\", children: \"Save\" })" },
        { type: "h", text: "Rules that trip up interviews" },
        { type: "list", items: [
          "**One root per return**: wrap sibling elements in `<>...</>` (`Fragment`) so you do not add extra `<div>` nodes to the DOM.",
          "**Expressions, not statements**: `{}` accepts any JavaScript expression (`a ? b : c`, `.map()`, `x + 1`), never `if`/`for` statements.",
          "**DOM attribute names**: use `className`, `htmlFor`, and camelCase event handlers (`onClick`).",
          "**Automatic escaping**: string children are HTML-escaped when rendered, which prevents XSS unless you opt into `dangerouslySetInnerHTML`.",
        ] },
        { type: "tip", text: "`renderToStaticMarkup` from `react-dom/server` renders React elements to clean HTML without hydration attributes, making it ideal for testing component output directly in Node." },
      ],
      example: {
        title: "Fragments, expressions and escaping",
        code: `import { renderToStaticMarkup } from "react-dom/server";

function UserBadge({ name, role }) {
  return (
    <>
      <span className="badge">{name}</span>
      <small>{role.toUpperCase()}</small>
    </>
  );
}

console.log(renderToStaticMarkup(<UserBadge name="Asha <script>" role="admin" />));`,
        output: `<span class="badge">Asha &lt;script&gt;</span><small>ADMIN</small>`,
        notes: [
          "Notice `<script>` is automatically escaped to `&lt;script&gt;`.",
          "The Fragment `<>...</>` disappears in the rendered HTML — no wrapper `<div>`.",
        ],
      },
      challenges: [
        {
          id: "fragment-card",
          title: "Return siblings with a Fragment",
          task: "`ProfileHeader` wraps its elements in an extra `<div>`. Replace the `<div>` with a Fragment (`<>...</>`) and add `className=\"title\"` to the `<h2>`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function ProfileHeader({ name, city }) {
  return (
    <div>
      <h2>{name}</h2>
      <p>{city}</p>
    </div>
  );
}

console.log(renderToStaticMarkup(<ProfileHeader name="Ravi" city="Pune" />));`,
          expected: `<h2 class="title">Ravi</h2><p>Pune</p>`,
          hints: [
            "Replace `<div>` and `</div>` with `<>` and `</>`.",
            "Add `className=\"title\"` on `<h2>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function ProfileHeader({ name, city }) {
  return (
    <>
      <h2 className="title">{name}</h2>
      <p>{city}</p>
    </>
  );
}

console.log(renderToStaticMarkup(<ProfileHeader name="Ravi" city="Pune" />));`,
          explain: "Fragments group sibling elements without emitting an extra DOM node. `className` in JSX maps to the HTML `class` attribute.",
        },
        {
          id: "format-price",
          title: "Compute an expression inside JSX",
          task: "Complete `PriceTag` so it renders `<span class=\"price\">₹1,250</span>` for `paise={125000}` (divide by 100 and format with `toLocaleString(\"en-IN\")`).",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function PriceTag({ paise }) {
  return <span className="price">{paise}</span>;
}

console.log(renderToStaticMarkup(<PriceTag paise={125000} />));`,
          expected: `<span class="price">₹1,250</span>`,
          hints: [
            "Convert paise to rupees with `paise / 100`.",
            "Use `\`₹${(paise / 100).toLocaleString(\"en-IN\")}\`` inside `{}`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function PriceTag({ paise }) {
  return <span className="price">{\`₹\${(paise / 100).toLocaleString("en-IN")}\`}</span>;
}

console.log(renderToStaticMarkup(<PriceTag paise={125000} />));`,
          explain: "Any valid JavaScript expression can sit inside `{}`. Keeping money in integer paise and formatting only at render time avoids floating-point rounding bugs.",
        },
        {
          id: "aria-attributes",
          title: "Boolean and ARIA attributes",
          task: "Update `IconButton` so it sets `disabled={isDisabled}` and `aria-label={label}` on the `<button>`, rendering `children` inside.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function IconButton({ label, isDisabled, children }) {
  return <button>{children}</button>;
}

console.log(renderToStaticMarkup(<IconButton label="Close" isDisabled={true}>X</IconButton>));
console.log(renderToStaticMarkup(<IconButton label="Save" isDisabled={false}>OK</IconButton>));`,
          expected: `<button disabled="" aria-label="Close">X</button>
<button aria-label="Save">OK</button>`,
          hints: [
            "When `isDisabled` is `false`, React omits the `disabled` attribute completely.",
            "Add `disabled={isDisabled} aria-label={label}` to `<button>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function IconButton({ label, isDisabled, children }) {
  return <button disabled={isDisabled} aria-label={label}>{children}</button>;
}

console.log(renderToStaticMarkup(<IconButton label="Close" isDisabled={true}>X</IconButton>));
console.log(renderToStaticMarkup(<IconButton label="Save" isDisabled={false}>OK</IconButton>));`,
          explain: "React treats boolean HTML attributes (`disabled`, `checked`, `required`) specially: `true` emits the attribute, `false` omits it.",
        },
      ],
      interview: [
        { q: "What happens if you pass a plain object `{ a: 1 }` as a JSX child?", a: "React throws an error ('Objects are not valid as a React child'). Only strings, numbers, booleans/null/undefined (ignored), arrays, or React elements are valid children." },
        { q: "Why does `className` exist instead of `class`?", a: "`class` was a reserved keyword in older JavaScript, and React's JSX props mirror DOM property names (`element.className`, `label.htmlFor`) rather than HTML attribute names." },
      ],
    },
    {
      id: "props-and-composition",
      title: "Props, defaults & composition",
      summary: "Immutable props, default values, children slots, and avoiding prop drilling with component composition.",
      minutes: 25,
      theory: [
        { type: "p", text: "Props flow **one way** — from parent to child — and are strictly read-only. Mutating `props.user.name = ...` breaks React's assumption of pure rendering and causes stale UI." },
        { type: "h", text: "Composition over prop drilling" },
        { type: "p", text: "Instead of threading `user` or `theme` through five intermediate components, pass already-rendered JSX via `children` or named slot props (like `header`, `footer`, `actions`). The intermediate component only places the slot without knowing what is inside." },
        { type: "code", label: "Named slots + children", code: "function Panel({ title, action, children }) {\n  return (\n    <section>\n      <header><h3>{title}</h3>{action}</header>\n      <div>{children}</div>\n    </section>\n  );\n}" },
        { type: "warn", text: "Be careful when spreading `...rest` onto a DOM element: unknown custom props (like `isActive`) will trigger React warnings if they leak onto `<div>` or `<button>`. Destructure custom props out first." },
      ],
      example: {
        title: "Slot composition with defaults",
        code: `import { renderToStaticMarkup } from "react-dom/server";

function Card({ title, tone = "neutral", footer = null, children }) {
  return (
    <article data-tone={tone}>
      <h3>{title}</h3>
      <div>{children}</div>
      {footer && <footer>{footer}</footer>}
    </article>
  );
}

console.log(renderToStaticMarkup(
  <Card title="Summary" footer={<span>Updated today</span>}>
    <p>All checks passed.</p>
  </Card>
));`,
        output: `<article data-tone="neutral"><h3>Summary</h3><div><p>All checks passed.</p></div><footer><span>Updated today</span></footer></article>`,
        notes: [
          "Default parameter values (`tone = \"neutral\"`) are the standard way to define default props in modern React.",
        ],
      },
      challenges: [
        {
          id: "default-props-badge",
          title: "Default prop values",
          task: "Update `StatusBadge` so `variant` defaults to `\"info\"` and renders `<span class=\"badge badge-info\">...</span>` when `variant` is omitted.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function StatusBadge({ variant, children }) {
  return <span className={\`badge badge-\${variant}\`}>{children}</span>;
}

console.log(renderToStaticMarkup(<StatusBadge>Pending</StatusBadge>));
console.log(renderToStaticMarkup(<StatusBadge variant="ok">Live</StatusBadge>));`,
          expected: `<span class="badge badge-info">Pending</span>
<span class="badge badge-ok">Live</span>`,
          hints: [
            "Use ES6 default parameter syntax in the destructured props object.",
            "`function StatusBadge({ variant = \"info\", children })`",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function StatusBadge({ variant = "info", children }) {
  return <span className={\`badge badge-\${variant}\`}>{children}</span>;
}

console.log(renderToStaticMarkup(<StatusBadge>Pending</StatusBadge>));
console.log(renderToStaticMarkup(<StatusBadge variant="ok">Live</StatusBadge>));`,
          explain: "JavaScript parameter defaults run when a prop is `undefined` (omitted), replacing the legacy `defaultProps` pattern removed in React 19 for function components.",
        },
        {
          id: "slot-layout",
          title: "Build a two-slot PageShell",
          task: "Complete `PageShell` so it accepts `sidebar` and `children`, rendering `<div class=\"shell\"><aside>{sidebar}</aside><main>{children}</main></div>`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function PageShell({ children }) {
  return <main>{children}</main>;
}

console.log(renderToStaticMarkup(
  <PageShell sidebar={<nav>Menu</nav>}>
    <h1>Dashboard</h1>
  </PageShell>
));`,
          expected: `<div class="shell"><aside><nav>Menu</nav></aside><main><h1>Dashboard</h1></main></div>`,
          hints: [
            "Destructure `sidebar` alongside `children`.",
            "Wrap `<aside>{sidebar}</aside>` and `<main>{children}</main>` in `<div className=\"shell\">`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function PageShell({ sidebar, children }) {
  return (
    <div className="shell">
      <aside>{sidebar}</aside>
      <main>{children}</main>
    </div>
  );
}

console.log(renderToStaticMarkup(
  <PageShell sidebar={<nav>Menu</nav>}>
    <h1>Dashboard</h1>
  </PageShell>
));`,
          explain: "Passing JSX elements as props (`sidebar={<nav>Menu</nav>}`) avoids coupling `PageShell` to `Menu`'s own props — a clean alternative to Context for layout composition.",
        },
        {
          id: "safe-rest-spread",
          title: "Strip custom props before spreading",
          task: "`Button` spreads `...props` onto `<button>`, leaking `variant` as an invalid DOM attribute. Destructure `variant = \"primary\"` out of `props` and use it in `className={\"btn-\" + variant}`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function Button({ children, ...props }) {
  return <button {...props}>{children}</button>;
}

console.log(renderToStaticMarkup(<Button variant="danger" type="submit">Delete</Button>));`,
          expected: `<button type="submit" class="btn-danger">Delete</button>`,
          hints: [
            "Destructure `variant = \"primary\"` before `...props`.",
            "Pass `className={\`btn-\${variant}\`}` on `<button {...props}>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function Button({ variant = "primary", children, ...props }) {
  return <button {...props} className={\`btn-\${variant}\`}>{children}</button>;
}

console.log(renderToStaticMarkup(<Button variant="danger" type="submit">Delete</Button>));`,
          explain: "Destructuring component-specific props before `...props` keeps standard HTML attributes (`type`, `disabled`, `aria-*`) forwarding cleanly without polluting the DOM.",
        },
      ],
      interview: [
        { q: "How does component composition solve prop drilling without Context?", a: "When a parent renders the child component directly and passes it down via `children` or a slot prop, intermediate wrappers just render `{children}` and never need to know about or forward the child's props." },
      ],
    },
    {
      id: "lists-and-conditional",
      title: "Lists, keys & conditional rendering",
      summary: "Why stable keys matter for reconciliation, and how to avoid the `{count && ...}` rendering bug.",
      minutes: 25,
      theory: [
        { type: "p", text: "When rendering arrays with `.map()`, React uses the `key` prop to match elements across renders. If you insert an item at the start of a list and used array `index` as the key, React pairs every existing DOM node/state with the **wrong** item." },
        { type: "warn", text: "Never write `{items.length && <List items={items} />}`! When `items.length` is `0`, `0 && ...` evaluates to `0`, and React **renders the number `0`** into the DOM instead of nothing. Always write `items.length > 0 && ...` or a ternary `items.length > 0 ? ... : null`." },
        { type: "list", items: [
          "Keys only need to be unique among siblings in the same array, not globally.",
          "`null`, `undefined`, `false`, and `true` render nothing in JSX — `0` and `\"\"` DO render (as `0` and empty text).",
          "Never generate `Math.random()` or `crypto.randomUUID()` as a key during render — it changes on every render and forces React to unmount and remount every item.",
        ] },
      ],
      example: {
        title: "Safe conditional rendering and stable keys",
        code: `import { renderToStaticMarkup } from "react-dom/server";

function TaskList({ tasks }) {
  return (
    <section>
      {tasks.length > 0 ? (
        <ul>
          {tasks.map((t) => (
            <li key={t.id} data-done={t.done}>{t.title}</li>
          ))}
        </ul>
      ) : (
        <p>No tasks</p>
      )}
    </section>
  );
}

console.log(renderToStaticMarkup(<TaskList tasks={[]} />));
console.log(renderToStaticMarkup(<TaskList tasks={[{ id: "a1", title: "Ship", done: true }]} />));`,
        output: `<section><p>No tasks</p></section>
<section><ul><li data-done="true">Ship</li></ul></section>`,
        notes: [
          "Using `tasks.length > 0` ensures an empty array renders `<p>No tasks</p>` instead of a stray `0`.",
        ],
      },
      challenges: [
        {
          id: "fix-zero-bug",
          title: "Fix the `{count && ...}` zero bug",
          task: "`InboxBadge` renders `0` when `unread` is `0`. Fix the condition so nothing renders inside `<div>` when `unread` is `0`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function InboxBadge({ unread }) {
  return <div>{unread && <span>{unread} new</span>}</div>;
}

console.log(renderToStaticMarkup(<InboxBadge unread={0} />));
console.log(renderToStaticMarkup(<InboxBadge unread={3} />));`,
          expected: `<div></div>
<div><span>3 new</span></div>`,
          hints: [
            "`0 && <span>...</span>` evaluates to `0`, which React renders.",
            "Change `unread && ...` to `unread > 0 && ...`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function InboxBadge({ unread }) {
  return <div>{unread > 0 && <span>{unread} new</span>}</div>;
}

console.log(renderToStaticMarkup(<InboxBadge unread={0} />));
console.log(renderToStaticMarkup(<InboxBadge unread={3} />));`,
          explain: "Converting the left-hand side to a strict boolean (`unread > 0`) ensures the expression evaluates to `false` (which React ignores) rather than `0`.",
        },
        {
          id: "filter-and-map",
          title: "Filter active items and render with keys",
          task: "Complete `ActiveUsers` to render a `<ul>` containing only users with `active === true`, each as `<li key={u.id}>{u.name}</li>`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function ActiveUsers({ users }) {
  return <ul></ul>;
}

const users = [
  { id: 1, name: "Asha", active: true },
  { id: 2, name: "Vikram", active: false },
  { id: 3, name: "Meera", active: true },
];
console.log(renderToStaticMarkup(<ActiveUsers users={users} />));`,
          expected: `<ul><li>Asha</li><li>Meera</li></ul>`,
          hints: [
            "Chain `users.filter((u) => u.active).map((u) => ...)` inside `<ul>`.",
            "Remember `key={u.id}` on each `<li>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function ActiveUsers({ users }) {
  return (
    <ul>
      {users.filter((u) => u.active).map((u) => (
        <li key={u.id}>{u.name}</li>
      ))}
    </ul>
  );
}

const users = [
  { id: 1, name: "Asha", active: true },
  { id: 2, name: "Vikram", active: false },
  { id: 3, name: "Meera", active: true },
];
console.log(renderToStaticMarkup(<ActiveUsers users={users} />));`,
          explain: "Filtering before mapping keeps the JSX clean and ensures every rendered `<li>` has a stable `id` key.",
        },
        {
          id: "empty-state-guard",
          title: "Render an empty state or table rows",
          task: "Complete `LedgerTable`: if `rows.length === 0`, return `<p>Empty ledger</p>`; otherwise return `<table><tbody>...</tbody></table>` with `<tr key={r.id}><td>{r.label}</td><td>{r.amount}</td></tr>`.",
          starter: `import { renderToStaticMarkup } from "react-dom/server";

function LedgerTable({ rows }) {
  return null;
}

console.log(renderToStaticMarkup(<LedgerTable rows={[]} />));
console.log(renderToStaticMarkup(<LedgerTable rows={[{ id: "tx1", label: "Credit", amount: 500 }]} />));`,
          expected: `<p>Empty ledger</p>
<table><tbody><tr><td>Credit</td><td>500</td></tr></tbody></table>`,
          hints: [
            "Use an early return `if (rows.length === 0) return <p>Empty ledger</p>;`.",
            "Map `rows` inside `<table><tbody>...</tbody></table>`.",
          ],
          solution: `import { renderToStaticMarkup } from "react-dom/server";

function LedgerTable({ rows }) {
  if (rows.length === 0) return <p>Empty ledger</p>;
  return (
    <table>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>{r.label}</td>
            <td>{r.amount}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

console.log(renderToStaticMarkup(<LedgerTable rows={[]} />));
console.log(renderToStaticMarkup(<LedgerTable rows={[{ id: "tx1", label: "Credit", amount: 500 }]} />));`,
          explain: "Early returns keep the happy-path JSX shallow and readable, and `key={r.id}` gives React a stable identity per row.",
        },
      ],
      interview: [
        { q: "Why does using array index as `key` break stateful list items?", a: "React reconciles by key. If you prepend an item, index `0` now points to the new item, but React reuses the old index-0 component instance and its local state (e.g. input text or checkbox state) stays attached to the wrong data." },
      ],
    },
  ],
};

export default level;
