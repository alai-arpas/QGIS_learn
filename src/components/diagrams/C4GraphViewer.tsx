import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { Maximize2 } from 'lucide-react';
import type { C4GraphDiagram } from '../../../docs/types';
import { useLanguage } from '../../contexts/LanguageContext';
import { computeC4GraphLayout } from '../../utils/c4Layout';
import { LAYER_STYLES } from '../../utils/layerTheme';
import { C4Edge } from './C4Edge';
import { C4BoundaryNode, C4ElementNode } from './C4Nodes';
import { DiagramInspector } from './DiagramInspector';

interface C4GraphViewerProps {
  diagram: C4GraphDiagram;
  highlightedNodeId?: string | null;
  onDrillDown: (diagramId: string) => void;
  onOpenChapter: (chapterId: string) => void;
  onOpenClass: (className: string) => void;
}

const nodeTypes = {
  c4Boundary: C4BoundaryNode,
  c4Node: C4ElementNode,
};

const edgeTypes = {
  c4Edge: C4Edge,
};

function C4GraphCanvasInner({
  diagram,
  highlightedNodeId,
  onDrillDown,
  onOpenChapter,
  onOpenClass,
}: C4GraphViewerProps) {
  const { t } = useLanguage();
  const [activeView, setActiveView] = useState<string>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    highlightedNodeId ?? null,
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showAllEdgeLabels, setShowAllEdgeLabels] = useState<boolean>(
    diagram.edges.length <= 12,
  );
  const { fitView } = useReactFlow();

  // Reset view and selection when switching diagrams
  useEffect(() => {
    setActiveView('all');
    setSelectedNodeId(highlightedNodeId ?? null);
    setSelectedEdgeId(null);
    setShowAllEdgeLabels(diagram.edges.length <= 12);
  }, [diagram.id, diagram.edges.length, highlightedNodeId]);

  const layout = useMemo(
    () => computeC4GraphLayout(diagram, activeView),
    [diagram, activeView],
  );

  // Clear selection if filtered out
  useEffect(() => {
    if (selectedNodeId && !layout.nodes.some((n) => n.node.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
    if (selectedEdgeId && !layout.edges.some((e) => e.id === selectedEdgeId)) {
      setSelectedEdgeId(null);
    }
  }, [layout, selectedNodeId, selectedEdgeId]);

  // Auto fit view whenever diagram or view filter changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fitView({ padding: 0.14, duration: 220 });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [diagram.id, activeView, fitView]);

  const handleFitToView = useCallback(() => {
    fitView({ padding: 0.14, duration: 240 });
  }, [fitView]);

  const flowNodes: Node[] = useMemo(() => {
    const boundaryNodes: Node[] = layout.boundaries.map(({ boundary, rect }) => ({
      id: boundary.id,
      type: 'c4Boundary',
      position: { x: rect.x, y: rect.y },
      style: { width: rect.width, height: rect.height },
      data: { boundary },
      selectable: false,
      draggable: false,
      zIndex: 0,
    }));

    const elementNodes: Node[] = layout.nodes.map(({ node, relativePosition, absoluteRect }) => ({
      id: node.id,
      type: 'c4Node',
      parentId: node.boundary_id,
      extent: node.boundary_id ? 'parent' : undefined,
      position: node.boundary_id
        ? relativePosition
        : { x: absoluteRect.x, y: absoluteRect.y },
      style: { width: absoluteRect.width, height: absoluteRect.height },
      data: {
        node,
        isSelected: selectedNodeId === node.id,
        onDrillDown,
      },
      draggable: false,
      zIndex: 10,
    }));

    return [...boundaryNodes, ...elementNodes];
  }, [layout, selectedNodeId, onDrillDown]);

  const flowEdges: Edge[] = useMemo(() => {
    return layout.edges.map((edge) => {
      const isSelected = selectedEdgeId === edge.id;
      const isConnectedToSelectedNode =
        selectedNodeId !== null &&
        (edge.source === selectedNodeId || edge.target === selectedNodeId);
      const isHighlighted = isSelected || isConnectedToSelectedNode;
      const isDimmed =
        (selectedNodeId !== null && !isConnectedToSelectedNode) ||
        (selectedEdgeId !== null && !isSelected);

      const strokeColor = isSelected
        ? '#0f766e'
        : isConnectedToSelectedNode
          ? '#15803d'
          : '#64748b';

      const shouldShowLabel =
        showAllEdgeLabels || layout.edges.length <= 10 || isHighlighted;

      const labelPos = layout.edgeLabels[edge.id];

      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'c4Edge',
        ariaLabel: t.diagrams.edgeAria(edge.source, edge.target, edge.label),
        animated: isHighlighted,
        data: {
          labelText: edge.label,
          showLabel: shouldShowLabel,
          labelX: labelPos?.x,
          labelY: labelPos?.y,
          isHighlighted,
          isDimmed,
          onSelectEdge: (clickedEdgeId: string) => {
            setSelectedEdgeId(clickedEdgeId);
            setSelectedNodeId(null);
          },
        },
        style: {
          stroke: strokeColor,
          strokeWidth: isHighlighted ? 2.2 : 1.4,
          opacity: isDimmed ? 0.22 : 0.85,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: strokeColor,
          width: 16,
          height: 16,
        },
        markerStart: edge.bidirectional
          ? {
              type: MarkerType.ArrowClosed,
              color: strokeColor,
              width: 16,
              height: 16,
            }
          : undefined,
      };
    });
  }, [layout.edges, layout.edgeLabels, selectedEdgeId, selectedNodeId, showAllEdgeLabels, t]);

  const selectedNode = useMemo(
    () => diagram.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [diagram.nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => diagram.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [diagram.edges, selectedEdgeId],
  );

  const activeViewMeta = diagram.available_views?.find((v) => v.id === activeView);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Toolbar: View filters + Edge labels toggle + Fit to View */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {diagram.available_views && diagram.available_views.length > 0 && (
            <div
              role="group"
              aria-label={t.diagrams.viewFilterAria}
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1"
            >
              {diagram.available_views.map((view) => {
                const isActive = activeView === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveView(view.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {view.label}
                  </button>
                );
              })}
            </div>
          )}
          {activeViewMeta && (
            <span className="hidden 2xl:inline text-xs text-slate-500">
              {activeViewMeta.description}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {layout.nodes.length} {t.diagrams.nodesLabel} · {layout.edges.length}{' '}
            {t.diagrams.edgesLabel}
          </span>
          {layout.edges.length > 10 && (
            <button
              type="button"
              aria-pressed={showAllEdgeLabels}
              onClick={() => setShowAllEdgeLabels((prev) => !prev)}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                showAllEdgeLabels
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {showAllEdgeLabels ? t.diagrams.hideLabels : t.diagrams.showLabels}
            </button>
          )}
          <button
            type="button"
            onClick={handleFitToView}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.diagrams.fitToView}</span>
          </button>
        </div>
      </div>

      {/* Main split: React Flow stage + Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div
          className="relative h-[560px] lg:h-[640px] w-full bg-slate-50/50"
          data-testid="c4-graph-canvas"
        >
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodeClick={(_, node) => {
              if (node.type === 'c4Node') {
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
              }
            }}
            onNodeDoubleClick={(_, node) => {
              if (node.type === 'c4Node') {
                const raw = diagram.nodes.find((n) => n.id === node.id);
                if (raw?.drill_down_diagram_id) {
                  onDrillDown(raw.drill_down_diagram_id);
                }
              }
            }}
            onEdgeClick={(_, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            fitView
            fitViewOptions={{ padding: 0.14 }}
            minZoom={0.28}
            maxZoom={1.75}
            nodesDraggable={false}
            nodesConnectable={false}
          >
            <Background color="#cbd5e1" gap={20} size={1} />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              style={{ width: 152, height: 100 }}
              nodeColor={(node) => {
                if (node.type === 'c4Boundary') return 'rgba(203, 213, 225, 0.35)';
                const raw = diagram.nodes.find((n) => n.id === node.id);
                return raw ? LAYER_STYLES[raw.layer].accentHex : '#64748b';
              }}
              maskColor="rgba(15, 23, 42, 0.08)"
              className="!border !border-slate-200 !rounded-lg !bg-white/95"
            />
          </ReactFlow>
        </div>

        <div className="lg:h-[640px]">
          <DiagramInspector
            diagram={diagram}
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            onClearSelection={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            onSelectNodeById={(id) => {
              setSelectedNodeId(id);
              setSelectedEdgeId(null);
            }}
            onDrillDown={onDrillDown}
            onOpenChapter={onOpenChapter}
            onOpenClass={onOpenClass}
          />
        </div>
      </div>
    </div>
  );
}

export function C4GraphViewer(props: C4GraphViewerProps) {
  return (
    <ReactFlowProvider>
      <C4GraphCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
