import { ChevronRight } from 'lucide-react';
import { allDiagramsById, manifest } from '../../data/content';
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
  const diagram = allDiagramsById[activeDiagramId] ?? allDiagramsById['c4-l1-context'];
  const breadcrumbs = buildDiagramBreadcrumb(diagram.id, manifest.diagrams);

  return (
    <section className="space-y-5">
      {/* Header + Breadcrumb */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <nav aria-label="Breadcrumb livelli C4" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            {breadcrumbs.map((entry, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <span key={entry.id} className="inline-flex items-center gap-1.5">
                  {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
                  {isLast ? (
                    <span className="font-semibold text-emerald-800">{entry.c4_level}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectDiagram(entry.id, null)}
                      className="hover:text-slate-900 hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                    >
                      {entry.c4_level}
                    </button>
                  )}
                </span>
              );
            })}
            <span aria-hidden="true">·</span>
            <span>
              {diagram.kind === 'sequence-flow' ? 'Sequenza Interattiva' : 'Grafo C4 Interattivo'}
            </span>
          </nav>

          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900">
            {diagram.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">{diagram.subtitle}</p>
        </div>

        {/* Diagram selector strip */}
        <div
          role="tablist"
          aria-label="Seleziona diagramma C4"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {manifest.diagrams.map((entry) => {
            const isSelected = entry.id === diagram.id;
            const shortName =
              entry.id === 'c4-l1-context'
                ? 'L1 Contesto'
                : entry.id === 'c4-l2-containers'
                  ? 'L2 Container'
                  : entry.id === 'c4-l3-core-bridges'
                    ? 'L3 Core & Bridge'
                    : 'L3 Sequenza Avvio';
            return (
              <button
                key={entry.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => onSelectDiagram(entry.id, null)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isSelected
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {shortName}
              </button>
            );
          })}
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
