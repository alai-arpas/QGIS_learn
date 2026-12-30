import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { EDGE_LABEL_MAX_WIDTH } from '../../utils/c4Layout';

export interface C4EdgeData extends Record<string, unknown> {
  labelText: string;
  showLabel: boolean;
  labelX?: number;
  labelY?: number;
  isHighlighted?: boolean;
  isDimmed?: boolean;
  onSelectEdge?: (edgeId: string) => void;
}

export type C4FlowEdge = Edge<C4EdgeData, 'c4Edge'>;

export function C4Edge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  markerStart,
  data,
}: EdgeProps<C4FlowEdge>) {
  const [edgePath, defaultLabelX, defaultLabelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const labelX = data?.labelX ?? defaultLabelX;
  const labelY = data?.labelY ?? defaultLabelY;
  const showLabel = Boolean(data?.showLabel && data?.labelText);
  const isHighlighted = Boolean(data?.isHighlighted);
  const isDimmed = Boolean(data?.isDimmed);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={style}
        markerEnd={markerEnd}
        markerStart={markerStart}
      />
      {showLabel && (
        <EdgeLabelRenderer>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data?.onSelectEdge?.(id);
            }}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              maxWidth: `${EDGE_LABEL_MAX_WIDTH}px`,
              pointerEvents: 'all',
              zIndex: isHighlighted ? 40 : 15,
            }}
            className={`nodrag nopan cursor-pointer rounded-md border px-2.5 py-1 text-center text-[11px] leading-snug transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              isHighlighted
                ? 'border-emerald-600 bg-white font-semibold text-slate-900 shadow-sm ring-2 ring-emerald-600/15'
                : isDimmed
                  ? 'border-slate-200 bg-white/95 font-medium text-slate-600 opacity-75 hover:opacity-100'
                  : 'border-slate-300 bg-white font-medium text-slate-800 shadow-xs hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            {data?.labelText}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
