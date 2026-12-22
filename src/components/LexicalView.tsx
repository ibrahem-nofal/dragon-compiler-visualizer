import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  BookMarked,
  ScanLine,
  Table2,
  Eye,
} from 'lucide-react';
import { LexStep, Token } from '../types/compiler';
import { REGULAR_DEFINITIONS, TRANSITION_DIAGRAMS } from '../compiler/presets';
import { formatTokenPair, TOKEN_BADGE_STYLES } from '../utils/tokenStyles';

interface LexicalViewProps {
  source: string;
  tokens: Token[];
  lexSteps: LexStep[];
  hoveredTokenIndex: number | null;
  onHoverToken: (token: Token | null) => void;
  stepMode: boolean;
  onToggleStepMode: (enabled: boolean) => void;
  activeLexStep: number;
  onChangeLexStep: (step: number) => void;
}

export function LexicalView({
  source,
  tokens,
  lexSteps,
  hoveredTokenIndex,
  onHoverToken,
  stepMode,
  onToggleStepMode,
  activeLexStep,
  onChangeLexStep,
}: LexicalViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const clampedStep = Math.max(0, Math.min(activeLexStep, Math.max(0, lexSteps.length - 1)));
  const currentStep = lexSteps[clampedStep];

  // Progressively reveal Token Stream & Lexemes/Tokens Table row by row in stepMode
  const visibleTokens = useMemo(() => {
    if (!stepMode || lexSteps.length === 0) return tokens;
    const emitted = new Set<number>();
    for (let i = 0; i <= clampedStep; i++) {
      const idx = lexSteps[i]?.tokenIndex;
      if (idx !== undefined) emitted.add(idx);
    }
    return tokens.filter((t) => emitted.has(t.index));
  }, [stepMode, lexSteps, clampedStep, tokens]);

  const newestTokenIndex = stepMode ? (currentStep?.tokenIndex ?? null) : null;

  const bufferSlice = useMemo(() => {
    if (!currentStep) return { before: '', active: '', after: '', windowStart: 0 };
    const center = Math.floor((currentStep.lexemeBegin + currentStep.forward) / 2);
    const windowRadius = 26;
    const windowStart = Math.max(0, center - windowRadius);
    const windowEnd = Math.min(source.length, Math.max(windowStart + 52, currentStep.forward + 12));
    return {
      windowStart,
      before: source.slice(windowStart, currentStep.lexemeBegin),
      active: source.slice(currentStep.lexemeBegin, currentStep.forward),
      after: source.slice(currentStep.forward, windowEnd),
    };
  }, [source, currentStep]);

  const formatChar = (c: string) => {
    if (c === ' ') return '·';
    if (c === '\t') return '→';
    if (c === '\n') return '↵';
    if (c === '\r') return '';
    return c;
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Sub-header toolbar */}
      <div className="shrink-0 px-4 py-2.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#0b101b]">
        <div className="flex items-center gap-2">
          <ScanLine className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-100">Lexical Analysis</h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
            {stepMode ? `${visibleTokens.length}/${tokens.length} tokens` : `${tokens.length} tokens`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggleStepMode(!stepMode)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              stepMode
                ? 'bg-blue-500/20 border-blue-500/40 text-blue-200'
                : 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Step Scanner
          </button>
          <button
            onClick={() => setDrawerOpen((o) => !o)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              drawerOpen
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                : 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            Pattern Reference
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${drawerOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Pattern Reference Drawer */}
        {drawerOpen && (
          <div className="rounded-xl border border-emerald-500/25 bg-[#0d1526] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Regular Definitions & Transition Diagrams (Ch. 3)
              </h3>
              <span className="text-[11px] text-slate-400">Longest-match & priority rules</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {REGULAR_DEFINITIONS.map((def) => (
                <div
                  key={def.name}
                  className="px-2.5 py-2 rounded-lg bg-slate-900/80 border border-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs">
                      <span className="text-sky-300 font-semibold">{def.name}</span>
                      <span className="text-slate-500 mx-1.5">→</span>
                      <span className="text-emerald-200">{def.pattern}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{def.notes}</p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-800/80 px-1.5 py-0.5 rounded shrink-0">
                    {def.example}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-semibold text-slate-300">Transition Diagram States</div>
              <div className="grid grid-cols-1 gap-1.5">
                {TRANSITION_DIAGRAMS.map((td) => (
                  <div
                    key={td.diagram}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900/60 border border-slate-800/80 font-mono text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-200">
                      <span className="text-blue-300 font-semibold">{td.diagram}</span>
                      <span className="text-emerald-300">Accept: {td.acceptState}</span>
                    </div>
                    <div className="text-slate-400 mt-0.5">{td.transitions}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step-by-Step Scanner Mode */}
        {stepMode && currentStep && (
          <div className="rounded-xl border border-blue-500/30 bg-[#0d1424] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-blue-300 uppercase tracking-wider">
                  Input Buffer — Two-Pointer Scanner
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Step {currentStep.step} / {lexSteps.length} ·{' '}
                  <span className="font-mono text-emerald-300">lexemeBegin={currentStep.lexemeBegin}</span>,{' '}
                  <span className="font-mono text-sky-300">forward={currentStep.forward}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onChangeLexStep(Math.max(0, clampedStep - 1))}
                  disabled={clampedStep === 0}
                  className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono text-slate-300 px-1.5">
                  {clampedStep + 1} / {lexSteps.length}
                </span>
                <button
                  onClick={() => onChangeLexStep(Math.min(lexSteps.length - 1, clampedStep + 1))}
                  disabled={clampedStep >= lexSteps.length - 1}
                  className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Tape Visualization */}
            <div className="flex items-center gap-1 overflow-x-auto py-2 px-1 font-mono text-xs bg-slate-950/70 rounded-lg border border-slate-800">
              {bufferSlice.before.split('').map((ch, idx) => (
                <span
                  key={`b-${idx}`}
                  className="w-6 h-7 flex items-center justify-center rounded bg-slate-900/60 text-slate-500 border border-slate-800/70 shrink-0"
                >
                  {formatChar(ch)}
                </span>
              ))}
              {bufferSlice.active.split('').map((ch, idx) => (
                <span
                  key={`a-${idx}`}
                  className={`relative w-6 h-7 flex items-center justify-center rounded font-semibold shrink-0 border ${
                    currentStep.kind === 'error'
                      ? 'bg-rose-500/25 text-rose-200 border-rose-500/50'
                      : currentStep.kind === 'token'
                        ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60'
                        : 'bg-slate-700/40 text-slate-300 border-slate-600/60'
                  }`}
                >
                  {formatChar(ch)}
                  {idx === 0 && (
                    <span className="absolute -top-3 left-0 text-[9px] text-emerald-400 font-bold">B</span>
                  )}
                  {idx === bufferSlice.active.length - 1 && (
                    <span className="absolute -bottom-3 right-0 text-[9px] text-sky-400 font-bold">F</span>
                  )}
                </span>
              ))}
              {bufferSlice.after.split('').map((ch, idx) => (
                <span
                  key={`f-${idx}`}
                  className="w-6 h-7 flex items-center justify-center rounded bg-slate-900/40 text-slate-400 border border-slate-800/50 shrink-0"
                >
                  {formatChar(ch)}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-200">
                <span className="font-medium">{currentStep.description}</span>
                {currentStep.longestMatchNote && (
                  <p className="text-[11px] text-slate-400 mt-0.5">{currentStep.longestMatchNote}</p>
                )}
              </div>
              <div className="flex items-center gap-1">
                {currentStep.statesVisited.map((st, i) => (
                  <span key={`${st}-${i}`} className="flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px] text-sky-300">
                      {st}
                    </span>
                    {i < currentStep.statesVisited.length - 1 && (
                      <span className="text-slate-600 text-[10px]">→</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Token Stream Pill Badges (Fig. 1.7) */}
        <section className="rounded-xl border border-slate-800/80 bg-[#0d1320] p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Token Stream (Fig. 1.7)
            </h3>
            <span className="text-[11px] text-slate-500">Hover a badge to highlight in editor</span>
          </div>
          {visibleTokens.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              {stepMode ? 'Scanning... no tokens emitted yet.' : 'Enter source code to see tokens.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {visibleTokens.map((tok) => {
                const isHovered = hoveredTokenIndex === tok.index || newestTokenIndex === tok.index;
                const badgeClass = TOKEN_BADGE_STYLES[tok.category];
                return (
                  <button
                    key={tok.index}
                    type="button"
                    onMouseEnter={() => onHoverToken(tok)}
                    onMouseLeave={() => onHoverToken(null)}
                    className={`animate-token-pop font-mono text-xs px-2 py-1 rounded-md border transition-all duration-200 ease-out cursor-default ${badgeClass} ${
                      isHovered ? 'ring-2 ring-emerald-400 scale-105 shadow-lg shadow-emerald-950/60' : ''
                    }`}
                    title={`${tok.tokenName} "${tok.lexeme}" (Ln ${tok.line}, Col ${tok.column})`}
                  >
                    {formatTokenPair(tok.tokenName, tok.attributeShort, tok.lexeme)}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Lexemes & Tokens Table */}
        <section className="rounded-xl border border-slate-800/80 bg-[#0d1320] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center gap-2">
            <Table2 className="w-3.5 h-3.5 text-sky-400" />
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Lexemes & Tokens Table
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-900/50 text-[11px] font-medium text-slate-400">
                  <th className="py-2 px-3 w-10">#</th>
                  <th className="py-2 px-3">Lexeme</th>
                  <th className="py-2 px-3">Token Name</th>
                  <th className="py-2 px-3">Attribute Value</th>
                  <th className="py-2 px-3 text-right">Line</th>
                  <th className="py-2 px-3 text-right">Col</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 font-mono">
                {visibleTokens.map((tok) => {
                  const isHovered = hoveredTokenIndex === tok.index;
                  const isNewest = newestTokenIndex === tok.index;
                  return (
                    <tr
                      key={tok.index}
                      onMouseEnter={() => onHoverToken(tok)}
                      onMouseLeave={() => onHoverToken(null)}
                      className={`animate-token-pop transition-colors duration-200 ease-out ${
                        isNewest
                          ? 'bg-emerald-500/20 ring-1 ring-inset ring-emerald-500/40'
                          : isHovered
                            ? 'bg-emerald-500/12'
                            : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-1.5 px-3 text-slate-500">{tok.index}</td>
                      <td className="py-1.5 px-3 text-slate-100 font-medium">{tok.lexeme}</td>
                      <td className="py-1.5 px-3">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[11px] ${TOKEN_BADGE_STYLES[tok.category]}`}
                        >
                          {tok.tokenName}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-sky-300">{tok.attribute}</td>
                      <td className="py-1.5 px-3 text-right text-slate-400">{tok.line}</td>
                      <td className="py-1.5 px-3 text-right text-slate-400">{tok.column}</td>
                    </tr>
                  );
                })}
                {visibleTokens.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500 font-sans">
                      {stepMode ? 'Scanning input buffer... no tokens yet.' : 'No tokens generated yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

