import type {
  ContextSpikeWarning,
  ParseResult,
  SessionMetrics,
  StepKind,
  TraceSession,
  TraceStep,
} from '../types/trace';
import { inferLanguage } from './diff';

// Transparent Claude Sonnet 4 reference pricing ($/1M tokens)
const INPUT_COST_PER_MILLION = 3.0;
const OUTPUT_COST_PER_MILLION = 15.0;
const DEFAULT_CONTEXT_WINDOW_LIMIT = 200_000;
const SPIKE_DELTA_THRESHOLD = 18_000;
const CONTEXT_WARNING_RATIO = 0.65;

interface RawStepDraft {
  id: string;
  kind: StepKind;
  title: string;
  subtitle?: string;
  timestamp: string;
  durationMs?: number;
  inputTokens: number;
  outputTokens: number;
  model?: string;
  toolName?: string;
  toolUseId?: string;
  text?: string;
  thinking?: string;
  read?: TraceStep['read'];
  edit?: TraceStep['edit'];
  bash?: TraceStep['bash'];
  errorMessage?: string;
  raw?: unknown;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function getString(obj: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.length > 0) return val;
  }
  return undefined;
}

function getStringAllowEmpty(obj: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string') return val;
  }
  return undefined;
}

function getNumber(obj: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
  }
  return undefined;
}

function normalizeStepKind(rawKind?: string): StepKind {
  const k = (rawKind ?? '').toLowerCase();
  if (k === 'user' || k === 'prompt' || k === 'human') return 'user';
  if (k === 'thinking' || k === 'thought' || k === 'reasoning') return 'thinking';
  if (k === 'read' || k === 'view' || k === 'file_read' || k === 'read_file' || k === 'grep' || k === 'glob') {
    return 'read';
  }
  if (k === 'edit' || k === 'write' || k === 'diff' || k === 'patch' || k === 'file_edit' || k === 'multiedit') {
    return 'edit';
  }
  if (k === 'error' || k === 'exception' || k === 'failure') return 'error';
  if (k === 'bash' || k === 'shell' || k === 'command' || k === 'exec' || k === 'terminal') return 'bash';
  return 'thinking';
}

function extractUsage(obj: Record<string, unknown>): { input: number; output: number } {
  const usage = asRecord(obj.usage) ?? asRecord(asRecord(obj.message)?.usage);
  if (usage) {
    const input =
      (getNumber(usage, 'input_tokens', 'inputTokens', 'prompt_tokens') ?? 0) +
      (getNumber(usage, 'cache_read_input_tokens', 'cache_creation_input_tokens') ?? 0);
    const output = getNumber(usage, 'output_tokens', 'outputTokens', 'completion_tokens') ?? 0;
    return { input, output };
  }
  return {
    input: getNumber(obj, 'inputTokens', 'input_tokens', 'promptTokens') ?? 0,
    output: getNumber(obj, 'outputTokens', 'output_tokens', 'completionTokens') ?? 0,
  };
}

function estimateTokensFromText(text?: string): number {
  if (!text) return 0;
  return Math.max(1, Math.round(text.length / 4));
}

function parseClaudeJsonlRecords(records: Record<string, unknown>[], warnings: string[]): RawStepDraft[] {
  const drafts: RawStepDraft[] = [];
  const toolStepById = new Map<string, RawStepDraft>();
  let seq = 1;

  for (const rec of records) {
    const recType = getString(rec, 'type', 'role') ?? '';
    const timestamp = getString(rec, 'timestamp', 'created_at', 'time') ?? new Date().toISOString();
    const message = asRecord(rec.message) ?? rec;
    const model = getString(message, 'model') ?? getString(rec, 'model');
    const usage = extractUsage(rec);
    const content = message.content ?? rec.content;

    // Handle Claude Code user message (either text prompt or tool_result array)
    if (recType === 'user') {
      if (typeof content === 'string') {
        drafts.push({
          id: getString(rec, 'uuid', 'id') ?? `step-${seq++}`,
          kind: 'user',
          title: 'User Prompt',
          subtitle: content.slice(0, 84),
          timestamp,
          inputTokens: usage.input || estimateTokensFromText(content),
          outputTokens: usage.output,
          text: content,
          model,
          raw: rec,
        });
        continue;
      }

      if (Array.isArray(content)) {
        for (const item of content) {
          const block = asRecord(item);
          if (!block) continue;
          const blockType = getString(block, 'type');

          if (blockType === 'text') {
            const text = getString(block, 'text') ?? '';
            if (!text.trim()) continue;
            drafts.push({
              id: getString(rec, 'uuid', 'id') ?? `step-${seq++}`,
              kind: 'user',
              title: 'User Prompt',
              subtitle: text.slice(0, 84),
              timestamp,
              inputTokens: usage.input || estimateTokensFromText(text),
              outputTokens: usage.output,
              text,
              model,
              raw: rec,
            });
          } else if (blockType === 'tool_result') {
            const toolUseId = getString(block, 'tool_use_id');
            const isError = block.is_error === true;
            const exitCode = getNumber(block, 'exit_code', 'exitCode') ?? (isError ? 1 : 0);
            const durationMs = getNumber(block, 'duration_ms', 'durationMs') ?? getNumber(rec, 'duration_ms', 'durationMs');
            const resultContent =
              typeof block.content === 'string'
                ? block.content
                : Array.isArray(block.content)
                  ? block.content
                      .map((c) => (asRecord(c)?.text as string) ?? '')
                      .filter(Boolean)
                      .join('\n')
                  : '';
            const stderr = getString(block, 'stderr');

            const target = toolUseId ? toolStepById.get(toolUseId) : undefined;
            if (target) {
              if (durationMs !== undefined) target.durationMs = durationMs;
              // Merge token usage from tool_result payload if provided
              if (usage.input > 0 && target.inputTokens === 0) {
                target.inputTokens = usage.input;
              }
              if (target.bash) {
                target.bash.stdout = resultContent;
                if (stderr) target.bash.stderr = stderr;
                target.bash.exitCode = exitCode;
                if (durationMs !== undefined) target.bash.durationMs = durationMs;
                if (isError || exitCode !== 0) {
                  target.kind = 'error';
                  target.errorMessage = stderr || `Command exited with status ${exitCode}`;
                }
              } else if (target.read) {
                target.read.content = resultContent;
                if (isError) {
                  target.kind = 'error';
                  target.errorMessage = resultContent || 'File read failed';
                }
              } else if (isError) {
                target.kind = 'error';
                target.errorMessage = resultContent || 'Tool execution failed';
              }
            } else if (isError) {
              drafts.push({
                id: getString(rec, 'uuid', 'id') ?? `step-${seq++}`,
                kind: 'error',
                title: 'Tool Error',
                subtitle: resultContent.slice(0, 84),
                timestamp,
                durationMs,
                inputTokens: usage.input || estimateTokensFromText(resultContent),
                outputTokens: usage.output,
                errorMessage: resultContent,
                text: resultContent,
                raw: rec,
              });
            }
          }
        }
      }
      continue;
    }

    // Handle assistant messages (may contain thinking, text, and tool_use blocks)
    if (recType === 'assistant') {
      const blocks = Array.isArray(content)
        ? content
        : typeof content === 'string'
          ? [{ type: 'text', text: content }]
          : [];

      const nonEmptyBlocks = blocks.map(asRecord).filter((b): b is Record<string, unknown> => b !== null);
      const divisor = Math.max(1, nonEmptyBlocks.length);

      nonEmptyBlocks.forEach((block, blockIdx) => {
        const blockType = getString(block, 'type') ?? 'text';
        const blockInputTokens = blockIdx === 0 ? usage.input : 0;
        const blockOutputTokens = Math.round(usage.output / divisor);
        const stepId = `${getString(rec, 'uuid', 'id') ?? `step-${seq++}`}${nonEmptyBlocks.length > 1 ? `-${blockIdx + 1}` : ''}`;

        if (blockType === 'thinking') {
          const thinkingText = getString(block, 'thinking', 'text') ?? '';
          drafts.push({
            id: stepId,
            kind: 'thinking',
            title: getString(block, 'title') ?? 'Agent Reasoning',
            subtitle: thinkingText.split('\n')[0]?.slice(0, 84),
            timestamp,
            durationMs: getNumber(block, 'duration_ms', 'durationMs') ?? getNumber(rec, 'duration_ms', 'durationMs'),
            inputTokens: blockInputTokens,
            outputTokens: blockOutputTokens || estimateTokensFromText(thinkingText),
            thinking: thinkingText,
            model,
            raw: block,
          });
          return;
        }

        if (blockType === 'tool_use') {
          const toolName = getString(block, 'name') ?? 'Tool';
          const toolUseId = getString(block, 'id');
          const input = asRecord(block.input) ?? {};
          const lowerTool = toolName.toLowerCase();

          if (lowerTool === 'read' || lowerTool === 'read_file' || lowerTool === 'view_file') {
            const filePath = getString(input, 'file_path', 'path', 'filePath') ?? 'unknown';
            const draft: RawStepDraft = {
              id: stepId,
              kind: 'read',
              title: `Read ${filePath}`,
              subtitle: filePath,
              timestamp,
              durationMs: getNumber(rec, 'duration_ms', 'durationMs'),
              inputTokens: blockInputTokens,
              outputTokens: blockOutputTokens,
              model,
              toolName,
              toolUseId,
              read: {
                filePath,
                language: inferLanguage(filePath),
                content: getStringAllowEmpty(input, 'content') ?? '',
                startLine: getNumber(input, 'offset', 'start_line', 'startLine') ?? 1,
              },
              raw: block,
            };
            drafts.push(draft);
            if (toolUseId) toolStepById.set(toolUseId, draft);
            return;
          }

          if (
            lowerTool === 'edit' ||
            lowerTool === 'multiedit' ||
            lowerTool === 'write' ||
            lowerTool === 'str_replace_editor'
          ) {
            const filePath = getString(input, 'file_path', 'path', 'filePath') ?? 'unknown';
            const before = getStringAllowEmpty(input, 'old_string', 'before', 'oldContent', 'old_str') ?? '';
            const after =
              getStringAllowEmpty(input, 'new_string', 'after', 'newContent', 'new_str', 'content') ?? '';
            const draft: RawStepDraft = {
              id: stepId,
              kind: 'edit',
              title: `Edit ${filePath}`,
              subtitle: getString(input, 'summary', 'description') ?? filePath,
              timestamp,
              durationMs: getNumber(rec, 'duration_ms', 'durationMs'),
              inputTokens: blockInputTokens,
              outputTokens: blockOutputTokens,
              model,
              toolName,
              toolUseId,
              edit: {
                filePath,
                language: inferLanguage(filePath),
                before,
                after,
                summary: getString(input, 'summary', 'description'),
              },
              raw: block,
            };
            drafts.push(draft);
            if (toolUseId) toolStepById.set(toolUseId, draft);
            return;
          }

          if (lowerTool === 'bash' || lowerTool === 'shell' || lowerTool === 'execute_command') {
            const command = getString(input, 'command', 'cmd') ?? '';
            const cwd = getString(input, 'cwd', 'workdir') ?? '~/repo';
            const draft: RawStepDraft = {
              id: stepId,
              kind: 'bash',
              title: getString(input, 'description') ?? `Run ${command.slice(0, 48)}`,
              subtitle: command,
              timestamp,
              durationMs: getNumber(rec, 'duration_ms', 'durationMs'),
              inputTokens: blockInputTokens,
              outputTokens: blockOutputTokens,
              model,
              toolName,
              toolUseId,
              bash: {
                command,
                cwd,
                stdout: '',
                exitCode: 0,
              },
              raw: block,
            };
            drafts.push(draft);
            if (toolUseId) toolStepById.set(toolUseId, draft);
            return;
          }

          // Generic tool fallback
          const draft: RawStepDraft = {
            id: stepId,
            kind: normalizeStepKind(toolName),
            title: `${toolName}`,
            subtitle: JSON.stringify(input).slice(0, 84),
            timestamp,
            inputTokens: blockInputTokens,
            outputTokens: blockOutputTokens,
            model,
            toolName,
            toolUseId,
            text: JSON.stringify(input, null, 2),
            raw: block,
          };
          drafts.push(draft);
          if (toolUseId) toolStepById.set(toolUseId, draft);
          return;
        }

        if (blockType === 'text') {
          const text = getString(block, 'text') ?? '';
          if (!text.trim()) return;
          drafts.push({
            id: stepId,
            kind: 'thinking',
            title: 'Assistant Response',
            subtitle: text.slice(0, 84),
            timestamp,
            inputTokens: blockInputTokens,
            outputTokens: blockOutputTokens || estimateTokensFromText(text),
            text,
            model,
            raw: block,
          });
        }
      });
      continue;
    }

    // Fallback: record looks like a standard step object inside JSONL
    const standard = parseStandardStepObject(rec, seq++);
    if (standard) {
      drafts.push(standard);
    } else {
      warnings.push(`Skipped unrecognized JSONL entry of type "${recType || 'unknown'}".`);
    }
  }

  return drafts;
}

function parseStandardStepObject(obj: Record<string, unknown>, seq: number): RawStepDraft | null {
  const rawKind = getString(obj, 'kind', 'type', 'role', 'stepType', 'action');
  const command = getString(obj, 'command', 'cmd');
  const filePath = getString(obj, 'filePath', 'file_path', 'path');
  const before = getStringAllowEmpty(obj, 'before', 'old_string', 'oldContent', 'original');
  const after = getStringAllowEmpty(obj, 'after', 'new_string', 'newContent', 'modified');
  const thinking = getString(obj, 'thinking', 'thought', 'reasoning');
  const text = getString(obj, 'text', 'content', 'message', 'prompt');
  const errorMessage = getString(obj, 'error', 'errorMessage', 'stderr');
  const exitCode = getNumber(obj, 'exitCode', 'exit_code');

  let kind: StepKind = rawKind ? normalizeStepKind(rawKind) : 'thinking';
  if (!rawKind) {
    if (before !== undefined && after !== undefined) kind = 'edit';
    else if (command) kind = exitCode && exitCode !== 0 ? 'error' : 'bash';
    else if (filePath && text) kind = 'read';
    else if (thinking) kind = 'thinking';
    else if (errorMessage) kind = 'error';
  }
  if ((kind === 'bash' || command) && ((exitCode !== undefined && exitCode !== 0) || obj.isError === true)) {
    kind = 'error';
  }

  if (!rawKind && !command && !filePath && !thinking && !text && !errorMessage && before === undefined) {
    return null;
  }

  const usage = extractUsage(obj);
  const timestamp = getString(obj, 'timestamp', 'time', 'createdAt', 'created_at') ?? new Date().toISOString();
  const durationMs = getNumber(obj, 'durationMs', 'duration_ms', 'latencyMs');
  const id = getString(obj, 'id', 'uuid') ?? `step-${seq}`;
  const model = getString(obj, 'model');

  const draft: RawStepDraft = {
    id,
    kind,
    title:
      getString(obj, 'title', 'label', 'name') ??
      (kind === 'user'
        ? 'User Prompt'
        : kind === 'thinking'
          ? 'Agent Reasoning'
          : kind === 'read'
            ? `Read ${filePath ?? 'file'}`
            : kind === 'edit'
              ? `Edit ${filePath ?? 'file'}`
              : command
                ? `Run ${command.slice(0, 48)}`
                : kind === 'error'
                  ? 'Execution Error'
                  : `Step ${seq}`),
    subtitle: getString(obj, 'subtitle', 'summary') ?? filePath ?? command ?? (text ?? thinking ?? '').slice(0, 84),
    timestamp,
    durationMs,
    inputTokens: usage.input,
    outputTokens: usage.output,
    model,
    raw: obj,
  };

  if (kind === 'edit' || (before !== undefined && after !== undefined)) {
    draft.edit = {
      filePath: filePath ?? 'untitled.ts',
      language: getString(obj, 'language') ?? inferLanguage(filePath),
      before: before ?? '',
      after: after ?? '',
      summary: getString(obj, 'summary', 'description'),
    };
  } else if (command || kind === 'bash' || (kind === 'error' && (command || exitCode !== undefined))) {
    draft.bash = {
      command: command ?? '(shell command)',
      cwd: getString(obj, 'cwd', 'workdir') ?? '~/repo',
      stdout: getStringAllowEmpty(obj, 'stdout', 'output') ?? text ?? '',
      stderr: getString(obj, 'stderr'),
      exitCode: exitCode ?? (kind === 'error' ? 1 : 0),
      durationMs,
    };
  } else if (kind === 'read') {
    draft.read = {
      filePath: filePath ?? 'file.ts',
      language: getString(obj, 'language') ?? inferLanguage(filePath),
      content: text ?? '',
      startLine: getNumber(obj, 'startLine', 'start_line') ?? 1,
    };
  }

  if (thinking) draft.thinking = thinking;
  if (text && !draft.read && !draft.bash) draft.text = text;
  if (errorMessage) draft.errorMessage = errorMessage;

  return draft;
}

export function computeSessionMetrics(
  steps: TraceStep[],
  payloadBytes: number,
  contextWindowLimit = DEFAULT_CONTEXT_WINDOW_LIMIT
): SessionMetrics {
  const countsByKind: Record<StepKind, number> = {
    user: 0,
    thinking: 0,
    read: 0,
    edit: 0,
    bash: 0,
    error: 0,
  };

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let peakContextTokens = 0;
  let errorCount = 0;
  const spikeWarnings: ContextSpikeWarning[] = [];

  for (const step of steps) {
    countsByKind[step.kind]++;
    totalInputTokens += step.inputTokens;
    totalOutputTokens += step.outputTokens;
    if (step.cumulativeContextTokens > peakContextTokens) {
      peakContextTokens = step.cumulativeContextTokens;
    }
    if (step.kind === 'error') {
      errorCount++;
    }
    if (step.isContextSpike && step.spikeReason) {
      spikeWarnings.push({
        stepId: step.id,
        stepIndex: step.index,
        stepTitle: step.title,
        deltaTokens: step.contextDeltaTokens,
        cumulativeTokens: step.cumulativeContextTokens,
        reason: step.spikeReason,
      });
    }
  }

  const totalTokens = totalInputTokens + totalOutputTokens;
  const estimatedCostUsd =
    (totalInputTokens / 1_000_000) * INPUT_COST_PER_MILLION +
    (totalOutputTokens / 1_000_000) * OUTPUT_COST_PER_MILLION;
  const contextUtilizationPct = Math.min(100, Math.round((peakContextTokens / contextWindowLimit) * 1000) / 10);

  return {
    totalSteps: steps.length,
    totalInputTokens,
    totalOutputTokens,
    totalTokens,
    peakContextTokens,
    contextWindowLimit,
    contextUtilizationPct,
    estimatedCostUsd,
    payloadBytes,
    errorCount,
    spikeWarnings,
    countsByKind,
  };
}

function finalizeSteps(drafts: RawStepDraft[], contextWindowLimit = DEFAULT_CONTEXT_WINDOW_LIMIT): TraceStep[] {
  let runningContext = 0;
  return drafts.map((draft, idx) => {
    // Claude Code logs report cumulative prompt inputTokens per LLM call, or per-step deltas in simpler logs.
    // Track monotonically increasing context footprint while capturing single-step surges.
    const previousContext = runningContext;
    const stepAdded = draft.inputTokens + draft.outputTokens;
    let cumulativeContext: number;
    let deltaTokens: number;

    if (draft.inputTokens > runningContext && runningContext > 0) {
      // Looks like cumulative context measurement from Anthropic API usage
      cumulativeContext = draft.inputTokens + draft.outputTokens;
      deltaTokens = cumulativeContext - previousContext;
    } else {
      cumulativeContext = previousContext + stepAdded;
      deltaTokens = stepAdded;
    }
    runningContext = cumulativeContext;

    const reasons: string[] = [];
    if (deltaTokens >= SPIKE_DELTA_THRESHOLD) {
      reasons.push(`+${deltaTokens.toLocaleString()} tokens added in a single step`);
    }
    if (
      cumulativeContext / contextWindowLimit >= CONTEXT_WARNING_RATIO &&
      previousContext / contextWindowLimit < CONTEXT_WARNING_RATIO
    ) {
      reasons.push(`Context crossed ${Math.round(CONTEXT_WARNING_RATIO * 100)}% of ${(contextWindowLimit / 1000).toFixed(0)}k window`);
    }

    return {
      ...draft,
      index: idx + 1,
      cumulativeContextTokens: cumulativeContext,
      contextDeltaTokens: deltaTokens,
      isContextSpike: reasons.length > 0,
      spikeReason: reasons.length > 0 ? reasons.join(' · ') : undefined,
    };
  });
}

/**
 * Parses either a Claude Code .jsonl transcript or a standard JSON agent log.
 * 100% pure & client-side with detailed error messages for malformed inputs.
 */
export function parseAgentLog(rawText: string, fileName = 'pasted-session.jsonl'): ParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: {
        message: 'Log input is empty.',
        detail: 'Upload a .jsonl / .json transcript, paste raw log content, or load the realistic demo session.',
      },
    };
  }

  const payloadBytes = new TextEncoder().encode(rawText).length;
  const warnings: string[] = [];

  // Attempt 1: Single valid JSON document (array or wrapped object)
  if (trimmed.startsWith('[') || (trimmed.startsWith('{') && !trimmed.includes('\n{'))) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      let rawItems: unknown[] | null = null;
      let sessionName = fileName;
      let model = 'claude-sonnet-4-20250514';

      if (Array.isArray(parsed)) {
        rawItems = parsed;
      } else {
        const root = asRecord(parsed);
        if (root) {
          sessionName = getString(root, 'name', 'title', 'sessionName', 'session_id') ?? fileName;
          model = getString(root, 'model') ?? model;
          if (Array.isArray(root.steps)) rawItems = root.steps;
          else if (Array.isArray(root.events)) rawItems = root.events;
          else if (Array.isArray(root.messages)) rawItems = root.messages;
          else if (Array.isArray(root.transcript)) rawItems = root.transcript;
          else {
            // Single JSON object representing a single event
            rawItems = [root];
          }
        }
      }

      if (!rawItems || rawItems.length === 0) {
        return {
          ok: false,
          error: {
            message: 'JSON document contains no recognizable agent steps.',
            detail: 'Expected an array of steps or an object containing a "steps", "messages", or "events" array.',
          },
        };
      }

      const records = rawItems.map(asRecord).filter((r): r is Record<string, unknown> => r !== null);
      const looksLikeClaude = records.some(
        (r) => (r.type === 'assistant' || r.type === 'user') && (r.message !== undefined || Array.isArray(r.content))
      );

      const drafts = looksLikeClaude
        ? parseClaudeJsonlRecords(records, warnings)
        : records
            .map((rec, i) => parseStandardStepObject(rec, i + 1))
            .filter((d): d is RawStepDraft => d !== null);

      if (drafts.length === 0) {
        return {
          ok: false,
          error: {
            message: 'No renderable steps were found in this JSON log.',
            detail: 'Ensure entries include fields such as kind/type, content/thinking, command, or filePath.',
          },
        };
      }

      const steps = finalizeSteps(drafts);
      const detectedModel = steps.find((s) => s.model)?.model ?? model;
      const session: TraceSession = {
        id: `session-${Date.now()}`,
        name: sessionName,
        sourceFormat: looksLikeClaude ? 'claude-jsonl' : 'standard-json',
        model: detectedModel,
        createdAt: steps[0]?.timestamp ?? new Date().toISOString(),
        steps,
        metrics: computeSessionMetrics(steps, payloadBytes),
        warnings,
      };
      return { ok: true, session };
    } catch (err) {
      // If it starts with '{', fall through to JSONL parsing before reporting syntax error
      if (!trimmed.startsWith('{')) {
        return {
          ok: false,
          error: {
            message: 'Malformed JSON syntax.',
            detail: err instanceof Error ? err.message : 'Unable to parse JSON input.',
          },
        };
      }
    }
  }

  // Attempt 2: Line-delimited JSON (.jsonl) — standard Claude Code transcript format
  const lines = trimmed.split(/\r?\n/);
  const records: Record<string, unknown>[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      const parsed: unknown = JSON.parse(line);
      const rec = asRecord(parsed);
      if (!rec) {
        return {
          ok: false,
          error: {
            message: `Invalid JSONL entry on line ${i + 1}.`,
            line: i + 1,
            detail: 'Each line in a .jsonl transcript must be a JSON object.',
          },
        };
      }
      records.push(rec);
    } catch (err) {
      return {
        ok: false,
        error: {
          message: `Malformed JSON on line ${i + 1}.`,
          line: i + 1,
          detail: err instanceof Error ? err.message : 'Unexpected token in JSONL line.',
        },
      };
    }
  }

  if (records.length === 0) {
    return {
      ok: false,
      error: {
        message: 'No valid JSON objects found.',
        detail: 'Provide a valid .jsonl transcript or JSON array of agent steps.',
      },
    };
  }

  const drafts = parseClaudeJsonlRecords(records, warnings);
  if (drafts.length === 0) {
    return {
      ok: false,
      error: {
        message: 'Parsed JSONL lines contained no displayable agent steps.',
        detail: 'Expected Claude Code message records or standard agent step objects.',
      },
    };
  }

  const steps = finalizeSteps(drafts);
  const detectedModel = steps.find((s) => s.model)?.model ?? 'claude-sonnet-4-20250514';

  const session: TraceSession = {
    id: `session-${Date.now()}`,
    name: fileName,
    sourceFormat: 'claude-jsonl',
    model: detectedModel,
    createdAt: steps[0]?.timestamp ?? new Date().toISOString(),
    steps,
    metrics: computeSessionMetrics(steps, payloadBytes),
    warnings,
  };

  return { ok: true, session };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTokens(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`;
  if (count >= 10_000) return `${(count / 1000).toFixed(1)}k`;
  return count.toLocaleString();
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(11, 19);
}
