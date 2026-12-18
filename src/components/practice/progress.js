import { challengeKey } from "@/data/practice/keys";

// Progress maths shared by the Practice Lab page and the dashboard card. `solved` is the Set of
// "track/lesson/challenge" keys from usePracticeProgress; tracks and lessons come from practiceOutline().

export const lessonStats = (trackId, lesson, solved) => ({
  done: lesson.challengeIds.filter((id) => solved.has(challengeKey(trackId, lesson.id, id))).length,
  total: lesson.challengeIds.length,
});

export const isLessonDone = (trackId, lesson, solved) => {
  const { done, total } = lessonStats(trackId, lesson, solved);
  return total > 0 && done === total;
};

export const trackLessons = (track) => track.levels.flatMap((level) => level.lessons);

export function trackStats(track, solved) {
  return trackLessons(track).reduce(
    (sum, lesson) => {
      const { done, total } = lessonStats(track.id, lesson, solved);
      return { done: sum.done + done, total: sum.total + total };
    },
    { done: 0, total: 0 }
  );
}

// The lesson to resume in a track: the one opened last if it is unfinished, else the first unfinished one.
// `null` when every lesson is complete.
export function nextLesson(track, solved, last) {
  const lessons = trackLessons(track);
  const opened = last?.track === track.id ? lessons.find((l) => l.id === last.lesson) : null;
  if (opened && !isLessonDone(track.id, opened, solved)) return { lesson: opened, resuming: true };
  const first = lessons.find((l) => !isLessonDone(track.id, l, solved));
  return first ? { lesson: first, resuming: lessonStats(track.id, first, solved).done > 0 } : null;
}
