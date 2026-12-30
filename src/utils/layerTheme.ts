import type { ArchitectureLayer, C4ElementType, SequenceStep } from '../../docs/types';

export interface LayerVisualStyle {
  label: string;
  shortLabel: string;
  accentHex: string;
  boundaryBg: string;
  boundaryBorder: string;
  boundaryTitleText: string;
  nodeBg: string;
  nodeBorder: string;
  nodeSelectedRing: string;
  tagText: string;
  dotColor: string;
}

export const LAYER_STYLES: Record<ArchitectureLayer, LayerVisualStyle> = {
  application: {
    label: 'Host Applicativi',
    shortLabel: 'Application',
    accentHex: '#1d4ed8',
    boundaryBg: 'bg-blue-50/70',
    boundaryBorder: 'border-blue-200',
    boundaryTitleText: 'text-blue-900',
    nodeBg: 'bg-white',
    nodeBorder: 'border-blue-300',
    nodeSelectedRing: 'ring-2 ring-blue-600 border-blue-600',
    tagText: 'text-blue-700',
    dotColor: '#1d4ed8',
  },
  bridge: {
    label: 'Bindings & Bridge',
    shortLabel: 'Bridge',
    accentHex: '#7c3aed',
    boundaryBg: 'bg-violet-50/70',
    boundaryBorder: 'border-violet-200',
    boundaryTitleText: 'text-violet-900',
    nodeBg: 'bg-white',
    nodeBorder: 'border-violet-300',
    nodeSelectedRing: 'ring-2 ring-violet-600 border-violet-600',
    tagText: 'text-violet-700',
    dotColor: '#7c3aed',
  },
  ui: {
    label: 'Librerie Grafiche UI',
    shortLabel: 'UI',
    accentHex: '#0284c7',
    boundaryBg: 'bg-sky-50/70',
    boundaryBorder: 'border-sky-200',
    boundaryTitleText: 'text-sky-900',
    nodeBg: 'bg-white',
    nodeBorder: 'border-sky-300',
    nodeSelectedRing: 'ring-2 ring-sky-600 border-sky-600',
    tagText: 'text-sky-700',
    dotColor: '#0284c7',
  },
  domain: {
    label: 'Analisi, Provider & Auth',
    shortLabel: 'Domain',
    accentHex: '#b45309',
    boundaryBg: 'bg-amber-50/70',
    boundaryBorder: 'border-amber-200',
    boundaryTitleText: 'text-amber-900',
    nodeBg: 'bg-white',
    nodeBorder: 'border-amber-300',
    nodeSelectedRing: 'ring-2 ring-amber-600 border-amber-600',
    tagText: 'text-amber-800',
    dotColor: '#b45309',
  },
  core: {
    label: 'Motore Core Headless',
    shortLabel: 'Core',
    accentHex: '#15803d',
    boundaryBg: 'bg-emerald-50/75',
    boundaryBorder: 'border-emerald-300',
    boundaryTitleText: 'text-emerald-950',
    nodeBg: 'bg-white',
    nodeBorder: 'border-emerald-400',
    nodeSelectedRing: 'ring-2 ring-emerald-700 border-emerald-700',
    tagText: 'text-emerald-800',
    dotColor: '#15803d',
  },
  external: {
    label: 'Attori & Sistemi Esterni',
    shortLabel: 'External',
    accentHex: '#475569',
    boundaryBg: 'bg-slate-100/80',
    boundaryBorder: 'border-slate-300',
    boundaryTitleText: 'text-slate-800',
    nodeBg: 'bg-white',
    nodeBorder: 'border-slate-300',
    nodeSelectedRing: 'ring-2 ring-slate-700 border-slate-700',
    tagText: 'text-slate-600',
    dotColor: '#475569',
  },
};

export const C4_TYPE_LABELS: Record<C4ElementType, string> = {
  person: 'Persona / Attore',
  system: 'Sistema Software',
  system_ext: 'Sistema Esterno',
  container: 'Container',
  component: 'Componente',
  database: 'Database / Storage',
};

export const SEQUENCE_PHASE_META: Record<
  SequenceStep['phase'],
  { label: string; textClass: string; bgClass: string; borderClass: string }
> = {
  bootstrap: {
    label: 'Bootstrap',
    textClass: 'text-blue-800',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  profile: {
    label: 'Profilo Utente',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
  },
  'core-init': {
    label: 'Init Core',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
  },
  'gui-init': {
    label: 'Init GUI & Python',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-200',
  },
  runtime: {
    label: 'Event Loop',
    textClass: 'text-violet-800',
    bgClass: 'bg-violet-50',
    borderClass: 'border-violet-200',
  },
  shutdown: {
    label: 'Shutdown',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
  },
};

export const EDGE_KIND_LABELS: Record<string, string> = {
  depends_on: 'Dipende da',
  calls: 'Invoca',
  syncs: 'Sincronizza',
  loads: 'Carica a runtime',
  embeds: 'Incorpora',
  uses: 'Utilizza',
};

const EN_LAYER_LABELS: Record<ArchitectureLayer, string> = {
  application: 'Application Hosts',
  bridge: 'Bindings & Bridges',
  ui: 'GUI Libraries',
  domain: 'Analysis, Providers & Auth',
  core: 'Headless Core Engine',
  external: 'External Actors & Systems',
};

const EN_C4_TYPE_LABELS: Record<C4ElementType, string> = {
  person: 'Person / Actor',
  system: 'Software System',
  system_ext: 'External System',
  container: 'Container',
  component: 'Component',
  database: 'Database / Storage',
};

const EN_SEQUENCE_PHASE_LABELS: Record<SequenceStep['phase'], string> = {
  bootstrap: 'Bootstrap',
  profile: 'User Profile',
  'core-init': 'Core Init',
  'gui-init': 'GUI & Python Init',
  runtime: 'Event Loop',
  shutdown: 'Shutdown',
};

const EN_EDGE_KIND_LABELS: Record<string, string> = {
  depends_on: 'Depends on',
  calls: 'Calls',
  syncs: 'Synchronizes',
  loads: 'Loads at runtime',
  embeds: 'Embeds',
  uses: 'Uses',
};

export function getLayerLabel(layer: ArchitectureLayer, lang: 'it' | 'en' = 'it'): string {
  return lang === 'en' ? EN_LAYER_LABELS[layer] : LAYER_STYLES[layer].label;
}

export function getC4TypeLabel(type: C4ElementType, lang: 'it' | 'en' = 'it'): string {
  return lang === 'en' ? EN_C4_TYPE_LABELS[type] : C4_TYPE_LABELS[type];
}

export function getSequencePhaseLabel(
  phase: SequenceStep['phase'],
  lang: 'it' | 'en' = 'it',
): string {
  return lang === 'en' ? EN_SEQUENCE_PHASE_LABELS[phase] : SEQUENCE_PHASE_META[phase].label;
}

export function getEdgeKindLabel(kind: string, lang: 'it' | 'en' = 'it'): string {
  return lang === 'en'
    ? (EN_EDGE_KIND_LABELS[kind] ?? kind)
    : (EDGE_KIND_LABELS[kind] ?? kind);
}
