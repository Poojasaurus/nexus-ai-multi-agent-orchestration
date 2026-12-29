/** Lightweight dependency-free Markdown renderer for readable agent outputs & final deliverables. */

export default function MarkdownView({ content = "" }) {
  const lines = String(content).split(/\r?\n/);

  return (
    <div className="space-y-2 text-xs sm:text-sm text-zinc-200 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1.5" />;
        }
        if (line.startsWith("### ")) {
          return (
            <h4 key={idx} className="text-sm font-bold text-violet-300 pt-2">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3 key={idx} className="text-base font-bold text-white border-b border-zinc-800 pb-1 pt-2">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith("# ")) {
          return (
            <h2 key={idx} className="text-lg font-extrabold text-white pt-1">
              {line.slice(2)}
            </h2>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="text-violet-400 mt-1">•</span>
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        if (line.startsWith("|")) {
          return (
            <div key={idx} className="font-mono text-[11px] bg-zinc-900/70 px-2.5 py-1 rounded border border-zinc-800/80 overflow-x-auto">
              {line}
            </div>
          );
        }
        return <p key={idx}>{line}</p>;
      })}
    </div>
  );
}
