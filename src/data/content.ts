import itManifestJson from '../../docs/manifest.json';
import enManifestJson from '../../docs/en/manifest.json';
import type {
  C4GraphDiagram,
  ChapterMeta,
  DiagramDocument,
  DiagramRegistryEntry,
  Manifest,
  SequenceFlowDiagram,
} from '../../docs/types';
import type { Language } from '../utils/i18n';

export interface ContentBundle {
  manifest: Manifest;
  allDiagramsById: Record<string, DiagramDocument>;
  c4GraphDiagrams: Record<string, C4GraphDiagram>;
  sequenceDiagrams: Record<string, SequenceFlowDiagram>;
  chapterMarkdownById: Record<string, string>;
  officialResourcesMarkdown: string;
}

const rawItDiagramModules = import.meta.glob<DiagramDocument>('../../docs/diagrams/*.json', {
  eager: true,
  import: 'default',
});

const rawEnDiagramModules = import.meta.glob<DiagramDocument>('../../docs/en/diagrams/*.json', {
  eager: true,
  import: 'default',
});

const rawItChapterModules = import.meta.glob<string>('../../docs/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const rawEnChapterModules = import.meta.glob<string>('../../docs/en/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

function buildContentBundle(
  rawManifest: Manifest,
  rawDiagrams: Record<string, DiagramDocument>,
  rawMarkdowns: Record<string, string>,
): ContentBundle {
  const allDiagramsById: Record<string, DiagramDocument> = {};
  const c4GraphDiagrams: Record<string, C4GraphDiagram> = {};
  const sequenceDiagrams: Record<string, SequenceFlowDiagram> = {};

  for (const doc of Object.values(rawDiagrams)) {
    if (!doc || typeof doc !== 'object' || !('id' in doc)) continue;
    allDiagramsById[doc.id] = doc;
    if (doc.kind === 'c4-graph') {
      c4GraphDiagrams[doc.id] = doc;
    } else if (doc.kind === 'sequence-flow') {
      sequenceDiagrams[doc.id] = doc;
    }
  }

  const chapterMarkdownById: Record<string, string> = {};
  for (const chapter of rawManifest.chapters) {
    const fileName = chapter.file.split('/').pop() ?? '';
    const matchedEntry = Object.entries(rawMarkdowns).find(([modPath]) =>
      modPath.endsWith(`/${fileName}`),
    );
    if (matchedEntry) {
      chapterMarkdownById[chapter.id] = matchedEntry[1];
    }
  }

  const resourcesEntry = Object.entries(rawMarkdowns).find(([modPath]) =>
    modPath.endsWith('/risorse_ufficiali.md'),
  );

  return {
    manifest: rawManifest,
    allDiagramsById,
    c4GraphDiagrams,
    sequenceDiagrams,
    chapterMarkdownById,
    officialResourcesMarkdown: resourcesEntry ? resourcesEntry[1] : '',
  };
}

const CONTENT_BUNDLES: Record<Language, ContentBundle> = {
  it: buildContentBundle(
    itManifestJson as Manifest,
    rawItDiagramModules,
    rawItChapterModules,
  ),
  en: buildContentBundle(
    enManifestJson as Manifest,
    rawEnDiagramModules,
    rawEnChapterModules,
  ),
};

export function getContentBundle(lang: Language): ContentBundle {
  return CONTENT_BUNDLES[lang] ?? CONTENT_BUNDLES.it;
}

// Default Italian exports preserved for compatibility
export const manifest = CONTENT_BUNDLES.it.manifest;
export const allDiagramsById = CONTENT_BUNDLES.it.allDiagramsById;
export const c4GraphDiagrams = CONTENT_BUNDLES.it.c4GraphDiagrams;
export const sequenceDiagrams = CONTENT_BUNDLES.it.sequenceDiagrams;
export const chapterMarkdownById = CONTENT_BUNDLES.it.chapterMarkdownById;
export const officialResourcesMarkdown = CONTENT_BUNDLES.it.officialResourcesMarkdown;

export function getDiagramShortLabel(
  entry: DiagramRegistryEntry,
  lang: Language = 'it',
): string {
  const knownByLang: Record<Language, Record<string, string>> = {
    it: {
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
    },
    en: {
      'c4-l1-context': 'L1 Context',
      'c4-l2-containers': 'L2 Containers',
      'c4-l3-core-bridges': 'L3 Core & Bridges',
      'c4-l3-bootstrap-sequence': 'L3 Startup Sequence',
      'c4-l3-data-model-providers': 'L3 Data Model & Providers',
      'c4-l3-rendering-2d': 'L3 2D Rendering & PAL',
      'c4-l3-rendering-sequence': 'L3 Render Sequence',
      'c4-l3-pyqgis-plugins': 'L3 PyQGIS & Plugins',
      'c4-l3-processing-analysis': 'L3 Processing & CLI',
      'c4-l3-3d-and-server': 'L3 QGIS 3D & Server',
      'c4-l3-build-and-testing': 'L3 Build & Test',
    },
  };

  if (knownByLang[lang][entry.id]) return knownByLang[lang][entry.id];

  const levelPrefix = entry.c4_level.split('-')[0];
  const cleaned = entry.title
    .replace(/^QGIS\s*[—–-]\s*C4\s+(?:Livello|Level)\s+\d+:\s*/i, '')
    .trim();
  const short = cleaned.length > 26 ? `${cleaned.slice(0, 24).trim()}…` : cleaned;
  return `${levelPrefix} ${short}`;
}

export function getChapterShortLabel(
  chapter: ChapterMeta,
  lang: Language = 'it',
): string {
  const knownByLang: Record<Language, Record<string, string>> = {
    it: {
      '01-panoramica-repository': 'Panoramica Repository',
      '02-avvio-e-fondamenti-core': 'Avvio e Fondamenti Core',
      '03-data-providers-e-modello-dati': 'Data Providers e Modello Dati',
      '04-rendering-2d-e-mapcanvas': 'Rendering 2D, PAL e MapCanvas',
      '05-bindings-pyqgis-e-plugin': 'Bindings PyQGIS e Plugin',
      '06-analysis-processing-e-cli': 'Processing e qgis_process CLI',
      '07-qgis-3d-e-server': 'QGIS 3D e QGIS Server',
      '08-build-cmake-vcpkg-e-test': 'Build CMake, vcpkg e Test',
    },
    en: {
      '01-panoramica-repository': 'Repository Overview',
      '02-avvio-e-fondamenti-core': 'Startup & Core Fundamentals',
      '03-data-providers-e-modello-dati': 'Data Providers & Data Model',
      '04-rendering-2d-e-mapcanvas': '2D Rendering, PAL & MapCanvas',
      '05-bindings-pyqgis-e-plugin': 'PyQGIS Bindings & Plugins',
      '06-analysis-processing-e-cli': 'Processing & qgis_process CLI',
      '07-qgis-3d-e-server': 'QGIS 3D & QGIS Server',
      '08-build-cmake-vcpkg-e-test': 'CMake, vcpkg & Test Suite',
    },
  };

  if (knownByLang[lang][chapter.id]) return knownByLang[lang][chapter.id];

  return chapter.title.length > 32 ? `${chapter.title.slice(0, 30).trim()}…` : chapter.title;
}
