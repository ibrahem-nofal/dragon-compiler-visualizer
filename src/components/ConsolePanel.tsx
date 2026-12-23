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
    <footer className="h-32 shrink-0 border-t border-border bg-card flex flex-col">
      <div className="h-8 shrink-0 px-3 border-b border-border flex items-center justify-between bg-sunken">
        <div className="flex items-center gap-2 text-xs font-medium text-ink-soft">
          <Terminal className="w-3.5 h-3.5 text-muted" />
          <span>Diagnostics Console</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className={errorCount > 0 ? 'text-danger' : 'text-faint'}>
            {errorCount} {errorCount === 1 ? 'error' : 'errors'}
          </span>
          <span className={warningCount > 0 ? 'text-warn' : 'text-faint'}>
            {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-1.5 font-mono text-xs">
        {diagnostics.length === 0 ? (
          <div className="h-full flex items-center gap-2 text-ok">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Compilation front-end succeeded with 0 lexical errors and 0 syntax errors.</span>
          </div>
        ) : (
          <ul className="space-y-1">
            {diagnostics.map((d) => (
              <li
                key={d.id}
                className={`flex items-start gap-2 px-2 py-1 rounded-control border ${
                  d.severity === 'error'
                    ? 'bg-danger-soft border-danger-border text-danger'
                    : 'bg-warn-soft border-warn-border text-warn'
                }`}
              >
                {d.severity === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-danger mt-0.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-warn mt-0.5 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="uppercase text-[10px] font-semibold tracking-wider px-1.5 py-0.5 rounded-control bg-card border border-border text-ink-soft">
                      {d.phase}
                    </span>
                    <span className="text-muted">
                      Ln {d.line}, Col {d.column}
                    </span>
                    <span className="font-sans text-[12px]">{d.message}</span>
                  </div>
                  {d.hint && (
                    <p className="font-sans text-[11px] text-muted mt-0.5">Hint: {d.hint}</p>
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
