import { AlertTriangle, Search, UploadCloud } from 'lucide-react';
import type { StepKind, TraceStep } from '../types/trace';
import { formatTimestamp, formatTokens } from '../utils/parser';
import { StepBadge } from './StepBadge';

const FILTER_OPTIONS: { value: StepKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'user', label: 'User' },
  { value: 'thinking', label: 'Thinking' },
  { value: 'read', label: 'Read' },
  { value: 'edit', label: 'Edit' },
  { value: 'bash', label: 'Bash' },
  { value: 'error', label: 'Error' },
];

interface TimelineScrubberProps {
  steps: TraceStep[];
  filteredSteps: TraceStep[];
  selectedStepId: string | null;
  activeFilter: StepKind | 'all';
  searchQuery: string;
  countsByKind: Record<StepKind, number>;
  onSelectStep: (stepId: string) => void;
  onFilterChange: (filter: StepKind | 'all') => void;
  onSearchChange: (query: string) => void;
  onOpenDropzone: () => void;
}

export function TimelineScrubber({
  steps,
  filteredSteps,
  selectedStepId,
  activeFilter,
  searchQuery,
  countsByKind,
  onSelectStep,
  onFilterChange,
  onSearchChange,
  onOpenDropzone,
}: TimelineScrubberProps) {
  return (
    <aside
      aria-label="Timeline scrubber"
      className="w-full lg:w-[320px] xl:w-[340px] border-b lg:border-b-0 lg:border-r border-zinc-800 bg-[#0b0b0e] flex flex-col shrink-0 min-h-0"
    >
      {/* Sidebar Header + Search + Filters */}
      <div className="p-3.5 border-b border-zinc-800/80 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-zinc-200 tracking-wide">
            Execution Timeline
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-zinc-500">
            {filteredSteps.length} / {steps.length} steps
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter by file, command, text..."
            aria-label="Filter timeline steps"
            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-zinc-900/90 border border-zinc-800 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Interactive Type Filters */}
        <div
          role="group"
          aria-label="Filter by step type"
          className="flex flex-wrap gap-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const count = opt.value === 'all' ? steps.length : countsByKind[opt.value];
            const isActive = activeFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onFilterChange(opt.value)}
                aria-pressed={isActive}
                className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  isActive
                    ? 'bg-zinc-800 text-zinc-100 border-zinc-600'
                    : 'bg-zinc-900/50 text-zinc-400 border-zinc-800/80 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                {opt.label}{' '}
                <span className="ml-0.5 text-zinc-500">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Vertical Step List */}
      <nav
        aria-label="Agent steps"
        className="flex-1 overflow-y-auto divide-y divide-zinc-800/60"
      >
        {filteredSteps.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-xs text-zinc-400">No steps match the current filter.</p>
            <button
              type="button"
              onClick={() => {
                onFilterChange('all');
                onSearchChange('');
              }}
              className="text-xs text-indigo-400 hover:text-indigo-300 underline underline-offset-2 cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          filteredSteps.map((step) => {
            const isSelected = step.id === selectedStepId;
            const totalStepTokens = step.inputTokens + step.outputTokens;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-current={isSelected ? 'step' : undefined}
                className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                  isSelected
                    ? 'bg-zinc-800/75 text-zinc-100'
                    : 'hover:bg-zinc-900/80 text-zinc-300'
                }`}
              >
                {/* Row 1: Index + Badge + Timestamp */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] tabular-nums text-zinc-500 w-5 shrink-0">
                      {String(step.index).padStart(2, '0')}
                    </span>
                    <StepBadge kind={step.kind} />
                    {step.isContextSpike && (
                      <span
                        className="inline-flex items-center gap-0.5 text-[10px] font-mono text-amber-400 whitespace-nowrap shrink-0"
                        title={step.spikeReason}
                      >
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        Spike
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-500 shrink-0">
                    {formatTimestamp(step.timestamp)}
                  </span>
                </div>

                {/* Row 2: Title */}
                <div className="pl-7 space-y-1">
                  <p
                    className={`text-xs font-medium truncate ${
                      isSelected ? 'text-zinc-50' : 'text-zinc-200'
                    }`}
                  >
                    {step.title}
                  </p>

                  {/* Row 3: Token counts + Exit code preview */}
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-zinc-500">
                    <span className="truncate">
                      {formatTokens(totalStepTokens)} tok
                      {step.outputTokens > 0 ? ` (${formatTokens(step.outputTokens)} out)` : ''}
                    </span>
                    {step.bash && (
                      <span
                        className={
                          step.bash.exitCode === 0 ? 'text-emerald-400' : 'text-rose-400'
                        }
                      >
                        exit {step.bash.exitCode}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </nav>

      {/* Sidebar Bottom Utility */}
      <div className="p-2.5 border-t border-zinc-800/80 bg-[#09090b] shrink-0">
        <button
          type="button"
          onClick={onOpenDropzone}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 bg-zinc-900/60 hover:bg-zinc-800/80 border border-zinc-800 rounded-md transition-colors cursor-pointer"
        >
          <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Import / Drop Another Log</span>
        </button>
      </div>
    </aside>
  );
}
