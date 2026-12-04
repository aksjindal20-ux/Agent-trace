# AgentTrace

![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg)
![React](https://img.shields.io/badge/React-19-149ECA.svg)
![Privacy](https://img.shields.io/badge/Privacy-100%25_Client--Side-16A34A.svg)

**AgentTrace** is a fast, dark-mode, open-source **Session Replay & Diff Viewer** for AI coding agent logs—built for inspecting Claude Code `.jsonl` transcripts and standard JSON agent execution traces directly in your browser.

## Features

- **Universal Log Ingestion**: Drag-and-drop `.jsonl` or `.json` files, paste raw transcripts in the modal, or explore immediately with the built-in 8-step debugging demo session.
- **Interactive Timeline Scrubber**: Scan every step with color-coded step badges (`User`, `Thinking`, `Read`, `Edit`, `Bash`, `Error`), timestamps, per-step token counts, type filters, and keyword search.
- **Split & Unified Syntax-Highlighted Diffs**: Inspect file edits side-by-side or unified with line numbers, added/removed counters, and one-click unified diff copy.
- **Terminal & Reasoning Inspectors**: Review shell commands with exit-code badges (`Exit 0` / `Exit 1`), styled stdout/stderr panes, and collapsible agent thinking blocks.
- **Live Token Burn & Context Diagnostics**: Track cumulative input/output tokens, estimated API cost, payload size, and clickable context window spike warnings in real time.
- **One-Click Markdown Export**: Copy or download a complete GitHub-flavored Markdown session report for PR reviews, incident postmortems, or eval benchmarks.
- **100% Client-Side Privacy**: Zero external backend dependencies—your source code and agent logs never leave your browser.

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/aks/agenttrace.git
cd agenttrace

# 2. Install dependencies
npm install

# 3. Start the local dev server
npm run dev
```

Open `http://localhost:3000` and click **Load Demo Session**, or drop a `.jsonl` transcript from `~/.claude/projects/`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `↓` or `→` | Next timeline step |
| `↑` or `←` | Previous timeline step |
| `Esc` | Close open modal |

## Supported Log Formats

1. **Claude Code `.jsonl` Transcripts**: Line-delimited JSON objects with `type: "user" | "assistant"`, `message.content` blocks (`thinking`, `text`, `tool_use`, `tool_result`), and `usage` token telemetry.
2. **Standard JSON Agent Logs**: A JSON array of steps (or `{ "steps": [...] }`) containing `kind`, `title`, `timestamp`, `before`/`after`, `command`/`stdout`/`exitCode`, and `inputTokens`/`outputTokens`.

## License

This project is licensed under the MIT License — see [LICENSE.md](./LICENSE.md) for details.

MIT © aks
