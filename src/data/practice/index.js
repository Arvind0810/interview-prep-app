// Practice Lab — tracks of hands-on lessons (theory → worked example → step-by-step challenges).
// Content files are plain data with no imports besides each other, so both Next.js and
// `npm run practice:verify` (which compiles and runs every snippet with the Go toolchain) can load them.
//
// Schema
// track   { id, label, tagline, description, icon, runtime, levels: level[] }
// runtime { lang: "go" | "sql" | "redis" | "javascript" | "typescript" | "mongodb" | "shell" | "docker", file, testFile?, setupFile?, checkFile?, loadCommand?, exampleHint,
//           run: { [check]: command }, setup } — how the learner runs code for this track; the UI shows it,
//           the verifier mirrors it.
// level   { id, title, summary, lessons: lesson[] }
// lesson  { id (unique within its track, kebab-case), title, summary, minutes, setup? (SQL tracks:
//           creates and seeds the lesson's tables or keys; re-run to reset; Redis setup starts with FLUSHDB), theory: block[], example, challenges: challenge[], interview?: { q, a }[] }
// block   { type: "p" | "tip" | "warn", text } | { type: "list", items: string[] }
//         | { type: "code", code, label? }        — theory code is illustrative and not run
//         | { type: "h", text }                    — a sub-heading inside the theory
// example { title, code, output?, check?, notes?: string[] } — a complete program (main.go / main.js / query.sql) that is run
// challenge {
//   id, title, task,
//   starter,          — code given to the learner; Go: must compile (`go vet`), SQL: must run without error
//   check?,           — "output" (default: run it, stdout must equal `expected`)
//                       Go: | "test" (`go test ./...` must pass) | "vet" (compiles; for servers / non-deterministic programs)
//                       JavaScript: | "test" (`node --test` must pass; tests in main.test.js)
//                       TypeScript: every solution must pass `tsc --noEmit` first; then "output" (node main.ts stdout),
//                         "test" (node --test on main.test.ts) or | "types" (tsc alone; `@ts-expect-error` lines prove a type rejects bad input)
//                       Linux: "verify" runs check.sh after answer.sh; Docker: "verify" pipes `docker image inspect` JSON to a jq script
//                       SQL / Redis / MongoDB: | "verify" (run the solution, then `verify`; the verify output must equal `expected`)
//   verify?,          — SQL / Redis / MongoDB: the check commands for check "verify"
//   starterErrors?,   — TypeScript: TS codes (e.g. ["TS2322"]) the starter must fail tsc with
//   compilerOptions?, — TypeScript: tsconfig compilerOptions overrides for this challenge (also allowed on a lesson / its example)
//   verifyAfterMs?,   — Redis: wait this long (max 3000) between the solution and `verify` (expiry checks)
//   allowError?,      — Redis: the solution may print "(error)" (teaching an error reply)
//   expected?,        — stdout for check "output", or of the verify query for check "verify"
//   tests?,           — Go: main_test.go handed to the learner to make pass
//   hints: string[], solution, solutionTest? (Go: main_test.go the learner writes),
//   explain,          — why the solution works / what to notice
//   leetcode?,        — LeetCode slug for further practice
// }
// Text fields support `inline code` with backticks and **bold** with double asterisks.
import { challengeKey } from "./keys.js";
import goTrack from "./go/index.js";
import dsaTrack from "./dsa/index.js";
import sqlTrack from "./sql/index.js";
import redisTrack from "./redis/index.js";
import javascriptTrack from "./javascript/index.js";
import typescriptTrack from "./typescript/index.js";
import reactTrack from "./react/index.js";
import nextjsTrack from "./nextjs/index.js";
import mongodbTrack from "./mongodb/index.js";
import linuxTrack from "./linux/index.js";
import dockerTrack from "./docker/index.js";
import kafkaTrack from "./kafka/index.js";

export const TRACKS = [goTrack, dsaTrack, sqlTrack, redisTrack, javascriptTrack, typescriptTrack, reactTrack, nextjsTrack, mongodbTrack, linuxTrack, dockerTrack, kafkaTrack];

export const findTrack = (trackId) => TRACKS.find((t) => t.id === trackId);

export { challengeKey };

// Every lesson of a track in course order, each tagged with its level.
export function lessonsOf(track) {
  return track.levels.flatMap((level, levelIndex) =>
    level.lessons.map((lesson) => ({ ...lesson, level, levelIndex }))
  );
}

export function findLesson(trackId, lessonId) {
  const track = findTrack(trackId);
  if (!track) return null;
  const all = lessonsOf(track);
  const index = all.findIndex((l) => l.id === lessonId);
  if (index < 0) return null;
  return { track, lesson: all[index], prev: all[index - 1] ?? null, next: all[index + 1] ?? null, index, total: all.length };
}

export const challengeCount = (lessons) => lessons.reduce((n, l) => n + l.challenges.length, 0);

export function solvedIn(trackId, lesson, solved) {
  return lesson.challenges.filter((c) => solved.has(challengeKey(trackId, lesson.id, c.id))).length;
}

export const isLessonDone = (trackId, lesson, solved) =>
  lesson.challenges.length > 0 && solvedIn(trackId, lesson, solved) === lesson.challenges.length;

// Titles and ids only: what the roadmap page needs, without shipping lesson bodies to the browser.
export function practiceOutline() {
  return TRACKS.map(({ id, label, tagline, description, icon, runtime, levels }) => ({
    id, label, tagline, description, icon, runtime,
    levels: levels.map((level) => ({
      id: level.id,
      title: level.title,
      summary: level.summary,
      lessons: level.lessons.map((l) => ({
        id: l.id, title: l.title, summary: l.summary, minutes: l.minutes ?? null,
        challengeIds: l.challenges.map((c) => c.id),
      })),
    })),
  }));
}
