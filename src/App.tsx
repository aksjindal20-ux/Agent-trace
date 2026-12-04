import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import type { ParseError, StepKind, TraceSession } from './types/trace';
import { DEMO_SESSION_FILENAME, DEMO_SESSION_JSONL } from './data/demoSession';
import { parseAgentLog } from './utils/parser';
import { generateMarkdownReport } from './utils/markdown';
import { HeaderBar } from './components/HeaderBar';
import { TokenBurnBar } from './components/TokenBurnBar';
import { TimelineScrubber } from './components/TimelineScrubber';
import { StepInspector } from './components/StepInspector';
import { EmptyDropzone } from './components/EmptyDropzone';
import { PasteLogModal } from './components/PasteLogModal';
import { ReadmeModal } from './components/ReadmeModal';
import { Footer } from './components/Footer';
import { Toast } from './components/Toast';

function createInitialDemoSession(): TraceSession | null {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('empty') === '1') {
      return null;
    }
  }
  const parsed = parseAgentLog(DEMO_SESSION_JSONL, DEMO_SESSION_FILENAME);
  return parsed.ok ? parsed.session : null;
}

export default function App() {
  const [session, setSession] = useState<TraceSession | null>(() => createInitialDemoSession());
  const [selectedStepId, setSelectedStepId] = useState<string | null>(() => {
    const initial = createInitialDemoSession();
    return initial?.steps[0]?.id ?? null;
  });
  const [activeFilter, setActiveFilter] = useState<StepKind | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [parseError, setParseError] = useState<ParseError | null>(null);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [isReadmeModalOpen, setIsReadmeModalOpen] = useState(false);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);
  const [mobilePane, setMobilePane] = useState<'timeline' | 'inspector'>('inspector');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const copyToClipboard = useCallback(
    async (text: string, label = 'Copied!') => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const area = document.createElement('textarea');
          area.value = text;
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          document.execCommand('copy');
          document.body.removeChild(area);
        }
        showToast(label);
      } catch {
        showToast('Unable to copy to clipboard');
      }
    },
    [showToast]
  );

  const downloadFile = useCallback(
    (content: string, fileName: string) => {
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${fileName}`);
    },
    [showToast]
  );

  const loadRawLog = useCallback(
    (rawText: string, fileName: string): ParseError | null => {
      const result = parseAgentLog(rawText, fileName);
      if (!result.ok) {
        setParseError(result.error);
        return result.error;
      }
      setParseError(null);
      setSession(result.session);
      setActiveFilter('all');
      setSearchQuery('');
      setSelectedStepId(result.session.steps[0]?.id ?? null);
      showToast(`Loaded ${result.session.steps.length} steps from ${result.session.name}`);
      return null;
    },
    [showToast]
  );

  const handleLoadDemo = useCallback(() => {
    loadRawLog(DEMO_SESSION_JSONL, DEMO_SESSION_FILENAME);
  }, [loadRawLog]);

  const handleUploadFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const err = loadRawLog(text, file.name);
        if (err) {
          // Switch to dropzone so the error alert is prominent and actionable
          setSession(null);
          setSelectedStepId(null);
        }
      };
      reader.onerror = () => {
        setParseError({
          message: `Failed to read "${file.name}".`,
          detail: 'Ensure the file is a readable UTF-8 .json or .jsonl text file.',
        });
        setSession(null);
        setSelectedStepId(null);
      };
      reader.readAsText(file);
    },
    [loadRawLog]
  );

  const filteredSteps = useMemo(() => {
    if (!session) return [];
    const q = searchQuery.trim().toLowerCase();
    return session.steps.filter((step) => {
      if (activeFilter !== 'all' && step.kind !== activeFilter) return false;
      if (!q) return true;
      const haystack = [
        step.title,
        step.subtitle,
        step.text,
        step.thinking,
        step.read?.filePath,
        step.edit?.filePath,
        step.bash?.command,
        step.bash?.stdout,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [session, activeFilter, searchQuery]);

  const selectedIndex = useMemo(() => {
    if (filteredSteps.length === 0) return -1;
    const found = filteredSteps.findIndex((s) => s.id === selectedStepId);
    return found >= 0 ? found : 0;
  }, [filteredSteps, selectedStepId]);

  const activeStep = selectedIndex >= 0 ? filteredSteps[selectedIndex] : null;

  const goPrevious = useCallback(() => {
    if (selectedIndex > 0) {
      setSelectedStepId(filteredSteps[selectedIndex - 1].id);
    }
  }, [filteredSteps, selectedIndex]);

  const goNext = useCallback(() => {
    if (selectedIndex >= 0 && selectedIndex < filteredSteps.length - 1) {
      setSelectedStepId(filteredSteps[selectedIndex + 1].id);
    }
  }, [filteredSteps, selectedIndex]);

  // Keyboard arrow navigation (Up/Left = Previous, Down/Right = Next)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPasteModalOpen || isReadmeModalOpen || !session) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrevious();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrevious, isPasteModalOpen, isReadmeModalOpen, session]);

  // Global drag-and-drop when a session is already open
  const handleWindowDragOver = (e: React.DragEvent) => {
    if (!session) return;
    e.preventDefault();
    setIsGlobalDragging(true);
  };

  const handleWindowDragLeave = (e: React.DragEvent) => {
    if (!session) return;
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsGlobalDragging(false);
  };

  const handleWindowDrop = (e: React.DragEvent) => {
    if (!session) return;
    e.preventDefault();
    setIsGlobalDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleUploadFile(file);
    }
  };

  const handleJumpToStep = useCallback((stepId: string) => {
    setActiveFilter('all');
    setSearchQuery('');
    setSelectedStepId(stepId);
    setMobilePane('inspector');
  }, []);

  const handleCopyReport = useCallback(() => {
    if (!session) return;
    const report = generateMarkdownReport(session);
    copyToClipboard(report, 'Copied!');
  }, [copyToClipboard, session]);

  const handleDownloadReport = useCallback(() => {
    if (!session) return;
    const report = generateMarkdownReport(session);
    const baseName = session.name.replace(/\.(jsonl|json)$/i, '');
    downloadFile(report, `${baseName}-report.md`);
  }, [downloadFile, session]);

  return (
    <div
      className="h-screen w-full flex flex-col bg-[#09090b] text-zinc-100 overflow-hidden relative"
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
    >
      {/* Top Header */}
      <HeaderBar
        session={session}
        onLoadDemo={handleLoadDemo}
        onOpenPasteModal={() => setIsPasteModalOpen(true)}
        onOpenReadmeModal={() => setIsReadmeModalOpen(true)}
        onUploadFile={handleUploadFile}
        onShowDropzone={() => {
          setSession(null);
          setSelectedStepId(null);
          setParseError(null);
        }}
      />

      {/* Token Burn & Live Diagnostics Strip */}
      {session && (
        <TokenBurnBar
          session={session}
          onJumpToStep={handleJumpToStep}
          onCopyReport={handleCopyReport}
          onDownloadReport={handleDownloadReport}
        />
      )}

      {/* Workspace Area */}
      {session ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Mobile Pane Switcher (< lg) */}
          <div
            role="group"
            aria-label="Mobile workspace view"
            className="lg:hidden flex items-center gap-1 p-1.5 border-b border-zinc-800 bg-[#0b0b0e] shrink-0"
          >
            <button
              type="button"
              onClick={() => setMobilePane('timeline')}
              aria-pressed={mobilePane === 'timeline'}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mobilePane === 'timeline'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Timeline ({filteredSteps.length})
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('inspector')}
              aria-pressed={mobilePane === 'inspector'}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mobilePane === 'inspector'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Inspector {activeStep ? `(Step ${activeStep.index})` : ''}
            </button>
          </div>

          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            <div
              className={`${
                mobilePane === 'timeline' ? 'flex flex-1 min-h-0' : 'hidden'
              } lg:flex lg:flex-none lg:min-h-0`}
            >
              <TimelineScrubber
                steps={session.steps}
                filteredSteps={filteredSteps}
                selectedStepId={activeStep?.id ?? null}
                activeFilter={activeFilter}
                searchQuery={searchQuery}
                countsByKind={session.metrics.countsByKind}
                onSelectStep={(stepId) => {
                  setSelectedStepId(stepId);
                  setMobilePane('inspector');
                }}
                onFilterChange={setActiveFilter}
                onSearchChange={setSearchQuery}
                onOpenDropzone={() => {
                  setSession(null);
                  setSelectedStepId(null);
                  setParseError(null);
                }}
              />
            </div>

            <div
              className={`${
                mobilePane === 'inspector' ? 'flex flex-1 min-h-0 min-w-0' : 'hidden'
              } lg:flex lg:flex-1 lg:min-h-0 lg:min-w-0`}
            >
              {activeStep ? (
                <StepInspector
                  step={activeStep}
                  allSteps={session.steps}
                  stepPosition={selectedIndex + 1}
                  totalVisibleSteps={filteredSteps.length}
                  hasPrevious={selectedIndex > 0}
                  hasNext={selectedIndex < filteredSteps.length - 1}
                  onPrevious={goPrevious}
                  onNext={goNext}
                  onJumpToStep={handleJumpToStep}
                  onCopy={copyToClipboard}
                />
              ) : (
                <main className="flex-1 flex items-center justify-center p-8 text-sm text-zinc-400">
                  No steps match your current filter. Reset filters in the timeline to inspect steps.
                </main>
              )}
            </div>
          </div>
        </div>
      ) : (
        <EmptyDropzone
          error={parseError}
          onDismissError={() => setParseError(null)}
          onFileSelected={handleUploadFile}
          onLoadDemo={handleLoadDemo}
          onOpenPasteModal={() => setIsPasteModalOpen(true)}
        />
      )}

      {/* Minimal Open-Source Footer */}
      <Footer />

      {/* Global Drag-Over Overlay */}
      {isGlobalDragging && (
        <div className="fixed inset-0 z-40 bg-zinc-950/85 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="rounded-xl border-2 border-dashed border-indigo-400 bg-[#111114] px-10 py-8 text-center space-y-2">
            <UploadCloud className="w-8 h-8 text-indigo-400 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-zinc-100">Drop .jsonl or .json log to replay</p>
            <p className="text-xs text-zinc-400 font-mono">Processed 100% locally in your browser</p>
          </div>
        </div>
      )}

      {/* Modals */}
      <PasteLogModal
        isOpen={isPasteModalOpen}
        onClose={() => setIsPasteModalOpen(false)}
        onSubmitRawLog={loadRawLog}
      />

      <ReadmeModal
        isOpen={isReadmeModalOpen}
        onClose={() => setIsReadmeModalOpen(false)}
        onCopy={copyToClipboard}
        onDownload={downloadFile}
      />

      {/* Toast Feedback */}
      <Toast message={toastMessage} />
    </div>
  );
}
