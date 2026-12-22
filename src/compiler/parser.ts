import {
  AstNode,
  DerivationStep,
  Diagnostic,
  ParseNode,
  ScopeEnv,
  SymbolEntry,
  SymbolEvent,
  Token,
} from '../types/compiler';

class Env {
  public readonly id: number;
  public readonly name: string;
  public readonly prev: Env | null;
  public readonly depth: number;
  public readonly startLine: number;
  public endLine: number;
  public readonly table = new Map<string, SymbolEntry>();
  public readonly entryIds: number[] = [];

  constructor(id: number, name: string, prev: Env | null, startLine: number) {
    this.id = id;
    this.name = name;
    this.prev = prev;
    this.depth = prev ? prev.depth + 1 : 0;
    this.startLine = startLine;
    this.endLine = startLine;
  }

  put(name: string, entry: SymbolEntry): void {
    this.table.set(name, entry);
    this.entryIds.push(entry.id);
  }

  getLocal(name: string): SymbolEntry | undefined {
    return this.table.get(name);
  }

  get(name: string): SymbolEntry | undefined {
    for (let e: Env | null = this; e !== null; e = e.prev) {
      const found = e.table.get(name);
      if (found) return found;
    }
    return undefined;
  }
}

export interface ParseResult {
  parseTree: ParseNode | null;
  ast: AstNode | null;
  derivation: DerivationStep[];
  symbols: SymbolEntry[];
  scopes: ScopeEnv[];
  symbolEvents: SymbolEvent[];
  diagnostics: Diagnostic[];
}

export function parse(allTokens: Token[]): ParseResult {
  let cursor = 0;
  let nodeCounter = 1;
  let astCounter = 1;
  let symCounter = 1;
  let scopeCounter = 1;
  let blockCounter = 1;
  let diagCounter = 1;
  let derivStep = 1;

  const diagnostics: Diagnostic[] = [];
  const derivation: DerivationStep[] = [];
  const symbols: SymbolEntry[] = [];
  const symbolEvents: SymbolEvent[] = [];
  const envs: Env[] = [];
  let symEventStep = 1;

  // Sentential form tracking for leftmost derivation
  let sentential: string[] = ['program'];

  const recordDerivation = (nonTerminal: string, rhsTokens: string[], production: string, note?: string): DerivationStep => {
    const la = peek();
    // Replace leftmost occurrence of nonTerminal
    const idx = sentential.indexOf(nonTerminal);
    if (idx !== -1) {
      const replacement = rhsTokens.filter((t) => t !== 'ε');
      sentential = [...sentential.slice(0, idx), ...replacement, ...sentential.slice(idx + 1)];
    }
    const form = sentential.length > 0 ? sentential.join(' ') : 'ε';
    const compactForm = form.length > 96 ? form.slice(0, 93) + ' ...' : form;
    const stepObj: DerivationStep = {
      step: derivStep++,
      nonTerminal,
      production,
      lookahead: la.category === 'eof' ? '$' : la.lexeme,
      lookaheadLine: la.line,
      sententialForm: compactForm,
      note,
    };
    derivation.push(stepObj);
    return stepObj;
  };

  // Scope setup
  const globalEnv = new Env(scopeCounter++, 'Global', null, allTokens[0]?.line ?? 1);
  envs.push(globalEnv);
  let currentEnv: Env = globalEnv;
  const activeScopeStack: number[] = [globalEnv.id];

  const recordSymbolEvent = (
    event: Omit<SymbolEvent, 'step' | 'activeScopeIds' | 'visibleSymbolIds' | 'scopeId' | 'scopeName' | 'parentScopeName'>,
    env: Env = currentEnv,
  ) => {
    symbolEvents.push({
      step: symEventStep++,
      scopeId: env.id,
      scopeName: env.name,
      parentScopeName: env.prev ? env.prev.name : null,
      activeScopeIds: [...activeScopeStack],
      visibleSymbolIds: symbols.map((s) => s.id),
      ...event,
    });
  };

  recordSymbolEvent(
    {
      kind: 'enter-scope',
      line: globalEnv.startLine,
      description: 'Initialized Global scope (prev → null)',
    },
    globalEnv,
  );

  const pushScope = (line: number): Env => {
    const env = new Env(scopeCounter++, `Block B${blockCounter++}`, currentEnv, line);
    envs.push(env);
    currentEnv = env;
    activeScopeStack.push(env.id);
    recordSymbolEvent(
      {
        kind: 'enter-scope',
        line,
        description: `Entered ${env.name} (prev → ${env.prev ? env.prev.name : 'null'})`,
      },
      env,
    );
    return env;
  };

  const popScope = (line: number) => {
    const exiting = currentEnv;
    exiting.endLine = line;
    recordSymbolEvent(
      {
        kind: 'exit-scope',
        line,
        description: `Exited ${exiting.name}; restored active scope to ${exiting.prev ? exiting.prev.name : 'null'}`,
      },
      exiting,
    );
    if (activeScopeStack.length > 1) activeScopeStack.pop();
    if (currentEnv.prev) {
      currentEnv = currentEnv.prev;
    }
  };

  const declareSymbol = (tok: Token, dataType: string): SymbolEntry => {
    const existingLocal = currentEnv.getLocal(tok.lexeme);
    if (existingLocal) {
      diagnostics.push({
        id: `sem-${diagCounter++}`,
        phase: 'semantic',
        severity: 'warning',
        line: tok.line,
        column: tok.column,
        message: `Identifier '${tok.lexeme}' is already declared in ${currentEnv.name} (line ${existingLocal.declaredLine}).`,
        hint: 'Consider renaming this variable or declaring it inside a nested block scope.',
      });
      existingLocal.references.push(tok.line);
      existingLocal.referenceCount++;
      tok.symbolId = existingLocal.id;
      tok.attribute = `sym#${existingLocal.id}`;
      tok.attributeShort = String(existingLocal.id);
      recordSymbolEvent({
        kind: 'reference',
        symbolId: existingLocal.id,
        lexeme: existingLocal.lexeme,
        dataType: existingLocal.dataType,
        line: tok.line,
        description: `Redeclaration warning for '${tok.lexeme}' (sym#${existingLocal.id}) in ${currentEnv.name}`,
      });
      return existingLocal;
    }

    const outer = currentEnv.prev ? currentEnv.prev.get(tok.lexeme) : undefined;
    const entry: SymbolEntry = {
      id: symCounter++,
      lexeme: tok.lexeme,
      tokenName: 'id',
      dataType,
      scopeId: currentEnv.id,
      scopeName: currentEnv.name,
      declaredLine: tok.line,
      declaredColumn: tok.column,
      references: [],
      referenceCount: 0,
      shadowedSymbolId: outer?.id,
    };
    currentEnv.put(tok.lexeme, entry);
    symbols.push(entry);
    tok.symbolId = entry.id;
    tok.attribute = `sym#${entry.id}`;
    tok.attributeShort = String(entry.id);
    recordSymbolEvent({
      kind: outer ? 'shadow' : 'declare',
      symbolId: entry.id,
      lexeme: entry.lexeme,
      dataType: entry.dataType,
      shadowedSymbolId: outer?.id,
      line: tok.line,
      description: outer
        ? `Declared ${dataType} ${tok.lexeme} (sym#${entry.id}) in ${currentEnv.name} — shadows sym#${outer.id} from ${outer.scopeName}`
        : `Declared ${dataType} ${tok.lexeme} (sym#${entry.id}) in ${currentEnv.name}`,
    });
    return entry;
  };

  const useSymbol = (tok: Token): SymbolEntry => {
    const found = currentEnv.get(tok.lexeme);
    if (found) {
      found.references.push(tok.line);
      found.referenceCount++;
      tok.symbolId = found.id;
      tok.attribute = `sym#${found.id}`;
      tok.attributeShort = String(found.id);
      recordSymbolEvent({
        kind: 'reference',
        symbolId: found.id,
        lexeme: found.lexeme,
        dataType: found.dataType,
        line: tok.line,
        description:
          found.scopeId === currentEnv.id
            ? `Resolved '${tok.lexeme}' → sym#${found.id} in local ${currentEnv.name}`
            : `Resolved '${tok.lexeme}' → sym#${found.id} via prev chain (${currentEnv.name} → ${found.scopeName})`,
      });
      return found;
    }
    // Implicit symbol entry (matches Dragon Book Ch. 1 examples like position = initial + rate * 60;)
    const entry: SymbolEntry = {
      id: symCounter++,
      lexeme: tok.lexeme,
      tokenName: 'id',
      dataType: 'implicit',
      scopeId: globalEnv.id,
      scopeName: globalEnv.name,
      declaredLine: tok.line,
      declaredColumn: tok.column,
      references: [tok.line],
      referenceCount: 1,
      isImplicit: true,
    };
    globalEnv.put(tok.lexeme, entry);
    symbols.push(entry);
    tok.symbolId = entry.id;
    tok.attribute = `sym#${entry.id}`;
    tok.attributeShort = String(entry.id);
    recordSymbolEvent(
      {
        kind: 'implicit',
        symbolId: entry.id,
        lexeme: entry.lexeme,
        dataType: entry.dataType,
        line: tok.line,
        description: `Inserted implicit identifier '${tok.lexeme}' (sym#${entry.id}) into Global scope`,
      },
      globalEnv,
    );
    return entry;
  };

  const peek = (offset = 0): Token => {
    const idx = cursor + offset;
    if (idx < allTokens.length) return allTokens[idx];
    return allTokens[allTokens.length - 1];
  };

  const makeNonTerminal = (label: string, rule: string, children: ParseNode[], tokenStart: number): ParseNode => ({
    id: `n-${nodeCounter++}`,
    label,
    kind: 'nonterminal',
    rule,
    children,
    tokenStart,
    tokenEnd: cursor,
  });

  const makeTerminal = (tok: Token, customLabel?: string): ParseNode => ({
    id: `n-${nodeCounter++}`,
    label: customLabel ?? tok.lexeme,
    kind: 'terminal',
    children: [],
    tokenStart: cursor,
    tokenEnd: cursor + 1,
    token: tok,
  });

  const makeEpsilon = (rule: string): ParseNode => ({
    id: `n-${nodeCounter++}`,
    label: 'ε',
    kind: 'epsilon',
    rule,
    children: [],
    tokenStart: cursor,
    tokenEnd: cursor,
  });

  const makeAst = (
    label: string,
    kind: AstNode['kind'],
    children: AstNode[],
    tokenStart: number,
    options?: { sublabel?: string; rule?: string; token?: Token },
  ): AstNode => ({
    id: `a-${astCounter++}`,
    label,
    kind,
    children,
    tokenStart,
    tokenEnd: cursor,
    sublabel: options?.sublabel,
    rule: options?.rule,
    token: options?.token,
  });

  const syntaxError = (message: string, hint?: string) => {
    const tok = peek();
    diagnostics.push({
      id: `syn-${diagCounter++}`,
      phase: 'syntax',
      severity: 'error',
      line: tok.line,
      column: tok.column,
      message,
      hint,
    });
  };

  const matchLexeme = (expected: string, contextHint?: string): ParseNode => {
    const tok = peek();
    if (tok.lexeme === expected) {
      const node = makeTerminal(tok);
      cursor++;
      return node;
    }
    syntaxError(
      `Expected '${expected}', but found '${tok.category === 'eof' ? 'end of input' : tok.lexeme}'.`,
      contextHint ?? `Insert '${expected}' at line ${tok.line}, column ${tok.column}.`,
    );
    return {
      id: `n-${nodeCounter++}`,
      label: `missing '${expected}'`,
      kind: 'terminal',
      isError: true,
      children: [],
      tokenStart: cursor,
      tokenEnd: cursor,
    };
  };

  const isStmtStart = (tok: Token): boolean =>
    tok.category === 'type' ||
    tok.category === 'id' ||
    tok.lexeme === '{' ||
    tok.lexeme === 'if' ||
    tok.lexeme === 'while' ||
    tok.lexeme === 'do' ||
    tok.lexeme === 'for' ||
    tok.lexeme === 'break';

  // ---- Grammar Productions ----

  const parseProgram = (): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const dStep = recordDerivation('program', ['stmts'], 'program → stmts');
    const stmtsRes = parseStmts();
    if (peek().category !== 'eof') {
      syntaxError(
        `Unexpected token '${peek().lexeme}' after end of statements.`,
        'Check for stray closing braces "}" or missing semicolons ";".',
      );
    }
    const cst = makeNonTerminal('program', 'program → stmts', [stmtsRes.cst], start);
    dStep.nodeId = cst.id;
    const ast = makeAst('program', 'program', stmtsRes.astList, start, { rule: 'program → stmts' });
    return { cst, ast };
  };

  const parseStmts = (): { cst: ParseNode; astList: AstNode[] } => {
    const start = cursor;
    const tok = peek();
    if (isStmtStart(tok)) {
      const dStep = recordDerivation('stmts', ['stmt', 'stmts'], 'stmts → stmt stmts');
      const s = parseStmt();
      const rest = parseStmts();
      const cst = makeNonTerminal('stmts', 'stmts → stmt stmts', [s.cst, rest.cst], start);
      dStep.nodeId = cst.id;
      return { cst, astList: s.ast ? [s.ast, ...rest.astList] : rest.astList };
    }
    const dStep = recordDerivation('stmts', ['ε'], 'stmts → ε');
    const cst = makeNonTerminal('stmts', 'stmts → ε', [makeEpsilon('stmts → ε')], start);
    dStep.nodeId = cst.id;
    return { cst, astList: [] };
  };

  const parseBlock = (): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const openTok = peek();
    const dStep = recordDerivation('block', ['{', 'stmts', '}'], 'block → { stmts }', 'Pushes new Env scope');
    const openNode = matchLexeme('{');
    const scope = pushScope(openTok.line);
    const body = parseStmts();
    const closeTok = peek();
    const closeNode = matchLexeme('}', 'Add a closing "}" to end this block scope.');
    popScope(closeTok.line);
    const cst = makeNonTerminal('block', 'block → { stmts }', [openNode, body.cst, closeNode], start);
    dStep.nodeId = cst.id;
    const ast = makeAst('block', 'block', body.astList, start, {
      sublabel: scope.name,
      rule: 'block → { stmts }',
    });
    return { cst, ast };
  };

  const parseStmt = (): { cst: ParseNode; ast: AstNode | null } => {
    const start = cursor;
    const tok = peek();

    // Declaration: type id init_opt ;   (init_opt → = expr | ε)
    if (tok.category === 'type') {
      recordDerivation('stmt', ['decl'], 'stmt → decl');
      const dStep = recordDerivation('decl', ['type', 'id', 'init_opt', ';'], 'decl → type id init_opt ;');
      const typeNode = makeTerminal(tok, tok.lexeme);
      cursor++;
      let idNode: ParseNode;
      let idTok: Token | undefined;
      if (peek().category === 'id') {
        idTok = peek();
        declareSymbol(idTok, tok.lexeme);
        idNode = makeTerminal(idTok, `id (${idTok.lexeme})`);
        cursor++;
      } else {
        syntaxError(`Expected identifier name after type '${tok.lexeme}'.`);
        idNode = {
          id: `n-${nodeCounter++}`,
          label: 'missing id',
          kind: 'terminal',
          isError: true,
          children: [],
          tokenStart: cursor,
          tokenEnd: cursor,
        };
      }

      const declChildren: ParseNode[] = [typeNode, idNode];
      const astChildren: AstNode[] = [
        makeAst('id', 'leaf', [], start, { sublabel: idTok ? idTok.lexeme : '?', token: idTok }),
      ];
      let ruleUsed = 'decl → type id ;';

      if (peek().lexeme === '=') {
        ruleUsed = 'decl → type id = expr ;';
        const initStep = recordDerivation('init_opt', ['=', 'expr'], 'init_opt → = expr');
        const eqNode = makeTerminal(peek());
        cursor++;
        const rhs = parseExpr();
        const initCst = makeNonTerminal('init_opt', 'init_opt → = expr', [eqNode, rhs.cst], start);
        initStep.nodeId = initCst.id;
        declChildren.push(initCst);
        astChildren.push(rhs.ast);
      } else {
        const initStep = recordDerivation('init_opt', ['ε'], 'init_opt → ε');
        const initCst = makeNonTerminal('init_opt', 'init_opt → ε', [makeEpsilon('init_opt → ε')], cursor);
        initStep.nodeId = initCst.id;
        declChildren.push(initCst);
      }

      const semi = matchLexeme(';', `Variable declaration must end with ';'.`);
      declChildren.push(semi);
      const declCst = makeNonTerminal('decl', ruleUsed, declChildren, start);
      dStep.nodeId = declCst.id;
      const cst = makeNonTerminal('stmt', 'stmt → decl', [declCst], start);
      const ast = makeAst('decl', 'decl', astChildren, start, {
        sublabel: tok.lexeme,
        rule: ruleUsed,
      });
      return { cst, ast };
    }

    // Block
    if (tok.lexeme === '{') {
      recordDerivation('stmt', ['block'], 'stmt → block');
      const blk = parseBlock();
      return { cst: makeNonTerminal('stmt', 'stmt → block', [blk.cst], start), ast: blk.ast };
    }

    // Break
    if (tok.lexeme === 'break') {
      recordDerivation('stmt', ['break', ';'], 'stmt → break ;');
      const brkNode = makeTerminal(tok);
      cursor++;
      const semi = matchLexeme(';');
      return {
        cst: makeNonTerminal('stmt', 'stmt → break ;', [brkNode, semi], start),
        ast: makeAst('break', 'stmt', [], start, { rule: 'stmt → break ;' }),
      };
    }

    // If statement: if ( expr ) stmt else_part
    if (tok.lexeme === 'if') {
      recordDerivation('stmt', ['if', '(', 'expr', ')', 'stmt', 'else_part'], 'stmt → if ( expr ) stmt else_part');
      const ifNode = makeTerminal(tok);
      cursor++;
      const lp = matchLexeme('(');
      const cond = parseExpr();
      const rp = matchLexeme(')');
      const thenStmt = parseStmt();
      let elseAst: AstNode | null = null;
      let elsePartCst: ParseNode;

      if (peek().lexeme === 'else') {
        recordDerivation('else_part', ['else', 'stmt'], 'else_part → else stmt');
        const elseStart = cursor;
        const elseKw = makeTerminal(peek());
        cursor++;
        const eStmt = parseStmt();
        elseAst = eStmt.ast;
        elsePartCst = makeNonTerminal('else_part', 'else_part → else stmt', [elseKw, eStmt.cst], elseStart);
      } else {
        recordDerivation('else_part', ['ε'], 'else_part → ε');
        elsePartCst = makeNonTerminal('else_part', 'else_part → ε', [makeEpsilon('else_part → ε')], cursor);
      }

      const cst = makeNonTerminal(
        'stmt',
        'stmt → if ( expr ) stmt else_part',
        [ifNode, lp, cond.cst, rp, thenStmt.cst, elsePartCst],
        start,
      );
      const children = [cond.ast, ...(thenStmt.ast ? [thenStmt.ast] : []), ...(elseAst ? [elseAst] : [])];
      const ast = makeAst('if', 'stmt', children, start, { rule: 'stmt → if ( expr ) stmt else_part' });
      return { cst, ast };
    }

    // While statement: while ( expr ) stmt
    if (tok.lexeme === 'while') {
      recordDerivation('stmt', ['while', '(', 'expr', ')', 'stmt'], 'stmt → while ( expr ) stmt');
      const kw = makeTerminal(tok);
      cursor++;
      const lp = matchLexeme('(');
      const cond = parseExpr();
      const rp = matchLexeme(')');
      const body = parseStmt();
      const cst = makeNonTerminal('stmt', 'stmt → while ( expr ) stmt', [kw, lp, cond.cst, rp, body.cst], start);
      const ast = makeAst('while', 'stmt', [cond.ast, ...(body.ast ? [body.ast] : [])], start, {
        rule: 'stmt → while ( expr ) stmt',
      });
      return { cst, ast };
    }

    // Do-While statement: do stmt while ( expr ) ;
    if (tok.lexeme === 'do') {
      recordDerivation('stmt', ['do', 'stmt', 'while', '(', 'expr', ')', ';'], 'stmt → do stmt while ( expr ) ;');
      const doKw = makeTerminal(tok);
      cursor++;
      const body = parseStmt();
      const whileKw = matchLexeme('while', 'Expected "while" keyword after do-block body.');
      const lp = matchLexeme('(');
      const cond = parseExpr();
      const rp = matchLexeme(')');
      const semi = matchLexeme(';');
      const cst = makeNonTerminal(
        'stmt',
        'stmt → do stmt while ( expr ) ;',
        [doKw, body.cst, whileKw, lp, cond.cst, rp, semi],
        start,
      );
      const ast = makeAst('do-while', 'stmt', [...(body.ast ? [body.ast] : []), cond.ast], start, {
        rule: 'stmt → do stmt while ( expr ) ;',
      });
      return { cst, ast };
    }

    // For statement: for ( assign_opt ; expr_opt ; assign_opt ) stmt
    if (tok.lexeme === 'for') {
      recordDerivation('stmt', ['for', '(', 'for_init', ';', 'expr_opt', ';', 'for_upd', ')', 'stmt'], 'stmt → for ( for_init ; expr_opt ; for_upd ) stmt');
      const kw = makeTerminal(tok);
      cursor++;
      const lp = matchLexeme('(');
      const initChildren: ParseNode[] = [];
      let initAst: AstNode | null = null;
      if (peek().lexeme !== ';') {
        const a = parseAssignExpr();
        initChildren.push(a.cst);
        initAst = a.ast;
      } else {
        initChildren.push(makeEpsilon('for_init → ε'));
      }
      const s1 = matchLexeme(';');
      let condAst: AstNode | null = null;
      let condCst: ParseNode;
      if (peek().lexeme !== ';') {
        const c = parseExpr();
        condCst = c.cst;
        condAst = c.ast;
      } else {
        condCst = makeEpsilon('expr_opt → ε');
      }
      const s2 = matchLexeme(';');
      let updAst: AstNode | null = null;
      let updCst: ParseNode;
      if (peek().lexeme !== ')') {
        const u = parseAssignExpr();
        updCst = u.cst;
        updAst = u.ast;
      } else {
        updCst = makeEpsilon('for_upd → ε');
      }
      const rp = matchLexeme(')');
      const body = parseStmt();
      const cst = makeNonTerminal(
        'stmt',
        'stmt → for ( for_init ; expr_opt ; for_upd ) stmt',
        [kw, lp, ...initChildren, s1, condCst, s2, updCst, rp, body.cst],
        start,
      );
      const astChildren = [initAst, condAst, updAst, body.ast].filter((x): x is AstNode => x !== null);
      return { cst, ast: makeAst('for', 'stmt', astChildren, start, { rule: 'stmt → for (...)' }) };
    }

    // Assignment statement: id = expr ;
    if (tok.category === 'id') {
      recordDerivation('stmt', ['id', '=', 'expr', ';'], 'stmt → id = expr ;');
      const assignRes = parseAssignExpr();
      const semi = matchLexeme(';', `Statement must terminate with ';'.`);
      const cst = makeNonTerminal('stmt', 'stmt → id = expr ;', [...assignRes.parts, semi], start);
      return { cst, ast: assignRes.ast };
    }

    // Error fallback
    syntaxError(`Unexpected token '${tok.lexeme}' while parsing statement.`);
    const errNode: ParseNode = {
      id: `n-${nodeCounter++}`,
      label: tok.lexeme,
      kind: 'terminal',
      isError: true,
      children: [],
      tokenStart: cursor,
      tokenEnd: cursor + 1,
      token: tok,
    };
    if (peek().category !== 'eof') cursor++;
    return { cst: makeNonTerminal('stmt', 'error recovery', [errNode], start), ast: null };
  };

  const parseAssignExpr = (): { cst: ParseNode; parts: ParseNode[]; ast: AstNode } => {
    const start = cursor;
    const idTok = peek();
    useSymbol(idTok);
    const idNode = makeTerminal(idTok, `id (${idTok.lexeme})`);
    cursor++;
    const eqNode = matchLexeme('=', `Expected '=' after identifier '${idTok.lexeme}'.`);
    const rhs = parseExpr();
    const idAst = makeAst('id', 'leaf', [], start, { sublabel: idTok.lexeme, token: idTok });
    const ast = makeAst('=', 'op', [idAst, rhs.ast], start, { rule: 'stmt → id = expr ;' });
    const cst = makeNonTerminal('assign', 'assign → id = expr', [idNode, eqNode, rhs.cst], start);
    return { cst, parts: [idNode, eqNode, rhs.cst], ast };
  };

  // expr → E expr'
  const parseExpr = (): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const dStep = recordDerivation('expr', ['E', "expr'"], "expr → E expr'");
    const left = parseE();
    const rel = parseExprPrime(left.ast);
    const cst = makeNonTerminal('expr', "expr → E expr'", [left.cst, rel.cst], start);
    dStep.nodeId = cst.id;
    return { cst, ast: rel.ast };
  };

  // expr' → relop E | ε
  const parseExprPrime = (inheritedAst: AstNode): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const tok = peek();
    if (tok.category === 'relop') {
      const dStep = recordDerivation("expr'", ['relop', 'E'], "expr' → relop E");
      const opNode = makeTerminal(tok, `relop (${tok.lexeme})`);
      cursor++;
      const right = parseE();
      const ast = makeAst(tok.lexeme, 'op', [inheritedAst, right.ast], start, {
        rule: "expr' → relop E",
        token: tok,
      });
      const cst = makeNonTerminal("expr'", "expr' → relop E", [opNode, right.cst], start);
      dStep.nodeId = cst.id;
      return { cst, ast };
    }
    const dStep = recordDerivation("expr'", ['ε'], "expr' → ε");
    const cst = makeNonTerminal("expr'", "expr' → ε", [makeEpsilon("expr' → ε")], start);
    dStep.nodeId = cst.id;
    return { cst, ast: inheritedAst };
  };

  // E → T E'
  const parseE = (): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const dStep = recordDerivation('E', ['T', "E'"], "E → T E'");
    const t = parseT();
    const ep = parseEPrime(t.ast);
    const cst = makeNonTerminal('E', "E → T E'", [t.cst, ep.cst], start);
    dStep.nodeId = cst.id;
    return { cst, ast: ep.ast };
  };

  // E' → + T E' | - T E' | ε
  const parseEPrime = (inheritedAst: AstNode): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const tok = peek();
    if (tok.lexeme === '+' || tok.lexeme === '-') {
      const dStep = recordDerivation("E'", [tok.lexeme, 'T', "E'"], `E' → ${tok.lexeme} T E'`);
      const opNode = makeTerminal(tok);
      cursor++;
      const t = parseT();
      const combined = makeAst(tok.lexeme, 'op', [inheritedAst, t.ast], start, {
        rule: `E' → ${tok.lexeme} T E'`,
        token: tok,
      });
      const rest = parseEPrime(combined);
      const cst = makeNonTerminal("E'", `E' → ${tok.lexeme} T E'`, [opNode, t.cst, rest.cst], start);
      dStep.nodeId = cst.id;
      return { cst, ast: rest.ast };
    }
    const dStep = recordDerivation("E'", ['ε'], "E' → ε");
    const cst = makeNonTerminal("E'", "E' → ε", [makeEpsilon("E' → ε")], start);
    dStep.nodeId = cst.id;
    return { cst, ast: inheritedAst };
  };

  // T → F T'
  const parseT = (): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const dStep = recordDerivation('T', ['F', "T'"], "T → F T'");
    const f = parseF();
    const tp = parseTPrime(f.ast);
    const cst = makeNonTerminal('T', "T → F T'", [f.cst, tp.cst], start);
    dStep.nodeId = cst.id;
    return { cst, ast: tp.ast };
  };

  // T' → * F T' | / F T' | ε
  const parseTPrime = (inheritedAst: AstNode): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const tok = peek();
    if (tok.lexeme === '*' || tok.lexeme === '/') {
      const dStep = recordDerivation("T'", [tok.lexeme, 'F', "T'"], `T' → ${tok.lexeme} F T'`);
      const opNode = makeTerminal(tok);
      cursor++;
      const f = parseF();
      const combined = makeAst(tok.lexeme, 'op', [inheritedAst, f.ast], start, {
        rule: `T' → ${tok.lexeme} F T'`,
        token: tok,
      });
      const rest = parseTPrime(combined);
      const cst = makeNonTerminal("T'", `T' → ${tok.lexeme} F T'`, [opNode, f.cst, rest.cst], start);
      dStep.nodeId = cst.id;
      return { cst, ast: rest.ast };
    }
    const dStep = recordDerivation("T'", ['ε'], "T' → ε");
    const cst = makeNonTerminal("T'", "T' → ε", [makeEpsilon("T' → ε")], start);
    dStep.nodeId = cst.id;
    return { cst, ast: inheritedAst };
  };

  // F → ( expr ) | id | num | float | bool | char
  const parseF = (): { cst: ParseNode; ast: AstNode } => {
    const start = cursor;
    const tok = peek();

    if (tok.lexeme === '(') {
      const dStep = recordDerivation('F', ['(', 'expr', ')'], 'F → ( expr )');
      const lp = makeTerminal(tok);
      cursor++;
      const inner = parseExpr();
      const rp = matchLexeme(')', 'Close the parenthesized expression with ")".');
      const cst = makeNonTerminal('F', 'F → ( expr )', [lp, inner.cst, rp], start);
      dStep.nodeId = cst.id;
      return { cst, ast: inner.ast };
    }

    if (tok.category === 'id') {
      const dStep = recordDerivation('F', ['id'], 'F → id');
      useSymbol(tok);
      const idNode = makeTerminal(tok, `id (${tok.lexeme})`);
      cursor++;
      const cst = makeNonTerminal('F', 'F → id', [idNode], start);
      dStep.nodeId = cst.id;
      return {
        cst,
        ast: makeAst('id', 'leaf', [], start, { sublabel: tok.lexeme, rule: 'F → id', token: tok }),
      };
    }

    if (tok.category === 'num' || tok.category === 'float') {
      const label = tok.category === 'float' ? 'float' : 'num';
      const dStep = recordDerivation('F', [label], `F → ${label}`);
      const numNode = makeTerminal(tok, `${label} (${tok.lexeme})`);
      cursor++;
      const cst = makeNonTerminal('F', `F → ${label}`, [numNode], start);
      dStep.nodeId = cst.id;
      return {
        cst,
        ast: makeAst(label, 'leaf', [], start, { sublabel: tok.lexeme, rule: `F → ${label}`, token: tok }),
      };
    }

    if (tok.category === 'bool' || tok.category === 'char') {
      const dStep = recordDerivation('F', [tok.lexeme], `F → ${tok.lexeme}`);
      const litNode = makeTerminal(tok);
      cursor++;
      const cst = makeNonTerminal('F', `F → ${tok.lexeme}`, [litNode], start);
      dStep.nodeId = cst.id;
      return {
        cst,
        ast: makeAst(tok.category, 'leaf', [], start, { sublabel: tok.lexeme, rule: `F → ${tok.lexeme}`, token: tok }),
      };
    }

    syntaxError(
      `Expected operand (identifier, number, literal, or '('), but found '${tok.category === 'eof' ? 'end of input' : tok.lexeme}'.`,
      'Expressions must end with a valid value or closing parenthesis.',
    );
    const errNode: ParseNode = {
      id: `n-${nodeCounter++}`,
      label: 'error',
      kind: 'terminal',
      isError: true,
      children: [],
      tokenStart: cursor,
      tokenEnd: cursor,
    };
    return {
      cst: makeNonTerminal('F', 'F → error', [errNode], start),
      ast: makeAst('?', 'leaf', [], start, { sublabel: 'error' }),
    };
  };

  // Run parser
  const hasRealTokens = allTokens.length > 1;
  const programRes = hasRealTokens ? parseProgram() : null;
  globalEnv.endLine = allTokens[allTokens.length - 1]?.line ?? 1;

  const scopes: ScopeEnv[] = envs.map((e) => ({
    id: e.id,
    name: e.name,
    parentId: e.prev ? e.prev.id : null,
    depth: e.depth,
    startLine: e.startLine,
    endLine: e.endLine,
    entryIds: e.entryIds,
  }));

  return {
    parseTree: programRes?.cst ?? null,
    ast: programRes?.ast ?? null,
    derivation,
    symbols,
    scopes,
    symbolEvents,
    diagnostics,
  };
}

