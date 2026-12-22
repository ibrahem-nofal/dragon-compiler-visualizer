import { ArrowUp, Braces, GitCommitHorizontal, Layers3 } from 'lucide-react';
import { ScopeEnv, SymbolEntry } from '../types/compiler';

interface SymbolTableViewProps {
  symbols: SymbolEntry[];
  scopes: ScopeEnv[];
}

export function SymbolTableView({ symbols, scopes }: SymbolTableViewProps) {
  const scopeById = new Map(scopes.map((s) => [s.id, s]));
  const symbolById = new Map(symbols.map((s) => [s.id, s]));

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Sub-header */}
      <div className="shrink-0 px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-[#0b101b]">
        <div className="flex items-center gap-2">
          <Braces className="w-4 h-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">Symbol Table Management</h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/25">
            {symbols.length} entries · {scopes.length} {scopes.length === 1 ? 'scope' : 'scopes'}
          </span>
        </div>
        <span className="text-[11px] text-slate-400 hidden sm:inline">Chained Env Tables (Ch. 2.7)</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Scope Chaining Visualizer */}
        <section className="rounded-xl border border-slate-800/80 bg-[#0d1320] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers3 className="w-3.5 h-3.5 text-emerald-400" />
              <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Chained Environment Scopes (Env.prev)
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">Inner blocks resolve outward via prev pointer</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {scopes.map((scope) => {
              const parent = scope.parentId !== null ? scopeById.get(scope.parentId) : null;
              const entries = scope.entryIds
                .map((id) => symbolById.get(id))
                .filter((e): e is SymbolEntry => Boolean(e));

              return (
                <div
                  key={scope.id}
                  className={`rounded-xl border p-3 bg-slate-900/70 flex flex-col gap-2 ${
                    scope.depth === 0
                      ? 'border-blue-500/35'
                      : scope.depth === 1
                        ? 'border-emerald-500/35'
                        : 'border-cyan-500/35'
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
                    <div className="text-[11px] text-slate-500 italic py-1">No local declarations</div>
                  ) : (
                    <div className="space-y-1">
                      {entries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 text-xs font-mono px-2 py-1 rounded bg-slate-800/50 border border-slate-700/40"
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
                      ))}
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
                  <th className="py-2 px-3">Token</th>
                  <th className="py-2 px-3">Data Type</th>
                  <th className="py-2 px-3">Scope Level</th>
                  <th className="py-2 px-3 text-right">Declared At</th>
                  <th className="py-2 px-3">References (Lines)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 font-mono">
                {symbols.map((sym) => (
                  <tr key={sym.id} className="hover:bg-slate-800/40 transition-colors">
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
                    <td className="py-2 px-3 text-slate-300">{sym.tokenName}</td>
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
                ))}
                {symbols.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 font-sans">
                      No identifiers found in the source code.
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

