import { useEffect, useMemo, useState } from 'react';
import { compileSource } from './compiler';
import { SAMPLE_PRESETS, SamplePreset } from './compiler/presets';
import { AstNode, ParseNode, PhaseId, Token } from './types/compiler';
import { TopBar } from './components/TopBar';
import { CodeEditor } from './components/CodeEditor';
import { LexicalView } from './components/LexicalView';
import { SymbolTableView } from './components/SymbolTableView';
import { SyntaxView } from './components/SyntaxView';
import { PipelineSummaryView } from './components/PipelineSummaryView';
import { LanguageReferenceView } from './components/LanguageReferenceView';
import { ConsolePanel } from './components/ConsolePanel';

const PHASE_ORDER: PhaseId[] = ['lexical', 'symbol', 'syntax', 'pipeline'];

type Theme = 'light' | 'dark';

function getInitialTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function countTreeNodes(node: ParseNode | AstNode | null): number {
  if (!node) return 0;
  let total = 1;
  for (const ch of node.children ?? []) {
    total += countTreeNodes(ch);
  }
  return total;
}

export default function App() {
  const defaultPreset = SAMPLE_PRESETS[0];
  const [source, setSource] = useState(defaultPreset.code);
  const [currentPresetId, setCurrentPresetId] = useState(defaultPreset.id);
  const [activePhase, setActivePhase] = useState<PhaseId>('lexical');
  const [hoveredToken, setHoveredToken] = useState<Token | null>(null);
  const [syntaxHighlightRange, setSyntaxHighlightRange] = useState<{ start: number; end: number } | null>(null);
  const [stepMode, setStepMode] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [runSpeed, setRunSpeed] = useState(1);
  const [activeLexStep, setActiveLexStep] = useState(0);
  const [activeSymbolStep, setActiveSymbolStep] = useState(0);
  const [activeSyntaxStep, setActiveSyntaxStep] = useState(0);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  }, [theme]);

  const handleToggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      window.localStorage.setItem('dragonlens-theme', next);
    } catch {
      // Storage may be unavailable; the toggle still works for this session.
    }
  };

  const result = useMemo(() => compileSource(source), [source]);
  const totalParseTreeNodes = useMemo(() => countTreeNodes(result.parseTree), [result.parseTree]);

  // Automatic full-pipeline runner: walks through every Lexer step -> every Block/Symbol event -> every Parse Tree node -> Pipeline Summary
  useEffect(() => {
    if (!autoRunning) return;

    let baseDelayMs = 320;
    if (activePhase === 'symbol') baseDelayMs = 500;
    if (activePhase === 'syntax') baseDelayMs = 320;
    const delayMs = Math.max(40, Math.round(baseDelayMs / runSpeed));

    const timer = window.setTimeout(() => {
      if (activePhase === 'lexical') {
        if (activeLexStep < result.lexSteps.length - 1) {
          setActiveLexStep((s) => s + 1);
        } else {
          setActivePhase('symbol');
          setActiveSymbolStep(0);
        }
        return;
      }

      if (activePhase === 'symbol') {
        if (activeSymbolStep < result.symbolEvents.length - 1) {
          setActiveSymbolStep((s) => s + 1);
        } else {
          setActivePhase('syntax');
          setActiveSyntaxStep(0);
        }
        return;
      }

      if (activePhase === 'syntax') {
        if (activeSyntaxStep < totalParseTreeNodes - 1) {
          setActiveSyntaxStep((s) => s + 1);
        } else {
          setActivePhase('pipeline');
          setAutoRunning(false);
          setStepMode(false);
        }
        return;
      }

      setAutoRunning(false);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    autoRunning,
    runSpeed,
    activePhase,
    activeLexStep,
    activeSymbolStep,
    activeSyntaxStep,
    result.lexSteps.length,
    result.symbolEvents.length,
    totalParseTreeNodes,
  ]);

  const errorLines = useMemo(() => {
    const s = new Set<number>();
    for (const d of result.diagnostics) {
      if (d.severity === 'error') s.add(d.line);
    }
    return s;
  }, [result.diagnostics]);

  // Combined editor highlight range (token hover or syntax tree node click or step scanner)
  const highlightedRange = useMemo(() => {
    if (hoveredToken) {
      return { start: hoveredToken.startOffset, end: hoveredToken.endOffset };
    }
    if (syntaxHighlightRange) {
      return syntaxHighlightRange;
    }
    if (stepMode && activePhase === 'lexical' && result.lexSteps[activeLexStep]) {
      const st = result.lexSteps[activeLexStep];
      return { start: st.lexemeBegin, end: st.forward };
    }
    return null;
  }, [hoveredToken, syntaxHighlightRange, stepMode, activePhase, activeLexStep, result.lexSteps]);

  const handleLoadPreset = (preset: SamplePreset) => {
    setSource(preset.code);
    setCurrentPresetId(preset.id);
    setHoveredToken(null);
    setSyntaxHighlightRange(null);
    setActiveLexStep(0);
    setActiveSymbolStep(0);
    setActiveSyntaxStep(0);
  };

  const handleChangeSource = (value: string) => {
    setSource(value);
    setCurrentPresetId('');
    setHoveredToken(null);
    setSyntaxHighlightRange(null);
    setActiveLexStep(0);
    setActiveSymbolStep(0);
    setActiveSyntaxStep(0);
  };

  const handleRunAll = () => {
    if (autoRunning) {
      setAutoRunning(false);
      return;
    }
    setStepMode(true);
    setActiveLexStep(0);
    setActiveSymbolStep(0);
    setActiveSyntaxStep(0);
    setSyntaxHighlightRange(null);
    setHoveredToken(null);
    setActivePhase('lexical');
    setAutoRunning(true);
  };

  const handleStepForward = () => {
    setAutoRunning(false);
    if (!stepMode) {
      setStepMode(true);
      setActiveLexStep(0);
      setActiveSymbolStep(0);
      setActiveSyntaxStep(0);
      return;
    }

    if (activePhase === 'lexical') {
      if (activeLexStep < result.lexSteps.length - 1) {
        setActiveLexStep((s) => s + 1);
      } else {
        setActivePhase('symbol');
        setActiveSymbolStep(0);
      }
      return;
    }

    if (activePhase === 'symbol') {
      if (activeSymbolStep < result.symbolEvents.length - 1) {
        setActiveSymbolStep((s) => s + 1);
      } else {
        setActivePhase('syntax');
        setActiveSyntaxStep(0);
      }
      return;
    }

    if (activePhase === 'syntax') {
      if (activeSyntaxStep < totalParseTreeNodes - 1) {
        setActiveSyntaxStep((s) => s + 1);
      } else {
        setActivePhase('pipeline');
        setStepMode(false);
      }
      return;
    }

    const idx = PHASE_ORDER.indexOf(activePhase);
    const nextIdx = (idx + 1) % PHASE_ORDER.length;
    setActivePhase(PHASE_ORDER[nextIdx]);
    setSyntaxHighlightRange(null);
    setHoveredToken(null);
  };

  const handleReset = () => {
    setAutoRunning(false);
    setActivePhase('lexical');
    setStepMode(false);
    setActiveLexStep(0);
    setActiveSymbolStep(0);
    setActiveSyntaxStep(0);
    setHoveredToken(null);
    setSyntaxHighlightRange(null);
  };

  const handleSelectPhase = (phase: PhaseId) => {
    setAutoRunning(false);
    setActivePhase(phase);
    setSyntaxHighlightRange(null);
    setHoveredToken(null);
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-canvas text-ink font-sans">
      {/* Top Pipeline Bar */}
      <TopBar
        activePhase={activePhase}
        onSelectPhase={handleSelectPhase}
        errorCount={result.stats.errorCount}
        warningCount={result.stats.warningCount}
        parseTimeMs={result.stats.parseTimeMs}
        stepMode={stepMode}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      {/* Split-Pane Main Workspace */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Panel: Code Editor */}
        <div className="lg:col-span-4 xl:col-span-4 min-h-[260px] lg:min-h-0 h-full overflow-hidden">
          <CodeEditor
            source={source}
            onChangeSource={handleChangeSource}
            tokens={result.tokens}
            highlightedRange={highlightedRange}
            activePhase={activePhase}
            onSelectPhase={handleSelectPhase}
            onRunAll={handleRunAll}
            autoRunning={autoRunning}
            runSpeed={runSpeed}
            onChangeRunSpeed={setRunSpeed}
            onStepForward={handleStepForward}
            onReset={handleReset}
            onLoadPreset={handleLoadPreset}
            currentPresetId={currentPresetId}
            errorLines={errorLines}
          />
        </div>

        {/* Right Panel: Visualization Stage */}
        <section
          key={activePhase}
          className="lg:col-span-8 xl:col-span-8 min-h-0 h-full overflow-hidden bg-canvas animate-phase-enter"
        >
          {activePhase === 'lexical' && (
            <LexicalView
              source={source}
              tokens={result.tokens}
              lexSteps={result.lexSteps}
              hoveredTokenIndex={hoveredToken?.index ?? null}
              onHoverToken={setHoveredToken}
              stepMode={stepMode}
              onToggleStepMode={(enabled) => {
                setStepMode(enabled);
                setActiveLexStep(0);
              }}
              activeLexStep={activeLexStep}
              onChangeLexStep={setActiveLexStep}
            />
          )}
          {activePhase === 'symbol' && (
            <SymbolTableView
              symbols={result.symbols}
              scopes={result.scopes}
              symbolEvents={result.symbolEvents}
              stepMode={stepMode}
              onToggleStepMode={(enabled) => {
                setStepMode(enabled);
                setActiveSymbolStep(0);
              }}
              activeStep={activeSymbolStep}
              onChangeStep={setActiveSymbolStep}
            />
          )}
          {activePhase === 'syntax' && (
            <SyntaxView
              parseTree={result.parseTree}
              ast={result.ast}
              derivation={result.derivation}
              tokens={result.tokens}
              onHighlightRange={setSyntaxHighlightRange}
              stepMode={stepMode}
              onToggleStepMode={(enabled) => {
                setStepMode(enabled);
                setActiveSyntaxStep(0);
              }}
              activeStep={activeSyntaxStep}
              onChangeStep={setActiveSyntaxStep}
            />
          )}
          {activePhase === 'pipeline' && (
            <PipelineSummaryView result={result} onJumpToPhase={handleSelectPhase} />
          )}
          {activePhase === 'reference' && (
            <LanguageReferenceView tokens={result.tokens} />
          )}
        </section>
      </main>

      {/* Bottom Diagnostics Console */}
      <ConsolePanel diagnostics={result.diagnostics} />
    </div>
  );
}

