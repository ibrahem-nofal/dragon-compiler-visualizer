export interface SamplePreset {
  id: string;
  name: string;
  chapter: string;
  description: string;
  code: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'dragon-classic',
    name: 'Dragon Book Classic',
    chapter: 'Ch. 1, Fig. 1.7',
    description: 'Classic translation example showing precedence of * over + and TAC generation.',
    code: `position = initial + rate * 60;`,
  },
  {
    id: 'scoped-blocks',
    name: 'Scoped Nested Blocks',
    chapter: 'Ch. 2.7',
    description: 'Demonstrates chained symbol tables (Env) and variable shadowing across nested scopes.',
    code: `{
    int x;
    char y;
    {
        bool y;
        x = 1;
        y = true;
    }
    x = 2;
}`,
  },
  {
    id: 'control-flow',
    name: 'Control Flow Loop',
    chapter: 'Ch. 2, Fig. 2.1',
    description: 'Variable declarations, while loop, relational operators, float literal, and if branch.',
    code: `int i; float v;
while (i < 10) {
    i = i + 1;
    if (i >= 5) v = i * 2.5;
}`,
  },
  {
    id: 'comments-and-errors',
    name: 'Comments & Do-While',
    chapter: 'Ch. 3 & Ch. 4',
    description: 'Shows single/multi-line comment stripping, do-while, and longest-match scanning.',
    code: `// Initialize accumulator
int sum; int n;
sum = 0; n = 5;
/* Loop until n reaches 0 */
do {
    sum = sum + n * 2;
    n = n - 1;
} while (n != 0);`,
  },
];

export interface RegularDefinition {
  name: string;
  pattern: string;
  example: string;
  notes: string;
}

export const REGULAR_DEFINITIONS: RegularDefinition[] = [
  { name: 'ws', pattern: '( blank | tab | newline )+', example: '   \\t\\n', notes: 'Skipped by scanner' },
  { name: 'digit', pattern: '[0-9]', example: '0, 5, 9', notes: 'Decimal digit' },
  { name: 'letter', pattern: '[A-Za-z_]', example: 'a, Z, _', notes: 'Identifier start' },
  { name: 'id', pattern: 'letter ( letter | digit )*', example: 'position, rate_1', notes: 'Checked against keyword table' },
  { name: 'num', pattern: 'digit+ ( . digit+ )?', example: '60, 3.14', notes: 'Integer or float literal' },
  { name: 'relop', pattern: '< | <= | == | != | >= | >', example: '<=, !=, >=', notes: 'Longest-match 2-char check' },
  { name: 'char', pattern: "' [^'\\\\] '", example: "'a'", notes: 'Single character literal' },
  { name: 'comment', pattern: '//.* | /* ... */', example: '/* note */', notes: 'Ignored by scanner' },
];

export interface TransitionSummary {
  diagram: string;
  startState: number;
  acceptState: string;
  transitions: string;
}

export const TRANSITION_DIAGRAMS: TransitionSummary[] = [
  {
    diagram: 'relop (Fig. 3.13)',
    startState: 0,
    acceptState: '2 (LE), 3 (NE), 4* (LT), 5 (EQ), 7 (GE), 8* (GT)',
    transitions: '0 ─<─► 1 ─=─► 2 | other─► 4* (retract) ;  0 ─=─► 5 ─=─► 6 (EQ) ;  0 ─>─► 6 ─=─► 7 | other─► 8*',
  },
  {
    diagram: 'id / keyword (Fig. 3.14)',
    startState: 9,
    acceptState: '11* (retract forward)',
    transitions: '9 ─letter─► 10 ─(letter|digit)*─► 10 ─other─► 11*  →  lookup(lexeme) in keywords',
  },
  {
    diagram: 'number (Fig. 3.16)',
    startState: 12,
    acceptState: '15* (int), 16* (float)',
    transitions: '12 ─digit+─► 13 ─.─► 14 ─digit+─► 15 ─other─► 16*  |  13 ─other─► 15* (retract)',
  },
  {
    diagram: 'comments',
    startState: 20,
    acceptState: '23 (skip)',
    transitions: '20 ─/─► 21 ─/─► 22 ─[^\\n]*─► 23  |  21 ─*─► 24 ─...*/─► 23',
  },
];

export interface GrammarRule {
  lhs: string;
  rhs: string;
  id: string;
  note?: string;
}

export const LL1_GRAMMAR: GrammarRule[] = [
  { id: 'P1', lhs: 'program', rhs: 'stmts' },
  { id: 'S1', lhs: 'stmts', rhs: 'stmt stmts  |  ε' },
  { id: 'ST1', lhs: 'stmt', rhs: 'decl  |  id = expr ;  |  block  |  break ;' },
  { id: 'ST2', lhs: 'stmt', rhs: 'if ( expr ) stmt else_part' },
  { id: 'ST3', lhs: 'stmt', rhs: 'while ( expr ) stmt  |  do stmt while ( expr ) ;' },
  { id: 'ST4', lhs: 'stmt', rhs: 'for ( for_init ; expr_opt ; for_upd ) stmt' },
  { id: 'EP', lhs: 'else_part', rhs: 'else stmt  |  ε', note: 'Dangling-else binds to nearest if' },
  { id: 'BL', lhs: 'block', rhs: '{ stmts }', note: 'Pushes new Env scope' },
  { id: 'DC', lhs: 'decl', rhs: 'type id init_opt ;', note: 'init_opt → = expr | ε ; type → int | float | bool | char' },
  { id: 'EX', lhs: 'expr', rhs: "E expr'" },
  { id: 'EXp', lhs: "expr'", rhs: 'relop E  |  ε', note: 'relop → < | <= | == | != | >= | >' },
  { id: 'E1', lhs: 'E', rhs: "T E'", note: 'Left recursion eliminated (Ch. 4.3.3)' },
  { id: 'Ep', lhs: "E'", rhs: "+ T E'  |  - T E'  |  ε" },
  { id: 'T1', lhs: 'T', rhs: "F T'", note: 'Left recursion eliminated (Ch. 4.3.3)' },
  { id: 'Tp', lhs: "T'", rhs: "* F T'  |  / F T'  |  ε" },
  { id: 'F1', lhs: 'F', rhs: '( expr )  |  id  |  num  |  true  |  false  |  char' },
];

export const LEFT_RECURSIVE_GRAMMAR: GrammarRule[] = [
  { id: 'P1', lhs: 'program', rhs: 'stmts' },
  { id: 'S1', lhs: 'stmts', rhs: 'stmts stmt  |  ε', note: 'Left-recursive!' },
  { id: 'ST1', lhs: 'stmt', rhs: 'decl  |  id = expr ;  |  block  |  break ;' },
  { id: 'ST2', lhs: 'stmt', rhs: 'if ( expr ) stmt  |  if ( expr ) stmt else stmt', note: 'Common prefix — needs left factoring' },
  { id: 'ST3', lhs: 'stmt', rhs: 'while ( expr ) stmt  |  do stmt while ( expr ) ;' },
  { id: 'ST4', lhs: 'stmt', rhs: 'for ( for_init ; expr_opt ; for_upd ) stmt' },
  { id: 'EX', lhs: 'expr', rhs: 'expr relop E  |  E', note: 'Left-recursive!' },
  { id: 'E1', lhs: 'E', rhs: 'E + T  |  E - T  |  T', note: 'Left-recursive — infinite loop in top-down parser' },
  { id: 'T1', lhs: 'T', rhs: 'T * F  |  T / F  |  F', note: 'Left-recursive — infinite loop in top-down parser' },
  { id: 'F1', lhs: 'F', rhs: '( expr )  |  id  |  num  |  true  |  false  |  char' },
];

