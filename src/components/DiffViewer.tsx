import { useMemo, useState } from 'react';
import { Columns2, Copy, FileDiff, Rows2 } from 'lucide-react';
import type { FileEditPayload } from '../types/trace';
import {
  buildSplitRows,
  computeLineDiff,
  countDiffStats,
  formatUnifiedDiffText,
} from '../utils/diff';
import { SyntaxLine } from './SyntaxLine';

interface DiffViewerProps {
  edit: FileEditPayload;
  onCopy: (text: string, label: string) => void;
}

export function DiffViewer({ edit, onCopy }: DiffViewerProps) {
  const [mode, setMode] = useState<'split' | 'unified'>('split');

  const diffLines = useMemo(
    () => computeLineDiff(edit.before, edit.after),
    [edit.before, edit.after]
  );
  const splitRows = useMemo(() => buildSplitRows(diffLines), [diffLines]);
  const stats = useMemo(() => countDiffStats(diffLines), [diffLines]);

  const handleCopyDiff = () => {
    const unifiedText = formatUnifiedDiffText(edit.filePath, edit.before, edit.after);
    onCopy(unifiedText, 'Copied unified diff');
  };

  return (
    <section
      aria-label={`Code diff for ${edit.filePath}`}
      className="rounded-lg border border-zinc-800 bg-[#111114] overflow-hidden"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-800 bg-[#141418]">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileDiff className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs font-medium text-zinc-100 truncate">
            {edit.filePath}
          </span>
          <span className="font-mono text-xs tabular-nums text-emerald-400 shrink-0">
            +{stats.added}
          </span>
          <span className="font-mono text-xs tabular-nums text-rose-400 shrink-0">
            -{stats.removed}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Diff view mode"
            className="inline-flex items-center p-0.5 rounded-md bg-zinc-900 border border-zinc-800"
          >
            <button
              type="button"
              onClick={() => setMode('split')}
              aria-pressed={mode === 'split'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'split'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              Split
            </button>
            <button
              type="button"
              onClick={() => setMode('unified')}
              aria-pressed={mode === 'unified'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'unified'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Rows2 className="w-3.5 h-3.5" aria-hidden="true" />
              Unified
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyDiff}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            Copy Diff
          </button>
        </div>
      </div>

      {edit.summary && (
        <div className="px-4 py-2 text-xs text-zinc-400 border-b border-zinc-800/70 bg-zinc-950/40">
          {edit.summary}
        </div>
      )}

      {/* Diff Surface */}
      <div className="overflow-x-auto font-mono text-[12.5px] leading-5">
        {mode === 'unified' ? (
          <table className="w-full border-collapse">
            <tbody>
              {diffLines.map((line, idx) => {
                const rowBg =
                  line.type === 'add'
                    ? 'bg-emerald-500/10'
                    : line.type === 'remove'
                      ? 'bg-rose-500/10'
                      : '';
                const signColor =
                  line.type === 'add'
                    ? 'text-emerald-400'
                    : line.type === 'remove'
                      ? 'text-rose-400'
                      : 'text-zinc-600';
                const sign = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';

                return (
                  <tr key={idx} className={rowBg}>
                    <td className="w-11 select-none px-2 py-0.5 text-right text-[11px] tabular-nums text-zinc-600 border-r border-zinc-800/60">
                      {line.oldLineNumber ?? ''}
                    </td>
                    <td className="w-11 select-none px-2 py-0.5 text-right text-[11px] tabular-nums text-zinc-600 border-r border-zinc-800/60">
                      {line.newLineNumber ?? ''}
                    </td>
                    <td className={`w-6 select-none px-1.5 py-0.5 text-center font-semibold ${signColor}`}>
                      {sign}
                    </td>
                    <td className="px-3 py-0.5 whitespace-pre">
                      <SyntaxLine code={line.content} language={edit.language} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="w-full border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-zinc-800/70 bg-zinc-950/60 text-[11px] text-zinc-500">
                <th className="w-10 py-1 px-2 text-right font-normal border-r border-zinc-800/60">Old</th>
                <th className="w-5 py-1 text-center font-normal" aria-label="Old sign" />
                <th className="w-1/2 py-1 px-2 text-left font-medium border-r border-zinc-800">Before</th>
                <th className="w-10 py-1 px-2 text-right font-normal border-r border-zinc-800/60">New</th>
                <th className="w-5 py-1 text-center font-normal" aria-label="New sign" />
                <th className="w-1/2 py-1 px-2 text-left font-medium">After</th>
              </tr>
            </thead>
            <tbody>
              {splitRows.map((row, idx) => {
                const leftBg =
                  row.left.type === 'remove'
                    ? 'bg-rose-500/12'
                    : row.left.type === 'empty'
                      ? 'bg-zinc-950/50'
                      : '';
                const rightBg =
                  row.right.type === 'add'
                    ? 'bg-emerald-500/12'
                    : row.right.type === 'empty'
                      ? 'bg-zinc-950/50'
                      : '';

                return (
                  <tr key={idx} className="align-top text-[12px] leading-5">
                    <td
                      className={`w-10 select-none px-2 py-0.5 text-right text-[11px] tabular-nums text-zinc-600 border-r border-zinc-800/60 ${leftBg}`}
                    >
                      {row.left.lineNumber ?? ''}
                    </td>
                    <td
                      className={`w-5 select-none px-1 py-0.5 text-center font-semibold text-rose-400 ${leftBg}`}
                    >
                      {row.left.type === 'remove' ? '-' : ''}
                    </td>
                    <td
                      className={`px-2 py-0.5 whitespace-pre border-r border-zinc-800 ${leftBg}`}
                    >
                      {row.left.type !== 'empty' && (
                        <SyntaxLine code={row.left.content} language={edit.language} />
                      )}
                    </td>
                    <td
                      className={`w-10 select-none px-2 py-0.5 text-right text-[11px] tabular-nums text-zinc-600 border-r border-zinc-800/60 ${rightBg}`}
                    >
                      {row.right.lineNumber ?? ''}
                    </td>
                    <td
                      className={`w-5 select-none px-1 py-0.5 text-center font-semibold text-emerald-400 ${rightBg}`}
                    >
                      {row.right.type === 'add' ? '+' : ''}
                    </td>
                    <td className={`px-2 py-0.5 whitespace-pre ${rightBg}`}>
                      {row.right.type !== 'empty' && (
                        <SyntaxLine code={row.right.content} language={edit.language} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
