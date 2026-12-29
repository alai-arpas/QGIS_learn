import manifestJson from '../../docs/manifest.json';
import type {
  C4GraphDiagram,
  ChapterMeta,
  DiagramDocument,
  DiagramRegistryEntry,
  Manifest,
  SequenceFlowDiagram,
} from '../../docs/types';

export const manifest = manifestJson as Manifest;

const rawDiagramModules = import.meta.glob<DiagramDocument>('../../docs/diagrams/*.json', {
  eager: true,
  import: 'default',
});

const rawChapterModules = import.meta.glob<string>('../../docs/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const allDiagramsMap: Record<string, DiagramDocument> = {};
const c4Map: Record<string, C4GraphDiagram> = {};
const sequenceMap: Record<string, SequenceFlowDiagram> = {};

for (const doc of Object.values(rawDiagramModules)) {
  if (!doc || typeof doc !== 'object' || !('id' in doc)) continue;
  allDiagramsMap[doc.id] = doc;
  if (doc.kind === 'c4-graph') {
    c4Map[doc.id] = doc;
  } else if (doc.kind === 'sequence-flow') {
    sequenceMap[doc.id] = doc;
  }
}

export const allDiagramsById: Record<string, DiagramDocument> = allDiagramsMap;
export const c4GraphDiagrams: Record<string, C4GraphDiagram> = c4Map;
export const sequenceDiagrams: Record<string, SequenceFlowDiagram> = sequenceMap;

const chapterMdMap: Record<string, string> = {};
for (const chapter of manifest.chapters) {
  const fileName = chapter.file.replace(/^docs\//, '');
  const matchedEntry = Object.entries(rawChapterModules).find(([modPath]) =>
    modPath.endsWith(`/${fileName}`),
  );
  if (matchedEntry) {
    chapterMdMap[chapter.id] = matchedEntry[1];
  }
}

export const chapterMarkdownById: Record<string, string> = chapterMdMap;

const resourcesEntry = Object.entries(rawChapterModules).find(([modPath]) =>
  modPath.endsWith('/risorse_ufficiali.md'),
);
export const officialResourcesMarkdown: string = resourcesEntry ? resourcesEntry[1] : '';

export function getDiagramShortLabel(entry: DiagramRegistryEntry): string {
  const known: Record<string, string> = {
    'c4-l1-context': 'L1 Contesto',
    'c4-l2-containers': 'L2 Container',
    'c4-l3-core-bridges': 'L3 Core & Bridge',
    'c4-l3-bootstrap-sequence': 'L3 Sequenza Avvio',
    'c4-l3-data-model-providers': 'L3 Data Model & Providers',
    'c4-l3-rendering-2d': 'L3 Rendering 2D & PAL',
    'c4-l3-rendering-sequence': 'L3 Sequenza Rendering',
    'c4-l3-pyqgis-plugins': 'L3 PyQGIS & Plugin',
    'c4-l3-processing-analysis': 'L3 Processing & CLI',
    'c4-l3-3d-and-server': 'L3 QGIS 3D & Server',
    'c4-l3-build-and-testing': 'L3 Build & Test',
  };
  if (known[entry.id]) return known[entry.id];

  const levelPrefix = entry.c4_level.split('-')[0];
  const cleaned = entry.title
    .replace(/^QGIS\s*[—–-]\s*C4\s+Livello\s+\d+:\s*/i, '')
    .trim();
  const short = cleaned.length > 26 ? `${cleaned.slice(0, 24).trim()}…` : cleaned;
  return `${levelPrefix} ${short}`;
}

export function getChapterShortLabel(chapter: ChapterMeta): string {
  const known: Record<string, string> = {
    '01-panoramica-repository': 'Panoramica Repository',
    '02-avvio-e-fondamenti-core': 'Avvio e Fondamenti Core',
    '03-data-providers-e-modello-dati': 'Data Providers e Modello Dati',
    '04-rendering-2d-e-mapcanvas': 'Rendering 2D, PAL e MapCanvas',
    '05-bindings-pyqgis-e-plugin': 'Bindings PyQGIS e Plugin',
    '06-analysis-processing-e-cli': 'Processing e qgis_process CLI',
    '07-qgis-3d-e-server': 'QGIS 3D e QGIS Server',
    '08-build-cmake-vcpkg-e-test': 'Build CMake, vcpkg e Test',
  };
  if (known[chapter.id]) return known[chapter.id];

  return chapter.title.length > 32 ? `${chapter.title.slice(0, 30).trim()}…` : chapter.title;
}
