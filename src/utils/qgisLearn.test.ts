import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { C4GraphDiagram, Manifest, SequenceFlowDiagram } from '../../docs/types';
import {
  buildDiagramBreadcrumb,
  computeC4GraphLayout,
  filterC4Diagram,
  findDiagramTargetForEntity,
  type LayoutRect,
} from './c4Layout';
import {
  formatMetricLabel,
  formatModuleKind,
  formatSkillLevel,
  isSupportedLanguage,
  loadLanguage,
  saveLanguage,
} from './i18n';
import {
  getC4TypeLabel,
  getEdgeKindLabel,
  getLayerLabel,
  getSequencePhaseLabel,
} from './layerTheme';
import { parseMarkdownDocument, slugifyHeading } from './markdown';
import { parseOfficialResources } from './resources';
import {
  buildChapterPath,
  buildDiagramPath,
  buildExplorerPath,
  buildResourcesPath,
  buildReviewPath,
} from './routes';
import {
  buildStudyExportPayload,
  buildStudyProgressPdf,
  serializeStudyExportJson,
} from './studyExport';
import {
  computeCompletionPercent,
  countSavedNotes,
  loadStudyProgress,
  saveStudyProgress,
  toggleItemInList,
  updateChapterNote,
  updateGeneralNotes,
} from './studyProgress';

const rootDir = process.cwd();
const manifest = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'docs/manifest.json'), 'utf8'),
) as Manifest;
const enManifest = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'docs/en/manifest.json'), 'utf8'),
) as Manifest;

const c4Diagrams: C4GraphDiagram[] = manifest.diagrams
  .filter((d) => d.kind === 'c4-graph')
  .map((d) => JSON.parse(fs.readFileSync(path.join(rootDir, d.file), 'utf8')) as C4GraphDiagram);

const enC4Diagrams: C4GraphDiagram[] = enManifest.diagrams
  .filter((d) => d.kind === 'c4-graph')
  .map((d) => JSON.parse(fs.readFileSync(path.join(rootDir, d.file), 'utf8')) as C4GraphDiagram);

const sequenceDiagrams: SequenceFlowDiagram[] = manifest.diagrams
  .filter((d) => d.kind === 'sequence-flow')
  .map(
    (d) =>
      JSON.parse(fs.readFileSync(path.join(rootDir, d.file), 'utf8')) as SequenceFlowDiagram,
  );

const enSequenceDiagrams: SequenceFlowDiagram[] = enManifest.diagrams
  .filter((d) => d.kind === 'sequence-flow')
  .map(
    (d) =>
      JSON.parse(fs.readFileSync(path.join(rootDir, d.file), 'utf8')) as SequenceFlowDiagram,
  );

function rectsOverlap(a: LayoutRect, b: LayoutRect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

test('C4 layout produces zero overlapping nodes and zero overlapping boundaries across all 9 C4 diagrams and views (IT and EN)', () => {
  assert.ok(c4Diagrams.length >= 9, 'Should include all 9 IT C4 graph diagrams');
  assert.equal(enC4Diagrams.length, c4Diagrams.length, 'EN should include all 9 C4 graph diagrams');

  for (const diagram of [...c4Diagrams, ...enC4Diagrams]) {
    const viewIds = diagram.available_views?.map((v) => v.id) ?? ['all'];
    for (const viewId of viewIds) {
      const layout = computeC4GraphLayout(diagram, viewId);
      assert.ok(layout.nodes.length > 0, `${diagram.id} (${viewId}) should have visible nodes`);

      for (let i = 0; i < layout.boundaries.length; i++) {
        for (let j = i + 1; j < layout.boundaries.length; j++) {
          const a = layout.boundaries[i];
          const b = layout.boundaries[j];
          assert.equal(
            rectsOverlap(a.rect, b.rect),
            false,
            `Boundaries ${a.boundary.id} and ${b.boundary.id} overlap in ${diagram.id} (${viewId})`,
          );
        }
      }

      for (let i = 0; i < layout.nodes.length; i++) {
        for (let j = i + 1; j < layout.nodes.length; j++) {
          const a = layout.nodes[i];
          const b = layout.nodes[j];
          assert.equal(
            rectsOverlap(a.absoluteRect, b.absoluteRect),
            false,
            `Nodes ${a.node.id} and ${b.node.id} overlap in ${diagram.id} (${viewId})`,
          );
        }
      }

      // Check zero overlapping edge labels on all diagrams with always-visible labels (<= 10 edges)
      if (layout.edges.length <= 10) {
        const labels = Object.values(layout.edgeLabels);
        assert.equal(labels.length, layout.edges.length);
        for (let i = 0; i < labels.length; i++) {
          for (let j = i + 1; j < labels.length; j++) {
            assert.equal(
              rectsOverlap(labels[i].rect, labels[j].rect),
              false,
              `Edge labels ${labels[i].edgeId} and ${labels[j].edgeId} overlap in ${diagram.id} (${viewId})`,
            );
          }
        }
      }
    }
  }
});

test('All sequence-flow diagrams (IT and EN) have valid participant references and contiguous step order', () => {
  assert.ok(sequenceDiagrams.length >= 2, 'Should include bootstrap and rendering sequences');
  assert.equal(enSequenceDiagrams.length, sequenceDiagrams.length);

  for (const seq of [...sequenceDiagrams, ...enSequenceDiagrams]) {
    const participantIds = new Set(seq.participants.map((p) => p.id));
    assert.ok(seq.steps.length >= 5, `${seq.id} should have steps`);
    seq.steps.forEach((step, idx) => {
      assert.equal(step.order, idx + 1, `${seq.id} step order should be contiguous`);
      assert.ok(participantIds.has(step.from), `${seq.id} step ${step.order} has unknown from`);
      assert.ok(participantIds.has(step.to), `${seq.id} step ${step.order} has unknown to`);
    });
  }
});

test('IT and EN manifests, diagrams, chapters, and official resources maintain full structural parity', () => {
  assert.deepEqual(
    enManifest.chapters.map((c) => c.id),
    manifest.chapters.map((c) => c.id),
  );
  assert.deepEqual(
    enManifest.diagrams.map((d) => ({
      id: d.id,
      kind: d.kind,
      c4_level: d.c4_level,
      parent_diagram_id: d.parent_diagram_id ?? null,
    })),
    manifest.diagrams.map((d) => ({
      id: d.id,
      kind: d.kind,
      c4_level: d.c4_level,
      parent_diagram_id: d.parent_diagram_id ?? null,
    })),
  );
  assert.deepEqual(
    enManifest.modules.map((m) => m.id),
    manifest.modules.map((m) => m.id),
  );
  assert.deepEqual(
    enManifest.classes.map((c) => c.name),
    manifest.classes.map((c) => c.name),
  );
  assert.deepEqual(
    enManifest.flashcards.map((f) => f.id),
    manifest.flashcards.map((f) => f.id),
  );
  assert.equal(enManifest.glossary.length, manifest.glossary.length);

  // Verify C4 graph node/edge/view ID parity
  const enC4ById = new Map(enC4Diagrams.map((d) => [d.id, d]));
  for (const itDiagram of c4Diagrams) {
    const enDiagram = enC4ById.get(itDiagram.id);
    assert.ok(enDiagram, `Missing EN C4 diagram ${itDiagram.id}`);
    assert.deepEqual(
      enDiagram.nodes.map((n) => n.id),
      itDiagram.nodes.map((n) => n.id),
      `Node ID mismatch in ${itDiagram.id}`,
    );
    assert.deepEqual(
      enDiagram.edges.map((e) => e.id),
      itDiagram.edges.map((e) => e.id),
      `Edge ID mismatch in ${itDiagram.id}`,
    );
    assert.deepEqual(
      (enDiagram.available_views ?? []).map((v) => v.id),
      (itDiagram.available_views ?? []).map((v) => v.id),
      `View ID mismatch in ${itDiagram.id}`,
    );
  }

  // Verify Sequence participant and step parity
  const enSeqById = new Map(enSequenceDiagrams.map((d) => [d.id, d]));
  for (const itSeq of sequenceDiagrams) {
    const enSeq = enSeqById.get(itSeq.id);
    assert.ok(enSeq, `Missing EN sequence diagram ${itSeq.id}`);
    assert.deepEqual(
      enSeq.participants.map((p) => p.id),
      itSeq.participants.map((p) => p.id),
    );
    assert.deepEqual(
      enSeq.steps.map((s) => ({ order: s.order, from: s.from, to: s.to, phase: s.phase })),
      itSeq.steps.map((s) => ({ order: s.order, from: s.from, to: s.to, phase: s.phase })),
    );
  }
});

test('C4 L2 places boundaries in canonical architectural stack order (domain above core above external)', () => {
  const l2 = c4Diagrams.find((d) => d.id === 'c4-l2-containers');
  assert.ok(l2);
  const layout = computeC4GraphLayout(l2, 'all');
  const yById = new Map(layout.boundaries.map((b) => [b.boundary.id, b.rect.y]));
  assert.ok((yById.get('b-apps') ?? 0) < (yById.get('b-bridges') ?? 0));
  assert.ok((yById.get('b-bridges') ?? 0) < (yById.get('b-ui') ?? 0));
  assert.ok((yById.get('b-ui') ?? 0) < (yById.get('b-domain') ?? 0));
  assert.ok((yById.get('b-domain') ?? 0) < (yById.get('b-core') ?? 0));
  assert.ok((yById.get('b-core') ?? 0) < (yById.get('b-ext') ?? 0));
});

test('filterC4Diagram filters headless view in C4 L2 without UI containers', () => {
  const l2 = c4Diagrams.find((d) => d.id === 'c4-l2-containers');
  assert.ok(l2);
  const headless = filterC4Diagram(l2, 'headless');
  const nodeIds = new Set(headless.nodes.map((n) => n.id));
  assert.ok(nodeIds.has('qgis_server'));
  assert.ok(nodeIds.has('qgis_process'));
  assert.ok(nodeIds.has('qgis_core'));
  assert.equal(nodeIds.has('qgis_gui'), false);
  assert.equal(nodeIds.has('qgis_app'), false);
  for (const edge of headless.edges) {
    assert.ok(nodeIds.has(edge.source) && nodeIds.has(edge.target));
  }
});

test('buildDiagramBreadcrumb walks nested parent_diagram_id up to L1', () => {
  const trail = buildDiagramBreadcrumb('c4-l3-rendering-sequence', manifest.diagrams);
  assert.deepEqual(
    trail.map((d) => d.id),
    ['c4-l1-context', 'c4-l2-containers', 'c4-l3-rendering-2d', 'c4-l3-rendering-sequence'],
  );
});

test('findDiagramTargetForEntity resolves modules to L2 and classes across Chapters 01–08 to L3 nodes', () => {
  const coreModule = findDiagramTargetForEntity(c4Diagrams, { moduleId: 'qgis_analysis' });
  assert.deepEqual(coreModule, { diagramId: 'c4-l2-containers', nodeId: 'qgis_analysis' });

  assert.deepEqual(findDiagramTargetForEntity(c4Diagrams, { className: 'QgsGeometry' }), {
    diagramId: 'c4-l3-data-model-providers',
    nodeId: 'qgs-geometry',
  });
  assert.deepEqual(findDiagramTargetForEntity(c4Diagrams, { className: 'QgsFeature' }), {
    diagramId: 'c4-l3-data-model-providers',
    nodeId: 'qgs-feature',
  });
  assert.deepEqual(findDiagramTargetForEntity(c4Diagrams, { className: 'QgsFeatureIterator' }), {
    diagramId: 'c4-l3-data-model-providers',
    nodeId: 'feature-iterator',
  });
  assert.equal(
    findDiagramTargetForEntity(c4Diagrams, { className: 'QgsLabelingEngine' })?.diagramId,
    'c4-l3-rendering-2d',
  );
  assert.equal(
    findDiagramTargetForEntity(c4Diagrams, { className: 'QgsPythonUtilsImpl' })?.diagramId,
    'c4-l3-pyqgis-plugins',
  );
  assert.equal(
    findDiagramTargetForEntity(c4Diagrams, { className: 'QgsNativeAlgorithms' })?.diagramId,
    'c4-l3-processing-analysis',
  );
  assert.equal(
    findDiagramTargetForEntity(c4Diagrams, { className: 'QgsFrameGraph' })?.diagramId,
    'c4-l3-3d-and-server',
  );
  assert.equal(
    findDiagramTargetForEntity(c4Diagrams, { className: 'QgsRenderChecker' })?.diagramId,
    'c4-l3-build-and-testing',
  );
});

test('route builders generate clean URLs and query strings', () => {
  assert.equal(buildDiagramPath('c4-l2-containers'), '/diagrammi/c4-l2-containers');
  assert.equal(
    buildDiagramPath('c4-l3-data-model-providers', 'qgs-geometry'),
    '/diagrammi/c4-l3-data-model-providers?node=qgs-geometry',
  );
  assert.equal(
    buildChapterPath('03-data-providers-e-modello-dati', 'diagram'),
    '/capitoli/03-data-providers-e-modello-dati?mode=diagram',
  );
  assert.equal(
    buildExplorerPath({ tab: 'classes', query: 'QgsGeometry' }),
    '/esploratore?q=QgsGeometry',
  );
  assert.equal(
    buildExplorerPath({ tab: 'modules', layer: 'core' }),
    '/esploratore?tab=modules&layer=core',
  );
  assert.equal(buildReviewPath({ tab: 'glossary' }), '/ripasso?tab=glossary');
  assert.equal(buildResourcesPath({ category: 'osgeo', query: 'gdal' }), '/risorse?cat=osgeo&q=gdal');
});

test('parseMarkdownDocument parses all 8 IT and EN chapters cleanly without raw frontmatter', () => {
  assert.equal(manifest.chapters.length, 8);
  for (const chapter of [...manifest.chapters, ...enManifest.chapters]) {
    const raw = fs.readFileSync(path.join(rootDir, chapter.file), 'utf8');
    const parsed = parseMarkdownDocument(raw);
    assert.equal(parsed.frontmatter.id, chapter.id);
    assert.ok(parsed.headings.length >= 4, `${chapter.file} should have section headings`);
    assert.equal(parsed.body.startsWith('---'), false, `${chapter.file} frontmatter should be stripped`);
  }
  assert.equal(slugifyHeading('5.1 `src/core` — Il cuore di QGIS'), '51-srccore-il-cuore-di-qgis');
});

test('parseOfficialResources parses all 4 categories in both IT and EN with identical category IDs and link counts', () => {
  const itRaw = fs.readFileSync(path.join(rootDir, 'docs/risorse_ufficiali.md'), 'utf8');
  const enRaw = fs.readFileSync(path.join(rootDir, 'docs/en/risorse_ufficiali.md'), 'utf8');
  const itCategories = parseOfficialResources(itRaw);
  const enCategories = parseOfficialResources(enRaw);

  assert.equal(itCategories.length, 4);
  assert.deepEqual(
    enCategories.map((c) => c.id),
    itCategories.map((c) => c.id),
  );
  assert.deepEqual(
    enCategories.map((c) => c.items.length),
    itCategories.map((c) => c.items.length),
  );

  for (const categories of [itCategories, enCategories]) {
    const totalLinks = categories.reduce((sum, cat) => sum + cat.items.length, 0);
    assert.ok(totalLinks >= 45, `Expected at least 45 official links, got ${totalLinks}`);
    for (const cat of categories) {
      for (const item of cat.items) {
        assert.ok(item.url.startsWith('https://'), `Invalid URL: ${item.url}`);
        assert.ok(item.name.length > 0);
        assert.ok(item.hostname.length > 0);
      }
    }
  }
});

test('i18n utilities persist language preference and localize labels cleanly', () => {
  const mem = new Map<string, string>();
  const fakeStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.equal(loadLanguage(fakeStorage), 'it');
  assert.equal(isSupportedLanguage('it'), true);
  assert.equal(isSupportedLanguage('en'), true);
  assert.equal(isSupportedLanguage('fr'), false);

  saveLanguage('en', fakeStorage);
  assert.equal(loadLanguage(fakeStorage), 'en');

  assert.equal(formatSkillLevel('base', 'it'), 'Base');
  assert.equal(formatSkillLevel('base', 'en'), 'Beginner');
  assert.equal(formatModuleKind('library', 'en'), 'C++ Library');
  assert.equal(formatMetricLabel('cpp_header_files', 'en'), 'C++/Header Files');
  assert.equal(getLayerLabel('core', 'en'), 'Headless Core Engine');
  assert.equal(getC4TypeLabel('person', 'en'), 'Person / Actor');
  assert.equal(getSequencePhaseLabel('profile', 'en'), 'User Profile');
  assert.equal(getEdgeKindLabel('depends_on', 'en'), 'Depends on');
});

test('studyProgress persists and toggles chapter, flashcard, and notes state cleanly', () => {
  const mem = new Map<string, string>();
  const fakeStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.deepEqual(loadStudyProgress(fakeStorage), {
    completedChapterIds: [],
    masteredFlashcardIds: [],
    chapterNotes: {},
    generalNotes: '',
  });

  let next = {
    completedChapterIds: toggleItemInList([], '01-panoramica-repository'),
    masteredFlashcardIds: toggleItemInList([], 'fc-01-01'),
    chapterNotes: {},
    generalNotes: '',
  };
  next = updateChapterNote(next, '01-panoramica-repository', 'qgis_core è completamente headless.');
  next = updateGeneralNotes(next, 'Rivedere QgsMapRendererParallelJob e PAL.');
  saveStudyProgress(next, fakeStorage);

  assert.deepEqual(loadStudyProgress(fakeStorage), next);
  assert.equal(countSavedNotes(next), 2);
  assert.equal(computeCompletionPercent(1, 2), 50);
  assert.equal(computeCompletionPercent(0, 0), 0);
});

test('studyExport builds valid JSON payload and readable PDF binary in both IT and EN', () => {
  const progress = updateGeneralNotes(
    updateChapterNote(
      {
        completedChapterIds: ['01-panoramica-repository', '04-rendering-2d-e-mapcanvas'],
        masteredFlashcardIds: ['fc-01-01', 'fc-04-01'],
        chapterNotes: {},
        generalNotes: '',
      },
      '04-rendering-2d-e-mapcanvas',
      'Snapshot QgsMapLayerRenderer lock-free tramite CoW.',
    ),
    'Obiettivo: padroneggiare rendering e provider C++.',
  );

  const itPayload = buildStudyExportPayload(
    progress,
    manifest,
    new Date('2026-12-29T12:00:00.000Z'),
    'it',
  );
  assert.equal(itPayload.language, 'it');
  assert.equal(itPayload.summary.chapters_completed, 2);
  assert.equal(itPayload.summary.chapters_total, 8);
  assert.equal(itPayload.summary.flashcards_mastered, 2);
  assert.equal(itPayload.summary.saved_notes_count, 2);

  const json = serializeStudyExportJson(itPayload);
  const parsed = JSON.parse(json) as typeof itPayload;
  assert.equal(parsed.general_notes, 'Obiettivo: padroneggiare rendering e provider C++.');
  const ch4 = parsed.chapters.find((c) => c.id === '04-rendering-2d-e-mapcanvas');
  assert.equal(ch4?.completed, true);
  assert.equal(ch4?.note, 'Snapshot QgsMapLayerRenderer lock-free tramite CoW.');

  const itPdfBuffer = buildStudyProgressPdf(itPayload, 'it').output('arraybuffer');
  assert.equal(Buffer.from(itPdfBuffer.slice(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(itPdfBuffer.byteLength > 2000, 'IT PDF output should contain formatted report content');

  const enPayload = buildStudyExportPayload(
    progress,
    enManifest,
    new Date('2026-12-29T12:00:00.000Z'),
    'en',
  );
  assert.equal(enPayload.language, 'en');
  assert.equal(enPayload.chapters[0]?.title, enManifest.chapters[0]?.title);
  const enPdfBuffer = buildStudyProgressPdf(enPayload, 'en').output('arraybuffer');
  assert.equal(Buffer.from(enPdfBuffer.slice(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(enPdfBuffer.byteLength > 2000, 'EN PDF output should contain formatted report content');
});
