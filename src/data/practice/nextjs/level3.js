// Next.js · Level 3 — Proxy / Middleware, Rewrites & Rate Limiting. Schema: see src/data/practice/index.js.
const level = {
  id: "nextjs-proxy",
  title: "Proxy, Rewrites & Auth Gates",
  summary: "Next.js 16 proxy.js redirects & legacy slug repair, A/B bucketing on inbound headers, and trusted-proxy rate limiting.",
  lessons: [
    {
      id: "proxy-and-redirects",
      title: "Proxy (Middleware) & regex 301 redirects",
      summary: "Intercepting requests before routing with NextResponse.redirect and repairing legacy URLs.",
      minutes: 25,
      theory: [
        { type: "p", text: "In Next.js 16, `proxy.js` (replacing `middleware.js` on the Node.js runtime) runs before a route renders. It can return `NextResponse.next()`, `NextResponse.redirect(url, status)`, or `NextResponse.rewrite(url)`." },
        { type: "tip", text: "Use `NextResponse.redirect(url, 301)` (or `308`) for permanent SEO slug migrations so search engines transfer link equity instead of indexing duplicates." },
      ],
      example: {
        title: "Repairing legacy fund slugs with a regex 301",
        code: `import { NextRequest, NextResponse } from "next/server.js";

function proxy(request) {
  const { pathname } = request.nextUrl;
  const match = pathname.match(/^\\/mutual-fund\\/(.+)-direct-plan$/);
  if (match) {
    const url = request.nextUrl.clone();
    url.pathname = \`/funds/\${match[1]}\`;
    return NextResponse.redirect(url, 301);
  }
  return NextResponse.next();
}

const res = proxy(new NextRequest("https://example.com/mutual-fund/nifty-50-direct-plan?tab=1"));
console.log(res.status, res.headers.get("location"));`,
        output: `301 https://example.com/funds/nifty-50?tab=1`,
        notes: [
          "`request.nextUrl.clone()` preserves the origin and query string (`?tab=1`) when you mutate `url.pathname`.",
        ],
      },
      challenges: [
        {
          id: "legacy-slug-redirect",
          title: "Permanent 301 redirect for legacy /blog/* URLs",
          task: "Implement `proxy(request)` so any path starting with `/blog/` redirects permanently (`301`) to `/articles/...` preserving query params; other paths return `NextResponse.next()`.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export function proxy(request) {
  return NextResponse.next();
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { proxy } from "./main.js";

test("redirects /blog/* to /articles/* with 301", () => {
  const res = proxy(new NextRequest("https://site.in/blog/go-tips?ref=x"));
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://site.in/articles/go-tips?ref=x");

  const pass = proxy(new NextRequest("https://site.in/pricing"));
  assert.equal(pass.status, 200);
  assert.equal(pass.headers.get("location"), null);
});`,
          hints: [
            "Check `request.nextUrl.pathname.startsWith(\"/blog/\")`.",
            "Clone `request.nextUrl` and replace `/^\\/blog\\//` with `\"/articles/\"`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/blog/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/^\\/blog\\//, "/articles/");
    return NextResponse.redirect(url, 301);
  }
  return NextResponse.next();
}`,
          explain: "One regex rule in `proxy.js` handles an entire family of legacy URLs without maintaining hundreds of static redirect entries in `next.config.js`.",
        },
        {
          id: "trailing-slash-normalize",
          title: "Strip trailing slashes with 308",
          task: "Implement `normalizeSlash(request)` so paths longer than 1 character ending in `/` redirect with `308` to the path without the trailing slash.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export function normalizeSlash(request) {
  return NextResponse.next();
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { normalizeSlash } from "./main.js";

test("strips trailing slash except root /", () => {
  const r1 = normalizeSlash(new NextRequest("https://site.in/about/"));
  assert.equal(r1.status, 308);
  assert.equal(r1.headers.get("location"), "https://site.in/about");

  const r2 = normalizeSlash(new NextRequest("https://site.in/"));
  assert.equal(r2.status, 200);
});`,
          hints: [
            "Check `pathname.length > 1 && pathname.endsWith(\"/\")`.",
            "Build `new URL(pathname.slice(0, -1) + request.nextUrl.search, request.url)` and return `NextResponse.redirect(target, 308)`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export function normalizeSlash(request) {
  const { pathname, search } = request.nextUrl;
  if (pathname.length > 1 && pathname.endsWith("/")) {
    const target = new URL(pathname.slice(0, -1) + search, request.url);
    return NextResponse.redirect(target, 308);
  }
  return NextResponse.next();
}`,
          explain: "`308` (Permanent Redirect) preserves the HTTP method (`POST` stays `POST`), unlike `301` which browsers may downgrade to `GET`.",
        },
        {
          id: "matcher-path-check",
          title: "Skip static assets in proxy",
          task: "Write `shouldRunProxy(pathname)` that returns `false` for `/_next/*`, `/api/*`, or paths ending with `.png`, `.jpg`, `.svg`, `.ico`, and `true` otherwise.",
          check: "test",
          starter: `export function shouldRunProxy(pathname) {
  return true;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { shouldRunProxy } from "./main.js";

test("excludes _next, api, and static image extensions", () => {
  assert.equal(shouldRunProxy("/_next/static/chunk.js"), false);
  assert.equal(shouldRunProxy("/api/health"), false);
  assert.equal(shouldRunProxy("/logo.svg"), false);
  assert.equal(shouldRunProxy("/funds/nifty-50"), true);
});`,
          hints: [
            "Check `pathname.startsWith(\"/_next/\") || pathname.startsWith(\"/api/\")`.",
            "Check `/\\.(png|jpg|svg|ico)$/i.test(pathname)`.",
          ],
          solution: `export function shouldRunProxy(pathname) {
  if (pathname.startsWith("/_next/") || pathname.startsWith("/api/")) return false;
  if (/\\.(png|jpg|svg|ico)$/i.test(pathname)) return false;
  return true;
}`,
          explain: "Filtering out static assets and internal `/_next/` paths via `config.matcher` keeps proxy overhead off every image and JS chunk.",
        },
      ],
      interview: [
        { q: "What is the difference between `NextResponse.redirect` and `NextResponse.rewrite`?", a: "`redirect` sends a 3xx response to the browser so the URL bar changes; `rewrite` keeps the browser's URL unchanged while internally rendering a different route." },
      ],
    },
    {
      id: "rewrites-and-ab-bucketing",
      title: "Rewrites & zero-flash A/B bucketing",
      summary: "Forwarding the assigned A/B bucket on inbound request headers so the very first SSR render uses it.",
      minutes: 25,
      theory: [
        { type: "p", text: "A classic SSR A/B testing bug: you set `Set-Cookie: ab=B` on the **response** in middleware/proxy, but the **current** Server Component render reads the *inbound* `request` cookies — which didn't have `ab` yet! The user sees variant A on first paint, then flickers." },
        { type: "tip", text: "Fix it by mutating a cloned `Headers` object (`requestHeaders.set('x-ab-variant', variant)`) and passing `NextResponse.next({ request: { headers: requestHeaders } })`, while ALSO setting the cookie on the response for subsequent requests." },
      ],
      example: {
        title: "Forwarding A/B variant on inbound request headers",
        code: `import { NextRequest, NextResponse } from "next/server.js";

function abProxy(request, pickVariant) {
  const existing = request.cookies.get("ab")?.value;
  const variant = existing === "A" || existing === "B" ? existing : pickVariant();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-ab-variant", variant);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  if (!existing) res.cookies.set("ab", variant, { path: "/" });
  return res;
}

const res = abProxy(new NextRequest("https://site.in/"), () => "B");
console.log(res.headers.get("x-middleware-request-x-ab-variant"), res.headers.get("set-cookie"));`,
        output: `B ab=B; Path=/`,
        notes: [
          "Next.js encodes overridden inbound request headers as `x-middleware-request-*` internally so `headers()` in the Server Component sees `x-ab-variant: B` on the very first request.",
        ],
      },
      challenges: [
        {
          id: "ab-sticky-bucket",
          title: "Keep existing A/B bucket sticky",
          task: "Implement `assignBucket(request, randomFn)` returning `{ variant, response }`: if `ab` cookie is `\"A\"` or `\"B\"`, reuse it without setting `Set-Cookie`; otherwise pick `randomFn() < 0.5 ? \"A\" : \"B\"`, forward `x-ab-variant` on inbound request headers, and set the `ab` cookie.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export function assignBucket(request, randomFn) {
  return { variant: "A", response: NextResponse.next() };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { assignBucket } from "./main.js";

test("assigns on first visit and reuses cookie on return", () => {
  const first = assignBucket(new NextRequest("https://site.in/"), () => 0.8);
  assert.equal(first.variant, "B");
  assert.equal(first.response.headers.get("x-middleware-request-x-ab-variant"), "B");
  assert.match(first.response.headers.get("set-cookie") ?? "", /ab=B/);

  const second = assignBucket(
    new NextRequest("https://site.in/", { headers: { cookie: "ab=A" } }),
    () => 0.9
  );
  assert.equal(second.variant, "A");
  assert.equal(second.response.headers.get("x-middleware-request-x-ab-variant"), "A");
  assert.equal(second.response.headers.get("set-cookie"), null);
});`,
          hints: [
            "Read `const existing = request.cookies.get(\"ab\")?.value;`.",
            "Set `requestHeaders.set(\"x-ab-variant\", variant)` and pass `{ request: { headers: requestHeaders } }` to `NextResponse.next(...)`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export function assignBucket(request, randomFn) {
  const existing = request.cookies.get("ab")?.value;
  const isKnown = existing === "A" || existing === "B";
  const variant = isKnown ? existing : randomFn() < 0.5 ? "A" : "B";
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-ab-variant", variant);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (!isKnown) response.cookies.set("ab", variant, { path: "/" });
  return { variant, response };
}`,
          explain: "Forwarding the variant on the inbound request headers eliminates the first-paint flash, while persisting the cookie keeps future navigations in the same bucket.",
        },
        {
          id: "ab-rewrite-path",
          title: "Rewrite to a variant route internally",
          task: "Implement `rewriteVariant(request, variant)` that rewrites `/pricing` to `/pricing/A` or `/pricing/B` using `NextResponse.rewrite`.",
          check: "test",
          starter: `import { NextResponse } from "next/server.js";

export function rewriteVariant(request, variant) {
  return NextResponse.next();
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { rewriteVariant } from "./main.js";

test("rewrites /pricing internally", () => {
  const res = rewriteVariant(new NextRequest("https://site.in/pricing?plan=pro"), "B");
  assert.equal(res.headers.get("x-middleware-rewrite"), "https://site.in/pricing/B?plan=pro");
});`,
          hints: [
            "Clone `request.nextUrl`, update `url.pathname = \`${url.pathname}/${variant}\``, and return `NextResponse.rewrite(url)`.",
          ],
          solution: `import { NextResponse } from "next/server.js";

export function rewriteVariant(request, variant) {
  const url = request.nextUrl.clone();
  url.pathname = \`\${url.pathname}/\${variant}\`;
  return NextResponse.rewrite(url);
}`,
          explain: "Rewriting to `/pricing/A` vs `/pricing/B` lets each variant be a static/cached route while the user only ever sees `/pricing`.",
        },
        {
          id: "bot-ua-detection",
          title: "Skip A/B assignment for search crawlers",
          task: "Write `isBot(userAgent)` returning `true` if `userAgent` (case-insensitive) contains `googlebot`, `bingbot`, or `crawler`, and `false` otherwise.",
          check: "test",
          starter: `export function isBot(userAgent) {
  return false;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { isBot } from "./main.js";

test("detects search crawlers", () => {
  assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
  assert.equal(isBot("Mozilla/5.0 Chrome/120.0"), false);
  assert.equal(isBot(""), false);
});`,
          hints: [
            "Use `/googlebot|bingbot|crawler/i.test(userAgent ?? \"\")`.",
          ],
          solution: `export function isBot(userAgent) {
  return /googlebot|bingbot|crawler/i.test(userAgent ?? "");
}`,
          explain: "Serving crawlers a deterministic default variant prevents search engines from indexing inconsistent A/B content.",
        },
      ],
      interview: [
        { q: "Why does setting a cookie on `NextResponse.next()` alone still cause a flash of the wrong A/B variant on SSR?", a: "Because `Set-Cookie` is a response header sent to the browser; the Server Component rendering that same request reads the *inbound* request cookies/headers, which don't have the new cookie yet unless you also mutate `request.headers`." },
      ],
    },
    {
      id: "auth-and-rate-limiting",
      title: "Bearer auth & trusted-proxy rate limiting",
      summary: "Extracting client IPs safely behind a reverse proxy, token gates, and sliding-window rate limiters.",
      minutes: 25,
      theory: [
        { type: "p", text: "A client can spoof `X-Forwarded-For: 1.2.3.4` directly! Only trust `X-Forwarded-For` when the request came through a trusted proxy (or take the right-most untrusted hop added by your load balancer)." },
        { type: "warn", text: "Never use `proxy.js` as your *only* auth layer — always verify the session/token inside the Server Action or Route Handler too (defense in depth)." },
      ],
      example: {
        title: "Bearer token check on internal endpoints",
        code: `import { NextRequest, NextResponse } from "next/server.js";

function requireBearer(request, expectedToken) {
  const auth = request.headers.get("authorization") ?? "";
  if (auth !== \`Bearer \${expectedToken}\`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return null;
}

const denied = requireBearer(new NextRequest("http://localhost/api/internal"), "secret");
console.log(denied.status);`,
        output: `401`,
        notes: [
          "Returning `null` on success and a `401 NextResponse` on failure keeps route handlers clean.",
        ],
      },
      challenges: [
        {
          id: "trusted-proxy-ip",
          title: "Extract client IP safely",
          task: "Implement `getClientIp(request, trustedProxy)`: if `trustedProxy` is `true` and `x-forwarded-for` is present, return the first trimmed IP; otherwise return `\"127.0.0.1\"`.",
          check: "test",
          starter: `export function getClientIp(request, trustedProxy) {
  return "127.0.0.1";
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { getClientIp } from "./main.js";

test("only trusts x-forwarded-for when trustedProxy is true", () => {
  const req = new NextRequest("http://localhost/api", {
    headers: { "x-forwarded-for": " 203.0.113.5 , 10.0.0.1 " },
  });
  assert.equal(getClientIp(req, true), "203.0.113.5");
  assert.equal(getClientIp(req, false), "127.0.0.1");
});`,
          hints: [
            "Read `const xff = request.headers.get(\"x-forwarded-for\");`.",
            "Split on `\",\"`, take `[0].trim()`.",
          ],
          solution: `export function getClientIp(request, trustedProxy) {
  if (!trustedProxy) return "127.0.0.1";
  const xff = request.headers.get("x-forwarded-for");
  if (!xff) return "127.0.0.1";
  return xff.split(",")[0].trim() || "127.0.0.1";
}`,
          explain: "Ignoring `X-Forwarded-For` when not behind a trusted proxy prevents attackers from bypassing IP rate limits by rotating spoofed headers.",
        },
        {
          id: "sliding-window-limiter",
          title: "Build a sliding-window rate limiter",
          task: "Implement `createLimiter(limit, windowMs)` returning `allow(key, nowMs)` that keeps timestamps per key, prunes entries `<= nowMs - windowMs`, and returns `true` if under `limit` (recording `nowMs`), or `false` if at/over `limit`.",
          check: "test",
          starter: `export function createLimiter(limit, windowMs) {
  return (key, nowMs) => true;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createLimiter } from "./main.js";

test("allows up to limit within window then refills", () => {
  const allow = createLimiter(2, 1000);
  assert.equal(allow("u1", 100), true);
  assert.equal(allow("u1", 200), true);
  assert.equal(allow("u1", 300), false);
  assert.equal(allow("u1", 1101), true);
});`,
          hints: [
            "Use `const hits = new Map();`.",
            "Filter `arr.filter((t) => t > nowMs - windowMs)`. If `recent.length >= limit`, store `recent` and return `false`.",
          ],
          solution: `export function createLimiter(limit, windowMs) {
  const hits = new Map();
  return (key, nowMs) => {
    const cutoff = nowMs - windowMs;
    const recent = (hits.get(key) ?? []).filter((t) => t > cutoff);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(nowMs);
    hits.set(key, recent);
    return true;
  };
}`,
          explain: "A sliding-window log avoids the boundary burst problem of fixed-minute buckets where a user could send 2x requests across a `:59` / `:00` boundary.",
        },
        {
          id: "constant-time-token",
          title: "Compare bearer tokens in constant time",
          task: "Implement `safeEqual(a, b)` using `node:crypto` `timingSafeEqual` (handling different lengths by returning `false` without throwing).",
          check: "test",
          starter: `export function safeEqual(a, b) {
  return false;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { safeEqual } from "./main.js";

test("compares equal and unequal length strings safely", () => {
  assert.equal(safeEqual("tok_123", "tok_123"), true);
  assert.equal(safeEqual("tok_123", "tok_124"), false);
  assert.equal(safeEqual("short", "longer-token"), false);
});`,
          hints: [
            "Import `{ timingSafeEqual } from \"node:crypto\"`.",
            "Convert to `Buffer.from(a)` and `Buffer.from(b)` and check `bufA.length === bufB.length && timingSafeEqual(bufA, bufB)`.",
          ],
          solution: `import { timingSafeEqual } from "node:crypto";

export function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}`,
          explain: "`timingSafeEqual` prevents timing side-channel attacks that could otherwise guess static API tokens byte by byte.",
        },
      ],
      interview: [
        { q: "Why shouldn't you rely solely on `proxy.js` / `middleware.js` for authorization?", a: "Defense in depth: if a route is ever accessed directly or a matcher regex is misconfigured, verifying auth inside the Route Handler / Server Action / DAL ensures data stays protected." },
      ],
    },
  ],
};

export default level;
