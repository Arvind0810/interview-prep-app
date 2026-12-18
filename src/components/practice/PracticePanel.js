"use client";
import Link from "next/link";
import { Dumbbell, PlayCircle } from "lucide-react";
import { Panel, PanelTitle, ProgressBar, ProgressRing } from "@/components/ui";
import { trackIcon } from "@/components/practice/trackIcons";
import { usePracticeProgress } from "@/components/practice/usePracticeProgress";
import { nextLesson, trackStats } from "@/components/practice/progress";

// Dashboard card: overall Practice Lab progress, where to resume, and one progress row per track.
export default function PracticePanel({ outline }) {
  const { solved, last } = usePracticeProgress();
  const stats = outline.map((track) => ({ track, ...trackStats(track, solved) }));
  const done = stats.reduce((n, s) => n + s.done, 0);
  const total = stats.reduce((n, s) => n + s.total, 0);

  // Resume the track opened last; otherwise the track with the most solved challenges (the first one when nothing is solved).
  const resumeTrack = outline.find((t) => t.id === last?.track && nextLesson(t, solved, last))
    ?? stats.filter((s) => nextLesson(s.track, solved, last)).sort((a, b) => b.done - a.done)[0]?.track;
  const target = resumeTrack ? nextLesson(resumeTrack, solved, last) : null;

  return (
    <Panel className="mt-4">
      <PanelTitle icon={Dumbbell} action={<Link href="/practice" className="text-xs">Open Practice Lab</Link>}>Practice Lab</PanelTitle>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <ProgressRing value={total ? done / total : 0} size={56} />
        {target ? (
          <Link
            href={`/practice/${resumeTrack.id}/${target.lesson.id}`}
            className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-panel2 p-3 no-underline hover:border-accent/50 hover:no-underline"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-subtle">{target.resuming ? "Continue" : "Up next"} · {resumeTrack.label}</span>
              <span className="block truncate font-semibold text-fg group-hover:text-accent">{target.lesson.title}</span>
            </span>
            <PlayCircle size={20} className="shrink-0 text-accent" />
          </Link>
        ) : (
          <p className="!m-0 flex-1 text-sm text-good">Every challenge in every track is solved.</p>
        )}
      </div>
      <ul className="!mb-0 !ml-0 !mt-4 grid gap-3 !pl-0 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ track, done: trackDone, total: trackTotal }) => {
          const Icon = trackIcon(track);
          return (
            <li key={track.id} className="!m-0 list-none">
              <Link href={`/practice?track=${track.id}`} className="block rounded-xl border border-transparent p-2 no-underline hover:border-border hover:bg-panel2 hover:no-underline">
                <span className="flex items-center gap-2 text-sm font-semibold text-fg">
                  <Icon size={16} className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate">{track.label}</span>
                  <span className="text-xs font-normal tabular-nums text-subtle">{trackDone}/{trackTotal}</span>
                </span>
                <ProgressBar value={trackTotal ? trackDone / trackTotal : 0} tone={trackTotal && trackDone === trackTotal ? "good" : "accent"} className="mt-2" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
