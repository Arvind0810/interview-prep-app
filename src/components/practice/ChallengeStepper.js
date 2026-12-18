"use client";
import { useState } from "react";
import { ArrowRight, CheckCircle2, ExternalLink, Eye, EyeOff, Lightbulb, Lock, PartyPopper, RotateCcw, Terminal } from "lucide-react";
import { challengeKey } from "@/data/practice/keys";
import { Badge, Button } from "@/components/ui";
import CodeBlock from "@/components/practice/CodeBlock";
import { InlineText } from "@/components/practice/RichText";
import { usePracticeProgress } from "@/components/practice/usePracticeProgress";

const leetcodeUrl = (slug) => `https://leetcode.com/problems/${slug}/`;


function StepTabs({ challenges, current, isSolved, isLocked, onPick }) {
  return (
    <ol className="!my-0 flex flex-wrap gap-2 !pl-0">
      {challenges.map((ch, i) => {
        const solved = isSolved(ch);
        const locked = isLocked(i);
        const active = i === current;
        return (
          <li key={ch.id} className="list-none">
            <button
              type="button"
              onClick={() => onPick(i)}
              disabled={locked}
              title={locked ? `Solve step ${i} first` : ch.title}
              aria-current={active ? "step" : undefined}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                active ? "border-accent bg-accent/10 text-fg" : "border-border bg-panel text-muted hover:text-fg"
              }`}
            >
              {solved ? <CheckCircle2 size={15} className="text-good" /> : locked ? <Lock size={14} /> : <span className="tabular-nums text-accent">{i + 1}</span>}
              <span className="max-w-[11rem] truncate">{ch.title}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Hints({ hints }) {
  const [shown, setShown] = useState(0);
  return (
    <div>
      {shown > 0 && (
        <ol className="!mt-0 space-y-2">
          {hints.slice(0, shown).map((hint, i) => (
            <li key={i} className="text-sm"><InlineText text={hint} /></li>
          ))}
        </ol>
      )}
      {shown < hints.length && (
        <Button variant="secondary" size="sm" onClick={() => setShown((n) => n + 1)}>
          <Lightbulb size={14} /> {shown === 0 ? "Show a hint" : "Next hint"} ({shown + 1}/{hints.length})
        </Button>
      )}
    </div>
  );
}

function Solution({ challenge, runtime }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? <EyeOff size={14} /> : <Eye size={14} />} {open ? "Hide solution" : "Show solution"}
      </Button>
      {open && (
        <div className="mt-2">
          <CodeBlock code={challenge.solution} label={`${runtime.file} — solution`} />
          {challenge.solutionTest && <CodeBlock code={challenge.solutionTest} label={`${runtime.testFile} — solution`} />}
          <div className="rounded-xl border border-good/30 bg-good/5 p-4 text-sm text-fg">
            <div className="mb-1 font-semibold text-good">Why it works</div>
            <InlineText text={challenge.explain} />
          </div>
        </div>
      )}
    </div>
  );
}

// What "done" looks like for each kind of check.
function DoneWhen({ challenge, check, runtime }) {
  if (check === "output") return <CodeBlock code={challenge.expected} label="expected output" tone="output" />;
  if (check === "test") return <p className="text-sm text-muted">Done when every test passes.</p>;
  if (check === "types") return <p className="text-sm text-muted">Done when the compiler reports no errors. Nothing to run: the types are the answer.</p>;
  if (check === "verify") {
    return (
      <>
        <p className="!mb-0 text-sm text-muted">
          This one changes data, so check the result with this query. Re-run the lesson&apos;s <code>{runtime.setupFile}</code> to reset before another attempt.
        </p>
        <CodeBlock code={challenge.verify} label={runtime.checkFile} />
        <div className="flex items-center gap-2 text-sm text-muted">
          <Terminal size={15} className="text-accent" /> Run it: <code>{runtime.run.output.replace(runtime.file, runtime.checkFile)}</code>
        </div>
        <CodeBlock code={challenge.expected} label={`expected output of ${runtime.checkFile}`} tone="output" />
      </>
    );
  }
  return null;
}

function ChallengeCard({ challenge, runtime, index, total, solved, onSolved, onUndo }) {
  const check = challenge.check ?? "output";
  return (
    <div className="mt-4 rounded-2xl border border-border bg-panel p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-accent">Step {index + 1} of {total}</span>
        {solved && <Badge tone="good"><CheckCircle2 size={12} /> Solved</Badge>}
        {check === "test" && <Badge tone="violet">Tests</Badge>}
        {check === "types" && <Badge tone="violet">Compiler</Badge>}
      </div>
      <h3 className="!mb-2 !mt-1">{challenge.title}</h3>
      <p className="!mt-0"><InlineText text={challenge.task} /></p>

      <CodeBlock code={challenge.starter} label={`${runtime.file} — starter`} />
      {challenge.tests && <CodeBlock code={challenge.tests} label={`${runtime.testFile} — make these pass`} />}

      <div className="flex items-center gap-2 text-sm text-muted">
        <Terminal size={15} className="text-accent" /> Run it: <code>{runtime.run[check]}</code>
      </div>
      <DoneWhen challenge={challenge} check={check} runtime={runtime} />

      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <Hints key={`hints-${challenge.id}`} hints={challenge.hints} />
        <Solution key={`solution-${challenge.id}`} challenge={challenge} runtime={runtime} />
        {challenge.leetcode && (
          <a href={leetcodeUrl(challenge.leetcode)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm">
            Submit it on LeetCode <ExternalLink size={13} />
          </a>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {solved ? (
          <Button variant="ghost" size="sm" onClick={onUndo}><RotateCcw size={14} /> Mark as not solved</Button>
        ) : (
          <Button variant="good" onClick={onSolved}><CheckCircle2 size={16} /> I solved it</Button>
        )}
      </div>
    </div>
  );
}

// Challenges unlock in order: a step opens once every step before it is solved.
export default function ChallengeStepper({ trackId, runtime, lessonId, challenges, next }) {
  const { solved, setSolved } = usePracticeProgress();
  const [picked, setPicked] = useState(null);

  const keyOf = (ch) => challengeKey(trackId, lessonId, ch.id);
  const isSolved = (ch) => solved.has(keyOf(ch));
  const firstUnsolved = challenges.findIndex((ch) => !isSolved(ch));
  const isLocked = (i) => firstUnsolved >= 0 && i > firstUnsolved;
  const allDone = firstUnsolved < 0;
  const current = picked != null && !isLocked(picked) ? picked : Math.max(0, firstUnsolved);
  const challenge = challenges[current];

  const markSolved = () => {
    setSolved(keyOf(challenge), true);
    setPicked(current + 1 < challenges.length ? current + 1 : current);
  };

  return (
    <div>
      <StepTabs challenges={challenges} current={current} isSolved={isSolved} isLocked={isLocked} onPick={setPicked} />

      {allDone && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-good/40 bg-good/5 p-5 sm:flex-row sm:items-center">
          <PartyPopper size={28} className="shrink-0 text-good" />
          <div className="flex-1">
            <div className="font-semibold text-fg">Lesson complete: all {challenges.length} challenges solved</div>
            <div className="text-sm text-muted">Revisit any step above, or keep going.</div>
          </div>
          {next && <Button href={next.href}>Next: {next.title} <ArrowRight size={16} /></Button>}
        </div>
      )}

      <ChallengeCard
        key={challenge.id}
        challenge={challenge}
        runtime={runtime}
        index={current}
        total={challenges.length}
        solved={isSolved(challenge)}
        onSolved={markSolved}
        onUndo={() => setSolved(keyOf(challenge), false)}
      />
    </div>
  );
}
