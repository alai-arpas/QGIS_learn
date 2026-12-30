import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  NotebookPen,
  X,
} from 'lucide-react';
import { getChapterShortLabel, manifest } from '../data/content';
import {
  downloadStudyProgressJson,
  downloadStudyProgressPdf,
} from '../utils/studyExport';
import {
  computeCompletionPercent,
  countSavedNotes,
  type StudyProgressState,
} from '../utils/studyProgress';

interface StudyExportModalProps {
  isOpen: boolean;
  progress: StudyProgressState;
  onClose: () => void;
  onUpdateGeneralNotes: (text: string) => void;
  onUpdateChapterNote: (chapterId: string, text: string) => void;
}

export function StudyExportModal({
  isOpen,
  progress,
  onClose,
  onUpdateGeneralNotes,
  onUpdateChapterNote,
}: StudyExportModalProps) {
  const [selectedNoteScope, setSelectedNoteScope] = useState<string>('general');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setFeedbackMessage(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const completedCount = manifest.chapters.filter((ch) =>
    progress.completedChapterIds.includes(ch.id),
  ).length;
  const chapterPct = computeCompletionPercent(completedCount, manifest.chapters.length);
  const masteredCount = manifest.flashcards.filter((fc) =>
    progress.masteredFlashcardIds.includes(fc.id),
  ).length;
  const flashcardPct = computeCompletionPercent(masteredCount, manifest.flashcards.length);
  const notesCount = countSavedNotes(progress);

  const currentNoteValue =
    selectedNoteScope === 'general'
      ? progress.generalNotes
      : (progress.chapterNotes[selectedNoteScope] ?? '');

  const handleNoteChange = (value: string) => {
    if (selectedNoteScope === 'general') {
      onUpdateGeneralNotes(value);
    } else {
      onUpdateChapterNote(selectedNoteScope, value);
    }
  };

  const handleExportJson = () => {
    const filename = downloadStudyProgressJson(progress, manifest);
    setFeedbackMessage(`Esportazione JSON completata: ${filename}`);
  };

  const handleExportPdf = () => {
    const filename = downloadStudyProgressPdf(progress, manifest);
    setFeedbackMessage(`Report PDF generato: ${filename}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Esportazione Locale</span>
            </div>
            <h2
              id="export-modal-title"
              className="mt-0.5 font-display text-lg font-bold text-slate-900"
            >
              Progressi e Note di Studio
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Salva i tuoi appunti nel browser ed esporta un backup strutturato JSON o un report PDF leggibile.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra esportazione"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Compact 3-Metric Summary */}
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <div className="text-[11px] text-slate-500">Capitoli</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {completedCount}/{manifest.chapters.length}
                <span className="ml-1.5 text-xs font-normal text-emerald-700">
                  {chapterPct}%
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Flashcard</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {masteredCount}/{manifest.flashcards.length}
                <span className="ml-1.5 text-xs font-normal text-emerald-700">
                  {flashcardPct}%
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Note salvate</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {notesCount}
              </div>
            </div>
          </div>

          {/* Study Notes Editor */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="modal-note-scope"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-900"
              >
                <NotebookPen className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Appunti inclusi nell&apos;esportazione</span>
              </label>

              <select
                id="modal-note-scope"
                value={selectedNoteScope}
                onChange={(e) => setSelectedNoteScope(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                <option value="general">
                  Note generali{progress.generalNotes.trim() ? ' •' : ''}
                </option>
                {manifest.chapters.map((ch) => {
                  const hasNote = Boolean(progress.chapterNotes[ch.id]?.trim());
                  return (
                    <option key={ch.id} value={ch.id}>
                      0{ch.order}. {getChapterShortLabel(ch)}
                      {hasNote ? ' •' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <textarea
              id="study-notes-editor"
              rows={5}
              value={currentNoteValue}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder={
                selectedNoteScope === 'general'
                  ? 'Scrivi qui sintesi, domande aperte o collegamenti tra moduli QGIS...'
                  : 'Scrivi qui gli appunti personali per questo capitolo...'
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Salvataggio automatico attivo nel browser</span>
              <span className="font-mono tabular-nums">{currentNoteValue.length} caratteri</span>
            </div>
          </div>

          {feedbackMessage && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{feedbackMessage}</span>
            </div>
          )}
        </div>

        {/* Export Actions Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Chiudi
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <FileJson className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Esporta JSON</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Esporta PDF leggibile</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
