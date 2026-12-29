import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { C4GraphDiagram, Manifest } from '../../docs/types';
import {
  buildDiagramBreadcrumb,
  computeC4GraphLayout,
  filterC4Diagram,
  findDiagramTargetForEntity,
  type LayoutRect,
} from './c4Layout';
import { parseMarkdownDocument, slugifyHeading } from './markdown';
import {
  computeCompletionPercent,
  loadStudyProgress,
  saveStudyProgress,
  toggleItemInList,
} from './studyProgress';

const rootDir = process.cwd();
const manifest = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'docs/manifest.json'), 'utf8'),
) as Manifest;

const c4Diagrams: C4GraphDiagram[] = [
  'docs/diagrams/c4_l1_context.json',
  'docs/diagrams/c4_l2_containers.json',
  'docs/diagrams/c4_l3_core_bridges.json',
].map((rel) => JSON.parse(fs.readFileSync(path.join(rootDir, rel), 'utf8')) as C4GraphDiagram);

function rectsOverlap(a: LayoutRect, b: LayoutRect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

test('C4 layout produces zero overlapping nodes and zero overlapping boundaries across all diagrams and views', () => {
  for (const diagram of c4Diagrams) {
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
    }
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

test('buildDiagramBreadcrumb walks parent_diagram_id from L3 up to L1', () => {
  const trail = buildDiagramBreadcrumb('c4-l3-core-bridges', manifest.diagrams);
  assert.deepEqual(
    trail.map((d) => d.id),
    ['c4-l1-context', 'c4-l2-containers', 'c4-l3-core-bridges'],
  );
});

test('findDiagramTargetForEntity resolves modules to L2 and classes to L3/L2 nodes', () => {
  const coreModule = findDiagramTargetForEntity(c4Diagrams, { moduleId: 'qgis_analysis' });
  assert.deepEqual(coreModule, { diagramId: 'c4-l2-containers', nodeId: 'qgis_analysis' });

  const projectClass = findDiagramTargetForEntity(c4Diagrams, { className: 'QgsProject' });
  assert.deepEqual(projectClass, { diagramId: 'c4-l3-core-bridges', nodeId: 'qgs-project' });
});

test('parseMarkdownDocument parses YAML frontmatter and extracts headings without code fences', () => {
  const raw = fs.readFileSync(path.join(rootDir, 'docs/01_panoramica_repository.md'), 'utf8');
  const parsed = parseMarkdownDocument(raw);
  assert.equal(parsed.frontmatter.id, '01-panoramica-repository');
  assert.ok(Array.isArray(parsed.frontmatter.key_classes));
  assert.ok(parsed.headings.length >= 5);
  assert.equal(parsed.body.startsWith('---'), false);
  assert.equal(slugifyHeading('5.1 `src/core` — Il cuore di QGIS'), '51-srccore-il-cuore-di-qgis');
});

test('studyProgress persists and toggles chapter & flashcard state cleanly', () => {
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
  });

  const next = {
    completedChapterIds: toggleItemInList([], '01-panoramica-repository'),
    masteredFlashcardIds: toggleItemInList([], 'fc-01-01'),
  };
  saveStudyProgress(next, fakeStorage);
  assert.deepEqual(loadStudyProgress(fakeStorage), next);
  assert.equal(computeCompletionPercent(1, 2), 50);
  assert.equal(computeCompletionPercent(0, 0), 0);
});
