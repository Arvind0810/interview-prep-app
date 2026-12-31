// Next.js · Level 4 — Caching, Server Actions & SEO/Metadata. Schema: see src/data/practice/index.js.
const level = {
  id: "nextjs-production",
  title: "Caching, Actions & SEO",
  summary: "Cache-control & tag invalidation, Server Action validation, and generateMetadata / sitemap generation.",
  lessons: [
    {
      id: "caching-and-revalidation",
      title: "Caching, tags & revalidation",
      summary: "Freshness vs cacheability (no-store vs cacheLife/cacheTag) and tag-based invalidation.",
      minutes: 25,
      theory: [
        { type: "p", text: "In Next.js 16, dynamic rendering is the default for requests; you opt specific data or components into caching using `'use cache'` + `cacheLife(...)` + `cacheTag(...)`, or opt out with `connection()` / `cache: 'no-store'` when freshness is critical (like live calculator outputs)." },
        { type: "tip", text: "Tag-based invalidation (`cacheTag('fund:nifty-50')` + `revalidateTag('fund:nifty-50', 'max')` or `updateTag('fund:nifty-50')`) lets you cache expensive pages indefinitely and invalidate only the exact entity that changed." },
      ],
      example: {
        title: "Tag-based cache store with invalidation",
        code: `function createTagCache() {
  const entries = new Map();
  return {
    set(key, value, tags = []) {
      entries.set(key, { value, tags: new Set(tags) });
    },
    get(key) {
      return entries.get(key)?.value ?? null;
    },
    revalidateTag(tag) {
      for (const [k, entry] of entries) {
        if (entry.tags.has(tag)) entries.delete(k);
      }
    },
  };
}

const cache = createTagCache();
cache.set("/funds/a", "Fund A", ["funds", "fund:a"]);
cache.set("/funds/b", "Fund B", ["funds", "fund:b"]);
cache.revalidateTag("fund:a");
console.log(cache.get("/funds/a"), cache.get("/funds/b"));`,
        output: `null Fund B`,
        notes: [
          "Revalidating `fund:a` evicts only `/funds/a`, leaving `/funds/b` warm in cache.",
        ],
      },
      challenges: [
        {
          id: "cache-control-policy",
          title: "Choose Cache-Control per route type",
          task: "Write `cacheHeaderFor(routeType)` returning `\"no-store\"` for `\"calculator\"` or `\"admin\"`, `\"public, max-age=60, stale-while-revalidate=300\"` for `\"marketing\"`, and `\"private, no-cache\"` otherwise.",
          check: "test",
          starter: `export function cacheHeaderFor(routeType) {
  return "no-store";
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { cacheHeaderFor } from "./main.js";

test("applies per-route cache policy", () => {
  assert.equal(cacheHeaderFor("calculator"), "no-store");
  assert.equal(cacheHeaderFor("admin"), "no-store");
  assert.equal(cacheHeaderFor("marketing"), "public, max-age=60, stale-while-revalidate=300");
  assert.equal(cacheHeaderFor("profile"), "private, no-cache");
});`,
          hints: [
            "Check `calculator` / `admin` first, then `marketing`, then the fallback.",
          ],
          solution: `export function cacheHeaderFor(routeType) {
  if (routeType === "calculator" || routeType === "admin") return "no-store";
  if (routeType === "marketing") return "public, max-age=60, stale-while-revalidate=300";
  return "private, no-cache";
}`,
          explain: "A global `no-store` protects dynamic financial calculators from stale numbers, while per-route caching lets marketing pages scale at the CDN.",
        },
        {
          id: "stale-while-revalidate-sim",
          title: "Model stale-while-revalidate",
          task: "Write `decideCache(ageSec, maxAgeSec, swrSec)` returning `\"HIT\"` if `ageSec <= maxAgeSec`, `\"STALE\"` if `ageSec <= maxAgeSec + swrSec`, and `\"MISS\"` otherwise.",
          check: "test",
          starter: `export function decideCache(ageSec, maxAgeSec, swrSec) {
  return "MISS";
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { decideCache } from "./main.js";

test("classifies HIT, STALE, and MISS", () => {
  assert.equal(decideCache(30, 60, 300), "HIT");
  assert.equal(decideCache(120, 60, 300), "STALE");
  assert.equal(decideCache(400, 60, 300), "MISS");
});`,
          hints: [
            "Compare `ageSec <= maxAgeSec` first, then `ageSec <= maxAgeSec + swrSec`.",
          ],
          solution: `export function decideCache(ageSec, maxAgeSec, swrSec) {
  if (ageSec <= maxAgeSec) return "HIT";
  if (ageSec <= maxAgeSec + swrSec) return "STALE";
  return "MISS";
}`,
          explain: "With `stale-while-revalidate`, users get an instant response during the `STALE` window while the cache refreshes asynchronously in the background.",
        },
        {
          id: "tag-fanout-invalidate",
          title: "Invalidate multiple cache tags",
          task: "Write `pruneByTags(entries, tagsToPurge)` where `entries` is `[{ key, tags }]` and `tagsToPurge` is an array of strings. Return the surviving entries.",
          check: "test",
          starter: `export function pruneByTags(entries, tagsToPurge) {
  return entries;
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { pruneByTags } from "./main.js";

test("removes entries matching any purged tag", () => {
  const entries = [
    { key: "/a", tags: ["home", "nav"] },
    { key: "/b", tags: ["blog"] },
    { key: "/c", tags: ["nav", "blog"] },
  ];
  assert.deepEqual(pruneByTags(entries, ["nav"]).map((e) => e.key), ["/b"]);
});`,
          hints: [
            "Create `const purge = new Set(tagsToPurge);`.",
            "Filter `entries.filter((e) => !e.tags.some((t) => purge.has(t)))`.",
          ],
          solution: `export function pruneByTags(entries, tagsToPurge) {
  const purge = new Set(tagsToPurge);
  return entries.filter((e) => !e.tags.some((t) => purge.has(t)));
}`,
          explain: "Using a `Set` makes multi-tag invalidation O(1) per tag check.",
        },
      ],
      interview: [
        { q: "When is `no-store` worth the cost?", a: "When stale data is a correctness bug — such as live financial calculator outputs, account balances, or mutual fund NAVs — where serving cached numbers would mislead the user." },
      ],
    },
    {
      id: "server-actions-and-validation",
      title: "Server Actions & FormData validation",
      summary: "Validating FormData safely, returning structured field errors, and avoiding thrown errors for expected validation failures.",
      minutes: 25,
      theory: [
        { type: "p", text: "A Server Action (`'use server'`) is an async function exposed as an HTTP POST endpoint. Because **anyone** can POST arbitrary payloads to it, treat its arguments like any public API: validate every field, check auth/session inside the action, and return `{ ok: false, errors }` instead of throwing for expected validation errors." },
      ],
      example: {
        title: "Validating FormData in a Server Action",
        code: `async function updateProfileAction(_prevState, formData) {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) {
    return { ok: false, error: "Name must be at least 2 characters" };
  }
  return { ok: true, name };
}

const fd = new FormData();
fd.set("name", "Arvind");
console.log(await updateProfileAction(null, fd));`,
        output: `{ ok: true, name: 'Arvind' }`,
        notes: [
          "Returning `{ ok, error }` works directly with React 19's `useActionState` without triggering an Error Boundary.",
        ],
      },
      challenges: [
        {
          id: "validate-lead-form",
          title: "Validate FormData with field errors",
          task: "Implement `submitLead(formData)` checking `email` (must include `@`) and `amount` (finite number `>= 100`). Return `{ ok: false, errors }` with field keys, or `{ ok: true, data: { email, amount } }`.",
          check: "test",
          starter: `export async function submitLead(formData) {
  return { ok: false, errors: {} };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { submitLead } from "./main.js";

test("returns field errors or parsed data", async () => {
  const bad = new FormData();
  bad.set("email", "nope");
  bad.set("amount", "50");
  assert.deepEqual(await submitLead(bad), {
    ok: false,
    errors: { email: "Invalid email", amount: "Minimum 100" },
  });

  const good = new FormData();
  good.set("email", "a@b.com");
  good.set("amount", "500");
  assert.deepEqual(await submitLead(good), {
    ok: true,
    data: { email: "a@b.com", amount: 500 },
  });
});`,
          hints: [
            "Read `const email = String(formData.get(\"email\") ?? \"\").trim();`.",
            "Read `const amount = Number(formData.get(\"amount\"));`.",
          ],
          solution: `export async function submitLead(formData) {
  const email = String(formData.get("email") ?? "").trim();
  const amount = Number(formData.get("amount"));
  const errors = {};
  if (!email.includes("@")) errors.email = "Invalid email";
  if (!Number.isFinite(amount) || amount < 100) errors.amount = "Minimum 100";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { email, amount } };
}`,
          explain: "Returning structured per-field errors keeps forms accessible and avoids losing user input on validation failure.",
        },
        {
          id: "auth-guard-action",
          title: "Enforce authorization inside a Server Action",
          task: "Implement `deletePostAction(session, postId, posts)` where `posts` is `[{ id, ownerId }]`. Return `{ ok: false, status: 401 }` if `!session`, `404` if post missing, `403` if `post.ownerId !== session.userId`, or `{ ok: true, status: 200 }`.",
          check: "test",
          starter: `export async function deletePostAction(session, postId, posts) {
  return { ok: false, status: 401 };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { deletePostAction } from "./main.js";

test("checks session, existence, and ownership", async () => {
  const posts = [{ id: "p1", ownerId: "u1" }];
  assert.equal((await deletePostAction(null, "p1", posts)).status, 401);
  assert.equal((await deletePostAction({ userId: "u1" }, "missing", posts)).status, 404);
  assert.equal((await deletePostAction({ userId: "u2" }, "p1", posts)).status, 403);
  assert.equal((await deletePostAction({ userId: "u1" }, "p1", posts)).status, 200);
});`,
          hints: [
            "Check `!session` -> `401`, then find post (`404`), then compare `post.ownerId !== session.userId` (`403`).",
          ],
          solution: `export async function deletePostAction(session, postId, posts) {
  if (!session) return { ok: false, status: 401 };
  const post = posts.find((p) => p.id === postId);
  if (!post) return { ok: false, status: 404 };
  if (post.ownerId !== session.userId) return { ok: false, status: 403 };
  return { ok: true, status: 200 };
}`,
          explain: "Server Actions are public HTTP endpoints — always re-check both authentication (`401`) and resource ownership (`403`) inside the action.",
        },
        {
          id: "idempotent-action-key",
          title: "Deduplicate double-submitted actions",
          task: "Implement `createActionDeduper()` returning `runOnce(key, fn)` that caches the result promise per `key` so a double-click with the same `key` only invokes `fn` once.",
          check: "test",
          starter: `export function createActionDeduper() {
  return (key, fn) => fn();
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { createActionDeduper } from "./main.js";

test("runs fn once per idempotency key", async () => {
  const runOnce = createActionDeduper();
  let count = 0;
  const [a, b] = await Promise.all([
    runOnce("k1", async () => ++count),
    runOnce("k1", async () => ++count),
  ]);
  assert.equal(a, 1);
  assert.equal(b, 1);
  assert.equal(count, 1);
});`,
          hints: [
            "Store the *promise* in a `Map` before awaiting it: `if (!seen.has(key)) seen.set(key, fn()); return seen.get(key);`.",
          ],
          solution: `export function createActionDeduper() {
  const seen = new Map();
  return (key, fn) => {
    if (!seen.has(key)) seen.set(key, fn());
    return seen.get(key);
  };
}`,
          explain: "Storing the in-flight promise immediately (before `await`) handles concurrent double-submits safely.",
        },
      ],
      interview: [
        { q: "Why should Server Actions return error objects instead of `throw new Error(...)` for validation?", a: "In production Next.js builds, thrown errors are redacted to generic messages for security and trigger the nearest `error.js` boundary, whereas returned objects flow cleanly into `useActionState`." },
      ],
    },
    {
      id: "metadata-sitemaps-and-seo",
      title: "Metadata, sitemaps & SEO",
      summary: "generateMetadata, canonical URLs, dynamic sitemap.js generation, and robots.js.",
      minutes: 20,
      theory: [
        { type: "p", text: "Next.js App Router lets you export `generateMetadata({ params })` for dynamic `<title>`, `<meta name=\"description\">`, Open Graph tags, and `alternates.canonical`." },
        { type: "p", text: "For large sites, `app/sitemap.js` returns `[{ url, lastModified, changeFrequency, priority }]` and `generateSitemaps()` splits >50,000 URLs into sharded sitemaps automatically." },
      ],
      example: {
        title: "Dynamic generateMetadata with canonical URL",
        code: `async function generateMetadata({ params }) {
  const { slug } = await params;
  return {
    title: \`\${slug} — Funds\`,
    alternates: { canonical: \`https://example.com/funds/\${slug}\` },
  };
}

console.log(await generateMetadata({ params: Promise.resolve({ slug: "nifty-50" }) }));`,
        output: `{
  title: 'nifty-50 — Funds',
  alternates: { canonical: 'https://example.com/funds/nifty-50' }
}`,
        notes: [
          "Always set `alternates.canonical` on pages that also accept query parameters (like `?utm_source=...` or `?tab=...`) so search engines consolidate ranking signals.",
        ],
      },
      challenges: [
        {
          id: "generate-fund-metadata",
          title: "Build generateMetadata with fallback",
          task: "Implement `generateMetadata({ params }, lookup)` that awaits `params.slug`, looks up `lookup(slug)`, returns `{ title: \"Not Found\", robots: { index: false } }` when missing, or `{ title: item.title, description: item.summary, alternates: { canonical: \"https://site.in/funds/\" + slug } }`.",
          check: "test",
          starter: `export async function generateMetadata({ params }, lookup) {
  return { title: "Not Found" };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { generateMetadata } from "./main.js";

test("returns noindex when missing and canonical when found", async () => {
  const lookup = (s) => (s === "gold" ? { title: "Gold ETF", summary: "Track gold" } : null);
  assert.deepEqual(
    await generateMetadata({ params: Promise.resolve({ slug: "missing" }) }, lookup),
    { title: "Not Found", robots: { index: false } }
  );
  assert.deepEqual(
    await generateMetadata({ params: Promise.resolve({ slug: "gold" }) }, lookup),
    {
      title: "Gold ETF",
      description: "Track gold",
      alternates: { canonical: "https://site.in/funds/gold" },
    }
  );
});`,
          hints: [
            "`const { slug } = await params;`",
            "Call `const item = await lookup(slug);` and branch on `!item`.",
          ],
          solution: `export async function generateMetadata({ params }, lookup) {
  const { slug } = await params;
  const item = await lookup(slug);
  if (!item) return { title: "Not Found", robots: { index: false } };
  return {
    title: item.title,
    description: item.summary,
    alternates: { canonical: \`https://site.in/funds/\${slug}\` },
  };
}`,
          explain: "Setting `robots: { index: false }` on missing/soft-404 pages prevents thin error pages from entering search indexes.",
        },
        {
          id: "dynamic-sitemap-entries",
          title: "Generate sitemap entries",
          task: "Implement `buildSitemap(baseUrl, slugs)` returning `[{ url: \`${baseUrl}/${slug}\`, changeFrequency: \"daily\", priority: 0.8 }]` for each non-empty slug.",
          check: "test",
          starter: `export function buildSitemap(baseUrl, slugs) {
  return [];
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { buildSitemap } from "./main.js";

test("builds sitemap objects and skips empty slugs", () => {
  assert.deepEqual(buildSitemap("https://site.in", ["a", "", "b"]), [
    { url: "https://site.in/a", changeFrequency: "daily", priority: 0.8 },
    { url: "https://site.in/b", changeFrequency: "daily", priority: 0.8 },
  ]);
});`,
          hints: [
            "Filter `slugs.filter(Boolean)` and map to the sitemap object shape.",
          ],
          solution: `export function buildSitemap(baseUrl, slugs) {
  return slugs
    .filter(Boolean)
    .map((slug) => ({
      url: \`\${baseUrl}/\${slug}\`,
      changeFrequency: "daily",
      priority: 0.8,
    }));
}`,
          explain: "Next.js serializes the array returned by `sitemap.js` into valid XML `<urlset>` entries automatically.",
        },
        {
          id: "robots-rules",
          title: "Build a robots.js configuration",
          task: "Implement `robots(origin)` returning `{ rules: [{ userAgent: \"*\", allow: \"/\", disallow: [\"/admin/\", \"/api/\"] }], sitemap: \`${origin}/sitemap.xml\` }`.",
          check: "test",
          starter: `export function robots(origin) {
  return { rules: [], sitemap: "" };
}`,
          tests: `import test from "node:test";
import assert from "node:assert/strict";
import { robots } from "./main.js";

test("returns robots config with sitemap", () => {
  assert.deepEqual(robots("https://site.in"), {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] }],
    sitemap: "https://site.in/sitemap.xml",
  });
});`,
          hints: [
            "Return the exact object literal with `origin` interpolated into `sitemap`.",
          ],
          solution: `export function robots(origin) {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] }],
    sitemap: \`\${origin}/sitemap.xml\`,
  };
}`,
          explain: "Disallowing `/admin/` and `/api/` in `robots.js` keeps internal routes out of crawler budgets while pointing crawlers to `sitemap.xml`.",
        },
      ],
      interview: [
        { q: "Does Next.js deduplicate `fetch` calls between `generateMetadata` and `page.js`?", a: "Yes — `fetch` with `GET` and matching options is automatically memoized per request in React/Next.js, so calling the same endpoint in both `generateMetadata` and the Page component only hits the network once." },
      ],
    },
  ],
};

export default level;
