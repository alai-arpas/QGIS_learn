import { ArrowDownRight, ArrowRight, BookOpen, Code2, FolderGit2, Layers, X } from 'lucide-react';
import type {
  ArchitectureLayer,
  C4GraphDiagram,
  DiagramEdge,
  DiagramNode,
} from '../../../docs/types';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatMetricLabel, formatNumber } from '../../utils/i18n';
import {
  getC4TypeLabel,
  getEdgeKindLabel,
  getLayerLabel,
  LAYER_STYLES,
} from '../../utils/layerTheme';

interface DiagramInspectorProps {
  diagram: C4GraphDiagram;
  selectedNode: DiagramNode | null;
  selectedEdge: DiagramEdge | null;
  onClearSelection: () => void;
  onSelectNodeById: (nodeId: string) => void;
  onDrillDown: (diagramId: string) => void;
  onOpenChapter: (chapterId: string) => void;
  onOpenClass: (className: string) => void;
}

export function DiagramInspector({
  diagram,
  selectedNode,
  selectedEdge,
  onClearSelection,
  onSelectNodeById,
  onDrillDown,
  onOpenChapter,
  onOpenClass,
}: DiagramInspectorProps) {
  const { lang, t, content } = useLanguage();
  const { manifest } = content;

  const chapterById = new Map(manifest.chapters.map((c) => [c.id, c]));
  const nodeById = new Map(diagram.nodes.map((n) => [n.id, n]));
  const diagramById = new Map(manifest.diagrams.map((d) => [d.id, d]));

  if (selectedNode) {
    const style = LAYER_STYLES[selectedNode.layer];
    const drillTarget = selectedNode.drill_down_diagram_id
      ? diagramById.get(selectedNode.drill_down_diagram_id)
      : undefined;
    const incomingEdges = diagram.edges.filter((e) => e.target === selectedNode.id);
    const outgoingEdges = diagram.edges.filter((e) => e.source === selectedNode.id);

    return (
      <aside
        aria-label={t.diagrams.inspectorNodeAria}
        className="flex h-full flex-col bg-white border-t lg:border-t-0 lg:border-l border-slate-200 overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span className={`font-medium ${style.tagText}`}>
                {getC4TypeLabel(selectedNode.c4_type, lang)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getLayerLabel(selectedNode.layer, lang)}</span>
            </div>
            <h3 className="mt-1 font-display text-base font-semibold text-slate-900 leading-snug">
              {selectedNode.label}
            </h3>
            {selectedNode.technology && (
              <p className="mt-1 font-mono text-xs text-slate-600">{selectedNode.technology}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClearSelection}
            aria-label={t.diagrams.closeInspectorAria}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 px-5 py-4">
          <p className="text-sm leading-relaxed text-slate-700">{selectedNode.description}</p>

          {drillTarget && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="text-xs font-medium text-emerald-900">
                {t.diagrams.nextLevelExplore(drillTarget.c4_level)}
              </div>
              <p className="mt-1 text-xs text-emerald-800/90 leading-relaxed">
                {drillTarget.title}
              </p>
              <button
                type="button"
                onClick={() => onDrillDown(drillTarget.id)}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1"
              >
                <span>{t.diagrams.openLevel(drillTarget.c4_level)}</span>
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {selectedNode.metrics && Object.keys(selectedNode.metrics).length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-900 mb-2">
                {t.diagrams.codebaseMetrics}
              </h4>
              <dl className="grid grid-cols-2 gap-2">
                {Object.entries(selectedNode.metrics).map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <dt className="text-[11px] text-slate-500">{formatMetricLabel(key, lang)}</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {typeof value === 'number' ? formatNumber(value, lang) : value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {selectedNode.qgis_paths && selectedNode.qgis_paths.length > 0 && (
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-2">
                <FolderGit2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{t.diagrams.qgisPaths}</span>
              </h4>
              <ul className="space-y-1">
                {selectedNode.qgis_paths.map((filePath) => (
                  <li
                    key={filePath}
                    className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 break-all"
                  >
                    {filePath}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {selectedNode.related_classes && selectedNode.related_classes.length > 0 && (
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-2">
                <Code2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{t.diagrams.relatedClasses}</span>
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedNode.related_classes.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => onOpenClass(cls)}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-800 hover:border-emerald-600 hover:text-emerald-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(outgoingEdges.length > 0 || incomingEdges.length > 0) && (
            <div>
              <h4 className="text-xs font-semibold text-slate-900 mb-2">
                {t.diagrams.relationsInDiagram(outgoingEdges.length + incomingEdges.length)}
              </h4>
              <div className="space-y-1.5 text-xs">
                {outgoingEdges.map((edge) => {
                  const targetNode = nodeById.get(edge.target);
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => onSelectNodeById(edge.target)}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 px-2.5 py-2 text-left hover:bg-slate-50 transition-colors"
                    >
                      <span className="min-w-0 truncate text-slate-600">
                        <span className="font-medium text-slate-900">
                          {targetNode?.label ?? edge.target}
                        </span>
                        <span className="mx-1 text-slate-400">·</span>
                        <span>{edge.label}</span>
                      </span>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
                {incomingEdges.map((edge) => {
                  const sourceNode = nodeById.get(edge.source);
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => onSelectNodeById(edge.source)}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 px-2.5 py-2 text-left hover:bg-slate-50 transition-colors"
                    >
                      <span className="min-w-0 truncate text-slate-600">
                        <span className="text-slate-400">{t.diagrams.fromPrefix}</span>
                        <span className="font-medium text-slate-900">
                          {sourceNode?.label ?? edge.source}
                        </span>
                        <span className="mx-1 text-slate-400">·</span>
                        <span>{edge.label}</span>
                      </span>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedNode.chapter_ids && selectedNode.chapter_ids.length > 0 && (
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-2">
                <BookOpen className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{t.diagrams.deepDiveChapters}</span>
              </h4>
              <div className="space-y-1.5">
                {selectedNode.chapter_ids.map((cid) => {
                  const chapter = chapterById.get(cid);
                  if (!chapter) return null;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onOpenChapter(cid)}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/60 px-3 py-2 text-left hover:border-emerald-600 hover:bg-emerald-50/40 transition-colors"
                    >
                      <span className="text-xs font-medium text-slate-800 line-clamp-1">
                        0{chapter.order}. {chapter.title}
                      </span>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-emerald-700 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  if (selectedEdge) {
    const sourceNode = nodeById.get(selectedEdge.source);
    const targetNode = nodeById.get(selectedEdge.target);

    return (
      <aside
        aria-label={t.diagrams.inspectorEdgeAria}
        className="flex h-full flex-col bg-white border-t lg:border-t-0 lg:border-l border-slate-200 overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {t.diagrams.c4RelationPrefix} ·{' '}
              {selectedEdge.kind
                ? getEdgeKindLabel(selectedEdge.kind, lang)
                : t.diagrams.relationFallback}
              {selectedEdge.bidirectional ? ` · ${t.diagrams.bidirectional}` : ''}
            </div>
            <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
              {selectedEdge.label}
            </h3>
            {selectedEdge.technology && (
              <p className="mt-1 font-mono text-xs text-slate-600">{selectedEdge.technology}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClearSelection}
            aria-label={t.diagrams.closeEdgeInspectorAria}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-900">{t.diagrams.origin}</div>
            <button
              type="button"
              onClick={() => onSelectNodeById(selectedEdge.source)}
              className="flex w-full items-center justify-between rounded-md border border-slate-200 px-3 py-2.5 text-left hover:border-emerald-600 hover:bg-slate-50 transition-colors"
            >
              <div>
                <div className="text-sm font-medium text-slate-900">
                  {sourceNode?.label ?? selectedEdge.source}
                </div>
                {sourceNode?.technology && (
                  <div className="font-mono text-xs text-slate-500">{sourceNode.technology}</div>
                )}
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-900">{t.diagrams.destination}</div>
            <button
              type="button"
              onClick={() => onSelectNodeById(selectedEdge.target)}
              className="flex w-full items-center justify-between rounded-md border border-slate-200 px-3 py-2.5 text-left hover:border-emerald-600 hover:bg-slate-50 transition-colors"
            >
              <div>
                <div className="text-sm font-medium text-slate-900">
                  {targetNode?.label ?? selectedEdge.target}
                </div>
                {targetNode?.technology && (
                  <div className="font-mono text-xs text-slate-500">{targetNode.technology}</div>
                )}
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>
    );
  }

  // Default overview inspector
  const activeLayers = Array.from(
    new Set(diagram.nodes.map((n) => n.layer)),
  ) as ArchitectureLayer[];
  const drillableNodes = diagram.nodes.filter((n) => Boolean(n.drill_down_diagram_id));

  return (
    <aside
      aria-label={t.diagrams.inspectorOverviewAria}
      className="flex h-full flex-col bg-white border-t lg:border-t-0 lg:border-l border-slate-200 overflow-y-auto"
    >
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="text-xs text-slate-500">
          {diagram.c4_level} · {diagram.nodes.length} {t.diagrams.nodesLabel} ·{' '}
          {diagram.edges.length} {t.diagrams.relationsLabel}
        </div>
        <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
          {t.diagrams.architecturalInspector}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
          {t.diagrams.inspectorEmptyHint}
        </p>
      </div>

      <div className="space-y-5 px-5 py-4">
        {drillableNodes.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-slate-900 mb-2">
              {t.diagrams.drillableNodesHeading}
            </h4>
            <div className="space-y-1.5">
              {drillableNodes.map((node) => {
                const target = node.drill_down_diagram_id
                  ? diagramById.get(node.drill_down_diagram_id)
                  : undefined;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onSelectNodeById(node.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2 text-left hover:border-emerald-600 hover:bg-emerald-50/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {node.label}
                      </div>
                      {target && (
                        <div className="text-[11px] text-emerald-700 truncate">
                          {t.diagrams.drillDown} → {target.c4_level}
                        </div>
                      )}
                    </div>
                    <ArrowDownRight
                      className="h-3.5 w-3.5 text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-2.5">
            <Layers className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{t.diagrams.layerLegendHeading}</span>
          </h4>
          <ul className="space-y-2">
            {activeLayers.map((layer) => {
              const s = LAYER_STYLES[layer];
              return (
                <li key={layer} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-700">
                    <span
                      className={`h-3 w-3 rounded-sm border ${s.boundaryBg} ${s.boundaryBorder}`}
                      aria-hidden="true"
                    />
                    <span>{getLayerLabel(layer, lang)}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{s.shortLabel}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </aside>
  );
}
