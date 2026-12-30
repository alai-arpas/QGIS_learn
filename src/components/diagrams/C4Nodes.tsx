import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { ArrowDownRight } from 'lucide-react';
import type { DiagramBoundary, DiagramNode } from '../../../docs/types';
import { useLanguage } from '../../contexts/LanguageContext';
import { getC4TypeLabel, getLayerLabel, LAYER_STYLES } from '../../utils/layerTheme';

export interface C4BoundaryNodeData extends Record<string, unknown> {
  boundary: DiagramBoundary;
}

export interface C4ElementNodeData extends Record<string, unknown> {
  node: DiagramNode;
  isSelected: boolean;
  onDrillDown?: (diagramId: string) => void;
}

export type C4BoundaryFlowNode = Node<C4BoundaryNodeData, 'c4Boundary'>;
export type C4ElementFlowNode = Node<C4ElementNodeData, 'c4Node'>;

export function C4BoundaryNode({ data }: NodeProps<C4BoundaryFlowNode>) {
  const { boundary } = data;
  const style = LAYER_STYLES[boundary.layer];

  return (
    <div
      className={`h-full w-full rounded-xl border border-dashed ${style.boundaryBg} ${style.boundaryBorder} px-4 pt-2.5 select-none`}
      aria-label={`Boundary ${boundary.label}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className={`font-display text-xs font-semibold tracking-tight ${style.boundaryTitleText}`}>
          {boundary.label}
        </span>
        <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0">
          {style.shortLabel}
        </span>
      </div>
    </div>
  );
}

export function C4ElementNode({ data }: NodeProps<C4ElementFlowNode>) {
  const { lang, t } = useLanguage();
  const { node, isSelected, onDrillDown } = data;
  const style = LAYER_STYLES[node.layer];
  const hasDrillDown = Boolean(node.drill_down_diagram_id);

  return (
    <div
      className={`group relative h-full w-full rounded-lg border p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 ${style.nodeBg} ${
        isSelected
          ? style.nodeSelectedRing
          : `${style.nodeBorder} hover:border-slate-500 hover:shadow-[0_4px_12px_rgba(15,23,42,0.08)]`
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-white !bg-slate-400"
      />

      <div className="flex h-full flex-col justify-between gap-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className={`font-medium truncate ${style.tagText}`}>
            {getC4TypeLabel(node.c4_type, lang)}
          </span>
          {hasDrillDown && node.drill_down_diagram_id && onDrillDown ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDrillDown(node.drill_down_diagram_id!);
              }}
              aria-label={t.diagrams.drillDownAria(node.label)}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              <span>{t.diagrams.drillDown}</span>
              <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              {style.shortLabel}
            </span>
          )}
        </div>

        <div className="font-display text-[13px] font-semibold leading-snug text-slate-900 line-clamp-2">
          {node.label}
        </div>

        <div className="font-mono text-[11px] text-slate-500 truncate">
          {node.technology ?? node.qgis_paths?.[0] ?? getLayerLabel(node.layer, lang)}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-white !bg-slate-400"
      />
    </div>
  );
}
