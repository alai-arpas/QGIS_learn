import dagre from 'dagre';
import type {
  C4GraphDiagram,
  DiagramBoundary,
  DiagramEdge,
  DiagramNode,
  DiagramRegistryEntry,
} from '../../docs/types';

export const NODE_WIDTH = 256;
export const NODE_HEIGHT = 114;
export const NODE_GAP_X = 28;
export const NODE_GAP_Y = 24;
export const BOUNDARY_PAD_X = 24;
export const BOUNDARY_HEADER_H = 44;
export const BOUNDARY_PAD_BOTTOM = 22;
export const BOUNDARY_GAP_X = 40;
export const BOUNDARY_GAP_Y = 76;

export interface FilteredC4Data {
  boundaries: DiagramBoundary[];
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface LayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PositionedBoundary {
  boundary: DiagramBoundary;
  rect: LayoutRect;
}

export interface PositionedNode {
  node: DiagramNode;
  /** Position relative to parent boundary if boundary_id is present, otherwise absolute */
  relativePosition: { x: number; y: number };
  /** Absolute canvas rectangle for collision checks and centering */
  absoluteRect: LayoutRect;
}

export interface ComputedC4Layout {
  boundaries: PositionedBoundary[];
  nodes: PositionedNode[];
  edges: DiagramEdge[];
  canvasBounds: { width: number; height: number };
}

export function filterC4Diagram(diagram: C4GraphDiagram, viewId: string): FilteredC4Data {
  const normalizedView = viewId || 'all';
  const visibleNodes = diagram.nodes.filter((node) => {
    if (normalizedView === 'all') return true;
    if (!node.views || node.views.length === 0) return true;
    return node.views.includes(normalizedView);
  });

  const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = diagram.edges.filter((edge) => {
    if (!visibleNodeIds.has(edge.source) || !visibleNodeIds.has(edge.target)) {
      return false;
    }
    if (normalizedView === 'all') return true;
    if (!edge.views || edge.views.length === 0) return true;
    return edge.views.includes(normalizedView);
  });

  const activeBoundaryIds = new Set(
    visibleNodes.map((n) => n.boundary_id).filter((id): id is string => Boolean(id)),
  );
  const visibleBoundaries = diagram.boundaries.filter((b) => activeBoundaryIds.has(b.id));

  return {
    boundaries: visibleBoundaries,
    nodes: visibleNodes,
    edges: visibleEdges,
  };
}

const LAYER_TIER_RANK: Record<string, number> = {
  application: 0,
  bridge: 1,
  ui: 2,
  domain: 3,
  core: 4,
  external: 5,
};

function getBoundaryOrder(
  diagramId: string,
  boundaries: DiagramBoundary[],
  nodes: DiagramNode[],
  edges: DiagramEdge[],
): DiagramBoundary[][] {
  if (boundaries.length === 0) return [];

  // For L1 Context (Actors -> System -> External Data), preserve the clean 3-row flow via dagre
  if (diagramId === 'c4-l1-context') {
    const nodeToBoundary = new Map<string, string>();
    for (const node of nodes) {
      if (node.boundary_id) nodeToBoundary.set(node.id, node.boundary_id);
    }

    const g = new dagre.graphlib.Graph();
    g.setGraph({ rankdir: 'TB', ranksep: 80, nodesep: 60 });
    g.setDefaultEdgeLabel(() => ({}));

    for (const b of boundaries) {
      g.setNode(b.id, { width: 200, height: 100 });
    }

    const addedPairs = new Set<string>();
    for (const edge of edges) {
      const srcB = nodeToBoundary.get(edge.source);
      const tgtB = nodeToBoundary.get(edge.target);
      if (srcB && tgtB && srcB !== tgtB) {
        const pairKey = `${srcB}->${tgtB}`;
        if (!addedPairs.has(pairKey)) {
          addedPairs.add(pairKey);
          g.setEdge(srcB, tgtB);
        }
      }
    }

    dagre.layout(g);
    const indexMap = new Map(boundaries.map((b, idx) => [b.id, idx]));
    const yGroups = new Map<number, DiagramBoundary[]>();
    for (const b of boundaries) {
      const pos = g.node(b.id);
      const yBucket = pos ? Math.round(pos.y / 40) * 40 : 0;
      const list = yGroups.get(yBucket) ?? [];
      list.push(b);
      yGroups.set(yBucket, list);
    }

    return Array.from(yGroups.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, group]) =>
        group.sort((a, b) => (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0)),
      );
  }

  // For L2 Containers & L3 Components, group strictly by architectural layer tier
  // so domain->core->external never invert when bidirectional/plugin edges exist.
  // If a single tier has >2 boundaries (e.g. 4 core sub-boundaries in L3 Data Model),
  // wrap them into balanced rows of max 2 boundaries so the canvas stays well-proportioned.
  const tiersByRank = new Map<number, DiagramBoundary[]>();
  for (const b of boundaries) {
    const rank = LAYER_TIER_RANK[b.layer] ?? 99;
    const list = tiersByRank.get(rank) ?? [];
    list.push(b);
    tiersByRank.set(rank, list);
  }

  const result: DiagramBoundary[][] = [];
  for (const [, group] of Array.from(tiersByRank.entries()).sort((a, b) => a[0] - b[0])) {
    if (group.length <= 2) {
      result.push(group);
    } else {
      for (let i = 0; i < group.length; i += 2) {
        result.push(group.slice(i, i + 2));
      }
    }
  }

  return result;
}

export function computeC4GraphLayout(
  diagram: C4GraphDiagram,
  viewId = 'all',
): ComputedC4Layout {
  const filtered = filterC4Diagram(diagram, viewId);
  const { boundaries, nodes, edges } = filtered;

  // Group nodes by boundary
  const nodesByBoundary = new Map<string, DiagramNode[]>();
  const orphanNodes: DiagramNode[] = [];
  for (const node of nodes) {
    if (node.boundary_id) {
      const list = nodesByBoundary.get(node.boundary_id) ?? [];
      list.push(node);
      nodesByBoundary.set(node.boundary_id, list);
    } else {
      orphanNodes.push(node);
    }
  }

  // Compute local size and local child positions for each boundary
  interface LocalBoundaryLayout {
    boundary: DiagramBoundary;
    width: number;
    height: number;
    children: { node: DiagramNode; relX: number; relY: number }[];
  }

  const localLayouts = new Map<string, LocalBoundaryLayout>();

  for (const boundary of boundaries) {
    const members = nodesByBoundary.get(boundary.id) ?? [];
    const maxCols = members.length <= 4 ? members.length : Math.ceil(members.length / 2);
    const cols = Math.max(1, maxCols);
    const rows = Math.max(1, Math.ceil(members.length / cols));

    const innerWidth = cols * NODE_WIDTH + Math.max(0, cols - 1) * NODE_GAP_X;
    const innerHeight = rows * NODE_HEIGHT + Math.max(0, rows - 1) * NODE_GAP_Y;

    const width = Math.max(innerWidth + BOUNDARY_PAD_X * 2, 320);
    const height = BOUNDARY_HEADER_H + innerHeight + BOUNDARY_PAD_BOTTOM;

    const children = members.map((node, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const nodesInThisRow =
        row === rows - 1 ? members.length - row * cols : cols;
      const rowWidth =
        nodesInThisRow * NODE_WIDTH + Math.max(0, nodesInThisRow - 1) * NODE_GAP_X;
      const rowStartX = (width - rowWidth) / 2;

      const relX = rowStartX + col * (NODE_WIDTH + NODE_GAP_X);
      const relY = BOUNDARY_HEADER_H + row * (NODE_HEIGHT + NODE_GAP_Y);
      return { node, relX, relY };
    });

    localLayouts.set(boundary.id, { boundary, width, height, children });
  }

  // Tier boundaries vertically using dagre rank order, centering each row horizontally
  const tiers = getBoundaryOrder(diagram.id, boundaries, nodes, edges);

  // Measure widest tier so we can center all tiers cleanly starting at x >= 0
  const tierWidths = tiers.map((tier) => {
    const totalW = tier.reduce((sum, b) => sum + (localLayouts.get(b.id)?.width ?? 320), 0);
    return totalW + Math.max(0, tier.length - 1) * BOUNDARY_GAP_X;
  });

  const maxCanvasWidth = Math.max(960, ...tierWidths);

  const positionedBoundaries: PositionedBoundary[] = [];
  const positionedNodes: PositionedNode[] = [];

  let cursorY = 24;

  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    const rowWidth = tierWidths[t];
    let cursorX = Math.round((maxCanvasWidth - rowWidth) / 2);
    let maxRowHeight = 0;

    for (const boundary of tier) {
      const local = localLayouts.get(boundary.id);
      if (!local) continue;

      const bRect: LayoutRect = {
        x: cursorX,
        y: cursorY,
        width: local.width,
        height: local.height,
      };
      positionedBoundaries.push({ boundary, rect: bRect });

      for (const child of local.children) {
        positionedNodes.push({
          node: child.node,
          relativePosition: { x: child.relX, y: child.relY },
          absoluteRect: {
            x: bRect.x + child.relX,
            y: bRect.y + child.relY,
            width: NODE_WIDTH,
            height: NODE_HEIGHT,
          },
        });
      }

      cursorX += local.width + BOUNDARY_GAP_X;
      maxRowHeight = Math.max(maxRowHeight, local.height);
    }

    cursorY += maxRowHeight + BOUNDARY_GAP_Y;
  }

  // Handle any orphan nodes outside boundaries
  if (orphanNodes.length > 0) {
    const rowW =
      orphanNodes.length * NODE_WIDTH + Math.max(0, orphanNodes.length - 1) * NODE_GAP_X;
    let ox = Math.round((maxCanvasWidth - rowW) / 2);
    for (const node of orphanNodes) {
      positionedNodes.push({
        node,
        relativePosition: { x: ox, y: cursorY },
        absoluteRect: { x: ox, y: cursorY, width: NODE_WIDTH, height: NODE_HEIGHT },
      });
      ox += NODE_WIDTH + NODE_GAP_X;
    }
    cursorY += NODE_HEIGHT + BOUNDARY_GAP_Y;
  }

  return {
    boundaries: positionedBoundaries,
    nodes: positionedNodes,
    edges,
    canvasBounds: { width: maxCanvasWidth + 48, height: cursorY },
  };
}

export function buildDiagramBreadcrumb(
  diagramId: string,
  registry: DiagramRegistryEntry[],
): DiagramRegistryEntry[] {
  const byId = new Map(registry.map((entry) => [entry.id, entry]));
  const chain: DiagramRegistryEntry[] = [];
  const visited = new Set<string>();

  let current = byId.get(diagramId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.unshift(current);
    current = current.parent_diagram_id ? byId.get(current.parent_diagram_id) : undefined;
  }

  return chain;
}

export function findDiagramTargetForEntity(
  diagrams: C4GraphDiagram[],
  query: { moduleId?: string; className?: string },
): { diagramId: string; nodeId: string } | null {
  // Prefer deeper (more detailed) C4 levels when searching for a class, or L2 for modules
  const sorted = [...diagrams].sort((a, b) => {
    if (query.className) {
      return b.c4_level.localeCompare(a.c4_level);
    }
    // For module IDs, L2-Container matches module IDs directly
    if (a.c4_level === 'L2-Container') return -1;
    if (b.c4_level === 'L2-Container') return 1;
    return a.c4_level.localeCompare(b.c4_level);
  });

  for (const diagram of sorted) {
    if (query.moduleId) {
      const exact = diagram.nodes.find((n) => n.id === query.moduleId);
      if (exact) return { diagramId: diagram.id, nodeId: exact.id };
    }
    if (query.className) {
      const lower = query.className.toLowerCase();
      const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRegex = new RegExp(`\\b${escaped}\\b`, 'i');

      const exactLabel = diagram.nodes.find((n) => n.label.toLowerCase() === lower);
      if (exactLabel) return { diagramId: diagram.id, nodeId: exactLabel.id };

      const wordBoundaryLabel = diagram.nodes.find((n) => wordRegex.test(n.label));
      if (wordBoundaryLabel) return { diagramId: diagram.id, nodeId: wordBoundaryLabel.id };

      const primaryRelated = diagram.nodes.find(
        (n) => n.related_classes?.[0]?.toLowerCase() === lower,
      );
      if (primaryRelated) return { diagramId: diagram.id, nodeId: primaryRelated.id };

      const byRelated = diagram.nodes.find((n) =>
        n.related_classes?.some((c) => c.toLowerCase() === lower),
      );
      if (byRelated) return { diagramId: diagram.id, nodeId: byRelated.id };

      const bySubstring = diagram.nodes.find((n) => n.label.toLowerCase().includes(lower));
      if (bySubstring) return { diagramId: diagram.id, nodeId: bySubstring.id };
    }
  }

  return null;
}
