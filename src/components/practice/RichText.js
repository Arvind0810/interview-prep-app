import { AlertTriangle, Lightbulb } from "lucide-react";
import CodeBlock from "@/components/practice/CodeBlock";

// Lesson text marks inline code with `backticks` and emphasis with **double asterisks**;
// everything else is plain text (never HTML). Code spans win, so `**p` inside backticks stays code.
const INLINE_TOKEN = /(`[^`]+`|\*\*[^*`]+\*\*)/g;

export function InlineText({ text }) {
  return text.split(INLINE_TOKEN).map((part, i) => {
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return part;
  });
}

const CALLOUTS = {
  tip: { icon: Lightbulb, className: "border-accent/30 bg-accent/5", iconClass: "text-accent" },
  warn: { icon: AlertTriangle, className: "border-warn/40 bg-warn/5", iconClass: "text-warn" },
};

function Callout({ kind, text }) {
  const { icon: Icon, className, iconClass } = CALLOUTS[kind];
  return (
    <div className={`my-4 flex gap-3 rounded-xl border p-4 text-sm ${className}`}>
      <Icon size={18} className={`mt-0.5 shrink-0 ${iconClass}`} />
      <div className="text-fg"><InlineText text={text} /></div>
    </div>
  );
}

export function TheoryBlocks({ blocks }) {
  return blocks.map((block, i) => {
    switch (block.type) {
      case "h":
        return <h3 key={i}>{block.text}</h3>;
      case "list":
        return <ul key={i}>{block.items.map((item, j) => <li key={j}><InlineText text={item} /></li>)}</ul>;
      case "code":
        return <CodeBlock key={i} code={block.code} label={block.label} />;
      case "tip":
      case "warn":
        return <Callout key={i} kind={block.type} text={block.text} />;
      default:
        return <p key={i}><InlineText text={block.text} /></p>;
    }
  });
}
