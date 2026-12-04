import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  User,
} from 'lucide-react';
import type { TraceStep } from '../types/trace';
import { formatTimestamp, formatTokens } from '../utils/parser';
import { CodeReadViewer } from './CodeReadViewer';
import { DiffViewer } from './DiffViewer';
import { StepBadge } from './StepBadge';
import { TerminalOutput } from './TerminalOutput';
import { ThinkingBlock } from './ThinkingBlock';

interface StepInspectorProps {
  step: TraceStep;
  allSteps: TraceStep[];
  stepPosition: number;
  totalVisibleSteps: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onJumpToStep: (stepId: string) => void;
  onCopy: (text: string, label: string) => void;
}

export function StepInspector({
  step,
  allSteps,
  stepPosition,
  totalVisibleSteps,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  onJumpToStep,
  onCopy,
}: StepInspectorProps) {
  const [showRaw, setShowRaw] = useState(false);

  return (
    <main
      aria-label="Step inspector"
      className="flex-1 min-w-0 flex flex-col bg-[#09090b] overflow-hidden"
    >
      {/* Inspector Sticky Subheader: Step Title & Prev/Next Controls */}
      <div className="px-5 py-3.5 border-b border-zinc-800 bg-[#0b0b0e] flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs tabular-nums text-zinc-500">
              Step {step.index}
            </span>
            <StepBadge kind={step.kind} showIcon size="sm" />
            <h1 className="text-sm sm:text-[15px] font-semibold text-zinc-100 truncate">
              {step.title}
            </h1>
          </div>

          {/* Unboxed Tabular Metadata Row */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-zinc-500">
            <span>{formatTimestamp(step.timestamp)} UTC</span>
            <span aria-hidden="true">·</span>
            <span>In: {formatTokens(step.inputTokens)}</span>
            <span aria-hidden="true">·</span>
            <span>Out: {formatTokens(step.outputTokens)}</span>
            <span aria-hidden="true">·</span>
            <span>Context: {formatTokens(step.cumulativeContextTokens)}</span>
            {step.durationMs !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span>{step.durationMs}ms</span>
              </>
            )}
            {step.model && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-400">{step.model}</span>
              </>
            )}
          </div>
        </div>

        {/* Previous / Next Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden xl:inline font-mono text-[11px] tabular-nums text-zinc-500 mr-1">
            {stepPosition} / {totalVisibleSteps} · Use ↑↓ keys
          </span>
          <button
            type="button"
            onClick={onPrevious}
            disabled={!hasPrevious}
            aria-label="Previous step"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!hasNext}
            aria-label="Next step"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Canvas */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-6 space-y-5">
        {/* Context Spike Warning Banner */}
        {step.isContextSpike && step.spikeReason && (
          <div
            role="status"
            className="flex items-start gap-3 px-4 py-3 rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-200 text-xs"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold text-amber-300">Context Window Spike Detected</p>
              <p className="text-amber-200/85 font-mono">
                {step.spikeReason} · Cumulative context reached{' '}
                {formatTokens(step.cumulativeContextTokens)} tokens.
              </p>
            </div>
          </div>
        )}

        {/* User Prompt View */}
        {step.kind === 'user' && step.text && (
          <section
            aria-label="User prompt"
            className="rounded-lg border border-zinc-800 bg-[#111114] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-800 bg-[#141418]">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span className="text-xs font-semibold text-zinc-100">User Prompt</span>
              </div>
              <button
                type="button"
                onClick={() => onCopy(step.text ?? '', 'Copied user prompt')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy
              </button>
            </div>
            <div className="px-5 py-4 text-sm leading-relaxed text-zinc-100 whitespace-pre-wrap">
              {step.text}
            </div>
          </section>
        )}

        {/* Quick-Jump Session Milestones on Step 1 */}
        {step.index === 1 && allSteps.length > 1 && (
          <section
            aria-label="Session milestones"
            className="rounded-lg border border-zinc-800 bg-[#111114] overflow-hidden"
          >
            <div className="px-4 py-2.5 border-b border-zinc-800 bg-[#141418] flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200">
                Session Key Milestones
              </span>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                Click any step to jump directly
              </span>
            </div>
            <div className="divide-y divide-zinc-800/70">
              {allSteps
                .filter((s) => s.index > 1 && (s.kind === 'error' || s.kind === 'edit' || s.kind === 'bash' || s.isContextSpike))
                .map((milestone) => (
                  <button
                    key={milestone.id}
                    type="button"
                    onClick={() => onJumpToStep(milestone.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs tabular-nums text-zinc-500 w-6 shrink-0">
                        {String(milestone.index).padStart(2, '0')}
                      </span>
                      <StepBadge kind={milestone.kind} />
                      <span className="text-xs font-medium text-zinc-200 truncate">
                        {milestone.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-zinc-500 shrink-0">
                      {milestone.isContextSpike && (
                        <span className="text-amber-400">
                          +{formatTokens(milestone.contextDeltaTokens)} spike
                        </span>
                      )}
                      {milestone.bash && (
                        <span
                          className={
                            milestone.bash.exitCode === 0 ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          Exit {milestone.bash.exitCode}
                        </span>
                      )}
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
                    </div>
                  </button>
                ))}
            </div>
          </section>
        )}

        {/* Collapsible Thinking Block */}
        {step.thinking && (
          <ThinkingBlock
            key={step.id}
            thinking={step.thinking}
            outputTokens={step.outputTokens}
            defaultExpanded={true}
            onCopy={onCopy}
          />
        )}

        {/* File Read Viewer */}
        {step.read && <CodeReadViewer read={step.read} onCopy={onCopy} />}

        {/* Split / Unified Diff Viewer */}
        {step.edit && <DiffViewer edit={step.edit} onCopy={onCopy} />}

        {/* Terminal Output Box */}
        {step.bash && <TerminalOutput bash={step.bash} onCopy={onCopy} />}

        {/* Standalone Error Message (non-bash error) */}
        {step.errorMessage && !step.bash && (
          <section
            aria-label="Error details"
            className="rounded-lg border border-rose-500/40 bg-rose-950/20 px-4 py-3.5 space-y-1.5"
          >
            <p className="text-xs font-semibold text-rose-300">Error Output</p>
            <pre className="font-mono text-xs text-rose-200 whitespace-pre-wrap m-0">
              {step.errorMessage}
            </pre>
          </section>
        )}

        {/* Generic Assistant Text (when not already shown as User/Thinking/Read/Edit/Bash) */}
        {step.text && step.kind !== 'user' && !step.read && !step.bash && (
          <section
            aria-label="Step content"
            className="rounded-lg border border-zinc-800 bg-[#111114] px-5 py-4 text-sm leading-relaxed text-zinc-200 whitespace-pre-wrap"
          >
            {step.text}
          </section>
        )}

        {/* Collapsible Raw JSON Event Payload */}
        {step.raw !== undefined && (
          <div className="pt-2 border-t border-zinc-800/70">
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              aria-expanded={showRaw}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
            >
              {showRaw ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              Inspect Raw Event JSON
            </button>

            {showRaw && (
              <pre className="mt-2.5 p-4 rounded-lg border border-zinc-800 bg-[#0c0c0f] font-mono text-xs text-zinc-400 overflow-x-auto leading-5">
                {JSON.stringify(step.raw, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
