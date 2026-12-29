export const ROUTES = {
  home: '/',
  diagramsBase: '/diagrammi',
  chaptersBase: '/capitoli',
  explorer: '/esploratore',
  review: '/ripasso',
  resources: '/risorse',
} as const;

export function buildDiagramPath(diagramId: string, nodeId?: string | null): string {
  const base = `${ROUTES.diagramsBase}/${encodeURIComponent(diagramId)}`;
  if (!nodeId) return base;
  const params = new URLSearchParams({ node: nodeId });
  return `${base}?${params.toString()}`;
}

export function buildChapterPath(
  chapterId: string,
  mode?: 'document' | 'diagram',
): string {
  const base = `${ROUTES.chaptersBase}/${encodeURIComponent(chapterId)}`;
  if (mode === 'diagram') {
    return `${base}?mode=diagram`;
  }
  return base;
}

export function buildExplorerPath(options?: {
  tab?: 'classes' | 'modules';
  query?: string;
  layer?: string;
}): string {
  if (!options) return ROUTES.explorer;
  const params = new URLSearchParams();
  if (options.tab && options.tab !== 'classes') params.set('tab', options.tab);
  if (options.query) params.set('q', options.query);
  if (options.layer && options.layer !== 'all') params.set('layer', options.layer);
  const qs = params.toString();
  return qs ? `${ROUTES.explorer}?${qs}` : ROUTES.explorer;
}

export function buildReviewPath(options?: {
  tab?: 'flashcards' | 'glossary';
  chapterId?: string;
}): string {
  if (!options) return ROUTES.review;
  const params = new URLSearchParams();
  if (options.tab && options.tab !== 'flashcards') params.set('tab', options.tab);
  if (options.chapterId && options.chapterId !== 'all') {
    params.set('chapter', options.chapterId);
  }
  const qs = params.toString();
  return qs ? `${ROUTES.review}?${qs}` : ROUTES.review;
}

export function buildResourcesPath(options?: {
  category?: string;
  query?: string;
}): string {
  if (!options) return ROUTES.resources;
  const params = new URLSearchParams();
  if (options.category && options.category !== 'all') {
    params.set('cat', options.category);
  }
  if (options.query) params.set('q', options.query);
  const qs = params.toString();
  return qs ? `${ROUTES.resources}?${qs}` : ROUTES.resources;
}
