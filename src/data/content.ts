import manifestJson from '../../docs/manifest.json';
import c4L1Json from '../../docs/diagrams/c4_l1_context.json';
import c4L2Json from '../../docs/diagrams/c4_l2_containers.json';
import c4L3CoreJson from '../../docs/diagrams/c4_l3_core_bridges.json';
import c4L3BootstrapJson from '../../docs/diagrams/c4_l3_bootstrap_sequence.json';
import chapter01Raw from '../../docs/01_panoramica_repository.md?raw';
import chapter02Raw from '../../docs/02_avvio_e_fondamenti_core.md?raw';
import type {
  C4GraphDiagram,
  DiagramDocument,
  Manifest,
  SequenceFlowDiagram,
} from '../../docs/types';

export const manifest = manifestJson as Manifest;

export const c4GraphDiagrams: Record<string, C4GraphDiagram> = {
  'c4-l1-context': c4L1Json as C4GraphDiagram,
  'c4-l2-containers': c4L2Json as C4GraphDiagram,
  'c4-l3-core-bridges': c4L3CoreJson as C4GraphDiagram,
};

export const sequenceDiagrams: Record<string, SequenceFlowDiagram> = {
  'c4-l3-bootstrap-sequence': c4L3BootstrapJson as SequenceFlowDiagram,
};

export const allDiagramsById: Record<string, DiagramDocument> = {
  ...c4GraphDiagrams,
  ...sequenceDiagrams,
};

export const chapterMarkdownById: Record<string, string> = {
  '01-panoramica-repository': chapter01Raw,
  '02-avvio-e-fondamenti-core': chapter02Raw,
};
