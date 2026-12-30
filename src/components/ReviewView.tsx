import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  RotateCw,
  Search,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { computeCompletionPercent } from '../utils/studyProgress';

interface ReviewViewProps {
  masteredFlashcardIds: string[];
  onToggleFlashcardMastered: (cardId: string) => void;
  onOpenChapter: (chapterId: string) => void;
  onOpenExport: () => void;
}

export function ReviewView({
  masteredFlashcardIds,
  onToggleFlashcardMastered,
  onOpenChapter,
  onOpenExport,
}: ReviewViewProps) {
  const { t, content } = useLanguage();
  const { manifest } = content;
  const rv = t.review;

  const [searchParams, setSearchParams] = useSearchParams();
  const mode: 'flashcards' | 'glossary' =
    searchParams.get('tab') === 'glossary' ? 'glossary' : 'flashcards';
  const chapterFilter = searchParams.get('chapter') ?? 'all';
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');

  const setMode = (nextMode: 'flashcards' | 'glossary') => {
    const next = new URLSearchParams(searchParams);
    if (nextMode === 'glossary') next.set('tab', 'glossary');
    else next.delete('tab');
    setSearchParams(next, { replace: true });
  };

  const filteredCards = useMemo(() => {
    if (chapterFilter === 'all') return manifest.flashcards;
    return manifest.flashcards.filter((fc) => fc.chapter_id === chapterFilter);
  }, [chapterFilter, manifest.flashcards]);

  const safeIndex = Math.min(cardIndex, Math.max(0, filteredCards.length - 1));
  const currentCard = filteredCards[safeIndex] ?? null;

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return manifest.glossary;
    return manifest.glossary.filter(
      (entry) =>
        entry.term.toLowerCase().includes(q) ||
        entry.definition.toLowerCase().includes(q),
    );
  }, [glossaryQuery, manifest.glossary]);

  const masteredCount = manifest.flashcards.filter((fc) =>
    masteredFlashcardIds.includes(fc.id),
  ).length;
  const masteredPct = computeCompletionPercent(masteredCount, manifest.flashcards.length);

  const chapterMap = useMemo(
    () => new Map(manifest.chapters.map((c) => [c.id, c])),
    [manifest.chapters],
  );

  const handleFilterChange = (nextFilter: string) => {
    const next = new URLSearchParams(searchParams);
    if (nextFilter === 'all') next.delete('chapter');
    else next.set('chapter', nextFilter);
    setSearchParams(next, { replace: true });
    setCardIndex(0);
    setIsFlipped(false);
  };

  const handleMove = (delta: number) => {
    setCardIndex((prev) =>
      Math.max(0, Math.min(filteredCards.length - 1, prev + delta)),
    );
    setIsFlipped(false);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {rv.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{rv.subtitle}</p>
        </div>

        <div
          role="tablist"
          aria-label={rv.sectionAria}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 self-start"
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'flashcards'}
            onClick={() => setMode('flashcards')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'flashcards'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {rv.flashcardsTab} ({manifest.flashcards.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'glossary'}
            onClick={() => setMode('glossary')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'glossary'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {rv.glossaryTab} ({manifest.glossary.length})
          </button>
        </div>
      </div>

      {mode === 'flashcards' ? (
        <div className="space-y-6">
          {/* Filter + Progress Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div
              role="group"
              aria-label={rv.filterByChapterAria}
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              <button
                type="button"
                aria-pressed={chapterFilter === 'all'}
                onClick={() => handleFilterChange('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  chapterFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rv.allChapters} ({manifest.flashcards.length})
              </button>
              {manifest.chapters.map((ch) => {
                const count = manifest.flashcards.filter(
                  (fc) => fc.chapter_id === ch.id,
                ).length;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    aria-pressed={chapterFilter === ch.id}
                    onClick={() => handleFilterChange(ch.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      chapterFilter === ch.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rv.chapterAbbrev} 0{ch.order} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                {rv.masteredLabel}{' '}
                <strong className="text-slate-900">
                  {masteredCount}/{manifest.flashcards.length}
                </strong>{' '}
                ({masteredPct}%)
              </span>
              <button
                type="button"
                onClick={onOpenExport}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-emerald-600 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>{rv.exportBtn}</span>
              </button>
            </div>
          </div>

          {/* Interactive Flashcard Deck */}
          {currentCard && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 min-h-[290px] flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      {rv.cardCounter(safeIndex + 1, filteredCards.length)} ·{' '}
                      {isFlipped ? rv.answerLabel : rv.questionLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenChapter(currentCard.chapter_id)}
                      className="text-emerald-700 hover:underline font-medium"
                    >
                      {rv.openChapterLink(chapterMap.get(currentCard.chapter_id)?.order ?? '?')}
                    </button>
                  </div>

                  <div className="my-6">
                    {!isFlipped ? (
                      <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 leading-snug">
                        {currentCard.question}
                      </h2>
                    ) : (
                      <div className="space-y-3">
                        <div className="text-xs font-medium text-slate-500">
                          {currentCard.question}
                        </div>
                        <p className="text-base leading-relaxed text-slate-900">
                          {currentCard.answer}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setIsFlipped((prev) => !prev)}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isFlipped ? rv.showQuestion : rv.showAnswer}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFlashcardMastered(currentCard.id)}
                      aria-pressed={masteredFlashcardIds.includes(currentCard.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        masteredFlashcardIds.includes(currentCard.id)
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {masteredFlashcardIds.includes(currentCard.id) ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      )}
                      <span>
                        {masteredFlashcardIds.includes(currentCard.id)
                          ? rv.mastered
                          : rv.markMastered}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Prev / Next Navigation */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={safeIndex === 0}
                    onClick={() => handleMove(-1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>{rv.prev}</span>
                  </button>

                  <button
                    type="button"
                    disabled={safeIndex >= filteredCards.length - 1}
                    onClick={() => handleMove(1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <span>{rv.next}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Card Index List */}
              <aside className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="font-display text-xs font-semibold text-slate-900 mb-3">
                  {rv.cardsListHeading(filteredCards.length)}
                </h3>
                <ul className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                  {filteredCards.map((fc, idx) => {
                    const isCurrent = idx === safeIndex;
                    const mastered = masteredFlashcardIds.includes(fc.id);
                    return (
                      <li key={fc.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setCardIndex(idx);
                            setIsFlipped(false);
                          }}
                          className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                            isCurrent
                              ? 'border-emerald-600 bg-emerald-50/70 text-slate-900 font-medium'
                              : 'border-transparent hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          {mastered ? (
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <span className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                          )}
                          <span className="line-clamp-2">{fc.question}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="relative max-w-md">
              <label htmlFor="glossary-search" className="sr-only">
                {rv.glossarySearchLabel}
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="glossary-search"
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder={rv.glossarySearchPlaceholder}
                className="w-full rounded-lg border border-slate-300 bg-slate-50/50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          {filteredGlossary.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-600">
              {rv.glossaryNoResults(glossaryQuery)}
            </div>
          ) : (
            <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredGlossary.map((entry) => (
                <div
                  key={entry.term}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <dt className="flex items-center gap-2 font-display text-base font-semibold text-slate-900">
                    <BookMarked className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>{entry.term}</span>
                  </dt>
                  <dd className="mt-2 text-sm leading-relaxed text-slate-600">
                    {entry.definition}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </section>
  );
}
