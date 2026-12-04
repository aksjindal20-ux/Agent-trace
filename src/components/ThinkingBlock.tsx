import { useState } from 'react';
import { Brain, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { formatTokens } from '../utils/parser';

interface ThinkingBlockProps {
  thinking: string;
  outputTokens: number;
  defaultExpanded?: boolean;
  onCopy: (text: string, label: string) => void;
}

export function ThinkingBlock({
  thinking,
  outputTokens,
  defaultExpanded = true,
  onCopy,
}: ThinkingBlockProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const firstLine = thinking.split('\n').find((line) => line.trim().length > 0) ?? '';
  const paragraphs = thinking.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  return (
    <section
      aria-label="Collapsible thinking block"
      className="rounded-lg border border-zinc-800 bg-[#111114] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#141418] border-b border-zinc-800/80">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex items-center gap-2.5 text-left min-w-0 flex-1 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
        >
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-violet-300 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-violet-300 shrink-0" aria-hidden="true" />
          )}
          <Brain className="w-4 h-4 text-violet-400 shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-zinc-100 whitespace-nowrap shrink-0">
            Thinking Block
          </span>
          <span className="text-zinc-700" aria-hidden="true">·</span>
          <span className="font-mono text-xs tabular-nums text-zinc-400 whitespace-nowrap shrink-0">
            {formatTokens(outputTokens)} output tokens
          </span>
          {!expanded && firstLine && (
            <span className="text-xs text-zinc-500 truncate ml-1">
              {firstLine}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onCopy(thinking, 'Copied thinking block')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          Copy
        </button>
      </div>

      {expanded && (
        <div className="px-5 py-4 space-y-3 text-sm leading-relaxed text-zinc-300">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
