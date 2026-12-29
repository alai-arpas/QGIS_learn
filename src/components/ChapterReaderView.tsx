import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { BookOpen, CheckCircle2, Circle, Code2, FolderGit2, Layers } from 'lucide-react';
import {
  allDiagramsById,
  chapterMarkdownById,
  getChapterShortLabel,
  manifest,
} from '../data/content';
import { parseMarkdownDocument, slugifyHeading } from '../utils/markdown';
import { C4GraphViewer } from './diagrams/C4GraphViewer';
import { SequenceStepperViewer } from './diagrams/SequenceStepperViewer';
import { MermaidBlock } from './diagrams/MermaidModal';

interface ChapterReaderViewProps {
  activeChapterId: string;
  completedChapterIds: string[];
  onSelectChapter: (chapterId: string) => void;
  onToggleChapterComplete: (chapterId: string) => void;
  onOpenDiagram: (diagramId: string) => void;
  onOpenClass: (className: string) => void;
}

function extractTextFromChildren(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(extractTextFromChildren).join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    const props = (children as { props?: { children?: ReactNode } }).props;
    return extractTextFromChildren(props?.children);
  }
  return '';
}

export function ChapterReaderView({
  activeChapterId,
  completedChapterIds,
  onSelectChapter,
  onToggleChapterComplete,
  onOpenDiagram,
  onOpenClass,
}: ChapterReaderViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const viewMode: 'document' | 'diagram' =
    searchParams.get('mode') === 'diagram' ? 'diagram' : 'document';
  const [embeddedDiagramIdx, setEmbeddedDiagramIdx] = useState(0);

  const setViewMode = (nextMode: 'document' | 'diagram') => {
    const next = new URLSearchParams(searchParams);
    if (nextMode === 'diagram') {
      next.set('mode', 'diagram');
    } else {
      next.delete('mode');
    }
    setSearchParams(next, { replace: true });
  };

  const chapter =
    manifest.chapters.find((c) => c.id === activeChapterId) ?? manifest.chapters[0];
  const rawMarkdown = chapterMarkdownById[chapter.id] ?? '';
  const parsed = useMemo(() => parseMarkdownDocument(rawMarkdown), [rawMarkdown]);
  const isCompleted = completedChapterIds.includes(chapter.id);

  const knownClassNames = useMemo(
    () => new Set(manifest.classes.map((c) => c.name)),
    [],
  );

  const chapterDiagrams = chapter.diagram_ids
    .map((id) => allDiagramsById[id])
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  const activeEmbeddedDiagram =
    chapterDiagrams[embeddedDiagramIdx] ?? chapterDiagrams[0] ?? null;

  const handleSelectChapter = (chapterId: string) => {
    onSelectChapter(chapterId);
    setEmbeddedDiagramIdx(0);
  };

  const handleScrollToHeading = (headingId: string) => {
    const target = document.getElementById(headingId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Chapter Tabs + View Mode Toggle */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Seleziona capitolo"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {manifest.chapters.map((ch) => {
            const isActive = ch.id === chapter.id;
            const done = completedChapterIds.includes(ch.id);
            return (
              <button
                key={ch.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => handleSelectChapter(ch.id)}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="font-mono">0{ch.order}</span>
                <span>{getChapterShortLabel(ch)}</span>
                {done && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${isActive ? 'text-emerald-400' : 'text-emerald-600'}`}
                    aria-label="Completato"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Toggle Vista Documento vs Vista Diagramma Interattivo */}
          <div
            role="group"
            aria-label="Modalità visualizzazione capitolo"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'document'}
              onClick={() => setViewMode('document')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'document'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vista Documento</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'diagram'}
              onClick={() => setViewMode('diagram')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'diagram'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vista Diagramma Interattivo</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleChapterComplete(chapter.id)}
            aria-pressed={isCompleted}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              isCompleted
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {isCompleted ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{isCompleted ? 'Completato' : 'Segna come completato'}</span>
          </button>
        </div>
      </div>

      {/* Chapter Frontmatter Header Card */}
      <header className="rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-mono font-semibold text-emerald-800">
            Capitolo 0{chapter.order}
          </span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">Livello {chapter.level}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{chapter.estimated_minutes} minuti di studio</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{chapter.file}</span>
        </div>

        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900">
          {chapter.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{chapter.subtitle}</p>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Code2 className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="font-medium text-slate-700">Classi chiave:</span>
            {chapter.key_classes.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => onOpenClass(cls)}
                className="font-mono text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
              >
                {cls}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      {viewMode === 'diagram' && activeEmbeddedDiagram ? (
        <div className="space-y-4">
          {chapterDiagrams.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                {chapterDiagrams.map((diag, idx) => (
                  <button
                    key={diag.id}
                    type="button"
                    onClick={() => setEmbeddedDiagramIdx(idx)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      idx === embeddedDiagramIdx
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {diag.c4_level} — {diag.kind === 'sequence-flow' ? 'Sequenza' : 'Grafo C4'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onOpenDiagram(activeEmbeddedDiagram.id)}
                className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
              >
                Apri a schermo intero in Diagrammi C4 →
              </button>
            </div>
          )}

          {activeEmbeddedDiagram.kind === 'c4-graph' ? (
            <C4GraphViewer
              diagram={activeEmbeddedDiagram}
              onDrillDown={(targetId) => onOpenDiagram(targetId)}
              onOpenChapter={handleSelectChapter}
              onOpenClass={onOpenClass}
            />
          ) : (
            <SequenceStepperViewer
              diagram={activeEmbeddedDiagram}
              onOpenClass={onOpenClass}
            />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)] items-start">
          {/* Sticky TOC Sidebar */}
          <aside className="rounded-xl border border-slate-200 bg-white p-4 lg:sticky lg:top-20 space-y-5">
            <div>
              <h2 className="font-display text-xs font-semibold text-slate-900 mb-2.5">
                Indice del capitolo
              </h2>
              <nav aria-label="Indice sezioni capitolo">
                <ul className="space-y-1.5">
                  {parsed.headings.map((h) => (
                    <li key={h.id} className={h.level === 3 ? 'pl-3' : ''}>
                      <button
                        type="button"
                        onClick={() => handleScrollToHeading(h.id)}
                        className="block w-full text-left text-xs leading-snug text-slate-600 hover:text-emerald-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                      >
                        {h.text}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            {chapter.qgis_paths.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-1.5 font-display text-xs font-semibold text-slate-900 mb-2">
                  <FolderGit2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>File sorgenti QGIS</span>
                </h3>
                <ul className="space-y-1">
                  {chapter.qgis_paths.map((p) => (
                    <li key={p} className="font-mono text-[11px] text-slate-600 break-all">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {chapter.diagram_ids.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="font-display text-xs font-semibold text-slate-900 mb-2">
                  Diagrammi interattivi
                </h3>
                <div className="space-y-1.5">
                  {chapter.diagram_ids.map((diagId) => {
                    const meta = manifest.diagrams.find((d) => d.id === diagId);
                    if (!meta) return null;
                    return (
                      <button
                        key={diagId}
                        type="button"
                        onClick={() => onOpenDiagram(diagId)}
                        className="block w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:border-emerald-600 hover:text-emerald-800 transition-colors"
                      >
                        <div className="font-mono text-[10px] text-emerald-700">
                          {meta.c4_level}
                        </div>
                        <div className="mt-0.5 line-clamp-2">{meta.title}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>

          {/* Markdown Article Body */}
          <article className="rounded-xl border border-slate-200 bg-white px-6 py-7 sm:px-9 sm:py-8 min-w-0">
            <div className="qgis-prose max-w-[74ch]">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw]}
                components={{
                  h2: ({ children, ...props }) => {
                    const text = extractTextFromChildren(children);
                    const id = slugifyHeading(text);
                    return (
                      <h2 id={id} {...props}>
                        {children}
                      </h2>
                    );
                  },
                  h3: ({ children, ...props }) => {
                    const text = extractTextFromChildren(children);
                    const id = slugifyHeading(text);
                    return (
                      <h3 id={id} {...props}>
                        {children}
                      </h3>
                    );
                  },
                  table: ({ children, ...props }) => (
                    <div className="overflow-x-auto my-4">
                      <table {...props}>{children}</table>
                    </div>
                  ),
                  a: ({ href, children, ...props }) => {
                    // Intercept local links to diagram JSON files and open interactive view directly
                    if (href && href.includes('diagrams/') && href.endsWith('.json')) {
                      const matched = manifest.diagrams.find((d) =>
                        d.file.endsWith(href.replace(/^docs\//, '')),
                      );
                      if (matched) {
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenDiagram(matched.id)}
                            className="inline font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                          >
                            {children}
                          </button>
                        );
                      }
                    }
                    return (
                      <a
                        href={href}
                        className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                        {...props}
                      >
                        {children}
                      </a>
                    );
                  },
                  code: ({ className, children, ...props }) => {
                    const text = String(children).replace(/\n$/, '');
                    if (className === 'language-mermaid') {
                      const fallbackDiagramId = chapter.diagram_ids[0];
                      return (
                        <MermaidBlock
                          code={text}
                          onOpenInteractive={
                            fallbackDiagramId
                              ? () => onOpenDiagram(fallbackDiagramId)
                              : undefined
                          }
                        />
                      );
                    }
                    // Cross-link known C++ class names directly to Class Explorer
                    if (!className && knownClassNames.has(text)) {
                      return (
                        <button
                          type="button"
                          onClick={() => onOpenClass(text)}
                          title={`Apri scheda classe ${text}`}
                          className="inline rounded border border-emerald-200 bg-emerald-50/70 px-1.5 py-0.5 font-mono text-[0.84em] text-emerald-900 hover:border-emerald-500 hover:bg-emerald-100/70 transition-colors"
                        >
                          {text}
                        </button>
                      );
                    }
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {parsed.body}
              </ReactMarkdown>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
