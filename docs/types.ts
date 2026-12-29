/**
 * Tipi TypeScript ufficiali per l'app didattica QGIS Learn (React + TypeScript).
 * Allineati a `docs/manifest.json` e `docs/diagrams/*.json`.
 */

export type SkillLevel = "base" | "intermedio" | "avanzato";
export type ChapterStatus = "completed" | "in_progress" | "planned";

export type ArchitectureLayer =
  | "external"
  | "application"
  | "bridge"
  | "ui"
  | "domain"
  | "core";

export type C4Level = "L1-Context" | "L2-Container" | "L3-Component" | "L4-Code";

export type DiagramKind = "c4-graph" | "sequence-flow";

export interface AppTargetConfig {
  framework: "React";
  language: "TypeScript";
  spec_file: string;
  types_file: string;
  github_diagram_format: "Mermaid C4";
  app_diagram_format: "Structured JSON (C4 Graph & Sequence Flow)";
  recommended_renderers: string[];
  required_ux_features: string[];
}

export interface ProjectMeta {
  name: string;
  description: string;
  qgis_version: string;
  qgis_branch: string;
  qgis_commit: string;
  policy_note: string;
}

export interface ChapterMeta {
  id: string;
  order: number;
  file: string;
  status: ChapterStatus;
  title: string;
  subtitle: string;
  level: SkillLevel;
  estimated_minutes: number;
  prerequisites: string[];
  tags: string[];
  qgis_paths: string[];
  key_classes: string[];
  diagram_ids: string[];
}

export interface PlannedChapterMeta {
  id: string;
  order: number;
  title: string;
  prerequisites: string[];
}

export interface ModuleInfo {
  id: string;
  path: string;
  layer: ArchitectureLayer;
  kind: "library" | "plugins" | "bindings" | "executable" | "library_and_executable";
  cpp_header_files?: number;
  ui_files?: number;
  py_files?: number;
  sip_files?: number;
  summary: string;
  depends_on: string[];
}

export interface ClassCard {
  name: string;
  module: string;
  header: string;
  role: string;
  chapters: string[];
  related: string[];
}

export interface GlossaryEntry {
  term: string;
  definition: string;
}

export interface Flashcard {
  id: string;
  chapter_id: string;
  question: string;
  answer: string;
}

export interface DiagramRegistryEntry {
  id: string;
  title: string;
  c4_level: C4Level;
  kind: DiagramKind;
  file: string;
  chapter_ids: string[];
  parent_diagram_id?: string | null;
  summary: string;
}

export interface Manifest {
  schema_version: string;
  project: ProjectMeta;
  app_target: AppTargetConfig;
  chapters: ChapterMeta[];
  planned_chapters: PlannedChapterMeta[];
  diagrams: DiagramRegistryEntry[];
  modules: ModuleInfo[];
  classes: ClassCard[];
  glossary: GlossaryEntry[];
  flashcards: Flashcard[];
}

// ============================================================================
// Diagrammi Strutturati (`docs/diagrams/*.json`)
// ============================================================================

export type C4ElementType =
  | "person"
  | "system"
  | "system_ext"
  | "container"
  | "component"
  | "database";

export interface DiagramBoundary {
  id: string;
  label: string;
  layer: ArchitectureLayer;
  description?: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  c4_type: C4ElementType;
  layer: ArchitectureLayer;
  boundary_id?: string;
  technology?: string;
  description: string;
  qgis_paths?: string[];
  metrics?: Record<string, number | string>;
  related_classes?: string[];
  chapter_ids?: string[];
  /** Se presente, cliccando il nodo l'app consente il drill-down a questo diagramma C4 */
  drill_down_diagram_id?: string;
  /** Tag usati per i filtri dell'app (es. "headless", "desktop", "pyqgis", "3d") */
  views?: string[];
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  technology?: string;
  kind?: "depends_on" | "calls" | "syncs" | "loads" | "embeds" | "uses";
  bidirectional?: boolean;
  views?: string[];
}

export interface C4GraphDiagram {
  schema_version: string;
  id: string;
  title: string;
  subtitle: string;
  c4_level: C4Level;
  kind: "c4-graph";
  parent_diagram_id?: string | null;
  chapter_ids: string[];
  available_views?: { id: string; label: string; description: string }[];
  boundaries: DiagramBoundary[];
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface SequenceParticipant {
  id: string;
  label: string;
  module: string;
  layer: ArchitectureLayer;
  description: string;
}

export interface SequenceStep {
  order: number;
  phase: "bootstrap" | "profile" | "core-init" | "gui-init" | "runtime" | "shutdown";
  from: string;
  to: string;
  action: string;
  detail: string;
  source_ref?: string;
  key_classes?: string[];
  callout?: string;
}

export interface SequenceFlowDiagram {
  schema_version: string;
  id: string;
  title: string;
  subtitle: string;
  c4_level: C4Level;
  kind: "sequence-flow";
  parent_diagram_id?: string | null;
  chapter_ids: string[];
  participants: SequenceParticipant[];
  steps: SequenceStep[];
}

export type DiagramDocument = C4GraphDiagram | SequenceFlowDiagram;
