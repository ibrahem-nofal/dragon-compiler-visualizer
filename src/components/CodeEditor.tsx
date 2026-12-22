import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Play,
  RotateCcw,
  StepForward,
  Sparkles,
  FileCode2,
  Square,
} from 'lucide-react';
import { PhaseId, Token } from '../types/compiler';
import { SAMPLE_PRESETS, SamplePreset } from '../compiler/presets';
import { TOKEN_TEXT_COLORS } from '../utils/tokenStyles';

interface CodeEditorProps {
  source: string;
  onChangeSource: (value: string) => void;
  tokens: Token[];
  highlightedRange: { start: number; end: number } | null;
  activePhase: PhaseId;
  onSelectPhase: (phase: PhaseId) => void;
  onRunAll: () => void;
  autoRunning?: boolean;
  runSpeed: number;
  onChangeRunSpeed: (speed: number) => void;
  onStepForward: () => void;
  onReset: () => void;
  onLoadPreset: (preset: SamplePreset) => void;
  currentPresetId: string;
  errorLines: Set<number>;
}

export function CodeEditor({
  source,
  onChangeSource,
  tokens,
  highlightedRange,
  activePhase,
  onSelectPhase,
  onRunAll,
  autoRunning = false,
  runSpeed,
  onChangeRunSpeed,
  onStepForward,
  onReset,
  onLoadPreset,
  currentPresetId,
  errorLines,
}: CodeEditorProps) {
  const [presetOpen, setPresetOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const lineNumRef = useRef<HTMLDivElement>(null);

  const lines = useMemo(() => source.split('\n'), [source]);
  const currentPreset = SAMPLE_PRESETS.find((p) => p.id === currentPresetId);

  const syncScroll = () => {
    if (!textareaRef.current) return;
    const { scrollTop, scrollLeft } = textareaRef.current;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = scrollTop;
      highlightRef.current.scrollLeft = scrollLeft;
    }
    if (lineNumRef.current) {
      lineNumRef.current.scrollTop = scrollTop;
    }
  };

  // Build syntax-highlighted segments + hover-sync highlight
  const renderedCode = useMemo(() => {
    const pieces: React.ReactNode[] = [];
    let cursor = 0;

    // Include comments by scanning gaps between tokens
    const pushGap = (text: string, gapStart: number, keyPrefix: string) => {
      if (!text) return;
      // Split comments cleanly inside the gap
      const regex = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g;
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(text)) !== null) {
        if (m.index > last) {
          const chunk = text.slice(last, m.index);
          pieces.push(<span key={`${keyPrefix}-t-${last}`}>{chunk}</span>);
        }
        pieces.push(
          <span key={`${keyPrefix}-c-${m.index}`} className="text-slate-500 italic">
            {m[0]}
          </span>,
        );
        last = m.index + m[0].length;
      }
      if (last < text.length) {
        const chunk = text.slice(last);
        const isInRange =
          highlightedRange && gapStart + last < highlightedRange.end && gapStart + text.length > highlightedRange.start;
        if (isInRange && highlightedRange) {
          pieces.push(
            <span key={`${keyPrefix}-r`} className="bg-blue-500/25 text-blue-100 rounded-xs">
              {chunk}
            </span>,
          );
        } else {
          pieces.push(<span key={`${keyPrefix}-e`}>{chunk}</span>);
        }
      }
    };

    for (const tok of tokens) {
      if (tok.startOffset > cursor) {
        pushGap(source.slice(cursor, tok.startOffset), cursor, `g-${tok.index}`);
      }
      const isHighlighted =
        highlightedRange !== null &&
        tok.startOffset >= highlightedRange.start &&
        tok.endOffset <= highlightedRange.end;

      const textClass = TOKEN_TEXT_COLORS[tok.category] ?? 'text-slate-200';
      pieces.push(
        <span
          key={`tok-${tok.index}`}
          className={
            isHighlighted
              ? 'bg-emerald-500/35 text-emerald-100 ring-1 ring-emerald-400/70 rounded-xs px-0'
              : textClass
          }
        >
          {source.slice(tok.startOffset, tok.endOffset)}
        </span>,
      );
      cursor = tok.endOffset;
    }

    if (cursor < source.length) {
      pushGap(source.slice(cursor), cursor, 'g-end');
    }
    // Preserve trailing newline height
    if (source.endsWith('\n')) {
      pieces.push(<span key="trail-nl"> </span>);
    }

    return pieces;
  }, [source, tokens, highlightedRange]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = source.slice(0, start) + '    ' + source.slice(end);
      onChangeSource(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  return (
    <section className="flex flex-col h-full bg-[#0b101b] border-r border-slate-800/80 min-w-0">
      {/* Editor Header + Presets */}
      <div className="h-11 shrink-0 px-3 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-[#0d1320]">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-xs font-medium text-slate-200 truncate">source.mini</span>
          <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
            {lines.length} ln · {source.length} ch
          </span>
        </div>

        {/* Preset Selector */}
        <div className="relative">
          <button
            onClick={() => setPresetOpen((o) => !o)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800/80 hover:bg-slate-800 border border-slate-700/70 text-slate-200 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-emerald-400" />
            <span className="truncate max-w-[140px]">
              {currentPreset ? currentPreset.name : 'Sample Presets'}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {presetOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setPresetOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-72 z-30 rounded-xl border border-slate-700/80 bg-[#0f172a] shadow-2xl shadow-black/60 p-1.5">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Dragon Book Examples
                </div>
                {SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => {
                      onLoadPreset(preset);
                      setPresetOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                      preset.id === currentPresetId
                        ? 'bg-emerald-500/15 border border-emerald-500/30'
                        : 'hover:bg-slate-800/80 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100">{preset.name}</span>
                      <span className="text-[10px] font-mono text-sky-400">{preset.chapter}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{preset.description}</p>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Code Area */}
      <div className="relative flex-1 flex overflow-hidden font-mono text-[13px] leading-6">
        {/* Line Numbers */}
        <div
          ref={lineNumRef}
          aria-hidden="true"
          className="w-11 shrink-0 py-3 pr-2.5 text-right select-none overflow-hidden bg-[#0a0f1a] border-r border-slate-800/60 text-slate-600"
        >
          {lines.map((_, i) => {
            const hasErr = errorLines.has(i + 1);
            return (
              <div
                key={i}
                className={`leading-6 ${hasErr ? 'text-rose-400 font-semibold' : ''}`}
              >
                {i + 1}
              </div>
            );
          })}
        </div>

        {/* Highlight Overlay + Transparent Textarea */}
        <div className="relative flex-1 overflow-hidden">
          <pre
            ref={highlightRef}
            aria-hidden="true"
            className="absolute inset-0 p-3 m-0 overflow-hidden whitespace-pre pointer-events-none font-mono text-[13px] leading-6 text-slate-200"
          >
            {renderedCode}
          </pre>
          <textarea
            ref={textareaRef}
            value={source}
            onChange={(e) => onChangeSource(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            className="absolute inset-0 w-full h-full p-3 m-0 bg-transparent text-transparent caret-emerald-400 resize-none outline-none overflow-auto whitespace-pre font-mono text-[13px] leading-6 selection:bg-blue-500/30"
          />
        </div>
      </div>

      {/* Control Bar: Compile / Step-Through */}
      <div className="shrink-0 p-2.5 border-t border-slate-800/80 bg-[#0d1320] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onRunAll}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-sm ${
              autoRunning
                ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-950/60'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-950/60'
            }`}
            title={autoRunning ? 'Stop automatic run' : 'Walk through all phases step by step until Pipeline Summary'}
          >
            {autoRunning ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {autoRunning ? 'Stop' : 'Run All'}
          </button>
          <button
            onClick={onStepForward}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/35 text-blue-200 transition-colors cursor-pointer"
            title="Advance to next compiler step or phase"
          >
            <StepForward className="w-3.5 h-3.5" />
            Step
          </button>
          <button
            onClick={onReset}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 text-slate-300 transition-colors cursor-pointer"
            title="Reset simulator state"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          {/* Run Speed Control */}
          <select
            value={runSpeed}
            onChange={(e) => onChangeRunSpeed(Number(e.target.value))}
            aria-label="Run speed"
            title="Simulation speed"
            className="px-2 py-1.5 rounded-lg text-xs font-mono bg-slate-900 border border-slate-700/80 text-emerald-300 outline-none focus:border-emerald-500/60 cursor-pointer"
          >
            <option value={0.25}>0.25×</option>
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={4}>4×</option>
          </select>
        </div>

        {/* Phase Selector */}
        <select
          value={activePhase}
          onChange={(e) => onSelectPhase(e.target.value as PhaseId)}
          aria-label="Active compiler phase"
          className="px-2 py-1.5 rounded-lg text-xs bg-slate-900 border border-slate-700/80 text-slate-200 outline-none focus:border-emerald-500/60 cursor-pointer"
        >
          <option value="lexical">1. Lexical Analysis</option>
          <option value="symbol">2. Symbol Table</option>
          <option value="syntax">3. Syntax & Trees</option>
          <option value="pipeline">4. Pipeline Summary</option>
          <option value="reference">5. Tokens & Reserved</option>
        </select>
      </div>
    </section>
  );
}

