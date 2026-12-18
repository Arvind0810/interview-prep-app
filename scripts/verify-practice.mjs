// Runs every snippet in the Practice Lab so no lesson ships broken code.
//
// Go tracks (go, dsa): the worked example runs (stdout must match `output`), every starter must
// compile (`go vet`), and every solution must pass its check (output / test / vet).
// SQL track (sql): each lesson's `setup` is loaded into a template database; every example,
// starter and solution then runs with psql against a fresh clone of it. Solutions must match
// `expected` (check "output"), or leave the database so that the `verify` query does (check "verify").
//
// Usage: npm run practice:verify                                 — every track
//        npm run practice:verify -- src/data/practice/sql/level2.js — just those level files
// Needs the Go toolchain, and for SQL a local PostgreSQL reachable by psql (PG* env vars respected).
// It only ever creates and drops databases named practice_verify_*.
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "..");
const GO_MOD = "module practice\n\ngo 1.24\n";
const RUN_TIMEOUT_MS = 120_000;
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SQL_TRACKS = new Set(["sql"]);
const CHECKS = { go: new Set(["output", "test", "vet"]), sql: new Set(["output", "verify"]) };
const DB_PREFIX = "practice_verify_";
// Same flags the lessons tell learners to use: ignore ~/.psqlrc, no command tags, stop on error.
const PSQL_FLAGS = ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-P", "pager=off"];

// Trailing spaces and surrounding blank lines are ignored; leading spaces are not, so a psql
// header that lost its alignment still fails.
const normalise = (text) =>
  text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").replace(/^\n+|\n+$/g, "");
const errorText = (err) => (err.stderr || err.stdout || err.message || String(err)).trim().split("\n").slice(0, 15).join("\n");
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

const langOf = (trackId) => (SQL_TRACKS.has(trackId) ? "sql" : "go");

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
    if (lang === "sql" && !lesson.setup) errors.push(`${at}: SQL lessons need setup`);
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
      const checks = [[`${at} › example`, () => sqlCheck(template, ex.code, { expected: ex.output })]];
      for (const ch of lesson.challenges) {
        const verify = (ch.check ?? "output") === "verify" ? ch.verify : null;
        checks.push([`${at} › ${ch.id} › starter`, () => sqlCheck(template, ch.starter)]);
        checks.push([`${at} › ${ch.id} › solution`, () => sqlCheck(template, ch.solution, { expected: ch.expected, verify })]);
      }
      // One clone at a time: CREATE DATABASE ... TEMPLATE refuses a template another session is copying.
      return { count: checks.length, failures: await runSequentially(checks) };
    } finally {
      await adminSql(`DROP DATABASE IF EXISTS ${template} WITH (FORCE)`).catch(() => {});
    }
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

const jobs = levels.flatMap(({ source, trackId, level }) =>
  langOf(trackId) === "sql" ? sqlJobs(source, level) : goJobs(source, level)
);
console.log(`Verifying ${jobs.length} lessons…`);
const { failures, checked } = await pool(jobs, Math.max(2, availableParallelism() - 1));
for (const f of failures) console.error(`\n✗ ${f.label}\n${f.error.replace(/^/gm, "    ")}`);
if (failures.length) process.exit(1);
console.log(`✓ All practice code passes its checks (${checked} programs).`);
