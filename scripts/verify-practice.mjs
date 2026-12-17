// Compiles and runs every Go snippet in the Practice Lab so no lesson ships broken code.
// For each lesson: the worked example runs (its stdout must match `output`), every starter
// must compile, and every solution must pass its check (output / test / vet).
// Usage: npm run practice:verify                       — every track
//        npm run practice:verify -- src/data/practice/go/level2.js   — just those level files
// Needs the Go toolchain on PATH.
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "..");
const GO_MOD = "module practice\n\ngo 1.24\n";
const RUN_TIMEOUT_MS = 120_000;
const CHECKS = new Set(["output", "test", "vet"]);
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const normalise = (text) => text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();

async function loadLevels(args) {
  if (args.length === 0) {
    const { TRACKS } = await import(pathToFileURL(path.join(ROOT, "src/data/practice/index.js")).href);
    return TRACKS.flatMap((t) => t.levels.map((level) => ({ source: `${t.id}/${level.id}`, level })));
  }
  return Promise.all(args.map(async (file) => {
    const mod = await import(pathToFileURL(path.resolve(file)).href);
    return { source: path.relative(ROOT, path.resolve(file)), level: mod.default };
  }));
}

function schemaErrors(source, level) {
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
      if (!CHECKS.has(check)) errors.push(`${cat}: unknown check "${check}"`);
      if (check === "output" && ch.expected == null) errors.push(`${cat}: check "output" needs expected`);
      if (check === "test" && !ch.tests && !ch.solutionTest) errors.push(`${cat}: check "test" needs tests or solutionTest`);
    }
  }
  return errors;
}

async function goRun(files, check, expected) {
  const dir = await mkdtemp(path.join(tmpdir(), "practice-"));
  try {
    await writeFile(path.join(dir, "go.mod"), GO_MOD);
    for (const [name, body] of Object.entries(files)) if (body) await writeFile(path.join(dir, name), body);
    const opts = { cwd: dir, timeout: RUN_TIMEOUT_MS, env: { ...process.env, GOTOOLCHAIN: "local", GOFLAGS: "-mod=mod" } };
    if (check === "vet") {
      await run("go", ["vet", "./..."], opts);
      return null;
    }
    if (check === "test") {
      await run("go", ["vet", "./..."], opts);
      await run("go", ["test", "-count=1", "./..."], opts);
      return null;
    }
    const { stdout } = await run("go", ["run", "."], opts);
    if (normalise(stdout) !== normalise(expected)) {
      return `stdout differs\n--- expected\n${normalise(expected)}\n--- got\n${normalise(stdout)}`;
    }
    return null;
  } catch (err) {
    return (err.stderr || err.stdout || err.message || String(err)).trim().split("\n").slice(0, 15).join("\n");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function jobsFor(source, level) {
  return level.lessons.flatMap((lesson) => {
    const at = `${source} › ${lesson.id}`;
    const ex = lesson.example;
    const exampleCheck = ex.check ?? (ex.output != null ? "output" : "vet");
    const jobs = [{ label: `${at} › example`, run: () => goRun({ "main.go": ex.code }, exampleCheck, ex.output) }];
    for (const ch of lesson.challenges) {
      const check = ch.check ?? "output";
      jobs.push({ label: `${at} › ${ch.id} › starter`, run: () => goRun({ "main.go": ch.starter, "main_test.go": ch.tests }, "vet") });
      jobs.push({
        label: `${at} › ${ch.id} › solution`,
        run: () => goRun({ "main.go": ch.solution, "main_test.go": ch.tests ?? ch.solutionTest }, check, ch.expected),
      });
    }
    return jobs;
  });
}

async function pool(jobs, size) {
  const failures = [];
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const error = await job.run();
      done++;
      if (error) failures.push({ label: job.label, error });
      if (process.stdout.isTTY) process.stdout.write(`\r${done}/${jobs.length} checked, ${failures.length} failed`);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
  if (process.stdout.isTTY) process.stdout.write("\n");
  return failures;
}

const levels = await loadLevels(process.argv.slice(2));
const schema = levels.flatMap(({ source, level }) => schemaErrors(source, level));
if (schema.length) {
  console.error(`Schema errors:\n${schema.map((e) => `  ✗ ${e}`).join("\n")}`);
  process.exit(1);
}

const jobs = levels.flatMap(({ source, level }) => jobsFor(source, level));
const lessonTotal = levels.reduce((n, { level }) => n + level.lessons.length, 0);
console.log(`Verifying ${lessonTotal} lessons (${jobs.length} Go programs)…`);
const failures = await pool(jobs, Math.max(2, availableParallelism() - 1));
for (const f of failures) console.error(`\n✗ ${f.label}\n${f.error.replace(/^/gm, "    ")}`);
if (failures.length) process.exit(1);
console.log("✓ All practice code compiles and passes its checks.");
