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
  'enter-scope': 'bg-info-soft text-info border-info-border',
  'exit-scope': 'bg-sunken text-muted border-border',
  declare: 'bg-ok-soft text-ok border-ok-border',
  shadow: 'bg-warn-soft text-warn border-warn-border',
  reference: 'bg-tok-id-bg text-tok-id-fg border-tok-id-border',
  implicit: 'bg-tok-char-bg text-tok-char-fg border-tok-char-border',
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
      <div className="shrink-0 px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-card">
        <div className="flex items-center gap-2">
          <Braces className="w-4 h-4 text-accent-fg" />
          <h2 className="text-sm font-semibold text-ink">Symbol Table Management</h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-pill bg-sunken text-muted border border-border">
            {visibleSymbols.length}/{symbols.length} entries · {scopes.length}{' '}
            {scopes.length === 1 ? 'scope' : 'scopes'}
          </span>
        </div>

        <button
          onClick={() => {
            setIsPlaying(false);
            onToggleStepMode(!stepMode);
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-control text-xs font-medium border transition-colors cursor-pointer ${
            stepMode
              ? 'bg-accent-soft border-accent-border text-accent-fg'
              : 'bg-card border-border text-ink-soft hover:bg-hover'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          Step-by-Step Blocks
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Step-by-Step Scope Trace Player */}
        {stepMode && currentEvent && (
          <div className="rounded-card border border-accent-border bg-tinted p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-control border ${EVENT_STYLES[currentEvent.kind]}`}
                >
                  {currentEvent.kind}
                </span>
                <span className="text-xs font-medium text-ink truncate">
                  {currentEvent.description}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    onChangeStep(0);
                  }}
                  className="p-1.5 rounded-control bg-card hover:bg-hover border border-border text-ink-soft cursor-pointer"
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
                  className="p-1.5 rounded-control bg-card hover:bg-hover border border-border disabled:opacity-40 text-ink-soft cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    if (clampedStep >= symbolEvents.length - 1) onChangeStep(0);
                    setIsPlaying((p) => !p);
                  }}
                  className="flex items-center gap-1 px-3 py-1 rounded-pill bg-accent hover:bg-accent-hover text-accent-ink text-xs font-semibold cursor-pointer shadow-control"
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
                  className="p-1.5 rounded-control bg-card hover:bg-hover border border-border disabled:opacity-40 text-ink-soft cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono text-ink-soft px-1.5">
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
                className="flex-1 accent-accent h-1.5 cursor-pointer"
              />
              <span className="text-[11px] font-mono text-muted shrink-0">
                Ln {currentEvent.line} · Active:{' '}
                <span className="text-accent-fg">{currentEvent.scopeName}</span>
              </span>
            </div>
          </div>
        )}

        {/* Scope Chaining Visualizer */}
        <section className="rounded-card border border-border bg-card p-3.5 space-y-3 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers3 className="w-3.5 h-3.5 text-accent-fg" />
              <h3 className="text-xs font-semibold text-ink-soft uppercase tracking-wider">
                Chained Environment Scopes (Env.prev)
              </h3>
            </div>
            <span className="text-[11px] text-faint">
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
                  className={`rounded-card border p-3 bg-sunken flex flex-col gap-2 transition-all ${
                    isCurrentScope
                      ? 'ring-2 ring-accent-border border-accent-fg shadow-control'
                      : isInActiveStack
                        ? scope.depth === 0
                          ? 'border-info-border'
                          : scope.depth === 1
                            ? 'border-ok-border'
                            : 'border-tok-char-border'
                        : 'border-border opacity-45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          scope.depth === 0
                            ? 'text-info'
                            : scope.depth === 1
                              ? 'text-ok'
                              : 'text-tok-char-fg'
                        }`}
                      >
                        {scope.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-control bg-card text-muted border border-border">
                        depth {scope.depth}
                      </span>
                      {isCurrentScope && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-control bg-accent-soft text-accent-fg border border-accent-border">
                          active
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-faint">
                      Ln {scope.startLine}–{scope.endLine}
                    </span>
                  </div>

                  {/* prev pointer badge */}
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted px-2 py-1 rounded-control bg-card border border-border">
                    <ArrowUp className="w-3 h-3 text-faint" />
                    <span>prev:</span>
                    <span className={parent ? 'text-accent-fg' : 'text-faint italic'}>
                      {parent ? `${parent.name} (env#${parent.id})` : 'null (root)'}
                    </span>
                  </div>

                  {/* Local entries */}
                  {entries.length === 0 ? (
                    <div className="text-[11px] text-faint italic py-1">
                      {stepMode ? 'No declarations yet at this step' : 'No local declarations'}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {entries.map((entry) => {
                        const isActiveSym = currentEvent?.symbolId === entry.id;
                        return (
                          <div
                            key={entry.id}
                            className={`flex items-center justify-between gap-2 text-xs font-mono px-2 py-1 rounded-control border transition-all ${
                              isActiveSym
                                ? 'bg-accent-soft border-accent-border text-ink'
                                : 'bg-card border-border text-ink'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-faint text-[10px]">#{entry.id}</span>
                              <span className="text-ink font-medium truncate">{entry.lexeme}</span>
                              {entry.shadowedSymbolId && (
                                <span
                                  className="text-[10px] px-1 py-0.2 rounded-control bg-warn-soft text-warn border border-warn-border"
                                  title={`Shadows outer symbol #${entry.shadowedSymbolId}`}
                                >
                                  shadows #{entry.shadowedSymbolId}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-ok shrink-0">{entry.dataType}</span>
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
        <section className="rounded-card border border-border bg-card overflow-hidden shadow-card">
          <div className="px-3.5 py-2.5 border-b border-border flex items-center gap-2">
            <GitCommitHorizontal className="w-3.5 h-3.5 text-accent-fg" />
            <h3 className="text-xs font-semibold text-ink-soft uppercase tracking-wider">
              Symbol Table Entries
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-sunken text-[11px] font-medium text-muted">
                  <th className="py-2 px-3">ID / Ptr</th>
                  <th className="py-2 px-3">Lexeme / Name</th>
                  <th className="py-2 px-3">Token</th>
                  <th className="py-2 px-3">Data Type</th>
                  <th className="py-2 px-3">Scope Level</th>
                  <th className="py-2 px-3 text-right">Declared At</th>
                  <th className="py-2 px-3">References (Lines)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {visibleSymbols.map((sym) => {
                  const isActiveSym = currentEvent?.symbolId === sym.id;
                  return (
                    <tr
                      key={sym.id}
                      className={`transition-colors ${
                        isActiveSym ? 'bg-accent-soft' : 'hover:bg-hover'
                      }`}
                    >
                      <td className="py-2 px-3 text-accent-fg">sym#{sym.id}</td>
                      <td className="py-2 px-3 text-ink font-medium">
                        <div className="flex items-center gap-2">
                          <span>{sym.lexeme}</span>
                          {sym.shadowedSymbolId && (
                            <span className="font-sans text-[10px] px-1.5 py-0.5 rounded-control bg-warn-soft text-warn border border-warn-border">
                              shadows #{sym.shadowedSymbolId}
                            </span>
                          )}
                          {sym.isImplicit && (
                            <span className="font-sans text-[10px] px-1.5 py-0.5 rounded-control bg-sunken text-muted border border-border">
                              implicit
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-ink-soft">{sym.tokenName}</td>
                      <td className="py-2 px-3">
                        <span className="px-1.5 py-0.5 rounded-control bg-ok-soft text-ok border border-ok-border text-[11px]">
                          {sym.dataType}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-info font-sans text-xs">{sym.scopeName}</td>
                      <td className="py-2 px-3 text-right text-muted">Ln {sym.declaredLine}</td>
                      <td className="py-2 px-3 text-muted">
                        {sym.references.length > 0 ? sym.references.join(', ') : '—'}
                      </td>
                    </tr>
                  );
                })}
                {visibleSymbols.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-faint font-sans">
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
