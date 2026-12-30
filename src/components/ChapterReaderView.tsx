import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Code2,
  Download,
  FolderGit2,
  Layers,
  NotebookPen,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { getChapterShortLabel, getDiagramShortLabel } from '../data/content';
import { formatSkillLevel } from '../utils/i18n';
import { parseMarkdownDocument, slugifyHeading } from '../utils/markdown';
import { C4GraphViewer } from './diagrams/C4GraphViewer';
import { SequenceStepperViewer } from './diagrams/SequenceStepperViewer';
import { MermaidBlock } from './diagrams/MermaidModal';

interface ChapterReaderViewProps {
  activeChapterId: string;
  completedChapterIds: string[];
  chapterNote: string;
  onSelectChapter: (chapterId: string) => void;
  onToggleChapterComplete: (chapterId: string) => void;
  onUpdateChapterNote: (note: string) => void;
  onOpenDiagram: (diagramId: string) => void;
  onOpenClass: (className: string) => void;
  onOpenResources: () => void;
  onOpenExport: () => void;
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
  chapterNote,
  onSelectChapter,
  onToggleChapterComplete,
  onUpdateChapterNote,
  onOpenDiagram,
  onOpenClass,
  onOpenResources,
  onOpenExport,
}: ChapterReaderViewProps) {
  const { lang, t, content } = useLanguage();
  const { manifest, allDiagramsById, chapterMarkdownById } = content;
  const cr = t.chapterReader;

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

  const chapterIndex = Math.max(
    0,
    manifest.chapters.findIndex((c) => c.id === activeChapterId),
  );
  const chapter = manifest.chapters[chapterIndex] ?? manifest.chapters[0];
  const prevChapter = chapterIndex > 0 ? manifest.chapters[chapterIndex - 1] : null;
  const nextChapter =
    chapterIndex < manifest.chapters.length - 1 ? manifest.chapters[chapterIndex + 1] : null;

  const rawMarkdown = chapterMarkdownById[chapter.id] ?? '';
  const parsed = useMemo(() => parseMarkdownDocument(rawMarkdown), [rawMarkdown]);
  const isCompleted = completedChapterIds.includes(chapter.id);

  const knownClassNames = useMemo(
    () => new Set(manifest.classes.map((c) => c.name)),
    [manifest.classes],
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
      {/* Top Toolbar: Scalable Chapter Selector + View Mode Toggle + Completion */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!prevChapter}
            onClick={() => prevChapter && handleSelectChapter(prevChapter.id)}
            aria-label={cr.prevChapterAria}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20 min-w-0">
            <BookOpen className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <label htmlFor="chapter-selector" className="sr-only">
              {cr.selectChapterAria}
            </label>
            <select
              id="chapter-selector"
              value={chapter.id}
              onChange={(e) => handleSelectChapter(e.target.value)}
              className="bg-transparent pr-2 py-0.5 text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer truncate max-w-[260px] sm:max-w-none"
            >
              {manifest.chapters.map((ch) => {
                const done = completedChapterIds.includes(ch.id);
                return (
                  <option key={ch.id} value={ch.id}>
                    0{ch.order}. {getChapterShortLabel(ch, lang)}
                    {done ? ' ✓' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <button
            type="button"
            disabled={!nextChapter}
            onClick={() => nextChapter && handleSelectChapter(nextChapter.id)}
            aria-label={cr.nextChapterAria}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <span className="hidden sm:inline ml-1 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {chapter.order} / {manifest.chapters.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Toggle Document View vs Interactive Diagram View */}
          <div
            role="group"
            aria-label={cr.viewModeAria}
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
              <span>{cr.viewDocument}</span>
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
              <span>{cr.viewDiagram}</span>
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
            <span>{isCompleted ? cr.completed : cr.markComplete}</span>
          </button>
        </div>
      </div>

      {/* Chapter Frontmatter Header Card */}
      <header className="rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-mono font-semibold text-emerald-800">
            {cr.chapterPrefix} 0{chapter.order}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {cr.levelPrefix} {formatSkillLevel(chapter.level, lang)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{cr.studyMinutes(chapter.estimated_minutes)}</span>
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
            <span className="font-medium text-slate-700">{cr.keyClasses}</span>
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
                {chapterDiagrams.map((diag, idx) => {
                  const meta = manifest.diagrams.find((d) => d.id === diag.id);
                  return (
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
                      {meta
                        ? getDiagramShortLabel(meta, lang)
                        : `${diag.c4_level} — ${diag.kind === 'sequence-flow' ? t.diagrams.interactiveSequence : t.diagrams.interactiveGraph}`}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => onOpenDiagram(activeEmbeddedDiagram.id)}
                className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
              >
                {cr.openFullDiagram}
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
                {cr.tocTitle}
              </h2>
              <nav aria-label={cr.tocAria}>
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
                  <span>{cr.qgisSourceFiles}</span>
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
                  {cr.interactiveDiagrams}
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
                          {getDiagramShortLabel(meta, lang)}
                        </div>
                        <div className="mt-0.5 line-clamp-2">{meta.title}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Personal Study Notes for this Chapter */}
            <div className="border-t border-slate-100 pt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="chapter-note-input"
                  className="flex items-center gap-1.5 font-display text-xs font-semibold text-slate-900"
                >
                  <NotebookPen className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{cr.chapterNotes}</span>
                </label>
                <button
                  type="button"
                  onClick={onOpenExport}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline whitespace-nowrap"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>{cr.exportBtn}</span>
                </button>
              </div>
              <textarea
                id="chapter-note-input"
                rows={4}
                value={chapterNote}
                onChange={(e) => onUpdateChapterNote(e.target.value)}
                placeholder={cr.notePlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              {chapterNote.trim().length > 0 && (
                <div className="text-[10px] text-emerald-700 font-medium">
                  {cr.autoSavedHint}
                </div>
              )}
            </div>
          </aside>

          {/* Markdown Article Body + Prev/Next Footer */}
          <div className="space-y-4 min-w-0">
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
                      // Intercept local links to diagram JSON files (IT or EN paths)
                      if (href && href.includes('diagrams/') && href.endsWith('.json')) {
                        const fileName = href.split('/').pop() ?? '';
                        const matched = manifest.diagrams.find(
                          (d) => d.file.endsWith(`/${fileName}`) || d.file === fileName,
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
                      // Intercept local links to risorse_ufficiali.md
                      if (href && href.includes('risorse_ufficiali.md')) {
                        return (
                          <button
                            type="button"
                            onClick={onOpenResources}
                            className="inline font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                          >
                            {children}
                          </button>
                        );
                      }
                      // Intercept local links to sibling chapter markdown files
                      if (href && href.endsWith('.md')) {
                        const fileName = href.split('/').pop() ?? '';
                        const targetChapter = manifest.chapters.find((c) =>
                          c.file.endsWith(`/${fileName}`),
                        );
                        if (targetChapter) {
                          return (
                            <button
                              type="button"
                              onClick={() => handleSelectChapter(targetChapter.id)}
                              className="inline font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
                            >
                              {children}
                            </button>
                          );
                        }
                      }
                      const isExternal = Boolean(href && /^https?:\/\//i.test(href));
                      return (
                        <a
                          href={href}
                          target={isExternal ? '_blank' : undefined}
                          rel={isExternal ? 'noopener noreferrer' : undefined}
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
                            title={cr.openClassTooltip(text)}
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

            {/* Sequential Chapter Footer Navigation */}
            <nav
              aria-label={cr.prevNextNavAria}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {prevChapter ? (
                <button
                  type="button"
                  onClick={() => handleSelectChapter(prevChapter.id)}
                  className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-left hover:border-emerald-600 transition-colors"
                >
                  <ChevronLeft
                    className="h-4 w-4 text-slate-400 group-hover:text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">{cr.prevChapterLabel}</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 group-hover:text-emerald-800 truncate">
                      0{prevChapter.order}. {getChapterShortLabel(prevChapter, lang)}
                    </div>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {nextChapter ? (
                <button
                  type="button"
                  onClick={() => handleSelectChapter(nextChapter.id)}
                  className="group flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-right hover:border-emerald-600 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">{cr.nextChapterLabel}</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 group-hover:text-emerald-800 truncate">
                      0{nextChapter.order}. {getChapterShortLabel(nextChapter, lang)}
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 text-slate-400 group-hover:text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenResources}
                  className="group flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-right hover:border-emerald-600 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">{cr.pathCompleted}</div>
                    <div className="mt-0.5 text-sm font-semibold text-emerald-800 truncate">
                      {cr.exploreResourcesCta}
                    </div>
                  </div>
                </button>
              )}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
