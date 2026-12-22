import { CompileResult } from '../types/compiler';
import { tokenize } from './lexer';
import { parse } from './parser';
import { generateTac } from './tac';

export function compileSource(source: string): CompileResult {
  const t0 = performance.now();

  const lexResult = tokenize(source);
  const parseResult = parse(lexResult.allTokens);
  const tac = generateTac(parseResult.ast);

  const diagnostics = [...lexResult.diagnostics, ...parseResult.diagnostics].sort(
    (a, b) => a.line - b.line || a.column - b.column,
  );

  const t1 = performance.now();
  const lines = source.length === 0 ? 1 : source.split('\n').length;

  return {
    source,
    tokens: lexResult.tokens,
    allTokens: lexResult.allTokens,
    lexSteps: lexResult.lexSteps,
    symbols: parseResult.symbols,
    scopes: parseResult.scopes,
    symbolEvents: parseResult.symbolEvents,
    parseTree: parseResult.parseTree,
    ast: parseResult.ast,
    derivation: parseResult.derivation,
    diagnostics,
    tac,
    stats: {
      totalChars: source.length,
      totalLines: lines,
      tokenCount: lexResult.tokens.length,
      symbolCount: parseResult.symbols.length,
      scopeCount: parseResult.scopes.length,
      derivationSteps: parseResult.derivation.length,
      errorCount: diagnostics.filter((d) => d.severity === 'error').length,
      warningCount: diagnostics.filter((d) => d.severity === 'warning').length,
      parseTimeMs: Math.round((t1 - t0) * 100) / 100,
    },
  };
}

