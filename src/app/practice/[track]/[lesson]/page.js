import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Database, ListChecks } from "lucide-react";
import { TRACKS, findLesson, lessonsOf } from "@/data/practice";
import { Badge } from "@/components/ui";
import ChallengeStepper from "@/components/practice/ChallengeStepper";
import CodeBlock from "@/components/practice/CodeBlock";
import LessonTracker from "@/components/practice/LessonTracker";
import { InlineText, TheoryBlocks } from "@/components/practice/RichText";

// Every lesson is known at build time; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return TRACKS.flatMap((track) => lessonsOf(track).map((lesson) => ({ track: track.id, lesson: lesson.id })));
}

export async function generateMetadata({ params }) {
  const { track, lesson } = await params;
  const found = findLesson(track, lesson);
  return { title: found ? `${found.lesson.title} · ${found.track.label} Practice · PrepHub` : "Practice Lab · PrepHub" };
}

const lessonHref = (trackId, lesson) => `/practice/${trackId}/${lesson.id}`;

function LessonNav({ trackId, prev, next }) {
  return (
    <div className="mt-12 grid gap-3 border-t border-border pt-8 sm:grid-cols-2">
      {prev ? (
        <Link href={lessonHref(trackId, prev)} className="group rounded-xl border border-border bg-panel p-4 no-underline hover:border-accent/50 hover:no-underline">
          <div className="flex items-center gap-1 text-xs text-subtle"><ArrowLeft size={14} /> Previous</div>
          <div className="mt-1 font-semibold text-fg group-hover:text-accent">{prev.title}</div>
        </Link>
      ) : <span />}
      {next && (
        <Link href={lessonHref(trackId, next)} className="group rounded-xl border border-border bg-panel p-4 text-right no-underline hover:border-accent/50 hover:no-underline">
          <div className="flex items-center justify-end gap-1 text-xs text-subtle">Next <ArrowRight size={14} /></div>
          <div className="mt-1 font-semibold text-fg group-hover:text-accent">{next.title}</div>
        </Link>
      )}
    </div>
  );
}

export default async function PracticeLessonPage({ params }) {
  const { track: trackId, lesson: lessonId } = await params;
  const found = findLesson(trackId, lessonId);
  if (!found) notFound();
  const { track, lesson, prev, next, index, total } = found;
  const { example } = lesson;

  return (
    <>
      <LessonTracker trackId={track.id} lessonId={lesson.id} />
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <Link href={`/practice?track=${track.id}`} className="font-semibold">Practice Lab · {track.label}</Link>
        <span className="text-subtle">/</span>
        <span className="text-subtle">Level {lesson.levelIndex + 1}: {lesson.level.title}</span>
      </div>
      <h1 className="!mt-0">{lesson.title}</h1>
      <p className="text-muted">{lesson.summary}</p>
      <div className="flex flex-wrap gap-2">
        <Badge tone="accent">Lesson {index + 1} of {total}</Badge>
        {lesson.minutes && <Badge><Clock size={12} /> ~{lesson.minutes} min</Badge>}
        <Badge tone="violet"><ListChecks size={12} /> {lesson.challenges.length} challenges</Badge>
      </div>

      {lesson.setup && (
        <>
          <h2>Lesson data</h2>
          <p className="flex items-start gap-2">
            <Database size={18} className="mt-1 shrink-0 text-accent" />
            <span>
              Save this as <code>{track.runtime.setupFile}</code> and load it with <code>{track.runtime.loadCommand}</code>.
              Run it again any time to reset the data, for example after a challenge that changes it.
            </span>
          </p>
          <CodeBlock code={lesson.setup} label={track.runtime.setupFile} />
        </>
      )}

      <h2>Theory</h2>
      <TheoryBlocks blocks={lesson.theory} />

      <h2>Worked example</h2>
      <h3>{example.title}</h3>
      <p><InlineText text={track.runtime.exampleHint} /></p>
      <CodeBlock code={example.code} label={track.runtime.file} />
      {example.output != null && <CodeBlock code={example.output} label="output" tone="output" />}
      {example.notes?.length > 0 && (
        <ul>{example.notes.map((note, i) => <li key={i}><InlineText text={note} /></li>)}</ul>
      )}

      <h2>Challenges</h2>
      <p>Work through these in order. Each one builds on the last, and the next unlocks when you tick off the current one.</p>
      <ChallengeStepper
        trackId={track.id}
        runtime={track.runtime}
        lessonId={lesson.id}
        challenges={lesson.challenges}
        next={next ? { href: lessonHref(track.id, next), title: next.title } : null}
      />

      {lesson.interview?.length > 0 && (
        <>
          <h2>Interview angle</h2>
          {lesson.interview.map(({ q, a }) => (
            <details key={q}>
              <summary><InlineText text={q} /></summary>
              <p><InlineText text={a} /></p>
            </details>
          ))}
        </>
      )}

      <LessonNav trackId={track.id} prev={prev} next={next} />
    </>
  );
}
