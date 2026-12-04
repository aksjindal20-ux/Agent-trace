import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLineDiff, buildSplitRows, countDiffStats, tokenizeCodeLine } from './diff';
import { parseAgentLog, formatBytes, formatTokens } from './parser';
import { generateMarkdownReport, AGENTTRACE_README } from './markdown';
import { DEMO_SESSION_FILENAME, DEMO_SESSION_JSONL, SAMPLE_STANDARD_JSON } from '../data/demoSession';

test('demo Claude Code .jsonl transcript parses into 8 steps covering all badge kinds', () => {
  const result = parseAgentLog(DEMO_SESSION_JSONL, DEMO_SESSION_FILENAME);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const { session } = result;
  assert.equal(session.sourceFormat, 'claude-jsonl');
  assert.equal(session.steps.length, 8);

  const kinds = session.steps.map((s) => s.kind);
  assert.deepEqual(kinds, ['user', 'thinking', 'read', 'error', 'thinking', 'edit', 'edit', 'bash']);

  // Verify tool_result pairing populated read content, failed bash exitCode=1, and passing bash exitCode=0
  assert.ok(session.steps[2].read?.content.includes('class TokenStore'));
  assert.equal(session.steps[3].bash?.exitCode, 1);
  assert.ok(session.steps[3].bash?.stdout.includes('2 failed'));
  assert.equal(session.steps[7].bash?.exitCode, 0);
  assert.ok(session.steps[7].bash?.stdout.includes('4 passed'));

  // Verify context spike warning triggered on Step 5 (+26k token surge)
  assert.ok(session.metrics.spikeWarnings.length >= 1);
  assert.equal(session.metrics.spikeWarnings[0].stepIndex, 5);
  assert.ok(session.metrics.estimatedCostUsd > 0);
  assert.ok(session.metrics.payloadBytes > 1000);
});

test('standard JSON agent log parses cleanly with edits and bash outputs', () => {
  const result = parseAgentLog(SAMPLE_STANDARD_JSON, 'fix-rate-limiter.json');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.session.sourceFormat, 'standard-json');
  assert.equal(result.session.steps.length, 4);
  assert.equal(result.session.steps[2].kind, 'edit');
  assert.equal(result.session.steps[2].edit?.filePath, 'src/middleware/rateLimit.ts');
  assert.equal(result.session.steps[3].bash?.exitCode, 0);
});

test('malformed JSON and JSONL return graceful errors with line numbers', () => {
  const emptyRes = parseAgentLog('   ');
  assert.equal(emptyRes.ok, false);

  const badJsonRes = parseAgentLog('[{"kind": "user", broken}]');
  assert.equal(badJsonRes.ok, false);

  const badJsonlRes = parseAgentLog('{"type":"user","content":"hi"}\n{"type":"assistant", bad_line}');
  assert.equal(badJsonlRes.ok, false);
  if (!badJsonlRes.ok) {
    assert.equal(badJsonlRes.error.line, 2);
  }
});

test('computeLineDiff and buildSplitRows align additions, deletions, and context', () => {
  const before = 'const a = 1;\nconst b = 2;\nreturn a + b;';
  const after = 'const a = 1;\nconst b = 4;\nconst c = 3;\nreturn a + b + c;';
  const unified = computeLineDiff(before, after);
  const stats = countDiffStats(unified);

  assert.equal(stats.removed, 2);
  assert.equal(stats.added, 3);

  const split = buildSplitRows(unified);
  assert.ok(split.length >= 3);
  assert.equal(split[0].left.type, 'context');
  assert.equal(split[0].right.type, 'context');
  assert.equal(split[1].left.type, 'remove');
  assert.equal(split[1].right.type, 'add');
});

test('tokenizeCodeLine identifies keywords, strings, comments, and numbers', () => {
  const tokens = tokenizeCodeLine("const timeout = 5000; // skew ms 'ok'", 'typescript');
  assert.ok(tokens.some((t) => t.category === 'keyword' && t.value === 'const'));
  assert.ok(tokens.some((t) => t.category === 'number' && t.value === '5000'));
  assert.ok(tokens.some((t) => t.category === 'comment' && t.value.includes('skew ms')));
});

test('markdown report exporter and built-in README contain required sections', () => {
  const parsed = parseAgentLog(DEMO_SESSION_JSONL, DEMO_SESSION_FILENAME);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const md = generateMarkdownReport(parsed.session);
  assert.ok(md.includes('# AgentTrace Session Report'));
  assert.ok(md.includes('Context Window Spike Warnings'));
  assert.ok(md.includes('```diff'));
  assert.ok(md.includes('<details>'));

  assert.ok(AGENTTRACE_README.includes('# AgentTrace'));
  assert.ok(AGENTTRACE_README.includes('MIT © aks'));
  assert.ok(AGENTTRACE_README.includes('img.shields.io/badge'));

  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatTokens(46180), '46.2k');
});
