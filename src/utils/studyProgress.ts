export interface StudyProgressState {
  completedChapterIds: string[];
  masteredFlashcardIds: string[];
  chapterNotes: Record<string, string>;
  generalNotes: string;
}

export const STUDY_PROGRESS_STORAGE_KEY = 'qgis_learn_progress_v1';

export const DEFAULT_PROGRESS: StudyProgressState = {
  completedChapterIds: [],
  masteredFlashcardIds: [],
  chapterNotes: {},
  generalNotes: '',
};

function sanitizeChapterNotes(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof key === 'string' && typeof value === 'string') {
      result[key] = value;
    }
  }
  return result;
}

export function loadStudyProgress(storage?: Pick<Storage, 'getItem'>): StudyProgressState {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return DEFAULT_PROGRESS;
    const raw = store.getItem(STUDY_PROGRESS_STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<StudyProgressState>;
    return {
      completedChapterIds: Array.isArray(parsed.completedChapterIds)
        ? parsed.completedChapterIds.filter((x): x is string => typeof x === 'string')
        : [],
      masteredFlashcardIds: Array.isArray(parsed.masteredFlashcardIds)
        ? parsed.masteredFlashcardIds.filter((x): x is string => typeof x === 'string')
        : [],
      chapterNotes: sanitizeChapterNotes(parsed.chapterNotes),
      generalNotes: typeof parsed.generalNotes === 'string' ? parsed.generalNotes : '',
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveStudyProgress(
  state: StudyProgressState,
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(STUDY_PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function toggleItemInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function updateChapterNote(
  state: StudyProgressState,
  chapterId: string,
  note: string,
): StudyProgressState {
  const nextNotes = { ...state.chapterNotes };
  if (note.length === 0) {
    delete nextNotes[chapterId];
  } else {
    nextNotes[chapterId] = note;
  }
  return {
    ...state,
    chapterNotes: nextNotes,
  };
}

export function updateGeneralNotes(
  state: StudyProgressState,
  generalNotes: string,
): StudyProgressState {
  return {
    ...state,
    generalNotes,
  };
}

export function countSavedNotes(state: StudyProgressState): number {
  const chapterCount = Object.values(state.chapterNotes).filter(
    (text) => text.trim().length > 0,
  ).length;
  return chapterCount + (state.generalNotes.trim().length > 0 ? 1 : 0);
}

export function computeCompletionPercent(completedCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  return Math.round((completedCount / totalCount) * 100);
}
