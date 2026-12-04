import { useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  FileJson2,
  Play,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import type { ParseError } from '../types/trace';

interface EmptyDropzoneProps {
  error: ParseError | null;
  onDismissError: () => void;
  onFileSelected: (file: File) => void;
  onLoadDemo: () => void;
  onOpenPasteModal: () => void;
}

export function EmptyDropzone({
  error,
  onDismissError,
  onFileSelected,
  onLoadDemo,
  onOpenPasteModal,
}: EmptyDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
      e.target.value = '';
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center p-6 lg:p-10 bg-[#09090b] overflow-y-auto">
      <div className="w-full max-w-2xl space-y-6">
        {/* Heading */}
        <div className="space-y-2 text-center">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            Replay AI coding agent sessions locally
          </h1>
          <p className="text-sm text-zinc-400 max-w-xl mx-auto leading-relaxed">
            Drop a Claude Code <code className="font-mono text-zinc-200">.jsonl</code> transcript or standard{' '}
            <code className="font-mono text-zinc-200">.json</code> agent log to inspect step-by-step diffs,
            terminal exit codes, thinking blocks, and token spikes.
          </p>
        </div>

        {/* Parse Error Banner */}
        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 px-4 py-3.5 rounded-lg border border-rose-500/40 bg-rose-950/25 text-xs text-rose-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold text-rose-300">
                  {error.message}
                  {error.line !== undefined ? ` (Line ${error.line})` : ''}
                </p>
                {error.detail && <p className="font-mono text-rose-200/80">{error.detail}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="text-rose-300 hover:text-rose-100 font-medium shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Drag-and-drop Target */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed p-8 sm:p-10 text-center transition-colors ${
            isDragging
              ? 'border-indigo-400 bg-indigo-500/10'
              : 'border-zinc-700/80 bg-[#111114] hover:border-zinc-600'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".json,.jsonl,application/json,text/plain"
            onChange={handleInputChange}
            className="hidden"
            aria-label="Choose JSON or JSONL transcript file"
          />

          <div className="w-11 h-11 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto mb-4">
            <UploadCloud className="w-5 h-5 text-indigo-400" aria-hidden="true" />
          </div>

          <p className="text-sm font-medium text-zinc-100">
            Drag and drop a <span className="font-mono">.jsonl</span> or{' '}
            <span className="font-mono">.json</span> log file here
          </p>
          <p className="text-xs text-zinc-500 mt-1.5 font-mono">
            Supports ~/.claude/projects/*.jsonl transcripts and JSON step arrays
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-zinc-950 bg-zinc-100 hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              Load Realistic Demo Session
            </button>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <FileJson2 className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              Browse Files
            </button>

            <button
              type="button"
              onClick={onOpenPasteModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              Paste Raw Log
            </button>
          </div>
        </div>

        {/* Client-side Privacy Assurance */}
        <div className="flex items-center justify-center gap-2 text-xs text-zinc-500">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
          <span>100% client-side processing — logs are parsed locally in your browser and never uploaded.</span>
        </div>
      </div>
    </main>
  );
}
