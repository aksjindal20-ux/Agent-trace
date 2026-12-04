import { Copy, FileCode2 } from 'lucide-react';
import type { FileReadPayload } from '../types/trace';
import { SyntaxLine } from './SyntaxLine';

interface CodeReadViewerProps {
  read: FileReadPayload;
  onCopy: (text: string, label: string) => void;
}

export function CodeReadViewer({ read, onCopy }: CodeReadViewerProps) {
  const lines = read.content ? read.content.replace(/\r\n/g, '\n').split('\n') : [];
  const startLine = read.startLine ?? 1;

  return (
    <section
      aria-label={`File contents for ${read.filePath}`}
      className="rounded-lg border border-zinc-800 bg-[#111114] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-800 bg-[#141418]">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileCode2 className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs font-medium text-zinc-100 truncate">
            {read.filePath}
          </span>
          <span className="text-zinc-700" aria-hidden="true">·</span>
          <span className="font-mono text-xs tabular-nums text-zinc-500 whitespace-nowrap shrink-0">
            {lines.length} lines
          </span>
          <span className="text-zinc-700" aria-hidden="true">·</span>
          <span className="font-mono text-xs text-zinc-500 whitespace-nowrap shrink-0">
            {read.language}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onCopy(read.content, `Copied ${read.filePath}`)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          Copy File
        </button>
      </div>

      <div className="overflow-x-auto font-mono text-[12.5px] leading-5 py-2">
        {lines.length > 0 ? (
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx} className="hover:bg-zinc-800/30">
                  <td className="w-12 select-none px-3 py-0.5 text-right text-[11px] tabular-nums text-zinc-600 border-r border-zinc-800/60">
                    {startLine + idx}
                  </td>
                  <td className="px-4 py-0.5 whitespace-pre">
                    <SyntaxLine code={line} language={read.language} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-4 py-3 text-xs text-zinc-500 italic">(empty file content)</p>
        )}
      </div>
    </section>
  );
}
