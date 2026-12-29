import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { manifest } from './data/content';
import { LearningPathView } from './components/LearningPathView';
import { DiagramWorkspace } from './components/diagrams/DiagramWorkspace';
import { ChapterReaderView } from './components/ChapterReaderView';
import { ExplorerView } from './components/ExplorerView';
import { ReviewView } from './components/ReviewView';
import {
  loadStudyProgress,
  saveStudyProgress,
  toggleItemInList,
  type StudyProgressState,
} from './utils/studyProgress';

type AppTab = 'path' | 'diagrams' | 'chapters' | 'explorer' | 'review';

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'path', label: 'Percorso' },
  { id: 'diagrams', label: 'Diagrammi C4' },
  { id: 'chapters', label: 'Capitoli' },
  { id: 'explorer', label: 'Esploratore' },
  { id: 'review', label: 'Ripasso' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('path');
  const [activeDiagramId, setActiveDiagramId] = useState<string>('c4-l1-context');
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>(
    manifest.chapters[0]?.id ?? '01-panoramica-repository',
  );
  const [selectedClassName, setSelectedClassName] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [progress, setProgress] = useState<StudyProgressState>(() => loadStudyProgress());

  useEffect(() => {
    saveStudyProgress(progress);
  }, [progress]);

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

  const handleOpenDiagram = (diagramId: string, nodeId: string | null = null) => {
    setActiveDiagramId(diagramId);
    setHighlightedNodeId(nodeId);
    setActiveTab('diagrams');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenChapter = (chapterId: string) => {
    setActiveChapterId(chapterId);
    setActiveTab('chapters');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenClass = (className: string) => {
    setSelectedClassName(className);
    setActiveTab('explorer');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectNav = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSelectNav('path')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            QGIS Learn
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="Navigazione principale"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectNav(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded ${
                    isActive
                      ? 'text-emerald-800 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-emerald-700"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action (+ mobile menu trigger on small screens) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenDiagram('c4-l2-containers', null)}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1"
            >
              Apri C4 L2
            </button>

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
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectNav(item.id)}
                  className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {activeTab === 'path' && (
          <LearningPathView
            progress={progress}
            onToggleChapterComplete={handleToggleChapterComplete}
            onOpenChapter={handleOpenChapter}
            onOpenDiagram={(id) => handleOpenDiagram(id, null)}
            onNavigateTab={(tab) => handleSelectNav(tab)}
          />
        )}

        {activeTab === 'diagrams' && (
          <DiagramWorkspace
            activeDiagramId={activeDiagramId}
            highlightedNodeId={highlightedNodeId}
            onSelectDiagram={(id, nodeId) => {
              setActiveDiagramId(id);
              setHighlightedNodeId(nodeId ?? null);
            }}
            onOpenChapter={handleOpenChapter}
            onOpenClass={handleOpenClass}
          />
        )}

        {activeTab === 'chapters' && (
          <ChapterReaderView
            activeChapterId={activeChapterId}
            completedChapterIds={progress.completedChapterIds}
            onSelectChapter={setActiveChapterId}
            onToggleChapterComplete={handleToggleChapterComplete}
            onOpenDiagram={(id) => handleOpenDiagram(id, null)}
            onOpenClass={handleOpenClass}
          />
        )}

        {activeTab === 'explorer' && (
          <ExplorerView
            initialClassName={selectedClassName}
            onClearInitialClass={() => setSelectedClassName(null)}
            onLocateInC4={(diagramId, nodeId) => handleOpenDiagram(diagramId, nodeId)}
            onOpenChapter={handleOpenChapter}
          />
        )}

        {activeTab === 'review' && (
          <ReviewView
            masteredFlashcardIds={progress.masteredFlashcardIds}
            onToggleFlashcardMastered={handleToggleFlashcardMastered}
            onOpenChapter={handleOpenChapter}
          />
        )}
      </main>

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
            <button
              type="button"
              onClick={() => handleSelectNav('diagrams')}
              className="hover:text-slate-900 transition-colors"
            >
              Diagrammi C4
            </button>
            <button
              type="button"
              onClick={() => handleSelectNav('chapters')}
              className="hover:text-slate-900 transition-colors"
            >
              Capitoli
            </button>
            <button
              type="button"
              onClick={() => handleSelectNav('explorer')}
              className="hover:text-slate-900 transition-colors"
            >
              Esploratore
            </button>
            <button
              type="button"
              onClick={() => handleSelectNav('review')}
              className="hover:text-slate-900 transition-colors"
            >
              Ripasso
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
