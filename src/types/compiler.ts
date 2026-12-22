export type PhaseId = 'lexical' | 'symbol' | 'syntax' | 'pipeline';

export type TokenCategory =
  | 'id'
  | 'num'
  | 'float'
  | 'char'
  | 'keyword'
  | 'type'
  | 'bool'
  | 'relop'
  | 'assign'
  | 'operator'
  | 'punctuation'
  | 'eof'
  | 'error';

export interface Token {
  index: number; // 1-based token index (excluding EOF)
  lexeme: string;
  tokenName: string; // e.g., 'id', 'num', 'relop', 'keyword', 'type', 'operator', 'assign', 'punctuation', 'bool', 'char'
  category: TokenCategory;
  attribute: string; // e.g., 'sym#1', '60', 'LT', 'LE', 'EQ', 'NE', 'GT', 'GE', '-'
  attributeShort: string; // used inside <id, 1> badges
  line: number; // 1-based
  column: number; // 1-based
  startOffset: number; // 0-based index in source string
  endOffset: number; // exclusive
  symbolId?: number; // linked after symbol table pass
  role?: 'type' | 'declaration' | 'reference' | 'keyword' | 'literal' | 'operator' | 'punctuation';
  declaredType?: string; // e.g., 'int', 'float', 'bool', 'char' when role is declaration/type/reference
}

export interface LexStep {
  step: number;
  kind: 'skip-ws' | 'skip-comment' | 'token' | 'error';
  lexemeBegin: number;
  forward: number;
  lexeme: string;
  line: number;
  column: number;
  description: string;
  statesVisited: string[];
  tokenIndex?: number;
  longestMatchNote?: string;
}

export interface SymbolEntry {
  id: number; // 1-based unique ID / pointer index
  lexeme: string;
  tokenName: string;
  dataType: string; // 'int' | 'float' | 'bool' | 'char' | 'implicit'
  scopeId: number;
  scopeName: string; // 'Global', 'Block B1', 'Block B2', ...
  declaredLine: number;
  declaredColumn: number;
  references: number[]; // line numbers where referenced
  referenceCount: number;
  shadowedSymbolId?: number; // ID of outer symbol shadowed by this one
  isImplicit?: boolean;
}

export interface ScopeEnv {
  id: number;
  name: string; // 'Global', 'Block B1', ...
  parentId: number | null; // prev pointer
  depth: number;
  startLine: number;
  endLine: number;
  entryIds: number[];
}

export interface ParseNode {
  id: string;
  label: string; // Non-terminal (e.g., E, E', T, T', F, stmt) or terminal/token
  kind: 'nonterminal' | 'terminal' | 'epsilon';
  rule?: string; // CFG production rule applied at this node
  children: ParseNode[];
  tokenStart?: number; // 0-based index in tokens array
  tokenEnd?: number; // exclusive index in tokens array
  token?: Token;
  isError?: boolean;
}

export interface AstNode {
  id: string;
  label: string; // e.g., '=', '+', '*', 'while', 'if', 'decl', 'block', 'id', 'num'
  sublabel?: string; // e.g., lexeme or type
  kind: 'program' | 'block' | 'decl' | 'stmt' | 'op' | 'leaf';
  rule?: string;
  children: AstNode[];
  tokenStart?: number;
  tokenEnd?: number;
  token?: Token;
}

export interface SymbolEvent {
  step: number;
  kind: 'enter-scope' | 'exit-scope' | 'declare' | 'shadow' | 'reference' | 'implicit';
  scopeId: number;
  scopeName: string;
  parentScopeName: string | null;
  activeScopeIds: number[]; // scope stack active at this moment
  visibleSymbolIds: number[]; // symbol IDs declared/created up to this step
  symbolId?: number;
  lexeme?: string;
  dataType?: string;
  shadowedSymbolId?: number;
  line: number;
  description: string;
}

export interface DerivationStep {
  step: number;
  nonTerminal: string;
  production: string; // e.g., "E → T E'"
  lookahead: string; // current lookahead lexeme
  lookaheadLine: number;
  sententialForm: string; // leftmost sentential form after applying rule
  nodeId?: string; // linked ParseNode id
  note?: string;
}

export interface Diagnostic {
  id: string;
  phase: 'lexical' | 'syntax' | 'semantic';
  severity: 'error' | 'warning';
  line: number;
  column: number;
  message: string;
  hint?: string;
}

export interface TacInstruction {
  index: number;
  result?: string;
  arg1?: string;
  op?: string;
  arg2?: string;
  text: string;
  isLabel?: boolean;
}

export interface CompileResult {
  source: string;
  tokens: Token[]; // excludes EOF for display tables
  allTokens: Token[]; // includes EOF for parser indexing
  lexSteps: LexStep[];
  symbols: SymbolEntry[];
  scopes: ScopeEnv[];
  symbolEvents: SymbolEvent[];
  parseTree: ParseNode | null;
  ast: AstNode | null;
  derivation: DerivationStep[];
  diagnostics: Diagnostic[];
  tac: TacInstruction[];
  stats: {
    totalChars: number;
    totalLines: number;
    tokenCount: number;
    symbolCount: number;
    scopeCount: number;
    derivationSteps: number;
    errorCount: number;
    warningCount: number;
    parseTimeMs: number;
  };
}

