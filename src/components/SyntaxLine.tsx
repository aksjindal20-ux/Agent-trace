import { memo } from 'react';
import type { TokenCategory } from '../types/trace';
import { tokenizeCodeLine } from '../utils/diff';

const TOKEN_COLORS: Record<TokenCategory, string> = {
  plain: 'text-zinc-200',
  keyword: 'text-violet-300',
  string: 'text-emerald-300',
  comment: 'text-zinc-500 italic',
  number: 'text-amber-300',
  type: 'text-sky-300',
  operator: 'text-zinc-400',
  function: 'text-indigo-300',
};

interface SyntaxLineProps {
  code: string;
  language?: string;
}

export const SyntaxLine = memo(function SyntaxLine({ code, language = 'typescript' }: SyntaxLineProps) {
  const tokens = tokenizeCodeLine(code, language);
  return (
    <>
      {tokens.map((token, idx) => (
        <span key={idx} className={TOKEN_COLORS[token.category]}>
          {token.value}
        </span>
      ))}
    </>
  );
});
