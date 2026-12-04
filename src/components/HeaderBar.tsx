import { useRef } from 'react';
import {
  BookOpen,
  ClipboardPaste,
  Layers,
  Play,
  Upload,
} from 'lucide-react';
import type { TraceSession } from '../types/trace';

interface HeaderBarProps {
  session: TraceSession | null;
  onLoadDemo: () => void;
  onOpenPasteModal: () => void;
  onOpenReadmeModal: () => void;
  onUploadFile: (file: File) => void;
  onShowDropzone: () => void;
}

export function HeaderBar({
  session,
  onLoadDemo,
  onOpenPasteModal,
  onOpenReadmeModal,
  onUploadFile,
  onShowDropzone,
}: HeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  return (
    <header className="h-14 border-b border-zinc-800 bg-[#09090b] px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
      {/* Left Zone: Brand & Active Session Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onShowDropzone}
          className="flex items-center gap-2 text-left group cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
          aria-label="AgentTrace home and upload dropzone"
        >
          <span className="w-7 h-7 rounded-md bg-zinc-900 border border-zinc-700/80 flex items-center justify-center text-zinc-100 group-hover:border-zinc-500 transition-colors">
            <Layers className="w-4 h-4 text-indigo-400" aria-hidden="true" />
          </span>
          <span className="text-sm sm:text-[15px] font-semibold tracking-tight text-zinc-100">
            AgentTrace
          </span>
        </button>

        {session && (
          <div className="hidden md:flex items-center gap-2 text-xs text-zinc-500 min-w-0">
            <span aria-hidden="true">/</span>
            <span className="font-mono text-zinc-300 truncate max-w-[200px] lg:max-w-[300px]">
              {session.name}
            </span>
          </div>
        )}
      </div>

      {/* Right Zone: Core Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.jsonl,application/json,text/plain"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload JSON or JSONL agent log file"
        />

        <button
          type="button"
          onClick={onLoadDemo}
          aria-label="Load Demo Session"
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-950 bg-zinc-100 hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
          <span className="sm:hidden">Demo</span>
          <span className="hidden sm:inline">Load Demo Session</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Upload Log"
          className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Upload className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Upload Log</span>
        </button>

        <button
          type="button"
          onClick={onOpenPasteModal}
          aria-label="Paste Log"
          className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <ClipboardPaste className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Paste Log</span>
        </button>

        <button
          type="button"
          onClick={onOpenReadmeModal}
          aria-label="GitHub README"
          className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900/60 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
          <span className="hidden lg:inline">GitHub README</span>
        </button>
      </div>
    </header>
  );
}
