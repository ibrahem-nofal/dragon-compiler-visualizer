import { Activity, BookMarked, BookOpen, CheckCircle2, AlertCircle, Braces, GitFork, Layers, Moon, ScanLine, Sun } from 'lucide-react';
import { PhaseId } from '../types/compiler';

interface TopBarProps {
  activePhase: PhaseId;
  onSelectPhase: (phase: PhaseId) => void;
  errorCount: number;
  warningCount: number;
  parseTimeMs: number;
  stepMode: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const PHASES: { id: PhaseId; label: string; short: string; ch: string; icon: typeof ScanLine }[] = [
  { id: 'lexical', label: 'Lexical Analysis', short: 'Lexer', ch: 'Ch. 2–3', icon: ScanLine },
  { id: 'symbol', label: 'Symbol Table', short: 'Symbols', ch: 'Ch. 2.7', icon: Braces },
  { id: 'syntax', label: 'Syntax & Trees', short: 'Parser', ch: 'Ch. 4', icon: GitFork },
  { id: 'pipeline', label: 'Pipeline Summary', short: 'Pipeline', ch: 'Ch. 1.7', icon: Layers },
  { id: 'reference', label: 'Tokens & Reserved', short: 'Tokens', ch: 'Ref', icon: BookMarked },
];

export function TopBar({
  activePhase,
  onSelectPhase,
  errorCount,
  warningCount,
  parseTimeMs,
  stepMode,
  theme,
  onToggleTheme,
}: TopBarProps) {
  const activeIdx = PHASES.findIndex((p) => p.id === activePhase);

  return (
    <header className="h-14 shrink-0 border-b border-border bg-card px-3 sm:px-4 flex items-center justify-between gap-3">
      {/* Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 rounded-card bg-accent-soft border border-accent-border flex items-center justify-center">
          <BookOpen className="w-4 h-4 text-accent-fg" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm tracking-tight text-ink">DragonLens</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-control bg-sunken text-muted border border-border">
              Ch. 1–4
            </span>
          </div>
          <p className="text-[11px] text-muted hidden sm:block">Compiler Front-End Visualizer</p>
        </div>
      </div>

      {/* Pipeline Progress Bar */}
      <nav className="flex items-center gap-0.5 bg-sunken border border-border rounded-card p-0.5 overflow-x-auto">
        {PHASES.map((phase, idx) => {
          const Icon = phase.icon;
          const isActive = phase.id === activePhase;
          const isCompleted = idx < activeIdx;
          return (
            <div key={phase.id} className="flex items-center">
              <button
                onClick={() => onSelectPhase(phase.id)}
                className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-control text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                  isActive
                    ? 'bg-accent-soft text-accent-fg border-accent-border shadow-control'
                    : isCompleted
                      ? 'text-ink-soft hover:bg-hover border-transparent'
                      : 'text-muted hover:text-ink hover:bg-hover border-transparent'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive
                      ? 'text-accent-fg'
                      : isCompleted
                        ? 'text-ok'
                        : 'text-faint group-hover:text-muted'
                  }`}
                />
                <span className="hidden md:inline">{phase.label}</span>
                <span className="md:hidden">{phase.short}</span>
                <span
                  className={`text-[10px] font-mono hidden xl:inline ${
                    isActive ? 'text-accent-fg' : 'text-faint'
                  }`}
                >
                  {phase.ch}
                </span>
              </button>
              {idx < PHASES.length - 1 && (
                <div
                  className={`w-3 h-px mx-0.5 shrink-0 ${idx < activeIdx ? 'bg-ok' : 'bg-border'}`}
                />
              )}
            </div>
          );
        })}
      </nav>

      {/* Status Pill + Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden lg:flex items-center gap-2 text-xs">
          {stepMode && (
            <span className="flex items-center gap-1.5 px-2 py-1 rounded-control bg-info-soft border border-info-border text-info font-medium">
              <Activity className="w-3 h-3 animate-pulse" />
              Step Mode
            </span>
          )}
          {errorCount > 0 ? (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-control bg-danger-soft border border-danger-border text-danger font-mono">
              <AlertCircle className="w-3.5 h-3.5" />
              {errorCount} {errorCount === 1 ? 'error' : 'errors'}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-control bg-ok-soft border border-ok-border text-ok font-mono">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {warningCount > 0 ? `OK (${warningCount} warn)` : 'Ready'}
            </span>
          )}
          <span className="text-[11px] font-mono text-muted px-1.5">{parseTimeMs}ms</span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={theme === 'dark'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-8 h-8 shrink-0 rounded-control border border-border bg-sunken hover:bg-hover text-muted hover:text-ink flex items-center justify-center transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
