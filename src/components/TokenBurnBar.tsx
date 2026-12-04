import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
} from 'lucide-react';
import type { TraceSession } from '../types/trace';
import { formatBytes, formatTokens } from '../utils/parser';

interface TokenBurnBarProps {
  session: TraceSession;
  onJumpToStep: (stepId: string) => void;
  onCopyReport: () => void;
  onDownloadReport: () => void;
}

export function TokenBurnBar({
  session,
  onJumpToStep,
  onCopyReport,
  onDownloadReport,
}: TokenBurnBarProps) {
  const { metrics } = session;
  const firstSpike = metrics.spikeWarnings[0];
  const barTone =
    metrics.contextUtilizationPct >= 75
      ? 'bg-rose-500'
      : metrics.spikeWarnings.length > 0 || metrics.contextUtilizationPct >= 50
        ? 'bg-amber-400'
        : 'bg-indigo-400';

  return (
    <section
      aria-label="Token burn and session diagnostics"
      className="border-b border-zinc-800 bg-[#0d0d10] px-3 sm:px-4 lg:px-5 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-x-4 gap-y-2 shrink-0"
    >
      {/* Left: Live Telemetry Metrics */}
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs min-w-0">
        {/* Validation Status */}
        <div className="flex items-center gap-1.5 text-emerald-400 whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono font-medium">
            {session.sourceFormat === 'claude-jsonl' ? 'Valid JSONL' : 'Valid JSON'}
          </span>
        </div>

        <span className="hidden sm:inline text-zinc-800" aria-hidden="true">|</span>

        {/* Input / Output Tokens */}
        <div className="flex items-center gap-1 whitespace-nowrap">
          <span className="text-zinc-500">Tokens</span>
          <span className="font-mono tabular-nums text-zinc-100 font-medium">
            {formatTokens(metrics.totalInputTokens)} in
          </span>
          <span className="text-zinc-600" aria-hidden="true">/</span>
          <span className="font-mono tabular-nums text-zinc-200">
            {formatTokens(metrics.totalOutputTokens)} out
          </span>
        </div>

        {/* Estimated Cost */}
        <div className="flex items-center gap-1 whitespace-nowrap">
          <span className="text-zinc-500">Cost</span>
          <span className="font-mono tabular-nums text-zinc-100 font-medium">
            ${metrics.estimatedCostUsd.toFixed(4)}
          </span>
        </div>

        {/* Payload Size */}
        <div className="hidden md:flex items-center gap-1 whitespace-nowrap">
          <span className="text-zinc-500">Size</span>
          <span className="font-mono tabular-nums text-zinc-300">
            {formatBytes(metrics.payloadBytes)}
          </span>
        </div>

        {/* Peak Context Window Meter */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-zinc-500">Context</span>
          <div
            className="w-16 h-1.5 rounded-full bg-zinc-800 overflow-hidden"
            role="progressbar"
            aria-label="Context window utilization"
            aria-valuenow={Math.round(metrics.contextUtilizationPct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full rounded-full ${barTone}`}
              style={{ width: `${Math.max(4, Math.min(100, metrics.contextUtilizationPct))}%` }}
            />
          </div>
          <span className="font-mono tabular-nums text-zinc-300">
            {formatTokens(metrics.peakContextTokens)} ({metrics.contextUtilizationPct}%)
          </span>
        </div>

        {/* Context Spike Warning */}
        {firstSpike && (
          <button
            type="button"
            onClick={() => onJumpToStep(firstSpike.stepId)}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border border-amber-500/40 bg-amber-500/12 text-amber-300 hover:bg-amber-500/20 font-mono text-[11px] tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            title={firstSpike.reason}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Spike: Step {firstSpike.stepIndex} (+{formatTokens(firstSpike.deltaTokens)})
            </span>
          </button>
        )}
      </div>

      {/* Right: One-Click Export Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onCopyReport}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Copy className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
          <span>Copy Report</span>
        </button>

        <button
          type="button"
          onClick={onDownloadReport}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Markdown Report</span>
        </button>
      </div>
    </section>
  );
}
