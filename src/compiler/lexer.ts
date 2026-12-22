import { Diagnostic, LexStep, Token } from '../types/compiler';

const TYPES = new Set(['int', 'float', 'bool', 'char']);
const BOOLS = new Set(['true', 'false']);
const KEYWORDS = new Set(['if', 'else', 'while', 'do', 'for', 'break']);

const RELOP_ATTR: Record<string, string> = {
  '<': 'LT',
  '<=': 'LE',
  '==': 'EQ',
  '!=': 'NE',
  '>=': 'GE',
  '>': 'GT',
};

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isLetter(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isAlphaNum(ch: string): boolean {
  return isLetter(ch) || isDigit(ch);
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n';
}

export interface LexResult {
  tokens: Token[];
  allTokens: Token[];
  lexSteps: LexStep[];
  diagnostics: Diagnostic[];
}

export function tokenize(source: string): LexResult {
  const tokens: Token[] = [];
  const lexSteps: LexStep[] = [];
  const diagnostics: Diagnostic[] = [];

  let pos = 0;
  let line = 1;
  let col = 1;
  let stepNo = 1;
  let diagNo = 1;

  const advance = (): string => {
    const ch = source[pos++];
    if (ch === '\n') {
      line++;
      col = 1;
    } else {
      col++;
    }
    return ch;
  };

  const peek = (offset = 0): string => (pos + offset < source.length ? source[pos + offset] : '');

  while (pos < source.length) {
    const startOffset = pos;
    const startLine = line;
    const startCol = col;
    const ch = peek();

    // 1. Whitespace
    if (isWhitespace(ch)) {
      let wsText = '';
      while (pos < source.length && isWhitespace(peek())) {
        wsText += advance();
      }
      const printable = wsText
        .replace(/ /g, '·')
        .replace(/\t/g, '→')
        .replace(/\r/g, '')
        .replace(/\n/g, '↵');
      lexSteps.push({
        step: stepNo++,
        kind: 'skip-ws',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: printable || '·',
        line: startLine,
        column: startCol,
        description: `Skipped whitespace (${wsText.length} char${wsText.length > 1 ? 's' : ''})`,
        statesVisited: ['S0', 'WS'],
      });
      continue;
    }

    // 2. Single-line comment //
    if (ch === '/' && peek(1) === '/') {
      let comment = '';
      advance();
      advance();
      comment += '//';
      while (pos < source.length && peek() !== '\n') {
        comment += advance();
      }
      lexSteps.push({
        step: stepNo++,
        kind: 'skip-comment',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: comment,
        line: startLine,
        column: startCol,
        description: 'Skipped single-line comment (// ...)',
        statesVisited: ['S20', 'S21', 'S22', 'S23'],
        longestMatchNote: 'Lookahead matched "//" instead of division operator "/"',
      });
      continue;
    }

    // 3. Multi-line comment /* ... */
    if (ch === '/' && peek(1) === '*') {
      let comment = '';
      advance();
      advance();
      comment += '/*';
      let closed = false;
      while (pos < source.length) {
        if (peek() === '*' && peek(1) === '/') {
          comment += advance();
          comment += advance();
          closed = true;
          break;
        }
        comment += advance();
      }
      if (!closed) {
        diagnostics.push({
          id: `lex-${diagNo++}`,
          phase: 'lexical',
          severity: 'error',
          line: startLine,
          column: startCol,
          message: 'Unterminated multi-line comment.',
          hint: 'Add a closing "*/" delimiter before the end of file.',
        });
        lexSteps.push({
          step: stepNo++,
          kind: 'error',
          lexemeBegin: startOffset,
          forward: pos,
          lexeme: comment,
          line: startLine,
          column: startCol,
          description: 'Error: Unterminated multi-line comment',
          statesVisited: ['S20', 'S21', 'S24', 'ERR'],
        });
      } else {
        lexSteps.push({
          step: stepNo++,
          kind: 'skip-comment',
          lexemeBegin: startOffset,
          forward: pos,
          lexeme: comment.length > 36 ? comment.slice(0, 33) + '...' : comment,
          line: startLine,
          column: startCol,
          description: 'Skipped multi-line comment (/* ... */)',
          statesVisited: ['S20', 'S21', 'S24', 'S23'],
          longestMatchNote: 'Consumed characters until closing "*/"',
        });
      }
      continue;
    }

    // 4. Identifiers & Keywords
    if (isLetter(ch)) {
      let lexeme = '';
      while (pos < source.length && isAlphaNum(peek())) {
        lexeme += advance();
      }
      let tokenName = 'id';
      let category: Token['category'] = 'id';
      let attribute = 'pending';
      let attributeShort = '?';
      let desc = `Matched identifier "${lexeme}" (retracted forward at '${peek() || 'EOF'}')`;

      if (TYPES.has(lexeme)) {
        tokenName = 'type';
        category = 'type';
        attribute = lexeme.toUpperCase();
        attributeShort = lexeme;
        desc = `Matched data type keyword "${lexeme}"`;
      } else if (BOOLS.has(lexeme)) {
        tokenName = 'bool';
        category = 'bool';
        attribute = lexeme;
        attributeShort = lexeme;
        desc = `Matched boolean literal "${lexeme}"`;
      } else if (KEYWORDS.has(lexeme)) {
        tokenName = 'keyword';
        category = 'keyword';
        attribute = lexeme.toUpperCase();
        attributeShort = lexeme;
        desc = `Matched reserved keyword "${lexeme}"`;
      }

      const token: Token = {
        index: tokens.length + 1,
        lexeme,
        tokenName,
        category,
        attribute,
        attributeShort,
        line: startLine,
        column: startCol,
        startOffset,
        endOffset: pos,
        role:
          category === 'type'
            ? 'type'
            : category === 'keyword'
              ? 'keyword'
              : category === 'bool'
                ? 'literal'
                : 'reference',
        declaredType: category === 'type' ? lexeme : undefined,
      };
      tokens.push(token);
      lexSteps.push({
        step: stepNo++,
        kind: 'token',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme,
        line: startLine,
        column: startCol,
        description: desc,
        statesVisited: ['S9', 'S10', 'S11*'],
        tokenIndex: token.index,
        longestMatchNote:
          tokenName === 'id'
            ? `Extended greedily to ${lexeme.length} char${lexeme.length > 1 ? 's' : ''}; not in keyword table.`
            : `Extended to "${lexeme}"; matched reserved word in table.`,
      });
      continue;
    }

    // 5. Numbers (int and float)
    if (isDigit(ch)) {
      let lexeme = '';
      let isFloat = false;
      while (pos < source.length && isDigit(peek())) {
        lexeme += advance();
      }
      if (peek() === '.' && isDigit(peek(1))) {
        isFloat = true;
        lexeme += advance(); // '.'
        while (pos < source.length && isDigit(peek())) {
          lexeme += advance();
        }
      }
      const token: Token = {
        index: tokens.length + 1,
        lexeme,
        tokenName: isFloat ? 'float' : 'num',
        category: isFloat ? 'float' : 'num',
        attribute: lexeme,
        attributeShort: lexeme,
        line: startLine,
        column: startCol,
        startOffset,
        endOffset: pos,
      };
      tokens.push(token);
      lexSteps.push({
        step: stepNo++,
        kind: 'token',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme,
        line: startLine,
        column: startCol,
        description: isFloat
          ? `Matched floating-point literal ${lexeme}`
          : `Matched integer literal ${lexeme}`,
        statesVisited: isFloat ? ['S12', 'S13', 'S14', 'S15', 'S16*'] : ['S12', 'S13', 'S15*'],
        tokenIndex: token.index,
        longestMatchNote: isFloat
          ? 'Lookahead saw "." followed by digit; extended to float literal.'
          : 'No decimal fraction followed; accepted integer literal.',
      });
      continue;
    }

    // 6. Character literal 'a'
    if (ch === "'") {
      advance();
      if (pos < source.length && peek() !== "'" && peek() !== '\n') {
        const inner = advance();
        if (peek() === "'") {
          advance();
          const lexeme = `'${inner}'`;
          const token: Token = {
            index: tokens.length + 1,
            lexeme,
            tokenName: 'char',
            category: 'char',
            attribute: inner,
            attributeShort: lexeme,
            line: startLine,
            column: startCol,
            startOffset,
            endOffset: pos,
          };
          tokens.push(token);
          lexSteps.push({
            step: stepNo++,
            kind: 'token',
            lexemeBegin: startOffset,
            forward: pos,
            lexeme,
            line: startLine,
            column: startCol,
            description: `Matched character literal ${lexeme}`,
            statesVisited: ['S0', 'CH1', 'CH2'],
            tokenIndex: token.index,
          });
          continue;
        }
      }
      const badLexeme = source.slice(startOffset, pos);
      diagnostics.push({
        id: `lex-${diagNo++}`,
        phase: 'lexical',
        severity: 'error',
        line: startLine,
        column: startCol,
        message: `Invalid character literal ${badLexeme || "'"}`,
        hint: "Character literals must contain exactly one character, e.g. 'a'.",
      });
      lexSteps.push({
        step: stepNo++,
        kind: 'error',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: badLexeme || "'",
        line: startLine,
        column: startCol,
        description: `Error: Invalid character literal`,
        statesVisited: ['S0', 'CH1', 'ERR'],
      });
      continue;
    }

    // 7. Two-character relational operators: <=, ==, !=, >=
    const two = ch + peek(1);
    if (two === '<=' || two === '==' || two === '!=' || two === '>=') {
      advance();
      advance();
      const token: Token = {
        index: tokens.length + 1,
        lexeme: two,
        tokenName: 'relop',
        category: 'relop',
        attribute: RELOP_ATTR[two],
        attributeShort: RELOP_ATTR[two],
        line: startLine,
        column: startCol,
        startOffset,
        endOffset: pos,
      };
      tokens.push(token);
      lexSteps.push({
        step: stepNo++,
        kind: 'token',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: two,
        line: startLine,
        column: startCol,
        description: `Matched relational operator "${two}" (${RELOP_ATTR[two]})`,
        statesVisited: ['S0', two === '<=' ? 'S1' : two === '>=' ? 'S6' : 'S5', 'ACC'],
        tokenIndex: token.index,
        longestMatchNote: `Longest-match rule chose 2-char "${two}" over 1-char "${ch}".`,
      });
      continue;
    }

    // 8. Single-character relational operators: <, >
    if (ch === '<' || ch === '>') {
      advance();
      const token: Token = {
        index: tokens.length + 1,
        lexeme: ch,
        tokenName: 'relop',
        category: 'relop',
        attribute: RELOP_ATTR[ch],
        attributeShort: RELOP_ATTR[ch],
        line: startLine,
        column: startCol,
        startOffset,
        endOffset: pos,
      };
      tokens.push(token);
      lexSteps.push({
        step: stepNo++,
        kind: 'token',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: ch,
        line: startLine,
        column: startCol,
        description: `Matched relational operator "${ch}" (${RELOP_ATTR[ch]})`,
        statesVisited: ['S0', ch === '<' ? 'S1' : 'S6', ch === '<' ? 'S4*' : 'S8*'],
        tokenIndex: token.index,
        longestMatchNote: `Lookahead '${peek() || 'EOF'}' was not '='; retracted to 1-char "${ch}".`,
      });
      continue;
    }

    // 9. Assignment '='
    if (ch === '=') {
      advance();
      const token: Token = {
        index: tokens.length + 1,
        lexeme: '=',
        tokenName: 'assign',
        category: 'assign',
        attribute: '-',
        attributeShort: '=',
        line: startLine,
        column: startCol,
        startOffset,
        endOffset: pos,
      };
      tokens.push(token);
      lexSteps.push({
        step: stepNo++,
        kind: 'token',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: '=',
        line: startLine,
        column: startCol,
        description: 'Matched assignment operator "="',
        statesVisited: ['S0', 'S5', 'ACC*'],
        tokenIndex: token.index,
        longestMatchNote: `Lookahead '${peek() || 'EOF'}' was not '='; emitted assignment '='.`,
      });
      continue;
    }

    // 10. Arithmetic operators: +, -, *, /
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      advance();
      const token: Token = {
        index: tokens.length + 1,
        lexeme: ch,
        tokenName: 'operator',
        category: 'operator',
        attribute: '-',
        attributeShort: ch,
        line: startLine,
        column: startCol,
        startOffset,
        endOffset: pos,
      };
      tokens.push(token);
      lexSteps.push({
        step: stepNo++,
        kind: 'token',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: ch,
        line: startLine,
        column: startCol,
        description: `Matched arithmetic operator "${ch}"`,
        statesVisited: ['S0', 'OP'],
        tokenIndex: token.index,
      });
      continue;
    }

    // 11. Punctuation: ; , ( ) { }
    if (ch === ';' || ch === ',' || ch === '(' || ch === ')' || ch === '{' || ch === '}') {
      advance();
      const token: Token = {
        index: tokens.length + 1,
        lexeme: ch,
        tokenName: 'punctuation',
        category: 'punctuation',
        attribute: '-',
        attributeShort: ch,
        line: startLine,
        column: startCol,
        startOffset,
        endOffset: pos,
      };
      tokens.push(token);
      lexSteps.push({
        step: stepNo++,
        kind: 'token',
        lexemeBegin: startOffset,
        forward: pos,
        lexeme: ch,
        line: startLine,
        column: startCol,
        description: `Matched punctuation "${ch}"`,
        statesVisited: ['S0', 'PUNCT'],
        tokenIndex: token.index,
      });
      continue;
    }

    // 12. Unknown / illegal character
    advance();
    diagnostics.push({
      id: `lex-${diagNo++}`,
      phase: 'lexical',
      severity: 'error',
      line: startLine,
      column: startCol,
      message: `Unexpected character '${ch}'.`,
      hint: 'Remove this character or replace it with a valid token in the mini-language.',
    });
    lexSteps.push({
      step: stepNo++,
      kind: 'error',
      lexemeBegin: startOffset,
      forward: pos,
      lexeme: ch,
      line: startLine,
      column: startCol,
      description: `Lexical error: illegal character '${ch}'`,
      statesVisited: ['S0', 'ERR'],
    });
  }

  const eofToken: Token = {
    index: tokens.length + 1,
    lexeme: '$',
    tokenName: 'EOF',
    category: 'eof',
    attribute: '-',
    attributeShort: '$',
    line,
    column: col,
    startOffset: source.length,
    endOffset: source.length,
  };

  return {
    tokens,
    allTokens: [...tokens, eofToken],
    lexSteps,
    diagnostics,
  };
}

