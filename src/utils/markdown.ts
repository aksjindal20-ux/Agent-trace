import type { TraceSession } from '../types/trace';
import { formatUnifiedDiffText } from './diff';
import { formatBytes, formatTimestamp, formatTokens } from './parser';

export function generateMarkdownReport(session: TraceSession): string {
  const { metrics, steps } = session;
  const lines: string[] = [
    `# AgentTrace Session Report — ${session.name}`,
    '',
    `> Generated locally by AgentTrace · Format: \`${session.sourceFormat}\` · Model: \`${session.model}\``,
    '',
    '## Session Diagnostics',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Total Steps | ${metrics.totalSteps} |`,
    `| Input Tokens | ${formatTokens(metrics.totalInputTokens)} |`,
    `| Output Tokens | ${formatTokens(metrics.totalOutputTokens)} |`,
    `| Total Tokens | ${formatTokens(metrics.totalTokens)} |`,
    `| Peak Context Window | ${formatTokens(metrics.peakContextTokens)} / ${formatTokens(metrics.contextWindowLimit)} (${metrics.contextUtilizationPct}%) |`,
    `| Estimated Cost | $${metrics.estimatedCostUsd.toFixed(4)} |`,
    `| Payload Size | ${formatBytes(metrics.payloadBytes)} |`,
    `| Errors | ${metrics.errorCount} |`,
    '',
  ];

  if (metrics.spikeWarnings.length > 0) {
    lines.push('## Context Window Spike Warnings', '');
    for (const warning of metrics.spikeWarnings) {
      lines.push(
        `- **Step ${warning.stepIndex} (${warning.stepTitle})**: ${warning.reason} (cumulative ${formatTokens(warning.cumulativeTokens)} tokens)`
      );
    }
    lines.push('');
  }

  lines.push('## Execution Timeline', '');

  for (const step of steps) {
    const time = formatTimestamp(step.timestamp);
    const kindLabel = step.kind.toUpperCase();
    lines.push(`### ${step.index}. [${kindLabel}] ${step.title}`);
    lines.push(
      `\`${time}\` · In: \`${formatTokens(step.inputTokens)}\` · Out: \`${formatTokens(step.outputTokens)}\` · Context: \`${formatTokens(step.cumulativeContextTokens)}\``
    );
    lines.push('');

    if (step.text) {
      lines.push(step.text, '');
    }

    if (step.thinking) {
      lines.push('<details>', '<summary>Agent Thinking Block</summary>', '', step.thinking, '', '</details>', '');
    }

    if (step.read) {
      lines.push(`**File Read:** \`${step.read.filePath}\``, '');
      lines.push(`\`\`\`${step.read.language}`, step.read.content, '```', '');
    }

    if (step.edit) {
      lines.push(`**File Edit:** \`${step.edit.filePath}\``, '');
      lines.push('```diff', formatUnifiedDiffText(step.edit.filePath, step.edit.before, step.edit.after), '```', '');
    }

    if (step.bash) {
      lines.push(`**Command:** \`${step.bash.command}\` (Exit \`${step.bash.exitCode}\`)`, '');
      const combined = [step.bash.stdout, step.bash.stderr].filter(Boolean).join('\n');
      lines.push('```text', combined || '(no output)', '```', '');
    }
  }

  lines.push('---', '_Exported with AgentTrace · MIT License © aks_');
  return lines.join('\n');
}

