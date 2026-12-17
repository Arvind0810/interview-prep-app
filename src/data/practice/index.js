// Practice Lab — tracks of hands-on lessons (theory → worked example → step-by-step challenges).
// Content files are plain data with no imports besides each other, so both Next.js and
// `npm run practice:verify` (which compiles and runs every snippet with the Go toolchain) can load them.
//
// Schema
// track   { id, label, tagline, description, icon, levels: level[] }
// level   { id, title, summary, lessons: lesson[] }
// lesson  { id (unique within its track, kebab-case), title, summary, minutes,
//           theory: block[], example, challenges: challenge[], interview?: { q, a }[] }
// block   { type: "p" | "tip" | "warn", text } | { type: "list", items: string[] }
//         | { type: "code", code, label? }        — theory code is illustrative and not run
//         | { type: "h", text }                    — a sub-heading inside the theory
// example { title, code, output?, check?, notes?: string[] } — a complete main.go that is run
// challenge {
//   id, title, task,
//   starter,          — main.go given to the learner; must compile (`go vet`)
//   check?,           — "output" (default: `go run .`, stdout must equal `expected`)
//                       | "test" (`go test ./...` must pass) | "vet" (compiles; for servers / non-deterministic programs)
//   expected?,        — stdout for check "output"
//   tests?,           — main_test.go handed to the learner to make pass
//   hints: string[], solution (main.go), solutionTest? (main_test.go the learner writes),
//   explain,          — why the solution works / what to notice
//   leetcode?,        — LeetCode slug for further practice
// }
// Text fields support `inline code` with backticks and **bold** with double asterisks.
import { challengeKey } from "./keys.js";
import goTrack from "./go/index.js";
import dsaTrack from "./dsa/index.js";

export const TRACKS = [goTrack, dsaTrack];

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
  return TRACKS.map(({ id, label, tagline, description, icon, levels }) => ({
    id, label, tagline, description, icon,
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
