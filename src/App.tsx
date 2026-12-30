import { useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { manifest } from './data/content';
import { LearningPathView } from './components/LearningPathView';
import { DiagramWorkspace } from './components/diagrams/DiagramWorkspace';
import { ChapterReaderView } from './components/ChapterReaderView';
import { ExplorerView } from './components/ExplorerView';
import { ReviewView } from './components/ReviewView';
import { ResourcesView } from './components/ResourcesView';
import { StudyExportModal } from './components/StudyExportModal';
import {
  buildChapterPath,
  buildDiagramPath,
  buildExplorerPath,
  buildResourcesPath,
  buildReviewPath,
  ROUTES,
} from './utils/routes';
import {
  loadStudyProgress,
  saveStudyProgress,
  toggleItemInList,
  updateChapterNote,
  updateGeneralNotes,
  type StudyProgressState,
} from './utils/studyProgress';

const NAV_ITEMS: { to: string; label: string; end?: boolean }[] = [
  { to: ROUTES.home, label: 'Percorso', end: true },
  { to: ROUTES.diagramsBase, label: 'Diagrammi C4' },
  { to: ROUTES.chaptersBase, label: 'Capitoli' },
  { to: ROUTES.explorer, label: 'Esploratore' },
  { to: ROUTES.review, label: 'Ripasso' },
  { to: ROUTES.resources, label: 'Risorse' },
];

const DEFAULT_DIAGRAM_ID = manifest.diagrams[0]?.id ?? 'c4-l1-context';
const DEFAULT_CHAPTER_ID = manifest.chapters[0]?.id ?? '01-panoramica-repository';

function DiagramRouteView() {
  const { diagramId } = useParams<{ diagramId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const resolvedId = diagramId ?? DEFAULT_DIAGRAM_ID;
  const highlightedNodeId = searchParams.get('node');

  return (
    <DiagramWorkspace
      activeDiagramId={resolvedId}
      highlightedNodeId={highlightedNodeId}
      onSelectDiagram={(nextId, nodeId) => navigate(buildDiagramPath(nextId, nodeId))}
      onOpenChapter={(chapterId) => navigate(buildChapterPath(chapterId))}
      onOpenClass={(className) =>
        navigate(buildExplorerPath({ tab: 'classes', query: className }))
      }
    />
  );
}

function ChapterRouteView({
  completedChapterIds,
  chapterNotes,
  onToggleChapterComplete,
  onUpdateChapterNote,
  onOpenExport,
}: {
  completedChapterIds: string[];
  chapterNotes: Record<string, string>;
  onToggleChapterComplete: (chapterId: string) => void;
  onUpdateChapterNote: (chapterId: string, note: string) => void;
  onOpenExport: () => void;
}) {
  const { chapterId } = useParams<{ chapterId: string }>();
  const navigate = useNavigate();
  const resolvedId = chapterId ?? DEFAULT_CHAPTER_ID;

  return (
    <ChapterReaderView
      activeChapterId={resolvedId}
      completedChapterIds={completedChapterIds}
      chapterNote={chapterNotes[resolvedId] ?? ''}
      onSelectChapter={(nextId) => navigate(buildChapterPath(nextId))}
      onToggleChapterComplete={onToggleChapterComplete}
      onUpdateChapterNote={(note) => onUpdateChapterNote(resolvedId, note)}
      onOpenDiagram={(diagId) => navigate(buildDiagramPath(diagId))}
      onOpenClass={(className) =>
        navigate(buildExplorerPath({ tab: 'classes', query: className }))
      }
      onOpenResources={() => navigate(buildResourcesPath())}
      onOpenExport={onOpenExport}
    />
  );
}

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [progress, setProgress] = useState<StudyProgressState>(() => loadStudyProgress());
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    saveStudyProgress(progress);
  }, [progress]);

  // Close mobile drawer and scroll to top when navigating between routes
  useEffect(() => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  const handleToggleChapterComplete = (chapterId: string) => {
    setProgress((prev) => ({
      ...prev,
      completedChapterIds: toggleItemInList(prev.completedChapterIds, chapterId),
    }));
  };

  const handleToggleFlashcardMastered = (cardId: string) => {
    setProgress((prev) => ({
      ...prev,
      masteredFlashcardIds: toggleItemInList(prev.masteredFlashcardIds, cardId),
    }));
  };

  const handleUpdateChapterNote = (chapterId: string, note: string) => {
    setProgress((prev) => updateChapterNote(prev, chapterId, note));
  };

  const handleUpdateGeneralNotes = (notes: string) => {
    setProgress((prev) => updateGeneralNotes(prev, notes));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to={ROUTES.home}
            className="font-display text-lg font-bold tracking-tight text-slate-900 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            QGIS Learn
          </Link>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Navigazione principale"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded ${
                    isActive
                      ? 'text-emerald-800 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-emerald-700"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action (+ mobile menu trigger on small screens) */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={buildDiagramPath('c4-l2-containers')}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1"
            >
              Apri C4 L2
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu navigazione'}
              className="md:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navigazione mobile"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      {/* Main Routed Content */}
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <Routes>
          <Route
            path={ROUTES.home}
            element={
              <LearningPathView
                progress={progress}
                onToggleChapterComplete={handleToggleChapterComplete}
                onOpenChapter={(id) => navigate(buildChapterPath(id))}
                onOpenDiagram={(id) => navigate(buildDiagramPath(id))}
                onNavigateTab={(tab, categoryId) => {
                  if (tab === 'explorer') navigate(buildExplorerPath());
                  else if (tab === 'review') navigate(buildReviewPath());
                  else navigate(buildResourcesPath({ category: categoryId }));
                }}
                onOpenExport={() => setExportModalOpen(true)}
              />
            }
          />
          <Route
            path={ROUTES.diagramsBase}
            element={<Navigate to={buildDiagramPath(DEFAULT_DIAGRAM_ID)} replace />}
          />
          <Route path={`${ROUTES.diagramsBase}/:diagramId`} element={<DiagramRouteView />} />
          <Route
            path={ROUTES.chaptersBase}
            element={<Navigate to={buildChapterPath(DEFAULT_CHAPTER_ID)} replace />}
          />
          <Route
            path={`${ROUTES.chaptersBase}/:chapterId`}
            element={
              <ChapterRouteView
                completedChapterIds={progress.completedChapterIds}
                chapterNotes={progress.chapterNotes}
                onToggleChapterComplete={handleToggleChapterComplete}
                onUpdateChapterNote={handleUpdateChapterNote}
                onOpenExport={() => setExportModalOpen(true)}
              />
            }
          />
          <Route
            path={ROUTES.explorer}
            element={
              <ExplorerView
                onLocateInC4={(diagramId, nodeId) =>
                  navigate(buildDiagramPath(diagramId, nodeId))
                }
                onOpenChapter={(chapterId) => navigate(buildChapterPath(chapterId))}
              />
            }
          />
          <Route
            path={ROUTES.review}
            element={
              <ReviewView
                masteredFlashcardIds={progress.masteredFlashcardIds}
                onToggleFlashcardMastered={handleToggleFlashcardMastered}
                onOpenChapter={(chapterId) => navigate(buildChapterPath(chapterId))}
                onOpenExport={() => setExportModalOpen(true)}
              />
            }
          />
          <Route path={ROUTES.resources} element={<ResourcesView />} />
          <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
        </Routes>
      </main>

      <StudyExportModal
        isOpen={exportModalOpen}
        progress={progress}
        onClose={() => setExportModalOpen(false)}
        onUpdateGeneralNotes={handleUpdateGeneralNotes}
        onUpdateChapterNote={handleUpdateChapterNote}
      />

      {/* Clean Policy & Attribution Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="text-xs leading-relaxed text-slate-600 max-w-3xl">
            <strong className="font-semibold text-slate-900">
              Nota QEP-408 / AGENTS.md:
            </strong>{' '}
            QGIS Learn è un progetto personale ed esclusivamente didattico basato su consultazione in sola lettura del repository QGIS ({manifest.project.qgis_version} ·{' '}
            <code className="font-mono text-slate-700">{manifest.project.qgis_commit}</code>). Non è documentazione ufficiale e nessun contenuto è destinato a contributi AI verso i repository ufficiali QGIS.
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 shrink-0">
            <Link to={ROUTES.diagramsBase} className="hover:text-slate-900 transition-colors">
              Diagrammi C4
            </Link>
            <Link to={ROUTES.chaptersBase} className="hover:text-slate-900 transition-colors">
              Capitoli
            </Link>
            <Link to={ROUTES.explorer} className="hover:text-slate-900 transition-colors">
              Esploratore
            </Link>
            <Link to={ROUTES.review} className="hover:text-slate-900 transition-colors">
              Ripasso
            </Link>
            <Link to={ROUTES.resources} className="hover:text-slate-900 transition-colors">
              Risorse
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
