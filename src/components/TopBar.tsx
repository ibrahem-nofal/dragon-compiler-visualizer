import { Activity, BookMarked, BookOpen, CheckCircle2, AlertCircle, Braces, GitFork, Layers, ScanLine } from 'lucide-react';
import { PhaseId } from '../types/compiler';

interface TopBarProps {
  activePhase: PhaseId;
  onSelectPhase: (phase: PhaseId) => void;
  errorCount: number;
  warningCount: number;
  parseTimeMs: number;
  stepMode: boolean;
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
}: TopBarProps) {
  const activeIdx = PHASES.findIndex((p) => p.id === activePhase);

  return (
    <header className="h-14 shrink-0 border-b border-slate-800/80 bg-[#0b101b]/95 backdrop-blur px-4 flex items-center justify-between gap-4">
      {/* Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500/20 to-blue-500/20 border border-emerald-500/30 flex items-center justify-center">
          <BookOpen className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm tracking-tight text-slate-100">DragonLens</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700/70">
              Ch. 1–4
            </span>
          </div>
          <p className="text-[11px] text-slate-400 hidden sm:block">Compiler Front-End Visualizer</p>
        </div>
      </div>

      {/* Pipeline Progress Bar */}
      <nav className="flex items-center gap-1 bg-slate-900/80 border border-slate-800 rounded-xl p-1 overflow-x-auto">
        {PHASES.map((phase, idx) => {
          const Icon = phase.icon;
          const isActive = phase.id === activePhase;
          const isCompleted = idx < activeIdx;
          return (
            <div key={phase.id} className="flex items-center">
              <button
                onClick={() => onSelectPhase(phase.id)}
                className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-500/20 to-blue-500/20 text-white border border-emerald-500/40 shadow-sm shadow-emerald-950/50'
                    : isCompleted
                      ? 'text-emerald-300/90 hover:bg-slate-800/70 border border-transparent'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive ? 'text-emerald-400' : isCompleted ? 'text-emerald-500' : 'text-slate-500 group-hover:text-slate-300'
                  }`}
                />
                <span className="hidden md:inline">{phase.label}</span>
                <span className="md:hidden">{phase.short}</span>
                <span
                  className={`text-[10px] font-mono hidden xl:inline ${
                    isActive ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {phase.ch}
                </span>
              </button>
              {idx < PHASES.length - 1 && (
                <div
                  className={`w-3 h-px mx-0.5 shrink-0 ${
                    idx < activeIdx ? 'bg-emerald-500/60' : 'bg-slate-800'
                  }`}
                />
              )}
            </div>
          );
        })}
      </nav>

      {/* Status Pill */}
      <div className="hidden lg:flex items-center gap-2 shrink-0 text-xs">
        {stepMode && (
          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-300 font-medium">
            <Activity className="w-3 h-3 animate-pulse" />
            Step Mode
          </span>
        )}
        {errorCount > 0 ? (
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 font-mono">
            <AlertCircle className="w-3.5 h-3.5" />
            {errorCount} {errorCount === 1 ? 'error' : 'errors'}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {warningCount > 0 ? `OK (${warningCount} warn)` : 'Ready'}
          </span>
        )}
        <span className="text-[11px] font-mono text-slate-500 px-1.5">{parseTimeMs}ms</span>
      </div>
    </header>
  );
}

