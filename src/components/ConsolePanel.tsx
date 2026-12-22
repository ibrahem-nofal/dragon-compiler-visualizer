import { AlertCircle, AlertTriangle, CheckCircle2, Terminal } from 'lucide-react';
import { Diagnostic } from '../types/compiler';

interface ConsolePanelProps {
  diagnostics: Diagnostic[];
  onClickDiagnostic?: (line: number) => void;
}

export function ConsolePanel({ diagnostics }: ConsolePanelProps) {
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  return (
    <footer className="h-32 shrink-0 border-t border-slate-800/80 bg-[#080c14] flex flex-col">
      <div className="h-8 shrink-0 px-3 border-b border-slate-800/60 flex items-center justify-between bg-[#0b101b]">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <Terminal className="w-3.5 h-3.5 text-slate-400" />
          <span>Diagnostics Console</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className={errorCount > 0 ? 'text-rose-400' : 'text-slate-500'}>
            {errorCount} {errorCount === 1 ? 'error' : 'errors'}
          </span>
          <span className={warningCount > 0 ? 'text-amber-400' : 'text-slate-500'}>
            {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-1.5 font-mono text-xs">
        {diagnostics.length === 0 ? (
          <div className="h-full flex items-center gap-2 text-emerald-400/90">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Compilation front-end succeeded with 0 lexical errors and 0 syntax errors.</span>
          </div>
        ) : (
          <ul className="space-y-1">
            {diagnostics.map((d) => (
              <li
                key={d.id}
                className={`flex items-start gap-2 px-2 py-1 rounded-md border ${
                  d.severity === 'error'
                    ? 'bg-rose-500/8 border-rose-500/20 text-rose-200'
                    : 'bg-amber-500/8 border-amber-500/20 text-amber-200'
                }`}
              >
                {d.severity === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="uppercase text-[10px] font-semibold tracking-wider px-1.5 py-0.2 rounded bg-slate-900/70 border border-slate-700/60">
                      {d.phase}
                    </span>
                    <span className="text-slate-400">
                      Ln {d.line}, Col {d.column}
                    </span>
                    <span className="font-sans text-[12px]">{d.message}</span>
                  </div>
                  {d.hint && (
                    <p className="font-sans text-[11px] text-slate-400 mt-0.5">Hint: {d.hint}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}

