import { ArrowRight, Braces, Code2, GitFork, Layers, ScanLine, TerminalSquare } from 'lucide-react';
import { CompileResult, PhaseId } from '../types/compiler';
import { formatTokenPair, TOKEN_BADGE_STYLES } from '../utils/tokenStyles';

interface PipelineSummaryViewProps {
  result: CompileResult;
  onJumpToPhase: (phase: PhaseId) => void;
}

export function PipelineSummaryView({ result, onJumpToPhase }: PipelineSummaryViewProps) {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="shrink-0 px-4 py-2.5 border-b border-border flex items-center justify-between gap-2 bg-card">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-accent-fg" />
          <h2 className="text-sm font-semibold text-ink">Full Phase Pipeline Summary</h2>
        </div>
        <span className="text-[11px] text-muted">Dragon Book Ch. 1, Fig. 1.7</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Characters', value: result.stats.totalChars, color: 'text-ink' },
            { label: 'Tokens', value: result.stats.tokenCount, color: 'text-ok' },
            { label: 'Symbols', value: result.stats.symbolCount, color: 'text-info' },
            { label: 'Derivation Steps', value: result.stats.derivationSteps, color: 'text-accent-fg' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-card border border-border bg-card px-3.5 py-2.5 shadow-card"
            >
              <div className="text-[11px] text-muted">{stat.label}</div>
              <div className={`text-xl font-semibold font-mono mt-0.5 ${stat.color}`}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Classic Translation Flow */}
        <div className="space-y-2.5">
          {/* 1. Character Stream */}
          <div className="rounded-card border border-border bg-card p-3.5 shadow-card">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-soft mb-2">
              <Code2 className="w-3.5 h-3.5 text-muted" />
              <span>1. Character Stream</span>
            </div>
            <pre className="font-mono text-xs text-ink bg-sunken border border-border rounded-control p-2.5 overflow-x-auto max-h-28">
              {result.source || '// Empty input'}
            </pre>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-4 h-4 text-faint rotate-90" />
          </div>

          {/* 2. Lexical Analyzer -> Token Stream */}
          <div
            onClick={() => onJumpToPhase('lexical')}
            className="rounded-card border border-accent-border hover:border-accent-fg bg-card p-3.5 transition-colors cursor-pointer shadow-card"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-accent-fg">
                <ScanLine className="w-3.5 h-3.5" />
                <span>2. Lexical Analyzer → Token Stream</span>
              </div>
              <span className="text-[11px] text-muted">Open phase →</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {result.tokens.slice(0, 28).map((tok) => (
                <span
                  key={tok.index}
                  className={`font-mono text-[11px] px-2 py-0.5 rounded-control border ${TOKEN_BADGE_STYLES[tok.category]}`}
                >
                  {formatTokenPair(tok.tokenName, tok.attributeShort, tok.lexeme)}
                </span>
              ))}
              {result.tokens.length > 28 && (
                <span className="text-[11px] font-mono text-faint self-center">
                  +{result.tokens.length - 28} more…
                </span>
              )}
            </div>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-4 h-4 text-faint rotate-90" />
          </div>

          {/* 3. Syntax Analyzer + Symbol Table side-by-side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div
              onClick={() => onJumpToPhase('syntax')}
              className="rounded-card border border-info-border hover:border-info bg-card p-3.5 transition-colors cursor-pointer shadow-card"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-info">
                  <GitFork className="w-3.5 h-3.5" />
                  <span>3. Syntax Tree & Derivation</span>
                </div>
                <span className="text-[11px] text-muted">Inspect tree →</span>
              </div>
              <p className="text-xs text-muted">
                Built using recursive-descent predictive parsing over the LL(1)-transformed grammar.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="px-2 py-1 rounded-control bg-sunken border border-border text-info">
                  {result.derivation.length} derivation steps
                </span>
                <span className="px-2 py-1 rounded-control bg-sunken border border-border text-ok">
                  {result.ast ? 'AST Ready' : 'No AST'}
                </span>
              </div>
            </div>

            <div
              onClick={() => onJumpToPhase('symbol')}
              className="rounded-card border border-ok-border hover:border-ok bg-card p-3.5 transition-colors cursor-pointer shadow-card"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-ok">
                  <Braces className="w-3.5 h-3.5" />
                  <span>4. Symbol Table (Chained Env)</span>
                </div>
                <span className="text-[11px] text-muted">View scopes →</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.symbols.slice(0, 8).map((s) => (
                  <span
                    key={s.id}
                    className="font-mono text-[11px] px-2 py-0.5 rounded-control bg-sunken border border-border text-ink"
                  >
                    <span className="text-info">#{s.id}</span> {s.lexeme}
                    <span className="text-ok ml-1">({s.dataType})</span>
                  </span>
                ))}
                {result.symbols.length === 0 && (
                  <span className="text-xs text-faint italic">No symbols</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-4 h-4 text-faint rotate-90" />
          </div>

          {/* 5. Three-Address Code (TAC) Preview */}
          <div className="rounded-card border border-border bg-card p-3.5 shadow-card">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-ok">
                <TerminalSquare className="w-3.5 h-3.5" />
                <span>5. Three-Address Code (TAC) Preview</span>
              </div>
              <span className="text-[11px] text-faint">Intermediate representation (Ch. 1 & 2)</span>
            </div>
            {result.tac.length === 0 ? (
              <p className="text-xs text-faint italic">
                No executable statements to lower into Three-Address Code.
              </p>
            ) : (
              <div className="bg-sunken border border-border rounded-control p-3 font-mono text-xs space-y-1">
                {result.tac.map((instr) => (
                  <div key={instr.index} className="flex items-center gap-3">
                    <span className="text-faint w-5 text-right select-none">{instr.index}</span>
                    <span className={instr.isLabel ? 'text-info font-semibold' : 'text-ok'}>
                      {instr.text}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
