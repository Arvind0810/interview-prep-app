// Runs every snippet in the Practice Lab so no lesson ships broken code.
//
// Go tracks (go, dsa): the worked example runs (stdout must match `output`), every starter must
// compile (`go vet`), and every solution must pass its check (output / test / vet).
// SQL track (sql): each lesson's `setup` is loaded into a template database; every example,
// starter and solution then runs with psql against a fresh clone of it. Solutions must match
// `expected` (check "output"), or leave the database so that the `verify` query does (check "verify").
//
// JavaScript track (javascript): each lesson runs in a temp folder with an ES-module package.json using the
// local `node`: the example runs (stdout must match `output`), every starter must parse (`node --check`)
// and must NOT already pass its check, and every solution must pass (stdout match, or `node --test`).
//
// TypeScript track (typescript): each lesson runs in a temp folder with a strict tsconfig and the repo's own
// `tsc` and @types/node. Every solution must type-check (`tsc --noEmit`) and then pass its check: "output"
// (`node main.ts` stdout matches), "test" (`node --test` on main.test.ts), or "types" (type-check only).
// A starter must not already pass; "types" starters must fail tsc, and `starterErrors` (TS codes) must appear.
//
// Redis track (redis): each lesson's `setup` (which must start with FLUSHDB) is loaded into a numbered
// database of a throwaway redis:7-alpine container, then every example, starter and solution runs there
// with `redis-cli --no-raw`, exactly as learners run it. Needs Docker; the container is started on a
// random 127.0.0.1 port, never touches any other container, and is removed on exit.
//
// MongoDB track (mongodb): each lesson's `setup` (which must start with db.dropDatabase()) and every example,
// starter and solution run as separate `mongosh --quiet <db> --file` sessions, exactly as learners run them,
// against a numbered database of a throwaway single-node replica set (mongo:7.0, so transactions work).
// Solutions must print `expected` (check "output"), or leave the data so that `verify` prints it (check "verify");
// starters must run cleanly and must NOT already print it. Needs Docker; nothing else is touched.
//
// Linux & Bash track (linux): each check runs in its own throwaway container of practice-linux:1 (built from
// scripts/practice-images/linux.Dockerfile, the same file learners use) as the user `learner`, with no network:
// the lesson's setup.sh, then answer.sh, then check.sh for check "verify". A non-zero exit fails unless `allowExit`.
// Docker track (docker): the answer is a Dockerfile (plus the lesson's / challenge's `files` as build context). It is
// built into a labelled throwaway image (starters must build; their container may fail), then either run (`run` args; stdout must equal `expected`) or, for check
// "verify", its `docker image inspect` JSON (plus SizeMB) is piped to the `verify` bash/jq script. Images are removed.
//
// Kafka track (kafka): answers are Go programs using segmentio/kafka-go. Each runs in a temp module with the track's
// kit.go and a go.mod pinned to its kafka-go version, against one throwaway single-node KRaft broker (apache/kafka)
// started per run, with its own TOPIC_PREFIX. Starters must compile; examples and solutions must print `expected`.
//
// Usage: npm run practice:verify                                 — every track
//        npm run practice:verify -- src/data/practice/sql/level2.js — just those level files
// Needs the Go toolchain; for SQL a local PostgreSQL reachable by psql (PG* env vars respected); for Redis, MongoDB, Linux and Docker tracks Docker.
// It only ever creates and drops databases named practice_verify_* and one redis and one mongo container of its own.
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "..");
const GO_MOD = "module practice\n\ngo 1.24\n";
// Generous on purpose: a loaded machine (AV scanning temp files, other builds) can stretch a 2s tsc or go build past a minute.
const RUN_TIMEOUT_MS = 300_000;
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SQL_TRACKS = new Set(["sql"]);
const REDIS_TRACKS = new Set(["redis"]);
const JS_TRACKS = new Set(["javascript"]);
const TS_TRACKS = new Set(["typescript"]);
const JSX_TRACKS = new Set(["react", "nextjs"]);
const MONGO_TRACKS = new Set(["mongodb"]);
const SHELL_TRACKS = new Set(["linux"]);
const DOCKER_TRACKS = new Set(["docker"]);
const KAFKA_TRACKS = new Set(["kafka"]);
const TSC_TIMEOUT_MS = 180_000;
const TSC_BIN = path.join(ROOT, "node_modules", ".bin", "tsc");
const TS_TYPE_ROOTS = path.join(ROOT, "node_modules", "@types");
// The same tsconfig the lesson setup box tells learners to create (plus typeRoots for the temp folder).
const TS_BASE_OPTIONS = {
  target: "ES2023", module: "NodeNext", moduleResolution: "NodeNext", strict: true, noEmit: true,
  skipLibCheck: true, allowImportingTsExtensions: true, types: ["node"],
};
const JS_TIMEOUT_MS = 90_000;
const CHECKS = {
  go: new Set(["output", "test", "vet"]),
  js: new Set(["output", "test"]),
  ts: new Set(["output", "test", "types"]),
  jsx: new Set(["output", "test"]),
  sql: new Set(["output", "verify"]),
  redis: new Set(["output", "verify"]),
  mongo: new Set(["output", "verify"]),
  shell: new Set(["output", "verify"]),
  docker: new Set(["output", "verify"]),
  kafka: new Set(["output", "vet"]),
};
const DB_PREFIX = "practice_verify_";
// Same flags the lessons tell learners to use: ignore ~/.psqlrc, no command tags, stop on error.
const PSQL_FLAGS = ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-P", "pager=off"];

// Trailing spaces and surrounding blank lines are ignored; leading spaces are not, so a psql
// header that lost its alignment still fails.
const normalise = (text) =>
  text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").replace(/^\n+|\n+$/g, "");
// execFile reports a timeout as a bare "Command failed" with the process killed; say so, so a slow machine is not read as a bad lesson.
const killedNote = (err) =>
  err.killed && err.signal && !String(err.code).startsWith("ERR_") ? `timed out and was killed (${err.signal}): ${err.cmd ?? "process"}` : null;
const errorText = (err) => (killedNote(err) || err.stderr || err.stdout || err.message || String(err)).trim().split("\n").slice(0, 15).join("\n");
const outputDiff = (expected, got) => `output differs\n--- expected\n${normalise(expected)}\n--- got\n${normalise(got)}`;

async function loadLevels(args) {
  if (args.length === 0) {
    const { TRACKS } = await import(pathToFileURL(path.join(ROOT, "src/data/practice/index.js")).href);
    return TRACKS.flatMap((t) => t.levels.map((level) => ({ source: `${t.id}/${level.id}`, trackId: t.id, level })));
  }
  return Promise.all(args.map(async (file) => {
    const full = path.resolve(file);
    const mod = await import(pathToFileURL(full).href);
    return { source: path.relative(ROOT, full), trackId: path.basename(path.dirname(full)), level: mod.default };
  }));
}

const langOf = (trackId) =>
  SQL_TRACKS.has(trackId) ? "sql"
    : REDIS_TRACKS.has(trackId) ? "redis"
      : MONGO_TRACKS.has(trackId) ? "mongo"
      : SHELL_TRACKS.has(trackId) ? "shell"
      : DOCKER_TRACKS.has(trackId) ? "docker"
      : KAFKA_TRACKS.has(trackId) ? "kafka"
        : JS_TRACKS.has(trackId) ? "js"
          : TS_TRACKS.has(trackId) ? "ts"
            : JSX_TRACKS.has(trackId) ? "jsx"
              : "go";

function schemaErrors({ source, trackId, level }) {
  const lang = langOf(trackId);
  const errors = [];
  const where = (...parts) => [source, ...parts].join(" › ");
  if (!level?.id || !level?.title || !Array.isArray(level?.lessons)) return [`${source}: level needs id, title and lessons[]`];
  const lessonIds = new Set();
  for (const lesson of level.lessons) {
    const at = where(lesson.id ?? "?");
    if (!ID_PATTERN.test(lesson.id ?? "")) errors.push(`${at}: lesson id must be kebab-case`);
    if (lessonIds.has(lesson.id)) errors.push(`${at}: duplicate lesson id`);
    lessonIds.add(lesson.id);
    for (const field of ["title", "summary"]) if (!lesson[field]) errors.push(`${at}: missing ${field}`);
    if ((lang === "sql" || lang === "redis" || lang === "mongo") && !lesson.setup) errors.push(`${at}: ${lang} lessons need setup`);
    if (lang === "mongo") errors.push(...mongoSetupErrors(at, lesson));
    if (lang === "mongo") for (const [where2, code] of mongoCodeOf(lesson)) {
      const bad = bannedMongo(code, where2 === "setup");
      if (bad) errors.push(`${at} › ${where2}: ${bad}`);
    }
    if (lang === "redis" && lesson.setup && !/^\s*FLUSHDB\b/i.test(lesson.setup)) errors.push(`${at}: redis setup must start with FLUSHDB`);
    if (lang === "redis") for (const [where2, code] of redisCodeOf(lesson)) {
      const bad = bannedRedis(code);
      if (bad) errors.push(`${at} › ${where2}: ${bad}`);
    }
    if (!Array.isArray(lesson.theory) || lesson.theory.length === 0) errors.push(`${at}: theory[] is empty`);
    if (!lesson.example?.code) errors.push(`${at}: example.code is missing`);
    if (!Array.isArray(lesson.challenges) || lesson.challenges.length === 0) errors.push(`${at}: challenges[] is empty`);
    const challengeIds = new Set();
    for (const ch of lesson.challenges ?? []) {
      const cat = where(lesson.id, ch.id ?? "?");
      if (!ID_PATTERN.test(ch.id ?? "")) errors.push(`${cat}: challenge id must be kebab-case`);
      if (challengeIds.has(ch.id)) errors.push(`${cat}: duplicate challenge id`);
      challengeIds.add(ch.id);
      for (const field of ["title", "task", "starter", "solution", "explain"]) if (!ch[field]) errors.push(`${cat}: missing ${field}`);
      if (!Array.isArray(ch.hints) || ch.hints.length === 0) errors.push(`${cat}: needs at least one hint`);
      const check = ch.check ?? "output";
      if (!CHECKS[lang].has(check)) errors.push(`${cat}: unknown check "${check}" for ${lang}`);
      if (check === "output" && ch.expected == null) errors.push(`${cat}: check "output" needs expected`);
      if (check === "test" && !ch.tests && !ch.solutionTest) errors.push(`${cat}: check "test" needs tests or solutionTest`);
      if (check === "verify" && (!ch.verify || ch.expected == null)) errors.push(`${cat}: check "verify" needs verify and expected`);
    }
  }
  return errors;
}

// SQL plan checks can lose a race under heavy parallel load (e.g. the visibility map is not yet set, so an
// Index Only Scan plans as a Bitmap Heap Scan). A real bug fails every time, so retry once and report it.
const flakyRetries = [];
const retryOnce = (label, run) => async () => {
  const first = await run();
  if (!first) return null;
  const second = await run();
  if (!second) flakyRetries.push(label);
  return second;
};

// Checks inside a lesson run one after another; lessons run in parallel (see pool).
async function runSequentially(checks) {
  const failures = [];
  for (const [label, run] of checks) {
    const error = await run();
    if (error) failures.push({ label, error });
  }
  return failures;
}

// ---------- Go ----------

async function goRun(files, check, expected) {
  const dir = await mkdtemp(path.join(tmpdir(), "practice-"));
  try {
    await writeFile(path.join(dir, "go.mod"), GO_MOD);
    for (const [name, body] of Object.entries(files)) if (body) await writeFile(path.join(dir, name), body);
    const opts = { cwd: dir, timeout: RUN_TIMEOUT_MS, env: { ...process.env, GOTOOLCHAIN: "local", GOFLAGS: "-mod=mod" } };
    if (check === "vet" || check === "test") await exec("go", ["vet", "./..."], opts);
    if (check === "test") await exec("go", ["test", "-count=1", "./..."], opts);
    if (check !== "output") return null;
    const { stdout } = await exec("go", ["run", "."], opts);
    return normalise(stdout) === normalise(expected) ? null : outputDiff(expected, stdout);
  } catch (err) {
    return errorText(err);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function goJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    const ex = lesson.example;
    const checks = [[`${at} › example`, () => goRun({ "main.go": ex.code }, ex.check ?? (ex.output != null ? "output" : "vet"), ex.output)]];
    for (const ch of lesson.challenges) {
      checks.push([`${at} › ${ch.id} › starter`, () => goRun({ "main.go": ch.starter, "main_test.go": ch.tests }, "vet")]);
      checks.push([`${at} › ${ch.id} › solution`, () => goRun({ "main.go": ch.solution, "main_test.go": ch.tests ?? ch.solutionTest }, ch.check ?? "output", ch.expected)]);
    }
    return { count: checks.length, failures: await runSequentially(checks) };
  });
}

// ---------- JavaScript ----------

const JS_PACKAGE = '{ "type": "module", "private": true }\n';

// Runs one program in its own folder. Resolves to { ok, stdout, stderr }; never throws.
async function nodeRun(files, args) {
  const dir = await mkdtemp(path.join(tmpdir(), "practice-js-"));
  try {
    await writeFile(path.join(dir, "package.json"), JS_PACKAGE);
    for (const [name, body] of Object.entries(files)) if (body) await writeFile(path.join(dir, name), body);
    const env = { ...process.env, NODE_OPTIONS: "", NO_COLOR: "1" };
    try {
      const { stdout, stderr } = await exec("node", args, { cwd: dir, timeout: JS_TIMEOUT_MS, env });
      return { ok: true, stdout, stderr };
    } catch (err) {
      const timedOut = killedNote(err);
      return { ok: false, timedOut: Boolean(timedOut), stdout: err.stdout ?? "", stderr: timedOut || err.stderr || err.message || String(err) };
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const jsFailure = (run) => errorText({ stderr: run.stderr, stdout: run.stdout });

// check "output": stdout must equal `expected`. "test": `node --test` must pass. "run": it just has to exit cleanly.
async function jsSolutionError(files, check, expected) {
  const run = await nodeRun(files, check === "test" ? ["--test"] : ["main.js"]);
  if (!run.ok) return jsFailure(run);
  if (check === "test" || check === "run") return null;
  return normalise(run.stdout) === normalise(expected) ? null : outputDiff(expected, run.stdout);
}

// A starter must parse, and must not already do what the challenge asks.
async function jsStarterError(ch) {
  const check = ch.check ?? "output";
  const files = { "main.js": ch.starter, "main.test.js": ch.tests };
  for (const name of ["main.js", "main.test.js"]) {
    if (!files[name]) continue;
    const parsed = await nodeRun(files, ["--check", name]);
    if (parsed.timedOut) return jsFailure(parsed);
    if (!parsed.ok) return `${name} does not parse:\n${jsFailure(parsed)}`;
  }
  if (check === "output") {
    const run = await nodeRun(files, ["main.js"]);
    if (run.timedOut) return jsFailure(run);
    return run.ok && normalise(run.stdout) === normalise(ch.expected) ? "starter already prints the expected output" : null;
  }
  if (!ch.tests) return null; // the learner writes the tests: nothing to fail yet
  const run = await nodeRun(files, ["--test"]);
  if (run.timedOut) return jsFailure(run);
  return run.ok ? "starter already passes its tests" : null;
}

function jsJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    const ex = lesson.example;
    const checks = [[`${at} › example`, () => jsSolutionError({ "main.js": ex.code }, ex.check ?? (ex.output != null ? "output" : "run"), ex.output)]];
    for (const ch of lesson.challenges) {
      checks.push([`${at} › ${ch.id} › starter`, () => jsStarterError(ch)]);
      checks.push([`${at} › ${ch.id} › solution`, () => jsSolutionError({ "main.js": ch.solution, "main.test.js": ch.tests ?? ch.solutionTest }, ch.check ?? "output", ch.expected)]);
    }
    return { count: checks.length, failures: await runSequentially(checks) };
  });
}

// ---------- TypeScript ----------

// Runs `tsc --noEmit` and/or node in one temp folder. `options` overrides tsconfig compilerOptions.
// Returns { tsc: { ok, codes, text }, node?: { ok, stdout, stderr } }; never throws.
async function tsRun(files, { options = {}, node = null } = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "practice-ts-"));
  try {
    await writeFile(path.join(dir, "package.json"), JS_PACKAGE);
    const compilerOptions = { ...TS_BASE_OPTIONS, typeRoots: [TS_TYPE_ROOTS], ...options };
    await writeFile(path.join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions, include: ["*.ts"] }));
    for (const [name, body] of Object.entries(files)) if (body) await writeFile(path.join(dir, name), body);
    const env = { ...process.env, NODE_OPTIONS: "", NO_COLOR: "1" };
    const result = {};
    try {
      await exec(TSC_BIN, ["-p", "tsconfig.json", "--pretty", "false"], { cwd: dir, timeout: TSC_TIMEOUT_MS, env });
      result.tsc = { ok: true, codes: [], text: "" };
    } catch (err) {
      const text = `${err.stdout ?? ""}${err.stderr ?? ""}`.trim();
      const timedOut = killedNote(err);
      result.tsc = { ok: false, timedOut: Boolean(timedOut), codes: timedOut ? [] : [...text.matchAll(/error (TS\d+)/g)].map((m) => m[1]), text: timedOut || text || err.message };
    }
    if (node) {
      try {
        const { stdout, stderr } = await exec("node", node, { cwd: dir, timeout: JS_TIMEOUT_MS, env });
        result.node = { ok: true, stdout, stderr };
      } catch (err) {
        const timedOut = killedNote(err);
        result.node = { ok: false, timedOut: Boolean(timedOut), stdout: err.stdout ?? "", stderr: timedOut || err.stderr || err.message || String(err) };
      }
    }
    return result;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const tsText = (text) => text.split("\n").slice(0, 15).join("\n");
const isSyntaxCode = (code) => Number(code.slice(2)) < 2000;

// Solutions (and examples) must type-check, then pass their check.
async function tsSolutionError(files, check, expected, options) {
  const nodeArgs = check === "types" ? null : check === "test" ? ["--test"] : ["main.ts"];
  const run = await tsRun(files, { options, node: nodeArgs });
  if (!run.tsc.ok) return `tsc failed:\n${tsText(run.tsc.text)}`;
  if (!run.node) return null;
  if (!run.node.ok) return errorText({ stderr: run.node.stderr, stdout: run.node.stdout });
  if (check === "test" || check === "run") return null;
  return normalise(run.node.stdout) === normalise(expected) ? null : outputDiff(expected, run.node.stdout);
}

// A starter must be valid syntax and must not already pass; "types" starters must fail tsc.
async function tsStarterError(ch, options) {
  const check = ch.check ?? "output";
  const files = { "main.ts": ch.starter, "main.test.ts": ch.tests };
  const run = await tsRun(files, { options, node: check === "types" ? null : check === "test" && ch.tests ? ["--test"] : check === "test" ? null : ["main.ts"] });
  if (run.tsc.timedOut || run.node?.timedOut) return errorText({ message: run.tsc.timedOut ? run.tsc.text : run.node.stderr });
  const syntax = run.tsc.codes.filter(isSyntaxCode);
  if (syntax.length) return `starter has a syntax error (${syntax.join(", ")}):\n${tsText(run.tsc.text)}`;
  const missing = (ch.starterErrors ?? []).filter((code) => !run.tsc.codes.includes(code));
  if (missing.length) return `starter should fail tsc with ${missing.join(", ")}, got: ${run.tsc.codes.join(", ") || "no errors"}`;
  if (check === "types") return run.tsc.ok ? "starter already type-checks" : null;
  if (!run.tsc.ok) return null; // a type error is a failing starter
  if (check === "output") return run.node?.ok && normalise(run.node.stdout) === normalise(ch.expected) ? "starter already prints the expected output" : null;
  return ch.tests && run.node?.ok ? "starter already passes its tests" : null;
}

function tsJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    const ex = lesson.example;
    const checks = [[`${at} › example`, () => tsSolutionError({ "main.ts": ex.code }, ex.check ?? (ex.output != null ? "output" : "types"), ex.output, ex.compilerOptions ?? lesson.compilerOptions)]];
    for (const ch of lesson.challenges) {
      const options = ch.compilerOptions ?? lesson.compilerOptions;
      checks.push([`${at} › ${ch.id} › starter`, () => tsStarterError(ch, options)]);
      checks.push([`${at} › ${ch.id} › solution`, () => tsSolutionError({ "main.ts": ch.solution, "main.test.ts": ch.tests ?? ch.solutionTest }, ch.check ?? "output", ch.expected, options)]);
    }
    return { count: checks.length, failures: await runSequentially(checks) };
  });
}

// ---------- React / Next.js (JSX) ----------

const JSX_BASE_OPTIONS = {
  target: "ES2023", module: "NodeNext", moduleResolution: "NodeNext",
  allowJs: true, jsx: "react-jsx", outDir: "dist", skipLibCheck: true,
};

async function jsxRun(files, { node = null } = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "practice-jsx-"));
  try {
    await symlink(path.join(ROOT, "node_modules"), path.join(dir, "node_modules"));
    await writeFile(path.join(dir, "package.json"), JS_PACKAGE);
    await writeFile(path.join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions: JSX_BASE_OPTIONS, include: ["*.jsx", "*.js"] }));
    for (const [name, body] of Object.entries(files)) if (body) await writeFile(path.join(dir, name), body);
    const env = { ...process.env, NODE_OPTIONS: "", NO_COLOR: "1" };
    const result = {};
    try {
      await exec(TSC_BIN, ["-p", "tsconfig.json", "--pretty", "false"], { cwd: dir, timeout: TSC_TIMEOUT_MS, env });
      result.tsc = { ok: true, text: "" };
    } catch (err) {
      const text = `${err.stdout ?? ""}${err.stderr ?? ""}`.trim();
      const timedOut = killedNote(err);
      result.tsc = { ok: false, timedOut: Boolean(timedOut), text: timedOut || text || err.message };
    }
    if (result.tsc.ok && node) {
      try {
        const { stdout, stderr } = await exec("node", node, { cwd: dir, timeout: JS_TIMEOUT_MS, env });
        result.node = { ok: true, stdout, stderr };
      } catch (err) {
        const timedOut = killedNote(err);
        result.node = { ok: false, timedOut: Boolean(timedOut), stdout: err.stdout ?? "", stderr: timedOut || err.stderr || err.message || String(err) };
      }
    }
    return result;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function jsxSolutionError(files, check, expected) {
  const nodeArgs = check === "test" ? ["--test", "dist/main.test.js"] : ["dist/main.js"];
  const run = await jsxRun(files, { node: nodeArgs });
  if (!run.tsc.ok) return `tsc failed:\n${tsText(run.tsc.text)}`;
  if (!run.node.ok) return errorText({ stderr: run.node.stderr, stdout: run.node.stdout });
  if (check === "test" || check === "run") return null;
  return normalise(run.node.stdout) === normalise(expected) ? null : outputDiff(expected, run.node.stdout);
}

async function jsxStarterError(ch) {
  const check = ch.check ?? "output";
  const files = { "main.jsx": ch.starter, "main.test.js": ch.tests };
  const nodeArgs = check === "test" ? (ch.tests ? ["--test", "dist/main.test.js"] : null) : ["dist/main.js"];
  const run = await jsxRun(files, { node: nodeArgs });
  if (run.tsc.timedOut || run.node?.timedOut) return errorText({ message: run.tsc.timedOut ? run.tsc.text : run.node.stderr });
  if (!run.tsc.ok) return `starter failed to compile:\n${tsText(run.tsc.text)}`;
  if (check === "output") {
    return run.node?.ok && normalise(run.node.stdout) === normalise(ch.expected) ? "starter already prints the expected output" : null;
  }
  return ch.tests && run.node?.ok ? "starter already passes its tests" : null;
}

function jsxJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    const ex = lesson.example;
    const checks = [[`${at} › example`, () => jsxSolutionError({ "main.jsx": ex.code }, ex.check ?? (ex.output != null ? "output" : "run"), ex.output)]];
    for (const ch of lesson.challenges) {
      checks.push([`${at} › ${ch.id} › starter`, () => jsxStarterError(ch)]);
      checks.push([`${at} › ${ch.id} › solution`, () => jsxSolutionError({ "main.jsx": ch.solution, "main.test.js": ch.tests ?? ch.solutionTest }, ch.check ?? "output", ch.expected)]);
    }
    return { count: checks.length, failures: await runSequentially(checks) };
  });
}

// ---------- SQL ----------

const psql = (db, args) => exec("psql", [...PSQL_FLAGS, "-d", db, ...args], { timeout: RUN_TIMEOUT_MS });

// Runs SQL from a file, exactly as learners do (`psql -f`): statements run one by one, so
// VACUUM, CREATE INDEX CONCURRENTLY and explicit BEGIN/COMMIT behave as they would for them.
async function psqlFile(db, sql) {
  const dir = await mkdtemp(path.join(tmpdir(), "practice-sql-"));
  try {
    const file = path.join(dir, "query.sql");
    await writeFile(file, sql);
    return await psql(db, ["-f", file]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const adminSql = (statement) => psql("postgres", ["-c", statement]);
const newDbName = () => `${DB_PREFIX}${randomBytes(6).toString("hex")}`;

async function withClone(template, fn) {
  const db = newDbName();
  await adminSql(`CREATE DATABASE ${db} TEMPLATE ${template}`);
  try {
    return await fn(db);
  } finally {
    await adminSql(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`).catch(() => {});
  }
}

async function sqlCheck(template, sql, { expected, verify } = {}) {
  try {
    return await withClone(template, async (db) => {
      const { stdout } = await psqlFile(db, sql);
      if (expected == null) return null;
      const got = verify ? (await psqlFile(db, verify)).stdout : stdout;
      return normalise(got) === normalise(expected) ? null : outputDiff(expected, got);
    });
  } catch (err) {
    return errorText(err);
  }
}

function sqlJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    const template = newDbName();
    try {
      await adminSql(`CREATE DATABASE ${template}`);
      await psqlFile(template, lesson.setup);
    } catch (err) {
      await adminSql(`DROP DATABASE IF EXISTS ${template} WITH (FORCE)`).catch(() => {});
      return { count: 1, failures: [{ label: `${at} › setup`, error: errorText(err) }] };
    }
    try {
      const ex = lesson.example;
      const exampleLabel = `${at} › example`;
      const checks = [[exampleLabel, retryOnce(exampleLabel, () => sqlCheck(template, ex.code, { expected: ex.output }))]];
      for (const ch of lesson.challenges) {
        const verify = (ch.check ?? "output") === "verify" ? ch.verify : null;
        const solutionLabel = `${at} › ${ch.id} › solution`;
        checks.push([`${at} › ${ch.id} › starter`, () => sqlCheck(template, ch.starter)]);
        checks.push([solutionLabel, retryOnce(solutionLabel, () => sqlCheck(template, ch.solution, { expected: ch.expected, verify }))]);
      }
      // One clone at a time: CREATE DATABASE ... TEMPLATE refuses a template another session is copying.
      return { count: checks.length, failures: await runSequentially(checks) };
    } finally {
      await adminSql(`DROP DATABASE IF EXISTS ${template} WITH (FORCE)`).catch(() => {});
    }
  });
}

// ---------- Redis ----------

const REDIS_IMAGE = "redis:7-alpine";
const REDIS_DB_COUNT = 64; // the container runs with --databases 64; each concurrent lesson owns one
// Commands that would leak across databases, block forever, or change the shared server.
const REDIS_BANNED = /^\s*(flushall|config|select|debug|shutdown|replicaof|slaveof|swapdb|move|migrate|wait|waitaof|monitor|subscribe|psubscribe|ssubscribe|acl|module|failover|cluster|save|bgsave|bgrewriteaof|client\s+(kill|pause)|script\s+flush|function\s+flush)\b/i;
const MAX_VERIFY_WAIT_MS = 3000;
let redisServer = null;
let redisStarting = null;

function redisCodeOf(lesson) {
  const named = [["setup", lesson.setup], ["example", lesson.example?.code]];
  for (const ch of lesson.challenges ?? []) {
    named.push([`${ch.id} starter`, ch.starter], [`${ch.id} solution`, ch.solution], [`${ch.id} verify`, ch.verify]);
  }
  return named.filter(([, code]) => code);
}

function bannedRedis(code) {
  for (const line of code.split("\n")) {
    if (line.trim().startsWith("#")) return `comment line (redis-cli would run it as a command): ${line.trim().slice(0, 50)}`;
    if (REDIS_BANNED.test(line)) return `command not allowed in runnable code: ${line.trim().slice(0, 50)}`;
  }
  return null;
}

async function startRedis() {
  const { stdout } = await exec("docker", ["run", "-d", "--rm", "--label", "practice-verify=1", "-p", "127.0.0.1:0:6379", REDIS_IMAGE, "redis-server", "--save", "", "--appendonly", "no", "--databases", String(REDIS_DB_COUNT)]);
  const id = stdout.trim();
  for (let i = 0; i < 50; i++) {
    try {
      const { stdout: pong } = await exec("docker", ["exec", id, "redis-cli", "ping"]);
      if (pong.trim() === "PONG") return { id, freeDbs: Array.from({ length: REDIS_DB_COUNT - 1 }, (_, n) => n + 1) };
    } catch { /* not accepting connections yet */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await exec("docker", ["stop", id]).catch(() => {});
  throw new Error("redis container did not become ready");
}

// Concurrent lessons all ask for the server at once: they must share one start, not race to make several.
const getRedis = () => {
  redisStarting ??= startRedis().then((server) => (redisServer = server));
  return redisStarting;
};

async function stopRedis() {
  const server = redisServer ?? (await redisStarting?.catch(() => null));
  redisServer = null;
  redisStarting = null;
  if (server) await exec("docker", ["stop", "-t", "1", server.id]).catch(() => {});
}

// Feeds `input` to redis-cli on stdin, as `redis-cli --no-raw -n N < file` does for learners.
function redisCli(db, input) {
  const call = exec("docker", ["exec", "-i", redisServer.id, "redis-cli", "--no-raw", "-n", String(db)], { timeout: RUN_TIMEOUT_MS });
  call.child.stdin.end(input.endsWith("\n") ? input : `${input}\n`);
  return call;
}

async function redisCheck(db, lesson, code, { expected, verify, waitMs = 0, allowError = false } = {}) {
  try {
    const loaded = await redisCli(db, lesson.setup);
    if (loaded.stdout.includes("(error)")) return `setup failed:\n${loaded.stdout}`;
    const { stdout } = await redisCli(db, code);
    if (expected == null) return null;
    if (!verify) return normalise(stdout) === normalise(expected) ? null : outputDiff(expected, stdout);
    if (!allowError && stdout.includes("(error)")) return `solution produced an error:\n${stdout}`;
    if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
    const got = (await redisCli(db, verify)).stdout;
    return normalise(got) === normalise(expected) ? null : outputDiff(expected, got);
  } catch (err) {
    return errorText(err);
  }
}

function redisJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    const server = await getRedis();
    while (server.freeDbs.length === 0) await new Promise((resolve) => setTimeout(resolve, 50));
    const db = server.freeDbs.shift();
    try {
      const ex = lesson.example;
      const checks = [[`${at} › example`, () => redisCheck(db, lesson, ex.code, { expected: ex.output })]];
      for (const ch of lesson.challenges) {
        const verify = (ch.check ?? "output") === "verify" ? ch.verify : null;
        const wait = Math.min(ch.verifyAfterMs ?? 0, MAX_VERIFY_WAIT_MS);
        checks.push([`${at} › ${ch.id} › starter`, () => redisCheck(db, lesson, ch.starter)]);
        checks.push([`${at} › ${ch.id} › solution`, () => redisCheck(db, lesson, ch.solution, { expected: ch.expected, verify, waitMs: wait, allowError: ch.allowError })]);
      }
      return { count: checks.length, failures: await runSequentially(checks) };
    } finally {
      server.freeDbs.push(db);
    }
  });
}

// ---------- MongoDB ----------

const MONGO_IMAGE = "mongo:7.0";
const MONGO_DB_PREFIX = "practice_verify_";
// Anything that would leave the lesson's database, change the shared server, or hang the run.
const MONGO_BANNED = /\b(getSiblingDB|getDB|adminCommand|shutdownServer|setParameter|currentOp|killOp|fsync|createUser|dropUser|connect|require|load)\s*\(|\bnew\s+Mongo\b|^\s*use\s+\w|\b(rs|sh)\.\w|\bprocess\.|\binto\s*:\s*\{\s*db\b/m;
let mongoServer = null;
let mongoStarting = null;
let mongoDbSequence = 0;

function mongoCodeOf(lesson) {
  const named = [["setup", lesson.setup], ["example", lesson.example?.code]];
  for (const ch of lesson.challenges ?? []) {
    named.push([`${ch.id} starter`, ch.starter], [`${ch.id} solution`, ch.solution], [`${ch.id} verify`, ch.verify]);
  }
  return named.filter(([, code]) => code);
}

// Setup runs in its own session before every answer, so it must reset the database and declare nothing.
function mongoSetupErrors(at, lesson) {
  if (!lesson.setup) return [];
  const errors = [];
  if (!/^\s*db\.dropDatabase\(\)/.test(lesson.setup)) errors.push(`${at}: mongodb setup must start with db.dropDatabase()`);
  if (/^\s*(const|let|var|function|class)\b/m.test(lesson.setup)) errors.push(`${at}: mongodb setup must not declare variables or functions`);
  return errors;
}

function bannedMongo(code, isSetup) {
  const banned = MONGO_BANNED.exec(code);
  if (banned) return `not allowed in runnable code: ${banned[0].trim().slice(0, 50)}`;
  if (!isSetup && /\bdropDatabase\b/.test(code)) return "dropDatabase is only allowed as the first line of a lesson's setup";
  return null;
}

async function startMongo() {
  const { stdout } = await exec("docker", ["run", "-d", "--rm", "--label", "practice-verify=1", MONGO_IMAGE, "--replSet", "rs0"]);
  const id = stdout.trim();
  const probe = "try { print(rs.status().myState) } catch (e) { rs.initiate(); print(0) }";
  for (let i = 0; i < 120; i++) {
    try {
      const { stdout: state } = await exec("docker", ["exec", id, "mongosh", "--quiet", "--eval", probe]);
      if (state.trim() === "1") return { id };
    } catch { /* not accepting connections yet */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await exec("docker", ["stop", "-t", "1", id]).catch(() => {});
  throw new Error("mongo container did not become a primary");
}

// Concurrent lessons all ask for the server at once: they must share one start, not race to make several.
const getMongo = () => {
  mongoStarting ??= startMongo().then((server) => (mongoServer = server));
  return mongoStarting;
};

async function stopMongo() {
  const server = mongoServer ?? (await mongoStarting?.catch(() => null));
  mongoServer = null;
  mongoStarting = null;
  if (server) await exec("docker", ["stop", "-t", "1", server.id]).catch(() => {});
}

// Feeds `input` to `mongosh --quiet <db> --file`, the way learners run a file. Rejects if the script throws.
function mongoRun(db, input) {
  const call = exec("docker", ["exec", "-i", mongoServer.id, "mongosh", "--quiet", db, "--file", "/dev/stdin"], { timeout: RUN_TIMEOUT_MS });
  call.child.stdin.end(input.endsWith("\n") ? input : `${input}\n`);
  return call;
}

// check "output": the answer's stdout is `expected`. check "verify": run the answer, then `verify`, whose stdout is `expected`.
async function mongoSolutionError(db, lesson, code, { expected, verify }) {
  try {
    await mongoRun(db, lesson.setup);
    const { stdout } = await mongoRun(db, code);
    if (expected == null) return null;
    const got = verify ? (await mongoRun(db, verify)).stdout : stdout;
    return normalise(got) === normalise(expected) ? null : outputDiff(expected, got);
  } catch (err) {
    return errorText(err);
  }
}

// A starter must run without throwing and must not already do what the challenge asks.
async function mongoStarterError(db, lesson, ch) {
  try {
    await mongoRun(db, lesson.setup);
    const { stdout } = await mongoRun(db, ch.starter);
    const got = ch.check === "verify" ? (await mongoRun(db, ch.verify)).stdout : stdout;
    return normalise(got) === normalise(ch.expected) ? "starter already produces the expected output" : null;
  } catch (err) {
    return `starter does not run cleanly:\n${errorText(err)}`;
  }
}

function mongoJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    await getMongo();
    const db = `${MONGO_DB_PREFIX}${mongoDbSequence++}`;
    try {
      const ex = lesson.example;
      const exampleLabel = `${at} › example`;
      const checks = [[exampleLabel, retryOnce(exampleLabel, () => mongoSolutionError(db, lesson, ex.code, { expected: ex.output }))]];
      for (const ch of lesson.challenges) {
        const verify = ch.check === "verify" ? ch.verify : null;
        const solutionLabel = `${at} › ${ch.id} › solution`;
        checks.push([`${at} › ${ch.id} › starter`, () => mongoStarterError(db, lesson, ch)]);
        checks.push([solutionLabel, retryOnce(solutionLabel, () => mongoSolutionError(db, lesson, ch.solution, { expected: ch.expected, verify }))]);
      }
      return { count: checks.length, failures: await runSequentially(checks) };
    } finally {
      await mongoRun(db, "db.dropDatabase()").catch(() => {});
    }
  });
}

// ---------- Linux & Bash ----------

const LINUX_IMAGE = "practice-linux:1";
const LINUX_DOCKERFILE = path.join(ROOT, "scripts", "practice-images", "linux.Dockerfile");
const SHELL_TIMEOUT_MS = 180_000;
let linuxImageReady = null;

// Built once per run from scripts/practice-images/linux.Dockerfile (the same file learners build), cached by Docker.
const ensureLinuxImage = () => {
  linuxImageReady ??= exec("docker", ["build", "-q", "-t", LINUX_IMAGE, "-f", LINUX_DOCKERFILE, path.dirname(LINUX_DOCKERFILE)], { timeout: RUN_TIMEOUT_MS });
  return linuxImageReady;
};

const b64 = (text) => Buffer.from(text ?? "").toString("base64");

// One throwaway container per check: no network, capped memory and processes, as the unprivileged `learner` user.
// setup.sh runs silently first, then answer.sh, then check.sh when there is one; each is its own bash process,
// exactly like learners running `bash setup.sh`, `bash answer.sh`, `bash check.sh` in that container.
async function shellRun(setup, answer, verify) {
  const script = [
    `echo ${b64(setup)} | base64 -d > /tmp/setup.sh`,
    `echo ${b64(answer)} | base64 -d > answer.sh`,
    `echo ${b64(verify)} | base64 -d > /tmp/check.sh`,
    `bash /tmp/setup.sh > /tmp/setup.log 2>&1 || { echo "__SETUP_FAILED__"; cat /tmp/setup.log; exit 97; }`,
    `bash answer.sh > /tmp/out 2> /tmp/err; code=$?`,
    verify ? `bash /tmp/check.sh` : `cat /tmp/out`,
    `if [ "$code" != 0 ]; then echo "__EXIT_\${code}__" >&2; cat /tmp/err >&2; fi`,
  ].join("\n");
  const call = exec("docker", ["run", "--rm", "-i", "--label", "practice-verify=1", "--network", "none", "--memory", "256m", "--pids-limit", "256", "-u", "learner", LINUX_IMAGE, "bash", "-s"], { timeout: SHELL_TIMEOUT_MS });
  call.child.stdin.end(script);
  const { stdout, stderr } = await call;
  if (stdout.startsWith("__SETUP_FAILED__")) throw new Error(`setup failed:\n${stdout}`);
  const exit = /__EXIT_(\d+)__/.exec(stderr);
  return { stdout, exitCode: exit ? Number(exit[1]) : 0, stderr: stderr.replace(/__EXIT_\d+__\n?/, "") };
}

// "output": stdout equals `expected`. "verify": check.sh prints `expected` after the answer ran. A non-zero exit
// fails unless the challenge sets `allowExit` (teaching exit codes).
async function shellSolutionError(lesson, code, { expected, verify, allowExit = false }) {
  try {
    const run = await shellRun(lesson.setup, code, verify);
    if (run.exitCode && !allowExit) return `exited with ${run.exitCode}:\n${run.stderr.trim()}`;
    return normalise(run.stdout) === normalise(expected) ? null : outputDiff(expected, run.stdout);
  } catch (err) {
    return errorText(err);
  }
}

async function shellStarterError(lesson, ch) {
  try {
    const run = await shellRun(lesson.setup, ch.starter, ch.check === "verify" ? ch.verify : null);
    if (/syntax error/.test(run.stderr)) return `starter has a syntax error:\n${run.stderr.trim()}`;
    return normalise(run.stdout) === normalise(ch.expected) ? "starter already produces the expected output" : null;
  } catch (err) {
    return `starter does not run cleanly:\n${errorText(err)}`;
  }
}

function shellJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    await ensureLinuxImage();
    const ex = lesson.example;
    const checks = [[`${at} › example`, () => shellSolutionError(lesson, ex.code, { expected: ex.output, allowExit: ex.allowExit })]];
    for (const ch of lesson.challenges) {
      const verify = ch.check === "verify" ? ch.verify : null;
      checks.push([`${at} › ${ch.id} › starter`, () => shellStarterError(lesson, ch)]);
      checks.push([`${at} › ${ch.id} › solution`, () => shellSolutionError(lesson, ch.solution, { expected: ch.expected, verify, allowExit: ch.allowExit })]);
    }
    return { count: checks.length, failures: await runSequentially(checks) };
  });
}

// ---------- Docker ----------

const BUILD_TIMEOUT_MS = 600_000;
const builtImages = new Set();

// Builds `files` (a Dockerfile plus any context files) into a labelled throwaway image. Network is allowed for the
// build only (base images, package installs); the image then runs with --network none.
async function dockerBuild(files) {
  const dir = await mkdtemp(path.join(tmpdir(), "practice-docker-"));
  const tag = `practice-verify-${randomBytes(6).toString("hex")}`;
  try {
    for (const [name, body] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, name)), { recursive: true });
      await writeFile(path.join(dir, name), body);
    }
    await exec("docker", ["build", "-q", "--label", "practice-verify=1", "-t", tag, dir], { timeout: BUILD_TIMEOUT_MS, env: { ...process.env, DOCKER_BUILDKIT: "1" } });
    builtImages.add(tag);
    return tag;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// What a Docker challenge's check sees: the image's `docker image inspect` JSON (with SizeMB added) on stdin of `verify`,
// run with jq in the practice image. `run` output is the container's stdout for `docker run --rm <image> ...args`.
async function dockerCheck(files, { run = [], expected, verify }) {
  let tag;
  try {
    tag = await dockerBuild(files);
  } catch (err) {
    err.stage = "build";
    throw err;
  }
  try {
    if (!verify) {
      const { stdout } = await exec("docker", ["run", "--rm", "--network", "none", "--label", "practice-verify=1", tag, ...run], { timeout: SHELL_TIMEOUT_MS });
      return { got: stdout };
    }
    const { stdout: inspect } = await exec("docker", ["image", "inspect", tag]);
    const [info] = JSON.parse(inspect);
    info.SizeMB = Math.round(info.Size / 1e6);
    const call = exec("docker", ["run", "--rm", "-i", "--network", "none", LINUX_IMAGE, "bash", "-c", verify], { timeout: SHELL_TIMEOUT_MS });
    call.child.stdin.end(JSON.stringify(info));
    return { got: (await call).stdout };
  } finally {
    builtImages.delete(tag);
    await exec("docker", ["rmi", "-f", tag]).catch(() => {});
  }
}

// Build context: lesson files, then challenge files, then starterFiles / solutionFiles (e.g. a .dockerignore the learner writes).
const dockerFiles = (lesson, ch, which) => ({ ...(lesson.files ?? {}), ...(ch.files ?? {}), ...(ch[`${which}Files`] ?? {}), Dockerfile: ch[which] });

async function dockerSolutionError(files, opts) {
  try {
    const { got } = await dockerCheck(files, opts);
    return normalise(got) === normalise(opts.expected) ? null : outputDiff(opts.expected, got);
  } catch (err) {
    return errorText(err);
  }
}

// A Docker starter must build and must not already pass. A container that fails at run time is fine: often that
// failure (a wrong ENTRYPOINT, a missing file) is exactly what the challenge asks the learner to fix.
async function dockerStarterError(files, opts) {
  try {
    const { got } = await dockerCheck(files, opts);
    return normalise(got) === normalise(opts.expected) ? "starter already produces the expected output" : null;
  } catch (err) {
    return err.stage === "build" ? `starter does not build:\n${errorText(err)}` : null;
  }
}

function dockerJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    await ensureLinuxImage();
    const ex = lesson.example;
    const checks = [[`${at} › example`, () => dockerSolutionError({ ...(lesson.files ?? {}), ...(ex.files ?? {}), Dockerfile: ex.code }, { run: ex.run, expected: ex.output, verify: ex.verify })]];
    for (const ch of lesson.challenges) {
      const opts = { run: ch.run, expected: ch.expected, verify: ch.check === "verify" ? ch.verify : null };
      checks.push([`${at} › ${ch.id} › starter`, () => dockerStarterError(dockerFiles(lesson, ch, "starter"), opts)]);
      checks.push([`${at} › ${ch.id} › solution`, () => dockerSolutionError(dockerFiles(lesson, ch, "solution"), opts)]);
    }
    return { count: checks.length, failures: await runSequentially(checks) };
  });
}

async function removeBuiltImages() {
  await Promise.all([...builtImages].map((tag) => exec("docker", ["rmi", "-f", tag]).catch(() => {})));
}

// ---------- Kafka (Go) ----------

const KAFKA_IMAGE = "apache/kafka:3.9.1";
let kafkaServer = null;
let kafkaStarting = null;
let kafkaKit = null;

// kit.go and the pinned kafka-go version live with the track, so learners and the verifier use the same files.
const loadKafkaKit = async () => {
  kafkaKit ??= import(pathToFileURL(path.join(ROOT, "src/data/practice/kafka/kit.js")).href);
  return kafkaKit;
};

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

// A single-node KRaft broker. Kafka hands clients the *advertised* address to reconnect to, so the host port is chosen
// first and advertised as-is; a random docker port would send clients to the wrong place.
async function startKafka() {
  const port = await freePort();
  const env = {
    KAFKA_NODE_ID: "1",
    KAFKA_PROCESS_ROLES: "broker,controller",
    KAFKA_LISTENERS: "PLAINTEXT://:9092,CONTROLLER://:9093",
    KAFKA_ADVERTISED_LISTENERS: `PLAINTEXT://127.0.0.1:${port}`,
    KAFKA_CONTROLLER_LISTENER_NAMES: "CONTROLLER",
    KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: "CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT",
    KAFKA_CONTROLLER_QUORUM_VOTERS: "1@localhost:9093",
    KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: "1",
    KAFKA_TRANSACTION_STATE_LOG_REPLICATION_FACTOR: "1",
    KAFKA_TRANSACTION_STATE_LOG_MIN_ISR: "1",
    KAFKA_GROUP_INITIAL_REBALANCE_DELAY_MS: "0",
    KAFKA_NUM_PARTITIONS: "1",
  };
  const args = ["run", "-d", "--rm", "--label", "practice-verify=1", "-p", `127.0.0.1:${port}:9092`];
  for (const [k, v] of Object.entries(env)) args.push("-e", `${k}=${v}`);
  const { stdout } = await exec("docker", [...args, KAFKA_IMAGE]);
  const id = stdout.trim();
  for (let i = 0; i < 120; i++) {
    try {
      await exec("docker", ["exec", id, "/opt/kafka/bin/kafka-topics.sh", "--bootstrap-server", "localhost:9092", "--list"], { timeout: 20_000 });
      return { id, broker: `127.0.0.1:${port}` };
    } catch { /* not ready yet */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await exec("docker", ["stop", "-t", "1", id]).catch(() => {});
  throw new Error("kafka container did not become ready");
}

const getKafka = () => {
  kafkaStarting ??= startKafka().then((server) => (kafkaServer = server));
  return kafkaStarting;
};

async function stopKafka() {
  const server = kafkaServer ?? (await kafkaStarting?.catch(() => null));
  kafkaServer = null;
  kafkaStarting = null;
  if (server) await exec("docker", ["stop", "-t", "1", server.id]).catch(() => {});
}

// Like goRun, plus kit.go and a go.mod pinned to the track's kafka-go version. Every run gets its own TOPIC_PREFIX,
// so checks running in parallel (and re-runs) never see each other's topics or consumer groups.
async function kafkaGoRun(code, check, expected) {
  const { KIT_GO, KAFKA_GO_VERSION } = await loadKafkaKit();
  const { broker } = await getKafka();
  const dir = await mkdtemp(path.join(tmpdir(), "practice-kafka-"));
  try {
    await writeFile(path.join(dir, "go.mod"), `${GO_MOD}\nrequire github.com/segmentio/kafka-go ${KAFKA_GO_VERSION}\n`);
    await writeFile(path.join(dir, "kit.go"), KIT_GO);
    await writeFile(path.join(dir, "main.go"), code);
    const env = {
      ...process.env, GOTOOLCHAIN: "local", GOFLAGS: "-mod=mod",
      KAFKA_BROKERS: broker, TOPIC_PREFIX: `pv${randomBytes(4).toString("hex")}-`,
    };
    const opts = { cwd: dir, timeout: RUN_TIMEOUT_MS, env };
    await exec("go", ["vet", "./..."], opts);
    if (check === "vet") return null;
    const { stdout } = await exec("go", ["run", "."], opts);
    return normalise(stdout) === normalise(expected) ? null : outputDiff(expected, stdout);
  } catch (err) {
    return errorText(err);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function kafkaJobs(source, level) {
  return level.lessons.map((lesson) => async () => {
    const at = `${source} › ${lesson.id}`;
    const ex = lesson.example;
    const exampleLabel = `${at} › example`;
    const checks = [[exampleLabel, retryOnce(exampleLabel, () => kafkaGoRun(ex.code, ex.output != null ? "output" : "vet", ex.output))]];
    for (const ch of lesson.challenges) {
      // Starters must compile (like the Go track); solutions run against the broker and must print `expected`.
      checks.push([`${at} › ${ch.id} › starter`, () => kafkaGoRun(ch.starter, "vet")]);
      const label = `${at} › ${ch.id} › solution`;
      checks.push([label, retryOnce(label, () => kafkaGoRun(ch.solution, ch.check ?? "output", ch.expected))]);
    }
    return { count: checks.length, failures: await runSequentially(checks) };
  });
}

// ---------- runner ----------

async function pool(jobs, size) {
  const failures = [];
  let next = 0;
  let done = 0;
  let checked = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const result = await job();
      done++;
      checked += result.count;
      failures.push(...result.failures);
      if (process.stdout.isTTY) process.stdout.write(`\r${done}/${jobs.length} lessons, ${checked} programs checked, ${failures.length} failed`);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
  if (process.stdout.isTTY) process.stdout.write("\n");
  return { failures, checked };
}

const levels = await loadLevels(process.argv.slice(2));
const schema = levels.flatMap(schemaErrors);
if (schema.length) {
  console.error(`Schema errors:\n${schema.map((e) => `  ✗ ${e}`).join("\n")}`);
  process.exit(1);
}

const jobMakers = { sql: sqlJobs, redis: redisJobs, mongo: mongoJobs, shell: shellJobs, docker: dockerJobs, kafka: kafkaJobs, js: jsJobs, ts: tsJobs, jsx: jsxJobs, go: goJobs };
const jobs = levels.flatMap(({ source, trackId, level }) => jobMakers[langOf(trackId)](source, level));
console.log(`Verifying ${jobs.length} lessons…`);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await Promise.all([stopRedis(), stopMongo(), stopKafka(), removeBuiltImages()]);
    process.exit(130);
  });
}

let result;
try {
  // Half the cores by default: several runners (tsc, docker builds, Kafka, Go compiles) are heavy, and one job per core
  // overloaded a laptop into timeouts once ten tracks ran together. PRACTICE_VERIFY_JOBS overrides it.
  const jobsWanted = Number(process.env.PRACTICE_VERIFY_JOBS) || Math.max(2, Math.floor(availableParallelism() / 2));
  result = await pool(jobs, jobsWanted);
} finally {
  await Promise.all([stopRedis(), stopMongo(), stopKafka(), removeBuiltImages()]);
}
const { failures, checked } = result;
for (const f of failures) console.error(`\n✗ ${f.label}\n${f.error.replace(/^/gm, "    ")}`);
if (failures.length) process.exit(1);
if (flakyRetries.length) console.warn(`⚠ ${flakyRetries.length} check(s) passed only on retry (load-sensitive):\n${flakyRetries.map((l) => `    ${l}`).join("\n")}`);
console.log(`✓ All practice code passes its checks (${checked} programs).`);
