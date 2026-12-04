import { useEffect, useState } from 'react';
import { AlertCircle, ClipboardPaste, X } from 'lucide-react';
import type { ParseError } from '../types/trace';
import { DEMO_SESSION_JSONL, SAMPLE_STANDARD_JSON } from '../data/demoSession';

interface PasteLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitRawLog: (rawText: string, fileName: string) => ParseError | null;
}

export function PasteLogModal({ isOpen, onClose, onSubmitRawLog }: PasteLogModalProps) {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('pasted-transcript.jsonl');
  const [error, setError] = useState<ParseError | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parseErr = onSubmitRawLog(rawText, fileName.trim() || 'pasted-session.jsonl');
    if (parseErr) {
      setError(parseErr);
    } else {
      setError(null);
      setRawText('');
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-[#111114] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-800 bg-[#141418]">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="w-4 h-4 text-indigo-400" aria-hidden="true" />
            <h2 id="paste-modal-title" className="text-sm font-semibold text-zinc-100">
              Paste Raw Agent Log
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paste log modal"
            className="p-1 text-zinc-400 hover:text-zinc-100 rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <label htmlFor="paste-session-name" className="text-xs text-zinc-400 whitespace-nowrap">
                Session Name
              </label>
              <input
                id="paste-session-name"
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded-md text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setRawText(DEMO_SESSION_JSONL);
                  setFileName('claude-code-token-race-debug.jsonl');
                  setError(null);
                }}
                className="px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors cursor-pointer"
              >
                Insert Claude .jsonl
              </button>
              <button
                type="button"
                onClick={() => {
                  setRawText(SAMPLE_STANDARD_JSON);
                  setFileName('fix-rate-limiter.json');
                  setError(null);
                }}
                className="px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors cursor-pointer"
              >
                Insert Standard JSON
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="paste-log-textarea" className="block text-xs text-zinc-400">
              Raw <code className="font-mono text-zinc-300">.jsonl</code> transcript or{' '}
              <code className="font-mono text-zinc-300">.json</code> step array
            </label>
            <textarea
              id="paste-log-textarea"
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError(null);
              }}
              rows={12}
              placeholder={'{"type":"user","timestamp":"2026-12-03T14:21:02Z","message":{"role":"user","content":"Fix failing tests..."}}\n{"type":"assistant",...}'}
              className="w-full p-3 font-mono text-xs leading-5 bg-[#09090b] border border-zinc-800 rounded-lg text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 resize-y"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border border-rose-500/40 bg-rose-950/25 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold text-rose-300">
                  {error.message}
                  {error.line !== undefined && !error.message.toLowerCase().includes('line')
                    ? ` (Line ${error.line})`
                    : ''}
                </p>
                {error.detail && <p className="font-mono text-rose-200/80">{error.detail}</p>}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-zinc-950 bg-zinc-100 hover:bg-white rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Parse &amp; Load Session
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
