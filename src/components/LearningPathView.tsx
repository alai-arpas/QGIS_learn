import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Download,
  ExternalLink,
  GitBranch,
  Layers,
} from 'lucide-react';
import { getDiagramShortLabel, manifest, officialResourcesMarkdown } from '../data/content';
import { parseOfficialResources } from '../utils/resources';
import {
  computeCompletionPercent,
  countSavedNotes,
  type StudyProgressState,
} from '../utils/studyProgress';

interface LearningPathViewProps {
  progress: StudyProgressState;
  onToggleChapterComplete: (chapterId: string) => void;
  onOpenChapter: (chapterId: string) => void;
  onOpenDiagram: (diagramId: string) => void;
  onNavigateTab: (tab: 'explorer' | 'review' | 'resources', categoryId?: string) => void;
  onOpenExport: () => void;
}

type DiagramFilter = 'all' | 'overview' | 'components' | 'sequence';

export function LearningPathView({
  progress,
  onToggleChapterComplete,
  onOpenChapter,
  onOpenDiagram,
  onNavigateTab,
  onOpenExport,
}: LearningPathViewProps) {
  const [diagramFilter, setDiagramFilter] = useState<DiagramFilter>('all');
  const savedNotesCount = countSavedNotes(progress);

  const completedCount = manifest.chapters.filter((ch) =>
    progress.completedChapterIds.includes(ch.id),
  ).length;
  const chapterPct = computeCompletionPercent(completedCount, manifest.chapters.length);
  const flashcardPct = computeCompletionPercent(
    progress.masteredFlashcardIds.length,
    manifest.flashcards.length,
  );

  const chapterTitleById = new Map<string, string>([
    ...manifest.chapters.map((c) => [c.id, `0${c.order}. ${c.title}`] as [string, string]),
    ...manifest.planned_chapters.map(
      (c) => [c.id, `0${c.order}. ${c.title}`] as [string, string],
    ),
  ]);

  const resourceCategories = useMemo(
    () => parseOfficialResources(officialResourcesMarkdown),
    [],
  );
  const totalResources = useMemo(
    () => resourceCategories.reduce((sum, c) => sum + c.items.length, 0),
    [resourceCategories],
  );

  const overviewCount = manifest.diagrams.filter(
    (d) => d.c4_level === 'L1-Context' || d.c4_level === 'L2-Container',
  ).length;
  const componentCount = manifest.diagrams.filter(
    (d) => d.c4_level === 'L3-Component' && d.kind === 'c4-graph',
  ).length;
  const sequenceCount = manifest.diagrams.filter((d) => d.kind === 'sequence-flow').length;

  const visibleDiagrams = useMemo(() => {
    switch (diagramFilter) {
      case 'overview':
        return manifest.diagrams.filter(
          (d) => d.c4_level === 'L1-Context' || d.c4_level === 'L2-Container',
        );
      case 'components':
        return manifest.diagrams.filter(
          (d) => d.c4_level === 'L3-Component' && d.kind === 'c4-graph',
        );
      case 'sequence':
        return manifest.diagrams.filter((d) => d.kind === 'sequence-flow');
      default:
        return manifest.diagrams;
    }
  }, [diagramFilter]);

  return (
    <div className="space-y-10">
      {/* Editorial Hero */}
      <section className="rounded-xl border border-slate-200 bg-white px-6 py-8 sm:px-8 sm:py-10">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-emerald-800">QGIS {manifest.project.qgis_version}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              {manifest.project.qgis_branch} @ {manifest.project.qgis_commit}
            </span>
            <span aria-hidden="true">·</span>
            <span>C++20 / Qt 6 / PyQt6</span>
          </div>

          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
            Studio guidato dell&apos;architettura interna di QGIS
          </h1>

          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Percorso completo in {manifest.chapters.length} capitoli: da{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-slate-800">
              main.cpp
            </code>{' '}
            e <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-slate-800">qgis_core</code> fino a Data Provider, Rendering 2D/PAL, PyQGIS, Processing, 3D, Server e Build CMake/CTest.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDiagram('c4-l2-containers')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
            >
              <span>Esplora Diagrammi C4</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onOpenChapter(manifest.chapters[0].id)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <BookOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Leggi Capitolo 01</span>
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:border-emerald-600 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <Download className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>
                Note &amp; Esporta
                {savedNotesCount > 0 ? ` (${savedNotesCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Full-width 4-column Progress & Dataset Strip */}
        <div className="mt-8 grid grid-cols-2 gap-4 border-t border-slate-200 pt-6 lg:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">Capitoli completati</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {completedCount}/{manifest.chapters.length}
              </span>
              <span className="font-mono text-xs text-emerald-700 tabular-nums">
                {chapterPct}%
              </span>
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Diagrammi C4 &amp; Sequenze</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {manifest.diagrams.length}
              </span>
              <span className="text-xs text-slate-500">L1 → L3 interattivi</span>
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Moduli e Classi indicizzati</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {manifest.modules.length} / {manifest.classes.length}
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('explorer')}
                className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
              >
                Esplora
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Flashcard padroneggiate</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {progress.masteredFlashcardIds.length}/{manifest.flashcards.length}
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('review')}
                className="font-mono text-xs text-emerald-700 hover:underline tabular-nums whitespace-nowrap"
              >
                {flashcardPct}% · Ripassa
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Diagrams Quick Access */}
      <section aria-labelledby="diagrams-heading" className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="diagrams-heading"
              className="font-display text-xl font-semibold text-slate-900"
            >
              Architettura Interattiva C4 e Sequenze
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Naviga dai contesti esterni fino ai componenti interni di{' '}
              <code className="font-mono text-xs text-slate-800">qgis_core</code>, rendering parallelo, PyQGIS, Processing, 3D, Server e Build/Test.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filtra diagrammi per categoria"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start"
          >
            {(
              [
                { id: 'all', label: `Tutti (${manifest.diagrams.length})` },
                { id: 'overview', label: `L1–L2 (${overviewCount})` },
                { id: 'components', label: `L3 Componenti (${componentCount})` },
                { id: 'sequence', label: `Sequenze (${sequenceCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={diagramFilter === opt.id}
                onClick={() => setDiagramFilter(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  diagramFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleDiagrams.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onOpenDiagram(entry.id)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-emerald-600 hover:shadow-xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono font-medium text-emerald-800">
                    {entry.c4_level}
                  </span>
                  <span>
                    {entry.kind === 'sequence-flow' ? 'Stepper' : 'Grafo C4'}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-sm font-semibold text-slate-900 group-hover:text-emerald-800 leading-snug">
                  {entry.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {entry.summary}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <span>Apri diagramma</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Active Chapters Learning Path */}
      <section aria-labelledby="chapters-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="chapters-heading"
              className="font-display text-xl font-semibold text-slate-900"
            >
              Mappa del Percorso — Tutti gli {manifest.chapters.length} Capitoli
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Lo stato di completamento viene salvato automaticamente nel browser.
            </p>
          </div>
          <div className="font-mono text-xs text-slate-500 tabular-nums">
            {completedCount} di {manifest.chapters.length} studiati
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {manifest.chapters.map((chapter) => {
            const isCompleted = progress.completedChapterIds.includes(chapter.id);
            return (
              <article
                key={chapter.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">
                        Capitolo 0{chapter.order}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">Livello {chapter.level}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{chapter.estimated_minutes} min</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleChapterComplete(chapter.id)}
                      aria-pressed={isCompleted}
                      aria-label={
                        isCompleted
                          ? `Rimuovi completamento per Capitolo 0${chapter.order}`
                          : `Segna Capitolo 0${chapter.order} come completato`
                      }
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                        isCompleted
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      )}
                      <span>{isCompleted ? 'Completato' : 'Segna completato'}</span>
                    </button>
                  </div>

                  <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 leading-snug">
                    {chapter.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {chapter.subtitle}
                  </p>

                  {chapter.prerequisites.length > 0 && (
                    <div className="mt-3 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">Prerequisiti:</span>{' '}
                      {chapter.prerequisites
                        .map((id) => chapterTitleById.get(id) ?? id)
                        .join(', ')}
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">Classi chiave:</span>{' '}
                    <span className="font-mono text-slate-600">
                      {chapter.key_classes.slice(0, 5).join(', ')}
                      {chapter.key_classes.length > 5
                        ? ` +${chapter.key_classes.length - 5}`
                        : ''}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenChapter(chapter.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Leggi capitolo</span>
                  </button>

                  {chapter.diagram_ids.map((diagId) => {
                    const diag = manifest.diagrams.find((d) => d.id === diagId);
                    if (!diag) return null;
                    return (
                      <button
                        key={diagId}
                        type="button"
                        onClick={() => onOpenDiagram(diagId)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:border-emerald-600 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                        <Layers className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        <span>{getDiagramShortLabel(diag)}</span>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Planned Roadmap (only when pending chapters exist) OR Official Resources Directory */}
      {manifest.planned_chapters.length > 0 ? (
        <section aria-labelledby="roadmap-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="roadmap-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Roadmap dei Prossimi Capitoli
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Capitoli pianificati nel dataset{' '}
                <code className="font-mono text-xs text-slate-700">manifest.json</code> con dipendenze didattiche.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{manifest.planned_chapters.length} in programma</span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <ul className="divide-y divide-slate-200">
              {manifest.planned_chapters.map((planned) => (
                <li
                  key={planned.id}
                  className="flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                      0{planned.order}.
                    </span>
                    <span className="text-sm font-medium text-slate-800 truncate">
                      {planned.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0 pl-7 sm:pl-0">
                    <GitBranch className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      Prerequisito:{' '}
                      {planned.prerequisites
                        .map((p) => {
                          const match = p.match(/^(\d+)/);
                          return match ? `Cap. ${match[1]}` : p;
                        })
                        .join(', ')}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : (
        resourceCategories.length > 0 && (
          <section aria-labelledby="resources-heading" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="resources-heading"
                  className="font-display text-xl font-semibold text-slate-900"
                >
                  Risorse Ufficiali e Documentazione di Riferimento
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  {totalResources} link ufficiali curati da{' '}
                  <code className="font-mono text-xs text-slate-700">
                    docs/risorse_ufficiali.md
                  </code>{' '}
                  su QGIS, Qt 6, OSGeo e toolchain C++20.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('resources')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline whitespace-nowrap"
              >
                <span>Apri tutte le risorse</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {resourceCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigateTab('resources', cat.id)}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-emerald-600 hover:shadow-xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-emerald-800 tabular-nums">
                        {cat.items.length} link
                      </span>
                      <ExternalLink
                        className="h-3.5 w-3.5 text-slate-400 group-hover:text-emerald-700"
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="mt-2 font-display text-sm font-semibold text-slate-900 group-hover:text-emerald-800 leading-snug">
                      {cat.shortLabel}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 line-clamp-2">
                      {cat.items
                        .slice(0, 3)
                        .map((i) => i.name)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <span>Esplora categoria</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))}
            </div>
          </section>
        )
      )}
    </div>
  );
}
