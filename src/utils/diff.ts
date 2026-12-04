import type { DiffLine, SplitDiffRow, SyntaxToken } from '../types/trace';

/**
 * Computes an exact line-by-line diff using Longest Common Subsequence (LCS).
 */
export function computeLineDiff(before: string, after: string): DiffLine[] {
  const oldLines = before === '' ? [] : before.replace(/\r\n/g, '\n').split('\n');
  const newLines = after === '' ? [] : after.replace(/\r\n/g, '\n').split('\n');

  const n = oldLines.length;
  const m = newLines.length;

  // Build DP table for LCS lengths
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldNum = 1;
  let newNum = 1;

  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      result.push({
        type: 'context',
        content: oldLines[i],
        oldLineNumber: oldNum++,
        newLineNumber: newNum++,
      });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({
        type: 'remove',
        content: oldLines[i],
        oldLineNumber: oldNum++,
        newLineNumber: null,
      });
      i++;
    } else {
      result.push({
        type: 'add',
        content: newLines[j],
        oldLineNumber: null,
        newLineNumber: newNum++,
      });
      j++;
    }
  }

  while (i < n) {
    result.push({
      type: 'remove',
      content: oldLines[i++],
      oldLineNumber: oldNum++,
      newLineNumber: null,
    });
  }

  while (j < m) {
    result.push({
      type: 'add',
      content: newLines[j++],
      oldLineNumber: null,
      newLineNumber: newNum++,
    });
  }

  return result;
}

/**
 * Converts unified diff lines into aligned side-by-side split rows.
 */
export function buildSplitRows(diffLines: DiffLine[]): SplitDiffRow[] {
  const rows: SplitDiffRow[] = [];
  let i = 0;

  while (i < diffLines.length) {
    const line = diffLines[i];
    if (line.type === 'context') {
      rows.push({
        left: { type: 'context', content: line.content, lineNumber: line.oldLineNumber },
        right: { type: 'context', content: line.content, lineNumber: line.newLineNumber },
      });
      i++;
      continue;
    }

    const removes: DiffLine[] = [];
    const adds: DiffLine[] = [];

    while (i < diffLines.length && diffLines[i].type !== 'context') {
      if (diffLines[i].type === 'remove') {
        removes.push(diffLines[i]);
      } else {
        adds.push(diffLines[i]);
      }
      i++;
    }

    const pairCount = Math.max(removes.length, adds.length);
    for (let k = 0; k < pairCount; k++) {
      const rem = removes[k];
      const add = adds[k];
      rows.push({
        left: rem
          ? { type: 'remove', content: rem.content, lineNumber: rem.oldLineNumber }
          : { type: 'empty', content: '', lineNumber: null },
        right: add
          ? { type: 'add', content: add.content, lineNumber: add.newLineNumber }
          : { type: 'empty', content: '', lineNumber: null },
      });
    }
  }

  return rows;
}

export function countDiffStats(diffLines: DiffLine[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const line of diffLines) {
    if (line.type === 'add') added++;
    else if (line.type === 'remove') removed++;
  }
  return { added, removed };
}

export function inferLanguage(filePath?: string): string {
  if (!filePath) return 'typescript';
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'javascript';
  if (lower.endsWith('.json') || lower.endsWith('.jsonl')) return 'json';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.sh') || lower.endsWith('.bash')) return 'bash';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.md')) return 'markdown';
  return 'typescript';
}

const TS_KEYWORDS = new Set([
  'import', 'export', 'from', 'default', 'const', 'let', 'var', 'function',
  'async', 'await', 'return', 'if', 'else', 'for', 'while', 'try', 'catch',
  'finally', 'throw', 'new', 'class', 'extends', 'implements', 'interface',
  'type', 'enum', 'public', 'private', 'protected', 'readonly', 'as', 'in',
  'of', 'typeof', 'instanceof', 'void', 'null', 'undefined', 'true', 'false',
  'switch', 'case', 'break', 'continue', 'def', 'self', 'None', 'True', 'False',
]);

const BUILTIN_TYPES = new Set([
  'Promise', 'Map', 'Set', 'Record', 'Array', 'Date', 'Error', 'Response',
  'Request', 'Number', 'String', 'Boolean', 'Object', 'Partial', 'Required',
  'Readonly', 'Omit', 'Pick', 'TokenRecord', 'TokenStore', 'RefreshFn',
]);

/**
 * Deterministic lightweight tokenizer for code reads and diff lines.
 */
export function tokenizeCodeLine(line: string, language = 'typescript'): SyntaxToken[] {
  if (!line) return [{ category: 'plain', value: '' }];

  const tokens: SyntaxToken[] = [];
  let i = 0;
  const len = line.length;

  const push = (category: SyntaxToken['category'], value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.category === category) {
      prev.value += value;
    } else {
      tokens.push({ category, value });
    }
  };

  while (i < len) {
    const ch = line[i];

    // Single-line comments (// or # for python/bash)
    if (
      (ch === '/' && line[i + 1] === '/') ||
      ((language === 'python' || language === 'bash') && ch === '#')
    ) {
      push('comment', line.slice(i));
      break;
    }

    // Block comment start on line
    if (ch === '/' && line[i + 1] === '*') {
      const end = line.indexOf('*/', i + 2);
      if (end !== -1) {
        push('comment', line.slice(i, end + 2));
        i = end + 2;
      } else {
        push('comment', line.slice(i));
        break;
      }
      continue;
    }

    // Strings: single, double, or backtick
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (line[j] === '\\') {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      push('string', line.slice(i, j));
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$]/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < len && /[0-9._xXa-fA-F]/.test(line[j])) {
        j++;
      }
      push('number', line.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers, keywords, types, functions
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[A-Za-z0-9_$]/.test(line[j])) {
        j++;
      }
      const word = line.slice(i, j);
      if (TS_KEYWORDS.has(word)) {
        push('keyword', word);
      } else if (BUILTIN_TYPES.has(word) || (/^[A-Z][A-Za-z0-9_]*$/.test(word) && word.length > 1)) {
        push('type', word);
      } else if (line[j] === '(') {
        push('function', word);
      } else {
        push('plain', word);
      }
      i = j;
      continue;
    }

    // Operators / punctuation
    if (/[=<>!+\-*/%&|^?:{}()[\].,;]/.test(ch)) {
      push('operator', ch);
      i++;
      continue;
    }

    push('plain', ch);
    i++;
  }

  return tokens;
}

export function formatUnifiedDiffText(filePath: string, before: string, after: string): string {
  const diffLines = computeLineDiff(before, after);
  const header = [`--- a/${filePath}`, `+++ b/${filePath}`];
  const body = diffLines.map((line) => {
    const prefix = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';
    return `${prefix}${line.content}`;
  });
  return [...header, ...body].join('\n');
}
