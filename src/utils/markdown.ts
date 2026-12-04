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

export const AGENTTRACE_README = `# AgentTrace

![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg)
![React](https://img.shields.io/badge/React-19-149ECA.svg)
![Privacy](https://img.shields.io/badge/Privacy-100%25_Client--Side-16A34A.svg)

**AgentTrace** is a fast, dark-mode, open-source **Session Replay & Diff Viewer** for AI coding agent logs—built for inspecting Claude Code \`.jsonl\` transcripts and standard JSON agent execution traces directly in your browser.

## Features

- **Universal Log Ingestion**: Drag-and-drop \`.jsonl\` or \`.json\` files, paste raw transcripts in the modal, or explore immediately with the built-in 8-step debugging demo session.
- **Interactive Timeline Scrubber**: Scan every step with color-coded step types (\`User\`, \`Thinking\`, \`Read\`, \`Edit\`, \`Bash\`, \`Error\`), timestamps, per-step token counts, type filters, and keyword search.
- **Split & Unified Syntax-Highlighted Diffs**: Inspect file edits side-by-side or unified with line numbers, added/removed counters, and one-click unified diff copy.
- **Terminal & Reasoning Inspectors**: Review shell commands with exit-code badges (\`Exit 0\` / \`Exit 1\`), styled stdout/stderr panes, and collapsible agent thinking blocks.
- **Live Token Burn & Context Diagnostics**: Track cumulative input/output tokens, estimated API cost, payload size, and clickable context window spike warnings in real time.
- **One-Click Markdown Export**: Copy or download a complete GitHub-flavored Markdown postmortem report for PR reviews, incident notes, or eval benchmarks.
- **100% Client-Side Privacy**: Zero external backend calls—your proprietary source code and agent logs never leave your browser.

## Quick Start

\`\`\`bash
# 1. Clone the repository
git clone https://github.com/aks/agenttrace.git
cd agenttrace

# 2. Install dependencies
npm install

# 3. Start the local dev server
npm run dev
\`\`\`

Open \`http://localhost:3000\` and click **Load Demo Session** or drop a \`.jsonl\` transcript from \`~/.claude/projects/\`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| \`↓\` or \`→\` | Next timeline step |
| \`↑\` or \`←\` | Previous timeline step |
| \`Esc\` | Close open modal |

## Supported Log Formats

1. **Claude Code \`.jsonl\` Transcripts**: Line-delimited JSON objects with \`type: "user" | "assistant"\`, \`message.content\` blocks (\`thinking\`, \`text\`, \`tool_use\`, \`tool_result\`), and \`usage\` token telemetry.
2. **Standard JSON Agent Logs**: A JSON array of steps (or \`{ "steps": [...] }\`) containing \`kind\`, \`title\`, \`timestamp\`, \`before\`/\`after\`, \`command\`/\`stdout\`/\`exitCode\`, and \`inputTokens\`/\`outputTokens\`.

## License

MIT © aks
`;
