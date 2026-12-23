import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  GitFork,
  ListTree,
  Maximize2,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ScrollText,
  Eye,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { AstNode, DerivationStep, ParseNode, Token } from '../types/compiler';
import { LEFT_RECURSIVE_GRAMMAR, LL1_GRAMMAR } from '../compiler/presets';

interface SyntaxViewProps {
  parseTree: ParseNode | null;
  ast: AstNode | null;
  derivation: DerivationStep[];
  tokens: Token[];
  onHighlightRange: (range: { start: number; end: number } | null) => void;
  stepMode: boolean;
  onToggleStepMode: (enabled: boolean) => void;
  activeStep: number;
  onChangeStep: (step: number) => void;
}

type TreeMode = 'cst' | 'ast';
type SubTab = 'tree' | 'derivation' | 'grammar';

interface LayoutNode {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'nonterminal' | 'terminal' | 'epsilon' | 'program' | 'block' | 'decl' | 'stmt' | 'op' | 'leaf';
  rule?: string;
  isError?: boolean;
  tokenStart?: number;
  tokenEnd?: number;
  x: number;
  y: number;
  width: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  children: LayoutNode[];
}

const LEVEL_HEIGHT = 74;
const NODE_GAP_X = 18;
const NODE_HEIGHT = 32;

function estimateWidth(label: string, sublabel?: string): number {
  const maxLen = Math.max(label.length, sublabel ? sublabel.length : 0);
  return Math.max(46, Math.min(148, maxLen * 8 + 22));
}

function layoutTree(
  raw: ParseNode | AstNode,
  collapsed: Set<string>,
  depth = 0,
): { node: LayoutNode; totalWidth: number } {
  const isCollapsed = collapsed.has(raw.id);
  const sublabel = 'sublabel' in raw ? raw.sublabel : undefined;
  const isError = 'isError' in raw ? raw.isError : false;
  const width = estimateWidth(raw.label, sublabel);

  const rawChildren = raw.children ?? [];
  if (rawChildren.length === 0 || isCollapsed) {
    return {
      node: {
        id: raw.id,
        label: raw.label,
        sublabel,
        kind: raw.kind,
        rule: raw.rule,
        isError,
        tokenStart: raw.tokenStart,
        tokenEnd: raw.tokenEnd,
        x: 0,
        y: depth * LEVEL_HEIGHT + 36,
        width,
        hasChildren: rawChildren.length > 0,
        isCollapsed,
        children: [],
      },
      totalWidth: width,
    };
  }

  const childLayouts = rawChildren.map((c) => layoutTree(c, collapsed, depth + 1));
  const childrenWidth =
    childLayouts.reduce((sum, c) => sum + c.totalWidth, 0) +
    NODE_GAP_X * (childLayouts.length - 1);

  const totalWidth = Math.max(width, childrenWidth);
  let cursorX = (totalWidth - childrenWidth) / 2;

  const shiftSubtree = (ln: LayoutNode, dx: number) => {
    ln.x += dx;
    for (const ch of ln.children) shiftSubtree(ch, dx);
  };

  for (const cl of childLayouts) {
    shiftSubtree(cl.node, cursorX);
    cursorX += cl.totalWidth + NODE_GAP_X;
  }

  const firstChild = childLayouts[0].node;
  const lastChild = childLayouts[childLayouts.length - 1].node;
  const centerX = (firstChild.x + lastChild.x) / 2;

  return {
    node: {
      id: raw.id,
      label: raw.label,
      sublabel,
      kind: raw.kind,
      rule: raw.rule,
      isError,
      tokenStart: raw.tokenStart,
      tokenEnd: raw.tokenEnd,
      x: centerX,
      y: depth * LEVEL_HEIGHT + 36,
      width,
      hasChildren: true,
      isCollapsed: false,
      children: childLayouts.map((c) => c.node),
    },
    totalWidth,
  };
}

function collectPreOrderIds(raw: ParseNode | AstNode | null): string[] {
  if (!raw) return [];
  const ids: string[] = [];
  const visit = (node: ParseNode | AstNode) => {
    ids.push(node.id);
    for (const ch of node.children ?? []) {
      visit(ch);
    }
  };
  visit(raw);
  return ids;
}

function filterTreeByIds<T extends ParseNode | AstNode>(node: T, allowedIds: Set<string>): T | null {
  if (!allowedIds.has(node.id)) return null;
  const nextChildren = (node.children ?? [])
    .map((ch) => filterTreeByIds(ch as T, allowedIds))
    .filter((ch): ch is T => ch !== null);
  return { ...node, children: nextChildren };
}

function collectNodesAndEdges(root: LayoutNode) {
  const nodes: LayoutNode[] = [];
  const edges: { from: LayoutNode; to: LayoutNode }[] = [];

  const visit = (n: LayoutNode) => {
    nodes.push(n);
    for (const c of n.children) {
      edges.push({ from: n, to: c });
      visit(c);
    }
  };
  visit(root);
  return { nodes, edges };
}

export function SyntaxView({
  parseTree,
  ast,
  derivation,
  tokens,
  onHighlightRange,
  stepMode,
  onToggleStepMode,
  activeStep,
  onChangeStep,
}: SyntaxViewProps) {
  const [treeMode, setTreeMode] = useState<TreeMode>('cst');
  const [subTab, setSubTab] = useState<SubTab>('tree');
  const [grammarMode, setGrammarMode] = useState<'ll1' | 'leftrec'>('ll1');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const activeRoot = treeMode === 'cst' ? parseTree : ast;
  const nodeOrder = useMemo(() => collectPreOrderIds(activeRoot), [activeRoot]);
  const totalTreeSteps = nodeOrder.length;
  const clampedStep = Math.max(0, Math.min(activeStep, Math.max(0, totalTreeSteps - 1)));
  const newestNodeId = stepMode && nodeOrder.length > 0 ? nodeOrder[clampedStep] : null;

  useEffect(() => {
    if (!isPlaying || !stepMode) return;
    if (clampedStep >= totalTreeSteps - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      onChangeStep(clampedStep + 1);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepMode, clampedStep, totalTreeSteps, onChangeStep]);

  const revealedNodeIds = useMemo(() => {
    if (!stepMode || nodeOrder.length === 0) return null;
    return new Set(nodeOrder.slice(0, clampedStep + 1));
  }, [stepMode, nodeOrder, clampedStep]);

  // Pan & Zoom state
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 30, y: 12 });
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Build the tree to display — when stepMode is active, ONLY draw nodes up to the current step!
  const displayedRoot = useMemo(() => {
    if (!activeRoot) return null;
    if (!revealedNodeIds) return activeRoot;
    return filterTreeByIds(activeRoot, revealedNodeIds);
  }, [activeRoot, revealedNodeIds]);

  const { nodes, edges } = useMemo(() => {
    if (!displayedRoot) return { nodes: [], edges: [] };
    const laid = layoutTree(displayedRoot, collapsed);
    const collected = collectNodesAndEdges(laid.node);
    return {
      nodes: collected.nodes,
      edges: collected.edges,
    };
  }, [displayedRoot, collapsed]);

  const newestNode = useMemo(
    () => (newestNodeId ? nodes.find((n) => n.id === newestNodeId) ?? null : null),
    [nodes, newestNodeId],
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );

  const handleSelectNode = (node: LayoutNode) => {
    setSelectedNodeId(node.id);
    if (
      node.tokenStart !== undefined &&
      node.tokenEnd !== undefined &&
      node.tokenEnd > node.tokenStart
    ) {
      const firstTok = tokens[node.tokenStart];
      const lastTok = tokens[node.tokenEnd - 1];
      if (firstTok && lastTok) {
        onHighlightRange({ start: firstTok.startOffset, end: lastTok.endOffset });
        return;
      }
    }
    onHighlightRange(null);
  };

  const toggleCollapse = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const resetView = () => {
    setZoom(0.92);
    setPan({ x: 30, y: 12 });
    setCollapsed(new Set());
  };

  const onMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const onMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!dragRef.current.dragging) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const onMouseUp = () => {
    dragRef.current.dragging = false;
  };

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((z) => Math.max(0.35, Math.min(2.2, z * factor)));
  };

  const getNodeColors = (node: LayoutNode, isSelected: boolean) => {
    if (node.isError) {
      return { fill: 'var(--c-danger-soft)', stroke: 'var(--c-danger)', text: 'var(--c-danger)' };
    }
    if (isSelected) {
      return { fill: 'var(--c-accent)', stroke: 'var(--c-accent-hover)', text: 'var(--c-accent-ink)' };
    }
    if (node.kind === 'epsilon') {
      return { fill: 'var(--c-sunken)', stroke: 'var(--c-border-strong)', text: 'var(--c-muted)' };
    }
    if (node.kind === 'terminal' || node.kind === 'leaf') {
      return { fill: 'var(--c-ok-soft)', stroke: 'var(--c-ok)', text: 'var(--c-ok)' };
    }
    if (node.kind === 'op') {
      return { fill: 'var(--c-info-soft)', stroke: 'var(--c-info)', text: 'var(--c-info)' };
    }
    return { fill: 'var(--c-card)', stroke: 'var(--c-info)', text: 'var(--c-ink)' };
  };

  const derivedSliceText = useMemo(() => {
    if (
      !selectedNode ||
      selectedNode.tokenStart === undefined ||
      selectedNode.tokenEnd === undefined ||
      selectedNode.tokenEnd <= selectedNode.tokenStart
    ) {
      return null;
    }
    return tokens
      .slice(selectedNode.tokenStart, selectedNode.tokenEnd)
      .map((t) => t.lexeme)
      .join(' ');
  }, [selectedNode, tokens]);

  const activeGrammar = grammarMode === 'll1' ? LL1_GRAMMAR : LEFT_RECURSIVE_GRAMMAR;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Sub-header */}
      <div className="shrink-0 px-4 py-2 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-card">
        <div className="flex items-center gap-0.5 bg-sunken border border-border rounded-card p-0.5">
          <button
            onClick={() => setSubTab('tree')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-control text-xs font-medium cursor-pointer transition-colors ${
              subTab === 'tree' ? 'bg-card text-accent-fg shadow-control' : 'text-muted hover:text-ink'
            }`}
          >
            <GitFork className="w-3.5 h-3.5" />
            Tree View
          </button>
          <button
            onClick={() => setSubTab('derivation')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-control text-xs font-medium cursor-pointer transition-colors ${
              subTab === 'derivation' ? 'bg-card text-accent-fg shadow-control' : 'text-muted hover:text-ink'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            Derivation ({derivation.length})
          </button>
          <button
            onClick={() => setSubTab('grammar')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-control text-xs font-medium cursor-pointer transition-colors ${
              subTab === 'grammar' ? 'bg-card text-accent-fg shadow-control' : 'text-muted hover:text-ink'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Grammar Inspector
          </button>
        </div>

        {/* CST / AST toggle & zoom controls */}
        {subTab === 'tree' && (
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-sunken border border-border rounded-card p-0.5 text-xs">
              <button
                onClick={() => {
                  setTreeMode('cst');
                  setSelectedNodeId(null);
                  setCollapsed(new Set());
                }}
                className={`px-2 py-1 rounded-control font-medium cursor-pointer transition-colors border ${
                  treeMode === 'cst' ? 'bg-accent-soft text-accent-fg border-accent-border' : 'text-muted hover:text-ink border-transparent'
                }`}
              >
                Parse Tree (CST)
              </button>
              <button
                onClick={() => {
                  setTreeMode('ast');
                  setSelectedNodeId(null);
                  setCollapsed(new Set());
                }}
                className={`px-2 py-1 rounded-control font-medium cursor-pointer transition-colors border ${
                  treeMode === 'ast' ? 'bg-ok-soft text-ok border-ok-border' : 'text-muted hover:text-ink border-transparent'
                }`}
              >
                AST
              </button>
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
              title="Step through tree derivation node by node"
            >
              <Eye className="w-3.5 h-3.5" />
              Step Tree
            </button>

            <div className="flex items-center gap-0.5 bg-sunken border border-border rounded-control p-0.5">
              <button
                onClick={() => setZoom((z) => Math.max(0.35, z - 0.12))}
                className="p-1 text-muted hover:text-ink cursor-pointer"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono text-muted w-9 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom((z) => Math.min(2.2, z + 0.12))}
                className="p-1 text-muted hover:text-ink cursor-pointer"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={resetView}
                className="p-1 text-muted hover:text-ink cursor-pointer border-l border-border ml-0.5 pl-1.5"
                title="Reset view & expand all"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      {subTab === 'tree' && (
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {/* Step-by-Step Tree Builder Bar */}
          {stepMode && totalTreeSteps > 0 && (
            <div className="shrink-0 px-4 py-2.5 border-b border-accent-border bg-tinted space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                  <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-control bg-card text-accent-fg border border-accent-border">
                    Node {clampedStep + 1}/{totalTreeSteps}
                  </span>
                  {newestNode && (
                    <span className="font-mono text-ok font-semibold">
                      + {newestNode.label}
                    </span>
                  )}
                  {newestNode?.rule && (
                    <span className="font-mono text-[11px] text-info bg-card px-1.5 py-0.5 rounded-control border border-border">
                      {newestNode.rule}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      onChangeStep(0);
                    }}
                    className="p-1 rounded-control bg-card hover:bg-hover border border-border text-ink-soft cursor-pointer"
                    title="Restart tree drawing"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      onChangeStep(Math.max(0, clampedStep - 1));
                    }}
                    disabled={clampedStep === 0}
                    className="p-1 rounded-control bg-card hover:bg-hover border border-border disabled:opacity-40 text-ink-soft cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (clampedStep >= totalTreeSteps - 1) onChangeStep(0);
                      setIsPlaying((p) => !p);
                    }}
                    className="flex items-center gap-1 px-3 py-1 rounded-pill bg-accent hover:bg-accent-hover text-accent-ink text-xs font-semibold cursor-pointer shadow-control"
                  >
                    {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                    {isPlaying ? 'Pause' : 'Draw'}
                  </button>
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      onChangeStep(Math.min(totalTreeSteps - 1, clampedStep + 1));
                    }}
                    disabled={clampedStep >= totalTreeSteps - 1}
                    className="p-1 rounded-control bg-card hover:bg-hover border border-border disabled:opacity-40 text-ink-soft cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, totalTreeSteps - 1)}
                  value={clampedStep}
                  onChange={(e) => {
                    setIsPlaying(false);
                    onChangeStep(Number(e.target.value));
                  }}
                  className="flex-1 accent-accent h-1.5 cursor-pointer"
                />
                <span className="font-mono text-[10px] text-muted shrink-0">
                  {Math.round(((clampedStep + 1) / totalTreeSteps) * 100)}% drawn
                </span>
              </div>
            </div>
          )}

          {/* Selected Node Inspector Strip */}
          {selectedNode && (
            <div className="shrink-0 px-4 py-2 border-b border-border bg-ok-soft flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <ListTree className="w-3.5 h-3.5 text-ok shrink-0" />
                <span className="font-mono font-semibold text-ok">{selectedNode.label}</span>
                {selectedNode.rule && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-control bg-card border border-border text-info">
                    {selectedNode.rule}
                  </span>
                )}
              </div>
              {derivedSliceText && (
                <div className="flex items-center gap-1.5 text-[11px] min-w-0">
                  <span className="text-muted">Derives:</span>
                  <code className="font-mono px-1.5 py-0.5 rounded-control bg-card border border-border text-ok truncate max-w-[280px]">
                    {derivedSliceText}
                  </code>
                </div>
              )}
            </div>
          )}

          {/* SVG Interactive Canvas */}
          <div className="flex-1 overflow-hidden bg-canvas bg-dot-subtle relative">
            {!activeRoot ? (
              <div className="h-full flex items-center justify-center text-sm text-muted">
                Enter valid code to visualize the {treeMode === 'cst' ? 'Parse Tree' : 'AST'}.
              </div>
            ) : (
              <svg
                className="w-full h-full cursor-grab active:cursor-grabbing select-none"
                onMouseDown={onMouseDown}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onMouseLeave={onMouseUp}
                onWheel={onWheel}
              >
                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                  {/* Edges */}
                  {edges.map(({ from, to }) => {
                    const isHighlighted = selectedNodeId === from.id || selectedNodeId === to.id;
                    return (
                      <path
                        key={`${from.id}-${to.id}`}
                        d={`M ${from.x + from.width / 2} ${from.y + NODE_HEIGHT / 2} C ${from.x + from.width / 2} ${(from.y + to.y) / 2}, ${to.x + to.width / 2} ${(from.y + to.y) / 2}, ${to.x + to.width / 2} ${to.y - NODE_HEIGHT / 2}`}
                        fill="none"
                        stroke={isHighlighted ? 'var(--c-accent-fg)' : 'var(--c-faint)'}
                        strokeWidth={isHighlighted ? 2 : 1.25}
                        opacity={isHighlighted ? 1 : 0.75}
                        className="tree-edge-path animate-edge-in"
                      />
                    );
                  })}

                  {/* Nodes */}
                  {nodes.map((node) => {
                    const isNewest = newestNodeId === node.id;
                    const isSelected = selectedNodeId === node.id || isNewest;
                    const colors = getNodeColors(node, isSelected);
                    const centerX = node.x + node.width / 2;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y - NODE_HEIGHT / 2})`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectNode(node);
                        }}
                        className="cursor-pointer tree-node-group"
                      >
                        <rect
                          width={node.width}
                          height={node.sublabel ? NODE_HEIGHT + 10 : NODE_HEIGHT}
                          rx={node.kind === 'terminal' || node.kind === 'leaf' ? 6 : 9}
                          fill={colors.fill}
                          stroke={colors.stroke}
                          strokeWidth={isSelected ? 2 : 1.25}
                          className="tree-node-rect animate-token-pop"
                        />
                        <text
                          x={node.width / 2}
                          y={node.sublabel ? 16 : 20}
                          textAnchor="middle"
                          fill={colors.text}
                          fontSize={11.5}
                          fontWeight={600}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {node.label}
                        </text>
                        {node.sublabel && (
                          <text
                            x={node.width / 2}
                            y={32}
                            textAnchor="middle"
                            fill="var(--c-muted)"
                            fontSize={10}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {node.sublabel}
                          </text>
                        )}
                        {/* Collapse toggle dot */}
                        {node.hasChildren && (
                          <g
                            transform={`translate(${node.width / 2}, ${node.sublabel ? NODE_HEIGHT + 10 : NODE_HEIGHT})`}
                            onClick={(e) => toggleCollapse(node.id, e)}
                          >
                            <circle r={7} fill="var(--c-card)" stroke="var(--c-border-strong)" strokeWidth={1} />
                            <text
                              y={3.5}
                              textAnchor="middle"
                              fill="var(--c-ink-soft)"
                              fontSize={10}
                              fontFamily="monospace"
                            >
                              {node.isCollapsed ? '+' : '−'}
                            </text>
                          </g>
                        )}
                        <title>
                          {node.label}
                          {node.rule ? ` | ${node.rule}` : ''}
                        </title>
                        <text x={centerX - node.x} y={0} opacity={0} />
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}

            {/* Legend */}
            <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-3 px-2.5 py-1.5 rounded-card bg-card border border-border text-[10px] text-muted pointer-events-none shadow-control">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-control bg-card border border-info" />
                Non-terminal
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-control bg-ok-soft border border-ok" />
                Terminal / Leaf
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-control bg-info-soft border border-info" />
                Operator (AST)
              </span>
              <span className="hidden sm:inline text-faint">Drag to pan · Scroll to zoom · Click node to inspect</span>
            </div>
          </div>
        </div>
      )}

      {/* Derivation Trace Log */}
      {subTab === 'derivation' && (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="rounded-card border border-border bg-card overflow-hidden shadow-card">
            <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between">
              <h3 className="text-xs font-semibold text-ink-soft uppercase tracking-wider">
                Leftmost Derivation Trace (LL(1) Predictive Parser)
              </h3>
              <span className="text-[11px] text-faint">{derivation.length} steps</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-sunken text-[11px] font-medium text-muted">
                    <th className="py-2 px-3 w-12">Step</th>
                    <th className="py-2 px-3">Lookahead</th>
                    <th className="py-2 px-3">Production Selected</th>
                    <th className="py-2 px-3">Leftmost Sentential Form</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {derivation.map((d) => (
                    <tr key={d.step} className="hover:bg-hover">
                      <td className="py-1.5 px-3 text-faint">{d.step}</td>
                      <td className="py-1.5 px-3">
                        <span className="px-1.5 py-0.5 rounded-control bg-info-soft text-info border border-info-border text-[11px]">
                          {d.lookahead}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-ok whitespace-nowrap">{d.production}</td>
                      <td className="py-1.5 px-3 text-ink-soft text-[11px]">{d.sententialForm}</td>
                    </tr>
                  ))}
                  {derivation.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-faint font-sans">
                        No derivation steps recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Grammar Inspector Panel */}
      {subTab === 'grammar' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-ink uppercase tracking-wider">
                Context-Free Grammar (Ch. 4.3.3 & 4.3.4)
              </h3>
              <p className="text-[11px] text-muted mt-0.5">
                {grammarMode === 'll1'
                  ? 'Active LL(1)-friendly grammar used by the recursive-descent parser (left recursion eliminated).'
                  : 'Original left-recursive grammar from textbook — causes infinite recursion in top-down parsers.'}
              </p>
            </div>
            <div className="flex items-center bg-sunken border border-border rounded-card p-0.5 text-xs">
              <button
                onClick={() => setGrammarMode('ll1')}
                className={`px-2.5 py-1 rounded-control font-medium cursor-pointer transition-colors border ${
                  grammarMode === 'll1' ? 'bg-ok-soft text-ok border-ok-border' : 'text-muted hover:text-ink border-transparent'
                }`}
              >
                Transformed LL(1)
              </button>
              <button
                onClick={() => setGrammarMode('leftrec')}
                className={`px-2.5 py-1 rounded-control font-medium cursor-pointer transition-colors border ${
                  grammarMode === 'leftrec' ? 'bg-warn-soft text-warn border-warn-border' : 'text-muted hover:text-ink border-transparent'
                }`}
              >
                Original Left-Recursive
              </button>
            </div>
          </div>

          <div className="rounded-card border border-border bg-card divide-y divide-border overflow-hidden shadow-card">
            {activeGrammar.map((rule) => {
              const isHighlighted = selectedNode?.rule?.startsWith(`${rule.lhs} →`);
              return (
                <div
                  key={rule.id}
                  className={`px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs ${
                    isHighlighted ? 'bg-ok-soft' : 'hover:bg-hover'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-faint w-7">{rule.id}</span>
                    <span className="text-info font-semibold w-20">{rule.lhs}</span>
                    <span className="text-faint">→</span>
                    <span className="text-ok">{rule.rhs}</span>
                  </div>
                  {rule.note && (
                    <span className="font-sans text-[11px] text-muted flex items-center gap-1">
                      <ChevronRight className="w-3 h-3 text-faint" />
                      {rule.note}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <ChevronDown className="hidden" />
        </div>
      )}
    </div>
  );
}

