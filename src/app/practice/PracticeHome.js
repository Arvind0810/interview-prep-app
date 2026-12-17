"use client";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, CircleDashed, Clock, PlayCircle, Target, Terminal, Trophy } from "lucide-react";
import { challengeKey } from "@/data/practice/keys";
import { Badge, Button, PageHeader, Panel, ProgressBar, ProgressRing, StatTile, Tabs } from "@/components/ui";
import { trackIcon } from "@/components/practice/trackIcons";
import { usePracticeProgress } from "@/components/practice/usePracticeProgress";

const SETUP = "mkdir go-practice && cd go-practice\ngo mod init example.com/practice\n# paste a starter into main.go, then:\ngo run .";

const lessonHref = (trackId, lessonId) => `/practice/${trackId}/${lessonId}`;

function lessonStats(trackId, lesson, solved) {
  const done = lesson.challengeIds.filter((id) => solved.has(challengeKey(trackId, lesson.id, id))).length;
  return { done, total: lesson.challengeIds.length };
}

function ContinueCard({ track, lessons, solved, last }) {
  const isDone = (l) => { const s = lessonStats(track.id, l, solved); return s.total > 0 && s.done === s.total; };
  const lastLesson = last?.track === track.id ? lessons.find((l) => l.id === last.lesson) : null;
  const target = lastLesson && !isDone(lastLesson) ? lastLesson : lessons.find((l) => !isDone(l));
  if (!target) {
    return (
      <Panel className="flex items-center gap-4">
        <Trophy size={28} className="text-good" />
        <div><div className="font-semibold text-fg">Track complete</div><div className="text-sm text-muted">Every challenge in {track.label} is solved. Try the other track, or redo the expert levels from memory.</div></div>
      </Panel>
    );
  }
  const { done, total } = lessonStats(track.id, target, solved);
  const resuming = done > 0 || target === lastLesson;
  return (
    <Panel className="flex flex-col gap-4 bg-gradient-to-br from-cyan-500/10 to-violet-500/10 sm:flex-row sm:items-center">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent"><Target size={24} /></span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">{resuming ? "Continue where you left off" : "Up next"}</div>
        <div className="text-lg font-semibold text-fg">{target.title}</div>
        <div className="truncate text-sm text-muted">{resuming ? `${done} of ${total} challenges solved` : target.summary}</div>
      </div>
      <Button href={lessonHref(track.id, target.id)}><PlayCircle size={16} /> {resuming ? "Resume" : "Start"}</Button>
    </Panel>
  );
}

function LessonRow({ trackId, lesson, number, solved, isLast }) {
  const { done, total } = lessonStats(trackId, lesson, solved);
  const complete = total > 0 && done === total;
  const started = done > 0 || isLast;
  const Icon = complete ? CheckCircle2 : started ? PlayCircle : CircleDashed;
  return (
    <li className="list-none">
      <Link
        href={lessonHref(trackId, lesson.id)}
        className="group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 no-underline transition-colors hover:border-border hover:bg-panel2 hover:no-underline"
      >
        <Icon size={18} className={complete ? "shrink-0 text-good" : started ? "shrink-0 text-accent" : "shrink-0 text-subtle"} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-fg group-hover:text-accent">
            <span className="mr-1.5 tabular-nums text-subtle">{number}</span>{lesson.title}
          </div>
          <div className="truncate text-xs text-muted">{lesson.summary}</div>
        </div>
        {lesson.minutes && <span className="hidden items-center gap-1 text-xs text-subtle sm:inline-flex"><Clock size={12} /> {lesson.minutes}m</span>}
        <Badge tone={complete ? "good" : done > 0 ? "accent" : "neutral"}>{done}/{total}</Badge>
      </Link>
    </li>
  );
}

function LevelCard({ track, level, index, solved, last }) {
  const total = level.lessons.reduce((n, l) => n + l.challengeIds.length, 0);
  const done = level.lessons.reduce((n, l) => n + lessonStats(track.id, l, solved).done, 0);
  return (
    <Panel>
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent2/10 text-lg font-bold text-accent2">{index + 1}</span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-subtle">Level {index + 1}</div>
          <div className="text-lg font-semibold text-fg">{level.title}</div>
          <div className="text-sm text-muted">{level.summary}</div>
          <div className="mt-3 flex items-center gap-3">
            <ProgressBar value={total ? done / total : 0} tone={total && done === total ? "good" : "accent"} />
            <span className="shrink-0 text-xs tabular-nums text-subtle">{done}/{total}</span>
          </div>
        </div>
      </div>
      <ol className="!mb-0 !mt-4 space-y-0.5 !pl-0">
        {level.lessons.map((lesson, i) => (
          <LessonRow
            key={lesson.id}
            trackId={track.id}
            lesson={lesson}
            number={`${index + 1}.${i + 1}`}
            solved={solved}
            isLast={last?.track === track.id && last.lesson === lesson.id}
          />
        ))}
      </ol>
    </Panel>
  );
}

export default function PracticeHome({ outline, initialTrack }) {
  const { solved, last } = usePracticeProgress();
  const [picked, setPicked] = useState(initialTrack);
  const trackId = picked ?? (outline.some((t) => t.id === last?.track) ? last.track : outline[0].id);
  const track = outline.find((t) => t.id === trackId);
  const lessons = track.levels.flatMap((l) => l.lessons);
  const totalChallenges = lessons.reduce((n, l) => n + l.challengeIds.length, 0);
  const solvedChallenges = lessons.reduce((n, l) => n + lessonStats(track.id, l, solved).done, 0);
  const lessonsDone = lessons.filter((l) => { const s = lessonStats(track.id, l, solved); return s.total > 0 && s.done === s.total; }).length;

  return (
    <>
      <PageHeader
        eyebrow="Practice Lab"
        title="Learn by doing"
        description="Each lesson pairs short theory with a worked example you run yourself, then a set of challenges that build on each other. Solve them locally, check your output, and tick them off."
        actions={<ProgressRing value={totalChallenges ? solvedChallenges / totalChallenges : 0} size={56} />}
      />

      <Tabs
        tabs={outline.map((t) => ({ id: t.id, label: t.label, icon: trackIcon(t) }))}
        value={track.id}
        onChange={setPicked}
      />
      <p className="!mt-3 max-w-3xl text-sm text-muted">{track.description}</p>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatTile icon={CheckCircle2} value={`${solvedChallenges}/${totalChallenges}`} label="challenges solved" tone="good" />
        <StatTile icon={Target} value={`${lessonsDone}/${lessons.length}`} label="lessons complete" />
        <StatTile icon={Trophy} value={track.levels.length} label={`levels · ${track.tagline}`} tone="violet" />
      </div>

      <ContinueCard track={track} lessons={lessons} solved={solved} last={last} />

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4">
          {track.levels.map((level, i) => (
            <LevelCard key={level.id} track={track} level={level} index={i} solved={solved} last={last} />
          ))}
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Panel>
            <div className="mb-2 flex items-center gap-2 font-semibold text-fg"><Terminal size={16} className="text-accent" /> How to practise</div>
            <ol className="!my-0 space-y-1.5 !pl-5 text-sm text-muted">
              <li>Read the theory, then run the worked example.</li>
              <li>Copy a challenge&apos;s starter into <code>main.go</code>.</li>
              <li>Solve it until your output matches the expected output, or the tests pass.</li>
              <li>Stuck? Reveal hints one at a time before the solution.</li>
              <li>Tick it off. The next step unlocks.</li>
            </ol>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-subtle">One-time setup</div>
            <pre className="!mb-0 !mt-1 text-xs"><code>{SETUP}</code></pre>
          </Panel>
        </aside>
      </div>
    </>
  );
}
