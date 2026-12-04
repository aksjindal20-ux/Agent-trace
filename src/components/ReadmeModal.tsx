import { useEffect } from 'react';
import { BookOpen, Copy, Download, X } from 'lucide-react';
import { AGENTTRACE_README } from '../utils/markdown';

interface ReadmeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
  onDownload: (content: string, fileName: string) => void;
}

export function ReadmeModal({ isOpen, onClose, onCopy, onDownload }: ReadmeModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="readme-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-xl border border-zinc-800 bg-[#111114] shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-800 bg-[#141418]">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-400" aria-hidden="true" />
            <h2 id="readme-modal-title" className="text-sm font-semibold text-zinc-100">
              GitHub README.md
            </h2>
            <span className="text-zinc-700" aria-hidden="true">·</span>
            <span className="font-mono text-xs text-zinc-400">MIT © aks</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(AGENTTRACE_README, 'Copied!')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-950 bg-zinc-100 hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Copy README.md
            </button>
            <button
              type="button"
              onClick={() => onDownload(AGENTTRACE_README, 'README.md')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close README modal"
              className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Raw Copy-Pasteable Markdown Content */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#09090b]">
          <pre className="m-0 font-mono text-xs leading-6 text-zinc-300 whitespace-pre-wrap break-words">
            {AGENTTRACE_README}
          </pre>
        </div>
      </div>
    </div>
  );
}
