"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

const COPIED_MS = 1500;
// "main.go", "go.mod", "main.go — starter" render as code; prose captions render as text.
const FILENAME = /^[\w./-]+\.(go|mod|sum|js|jsx|ts|tsx|sql|sh)\b|^(expected )?output$/;

function CopyButton({ code, className }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      setCopied(false); // clipboard blocked (permissions / insecure context): nothing to undo
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : "Copy code"}
      className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${className}`}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy"}
    </button>
  );
}

// A code block with a copy button. With a label (e.g. "main.go") the button sits in a header bar.
export default function CodeBlock({ code, label, tone = "code" }) {
  const toneClass = tone === "output" ? "!text-emerald-300" : "";
  if (label) {
    return (
      <div className="my-4">
        <div className="flex items-center justify-between rounded-t-lg border border-b-0 border-border bg-panel2 px-3 py-1">
          <span className={`text-[11px] font-semibold text-subtle ${FILENAME.test(label) ? "font-mono" : ""}`}>{label}</span>
          <CopyButton code={code} className="text-muted hover:bg-panel hover:text-fg" />
        </div>
        <pre className={`!my-0 !rounded-t-none ${toneClass}`}><code>{code}</code></pre>
      </div>
    );
  }
  return (
    <div className="group relative my-4">
      <pre className={`!my-0 ${toneClass}`}><code>{code}</code></pre>
      <CopyButton
        code={code}
        className="absolute right-2 top-2 border border-white/10 bg-slate-800/80 text-slate-200 opacity-70 hover:opacity-100 group-hover:opacity-100"
      />
    </div>
  );
}
