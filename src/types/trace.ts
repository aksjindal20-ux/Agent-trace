export type StepKind = 'user' | 'thinking' | 'read' | 'edit' | 'bash' | 'error';

export interface FileEditPayload {
  filePath: string;
  language: string;
  before: string;
  after: string;
  summary?: string;
}

export interface FileReadPayload {
  filePath: string;
  language: string;
  content: string;
  startLine?: number;
  endLine?: number;
}

export interface BashPayload {
  command: string;
  cwd?: string;
  stdout: string;
  stderr?: string;
  exitCode: number;
  durationMs?: number;
}

export interface TraceStep {
  id: string;
  index: number;
  kind: StepKind;
  title: string;
  subtitle?: string;
  timestamp: string;
  durationMs?: number;
  inputTokens: number;
  outputTokens: number;
  cumulativeContextTokens: number;
  contextDeltaTokens: number;
  isContextSpike: boolean;
  spikeReason?: string;
  model?: string;
  toolName?: string;
  text?: string;
  thinking?: string;
  read?: FileReadPayload;
  edit?: FileEditPayload;
  bash?: BashPayload;
  errorMessage?: string;
  raw?: unknown;
}

export interface ContextSpikeWarning {
  stepId: string;
  stepIndex: number;
  stepTitle: string;
  deltaTokens: number;
  cumulativeTokens: number;
  reason: string;
}

export interface SessionMetrics {
  totalSteps: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  peakContextTokens: number;
  contextWindowLimit: number;
  contextUtilizationPct: number;
  estimatedCostUsd: number;
  payloadBytes: number;
  errorCount: number;
  spikeWarnings: ContextSpikeWarning[];
  countsByKind: Record<StepKind, number>;
}

export interface TraceSession {
  id: string;
  name: string;
  sourceFormat: 'claude-jsonl' | 'standard-json';
  model: string;
  createdAt: string;
  steps: TraceStep[];
  metrics: SessionMetrics;
  warnings: string[];
}

export interface ParseError {
  message: string;
  line?: number;
  detail?: string;
}

export type ParseResult =
  | { ok: true; session: TraceSession }
  | { ok: false; error: ParseError };

export type DiffLineType = 'context' | 'add' | 'remove';

export interface DiffLine {
  type: DiffLineType;
  content: string;
  oldLineNumber: number | null;
  newLineNumber: number | null;
}

export interface SplitDiffCell {
  type: DiffLineType | 'empty';
  content: string;
  lineNumber: number | null;
}

export interface SplitDiffRow {
  left: SplitDiffCell;
  right: SplitDiffCell;
}

export type TokenCategory =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'type'
  | 'operator'
  | 'function';

export interface SyntaxToken {
  category: TokenCategory;
  value: string;
}
