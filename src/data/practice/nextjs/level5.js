// Next.js · Level 5 — Capstone Project. Schema: see src/data/practice/index.js.
const level = {
  id: "nextjs-capstone",
  title: "Capstone Project",
  summary: "Build a Multi-Route Fintech Portal combining App Router pages, metadata, proxy redirects/A/B/rate-limiting, Route Handlers, and Server Actions.",
  lessons: [
    {
      id: "capstone-fintech-portal",
      title: "Project: Multi-Route Fintech Portal",
      summary: "Assemble all four Next.js layers — App Router page + metadata, proxy.js edge gate, Route Handler API, and Server Action + sitemap — in four steps.",
      minutes: 45,
      theory: [
        { type: "p", text: "This capstone connects every Next.js 16 pattern you practised into a single **Multi-Route Fintech Portal** — the exact architecture used in production Next.js + Go/API backends:" },
        { type: "list", items: [
          "**Step 1 (App Router & SEO)**: `generateMetadata` with canonical URLs + async `FundPage({ params, searchParams })`.",
          "**Step 2 (`proxy.js` Edge Gate)**: Legacy 301 slug redirects, sliding-window rate limit (`429`), and zero-flash A/B bucketing.",
          "**Step 3 (Route Handler API)**: `POST /api/watchlist` with JSON validation, constant-time Bearer auth (`401`), origin-allowlist CORS, and `no-store`.",
          "**Step 4 (Server Action & Sitemap)**: `addWatchlistAction` with `FormData` validation, tag invalidation, and `buildPortalSitemap`.",
        ] },
      ],
      example: {
        title: "End-to-end request flow: Proxy → Page/API",
        code: `import { NextRequest, NextResponse } from "next/server.js";

function portalProxy(request) {
  if (request.nextUrl.pathname === "/old-funds") {
    return NextResponse.redirect(new URL("/funds", request.url), 301);
  }
  const headers = new Headers(request.headers);
  headers.set("x-ab-variant", "A");
  return NextResponse.next({ request: { headers } });
}

const r1 = portalProxy(new NextRequest("https://portal.in/old-funds"));
const r2 = portalProxy(new NextRequest("https://portal.in/funds"));
console.log(r1.status, r2.headers.get("x-middleware-request-x-ab-variant"));`,
        output: `301 A`,
        notes: [
          "Requests hit `proxy.js` first (redirects/headers) before reaching App Router pages or Route Handlers.",
        ],
      },
      challenges: [
        {
          id: "capstone-nx-1-page-meta",
          title: "Step 1: Async FundPage & generateMetadata",
          task: "Implement `generateMetadata({ params }, lookup)` (returns `{ title: \"Not Found\", robots: { index: false } }` when missing, or `{ title: fund.name, alternates: { canonical: \"https://portal.in/funds/\" + slug } }`) and `FundPage({ params, searchParams })` rendering `<main data-tab={tab}>{slug}</main>` (default `tab = \"overview\"`).",
          check: "test",
          starter: `export async function generateMetadata({ params }, lookup) {
  return { title: "Not Found" };
}

export async function FundPage({ params, searchParams }) {
  return <main></main>;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { generateMetadata, FundPage } from "./main.js";

test("generates metadata and renders async FundPage", async () => {
  const lookup = (s) => (s === "nifty-50" ? { name: "Nifty 50 Index" } : null);
  assert.deepEqual(
    await generateMetadata({ params: Promise.resolve({ slug: "x" }) }, lookup),
    { title: "Not Found", robots: { index: false } }
  );
  assert.deepEqual(
    await generateMetadata({ params: Promise.resolve({ slug: "nifty-50" }) }, lookup),
    { title: "Nifty 50 Index", alternates: { canonical: "https://portal.in/funds/nifty-50" } }
  );

  const el = await FundPage({
    params: Promise.resolve({ slug: "nifty-50" }),
    searchParams: Promise.resolve({}),
  });
  assert.equal(renderToStaticMarkup(el), '<main data-tab="overview">nifty-50</main>');
});`,
          hints: [
            "`await params` and `await searchParams` in both functions.",
          ],
          solution: `export async function generateMetadata({ params }, lookup) {
  const { slug } = await params;
  const fund = await lookup(slug);
  if (!fund) return { title: "Not Found", robots: { index: false } };
  return {
    title: fund.name,
    alternates: { canonical: \`https://portal.in/funds/\${slug}\` },
  };
}

export async function FundPage({ params, searchParams }) {
  const { slug } = await params;
  const { tab = "overview" } = await searchParams;
  return <main data-tab={tab}>{slug}</main>;
}`,
          explain: "Next.js 16 async `params` and `searchParams` keep dynamic page rendering and SEO metadata aligned.",
        },
        {
          id: "capstone-nx-2-proxy",
          title: "Step 2: Proxy with redirect, rate limit & A/B",
          task: "Implement `portalProxy(request, { allowRequest, pickVariant })`: (1) if `pathname` starts with `/legacy/`, `301` redirect to `/funds/...`; (2) if `!allowRequest()`, return `429` JSON `{ error: \"rate limited\" }`; (3) otherwise reuse `ab` cookie or call `pickVariant()`, forward `x-ab-variant` on inbound request headers, and set `ab` cookie if new.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export function portalProxy(request, deps) {
  return NextResponse.next();
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { portalProxy } from "./main.js";

test("handles redirect, rate limit, and A/B bucketing", () => {
  const r1 = portalProxy(new NextRequest("https://portal.in/legacy/gold"), {
    allowRequest: () => true,
    pickVariant: () => "A",
  });
  assert.equal(r1.status, 301);
  assert.equal(r1.headers.get("location"), "https://portal.in/funds/gold");

  const r2 = portalProxy(new NextRequest("https://portal.in/funds/gold"), {
    allowRequest: () => false,
    pickVariant: () => "A",
  });
  assert.equal(r2.status, 429);

  const r3 = portalProxy(new NextRequest("https://portal.in/funds/gold"), {
    allowRequest: () => true,
    pickVariant: () => "B",
  });
  assert.equal(r3.headers.get("x-middleware-request-x-ab-variant"), "B");
  assert.match(r3.headers.get("set-cookie") ?? "", /ab=B/);
});`,
          hints: [
            "Check `/legacy/` first, then `allowRequest()`, then `ab` cookie / `pickVariant()`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export function portalProxy(request, { allowRequest, pickVariant }) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/legacy/")) {
    const target = new URL(pathname.replace(/^\\/legacy\\//, "/funds/") + search, request.url);
    return NextResponse.redirect(target, 301);
  }
  if (!allowRequest()) {
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  }
  const existing = request.cookies.get("ab")?.value;
  const variant = existing === "A" || existing === "B" ? existing : pickVariant();
  const headers = new Headers(request.headers);
  headers.set("x-ab-variant", variant);
  const res = NextResponse.next({ request: { headers } });
  if (!existing) res.cookies.set("ab", variant, { path: "/" });
  return res;
}`,
          explain: "Ordering checks from cheapest/broadest (static redirects -> rate limiting -> A/B headers) protects downstream servers.",
        },
        {
          id: "capstone-nx-3-route-handler",
          title: "Step 3: Secured Route Handler with CORS",
          task: "Implement `POST(request, { expectedToken, allowOrigins })`: check `Authorization: Bearer <token>` using `timingSafeEqual` (`401` on mismatch), parse JSON (`400` on error), require non-empty `slug` (`422`), return `201` `{ added: slug }` with `Cache-Control: no-store` and `Access-Control-Allow-Origin` + `Vary: Origin` if `origin` is in `allowOrigins`.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export async function POST(request, config) {
  return NextResponse.json({ error: "todo" }, { status: 500 });
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { POST } from "./main.js";

const cfg = { expectedToken: "sec_1", allowOrigins: new Set(["https://portal.in"]) };

test("enforces auth, validation, CORS, and no-store", async () => {
  const unauth = await POST(new NextRequest("https://portal.in/api/w", { method: "POST" }), cfg);
  assert.equal(unauth.status, 401);

  const ok = await POST(new NextRequest("https://portal.in/api/w", {
    method: "POST",
    headers: { authorization: "Bearer sec_1", origin: "https://portal.in" },
    body: JSON.stringify({ slug: "nifty-50" }),
  }), cfg);
  assert.equal(ok.status, 201);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://portal.in");
  assert.equal(ok.headers.get("vary"), "Origin");
  assert.deepEqual(await ok.json(), { added: "nifty-50" });
});`,
          hints: [
            "Compare `Buffer.from(auth)` and `Buffer.from(\"Bearer \" + expectedToken)` with `timingSafeEqual`.",
            "Set `Cache-Control: no-store` and CORS headers on the `201` response.",
          ],
          solution: `import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server.js";

function validBearer(header, token) {
  const a = Buffer.from(header ?? "");
  const b = Buffer.from(\`Bearer \${token}\`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request, { expectedToken, allowOrigins }) {
  if (!validBearer(request.headers.get("authorization"), expectedToken)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  if (typeof body?.slug !== "string" || !body.slug.trim()) {
    return NextResponse.json({ error: "slug required" }, { status: 422 });
  }
  const res = NextResponse.json({ added: body.slug.trim() }, { status: 201 });
  res.headers.set("Cache-Control", "no-store");
  const origin = request.headers.get("origin");
  if (origin && allowOrigins.has(origin)) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Vary", "Origin");
  }
  return res;
}`,
          explain: "Combining constant-time token checks, explicit status codes, `no-store`, and allowlisted CORS forms a production-ready Route Handler.",
        },
        {
          id: "capstone-nx-4-action-sitemap",
          title: "Step 4: Server Action, tag invalidation & sitemap",
          task: "Implement `addWatchlistAction(session, formData, revalidateTag)` (returns `{ ok: false, status: 401 }` if `!session`, `{ ok: false, error: \"slug required\" }` if `slug` is blank, otherwise calls `revalidateTag(\"watchlist\")` and returns `{ ok: true, slug }`) and `buildPortalSitemap(baseUrl, slugs)` returning `[{ url, priority: 0.8 }]`.",
          check: "test",
          starter: `export async function addWatchlistAction(session, formData, revalidateTag) {
  return { ok: false };
}

export function buildPortalSitemap(baseUrl, slugs) {
  return [];
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { addWatchlistAction, buildPortalSitemap } from "./main.js";

test("validates action, invalidates tag, and builds sitemap", async () => {
  const purged = [];
  const fd = new FormData();
  fd.set("slug", "nifty-50");

  assert.equal((await addWatchlistAction(null, fd, (t) => purged.push(t))).status, 401);
  const res = await addWatchlistAction({ userId: "u1" }, fd, (t) => purged.push(t));
  assert.deepEqual(res, { ok: true, slug: "nifty-50" });
  assert.deepEqual(purged, ["watchlist"]);

  assert.deepEqual(buildPortalSitemap("https://portal.in", ["nifty-50"]), [
    { url: "https://portal.in/funds/nifty-50", priority: 0.8 },
  ]);
});`,
          hints: [
            "Check `!session` first, then `String(formData.get(\"slug\") ?? \"\").trim()`.",
            "In `buildPortalSitemap`, map each slug to `{ url: \`${baseUrl}/funds/${slug}\`, priority: 0.8 }`.",
          ],
          solution: `export async function addWatchlistAction(session, formData, revalidateTag) {
  if (!session) return { ok: false, status: 401 };
  const slug = String(formData.get("slug") ?? "").trim();
  if (!slug) return { ok: false, error: "slug required" };
  revalidateTag("watchlist");
  return { ok: true, slug };
}

export function buildPortalSitemap(baseUrl, slugs) {
  return slugs.filter(Boolean).map((slug) => ({
    url: \`\${baseUrl}/funds/\${slug}\`,
    priority: 0.8,
  }));
}`,
          explain: "Server Actions validate auth and input, mutate state, and trigger tag revalidation while `sitemap.js` keeps search engines updated.",
        },
      ],
      interview: [
        { q: "Walk through how a request flows through this Multi-Route Fintech Portal.", a: "The request first hits `proxy.js` (legacy 301s, rate limit, A/B header injection), then either a Server Component `page.js` (awaiting `params`/`searchParams` with `generateMetadata`) or an authenticated `route.js` handler (`no-store`, CORS allowlist), while mutations go through Server Actions that validate `FormData` and call `revalidateTag`." },
      ],
    },
  ],
};

export default level;
