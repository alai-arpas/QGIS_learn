import { ArrowUp, ChevronRight, Layers } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { getDiagramShortLabel } from '../../data/content';
import { buildDiagramBreadcrumb } from '../../utils/c4Layout';
import { C4GraphViewer } from './C4GraphViewer';
import { SequenceStepperViewer } from './SequenceStepperViewer';

interface DiagramWorkspaceProps {
  activeDiagramId: string;
  highlightedNodeId?: string | null;
  onSelectDiagram: (diagramId: string, nodeId?: string | null) => void;
  onOpenChapter: (chapterId: string) => void;
  onOpenClass: (className: string) => void;
}

export function DiagramWorkspace({
  activeDiagramId,
  highlightedNodeId,
  onSelectDiagram,
  onOpenChapter,
  onOpenClass,
}: DiagramWorkspaceProps) {
  const { lang, t, content } = useLanguage();
  const { allDiagramsById, manifest } = content;

  const diagram = allDiagramsById[activeDiagramId] ?? allDiagramsById['c4-l1-context'];
  const breadcrumbs = buildDiagramBreadcrumb(diagram.id, manifest.diagrams);
  const currentRegistryEntry = manifest.diagrams.find((d) => d.id === diagram.id);
  const parentDiagramId = currentRegistryEntry?.parent_diagram_id ?? null;

  const overviewDiagrams = manifest.diagrams.filter(
    (d) => d.c4_level === 'L1-Context' || d.c4_level === 'L2-Container',
  );
  const componentDiagrams = manifest.diagrams.filter(
    (d) => d.c4_level === 'L3-Component' && d.kind === 'c4-graph',
  );
  const sequenceDiagrams = manifest.diagrams.filter((d) => d.kind === 'sequence-flow');

  return (
    <section className="space-y-5">
      {/* Header + Breadcrumb + Scalable Grouped Selector */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <nav
            aria-label={t.diagrams.breadcrumbAria}
            className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
          >
            {breadcrumbs.map((entry, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <span key={entry.id} className="inline-flex items-center gap-1.5">
                  {index > 0 && (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  )}
                  {isLast ? (
                    <span className="font-semibold text-emerald-800">
                      {getDiagramShortLabel(entry, lang)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectDiagram(entry.id, null)}
                      className="hover:text-slate-900 hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                    >
                      {getDiagramShortLabel(entry, lang)}
                    </button>
                  )}
                </span>
              );
            })}
            <span aria-hidden="true">·</span>
            <span>
              {diagram.kind === 'sequence-flow'
                ? t.diagrams.interactiveSequence
                : t.diagrams.interactiveGraph}
            </span>
          </nav>

          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900">
            {diagram.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">{diagram.subtitle}</p>
        </div>

        {/* Grouped Diagram Selector + Parent Jump */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {parentDiagramId && (
            <button
              type="button"
              onClick={() => onSelectDiagram(parentDiagramId, null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <ArrowUp className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>{t.diagrams.parentLevel}</span>
            </button>
          )}

          <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
            <Layers className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <label htmlFor="diagram-selector" className="sr-only">
              {t.diagrams.selectDiagramAria}
            </label>
            <select
              id="diagram-selector"
              value={diagram.id}
              onChange={(e) => onSelectDiagram(e.target.value, null)}
              className="bg-transparent pr-2 py-0.5 text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer"
            >
              <optgroup label={t.diagrams.groupOverview}>
                {overviewDiagrams.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {getDiagramShortLabel(entry, lang)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t.diagrams.groupComponents}>
                {componentDiagrams.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {getDiagramShortLabel(entry, lang)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t.diagrams.groupSequences}>
                {sequenceDiagrams.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {getDiagramShortLabel(entry, lang)}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>
      </div>

      {/* Viewer */}
      {diagram.kind === 'c4-graph' ? (
        <C4GraphViewer
          diagram={diagram}
          highlightedNodeId={highlightedNodeId}
          onDrillDown={(targetId) => onSelectDiagram(targetId, null)}
          onOpenChapter={onOpenChapter}
          onOpenClass={onOpenClass}
        />
      ) : (
        <SequenceStepperViewer diagram={diagram} onOpenClass={onOpenClass} />
      )}
    </section>
  );
}
