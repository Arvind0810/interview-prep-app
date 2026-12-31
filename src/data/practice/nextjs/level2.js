// Next.js · Level 2 — Route Handlers, NextRequest & NextResponse. Schema: see src/data/practice/index.js.
const level = {
  id: "nextjs-handlers",
  title: "Route Handlers & Streaming",
  summary: "GET/POST route.js handlers, NextRequest/NextResponse, cookies, CORS & CSP headers, and streaming/after() work.",
  lessons: [
    {
      id: "route-handlers-basics",
      title: "Route Handlers: GET, POST & status codes",
      summary: "Building REST endpoints in app/api/*/route.js with NextRequest and NextResponse.json.",
      minutes: 25,
      theory: [
        { type: "p", text: "A `route.js` file exports HTTP method functions (`GET`, `POST`, `PATCH`, `DELETE`) that receive `(request, context)` and return a `Response` or `NextResponse`." },
        { type: "code", label: "Route handler signature (Next 16)", code: "import { NextResponse } from \"next/server.js\";\n\nexport async function GET(request, { params }) {\n  const { id } = await params;\n  const q = request.nextUrl.searchParams.get(\"q\") ?? \"\";\n  return NextResponse.json({ id, q }, { status: 200 });\n}" },
        { type: "tip", text: "`NextRequest` extends Web `Request` with `request.nextUrl` (a parsed `URL` with `.searchParams`) and `request.cookies`." },
      ],
      example: {
        title: "Testing a POST Route Handler directly",
        code: `import { NextRequest, NextResponse } from "next/server.js";

async function POST(request) {
  const body = await request.json();
  if (!body?.email) {
    return NextResponse.json({ error: "email required" }, { status: 400 });
  }
  return NextResponse.json({ ok: true, email: body.email }, { status: 201 });
}

const req = new NextRequest("http://localhost/api/users", {
  method: "POST",
  body: JSON.stringify({ email: "arvind@example.com" }),
  headers: { "content-type": "application/json" },
});
const res = await POST(req);
console.log(res.status, await res.text());`,
        output: `201 {"ok":true,"email":"arvind@example.com"}`,
        notes: [
          "Because Route Handlers use standard Web `Request`/`Response` objects, you can unit-test them directly in Node without starting a server.",
        ],
      },
      challenges: [
        {
          id: "get-search-handler",
          title: "Read query params with NextRequest",
          task: "Implement `GET(request)` that reads `q` (default `\"\"`) and `limit` (default `10`, parsed as integer, clamped `1..50`) from `request.nextUrl.searchParams` and returns `NextResponse.json({ q, limit })`.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export async function GET(request) {
  return NextResponse.json({ q: "", limit: 10 });
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { GET } from "./main.js";

test("reads q and clamps limit", async () => {
  const r1 = await GET(new NextRequest("http://localhost/api/search?q=go&limit=200"));
  assert.deepEqual(await r1.json(), { q: "go", limit: 50 });

  const r2 = await GET(new NextRequest("http://localhost/api/search"));
  assert.deepEqual(await r2.json(), { q: "", limit: 10 });
});`,
          hints: [
            "Read `const sp = request.nextUrl.searchParams;`.",
            "Clamp with `Math.min(50, Math.max(1, Number(sp.get(\"limit\") ?? 10) || 10))`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export async function GET(request) {
  const sp = request.nextUrl.searchParams;
  const q = sp.get("q") ?? "";
  const raw = Number(sp.get("limit") ?? 10);
  const limit = Number.isFinite(raw) ? Math.min(50, Math.max(1, Math.trunc(raw))) : 10;
  return NextResponse.json({ q, limit });
}`,
          explain: "Always bound `limit` query parameters on the server so a caller cannot request `limit=1000000` and overload your database.",
        },
        {
          id: "post-json-validation",
          title: "Handle invalid JSON and missing fields",
          task: "Implement `POST(request)` that parses JSON safely (returning `400` `{ error: \"invalid json\" }` on parse error) and requires a non-empty `title` string (returning `422` `{ error: \"title required\" }` otherwise), else `201` `{ created: title.trim() }`.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export async function POST(request) {
  return NextResponse.json({ error: "todo" }, { status: 400 });
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { POST } from "./main.js";

test("validates JSON and title", async () => {
  const badJson = await POST(new NextRequest("http://localhost/api/items", { method: "POST", body: "{" }));
  assert.equal(badJson.status, 400);

  const missing = await POST(new NextRequest("http://localhost/api/items", { method: "POST", body: JSON.stringify({ title: "  " }) }));
  assert.equal(missing.status, 422);

  const ok = await POST(new NextRequest("http://localhost/api/items", { method: "POST", body: JSON.stringify({ title: "  Ship  " }) }));
  assert.equal(ok.status, 201);
  assert.deepEqual(await ok.json(), { created: "Ship" });
});`,
          hints: [
            "Wrap `await request.json()` in `try { ... } catch { return NextResponse.json({ error: \"invalid json\" }, { status: 400 }); }`.",
            "Check `typeof body?.title !== \"string\" || !body.title.trim()`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  if (typeof body?.title !== "string" || !body.title.trim()) {
    return NextResponse.json({ error: "title required" }, { status: 422 });
  }
  return NextResponse.json({ created: body.title.trim() }, { status: 201 });
}`,
          explain: "Distinguishing malformed JSON (`400`) from semantic validation errors (`422`) keeps API error handling predictable.",
        },
        {
          id: "dynamic-route-handler",
          title: "Await params in a dynamic route handler",
          task: "Implement `GET(request, { params })` that awaits `params.id`, returns `404` `{ error: \"not found\" }` if not in `{ \"1\": \"Alpha\", \"2\": \"Beta\" }`, or `200` `{ id, name }`.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

const ITEMS = { "1": "Alpha", "2": "Beta" };

export async function GET(request, context) {
  return NextResponse.json({ error: "not found" }, { status: 404 });
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { GET } from "./main.js";

test("looks up item by awaited params.id", async () => {
  const req = new NextRequest("http://localhost/api/items/2");
  const hit = await GET(req, { params: Promise.resolve({ id: "2" }) });
  assert.equal(hit.status, 200);
  assert.deepEqual(await hit.json(), { id: "2", name: "Beta" });

  const miss = await GET(req, { params: Promise.resolve({ id: "99" }) });
  assert.equal(miss.status, 404);
});`,
          hints: [
            "`const { id } = await context.params;`",
            "Look up `ITEMS[id]` with `Object.hasOwn(ITEMS, id)`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

const ITEMS = { "1": "Alpha", "2": "Beta" };

export async function GET(_request, { params }) {
  const { id } = await params;
  if (!Object.hasOwn(ITEMS, id)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ id, name: ITEMS[id] });
}`,
          explain: "Checking `Object.hasOwn` avoids prototype-pollution surprises (like `id=\"toString\"`) on plain-object lookups.",
        },
      ],
      interview: [
        { q: "Are `GET` Route Handlers cached by default in Next.js 16?", a: "No. Starting in Next.js 15/16, `GET` Route Handlers are dynamic (uncached) by default unless you opt in with `export const dynamic = 'force-static'` or `'use cache'`." },
      ],
    },
    {
      id: "headers-cookies-and-cors",
      title: "Cookies, CORS allowlist & security headers",
      summary: "Setting HttpOnly cookies, origin-allowlist CORS, and CSP/HSTS headers on NextResponse.",
      minutes: 25,
      theory: [
        { type: "p", text: "`NextResponse` gives you `response.cookies.set(name, value, options)` and `response.headers.set(name, value)`." },
        { type: "warn", text: "Never pair `Access-Control-Allow-Origin: *` with `Access-Control-Allow-Credentials: true` — browsers reject it, and reflecting an arbitrary `Origin` header without checking an allowlist opens CSRF/data-exfiltration holes." },
      ],
      example: {
        title: "Setting an HttpOnly cookie and security headers",
        code: `import { NextResponse } from "next/server.js";

const res = NextResponse.json({ ok: true });
res.cookies.set("session", "tok_123", {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
});
res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
console.log(res.headers.get("set-cookie"));
console.log(res.headers.get("strict-transport-security"));`,
        output: `session=tok_123; Path=/; HttpOnly; SameSite=lax
max-age=63072000; includeSubDomains`,
        notes: [
          "`httpOnly: true` prevents `document.cookie` from reading the session token in JavaScript.",
        ],
      },
      challenges: [
        {
          id: "cors-allowlist",
          title: "Origin-allowlist CORS helper",
          task: "Implement `applyCors(request, response, allowlist)` that sets `Access-Control-Allow-Origin` to `origin` and `Vary: Origin` ONLY if `request.headers.get(\"origin\")` is in `allowlist` (a `Set`).",
          check: "test",
          starter: `export function applyCors(request, response, allowlist) {
  return response;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server.js";
import { applyCors } from "./main.js";

test("echoes only allowlisted origins and sets Vary", () => {
  const allow = new Set(["https://app.example.com"]);
  const okReq = new NextRequest("http://localhost/api", { headers: { origin: "https://app.example.com" } });
  const okRes = applyCors(okReq, NextResponse.json({}), allow);
  assert.equal(okRes.headers.get("access-control-allow-origin"), "https://app.example.com");
  assert.equal(okRes.headers.get("vary"), "Origin");

  const badReq = new NextRequest("http://localhost/api", { headers: { origin: "https://evil.com" } });
  const badRes = applyCors(badReq, NextResponse.json({}), allow);
  assert.equal(badRes.headers.get("access-control-allow-origin"), null);
});`,
          hints: [
            "`const origin = request.headers.get(\"origin\");`",
            "If `origin && allowlist.has(origin)`, set `Access-Control-Allow-Origin` and `Vary: Origin`.",
          ],
          solution: `export function applyCors(request, response, allowlist) {
  const origin = request.headers.get("origin");
  if (origin && allowlist.has(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
  }
  return response;
}`,
          explain: "Setting `Vary: Origin` ensures CDNs and caches do not serve one origin's CORS response to a different origin.",
        },
        {
          id: "read-and-clear-cookie",
          title: "Read and clear a cookie on NextResponse",
          task: "Implement `logoutHandler(request)` that reads `request.cookies.get(\"sid\")?.value` (or `null`), returns `NextResponse.json({ cleared: sid })`, and deletes the `\"sid\"` cookie on the response.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export async function logoutHandler(request) {
  return NextResponse.json({ cleared: null });
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { logoutHandler } from "./main.js";

test("reads sid cookie and emits Set-Cookie deletion", async () => {
  const req = new NextRequest("http://localhost/api/logout", {
    headers: { cookie: "sid=abc123" },
  });
  const res = await logoutHandler(req);
  assert.deepEqual(await res.json(), { cleared: "abc123" });
  assert.match(res.headers.get("set-cookie") ?? "", /sid=;/);
});`,
          hints: [
            "`const sid = request.cookies.get(\"sid\")?.value ?? null;`",
            "Call `res.cookies.delete(\"sid\");` before returning `res`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export async function logoutHandler(request) {
  const sid = request.cookies.get("sid")?.value ?? null;
  const res = NextResponse.json({ cleared: sid });
  res.cookies.delete("sid");
  return res;
}`,
          explain: "`res.cookies.delete(\"sid\")` emits a `Set-Cookie` header with an expired `Expires` date so the browser removes the cookie.",
        },
        {
          id: "csp-header-builder",
          title: "Build a Content-Security-Policy header",
          task: "Write `buildCsp(directives)` that takes an object like `{ \"default-src\": [\"'self'\"], \"img-src\": [\"'self'\", \"https:\"] }` and returns `\"default-src 'self'; img-src 'self' https:\"`.",
          check: "test",
          starter: `export function buildCsp(directives) {
  return "";
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { buildCsp } from "./main.js";

test("formats CSP directives", () => {
  const csp = buildCsp({
    "default-src": ["'self'"],
    "script-src": ["'self'", "https://cdn.example.com"],
  });
  assert.equal(csp, "default-src 'self'; script-src 'self' https://cdn.example.com");
});`,
          hints: [
            "Map `Object.entries(directives)` to `\`${k} ${v.join(\" \")}\`` and join with `\"; \"`.",
          ],
          solution: `export function buildCsp(directives) {
  return Object.entries(directives)
    .map(([key, sources]) => \`\${key} \${sources.join(" ")}\`)
    .join("; ");
}`,
          explain: "Representing CSP directives as structured data makes it easy to review and scope relaxations (like chart or 3D-layer rules) without typos.",
        },
      ],
      interview: [
        { q: "Why should `Vary: Origin` be set when dynamically echoing `Access-Control-Allow-Origin`?", a: "Without `Vary: Origin`, an intermediate CDN might cache the response for `https://a.com` and serve it to `https://b.com`, causing CORS failures." },
      ],
    },
    {
      id: "streaming-and-after",
      title: "Streaming responses & post-response work",
      summary: "Streaming SSE/chunks with ReadableStream and running non-blocking background tasks.",
      minutes: 20,
      theory: [
        { type: "p", text: "Route Handlers can return a `ReadableStream` inside `new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } })` to stream AI tokens or progress updates without waiting for the entire job to finish." },
        { type: "p", text: "For work that should happen **after** the response is sent (audit logs, analytics, cache warming), Next.js provides `after(() => ...)` from `next/server` so the user doesn't pay the latency cost." },
      ],
      example: {
        title: "Streaming Server-Sent Events (SSE)",
        code: `function createSseStream(events) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const ev of events) {
        controller.enqueue(encoder.encode(\`data: \${JSON.stringify(ev)}\\n\\n\`));
      }
      controller.close();
    },
  });
}

const res = new Response(createSseStream([{ step: 1 }, { step: 2 }]), {
  headers: { "content-type": "text/event-stream" },
});
console.log((await res.text()).trim());`,
        output: `data: {"step":1}

data: {"step":2}`,
        notes: [
          "Each SSE message is formatted as `data: <payload>\\n\\n` and encoded to `Uint8Array` via `TextEncoder`.",
        ],
      },
      challenges: [
        {
          id: "stream-ndjson",
          title: "Stream NDJSON rows from a Route Handler",
          task: "Complete `streamRows(rows)` returning a `Response` with `Content-Type: application/x-ndjson` that streams each row as `JSON.stringify(row) + \"\\n\"`.",
          check: "test",
          starter: `export function streamRows(rows) {
  return new Response("");
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { streamRows } from "./main.js";

test("streams newline-delimited JSON", async () => {
  const res = streamRows([{ id: 1 }, { id: 2 }]);
  assert.equal(res.headers.get("content-type"), "application/x-ndjson");
  assert.equal(await res.text(), '{"id":1}\\n{"id":2}\\n');
});`,
          hints: [
            "Use `new TextEncoder()` and `new ReadableStream({ start(controller) { ... } })`.",
            "Set `headers: { \"content-type\": \"application/x-ndjson\" }`.",
          ],
          solution: `export function streamRows(rows) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const row of rows) {
        controller.enqueue(encoder.encode(JSON.stringify(row) + "\\n"));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson" } });
}`,
          explain: "NDJSON streaming lets large exports or AI responses start arriving at the client immediately with constant server memory.",
        },
        {
          id: "sse-format-event",
          title: "Format named SSE frames",
          task: "Write `formatSse(event, data)` returning `event: <event>\\ndata: <json>\\n\\n`.",
          check: "test",
          starter: `export function formatSse(event, data) {
  return "";
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { formatSse } from "./main.js";

test("formats named SSE event", () => {
  assert.equal(formatSse("token", { text: "hi" }), 'event: token\\ndata: {"text":"hi"}\\n\\n');
});`,
          hints: [
            "Return `\`event: ${event}\\ndata: ${JSON.stringify(data)}\\n\\n\``.",
          ],
          solution: `export function formatSse(event, data) {
  return \`event: \${event}\\ndata: \${JSON.stringify(data)}\\n\\n\`;
}`,
          explain: "Named SSE events let the browser's `EventSource.addEventListener(event, ...)` route different message types cleanly.",
        },
        {
          id: "post-response-queue",
          title: "Run post-response work without blocking",
          task: "Implement `withAfter(handler)` that passes `(req, schedule)` to `handler`, awaits the response, and returns `{ response, flush }` where `flush()` awaits all scheduled tasks.",
          check: "test",
          starter: `export function withAfter(handler) {
  return async (req) => {
    const response = await handler(req, () => {});
    return { response, flush: async () => {} };
  };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server.js";
import { withAfter } from "./main.js";

test("returns response before flushing after tasks", async () => {
  const log = [];
  const run = withAfter(async (_req, after) => {
    after(async () => { log.push("audit"); });
    log.push("respond");
    return NextResponse.json({ ok: true });
  });
  const { response, flush } = await run(new NextRequest("http://localhost/"));
  assert.equal(response.status, 200);
  assert.deepEqual(log, ["respond"]);
  await flush();
  assert.deepEqual(log, ["respond", "audit"]);
});`,
          hints: [
            "Collect tasks in `const tasks = []; const schedule = (fn) => tasks.push(fn);`.",
            "`flush: () => Promise.all(tasks.map((fn) => fn()))`.",
          ],
          solution: `export function withAfter(handler) {
  return async (req) => {
    const tasks = [];
    const schedule = (fn) => tasks.push(fn);
    const response = await handler(req, schedule);
    return {
      response,
      flush: () => Promise.all(tasks.map((fn) => fn())),
    };
  };
}`,
          explain: "This mirrors Next.js's `after()` primitive: the HTTP response returns immediately while background logging/analytics complete before the serverless invocation shuts down.",
        },
      ],
      interview: [
        { q: "Why use Next.js `after()` instead of a fire-and-forget `fetch(...)` without `await`?", a: "In serverless environments, an un-awaited promise can be frozen or killed as soon as the response is sent. `after()` registers the work with the runtime lifecycle so it finishes cleanly without delaying the user's response." },
      ],
    },
  ],
};

export default level;
