import { TokenCategory } from '../types/compiler';

export const TOKEN_BADGE_STYLES: Record<TokenCategory, string> = {
  id: 'bg-tok-id-bg text-tok-id-fg border-tok-id-border',
  num: 'bg-tok-num-bg text-tok-num-fg border-tok-num-border',
  float: 'bg-tok-num-bg text-tok-num-fg border-tok-num-border',
  char: 'bg-tok-char-bg text-tok-char-fg border-tok-char-border',
  bool: 'bg-tok-bool-bg text-tok-bool-fg border-tok-bool-border',
  type: 'bg-tok-type-bg text-tok-type-fg border-tok-type-border',
  keyword: 'bg-tok-keyword-bg text-tok-keyword-fg border-tok-keyword-border',
  relop: 'bg-tok-relop-bg text-tok-relop-fg border-tok-relop-border',
  assign: 'bg-tok-assign-bg text-tok-assign-fg border-tok-assign-border',
  operator: 'bg-tok-operator-bg text-tok-operator-fg border-tok-operator-border',
  punctuation: 'bg-tok-punctuation-bg text-tok-punctuation-fg border-tok-punctuation-border',
  eof: 'bg-tok-eof-bg text-tok-eof-fg border-tok-eof-border',
  error: 'bg-tok-error-bg text-tok-error-fg border-tok-error-border',
};

export const TOKEN_TEXT_COLORS: Record<TokenCategory, string> = {
  id: 'text-tok-id-fg',
  num: 'text-tok-num-fg',
  float: 'text-tok-num-fg',
  char: 'text-tok-char-fg',
  bool: 'text-tok-bool-fg',
  type: 'text-tok-type-fg font-medium',
  keyword: 'text-tok-keyword-fg font-medium',
  relop: 'text-tok-relop-fg',
  assign: 'text-tok-assign-fg',
  operator: 'text-tok-operator-fg',
  punctuation: 'text-tok-punctuation-fg',
  eof: 'text-tok-eof-fg',
  error: 'text-tok-error-fg underline decoration-wavy',
};

export function formatTokenPair(tokenName: string, attributeShort: string, lexeme: string): string {
  if (tokenName === 'id') return `<id, ${attributeShort}>`;
  if (tokenName === 'num' || tokenName === 'float') return `<num, ${lexeme}>`;
  if (tokenName === 'relop') return `<relop, ${attributeShort}>`;
  if (tokenName === 'char') return `<char, ${lexeme}>`;
  if (tokenName === 'bool') return `<bool, ${lexeme}>`;
  return `<${lexeme}>`;
}
