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
      <div className="shrink-0 px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-[#0b101b]">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-100">Full Phase Pipeline Summary</h2>
        </div>
        <span className="text-[11px] text-slate-400">Dragon Book Ch. 1, Fig. 1.7</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Characters', value: result.stats.totalChars, color: 'text-slate-100' },
            { label: 'Tokens', value: result.stats.tokenCount, color: 'text-emerald-300' },
            { label: 'Symbols', value: result.stats.symbolCount, color: 'text-sky-300' },
            { label: 'Derivation Steps', value: result.stats.derivationSteps, color: 'text-blue-300' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-800/80 bg-[#0d1320] px-3.5 py-2.5"
            >
              <div className="text-[11px] text-slate-400">{stat.label}</div>
              <div className={`text-xl font-semibold font-mono mt-0.5 ${stat.color}`}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Classic Translation Flow */}
        <div className="space-y-2.5">
          {/* 1. Character Stream */}
          <div className="rounded-xl border border-slate-800/80 bg-[#0d1320] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-2">
              <Code2 className="w-3.5 h-3.5 text-slate-400" />
              <span>1. Character Stream</span>
            </div>
            <pre className="font-mono text-xs text-slate-300 bg-slate-950/70 border border-slate-800/70 rounded-lg p-2.5 overflow-x-auto max-h-28">
              {result.source || '// Empty input'}
            </pre>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-4 h-4 text-emerald-500/60 rotate-90" />
          </div>

          {/* 2. Lexical Analyzer -> Token Stream */}
          <div
            onClick={() => onJumpToPhase('lexical')}
            className="rounded-xl border border-emerald-500/25 hover:border-emerald-500/50 bg-[#0d1320] p-3.5 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <ScanLine className="w-3.5 h-3.5" />
                <span>2. Lexical Analyzer → Token Stream</span>
              </div>
              <span className="text-[11px] text-slate-400">Open phase →</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {result.tokens.slice(0, 28).map((tok) => (
                <span
                  key={tok.index}
                  className={`font-mono text-[11px] px-2 py-0.5 rounded border ${TOKEN_BADGE_STYLES[tok.category]}`}
                >
                  {formatTokenPair(tok.tokenName, tok.attributeShort, tok.lexeme)}
                </span>
              ))}
              {result.tokens.length > 28 && (
                <span className="text-[11px] font-mono text-slate-500 self-center">
                  +{result.tokens.length - 28} more…
                </span>
              )}
            </div>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-4 h-4 text-sky-500/60 rotate-90" />
          </div>

          {/* 3. Syntax Analyzer + Symbol Table side-by-side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div
              onClick={() => onJumpToPhase('syntax')}
              className="rounded-xl border border-blue-500/25 hover:border-blue-500/50 bg-[#0d1320] p-3.5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                  <GitFork className="w-3.5 h-3.5" />
                  <span>3. Syntax Tree & Derivation</span>
                </div>
                <span className="text-[11px] text-slate-400">Inspect tree →</span>
              </div>
              <p className="text-xs text-slate-400">
                Built using recursive-descent predictive parsing over the LL(1)-transformed grammar.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-sky-300">
                  {result.derivation.length} derivation steps
                </span>
                <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-emerald-300">
                  {result.ast ? 'AST Ready' : 'No AST'}
                </span>
              </div>
            </div>

            <div
              onClick={() => onJumpToPhase('symbol')}
              className="rounded-xl border border-sky-500/25 hover:border-sky-500/50 bg-[#0d1320] p-3.5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Braces className="w-3.5 h-3.5" />
                  <span>4. Symbol Table (Chained Env)</span>
                </div>
                <span className="text-[11px] text-slate-400">View scopes →</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.symbols.slice(0, 8).map((s) => (
                  <span
                    key={s.id}
                    className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-200"
                  >
                    <span className="text-sky-400">#{s.id}</span> {s.lexeme}
                    <span className="text-emerald-400/90 ml-1">({s.dataType})</span>
                  </span>
                ))}
                {result.symbols.length === 0 && (
                  <span className="text-xs text-slate-500 italic">No symbols</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-4 h-4 text-emerald-500/60 rotate-90" />
          </div>

          {/* 5. Three-Address Code (TAC) Preview */}
          <div className="rounded-xl border border-slate-800/80 bg-[#0d1320] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <TerminalSquare className="w-3.5 h-3.5" />
                <span>5. Three-Address Code (TAC) Preview</span>
              </div>
              <span className="text-[11px] text-slate-500">Intermediate representation (Ch. 1 & 2)</span>
            </div>
            {result.tac.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No executable statements to lower into Three-Address Code.
              </p>
            ) : (
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3 font-mono text-xs space-y-1">
                {result.tac.map((instr) => (
                  <div key={instr.index} className="flex items-center gap-3">
                    <span className="text-slate-600 w-5 text-right select-none">{instr.index}</span>
                    <span className={instr.isLabel ? 'text-blue-400 font-semibold' : 'text-emerald-200'}>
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

