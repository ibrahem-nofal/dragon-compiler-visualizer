import { TokenCategory } from '../types/compiler';

export const TOKEN_BADGE_STYLES: Record<TokenCategory, string> = {
  id: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  num: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  float: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  char: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  bool: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  type: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  keyword: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  relop: 'bg-cyan-500/15 text-cyan-200 border-cyan-500/30',
  assign: 'bg-slate-700/60 text-slate-200 border-slate-600/60',
  operator: 'bg-emerald-500/10 text-emerald-200 border-emerald-500/25',
  punctuation: 'bg-slate-800/80 text-slate-400 border-slate-700/60',
  eof: 'bg-slate-800/50 text-slate-500 border-slate-700/40',
  error: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

export const TOKEN_TEXT_COLORS: Record<TokenCategory, string> = {
  id: 'text-sky-300',
  num: 'text-emerald-300',
  float: 'text-emerald-300',
  char: 'text-teal-300',
  bool: 'text-cyan-300',
  type: 'text-blue-400 font-medium',
  keyword: 'text-indigo-300 font-medium',
  relop: 'text-cyan-300',
  assign: 'text-slate-200',
  operator: 'text-emerald-300',
  punctuation: 'text-slate-400',
  eof: 'text-slate-500',
  error: 'text-rose-400 underline decoration-wavy decoration-rose-500',
};

export function formatTokenPair(tokenName: string, attributeShort: string, lexeme: string): string {
  if (tokenName === 'id') return `<id, ${attributeShort}>`;
  if (tokenName === 'num' || tokenName === 'float') return `<num, ${lexeme}>`;
  if (tokenName === 'relop') return `<relop, ${attributeShort}>`;
  if (tokenName === 'char') return `<char, ${lexeme}>`;
  if (tokenName === 'bool') return `<bool, ${lexeme}>`;
  return `<${lexeme}>`;
}

