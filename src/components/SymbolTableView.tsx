import { useEffect, useState } from 'react';
import {
  ArrowUp,
  Braces,
  ChevronLeft,
  ChevronRight,
  Eye,
  GitCommitHorizontal,
  Layers3,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { ScopeEnv, SymbolEntry, SymbolEvent } from '../types/compiler';

interface SymbolTableViewProps {
  symbols: SymbolEntry[];
  scopes: ScopeEnv[];
  symbolEvents: SymbolEvent[];
  stepMode: boolean;
  onToggleStepMode: (enabled: boolean) => void;
  activeStep: number;
  onChangeStep: (step: number) => void;
}

const EVENT_STYLES: Record<SymbolEvent['kind'], string> = {
  'enter-scope': 'bg-blue-500/15 text-blue-300 border-blue-500/35',
  'exit-scope': 'bg-slate-700/50 text-slate-300 border-slate-600/60',
  declare: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  shadow: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  reference: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  implicit: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
};

export function SymbolTableView({
  symbols,
  scopes,
  symbolEvents,
  stepMode,
  onToggleStepMode,
  activeStep,
  onChangeStep,
}: SymbolTableViewProps) {
  const [isPlaying, setIsPlaying] = useState(false);

  const clampedStep = Math.max(0, Math.min(activeStep, Math.max(0, symbolEvents.length - 1)));
  const currentEvent = stepMode && symbolEvents.length > 0 ? symbolEvents[clampedStep] : null;

  useEffect(() => {
    if (!isPlaying || !stepMode) return;
    if (clampedStep >= symbolEvents.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      onChangeStep(clampedStep + 1);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepMode, clampedStep, symbolEvents.length, onChangeStep]);

  const scopeById = new Map(scopes.map((s) => [s.id, s]));
  const symbolById = new Map(symbols.map((s) => [s.id, s]));

  const visibleSymbolIdSet = currentEvent ? new Set(currentEvent.visibleSymbolIds) : null;
  const activeScopeIdSet = currentEvent ? new Set(currentEvent.activeScopeIds) : null;
  const visibleSymbols = visibleSymbolIdSet
    ? symbols.filter((s) => visibleSymbolIdSet.has(s.id))
    : symbols;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Sub-header */}
      <div className="shrink-0 px-4 py-2.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#0b101b]">
        <div className="flex items-center gap-2">
          <Braces className="w-4 h-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">Symbol Table Management</h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/25">
            {visibleSymbols.length}/{symbols.length} entries · {scopes.length}{' '}
            {scopes.length === 1 ? 'scope' : 'scopes'}
          </span>
        </div>

        <button
          onClick={() => {
            setIsPlaying(false);
            onToggleStepMode(!stepMode);
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
            stepMode
              ? 'bg-blue-500/20 border-blue-500/40 text-blue-200'
              : 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          Step-by-Step Blocks
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Step-by-Step Scope Trace Player */}
        {stepMode && currentEvent && (
          <div className="rounded-xl border border-blue-500/30 bg-[#0d1424] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${EVENT_STYLES[currentEvent.kind]}`}
                >
                  {currentEvent.kind}
                </span>
                <span className="text-xs font-medium text-slate-100 truncate">
                  {currentEvent.description}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    onChangeStep(0);
                  }}
                  className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  title="Restart trace"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    onChangeStep(Math.max(0, clampedStep - 1));
                  }}
                  disabled={clampedStep === 0}
                  className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    if (clampedStep >= symbolEvents.length - 1) onChangeStep(0);
                    setIsPlaying((p) => !p);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-medium cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    onChangeStep(Math.min(symbolEvents.length - 1, clampedStep + 1));
                  }}
                  disabled={clampedStep >= symbolEvents.length - 1}
                  className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono text-slate-300 px-1.5">
                  {clampedStep + 1}/{symbolEvents.length}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={Math.max(0, symbolEvents.length - 1)}
                value={clampedStep}
                onChange={(e) => {
                  setIsPlaying(false);
                  onChangeStep(Number(e.target.value));
                }}
                className="flex-1 accent-emerald-400 h-1.5 cursor-pointer"
              />
              <span className="text-[11px] font-mono text-slate-400 shrink-0">
                Ln {currentEvent.line} · Active:{' '}
                <span className="text-sky-300">{currentEvent.scopeName}</span>
              </span>
            </div>
          </div>
        )}

        {/* Scope Chaining Visualizer */}
        <section className="rounded-xl border border-slate-800/80 bg-[#0d1320] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers3 className="w-3.5 h-3.5 text-emerald-400" />
              <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Chained Environment Scopes (Env.prev)
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              {stepMode ? 'Highlighted = active scope stack' : 'Inner blocks resolve outward via prev pointer'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {scopes.map((scope) => {
              const parent = scope.parentId !== null ? scopeById.get(scope.parentId) : null;
              const isCurrentScope = currentEvent?.scopeId === scope.id;
              const isInActiveStack = activeScopeIdSet ? activeScopeIdSet.has(scope.id) : true;
              const entries = scope.entryIds
                .map((id) => symbolById.get(id))
                .filter((e): e is SymbolEntry =>
                  Boolean(e && (!visibleSymbolIdSet || visibleSymbolIdSet.has(e.id))),
                );

              return (
                <div
                  key={scope.id}
                  className={`rounded-xl border p-3 bg-slate-900/70 flex flex-col gap-2 transition-all ${
                    isCurrentScope
                      ? 'ring-2 ring-emerald-400/70 border-emerald-400 shadow-lg shadow-emerald-950/50'
                      : isInActiveStack
                        ? scope.depth === 0
                          ? 'border-blue-500/35'
                          : scope.depth === 1
                            ? 'border-emerald-500/35'
                            : 'border-cyan-500/35'
                        : 'border-slate-800/60 opacity-45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          scope.depth === 0
                            ? 'text-blue-300'
                            : scope.depth === 1
                              ? 'text-emerald-300'
                              : 'text-cyan-300'
                        }`}
                      >
                        {scope.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        depth {scope.depth}
                      </span>
                      {isCurrentScope && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                          active
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">
                      Ln {scope.startLine}–{scope.endLine}
                    </span>
                  </div>

                  {/* prev pointer badge */}
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 px-2 py-1 rounded bg-slate-950/60 border border-slate-800/70">
                    <ArrowUp className="w-3 h-3 text-slate-500" />
                    <span>prev:</span>
                    <span className={parent ? 'text-sky-300' : 'text-slate-500 italic'}>
                      {parent ? `${parent.name} (env#${parent.id})` : 'null (root)'}
                    </span>
                  </div>

                  {/* Local entries */}
                  {entries.length === 0 ? (
                    <div className="text-[11px] text-slate-500 italic py-1">
                      {stepMode ? 'No declarations yet at this step' : 'No local declarations'}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {entries.map((entry) => {
                        const isActiveSym = currentEvent?.symbolId === entry.id;
                        return (
                          <div
                            key={entry.id}
                            className={`flex items-center justify-between gap-2 text-xs font-mono px-2 py-1 rounded border transition-all ${
                              isActiveSym
                                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                                : 'bg-slate-800/50 border-slate-700/40'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-slate-500 text-[10px]">#{entry.id}</span>
                              <span className="text-slate-100 font-medium truncate">{entry.lexeme}</span>
                              {entry.shadowedSymbolId && (
                                <span
                                  className="text-[10px] px-1 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                  title={`Shadows outer symbol #${entry.shadowedSymbolId}`}
                                >
                                  shadows #{entry.shadowedSymbolId}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-emerald-300 shrink-0">{entry.dataType}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Full Symbol Table */}
        <section className="rounded-xl border border-slate-800/80 bg-[#0d1320] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center gap-2">
            <GitCommitHorizontal className="w-3.5 h-3.5 text-sky-400" />
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Symbol Table Entries
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-900/50 text-[11px] font-medium text-slate-400">
                  <th className="py-2 px-3">ID / Ptr</th>
                  <th className="py-2 px-3">Lexeme / Name</th>
                  <th className="py-2 px-3">Entry Kind</th>
                  <th className="py-2 px-3">Data Type</th>
                  <th className="py-2 px-3">Scope Level</th>
                  <th className="py-2 px-3 text-right">Declared At</th>
                  <th className="py-2 px-3">References (Lines)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 font-mono">
                {visibleSymbols.map((sym) => {
                  const isActiveSym = currentEvent?.symbolId === sym.id;
                  return (
                    <tr
                      key={sym.id}
                      className={`transition-colors ${
                        isActiveSym ? 'bg-emerald-500/15' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2 px-3 text-sky-300">sym#{sym.id}</td>
                      <td className="py-2 px-3 text-slate-100 font-medium">
                        <div className="flex items-center gap-2">
                          <span>{sym.lexeme}</span>
                          {sym.shadowedSymbolId && (
                            <span className="font-sans text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              shadows #{sym.shadowedSymbolId}
                            </span>
                          )}
                          {sym.isImplicit && (
                            <span className="font-sans text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                              implicit
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        {sym.shadowedSymbolId ? (
                          <span className="font-sans text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            Shadow Decl
                          </span>
                        ) : sym.isImplicit ? (
                          <span className="font-sans text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                            Implicit Use
                          </span>
                        ) : (
                          <span className="font-sans text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
                            Declaration
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[11px]">
                          {sym.dataType}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-blue-300 font-sans text-xs">{sym.scopeName}</td>
                      <td className="py-2 px-3 text-right text-slate-400">Ln {sym.declaredLine}</td>
                      <td className="py-2 px-3 text-slate-400">
                        {sym.references.length > 0 ? sym.references.join(', ') : '—'}
                      </td>
                    </tr>
                  );
                })}
                {visibleSymbols.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 font-sans">
                      {stepMode
                        ? 'No identifiers declared yet at this step.'
                        : 'No identifiers found in the source code.'}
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
