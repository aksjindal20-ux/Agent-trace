import { CheckCircle2, Copy, Terminal, XCircle } from 'lucide-react';
import type { BashPayload } from '../types/trace';

interface TerminalOutputProps {
  bash: BashPayload;
  onCopy: (text: string, label: string) => void;
}

function getOutputLineTone(line: string): string {
  const trimmed = line.trim();
  if (
    trimmed.startsWith('✓') ||
    trimmed.includes(' passed') ||
    trimmed.startsWith('PASS ')
  ) {
    return 'text-emerald-300';
  }
  if (
    trimmed.startsWith('×') ||
    trimmed.startsWith('FAIL ') ||
    trimmed.includes('AssertionError') ||
    trimmed.includes(' failed') ||
    trimmed.startsWith('→') ||
    trimmed.startsWith('Error:')
  ) {
    return 'text-rose-300';
  }
  if (trimmed.startsWith('❯') || trimmed.startsWith('RUN ')) {
    return 'text-sky-300';
  }
  if (trimmed.startsWith('⎯')) {
    return 'text-rose-400/70';
  }
  return 'text-zinc-300';
}

export function TerminalOutput({ bash, onCopy }: TerminalOutputProps) {
  const isSuccess = bash.exitCode === 0;
  const outputLines = (bash.stdout || '').replace(/\r\n/g, '\n').split('\n');

  const handleCopy = () => {
    const full = `$ ${bash.command}\n${bash.stdout}${bash.stderr ? `\n${bash.stderr}` : ''}`;
    onCopy(full, 'Copied terminal output');
  };

  return (
    <section
      aria-label={`Terminal output for ${bash.command}`}
      className="rounded-lg border border-zinc-800 bg-[#0c0c0f] overflow-hidden"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-800 bg-[#141418]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Terminal className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs text-zinc-400 truncate">
            {bash.cwd ?? '~/repo'}
          </span>
          {bash.durationMs !== undefined && (
            <>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums text-zinc-500">
                {bash.durationMs}ms
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border font-mono text-xs font-medium tabular-nums whitespace-nowrap shrink-0 ${
              isSuccess
                ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/35'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/45'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            Exit {bash.exitCode}
          </span>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            Copy Output
          </button>
        </div>
      </div>

      {/* Command Prompt Line */}
      <div className="px-4 py-2.5 border-b border-zinc-800/70 bg-zinc-950/80 font-mono text-[13px] flex items-center gap-2 overflow-x-auto">
        <span className="text-emerald-400 select-none font-semibold">$</span>
        <code className="text-zinc-100 whitespace-pre">{bash.command}</code>
      </div>

      {/* Stdout */}
      <div className="p-4 overflow-x-auto font-mono text-[12.5px] leading-5">
        {bash.stdout ? (
          <pre className="m-0">
            {outputLines.map((line, idx) => (
              <div key={idx} className={`min-h-[1.25rem] whitespace-pre ${getOutputLineTone(line)}`}>
                {line}
              </div>
            ))}
          </pre>
        ) : (
          <p className="text-zinc-500 italic text-xs">(no stdout captured)</p>
        )}
      </div>

      {/* Stderr */}
      {bash.stderr && (
        <div className="px-4 py-2.5 border-t border-rose-500/25 bg-rose-950/20 font-mono text-xs text-rose-300">
          <span className="font-semibold text-rose-400 mr-2">stderr:</span>
          {bash.stderr}
        </div>
      )}
    </section>
  );
}
