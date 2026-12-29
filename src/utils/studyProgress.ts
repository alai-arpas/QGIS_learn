export interface StudyProgressState {
  completedChapterIds: string[];
  masteredFlashcardIds: string[];
}

export const STUDY_PROGRESS_STORAGE_KEY = 'qgis_learn_progress_v1';

export const DEFAULT_PROGRESS: StudyProgressState = {
  completedChapterIds: [],
  masteredFlashcardIds: [],
};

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

export function computeCompletionPercent(completedCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  return Math.round((completedCount / totalCount) * 100);
}
