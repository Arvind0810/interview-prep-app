// JavaScript · Level 5 — Node.js. Schema: see src/data/practice/index.js.
// Code runs with plain Node as ES modules (main.js, and main.test.js for check "test").
const level = {
  id: "js-node",
  title: "Node.js",
  summary: "Modules, events, files, streams, HTTP, worker threads and child processes: the Node.js runtime that backend interviews dig into.",
  lessons: [
    {
      id: "modules-esm-cjs",
      title: "Modules: ESM vs CommonJS",
      summary: "How Node decides which module system a file uses, live bindings, caching, circular imports and the interop between the two worlds.",
      minutes: 35,
      theory: [
        {
          type: "p",
          text: "Node has **two module systems**. **CommonJS (CJS)** is the original one: `require()` and `module.exports`, loaded synchronously. **ES modules (ESM)** are the language standard: `import` / `export`, statically analysed and loaded asynchronously. New code should be ESM; most older libraries, and NestJS projects compiled by `tsc` with `module: commonjs`, are still CJS. You need to read and bridge both.",
        },
        {
          type: "code",
          label: "The same module in both systems",
          code: `// ---- CommonJS ----
const fs = require("node:fs");
function add(a, b) { return a + b; }
module.exports = { add };          // or: exports.add = add;

// ---- ESM ----
import fs from "node:fs";
export function add(a, b) { return a + b; }
export default { add };            // one default export, any number of named exports`,
        },
        {
          type: "h",
          text: "How Node decides which system a file uses",
        },
        {
          type: "list",
          items: [
            "`.mjs` is always ESM and `.cjs` is always CJS, whatever the package says.",
            "For `.js`, Node looks at the **nearest `package.json`**: `\"type\": \"module\"` means ESM, `\"type\": \"commonjs\"` (or no `type`) means CJS.",
            "With no `type` at all, Node 22+ sniffs an ambiguous `.js` file: if it uses `import`/`export` syntax it is loaded as ESM. Do not rely on that; set `type` explicitly.",
            "In ESM, relative imports need the **full file extension** (`./util.js`), and a directory import needs its `index.js` spelled out. CJS lets you omit both.",
          ],
        },
        {
          type: "h",
          text: "Live bindings vs copies",
        },
        {
          type: "p",
          text: "An ESM import is a **live, read-only view** of the exporting module's variable. If the exporter reassigns `export let count`, importers see the new value. A CJS `require` hands you the `module.exports` object, so `const { count } = require(...)` **copies** the value at that moment and never updates. Assigning to an imported binding throws a `TypeError`.",
        },
        {
          type: "warn",
          text: "Live bindings are read-only for the importer. `import { count } from \"./counter.js\"; count++` throws `TypeError: Assignment to constant variable`. Export a function (`increment()`) if other modules need to change state.",
        },
        {
          type: "h",
          text: "Caching and circular imports",
        },
        {
          type: "p",
          text: "Every module is evaluated **once** and cached by its resolved URL (ESM) or filename (`require.cache` in CJS). Every importer shares the same instance, which is why a module-level `const db = new Pool()` behaves like a singleton. A query string makes a different URL, so `import(\"./x.js?v=2\")` loads a fresh copy (useful in tests and hot reload, but those copies are never garbage collected).",
        },
        {
          type: "p",
          text: "Two modules that import each other are allowed. The one reached second runs **first**, and it sees the other's exports **before they are initialised**. Function declarations are hoisted, so calling them later works; reading a `const` or `let` at the top level hits the temporal dead zone and throws `ReferenceError`. In CJS you silently get a half-filled `module.exports` instead.",
        },
        {
          type: "tip",
          text: "Fix circular imports by reading the other module's exports **lazily, inside functions**, or by moving the shared piece into a third module. Interviewers like this question because the CJS and ESM failure modes differ.",
        },
        {
          type: "h",
          text: "import.meta, dynamic import and top-level await",
        },
        {
          type: "code",
          label: "Replacements for __dirname and friends",
          code: `// CJS has __filename, __dirname, require, module. ESM has none of them.
import.meta.url        // "file:///app/src/main.js"
import.meta.filename   // "/app/src/main.js"   (Node 20.11+)
import.meta.dirname    // "/app/src"           (Node 20.11+)

import path from "node:path";
const configPath = path.join(import.meta.dirname, "config.json");

// Dynamic import(): works in both systems, returns a promise of the namespace object.
const { default: pino } = await import("pino");   // top-level await is ESM only
const plugin = await import(pathToFileURL(file).href);   // absolute paths need file:// URLs`,
        },
        {
          type: "p",
          text: "`import()` accepts a runtime string, so it is how you do lazy loading and plugin systems. **Top-level `await`** works in ESM and makes the importing modules wait for it, so a slow one delays your whole start-up.",
        },
        {
          type: "h",
          text: "Interop and the exports map",
        },
        {
          type: "list",
          items: [
            "ESM can `import` CJS: `module.exports` becomes the **default** import, and simple `exports.name = ...` patterns are also detected as named imports.",
            "CJS can `require()` ESM only in recent Node versions (22.12+ without a flag, and not for modules with top-level `await`). The portable way is `await import(...)`.",
            "To get `require` inside ESM (for JSON or a CJS-only package) use `createRequire(import.meta.url)` from `node:module`.",
          ],
        },
        {
          type: "code",
          label: "package.json: type, main and the exports map",
          code: `{
  "name": "my-lib",
  "type": "module",
  "exports": {
    ".":        { "import": "./dist/index.js", "require": "./dist/index.cjs" },
    "./utils":  "./dist/utils.js"
  }
}
// "exports" is the package's public API: anything not listed cannot be imported
// (import "my-lib/dist/secret.js" fails with ERR_PACKAGE_PATH_NOT_EXPORTED).`,
        },
      ],
      example: {
        title: "Writing modules to a temp folder and importing them",
        code: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  await fs.writeFile(path.join(dir, "package.json"), '{ "type": "module" }');
  await fs.writeFile(
    path.join(dir, "counter.js"),
    "export let count = 0;\\nexport function inc() { count++; }\\n"
  );
  const url = pathToFileURL(path.join(dir, "counter.js")).href;

  const a = await import(url);
  const b = await import(url);
  console.log("same instance:", a === b);

  console.log("before:", a.count);
  a.inc();
  a.inc();
  console.log("after:", a.count, b.count);

  try {
    a.count = 10;
  } catch (err) {
    console.log("assign:", err.name);
  }

  console.log(path.basename(import.meta.filename), typeof import.meta.dirname);
  console.log(typeof require, typeof __dirname);
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}`,
        notes: [
          "`a === b` is true: the second `import()` returns the cached module namespace, so the module ran once.",
          "`a.count` changes after `a.inc()` because an import is a live binding to the variable, not a copy of its value.",
          "The `package.json` with `\"type\": \"module\"` in the temp folder is what makes `counter.js` ESM.",
        ],
        output: `same instance: true
before: 0
after: 2 2
assign: TypeError
main.js string
undefined undefined`,
      },
      challenges: [
        {
          id: "cjs-interop",
          title: "Load a CommonJS file from ESM",
          task: "The script writes a CommonJS file `legacy.cjs`. In ESM there is no `require`, so (1) print `typeof require`, (2) build a `require` with `createRequire` anchored at `legacyPath` and use it to load the file, (3) load the same file with `import()` and print `ns.default === viaRequire`, and (4) call the named export `ns.add(2, 3)`. Print `viaRequire.add(2, 3)` too, so the expected output has four lines.",
          starter: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  const legacyPath = path.join(dir, "legacy.cjs");
  await fs.writeFile(legacyPath, "exports.add = (a, b) => a + b;\\nexports.name = 'legacy';\\n");

  console.log(typeof require);

  const requireCjs = undefined; // TODO: createRequire anchored at legacyPath
  const viaRequire = requireCjs(legacyPath);
  console.log(viaRequire.add(2, 3));

  const ns = await import(pathToFileURL(legacyPath).href);
  console.log(ns.default === viaRequire);
  console.log(ns.add(2, 3));
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}`,
          solution: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  const legacyPath = path.join(dir, "legacy.cjs");
  await fs.writeFile(legacyPath, "exports.add = (a, b) => a + b;\\nexports.name = 'legacy';\\n");

  console.log(typeof require);

  const requireCjs = createRequire(legacyPath);
  const viaRequire = requireCjs(legacyPath);
  console.log(viaRequire.add(2, 3));

  const ns = await import(pathToFileURL(legacyPath).href);
  console.log(ns.default === viaRequire);
  console.log(ns.add(2, 3));
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}`,
          hints: [
            "`createRequire(filenameOrUrl)` returns a `require` function that resolves paths relative to that file.",
            "`import()` of a CJS file gives a namespace whose `default` is the whole `module.exports` object.",
          ],
          explain: "`createRequire` is the bridge for CJS-only packages and JSON files inside ESM. Both `require` and `import()` share Node's cache for CJS files, so `ns.default` is literally the same object `require` returned. The named export `add` works because Node statically detects `exports.add = ...` assignments when it imports a CJS file.",
          expected: `undefined
5
true
5`,
        },
        {
          id: "module-cache",
          title: "Bypass the module cache",
          task: "`counter.js` keeps state in a module-level `n`. The first two `import()` calls return the same instance, so after one `bump()` both see `n === 1`. Make `fresh` a **new instance** with its own `n` of 0 without touching the file on disk. Expected output: `true`, `1`, `0`.",
          starter: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  await fs.writeFile(path.join(dir, "package.json"), '{ "type": "module" }');
  await fs.writeFile(path.join(dir, "counter.js"), "export let n = 0;\\nexport const bump = () => ++n;\\n");
  const url = pathToFileURL(path.join(dir, "counter.js")).href;

  const first = await import(url);
  const second = await import(url);
  first.bump();
  console.log(first === second);
  console.log(second.n);

  const fresh = await import(url); // TODO: this must be a separate instance
  console.log(fresh.n);
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}`,
          solution: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  await fs.writeFile(path.join(dir, "package.json"), '{ "type": "module" }');
  await fs.writeFile(path.join(dir, "counter.js"), "export let n = 0;\\nexport const bump = () => ++n;\\n");
  const url = pathToFileURL(path.join(dir, "counter.js")).href;

  const first = await import(url);
  const second = await import(url);
  first.bump();
  console.log(first === second);
  console.log(second.n);

  const fresh = await import(url + "?fresh=1");
  console.log(fresh.n);
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}`,
          hints: [
            "The ESM cache key is the full URL, query string included.",
            "Append something to the URL, such as `?fresh=1`.",
          ],
          explain: "Because the cache is keyed by URL, a different query string loads and evaluates the file again, giving separate module state. Test runners and dev servers use this for hot reloading. The cost is a leak: ESM has no `require.cache`-style eviction, so every distinct URL stays in memory until the process ends. In CJS you would `delete require.cache[require.resolve(file)]`.",
          expected: `true
1
0`,
        },
        {
          id: "circular-import",
          title: "Break a circular import",
          task: "`a.js` and `b.js` import each other. Importing `a.js` first makes `b.js` run before `a.js` has initialised `aName`, and the script prints `failed: ReferenceError`. Change **only the `b.js` source** (the `label` export) so the import works and `chain()` prints `B(A) <- A`. `a.js` calls `label()` as a function.",
          starter: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const files = {
  "package.json": '{ "type": "module" }',
  "a.js": [
    'import { label } from "./b.js";',
    'export const aName = "A";',
    'export function chain() { return label() + " <- " + aName; }',
  ].join("\\n"),
  // TODO: b.js reads aName while a.js is still being set up. Make it lazy.
  "b.js": [
    'import { aName } from "./a.js";',
    'export const label = "B(" + aName + ")";',
  ].join("\\n"),
};

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  for (const [name, source] of Object.entries(files)) {
    await fs.writeFile(path.join(dir, name), source);
  }
  try {
    const a = await import(pathToFileURL(path.join(dir, "a.js")).href);
    console.log(a.chain());
  } catch (err) {
    console.log("failed:", err.name);
  }
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}`,
          solution: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const files = {
  "package.json": '{ "type": "module" }',
  "a.js": [
    'import { label } from "./b.js";',
    'export const aName = "A";',
    'export function chain() { return label() + " <- " + aName; }',
  ].join("\\n"),
  "b.js": [
    'import { aName } from "./a.js";',
    'export function label() { return "B(" + aName + ")"; }',
  ].join("\\n"),
};

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  for (const [name, source] of Object.entries(files)) {
    await fs.writeFile(path.join(dir, name), source);
  }
  try {
    const a = await import(pathToFileURL(path.join(dir, "a.js")).href);
    console.log(a.chain());
  } catch (err) {
    console.log("failed:", err.name);
  }
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}`,
          hints: [
            "Evaluation order: `a.js` starts, sees `import ... from \"./b.js\"`, and runs `b.js` first. At that moment `aName` is still in its temporal dead zone.",
            "A top-level `const label = \"B(\" + aName + \")\"` reads `aName` immediately. Wrap that read in a function so it happens at call time.",
          ],
          explain: "The cycle itself is legal; the problem is touching `aName` during module evaluation. By the time `chain()` is called, both modules have finished evaluating and the live binding to `aName` holds \"A\". The robust fixes are lazy access like this, or extracting the shared dependency into a third module so the cycle disappears. In CommonJS the same bug is quieter: `require(\"./a\")` returns the half-built `module.exports`, so you get `undefined` instead of an error.",
          expected: `B(A) <- A`,
        },
        {
          id: "plugin-loader",
          title: "A plugin loader that accepts CJS and ESM",
          task: "Export `loadPlugins(dir)`. It reads the directory, considers only `.js`, `.mjs` and `.cjs` files in **alphabetical order**, loads each with `import()`, and returns an array of `{ name, run }` for every module that exposes a string `name` and a function `run`. A plugin can be `export default { name, run }`, `module.exports = { name, run }`, or plain named exports (`export const name`, `export function run`). Modules that don't fit are skipped. Make the tests pass.",
          check: "test",
          starter: `import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function loadPlugins(dir) {
  // TODO: list files, import() each by file URL, keep valid plugins
  return [];
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadPlugins } from "./main.js";

async function withPlugins(files, fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "plugins-"));
  try {
    for (const [name, source] of Object.entries(files)) {
      await fs.writeFile(path.join(dir, name), source);
    }
    await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test("loads ESM default exports and CJS module.exports, sorted by file name", async () => {
  await withPlugins({
    "b-esm.mjs": 'export default { name: "esm", run: () => "from esm" };',
    "a-cjs.cjs": 'module.exports = { name: "cjs", run: () => "from cjs" };',
  }, async (dir) => {
    const plugins = await loadPlugins(dir);
    assert.deepEqual(plugins.map((p) => p.name), ["cjs", "esm"]);
    assert.equal(plugins[0].run(), "from cjs");
    assert.equal(plugins[1].run(), "from esm");
  });
});

test("accepts plain named exports", async () => {
  await withPlugins({
    "named.mjs": 'export const name = "named"; export function run() { return 42; }',
  }, async (dir) => {
    const [plugin] = await loadPlugins(dir);
    assert.equal(plugin.name, "named");
    assert.equal(plugin.run(), 42);
  });
});

test("skips other file types and modules that are not plugins", async () => {
  await withPlugins({
    "readme.txt": "not code",
    "notes.json": "{}",
    "no-run.mjs": 'export default { name: "broken" };',
    "no-name.cjs": "module.exports = { run() {} };",
    "ok.mjs": 'export default { name: "ok", run() {} };',
  }, async (dir) => {
    const plugins = await loadPlugins(dir);
    assert.deepEqual(plugins.map((p) => p.name), ["ok"]);
  });
});

test("an empty folder gives an empty list", async () => {
  await withPlugins({}, async (dir) => {
    assert.deepEqual(await loadPlugins(dir), []);
  });
});`,
          solution: `import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const EXTENSIONS = new Set([".js", ".mjs", ".cjs"]);

export async function loadPlugins(dir) {
  const files = (await fs.readdir(dir))
    .filter((file) => EXTENSIONS.has(path.extname(file)))
    .sort();

  const plugins = [];
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(dir, file)).href);
    const candidate = mod.default ?? mod;
    if (typeof candidate.name === "string" && typeof candidate.run === "function") {
      plugins.push({ name: candidate.name, run: candidate.run });
    }
  }
  return plugins;
}`,
          hints: [
            "`import()` needs a URL, not a bare absolute path: wrap the path with `pathToFileURL(...).href`.",
            "A CJS file's `module.exports` arrives as `mod.default`. Named ESM exports live on the namespace itself, so check `mod.default ?? mod`.",
            "`fs.readdir` does not promise an order. Call `.sort()` on the names before loading.",
          ],
          explain: "Everything interesting is in the interop rules: `import()` works for both module systems, `.default` unwraps CJS `module.exports`, and falling back to the namespace covers named exports. Loading sequentially keeps the order deterministic; `Promise.all` would also work if you sort afterwards. A real loader would also catch and report an import that throws instead of failing the whole start-up.",
        },
      ],
      interview: [
        {
          q: "What are the main differences between CommonJS and ES modules in Node?",
          a: "CJS uses `require`/`module.exports`, loads synchronously and exports a copied object. ESM uses `import`/`export`, is statically analysable (so tree-shaking works), loads asynchronously, exports live bindings, supports top-level `await`, runs in strict mode and has no `__dirname`/`require` (use `import.meta`). Node picks the system from the file extension or the nearest `package.json` `type`.",
        },
        {
          q: "Why is `__dirname` undefined in my ESM file, and what do you use instead?",
          a: "`__dirname`, `__filename`, `require` and `module` are injected by the CJS wrapper function, and ESM files are not wrapped. Use `import.meta.dirname` / `import.meta.filename` (Node 20.11+) or `fileURLToPath(import.meta.url)`, and `createRequire(import.meta.url)` when you need `require`.",
        },
        {
          q: "A NestJS (CommonJS) service needs an ESM-only package. What are the options?",
          a: "Use a dynamic `await import(\"pkg\")` (TypeScript with `module: commonjs` rewrites it to `require`, so you need `module: node16`/`nodenext` or an `eval`-style import wrapper), pin an older CJS version of the package, or migrate the service to ESM. Node 22.12+ can also `require()` an ESM package that has no top-level `await`.",
        },
      ],
    },
    {
      id: "event-emitter",
      title: "EventEmitter",
      summary: "Node's publish/subscribe primitive: ordering, the special error event, once, leak warnings and building a safe wrapper.",
      minutes: 30,
      theory: [
        {
          type: "p",
          text: "`EventEmitter` from `node:events` is Node's observer pattern, and a large part of the runtime is built on it: `http.Server`, streams, `process`, child processes and sockets all extend it. You register listeners with `on(event, fn)` and call them with `emit(event, ...args)`. An event name can be any string or symbol.",
        },
        {
          type: "code",
          label: "Cheat sheet",
          code: `import { EventEmitter, once } from "node:events";

const bus = new EventEmitter();
bus.on("order", (id) => {});              // add a listener (alias: addListener)
bus.once("order", (id) => {});            // runs at most one time, then removes itself
bus.prependListener("order", fn);         // runs before the others
bus.off("order", fn);                     // remove (alias: removeListener); needs the same function reference
bus.removeAllListeners("order");
bus.emit("order", 42);                    // returns true if at least one listener ran
bus.listenerCount("order");               // how many are registered
const [id] = await once(bus, "order");    // promise of the argument array of the next event`,
        },
        {
          type: "h",
          text: "Emit is synchronous",
        },
        {
          type: "list",
          items: [
            "`emit` calls every listener **immediately and in registration order**, on the caller's stack, and returns only when they have all finished.",
            "If a listener throws, the exception propagates out of `emit` and the remaining listeners do not run.",
            "`async` listeners return a promise that `emit` ignores: it does not wait for them, and a rejection becomes an unhandled rejection unless you handle it.",
            "A listener that needs to be deferred has to do that itself (`setImmediate`, `queueMicrotask`).",
          ],
        },
        {
          type: "warn",
          text: "The event named `\"error\"` is special. If you emit `\"error\"` and **no listener is registered**, Node throws the error instead (or an `ERR_UNHANDLED_ERROR` wrapper if it is not an `Error`). In a stream or socket callback that becomes an uncaught exception that crashes the process. Always attach an `error` listener to anything that can fail.",
        },
        {
          type: "h",
          text: "Waiting for an event",
        },
        {
          type: "p",
          text: "`events.once(emitter, name)` returns a promise that resolves with the **array** of the event's arguments. If the emitter emits `\"error\"` first, the promise rejects with it, and the helper cleans up both listeners. It accepts `{ signal }`, so a timeout is `once(emitter, \"ready\", { signal: AbortSignal.timeout(5000) })`. For repeated events, `for await (const [x] of on(emitter, \"data\"))` turns them into an async iterator.",
        },
        {
          type: "code",
          label: "captureRejections and listener errors",
          code: `// Without it, a rejected async listener is an unhandled rejection (and crashes Node 15+).
const bus = new EventEmitter({ captureRejections: true });
bus.on("job", async () => { throw new Error("async failure"); });
bus.on("error", (err) => console.log("caught:", err.message));   // rejection is routed here
bus.emit("job");`,
        },
        {
          type: "h",
          text: "The leak warning",
        },
        {
          type: "p",
          text: "Adding more than **10 listeners for one event** prints `MaxListenersExceededWarning: Possible EventEmitter memory leak detected`. It is a warning, not an error, and it almost always means code adds a listener per request or per retry without removing it (`bus.on` inside a request handler, never `off`). Fix the leak, rather than calling `setMaxListeners(0)`, unless you really do have many subscribers.",
        },
        {
          type: "tip",
          text: "Prefer `once()` or an explicit `off()` in a `finally` for per-operation listeners, and check `emitter.listenerCount(name)` in tests to prove nothing is left behind.",
        },
        {
          type: "h",
          text: "Wrapping it, and EventEmitter vs EventTarget",
        },
        {
          type: "code",
          label: "A typed wrapper (TypeScript sketch)",
          code: `type Events = { created: [id: string]; deleted: [id: string, reason: string] };

class TypedEmitter<E extends Record<string, unknown[]>> {
  private inner = new EventEmitter();
  on<K extends keyof E & string>(event: K, fn: (...args: E[K]) => void) {
    this.inner.on(event, fn as (...a: unknown[]) => void);
    return () => this.inner.off(event, fn as (...a: unknown[]) => void);   // returns unsubscribe
  }
  emit<K extends keyof E & string>(event: K, ...args: E[K]) { return this.inner.emit(event, ...args); }
}
// Prefer composition over "extends EventEmitter": you control the public surface.`,
        },
        {
          type: "list",
          items: [
            "`EventTarget` / `Event` is the browser-compatible API (`addEventListener`, `dispatchEvent`). Node supports it and uses it for `AbortSignal`. Listeners receive one `Event` object, it has no special `error` behaviour and no leak counter.",
            "`EventEmitter` is Node-specific: arbitrary arguments, `once`, `prependListener`, the `error` rule, and `listenerCount`.",
            "In NestJS the `@nestjs/event-emitter` module (`@OnEvent`) is a thin layer over EventEmitter2, a cousin of this class with wildcards and async support.",
          ],
        },
      ],
      example: {
        title: "Order, once, the error rule and events.once",
        code: `import { EventEmitter, once } from "node:events";

const bus = new EventEmitter();
bus.on("greet", (name) => console.log("hello " + name));
bus.once("greet", (name) => console.log("first time only: " + name));
bus.prependListener("greet", () => console.log("prepended"));

console.log(bus.emit("greet", "Ada"));
console.log(bus.emit("greet", "Linus"));
console.log(bus.emit("nobody-listens"));
console.log(bus.listenerCount("greet"));

try {
  bus.emit("error", new Error("boom"));
} catch (err) {
  console.log("thrown:", err.message);
}
bus.on("error", (err) => console.log("handled:", err.message));
bus.emit("error", new Error("boom again"));

setImmediate(() => bus.emit("ready", 1, "two"));
const args = await once(bus, "ready");
console.log(JSON.stringify(args));

bus.on("sync", () => console.log("listener ran"));
console.log("before emit");
bus.emit("sync");
console.log("after emit");`,
        notes: [
          "`emit` returns `true` when something listened, which is why `\"nobody-listens\"` prints `false`.",
          "The `once` listener is already gone for the second `emit`, so `listenerCount` is 2 at the end.",
          "\"listener ran\" prints between the two markers: listeners run synchronously inside `emit`.",
        ],
        output: `prepended
hello Ada
first time only: Ada
true
prepended
hello Linus
true
false
2
thrown: boom
handled: boom again
[1,"two"]
before emit
listener ran
after emit`,
      },
      challenges: [
        {
          id: "listener-order",
          title: "Control the listener order",
          task: "One `ping` event, three listeners, two emits. The output must be `first`, `second`, `once` for the first emit and only `first`, `second` for the second. Fix how the listeners are registered; don't change what they print.",
          starter: `import { EventEmitter } from "node:events";

const emitter = new EventEmitter();
emitter.on("ping", () => console.log("second"));
emitter.on("ping", () => console.log("first"));  // TODO: must run before "second"
emitter.on("ping", () => console.log("once"));   // TODO: must run on the first emit only

emitter.emit("ping");
emitter.emit("ping");`,
          solution: `import { EventEmitter } from "node:events";

const emitter = new EventEmitter();
emitter.on("ping", () => console.log("second"));
emitter.prependListener("ping", () => console.log("first"));
emitter.once("ping", () => console.log("once"));

emitter.emit("ping");
emitter.emit("ping");`,
          hints: [
            "`prependListener` puts a listener at the front of the queue.",
            "`once` registers a listener that removes itself after its first call. It keeps its place behind \"second\".",
          ],
          explain: "Listeners run in the order they sit in the internal array: `on` appends, `prependListener` inserts at the front. `once` wraps your function in one that calls `off` before running it. That is why a `once` listener cannot be removed with `off(name, originalFn)` after the fact unless you pass the original (Node handles that case through `.listener`).",
          expected: `first
second
once
first
second`,
        },
        {
          id: "error-event",
          title: "Survive the error event",
          task: "A `Job` emits `done` on success, or `error` on failure, then always `finished`. Right now the failing job emits `error` with no listener, so Node throws and the process dies. Add the missing listener inside `watch` so the output is `failed: disk full`, `finished`, `done: ok`, `finished`.",
          starter: `import { EventEmitter } from "node:events";

class Job extends EventEmitter {
  constructor(shouldFail) {
    super();
    this.shouldFail = shouldFail;
  }
  run() {
    setImmediate(() => {
      if (this.shouldFail) this.emit("error", new Error("disk full"));
      else this.emit("done", "ok");
      this.emit("finished");
    });
  }
}

function watch(job) {
  job.on("done", (result) => console.log("done: " + result));
  job.on("finished", () => console.log("finished"));
  // TODO: "error" has no listener
}

const failing = new Job(true);
const working = new Job(false);
watch(failing);
watch(working);
failing.run();
working.run();`,
          solution: `import { EventEmitter } from "node:events";

class Job extends EventEmitter {
  constructor(shouldFail) {
    super();
    this.shouldFail = shouldFail;
  }
  run() {
    setImmediate(() => {
      if (this.shouldFail) this.emit("error", new Error("disk full"));
      else this.emit("done", "ok");
      this.emit("finished");
    });
  }
}

function watch(job) {
  job.on("done", (result) => console.log("done: " + result));
  job.on("finished", () => console.log("finished"));
  job.on("error", (err) => console.log("failed: " + err.message));
}

const failing = new Job(true);
const working = new Job(false);
watch(failing);
watch(working);
failing.run();
working.run();`,
          hints: [
            "Run the starter and read the stack trace: it is thrown from `emit(\"error\")`.",
            "Register `job.on(\"error\", ...)` next to the other listeners.",
          ],
          explain: "With a listener present, `emit(\"error\")` is an ordinary call and the code after it (`finished`) still runs. Without one, `emit` throws, and because it happens in a `setImmediate` callback nobody can catch it, so the process crashes. This is the same reason an unhandled `error` on a stream or a socket takes a server down: attach the listener where you create the object.",
          expected: `failed: disk full
finished
done: ok
finished`,
        },
        {
          id: "typed-emitter",
          title: "A safe emitter wrapper",
          task: "Export `class TypedEmitter` built by composition (hold a private `EventEmitter`, don't extend it). `new TypedEmitter([\"created\", \"deleted\"])` only knows those events. `on(event, fn)` and `once(event, fn)` return an **unsubscribe function**; `emit(event, ...args)` returns whether a listener ran; `listenerCount(event)` reports the count. Using an unknown event name in `on`, `once` or `emit` throws `TypeError` with the message `Unknown event: <name>`.",
          check: "test",
          starter: `import { EventEmitter } from "node:events";

export class TypedEmitter {
  constructor(events) {
    // TODO
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { TypedEmitter } from "./main.js";

const make = () => new TypedEmitter(["created", "deleted"]);

test("on registers a listener and passes arguments through", () => {
  const bus = make();
  const seen = [];
  bus.on("deleted", (id, reason) => seen.push([id, reason]));
  assert.equal(bus.emit("deleted", 7, "expired"), true);
  assert.deepEqual(seen, [[7, "expired"]]);
});

test("emit returns false when nobody listens", () => {
  assert.equal(make().emit("created", 1), false);
});

test("on returns an unsubscribe function", () => {
  const bus = make();
  let calls = 0;
  const unsubscribe = bus.on("created", () => calls++);
  bus.emit("created");
  unsubscribe();
  bus.emit("created");
  assert.equal(calls, 1);
  assert.equal(bus.listenerCount("created"), 0);
});

test("once runs a single time and can be cancelled early", () => {
  const bus = make();
  let calls = 0;
  bus.once("created", () => calls++);
  bus.emit("created");
  bus.emit("created");
  assert.equal(calls, 1);

  const cancel = bus.once("deleted", () => calls++);
  cancel();
  bus.emit("deleted");
  assert.equal(calls, 1);
  assert.equal(bus.listenerCount("deleted"), 0);
});

test("unknown events are rejected everywhere", () => {
  const bus = make();
  for (const action of [() => bus.on("nope", () => {}), () => bus.once("nope", () => {}), () => bus.emit("nope")]) {
    assert.throws(action, { name: "TypeError", message: "Unknown event: nope" });
  }
});`,
          solution: `import { EventEmitter } from "node:events";

export class TypedEmitter {
  #emitter = new EventEmitter();
  #known;

  constructor(events) {
    this.#known = new Set(events);
  }

  #check(event) {
    if (!this.#known.has(event)) throw new TypeError("Unknown event: " + event);
  }

  on(event, listener) {
    this.#check(event);
    this.#emitter.on(event, listener);
    return () => this.#emitter.off(event, listener);
  }

  once(event, listener) {
    this.#check(event);
    this.#emitter.once(event, listener);
    return () => this.#emitter.off(event, listener);
  }

  emit(event, ...args) {
    this.#check(event);
    return this.#emitter.emit(event, ...args);
  }

  listenerCount(event) {
    this.#check(event);
    return this.#emitter.listenerCount(event);
  }
}`,
          hints: [
            "Keep a `Set` of allowed names and a private method that throws when an event isn't in it.",
            "`emitter.off(event, listener)` is the unsubscribe; return it wrapped in an arrow function.",
            "`off` also removes a `once` listener when you pass the original function, so `once` can return the same kind of unsubscribe.",
          ],
          explain: "Composition keeps `removeAllListeners`, `setMaxListeners` and the other methods off the public surface, and validating names catches typos like `\"creaetd\"` that would otherwise be silent no-ops. Returning an unsubscribe closure is the pattern RxJS, Redux and most UI libraries use because you cannot get the function reference wrong. In TypeScript you would add the event map generics shown in the theory.",
        },
        {
          id: "wait-for-event",
          title: "waitFor: an event with a timeout and no leaks",
          task: "Export `async waitFor(emitter, event, { timeout })`. It resolves with the **array of arguments** of the next `event`. It rejects with `Error(\"timeout waiting for <event>\")` after `timeout` ms, and rejects with the error if the emitter emits `\"error\"` first. In every case, **no listeners may remain** on the emitter for `event` or `\"error\"`.",
          check: "test",
          starter: `import { once } from "node:events";

export async function waitFor(emitter, event, { timeout }) {
  // TODO
  return [];
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { waitFor } from "./main.js";

const noListeners = (emitter, event) => {
  assert.equal(emitter.listenerCount(event), 0, "listeners left for " + event);
  assert.equal(emitter.listenerCount("error"), 0, "listeners left for error");
};

test("resolves with the event arguments", async () => {
  const emitter = new EventEmitter();
  setImmediate(() => emitter.emit("data", 1, "x"));
  assert.deepEqual(await waitFor(emitter, "data", { timeout: 1000 }), [1, "x"]);
  noListeners(emitter, "data");
});

test("rejects after the timeout", async () => {
  const emitter = new EventEmitter();
  await assert.rejects(waitFor(emitter, "ready", { timeout: 20 }), { message: "timeout waiting for ready" });
  noListeners(emitter, "ready");
});

test("rejects with the error when the emitter fails first", async () => {
  const emitter = new EventEmitter();
  setImmediate(() => emitter.emit("error", new Error("bad socket")));
  await assert.rejects(waitFor(emitter, "ready", { timeout: 1000 }), { message: "bad socket" });
  noListeners(emitter, "ready");
});

test("ignores events that fire after it settled", async () => {
  const emitter = new EventEmitter();
  setImmediate(() => emitter.emit("data", "once"));
  await waitFor(emitter, "data", { timeout: 1000 });
  assert.equal(emitter.emit("data", "again"), false);
});`,
          solution: `import { once } from "node:events";

export async function waitFor(emitter, event, { timeout }) {
  try {
    return await once(emitter, event, { signal: AbortSignal.timeout(timeout) });
  } catch (err) {
    if (err.name === "AbortError") throw new Error("timeout waiting for " + event);
    throw err;
  }
}`,
          hints: [
            "`events.once(emitter, event)` already resolves with the argument array and rejects on `\"error\"`, cleaning up after itself.",
            "Pass `{ signal: AbortSignal.timeout(ms) }` to `once` to add the timeout; when it fires, `once` rejects with an `AbortError`.",
            "Catch the `AbortError` and throw your own `Error` with the required message; re-throw anything else.",
          ],
          explain: "Hand-rolling this with `new Promise` needs a timer, two listeners and careful cleanup on all three exits, and forgetting one is exactly how listener leaks happen. `events.once` with an `AbortSignal` does the bookkeeping for you. Wrapping the `AbortError` gives callers a message they can act on, and keeps the abort mechanism an implementation detail.",
        },
      ],
      interview: [
        {
          q: "What happens when an EventEmitter emits \"error\" and nobody is listening?",
          a: "`emit` throws the error synchronously (an `ERR_UNHANDLED_ERROR` wrapper if the value isn't an `Error`). When that happens inside an async callback it becomes an uncaught exception and, by default, kills the process. That is why you must attach `error` listeners on streams, sockets, servers and child processes.",
        },
        {
          q: "Are EventEmitter listeners synchronous? How does that affect async listeners?",
          a: "Yes: `emit` runs listeners immediately, in order, and returns after they finish. It ignores promises returned by `async` listeners, so a rejection is unhandled unless you catch it inside the listener or create the emitter with `captureRejections: true`. If callers need to await the work, expose a method that returns a promise rather than relying on events.",
        },
        {
          q: "How would you find and fix a MaxListenersExceededWarning?",
          a: "The warning names the event and emitter. Look for code that calls `on` per request, retry or iteration without removing it, such as adding a `close` listener on a shared connection inside a handler. Replace it with `once`, remove it with `off` in a `finally`, or restructure to one shared listener. Raising the limit with `setMaxListeners` only hides a leak.",
        },
      ],
    },
    {
      id: "fs-path",
      title: "Files & paths",
      summary: "node:fs/promises and node:path: reading, writing, walking directories, and the path-traversal and atomic-write patterns that matter in production.",
      minutes: 35,
      theory: [
        {
          type: "p",
          text: "Node ships the file system API in three flavours: callbacks (`fs.readFile(path, cb)`), synchronous (`fs.readFileSync`) and promises (`node:fs/promises`). **Use the promise API** in application code. The sync versions block the event loop, so they are only acceptable at start-up (loading config) or in CLI scripts.",
        },
        {
          type: "code",
          label: "node:fs/promises cheat sheet",
          code: `import fs from "node:fs/promises";

const text  = await fs.readFile("a.txt", "utf8");        // without an encoding you get a Buffer
await fs.writeFile("a.txt", "hello");                    // create or truncate
await fs.appendFile("a.log", "line\\n");
await fs.mkdir("a/b/c", { recursive: true });            // like mkdir -p, no error if it exists
const names = await fs.readdir("a");                     // string[] in no guaranteed order
const dirents = await fs.readdir("a", { withFileTypes: true });   // Dirent: name, isFile(), isDirectory()
const info  = await fs.stat("a.txt");                    // size, mtime, isFile(), isDirectory()
await fs.rename("a.txt", "b.txt");                       // atomic within one filesystem
await fs.rm("a", { recursive: true, force: true });      // rm -rf; force ignores "not found"
await fs.copyFile("b.txt", "c.txt");
await fs.access("a.txt");                                // rejects if missing (avoid check-then-act)`,
        },
        {
          type: "h",
          text: "Errors are codes",
        },
        {
          type: "p",
          text: "Failed calls reject with an `Error` carrying `err.code`: `ENOENT` (no such file), `EEXIST`, `EACCES`/`EPERM` (permissions), `ENOTDIR`, `EISDIR`, `ENOTEMPTY`, `EMFILE` (too many open files). Branch on the code, never on the message.",
        },
        {
          type: "tip",
          text: "Don't test with `access` or `exists` and then act: the file can change in between (a race known as TOCTOU). Just attempt the operation and handle `ENOENT`. For \"create only if absent\" use the `wx` flag: `fs.writeFile(p, data, { flag: \"wx\" })` fails with `EEXIST` atomically.",
        },
        {
          type: "h",
          text: "The path module",
        },
        {
          type: "code",
          label: "join, resolve, relative",
          code: `import path from "node:path";

path.join("/srv", "app", "..", "data", "x.txt");   // "/srv/data/x.txt"  joins and normalises
path.resolve("/srv/app", "../logs");               // "/srv/logs"        like cd: always absolute
path.resolve("logs");                               // process.cwd() + "/logs"
path.resolve("/srv/app", "/etc", "hosts");         // "/etc/hosts"       an absolute segment resets the path
path.basename("/a/b/report.pdf");                   // "report.pdf"
path.basename("/a/b/report.pdf", ".pdf");           // "report"
path.extname("archive.tar.gz");                     // ".gz"              only the last dot
path.dirname("/a/b/c.txt");                         // "/a/b"
path.relative("/a/b", "/a/c/d");                    // "../c/d"
path.parse("/a/b/c.txt");                           // { root, dir, base, ext, name }
path.sep;                                           // "/" on Linux and macOS, "\\\\" on Windows`,
        },
        {
          type: "list",
          items: [
            "Never build paths with string concatenation (`dir + \"/\" + name`); use `join` or `resolve`.",
            "`join` is plain string joining plus normalisation. `resolve` works right to left until it has an absolute path, then falls back to the current working directory.",
            "A relative path such as `\"data/x.txt\"` is relative to `process.cwd()`, not to the script. Anchor files to the script with `import.meta.dirname`.",
          ],
        },
        {
          type: "h",
          text: "Path traversal",
        },
        {
          type: "warn",
          text: "If a user-supplied name reaches the file system (`GET /files/:name`), `../../etc/passwd` walks out of your folder. **Resolve first, then check containment.** A bare `startsWith(root)` is not enough: `/srv/files-evil` starts with `/srv/files`. Compare against `root + path.sep`, or use `path.relative(root, target)` and reject results that start with `..` or are absolute.",
        },
        {
          type: "code",
          label: "Containment check",
          code: `const base = path.resolve(root);
const target = path.resolve(base, userInput);          // "/etc/passwd" and "../x" both resolve outside
if (target !== base && !target.startsWith(base + path.sep)) throw new Error("path traversal");`,
        },
        {
          type: "h",
          text: "Atomic writes",
        },
        {
          type: "p",
          text: "`writeFile` truncates the file and then writes, so a crash or a concurrent reader in the middle sees an empty or half-written file. The safe pattern is **write to a temporary file in the same directory, then `rename` it over the target**. A rename within one filesystem is atomic: readers see the old content or the new content, never a mixture. Put the temp file in the **same directory**, because renames across devices fail with `EXDEV`.",
        },
        {
          type: "h",
          text: "Walking and watching",
        },
        {
          type: "list",
          items: [
            "`readdir(dir, { withFileTypes: true })` gives `Dirent`s, so you can tell files from directories without a `stat` per entry.",
            "`readdir(dir, { recursive: true })` (Node 20+) returns every path below `dir` as relative strings, with no way to prune a folder such as `node_modules`; write a recursive generator when you need control.",
            "`fs.watch` / `fs.watchFile` report changes, but events are platform dependent (duplicates, renames reported as two events, no recursion on some Linux setups). Production tools use `chokidar` or the OS-level watcher and debounce the events. We only cover it in theory here.",
          ],
        },
      ],
      example: {
        title: "A tour of fs and path in a scratch folder",
        code: `import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = await fs.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  const nested = path.join(root, "logs", "2024", "01");
  await fs.mkdir(nested, { recursive: true });

  const file = path.join(nested, "app.log");
  await fs.writeFile(file, "started\\n");
  await fs.appendFile(file, "ready\\n");
  console.log(JSON.stringify(await fs.readFile(file, "utf8")));

  const info = await fs.stat(file);
  console.log(info.isFile(), info.isDirectory(), info.size);

  await fs.writeFile(path.join(root, "logs", "notes.txt"), "hi");
  const entries = await fs.readdir(path.join(root, "logs"), { withFileTypes: true });
  console.log(entries.map((e) => e.name + (e.isDirectory() ? "/" : "")).sort().join(" "));

  console.log(path.relative(root, file).split(path.sep).join("/"));
  console.log(path.basename(file), path.extname(file), path.basename(file, ".log"), path.basename(path.dirname(file)));

  try {
    await fs.readFile(path.join(root, "missing.txt"));
  } catch (err) {
    console.log(err.code, err.syscall);
  }

  await fs.rm(path.join(root, "logs"), { recursive: true });
  console.log((await fs.readdir(root)).length);
} finally {
  await fs.rm(root, { recursive: true, force: true });
}`,
        notes: [
          "`mkdtemp` appends random characters to the prefix, so the script prints only relative or derived values, never the folder name.",
          "`appendFile` adds to the end; `size` is 14 bytes: `started\\n` is 8 and `ready\\n` is 6.",
          "Failing calls reject with `code: \"ENOENT\"` and the failing `syscall` (`open` here).",
        ],
        output: `"started\\nready\\n"
true false 14
2024/ notes.txt
logs/2024/01/app.log
app.log .log app 01
ENOENT open
0`,
      },
      challenges: [
        {
          id: "path-quiz",
          title: "The path functions",
          task: "Fill in each entry of `results` with the right `path` call for `file`, so the loop prints the expected lines. These assume a POSIX system (Linux or macOS).",
          starter: `import path from "node:path";

const file = "/srv/app/uploads/report.final.pdf";

const results = {
  baseName: null,      // report.final.pdf
  extension: null,     // .pdf
  nameOnly: null,      // report.final
  folder: null,        // /srv/app/uploads
  joined: null,        // /srv/data/x.txt, from "/srv", "app", "..", "data", "./x.txt"
  resolved: null,      // from "/srv/app", "../logs", "a.log"
  reset: null,         // from "/srv/app", "/etc", "hosts"
  relative: null,      // from "/srv/app/uploads" to "/srv/app/logs/a.log"
  parsed: null,        // JSON.stringify(path.parse(file))
};

for (const [key, value] of Object.entries(results)) {
  console.log(key + ": " + value);
}`,
          solution: `import path from "node:path";

const file = "/srv/app/uploads/report.final.pdf";

const results = {
  baseName: path.basename(file),
  extension: path.extname(file),
  nameOnly: path.basename(file, path.extname(file)),
  folder: path.dirname(file),
  joined: path.join("/srv", "app", "..", "data", "./x.txt"),
  resolved: path.resolve("/srv/app", "../logs", "a.log"),
  reset: path.resolve("/srv/app", "/etc", "hosts"),
  relative: path.relative("/srv/app/uploads", "/srv/app/logs/a.log"),
  parsed: JSON.stringify(path.parse(file)),
};

for (const [key, value] of Object.entries(results)) {
  console.log(key + ": " + value);
}`,
          hints: [
            "`path.basename(file, ext)` strips a suffix; pass it `path.extname(file)`.",
            "An absolute segment passed to `path.resolve` throws away everything before it.",
            "`path.relative(from, to)` answers \"how do I get from here to there\", using `..` where needed.",
          ],
          explain: "`extname` only looks at the last dot, which is why `report.final.pdf` gives `.pdf` and the name part keeps `report.final`. `join` normalises (it cancels the `..`) but doesn't care about absoluteness; `resolve` does, which is the reason it is the right tool for containment checks in the next challenge.",
          expected: `baseName: report.final.pdf
extension: .pdf
nameOnly: report.final
folder: /srv/app/uploads
joined: /srv/data/x.txt
resolved: /srv/logs/a.log
reset: /etc/hosts
relative: ../logs/a.log
parsed: {"root":"/","dir":"/srv/app/uploads","base":"report.final.pdf","ext":".pdf","name":"report.final"}`,
        },
        {
          id: "safe-join",
          title: "Stop path traversal",
          task: "Export `safeJoin(root, userPath)` that returns the absolute path of `userPath` inside `root`, or throws an `Error` with `code = \"PATH_TRAVERSAL\"` when the result would be outside `root`. Careful with sibling folders that share a prefix (`/srv/files-evil` vs `/srv/files`). Make the tests pass.",
          check: "test",
          starter: `import path from "node:path";

export function safeJoin(root, userPath) {
  return path.join(root, userPath); // TODO: not safe at all
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { safeJoin } from "./main.js";

const ROOT = path.resolve("/srv/files");
const blocked = { code: "PATH_TRAVERSAL" };

test("returns the resolved absolute path inside the root", () => {
  assert.equal(safeJoin(ROOT, "a/b.txt"), path.join(ROOT, "a", "b.txt"));
  assert.equal(safeJoin(ROOT, "a/../b.txt"), path.join(ROOT, "b.txt"));
  assert.equal(safeJoin(ROOT, "./c.txt"), path.join(ROOT, "c.txt"));
});

test("the root itself is allowed", () => {
  assert.equal(safeJoin(ROOT, ""), ROOT);
  assert.equal(safeJoin(ROOT, "."), ROOT);
});

test("rejects paths that climb out of the root", () => {
  assert.throws(() => safeJoin(ROOT, "../secret.txt"), blocked);
  assert.throws(() => safeJoin(ROOT, "a/../../secret.txt"), blocked);
  assert.throws(() => safeJoin(ROOT, ".."), blocked);
});

test("rejects absolute paths outside the root", () => {
  assert.throws(() => safeJoin(ROOT, "/etc/passwd"), blocked);
});

test("rejects a sibling folder that shares the root's prefix", () => {
  assert.throws(() => safeJoin(ROOT, "../files-evil/x"), blocked);
});

test("a name that merely starts with two dots is fine", () => {
  assert.equal(safeJoin(ROOT, "..hidden"), path.join(ROOT, "..hidden"));
});`,
          solution: `import path from "node:path";

export function safeJoin(root, userPath) {
  const base = path.resolve(root);
  const target = path.resolve(base, userPath);
  const relative = path.relative(base, target);
  const escapes = relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative);
  if (escapes) {
    const err = new Error("path escapes the root: " + userPath);
    err.code = "PATH_TRAVERSAL";
    throw err;
  }
  return target;
}`,
          hints: [
            "Resolve first: `path.resolve(root, userPath)` collapses every `..` and also handles absolute inputs.",
            "Compare with `path.relative(base, target)`: a path outside the root produces `..` or starts with `../`.",
            "Don't use `startsWith(\"..\")` alone: a file called `..hidden` is legal. Check for `..` followed by the separator.",
          ],
          explain: "The order matters: normalise, then test the normalised value. Checking the raw input for `..` misses encoded and nested forms. `path.relative` is more robust than `startsWith(root)` because it needs no separator bookkeeping and handles the `files` vs `files-evil` trap. Real code should also `realpath` the target to defeat symlinks that point out of the root.",
        },
        {
          id: "atomic-write",
          title: "Write a file atomically",
          task: "Export `async writeFileAtomic(file, data)`. Write `data` to a temporary file **in the same directory**, then `rename` it onto `file`. On any failure, delete the temp file and re-throw. After a call (successful or not) the directory must contain no temp files. Make the tests pass.",
          check: "test",
          starter: `import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export async function writeFileAtomic(file, data) {
  await fs.writeFile(file, data); // TODO: temp file + rename, and cleanup on failure
}`,
          tests: `import { test, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { writeFileAtomic } from "./main.js";

async function inTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "atomic-"));
  try {
    await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test("creates and then replaces the file, leaving nothing else behind", async () => {
  await inTempDir(async (dir) => {
    const file = path.join(dir, "config.json");
    await writeFileAtomic(file, '{"v":1}');
    assert.equal(await fs.readFile(file, "utf8"), '{"v":1}');
    await writeFileAtomic(file, '{"v":2}');
    assert.equal(await fs.readFile(file, "utf8"), '{"v":2}');
    assert.deepEqual(await fs.readdir(dir), ["config.json"]);
  });
});

test("writes a temp file next to the target and renames it into place", async () => {
  await inTempDir(async (dir) => {
    const file = path.join(dir, "data.txt");
    const rename = mock.method(fs, "rename");
    try {
      await writeFileAtomic(file, "payload");
      assert.equal(rename.mock.callCount(), 1);
      const [from, to] = rename.mock.calls[0].arguments;
      assert.equal(to, file);
      assert.notEqual(from, file);
      assert.equal(path.dirname(from), dir);
    } finally {
      rename.mock.restore();
    }
  });
});

test("rejects when the directory does not exist", async () => {
  await inTempDir(async (dir) => {
    await assert.rejects(writeFileAtomic(path.join(dir, "missing", "x.txt"), "data"), { code: "ENOENT" });
  });
});

test("cleans up the temp file when the final rename fails", async () => {
  await inTempDir(async (dir) => {
    const target = path.join(dir, "target");
    await fs.mkdir(target); // a directory cannot be replaced by a file
    await assert.rejects(writeFileAtomic(target, "data"));
    assert.deepEqual(await fs.readdir(dir), ["target"]);
  });
});

test("concurrent writers never leave a torn file", async () => {
  await inTempDir(async (dir) => {
    const file = path.join(dir, "state.txt");
    const payloads = Array.from({ length: 8 }, (_, i) => String(i).repeat(50000));
    await Promise.all(payloads.map((payload) => writeFileAtomic(file, payload)));
    assert.ok(payloads.includes(await fs.readFile(file, "utf8")));
    assert.deepEqual(await fs.readdir(dir), ["state.txt"]);
  });
});`,
          solution: `import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export async function writeFileAtomic(file, data) {
  const temp = path.join(path.dirname(file), "." + path.basename(file) + "." + randomUUID() + ".tmp");
  try {
    await fs.writeFile(temp, data);
    await fs.rename(temp, file);
  } catch (err) {
    await fs.rm(temp, { force: true });
    throw err;
  }
}`,
          hints: [
            "Build a unique temp name next to the target: `path.dirname(file)` plus a `randomUUID()` suffix. Two writers must never share one.",
            "`fs.rename(temp, file)` replaces `file` in one step.",
            "Put the cleanup in a `catch` that calls `fs.rm(temp, { force: true })` (so a missing temp file is not an error) and then re-throws.",
          ],
          explain: "Readers never observe a partial file because the target name only ever points at a complete old or complete new file. The unique name makes concurrent writers safe (last rename wins). For crash safety against power loss you would also `fsync` the temp file's handle before renaming, which is what databases and editors do. Cleaning up in `catch` and re-throwing keeps the failure visible to the caller.",
        },
        {
          id: "walk-directory",
          title: "Walk a directory tree lazily",
          task: "Export `async function* walk(dir, { ignore = [] } = {})` that yields the **relative path (always with `/` separators)** of every file below `dir`. Visit each directory's entries in alphabetical order and expand subdirectories in place. Skip any directory or file whose **name** is in `ignore`, at any depth. A missing `dir` rejects with `ENOENT`.",
          check: "test",
          starter: `import fs from "node:fs/promises";
import path from "node:path";

export async function* walk(dir, { ignore = [] } = {}) {
  // TODO: readdir with file types, sort, recurse
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { walk } from "./main.js";

async function withTree(files, fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "walk-"));
  try {
    for (const name of files) {
      const full = path.join(dir, name);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, name);
    }
    await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

const TREE = ["z.txt", "a.txt", "sub/b.txt", "sub/deep/c.txt", "node_modules/pkg/index.js", "sub/node_modules/x.js"];

test("yields every file in order with forward slashes", async () => {
  await withTree(TREE, async (dir) => {
    assert.deepEqual(await Array.fromAsync(walk(dir)), [
      "a.txt",
      "node_modules/pkg/index.js",
      "sub/b.txt",
      "sub/deep/c.txt",
      "sub/node_modules/x.js",
      "z.txt",
    ]);
  });
});

test("ignore skips matching names at any depth", async () => {
  await withTree(TREE, async (dir) => {
    assert.deepEqual(await Array.fromAsync(walk(dir, { ignore: ["node_modules", "b.txt"] })), [
      "a.txt",
      "sub/deep/c.txt",
      "z.txt",
    ]);
  });
});

test("is lazy: stopping early does not read the rest", async () => {
  await withTree(TREE, async (dir) => {
    for await (const file of walk(dir)) {
      assert.equal(file, "a.txt");
      break;
    }
  });
});

test("a missing directory rejects with ENOENT", async () => {
  await assert.rejects(Array.fromAsync(walk("/definitely/not/here")), { code: "ENOENT" });
});`,
          solution: `import fs from "node:fs/promises";
import path from "node:path";

export async function* walk(dir, { ignore = [] } = {}) {
  const skip = new Set(ignore);

  async function* visit(current, prefix) {
    const entries = await fs.readdir(current, { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      if (skip.has(entry.name)) continue;
      const relative = prefix === "" ? entry.name : prefix + "/" + entry.name;
      if (entry.isDirectory()) {
        yield* visit(path.join(current, entry.name), relative);
      } else if (entry.isFile()) {
        yield relative;
      }
    }
  }

  yield* visit(dir, "");
}`,
          hints: [
            "Use `fs.readdir(current, { withFileTypes: true })` and sort the `Dirent`s by `name`.",
            "For a directory, `yield*` a recursive call of an inner generator; for a file, `yield` its relative path.",
            "Build the relative path yourself with `\"/\"` (`prefix + \"/\" + entry.name`) so Windows learners get the same answer.",
          ],
          explain: "An async generator gives callers backpressure for free: nothing below the current folder is read until the consumer asks for the next item, so a `for await` with `break` stops early. Using `Dirent` avoids one `stat` call per entry. Sorting makes the output deterministic because `readdir` order is filesystem dependent. Handling symlinks (`entry.isSymbolicLink()`) deliberately is the next refinement, since following them can loop forever.",
        },
      ],
      interview: [
        {
          q: "When is it acceptable to use `fs.readFileSync`?",
          a: "At start-up before the server accepts traffic (loading config, TLS certificates, templates) and in one-off CLI scripts. In a request path it blocks the single JS thread, so every other request waits. Use `fs/promises` or streams there.",
        },
        {
          q: "How do you prevent path traversal when serving user-named files?",
          a: "Resolve the user input against a fixed base with `path.resolve`, then verify the result is still inside the base, comparing against `base + path.sep` or using `path.relative` (a plain `startsWith(base)` is fooled by sibling folders like `files-evil`). Also reject null bytes, consider `realpath` for symlinks, and prefer an ID-to-path lookup over accepting raw names. Express's `res.sendFile` and `serve-static` do this for you with `root`.",
        },
        {
          q: "Why write to a temp file and rename instead of overwriting?",
          a: "`writeFile` truncates first, so a crash or a concurrent reader sees an empty or partial file. A `rename` within one filesystem is atomic, so readers see either the whole old file or the whole new one. Keep the temp file in the same directory (renames across mounts fail with EXDEV), and `fsync` before renaming when durability across power loss matters.",
        },
      ],
    },
    {
      id: "streams-backpressure",
      title: "Streams & backpressure",
      summary: "Process data piece by piece: Readable, Writable, Transform, pipeline, backpressure and handling a file far bigger than memory.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "A **stream** is a sequence of chunks that you process as they arrive instead of loading everything first. A 5 GB log file read with `readFile` needs 5 GB of memory (and fails above ~512 MB for strings, or 2 GB for buffers); streamed, it needs a few kilobytes. HTTP requests and responses, files, sockets, `process.stdin/stdout`, zlib and crypto are all streams.",
        },
        {
          type: "h",
          text: "The four kinds",
        },
        {
          type: "list",
          items: [
            "**Readable**: a source you read from (`fs.createReadStream`, an HTTP request on the server, `Readable.from(iterable)`).",
            "**Writable**: a destination (`fs.createWriteStream`, an HTTP response, `process.stdout`).",
            "**Duplex**: both directions, independent of each other (a TCP `net.Socket`).",
            "**Transform**: a Duplex whose output is computed from its input (`zlib.createGzip()`, a CSV parser, your own).",
          ],
        },
        {
          type: "p",
          text: "Chunks are `Buffer`s (or strings with an encoding) by default. In **object mode** (`objectMode: true`) a chunk is any JavaScript value except `null`, and the buffer limit counts objects instead of bytes. `Readable.from(iterable)` is object mode by default. A Transform can mix: `readableObjectMode: true` makes it emit objects (parsed lines) while still accepting bytes.",
        },
        {
          type: "code",
          label: "Building blocks",
          code: `import { Readable, Writable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const source = Readable.from(["a", "b", "c"]);                 // from any (async) iterable

const upper = new Transform({
  transform(chunk, encoding, callback) {
    callback(null, chunk.toString().toUpperCase());           // push one output chunk
  },
  flush(callback) { callback(); },                             // called once at the end: emit leftovers here
});

const sink = new Writable({
  write(chunk, encoding, callback) { /* consume it */ callback(); },   // call callback when done, or callback(err)
});

await pipeline(source, upper, sink);                           // resolves when sink finishes, rejects on any error`,
        },
        {
          type: "h",
          text: "pipeline, not pipe",
        },
        {
          type: "p",
          text: "`a.pipe(b).pipe(c)` has two big flaws: **errors are not forwarded** (an error in `b` leaves `a` and `c` open, so you leak file descriptors) and you must add an `error` listener to every stream. `pipeline` from `node:stream/promises` wires the streams together, **destroys all of them when any fails**, and returns one promise. It also accepts async generator functions as middle stages.",
        },
        {
          type: "warn",
          text: "`stream.pipe()` does not clean up on failure. If the destination errors, the source keeps its file open. Use `pipeline` (or `stream.promises.pipeline`) everywhere in new code.",
        },
        {
          type: "h",
          text: "Backpressure",
        },
        {
          type: "p",
          text: "A fast producer feeding a slow consumer would otherwise buffer without limit and run out of memory. A Writable has a `highWaterMark` (16 KiB for bytes, 16 objects in object mode). `writable.write(chunk)` returns **`false` once the buffered amount reaches that mark**, which means \"stop writing until I emit `drain`\". `pipeline` and `pipe` do this for you; hand-written loops must too.",
        },
        {
          type: "code",
          label: "Honouring backpressure by hand",
          code: `import { once } from "node:events";

for (const line of lines) {
  if (!out.write(line)) await once(out, "drain");   // pause until the buffer empties
}
out.end();
await once(out, "finish");                          // all data flushed`,
        },
        {
          type: "tip",
          text: "Ignoring the return value of `write()` is the classic way to run a Node service out of memory: it works in tests with small data and falls over in production with big data.",
        },
        {
          type: "h",
          text: "Async iteration and line-by-line reading",
        },
        {
          type: "p",
          text: "Every Readable is an async iterable: `for await (const chunk of readable)` reads with backpressure built in and destroys the stream if you `break` or throw. Chunk boundaries are arbitrary, though, and a chunk can end in the middle of a line or even in the middle of a multi-byte character. To read text lines, use `readline.createInterface({ input: stream, crlfDelay: Infinity })` and `for await (const line of rl)`, or write a Transform that keeps the unfinished tail between chunks and emits it from `flush`.",
        },
        {
          type: "code",
          label: "A file bigger than memory, in constant space",
          code: `import fs from "node:fs";
import readline from "node:readline";

const rl = readline.createInterface({ input: fs.createReadStream("huge.log"), crlfDelay: Infinity });
let errors = 0;
for await (const line of rl) {
  if (line.includes("ERROR")) errors++;
}`,
        },
        {
          type: "tip",
          text: "Streams of bytes should be decoded with `StringDecoder` (or `setEncoding(\"utf8\")`), not `chunk.toString()`: a chunk boundary can split the 3 bytes of a character like `€`, and `toString` on each half produces garbage.",
        },
        {
          type: "p",
          text: "**Web Streams** (`ReadableStream`, `WritableStream`, `TransformStream`) are the WHATWG standard used by `fetch` bodies in browsers and Deno. Node supports them as globals and converts both ways with `Readable.fromWeb(stream)` / `Readable.toWeb(stream)`. In Node server code the classic `node:stream` API is still what files, sockets and `http` give you.",
        },
      ],
      example: {
        title: "pipeline, backpressure and cleanup on error",
        code: `import { Readable, Writable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { once } from "node:events";

const upper = new Transform({
  transform(chunk, encoding, callback) {
    callback(null, chunk.toString().toUpperCase());
  },
});
const received = [];
const sink = new Writable({
  write(chunk, encoding, callback) {
    received.push(chunk.toString());
    callback();
  },
});
await pipeline(Readable.from(["a", "b", "c"]), upper, sink);
console.log(received.join(""));

// Backpressure: highWaterMark 3 bytes, and a consumer that is always a tick late.
const slow = new Writable({
  highWaterMark: 3,
  write(chunk, encoding, callback) {
    setImmediate(callback);
  },
});
const first = slow.write("ab");
const second = slow.write("cd");
console.log(first, second, slow.writableLength);
await once(slow, "drain");
console.log("drained", slow.writableLength);

// Async iteration.
let total = 0;
for await (const n of Readable.from([1, 2, 3])) total += n;
console.log(total);

// pipeline destroys every stream when one fails.
const source = Readable.from(["x", "y"]);
const failing = new Transform({
  transform(chunk, encoding, callback) {
    callback(new Error("bad chunk"));
  },
});
try {
  await pipeline(source, failing, new Writable({ write(chunk, encoding, callback) { callback(); } }));
} catch (err) {
  console.log(err.message, source.destroyed);
}`,
        notes: [
          "`write(\"ab\")` returns `true` (2 bytes buffered, mark is 3); `write(\"cd\")` returns `false` (4 buffered). Stop writing at the first `false`, then wait for `drain`.",
          "The final line prints `true` for `source.destroyed`: `pipeline` cleaned up the source that had not even finished.",
        ],
        output: `ABC
true false 4
drained 0
6
bad chunk true`,
      },
      challenges: [
        {
          id: "prefix-pipeline",
          title: "Your first Transform",
          task: "Make `prefix` a Transform that emits each incoming chunk with `\"> \"` in front, and connect `source`, `prefix` and `sink` with `pipeline` so the three lines are printed.",
          starter: `import { Readable, Writable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const source = Readable.from(["alpha", "beta", "gamma"]);

const prefix = new Transform({
  transform(chunk, encoding, callback) {
    callback(null, chunk); // TODO: add the "> " prefix
  },
});

const sink = new Writable({
  write(chunk, encoding, callback) {
    console.log(chunk.toString());
    callback();
  },
});

// TODO: connect source, prefix and sink with pipeline and wait for it`,
          solution: `import { Readable, Writable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const source = Readable.from(["alpha", "beta", "gamma"]);

const prefix = new Transform({
  transform(chunk, encoding, callback) {
    callback(null, "> " + chunk.toString());
  },
});

const sink = new Writable({
  write(chunk, encoding, callback) {
    console.log(chunk.toString());
    callback();
  },
});

await pipeline(source, prefix, sink);`,
          hints: [
            "The second argument of `callback(error, data)` is the chunk to push downstream.",
            "`chunk` arrives as a `Buffer`, so convert it with `chunk.toString()` before concatenating.",
            "`await pipeline(a, b, c)` returns when `c` has finished.",
          ],
          explain: "`transform(chunk, encoding, callback)` is called once per chunk; calling `callback(null, output)` pushes `output` downstream and tells the stream it may send the next chunk. Forgetting to call `callback` stalls the pipeline silently. Awaiting `pipeline` means the script only exits after the sink has finished, and any error would reject instead of being lost.",
          expected: `> alpha
> beta
> gamma`,
        },
        {
          id: "line-splitter",
          title: "A line-splitting Transform",
          task: "Export `createLineSplitter()` returning a Transform that takes byte chunks split anywhere and emits **one string per line** (as objects, so `readableObjectMode: true`). It must handle `\\n` and `\\r\\n`, keep empty lines, emit a final line that has no trailing newline (from `flush`), and not corrupt a multi-byte character split across two chunks. Make the tests pass.",
          check: "test",
          starter: `import { Transform } from "node:stream";
import { StringDecoder } from "node:string_decoder";

export function createLineSplitter() {
  return new Transform({
    readableObjectMode: true,
    transform(chunk, encoding, callback) {
      // TODO: decode, split on line breaks, keep the unfinished tail
      callback();
    },
  });
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createLineSplitter } from "./main.js";

const lines = (chunks) => Array.fromAsync(Readable.from(chunks).pipe(createLineSplitter()));

test("joins lines that span chunks", async () => {
  assert.deepEqual(await lines(["he", "llo\\nwor", "ld\\n"]), ["hello", "world"]);
});

test("emits a last line without a trailing newline", async () => {
  assert.deepEqual(await lines(["one\\ntw", "o"]), ["one", "two"]);
});

test("handles CRLF, even when the pair is split across chunks", async () => {
  assert.deepEqual(await lines(["a\\r\\nb\\r", "\\nc"]), ["a", "b", "c"]);
});

test("keeps empty lines and gives nothing for empty input", async () => {
  assert.deepEqual(await lines(["a\\n\\nb\\n"]), ["a", "", "b"]);
  assert.deepEqual(await lines([]), []);
});

test("does not break a multi-byte character split across chunks", async () => {
  const bytes = Buffer.from("price: \\u20ac5\\nnext\\n");
  const cut = bytes.indexOf(0xe2) + 1; // in the middle of the euro sign
  assert.deepEqual(await lines([bytes.subarray(0, cut), bytes.subarray(cut)]), ["price: \\u20ac5", "next"]);
});`,
          solution: `import { Transform } from "node:stream";
import { StringDecoder } from "node:string_decoder";

export function createLineSplitter() {
  const decoder = new StringDecoder("utf8");
  let pending = "";

  return new Transform({
    readableObjectMode: true,
    transform(chunk, encoding, callback) {
      pending += decoder.write(chunk);
      const parts = pending.split(/\\r?\\n/);
      pending = parts.pop();
      for (const line of parts) this.push(line);
      callback();
    },
    flush(callback) {
      pending += decoder.end();
      if (pending !== "") this.push(pending);
      callback();
    },
  });
}`,
          hints: [
            "Keep a `pending` string outside the Transform. Append each decoded chunk, split on `/\\r?\\n/`, push all parts but the last, and keep the last part as the new `pending`.",
            "`new StringDecoder(\"utf8\").write(buffer)` returns only complete characters and holds back the incomplete bytes for the next call.",
            "`flush(callback)` runs once when the input ends: push whatever is left in `pending` (if it is not empty) and call `callback()`.",
          ],
          explain: "The two classic bugs are tested separately: a line that crosses a chunk boundary (so you must carry state between calls) and a character that crosses one (so `chunk.toString()` is wrong, and `StringDecoder` is right). Splitting the accumulated string means a `\\r` at the end of one chunk simply stays in `pending` until its `\\n` arrives. `readline` solves the same problem for you; building it once shows what stream state looks like.",
        },
        {
          id: "write-with-backpressure",
          title: "Write many items without flooding memory",
          task: "Export `async writeAll(writable, items)` that writes every item, **never letting more than the stream's `highWaterMark` pile up**: when `write()` returns `false`, wait for `drain`. After the last item call `end()` and resolve only once the stream has emitted `finish`. Make the tests pass.",
          check: "test",
          starter: `import { once } from "node:events";

export async function writeAll(writable, items) {
  for (const item of items) {
    writable.write(item); // TODO: respect the return value
  }
  writable.end();
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Writable } from "node:stream";
import { writeAll } from "./main.js";

function slowSink(received) {
  return new Writable({
    objectMode: true,
    highWaterMark: 2,
    write(chunk, encoding, callback) {
      received.push(chunk);
      setImmediate(callback);
    },
  });
}

test("delivers every item in order and resolves after finish", async () => {
  const received = [];
  const sink = slowSink(received);
  const items = Array.from({ length: 20 }, (_, i) => i);
  await writeAll(sink, items);
  assert.deepEqual(received, items);
  assert.equal(sink.writableFinished, true);
});

test("never buffers more than the high water mark", async () => {
  const sink = slowSink([]);
  let peak = 0;
  const originalWrite = sink.write.bind(sink);
  sink.write = (...args) => {
    const accepted = originalWrite(...args);
    peak = Math.max(peak, sink.writableLength);
    return accepted;
  };
  await writeAll(sink, Array.from({ length: 50 }, (_, i) => i));
  assert.ok(peak <= 2, "buffered " + peak + " items");
});

test("works for an empty list", async () => {
  const sink = slowSink([]);
  await writeAll(sink, []);
  assert.equal(sink.writableFinished, true);
});`,
          solution: `import { once } from "node:events";

export async function writeAll(writable, items) {
  for (const item of items) {
    if (!writable.write(item)) await once(writable, "drain");
  }
  writable.end();
  await once(writable, "finish");
}`,
          hints: [
            "`write()` returns a boolean. `false` means the internal buffer is at or over `highWaterMark`.",
            "`await once(writable, \"drain\")` suspends your loop until the buffer is empty again.",
            "`end()` is not enough: also `await once(writable, \"finish\")`, so callers know the data was flushed.",
          ],
          explain: "This is the loop that `pipe` and `pipeline` run for you. Because the producer pauses at `false`, memory stays bounded no matter how many items there are; the starter queues all 50 immediately. `once` also rejects if the stream emits `error`, so a failing destination surfaces as a rejection instead of a hang. If you can, prefer `pipeline(Readable.from(items), writable)`, which does exactly this.",
        },
        {
          id: "big-csv",
          title: "Process a big file in constant memory",
          task: "The script generates a 50,000-row CSV (`id,amount`) with a streaming write. (1) Read it with `readline` over `fs.createReadStream` and print `count total biggest`: the number of rows, the sum of the amounts and the largest amount, space separated. (2) Use `pipeline` with an **async generator** stage to copy only the rows with `amount >= 990` into `big.csv`; the script then prints how many lines it has. Never read the whole file into memory.",
          starter: `import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const ROWS = 50000;
const THRESHOLD = 990;
const amountOf = (line) => Number(line.split(",")[1]);

function* generateRows() {
  for (let id = 1; id <= ROWS; id++) yield id + "," + ((id * 37) % 1000) + "\\n";
}

const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  const source = path.join(dir, "payments.csv");
  await pipeline(Readable.from(generateRows()), fs.createWriteStream(source));

  // Part 1: one pass with readline
  let count = 0;
  let total = 0;
  let biggest = 0;
  // TODO: for await over readline.createInterface({ input: fs.createReadStream(source), crlfDelay: Infinity })
  console.log(count, total, biggest);

  // Part 2: keep only the big rows
  const filtered = path.join(dir, "big.csv");
  // TODO: pipeline(createReadStream(source), async function* (chunks) { ... }, createWriteStream(filtered))
  const text = await fsp.readFile(filtered, "utf8").catch(() => "");
  console.log(text.split("\\n").filter(Boolean).length);
} finally {
  await fsp.rm(dir, { recursive: true, force: true });
}`,
          solution: `import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const ROWS = 50000;
const THRESHOLD = 990;
const amountOf = (line) => Number(line.split(",")[1]);

function* generateRows() {
  for (let id = 1; id <= ROWS; id++) yield id + "," + ((id * 37) % 1000) + "\\n";
}

const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "lesson-"));
try {
  const source = path.join(dir, "payments.csv");
  await pipeline(Readable.from(generateRows()), fs.createWriteStream(source));

  // Part 1: one pass with readline
  let count = 0;
  let total = 0;
  let biggest = 0;
  const lines = readline.createInterface({ input: fs.createReadStream(source), crlfDelay: Infinity });
  for await (const line of lines) {
    const amount = amountOf(line);
    count++;
    total += amount;
    biggest = Math.max(biggest, amount);
  }
  console.log(count, total, biggest);

  // Part 2: keep only the big rows
  const filtered = path.join(dir, "big.csv");
  await pipeline(
    fs.createReadStream(source),
    async function* (chunks) {
      const rows = readline.createInterface({ input: Readable.from(chunks), crlfDelay: Infinity });
      for await (const line of rows) {
        if (amountOf(line) >= THRESHOLD) yield line + "\\n";
      }
    },
    fs.createWriteStream(filtered)
  );
  const text = await fsp.readFile(filtered, "utf8").catch(() => "");
  console.log(text.split("\\n").filter(Boolean).length);
} finally {
  await fsp.rm(dir, { recursive: true, force: true });
}`,
          hints: [
            "`const lines = readline.createInterface({ input: fs.createReadStream(source), crlfDelay: Infinity })`, then `for await (const line of lines)`.",
            "Split each line with `line.split(\",\")` and convert with the provided `amountOf(line)`.",
            "`pipeline` accepts an async generator function in the middle: it receives the previous stage as an async iterable (`chunks`) and whatever it `yield`s goes to the next stage. Wrap `chunks` in `Readable.from` to give `readline` an input, and `yield` each kept line plus `\"\\n\"`.",
          ],
          explain: "Both parts keep a constant amount of memory: the file is a few hundred KB here, but the same code handles gigabytes. `readline` handles lines split across chunks for you. The async generator stage is the modern way to write a one-off Transform: `yield` pushes a chunk, back-pressure is automatic, and an exception inside it makes `pipeline` destroy the read and write streams. The write at the top (`Readable.from(generateRows())` into a file stream) is also the right way to produce large output without building an array.",
          expected: `50000 24975000 999
500`,
        },
      ],
      interview: [
        {
          q: "What is backpressure, and how does Node's stream API handle it?",
          a: "It is the mechanism that stops a fast producer from overwhelming a slow consumer. A Writable buffers up to `highWaterMark` bytes; when full, `write()` returns `false` and the producer must wait for `drain`. `pipe` and `pipeline` implement that handshake automatically by pausing the source, so memory stays bounded. Ignoring the return value of `write()` in a manual loop buffers everything and can crash the process with out-of-memory.",
        },
        {
          q: "Why prefer `pipeline` over `pipe`?",
          a: "`pipe` doesn't propagate errors or destroy the other streams, so one failure leaves file handles and sockets open and you must attach an `error` listener to each stream. `stream.promises.pipeline` forwards errors, destroys every stream on failure or completion, supports async generators and gives one promise to await.",
        },
        {
          q: "How would you stream a large file download from an Express/NestJS endpoint?",
          a: "Create `fs.createReadStream(path)` and `pipeline(stream, res)`, setting `Content-Type` and `Content-Length` first. In Express that is `res.sendFile` or the pipeline; in NestJS return a `StreamableFile`. Handle client disconnects (pipeline destroys the read stream when `res` closes) and errors before headers are sent, and never `readFile` the whole thing into memory.",
        },
      ],
    },
    {
      id: "http-basics",
      title: "HTTP servers from scratch",
      summary: "node:http without a framework: routing, bodies, status codes, timeouts, graceful shutdown and a middleware chain, which is what Express and NestJS do under the hood.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "Express, Fastify and NestJS all sit on `node:http`. Knowing the raw layer explains their behaviour, and it is a favourite interview topic: \"build a tiny router\", \"parse a JSON body\", \"how do you shut down cleanly?\". The request handler receives an `IncomingMessage` (a **Readable** stream: method, url, headers, body) and a `ServerResponse` (a **Writable** stream: status, headers, body).",
        },
        {
          type: "code",
          label: "The smallest server",
          code: `import http from "node:http";

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("hello");                      // you MUST end the response, or the client waits forever
});
server.listen(3000, () => console.log("listening"));

// In scripts and tests: ask the OS for a free port and read it back.
server.listen(0, "127.0.0.1", () => console.log(server.address().port));`,
        },
        {
          type: "h",
          text: "Reading the request",
        },
        {
          type: "list",
          items: [
            "`req.method` is upper case (`GET`), `req.url` is only the path and query (`/users?id=1`), so parse it with `new URL(req.url, \"http://localhost\")` to get `pathname` and `searchParams`.",
            "`req.headers` has **lower-cased names** (`req.headers[\"content-type\"]`).",
            "The body is a stream: `for await (const chunk of req)`, concatenate the Buffers, then parse. Enforce a **size limit** while reading; an unbounded body is a denial-of-service hole.",
          ],
        },
        {
          type: "h",
          text: "Writing the response",
        },
        {
          type: "list",
          items: [
            "Set the status and headers **before** the body: `res.writeHead(status, headers)` or `res.statusCode = 404; res.setHeader(...)`. After the first byte is sent, `res.headersSent` is true and the status can't change.",
            "`res.end(body)` finishes the response. For JSON always send `Content-Type: application/json` and `JSON.stringify` the value.",
            "Without a `Content-Length`, Node uses chunked transfer encoding, which is how you stream a large response with `pipeline(stream, res)`.",
          ],
        },
        {
          type: "code",
          label: "Status codes you should be able to justify",
          code: `200 OK              201 Created            204 No Content (success, no body)
301/302 redirects    304 Not Modified       400 Bad Request (malformed JSON, validation)
401 Unauthenticated  403 Forbidden          404 Not Found          405 Method Not Allowed (+ Allow header)
409 Conflict         413 Payload Too Large  415 Unsupported Media Type   422 Unprocessable Entity
429 Too Many Requests
500 Internal Error   502 Bad Gateway        503 Service Unavailable      504 Gateway Timeout`,
        },
        {
          type: "warn",
          text: "An exception thrown inside an `async` request handler is an **unhandled rejection**, not a 500: the client just hangs, and Node 15+ may crash the process. Wrap handlers in `try/catch` (or a central wrapper) and always answer. Express 5 and NestJS do this wrapping for you.",
        },
        {
          type: "h",
          text: "Timeouts and keep-alive",
        },
        {
          type: "list",
          items: [
            "`server.headersTimeout` (60 s default): max time to receive the request headers. `server.requestTimeout` (300 s): max time to receive the whole request. These stop slow-loris clients that dribble bytes to hold sockets open.",
            "`server.keepAliveTimeout` (5 s): how long an idle persistent connection stays open waiting for the next request.",
            "Behind a load balancer (AWS ALB idles at 60 s), set `keepAliveTimeout` **higher than the balancer's idle timeout**, or the balancer reuses a connection Node just closed and users see sporadic 502s.",
          ],
        },
        {
          type: "h",
          text: "Graceful shutdown",
        },
        {
          type: "p",
          text: "On `SIGTERM` (Kubernetes, PM2, `docker stop`) a server should stop accepting connections, let in-flight requests finish, and then exit. `server.close(cb)` stops the listener and calls `cb` when **all connections have ended**. Idle keep-alive connections would keep it waiting, so also call `server.closeIdleConnections()`, and use `server.closeAllConnections()` as a last resort after a grace period.",
        },
        {
          type: "code",
          label: "Shutdown skeleton",
          code: `process.once("SIGTERM", async () => {
  const forceTimer = setTimeout(() => server.closeAllConnections(), 10_000);
  forceTimer.unref();
  server.close(() => process.exit(0));   // new connections are refused from here on
  server.closeIdleConnections();
});`,
        },
        {
          type: "h",
          text: "fetch as the client, and middleware",
        },
        {
          type: "p",
          text: "Node 18+ has the browser's `fetch` built in. It **does not reject on 4xx/5xx**; it rejects only on network failures or aborts, so check `res.ok`. Use `AbortSignal.timeout(ms)` for client-side timeouts, and read the body once (`await res.json()`).",
        },
        {
          type: "p",
          text: "A **middleware chain** is an array of functions `(req, res, next)`. Each one either ends the response or calls `next()` to pass control on; `next(err)` jumps to the error handlers, which have four parameters `(err, req, res, next)`. That is all Express's `app.use` is. NestJS wraps the same idea in named stages: middleware, guards, interceptors, pipes and exception filters, with a global exception filter in the role of the error handler.",
        },
      ],
      example: {
        title: "A server, three routes and a fetch client on loopback",
        code: `import http from "node:http";
import { once } from "node:events";

function sendJson(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(value));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, { status: "ok" });
  }
  if (req.method === "POST" && url.pathname === "/echo") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return sendJson(res, 201, { youSent: body, bytes: Buffer.concat(chunks).length });
  }
  sendJson(res, 404, { error: "not found" });
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;

const health = await fetch(base + "/health");
console.log(health.status, health.headers.get("content-type"), JSON.stringify(await health.json()));

const echo = await fetch(base + "/echo", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "Ada" }),
});
console.log(echo.status, echo.ok, JSON.stringify(await echo.json()));

const missing = await fetch(base + "/nope");
console.log(missing.status, missing.ok);

console.log(server.keepAliveTimeout, server.headersTimeout, server.requestTimeout);
server.close();
server.closeAllConnections();`,
        notes: [
          "Port 0 lets the OS choose a free port; `server.address().port` tells the client which. Nothing in the output depends on it.",
          "`fetch` resolved normally for the 404: only `ok` is false. The default timeouts printed at the end are 5 s, 60 s and 300 s.",
          "Closing the server with `closeAllConnections()` ends `fetch`'s pooled keep-alive socket, which would otherwise delay the process exiting.",
        ],
        output: `200 application/json {"status":"ok"}
201 true {"youSent":{"name":"Ada"},"bytes":14}
404 false
5000 60000 300000`,
      },
      challenges: [
        {
          id: "json-routes",
          title: "Routes that answer with JSON",
          task: "Finish `handle`: `GET /ping` and `GET /pong` answer **200** with JSON `{\"ok\":true,\"path\":<the path>}`; everything else answers **404** with `{\"error\":\"not found\"}`. Both need the header `Content-Type: application/json` (exactly that value).",
          starter: `import http from "node:http";
import { once } from "node:events";

function handle(req, res) {
  // TODO: route on req.url and answer with JSON
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("TODO");
}

const server = http.createServer(handle);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;

for (const route of ["/ping", "/nope"]) {
  const res = await fetch(base + route);
  console.log(res.status, res.headers.get("content-type"), JSON.stringify(await res.json().catch(() => null)));
}

server.close();
server.closeAllConnections();`,
          solution: `import http from "node:http";
import { once } from "node:events";

const KNOWN_PATHS = new Set(["/ping", "/pong"]);

function sendJson(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(value));
}

function handle(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");
  if (req.method === "GET" && KNOWN_PATHS.has(pathname)) {
    sendJson(res, 200, { ok: true, path: pathname });
  } else {
    sendJson(res, 404, { error: "not found" });
  }
}

const server = http.createServer(handle);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;

for (const route of ["/ping", "/nope"]) {
  const res = await fetch(base + route);
  console.log(res.status, res.headers.get("content-type"), JSON.stringify(await res.json().catch(() => null)));
}

server.close();
server.closeAllConnections();`,
          hints: [
            "`new URL(req.url, \"http://localhost\").pathname` strips the query string and gives you the path to compare.",
            "Write a small `sendJson(res, status, value)` helper so the two branches can't forget the header.",
          ],
          explain: "Routing by hand is a method plus a path comparison. Putting the header and `JSON.stringify` in one helper is the first step towards what a framework gives you. Note the `.catch(() => null)` in the client: the starter returns text, which fails to parse as JSON, and `fetch` itself does not reject on any status code.",
          expected: `200 application/json {"ok":true,"path":"/ping"}
404 application/json {"error":"not found"}`,
        },
        {
          id: "read-json-body",
          title: "Parse a JSON body safely",
          task: "Export `async readJsonBody(req, { limit = 1048576 } = {})`. `req` is any async iterable of chunks (Buffers or strings). Return the parsed JSON, or `undefined` for an empty body. Reject with an `Error` whose `statusCode` is **400** for invalid JSON and **413** as soon as the received bytes exceed `limit` (stop reading at that point). Make the tests pass.",
          check: "test",
          starter: `export async function readJsonBody(req, { limit = 1024 * 1024 } = {}) {
  // TODO: collect the chunks, enforce the limit, parse
  return undefined;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { readJsonBody } from "./main.js";

const fakeRequest = (...chunks) => Readable.from(chunks);

test("parses a body split over several chunks", async () => {
  const req = fakeRequest('{"na', 'me":"Ad', 'a","n":[1,2]}');
  assert.deepEqual(await readJsonBody(req), { name: "Ada", n: [1, 2] });
});

test("decodes multi-byte characters split between Buffer chunks", async () => {
  const bytes = Buffer.from('{"city":"München"}');
  const cut = bytes.indexOf(0xc3) + 1;
  const req = fakeRequest(bytes.subarray(0, cut), bytes.subarray(cut));
  assert.deepEqual(await readJsonBody(req), { city: "München" });
});

test("an empty body gives undefined", async () => {
  assert.equal(await readJsonBody(fakeRequest()), undefined);
  assert.equal(await readJsonBody(fakeRequest("  \\n")), undefined);
});

test("invalid JSON is a 400", async () => {
  await assert.rejects(readJsonBody(fakeRequest("{oops")), { statusCode: 400 });
});

test("a body over the limit is a 413", async () => {
  await assert.rejects(readJsonBody(fakeRequest("x".repeat(50)), { limit: 10 }), { statusCode: 413 });
});

test("stops pulling data once the limit is crossed", async () => {
  let pulled = 0;
  async function* endless() {
    for (let i = 0; i < 1000; i++) {
      pulled++;
      yield "0123456789";
    }
  }
  await assert.rejects(readJsonBody(Readable.from(endless()), { limit: 25 }), { statusCode: 413 });
  assert.ok(pulled < 100, "pulled " + pulled + " chunks");
});`,
          solution: `function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export async function readJsonBody(req, { limit = 1024 * 1024 } = {}) {
  const chunks = [];
  let received = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    received += buffer.length;
    if (received > limit) throw httpError(413, "Payload too large");
    chunks.push(buffer);
  }

  const text = Buffer.concat(chunks).toString("utf8");
  if (text.trim() === "") return undefined;
  try {
    return JSON.parse(text);
  } catch {
    throw httpError(400, "Invalid JSON");
  }
}`,
          hints: [
            "`for await (const chunk of req)` reads a request body with backpressure; throwing inside the loop stops reading and destroys the stream.",
            "Collect Buffers (convert string chunks with `Buffer.from`) and decode once at the end with `Buffer.concat(chunks).toString(\"utf8\")`. Decoding each chunk separately breaks multi-byte characters.",
            "Count `buffer.length` as you go and throw as soon as it exceeds `limit`, before storing more.",
          ],
          explain: "Three real-world rules are in here: bound the size while reading (not after), decode bytes once at the end, and translate failures into the right status codes at the edge. Express's `body-parser`/`express.json()` and NestJS's built-in body parser do the same, with `limit: \"100kb\"` as the default. Attaching `statusCode` to the error lets a central error handler turn it into a response.",
        },
        {
          id: "middleware-chain",
          title: "Build Express's next() chain",
          task: "Export `createApp()` returning `{ use(fn), handle(req, res, done) }`. Middleware are `(req, res, next)`; **error middleware have four parameters** `(err, req, res, next)` (check `fn.length === 4`). `next()` runs the next normal middleware; `next(err)` skips to the next error middleware; calling `next()` inside an error middleware resumes the normal chain. A middleware that throws, or returns a rejected promise, counts as `next(err)`. When the chain runs out, call `done(err)` (with `undefined` if there was no error). If a middleware ends the request without calling `next`, `done` is never called. Make the tests pass.",
          check: "test",
          starter: `export function createApp() {
  const stack = [];
  return {
    use(fn) {
      stack.push(fn);
      return this;
    },
    handle(req, res, done) {
      // TODO: walk the stack with a next() function
      done();
    },
  };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./main.js";

// Resolves with how the chain ended: { called: true, err } or { called: false } after a short wait.
function run(app, req = {}, res = {}) {
  return new Promise((resolve) => {
    app.handle(req, res, (err) => resolve({ called: true, err }));
    setTimeout(() => resolve({ called: false }), 40);
  });
}

test("runs middleware in order and then calls done", async () => {
  const order = [];
  const app = createApp()
    .use((req, res, next) => { order.push("a"); next(); })
    .use((req, res, next) => { order.push("b"); next(); });
  const outcome = await run(app);
  assert.deepEqual(order, ["a", "b"]);
  assert.deepEqual(outcome, { called: true, err: undefined });
});

test("middleware can share data through req and may be async", async () => {
  const app = createApp()
    .use(async (req, res, next) => { await new Promise((r) => setTimeout(r, 5)); req.user = "ada"; next(); })
    .use((req, res, next) => { res.body = "hi " + req.user; next(); });
  const res = {};
  await run(app, {}, res);
  assert.equal(res.body, "hi ada");
});

test("not calling next ends the chain without calling done", async () => {
  const seen = [];
  const app = createApp()
    .use((req, res) => { res.body = "responded"; })
    .use((req, res, next) => { seen.push("never"); next(); });
  const res = {};
  const outcome = await run(app, {}, res);
  assert.equal(res.body, "responded");
  assert.deepEqual(seen, []);
  assert.equal(outcome.called, false);
});

test("next(err) skips normal middleware and reaches an error handler", async () => {
  const seen = [];
  const app = createApp()
    .use((req, res, next) => next(new Error("denied")))
    .use((req, res, next) => { seen.push("skipped"); next(); })
    .use((err, req, res, next) => { res.error = err.message; });
  const res = {};
  const outcome = await run(app, {}, res);
  assert.equal(res.error, "denied");
  assert.deepEqual(seen, []);
  assert.equal(outcome.called, false);
});

test("thrown errors and rejected promises go to error handlers", async () => {
  for (const failing of [
    () => { throw new Error("sync boom"); },
    async () => { throw new Error("async boom"); },
  ]) {
    const res = {};
    const app = createApp()
      .use(failing)
      .use((err, req, res2, next) => { res.message = err.message; });
    await run(app, {}, res);
    assert.match(res.message, /boom/);
  }
});

test("an error handler can recover by calling next()", async () => {
  const order = [];
  const app = createApp()
    .use((req, res, next) => next(new Error("x")))
    .use((err, req, res, next) => { order.push("handler"); next(); })
    .use((req, res, next) => { order.push("after"); next(); });
  const outcome = await run(app);
  assert.deepEqual(order, ["handler", "after"]);
  assert.deepEqual(outcome, { called: true, err: undefined });
});

test("with no error handler the error reaches done", async () => {
  const app = createApp().use((req, res, next) => next(new Error("unhandled")));
  const outcome = await run(app);
  assert.equal(outcome.called, true);
  assert.equal(outcome.err.message, "unhandled");
});

test("error handlers are skipped when nothing failed", async () => {
  const app = createApp()
    .use((err, req, res, next) => { res.touched = true; next(); })
    .use((req, res, next) => next());
  const res = {};
  const outcome = await run(app, {}, res);
  assert.equal(res.touched, undefined);
  assert.deepEqual(outcome, { called: true, err: undefined });
});`,
          solution: `export function createApp() {
  const stack = [];

  return {
    use(fn) {
      stack.push(fn);
      return this;
    },
    handle(req, res, done) {
      let index = 0;

      function next(err) {
        const fn = stack[index++];
        if (!fn) return done(err);

        const isErrorHandler = fn.length === 4;
        if (Boolean(err) !== isErrorHandler) return next(err);

        try {
          const result = isErrorHandler ? fn(err, req, res, next) : fn(req, res, next);
          if (result && typeof result.catch === "function") result.catch(next);
        } catch (thrown) {
          next(thrown);
        }
      }

      next();
    },
  };
}`,
          hints: [
            "Keep an `index` in `handle`, and a `next(err)` that takes `stack[index++]`. When there is nothing left, call `done(err)`.",
            "A function is an error handler when `fn.length === 4`. If there's an error, skip normal middleware; if there isn't, skip error handlers (recursively call `next(err)`).",
            "Call the middleware inside `try/catch` (a sync throw becomes `next(thrown)`), and if it returns a promise, attach `.catch(next)`.",
          ],
          explain: "This is nearly the whole of Express's router: a cursor over an array, with `next` as the only control flow. Using `fn.length` to tell error handlers apart is why an Express error handler must declare all four parameters even when `next` is unused. NestJS compiles guards, interceptors, pipes and filters into the same kind of chain around your controller method. Because nothing runs after `done`, long chains are also why one middleware that forgets to call `next()` makes requests hang.",
        },
        {
          id: "graceful-shutdown",
          title: "Shut down without dropping requests",
          task: "Implement `shutdown(server, graceMs)` so that an in-flight request finishes normally while new connections are refused. It must stop accepting connections, close idle keep-alive connections (**repeatedly**, since the in-flight connection becomes idle once its response is sent), force-close everything after `graceMs`, and resolve when the server has fully closed. The brute-force starter kills the in-flight request.",
          starter: `import http from "node:http";
import { once } from "node:events";

function shutdown(server, graceMs = 2000) {
  // TODO: brute force kills the request that is still running
  server.closeAllConnections();
  return Promise.resolve();
}

let markStarted;
const requestStarted = new Promise((resolve) => (markStarted = resolve));
const server = http.createServer((req, res) => {
  markStarted();
  setTimeout(() => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("done");
  }, 50);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/slow";

try {
  const inFlight = fetch(url).then(
    async (res) => res.status + " " + (await res.text()),
    () => "failed"
  );
  await requestStarted;
  await shutdown(server);
  console.log("in-flight:", await inFlight);

  const after = await fetch(url).then(
    () => "served",
    (err) => (err.cause?.code === "ECONNREFUSED" ? "refused" : "other")
  );
  console.log("after shutdown:", after);
} finally {
  if (server.listening) {
    server.closeAllConnections();
    server.close();
  }
}`,
          solution: `import http from "node:http";
import { once } from "node:events";

const IDLE_SWEEP_MS = 10;

function shutdown(server, graceMs = 2000) {
  return new Promise((resolve, reject) => {
    const sweep = setInterval(() => server.closeIdleConnections(), IDLE_SWEEP_MS);
    const force = setTimeout(() => server.closeAllConnections(), graceMs);
    server.close((err) => {
      clearInterval(sweep);
      clearTimeout(force);
      if (err) reject(err);
      else resolve();
    });
    server.closeIdleConnections();
  });
}

let markStarted;
const requestStarted = new Promise((resolve) => (markStarted = resolve));
const server = http.createServer((req, res) => {
  markStarted();
  setTimeout(() => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("done");
  }, 50);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/slow";

try {
  const inFlight = fetch(url).then(
    async (res) => res.status + " " + (await res.text()),
    () => "failed"
  );
  await requestStarted;
  await shutdown(server);
  console.log("in-flight:", await inFlight);

  const after = await fetch(url).then(
    () => "served",
    (err) => (err.cause?.code === "ECONNREFUSED" ? "refused" : "other")
  );
  console.log("after shutdown:", after);
} finally {
  if (server.listening) {
    server.closeAllConnections();
    server.close();
  }
}`,
          hints: [
            "`server.close(callback)` stops listening immediately, and calls the callback only when every connection has ended.",
            "An idle keep-alive connection would hold `close` open for seconds. `server.closeIdleConnections()` ends them, but the in-flight request's connection only becomes idle later, so call it on a short interval until `close`'s callback fires.",
            "Add a `setTimeout(() => server.closeAllConnections(), graceMs)` as the hard deadline, and clear both timers in the close callback.",
          ],
          explain: "This is what a `SIGTERM` handler does in production (NestJS exposes it as `app.enableShutdownHooks()` plus `app.close()`). The sequence is: stop accepting, drain in-flight work, close idle sockets, force after a deadline, then exit. Without the sweep, `server.close` waits for the keep-alive timeout of the now-idle socket. Kubernetes sends `SIGTERM` and waits `terminationGracePeriodSeconds` before `SIGKILL`, so your grace period must be shorter than that.",
          expected: `in-flight: 200 done
after shutdown: refused`,
        },
      ],
      interview: [
        {
          q: "How do Express middleware and `next()` work?",
          a: "Express keeps an ordered stack of `(req, res, next)` functions. Each either sends a response (ending the chain) or calls `next()` to run the following one; `next(err)` skips to error handlers that take four arguments. Routing is just middleware that matches method and path. NestJS builds the same pipeline with named stages: middleware, guards, interceptors, pipes, then the handler, with exception filters catching errors.",
        },
        {
          q: "How do you shut a Node HTTP server down gracefully?",
          a: "Handle `SIGTERM`/`SIGINT`: call `server.close()` so no new connections are accepted, let in-flight requests finish, close idle keep-alive connections (`closeIdleConnections`), force-close after a deadline, close the database pools and queues, then exit with `process.exitCode`. In Kubernetes also fail the readiness probe first so the load balancer stops routing traffic, and keep the grace period below the pod's termination grace period.",
        },
        {
          q: "Why would a Node service behind an AWS ALB return random 502s?",
          a: "The ALB's idle timeout (60 s) is longer than Node's default `keepAliveTimeout` (5 s). Node closes an idle socket just as the ALB sends a request on it, and the ALB reports 502. Set `server.keepAliveTimeout` above the load balancer's idle timeout (and `headersTimeout` a bit above that).",
        },
      ],
    },
    {
      id: "workers-processes",
      title: "Workers, processes & signals",
      summary: "Why Node is single-threaded, how to use more cores with worker_threads and child_process, shared memory with Atomics, and exit codes and signals.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "Your JavaScript runs on **one thread**, driven by the event loop. That is perfect for I/O-bound work (the slow part is the network or disk, and Node waits for thousands of those at once), but a **CPU-bound** task such as hashing, image resizing or a big `JSON.parse` blocks every other request until it finishes. (Node's own I/O is not entirely single-threaded: libuv runs file system calls, DNS lookups, `crypto` and `zlib` on a thread pool of 4 threads, set by `UV_THREADPOOL_SIZE`.)",
        },
        {
          type: "code",
          label: "Blocking the loop",
          code: `app.get("/fib/:n", (req, res) => {
  res.json({ value: fib(Number(req.params.n)) });    // fib(42) takes seconds: /health stops answering meanwhile
});`,
        },
        {
          type: "h",
          text: "worker_threads: more threads, own memory",
        },
        {
          type: "p",
          text: "A `Worker` runs a JS file in a separate thread with its **own V8 isolate, event loop and memory**. Workers can't touch your variables. They talk through messages, which are **copied** with the structured clone algorithm (objects, arrays, Maps, typed arrays; not functions). Big `ArrayBuffer`s can instead be **transferred**: ownership moves with no copy and the sender's buffer becomes empty (`byteLength` 0).",
        },
        {
          type: "code",
          label: "One file, two roles",
          code: `import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

if (isMainThread) {
  const worker = new Worker(new URL(import.meta.url), { workerData: { n: 40 } });
  worker.on("message", (result) => console.log(result));
  worker.on("error", (err) => console.error(err));            // an uncaught exception in the worker
  worker.on("exit", (code) => console.log("exit", code));
  worker.postMessage({ hello: "worker" });                      // copied, not shared
} else {
  parentPort.postMessage(slowFunction(workerData.n));           // workerData is the initial copy
}`,
        },
        {
          type: "warn",
          text: "A worker costs tens of milliseconds to start and several MB of memory, so don't spawn one per request. Create a **fixed-size pool** (`piscina` is the standard library) and queue tasks. And don't use workers for I/O: Node already handles that concurrently on one thread.",
        },
        {
          type: "h",
          text: "Shared memory and Atomics",
        },
        {
          type: "p",
          text: "A `SharedArrayBuffer` is the one thing threads can truly share. Wrap it in a typed array (`new Int32Array(sab)`) and every thread sees the same bytes. Plain `counter[0]++` is read, add, write, so two threads can read the same value and lose an update. Use `Atomics`: `Atomics.add/sub/load/store/compareExchange` are indivisible, and `Atomics.wait(arr, index, expected)` / `Atomics.notify(arr, index)` let threads sleep and wake each other (`wait` is only allowed in workers, never on the main thread).",
        },
        {
          type: "h",
          text: "child_process: separate programs",
        },
        {
          type: "list",
          items: [
            "`spawn(cmd, args)`: starts a process and gives you **streams** for stdin, stdout and stderr. Best for long output or big data. No shell by default.",
            "`exec(commandString)`: runs a command **in a shell** and buffers all output into a callback (limit `maxBuffer`, 1 MiB). Convenient, but a shell injection risk with user input.",
            "`execFile(file, args)`: like `exec` without a shell. Use it for short commands whose output is small.",
            "`fork(modulePath)`: `spawn` for a Node script with a built-in **IPC channel** (`child.send`, `process.on(\"message\")`). Used by `cluster` and Jest workers.",
          ],
        },
        {
          type: "warn",
          text: "Never pass user input into `exec(\"convert \" + filename)`: a filename like `x; rm -rf /` runs. Use `execFile`/`spawn` with an **argument array**, which never goes through a shell.",
        },
        {
          type: "p",
          text: "A **child process** is a full OS process (own memory, own Node runtime), so it also isolates crashes and can run a different program entirely. `cluster` builds on `fork`: it starts one worker process per CPU that all accept connections on the same port. PM2's cluster mode and Kubernetes replicas are the modern way to get the same result.",
        },
        {
          type: "h",
          text: "Exit codes and signals",
        },
        {
          type: "list",
          items: [
            "Exit code **0** means success and anything else means failure; CI, shells and supervisors depend on it. Set it with `process.exitCode = 1`, which lets the process finish pending work and exit by itself.",
            "`process.exit(1)` terminates **immediately**: pending timers, unflushed `stdout`/`stderr` writes to pipes and open streams are cut off. Reserve it for after your cleanup is done.",
            "Signals are how the OS asks you to stop: `SIGTERM` (polite: `docker stop`, Kubernetes, PM2), `SIGINT` (Ctrl-C), `SIGHUP`. Handle them with `process.on(\"SIGTERM\", ...)` and shut down gracefully. `SIGKILL` cannot be caught, so there is no cleanup, which is why the grace period matters.",
          ],
        },
        {
          type: "code",
          label: "A fail-fast policy for unexpected errors",
          code: `process.on("unhandledRejection", (reason) => { throw reason; });   // turns it into uncaughtException (Node's default since 15)

process.on("uncaughtException", (err) => {
  logger.fatal(err, "uncaught exception");     // log first
  process.exitCode = 1;                        // then stop; do NOT keep serving
  shutdown().finally(() => process.exit(1));   // drain what you can, with a deadline
});`,
        },
        {
          type: "tip",
          text: "After an uncaught exception your process state is unknown (half-updated caches, leaked locks), so **log, shut down and let the supervisor restart you**. Don't \"resume\" from `uncaughtException`: that hides bugs and leaves a zombie that is still accepting requests.",
        },
      ],
      example: {
        title: "Workers with workerData and a transferred buffer",
        code: `import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { once } from "node:events";

function fib(n) {
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}

if (isMainThread) {
  const runFib = (n) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { mode: "fib", n } });
      worker.once("message", resolve);
      worker.once("error", reject);
    });

  // Three workers run in parallel; Promise.all keeps the results in input order.
  const results = await Promise.all([20, 25, 30].map(runFib));
  console.log(JSON.stringify(results));

  // Transfer an ArrayBuffer instead of copying it.
  const worker = new Worker(new URL(import.meta.url), { workerData: { mode: "sum" } });
  const bytes = new Uint8Array([1, 2, 3, 4]);
  const reply = once(worker, "message");
  worker.postMessage(bytes.buffer, [bytes.buffer]);
  const [sum] = await reply;
  console.log("sum", sum, "length after transfer", bytes.length);
  await worker.terminate();
} else if (workerData.mode === "fib") {
  parentPort.postMessage(fib(workerData.n));
} else {
  parentPort.on("message", (buffer) => {
    parentPort.postMessage(new Uint8Array(buffer).reduce((total, byte) => total + byte, 0));
  });
}`,
        notes: [
          "The same file runs in both roles: `isMainThread` is true for the original thread and false inside each `Worker`.",
          "`Promise.all` returns results in the order of the inputs, not in the order the workers finish, which keeps output deterministic.",
          "After the transfer the sender's `Uint8Array` has length 0: the memory now belongs to the worker. `terminate()` ends the waiting worker so the process can exit.",
        ],
        output: `[6765,75025,832040]
sum 10 length after transfer 0`,
      },
      challenges: [
        {
          id: "prime-worker",
          title: "Move a CPU task into a worker",
          task: "Implement `countPrimes(limit)` (the number of primes below `limit`, any correct method) and finish the worker branch so it posts `countPrimes(workerData.limit)` back to the main thread. The main thread's `runWorker` helper is provided; it rejects if the worker exits without a result.",
          starter: `import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

function countPrimes(limit) {
  // TODO: sieve of Eratosthenes (or trial division) for primes < limit
  return 0;
}

if (isMainThread) {
  const runWorker = (data) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: data });
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.once("exit", () => reject(new Error("worker finished without a result")));
    });

  const limits = [100, 1000, 10000, 100000];
  const counts = await Promise.all(limits.map((limit) => runWorker({ limit })));
  limits.forEach((limit, i) => console.log("primes below " + limit + ": " + counts[i]));
} else {
  // TODO: send the result to the parent
}`,
          solution: `import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

function countPrimes(limit) {
  const composite = new Uint8Array(limit);
  let count = 0;
  for (let n = 2; n < limit; n++) {
    if (composite[n]) continue;
    count++;
    for (let multiple = n * n; multiple < limit; multiple += n) composite[multiple] = 1;
  }
  return count;
}

if (isMainThread) {
  const runWorker = (data) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: data });
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.once("exit", () => reject(new Error("worker finished without a result")));
    });

  const limits = [100, 1000, 10000, 100000];
  const counts = await Promise.all(limits.map((limit) => runWorker({ limit })));
  limits.forEach((limit, i) => console.log("primes below " + limit + ": " + counts[i]));
} else {
  parentPort.postMessage(countPrimes(workerData.limit));
}`,
          hints: [
            "In the worker branch `workerData` holds what the parent passed to `new Worker(..., { workerData })`.",
            "Reply with `parentPort.postMessage(value)`; the parent's `message` listener receives a copy.",
            "A sieve: mark multiples of each prime starting at `n * n` in a `Uint8Array(limit)`, and count the unmarked numbers from 2.",
          ],
          explain: "The worker branch is two lines because `workerData` and `parentPort` are the whole API: data in, message out. The `exit` listener in `runWorker` runs after `message` has already resolved the promise, so its late rejection is ignored; it exists to catch a worker that ends silently. For a real service you would keep a pool of workers alive rather than start one per task.",
          expected: `primes below 100: 25
primes below 1000: 168
primes below 10000: 1229
primes below 100000: 9592`,
        },
        {
          id: "child-process-stdio",
          title: "A child process with stdin, stdout and an exit code",
          task: "The parent spawns this same file as a child (`process.execPath` and the argument `child`) and pipes text to its stdin. Write the **child branch**: read all of stdin, count the whitespace-separated words, print `{\"words\":<n>}` as JSON on stdout, and set `process.exitCode = 2` when there are no words (use `exitCode`, not `process.exit`).",
          starter: `import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

if (process.argv[2] === "child") {
  // TODO: read stdin, count words, print JSON, set exit code 2 when there are none
} else {
  const self = fileURLToPath(import.meta.url);

  async function runChild(input) {
    const child = spawn(process.execPath, [self, "child"], { stdio: ["pipe", "pipe", "inherit"] });
    let out = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stdin.end(input);
    const [code] = await once(child, "close");
    return { code, out: out.trim() };
  }

  for (const input of ["hello brave new world", "   "]) {
    const { code, out } = await runChild(input);
    console.log(code, out);
  }
}`,
          solution: `import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

if (process.argv[2] === "child") {
  process.stdin.setEncoding("utf8");
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  const words = text.split(/\\s+/).filter(Boolean).length;
  console.log(JSON.stringify({ words }));
  if (words === 0) process.exitCode = 2;
} else {
  const self = fileURLToPath(import.meta.url);

  async function runChild(input) {
    const child = spawn(process.execPath, [self, "child"], { stdio: ["pipe", "pipe", "inherit"] });
    let out = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stdin.end(input);
    const [code] = await once(child, "close");
    return { code, out: out.trim() };
  }

  for (const input of ["hello brave new world", "   "]) {
    const { code, out } = await runChild(input);
    console.log(code, out);
  }
}`,
          hints: [
            "`process.stdin` is a Readable: `setEncoding(\"utf8\")`, then `for await (const chunk of process.stdin)`.",
            "Split on `/\\s+/` and `filter(Boolean)` to drop the empty strings at the ends.",
            "Set `process.exitCode = 2` after printing and let the script end by itself.",
          ],
          explain: "`spawn` gives you pipes: the parent writes to `child.stdin` and ends it (without `end()` the child would wait for input forever), and reads `child.stdout`. Waiting for the **`close`** event (not `exit`) guarantees all the output has been read. Setting `exitCode` lets the child flush its stdout before exiting; `process.exit(2)` right after a `console.log` to a pipe can truncate output. The numeric code is the standard way for a program to tell its caller what happened.",
          expected: `0 {"words":4}
2 {"words":0}`,
        },
        {
          id: "shared-counter",
          title: "Count without losing updates",
          task: "Four workers each add 1 to a shared counter 1,000,000 times, all released at the same moment by a barrier. The starter uses `view[0]++`, which loses updates and prints `lost updates`. Make it correct with `Atomics`, so the program prints `total 4000000 correct`. Fix both the increments in the worker and the final read in the parent.",
          starter: `import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { once } from "node:events";

const WORKERS = 4;
const INCREMENTS = 1_000_000;
const COUNTER = 0; // slot 0 is the counter, slot 1 is the start flag

if (isMainThread) {
  const view = new Int32Array(new SharedArrayBuffer(8));
  const workers = Array.from({ length: WORKERS }, () =>
    new Worker(new URL(import.meta.url), { workerData: { shared: view.buffer } })
  );
  await Promise.all(workers.map((worker) => once(worker, "message"))); // every worker is ready
  Atomics.store(view, 1, 1);
  Atomics.notify(view, 1); // release them all at the same moment
  await Promise.all(workers.map((worker) => once(worker, "exit")));

  const total = view[COUNTER]; // TODO: read atomically
  console.log(total === WORKERS * INCREMENTS ? "total " + total + " correct" : "lost updates");
} else {
  const view = new Int32Array(workerData.shared);
  parentPort.postMessage("ready");
  Atomics.wait(view, 1, 0); // sleep until the start flag changes from 0
  for (let i = 0; i < INCREMENTS; i++) {
    view[COUNTER]++; // TODO: not atomic
  }
}`,
          solution: `import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { once } from "node:events";

const WORKERS = 4;
const INCREMENTS = 1_000_000;
const COUNTER = 0; // slot 0 is the counter, slot 1 is the start flag

if (isMainThread) {
  const view = new Int32Array(new SharedArrayBuffer(8));
  const workers = Array.from({ length: WORKERS }, () =>
    new Worker(new URL(import.meta.url), { workerData: { shared: view.buffer } })
  );
  await Promise.all(workers.map((worker) => once(worker, "message"))); // every worker is ready
  Atomics.store(view, 1, 1);
  Atomics.notify(view, 1); // release them all at the same moment
  await Promise.all(workers.map((worker) => once(worker, "exit")));

  const total = Atomics.load(view, COUNTER);
  console.log(total === WORKERS * INCREMENTS ? "total " + total + " correct" : "lost updates");
} else {
  const view = new Int32Array(workerData.shared);
  parentPort.postMessage("ready");
  Atomics.wait(view, 1, 0); // sleep until the start flag changes from 0
  for (let i = 0; i < INCREMENTS; i++) {
    Atomics.add(view, COUNTER, 1);
  }
}`,
          hints: [
            "`view[0]++` is three steps (load, add, store). Two threads can load the same value, so one increment disappears.",
            "`Atomics.add(typedArray, index, amount)` performs the whole read-modify-write as one indivisible step.",
            "In the parent use `Atomics.load(view, COUNTER)` for the final read.",
          ],
          explain: "The barrier (`Atomics.wait` in the workers, `store` + `notify` in the parent) makes the four loops overlap, so the race is not hidden by thread start-up time; the same trick is used in concurrency tests. With `Atomics.add` the total is exact, at the cost of speed: atomic operations are slower than plain ones, so share memory for large numeric buffers and counters, and use messages for everything else. The Go equivalent is `sync/atomic` or a mutex.",
          expected: `total 4000000 correct`,
        },
        {
          id: "worker-pool",
          title: "A fixed-size worker pool",
          task: "The file's worker side answers `{ index, n }` messages with `{ index, value }` (`value` is `fib(n)`). Export `async runInPool(inputs, size)` that starts `Math.min(size, inputs.length)` workers, keeps each busy by sending it the next unprocessed input as soon as it replies, and returns `{ results, workersStarted }` where `results[i]` is the answer for `inputs[i]`. It must reject if a worker throws, and **always terminate every worker** so the process can exit. Make the tests pass.",
          check: "test",
          starter: `import { Worker, isMainThread, parentPort } from "node:worker_threads";

function fib(n) {
  if (typeof n !== "number") throw new TypeError("n must be a number");
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}

if (!isMainThread) {
  parentPort.on("message", ({ index, n }) => {
    parentPort.postMessage({ index, value: fib(n) });
  });
}

export async function runInPool(inputs, size) {
  // TODO: start workers, feed them from a shared cursor, collect results in order, terminate them
  return { results: [], workersStarted: 0 };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { runInPool } from "./main.js";

test("results are in input order", async () => {
  const { results } = await runInPool([20, 22, 24, 26, 28, 30], 3);
  assert.deepEqual(results, [6765, 17711, 46368, 121393, 317811, 832040]);
});

test("starts at most size workers, and never more than there are inputs", async () => {
  assert.equal((await runInPool([10, 11, 12, 13, 14], 2)).workersStarted, 2);
  assert.equal((await runInPool([10, 11], 8)).workersStarted, 2);
});

test("an empty input list starts nothing", async () => {
  assert.deepEqual(await runInPool([], 4), { results: [], workersStarted: 0 });
});

test("rejects when a worker throws, and cleans up", async () => {
  await assert.rejects(runInPool([10, "not a number", 12], 2), { name: "TypeError" });
});

test("can be called again after a run", async () => {
  const { results } = await runInPool([15, 16], 1);
  assert.deepEqual(results, [610, 987]);
});`,
          solution: `import { Worker, isMainThread, parentPort } from "node:worker_threads";

function fib(n) {
  if (typeof n !== "number") throw new TypeError("n must be a number");
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}

if (!isMainThread) {
  parentPort.on("message", ({ index, n }) => {
    parentPort.postMessage({ index, value: fib(n) });
  });
}

export async function runInPool(inputs, size) {
  const results = new Array(inputs.length);
  const workersStarted = Math.min(size, inputs.length);
  const workers = [];
  let nextIndex = 0;

  function drive(worker) {
    return new Promise((resolve, reject) => {
      const sendNext = () => {
        if (nextIndex >= inputs.length) return resolve();
        const index = nextIndex++;
        worker.postMessage({ index, n: inputs[index] });
      };
      worker.on("message", ({ index, value }) => {
        results[index] = value;
        sendNext();
      });
      worker.once("error", reject);
      sendNext();
    });
  }

  try {
    for (let i = 0; i < workersStarted; i++) {
      workers.push(new Worker(new URL(import.meta.url)));
    }
    await Promise.all(workers.map(drive));
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
  return { results, workersStarted };
}`,
          hints: [
            "Keep one shared `nextIndex`. Each worker gets `{ index: nextIndex++, n: inputs[index] }`; when a reply arrives, store `results[index] = value` and send that same worker the next input, or finish if none are left.",
            "Wrap each worker in a promise that resolves when it has nothing left to do and rejects on the worker's `error` event; `await Promise.all(...)` over all workers.",
            "Do the cleanup in `finally`: `await Promise.all(workers.map((w) => w.terminate()))`, so success and failure both end the threads.",
          ],
          explain: "This is the shape of `piscina` and similar pools: a fixed set of long-lived workers pulling from one queue, which keeps start-up cost low and bounds CPU use to `size` threads. Storing each result by its `index` keeps the output ordered even though tasks finish out of order. Terminating in `finally` matters: a forgotten worker keeps the event loop alive, so the process (or your test run) never exits.",
        },
      ],
      interview: [
        {
          q: "Node is single-threaded, so how does it handle thousands of concurrent connections, and where does it fall over?",
          a: "The event loop multiplexes non-blocking I/O: while a request waits on the network or disk, the thread serves others, and libuv's thread pool handles file, DNS, crypto and zlib operations. It breaks down on **CPU-bound** work (large JSON parsing, hashing, image processing, tight loops), which blocks every request. Fix it by offloading to `worker_threads` or a separate service, by chunking work with `setImmediate`, or by running multiple processes (cluster / PM2 / replicas).",
        },
        {
          q: "When would you pick worker_threads, child_process, or cluster?",
          a: "`worker_threads` for CPU-heavy JavaScript that benefits from sharing memory or transferring buffers, with lower start-up cost. `child_process` to run other programs (ffmpeg, git, a Python script) or to isolate risky code in a separate OS process, using `spawn`/`execFile` with an argument array to avoid shell injection. `cluster` (or PM2 / container replicas) to run N copies of the whole server so one process per core handles incoming connections.",
        },
        {
          q: "What is the difference between `process.exit()` and `process.exitCode`, and how should a service handle SIGTERM?",
          a: "`process.exit(code)` stops immediately, so pending timers, unflushed stdout/stderr and open requests are lost. Assigning `process.exitCode` records the code and lets the process finish naturally. For `SIGTERM`, register `process.on(\"SIGTERM\", ...)` to stop accepting new work, drain in-flight requests and queues, close database pools, then set `exitCode` (or call `exit` once everything is closed), with a force-exit timer shorter than the orchestrator's kill deadline. After an `uncaughtException`, log, shut down and let the supervisor restart the process.",
        },
      ],
    },
  ],
};

export default level;
