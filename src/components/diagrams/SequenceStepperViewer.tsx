import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileCode2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { SequenceFlowDiagram } from '../../../docs/types';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getSequencePhaseLabel,
  LAYER_STYLES,
  SEQUENCE_PHASE_META,
} from '../../utils/layerTheme';

interface SequenceStepperViewerProps {
  diagram: SequenceFlowDiagram;
  onOpenClass: (className: string) => void;
}

export function SequenceStepperViewer({
  diagram,
  onOpenClass,
}: SequenceStepperViewerProps) {
  const { lang, t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const steps = diagram.steps;
  const activeStep = steps[activeIndex] ?? steps[0];
  const participantIndex = new Map(diagram.participants.map((p, idx) => [p.id, idx]));
  const participantById = new Map(diagram.participants.map((p) => [p.id, p]));

  useEffect(() => {
    setActiveIndex(0);
    setIsPlaying(false);
  }, [diagram.id]);

  useEffect(() => {
    if (!isPlaying) return;
    if (activeIndex >= steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        if (prev >= steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 2600);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeIndex, steps.length]);

  const handlePrev = () => {
    setIsPlaying(false);
    setActiveIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setIsPlaying(false);
    setActiveIndex((prev) => Math.min(steps.length - 1, prev + 1));
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveIndex(0);
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (activeIndex >= steps.length - 1) {
      setActiveIndex(0);
    }
    setIsPlaying(true);
  };

  const fromParticipant = participantById.get(activeStep.from);
  const toParticipant = participantById.get(activeStep.to);
  const phaseMeta = SEQUENCE_PHASE_META[activeStep.phase];
  const phaseLabel = getSequencePhaseLabel(activeStep.phase, lang);
  const colCount = diagram.participants.length;

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Stepper Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={activeIndex === 0}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.stepper.prev}</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={activeIndex === steps.length - 1}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <span>{t.stepper.next}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.stepper.pause}</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.stepper.autoplay}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.stepper.reset}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {t.stepper.stepCounter(activeStep.order, steps.length)}
          </span>
          <span aria-hidden="true">·</span>
          <span className={`font-medium ${phaseMeta.textClass}`}>{phaseLabel}</span>
        </div>
      </div>

      {/* Main Two-Zone Split: Sequence Swimlane Stage + Step Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Interactive Sequence Matrix */}
        <div className="overflow-x-auto bg-slate-50/40 p-4 lg:p-5">
          <div className="min-w-[740px]">
            {/* Participant Column Headers */}
            <div
              className="grid gap-2 pb-3 border-b border-slate-200"
              style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
            >
              {diagram.participants.map((p) => {
                const isCaller = activeStep.from === p.id;
                const isReceiver = activeStep.to === p.id;
                const isActive = isCaller || isReceiver;
                const layerStyle = LAYER_STYLES[p.layer];

                return (
                  <div
                    key={p.id}
                    className={`rounded-lg border px-2.5 py-2 text-center transition-all duration-150 ${
                      isActive
                        ? 'border-emerald-600 bg-white shadow-xs ring-1 ring-emerald-600/20'
                        : 'border-slate-200 bg-white/80 opacity-80'
                    }`}
                  >
                    <div
                      className={`font-mono text-[11px] font-semibold truncate ${isActive ? 'text-slate-900' : 'text-slate-700'}`}
                    >
                      {p.label}
                    </div>
                    <div className={`mt-0.5 text-[10px] truncate ${layerStyle.tagText}`}>
                      {p.module}
                    </div>
                    {isActive && (
                      <div className="mt-1 text-[10px] font-semibold text-emerald-700">
                        {isCaller && isReceiver
                          ? t.stepper.selfCall
                          : isCaller
                            ? t.stepper.caller
                            : t.stepper.receiver}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Steps Timeline with Lifelines */}
            <div className="relative pt-3 space-y-1.5">
              {/* Vertical lifelines */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid gap-2"
                style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
              >
                {diagram.participants.map((p) => (
                  <div key={p.id} className="flex justify-center">
                    <div className="h-full w-px border-l border-dashed border-slate-300/80" />
                  </div>
                ))}
              </div>

              {steps.map((step, idx) => {
                const fromCol = participantIndex.get(step.from) ?? 0;
                const toCol = participantIndex.get(step.to) ?? 0;
                const isCurrent = idx === activeIndex;
                const isPast = idx < activeIndex;
                const isSelf = fromCol === toCol;

                const leftCol = Math.min(fromCol, toCol);
                const rightCol = Math.max(fromCol, toCol);
                const leftPct = ((leftCol + 0.5) / colCount) * 100;
                const rightPct = ((rightCol + 0.5) / colCount) * 100;
                const midPct = (leftPct + rightPct) / 2;
                const goingRight = toCol >= fromCol;

                const labelPositionStyle =
                  midPct < 24
                    ? { left: '10px', transform: 'translateY(-50%)' }
                    : midPct > 76
                      ? { right: '10px', transform: 'translateY(-50%)' }
                      : { left: `${midPct}%`, transform: 'translate(-50%, -50%)' };

                return (
                  <button
                    key={step.order}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveIndex(idx);
                    }}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`relative z-10 block w-full rounded-lg border px-2 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                      isCurrent
                        ? 'border-emerald-600 bg-emerald-50/85 shadow-xs'
                        : isPast
                          ? 'border-transparent bg-white/85 hover:border-slate-300'
                          : 'border-transparent bg-white/75 hover:border-slate-300'
                    }`}
                  >
                    <div className="relative h-8 flex items-center overflow-hidden">
                      {isSelf ? (
                        <div
                          className="absolute flex items-center gap-2 max-w-[46%]"
                          style={{ left: `min(calc(${leftPct}% - 10px), 52%)` }}
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-semibold tabular-nums shrink-0 ${
                              isCurrent
                                ? 'bg-emerald-700 text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {step.order}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] truncate ${
                              isCurrent
                                ? 'border-emerald-500 bg-white text-slate-900 font-semibold'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            ↺ {step.action}
                          </span>
                        </div>
                      ) : (
                        <>
                          {/* Horizontal arrow bar */}
                          <div
                            className="absolute top-1/2 -translate-y-1/2 flex items-center"
                            style={{
                              left: `${leftPct}%`,
                              width: `${Math.max(rightPct - leftPct, 4)}%`,
                            }}
                          >
                            {!goingRight && (
                              <span
                                className={`text-xs leading-none -ml-1 ${
                                  isCurrent ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                                aria-hidden="true"
                              >
                                ◀
                              </span>
                            )}
                            <div
                              className={`h-0.5 flex-1 ${
                                isCurrent
                                  ? 'bg-emerald-700'
                                  : isPast
                                    ? 'bg-slate-400'
                                    : 'bg-slate-300'
                              }`}
                            />
                            {goingRight && (
                              <span
                                className={`text-xs leading-none -mr-1 ${
                                  isCurrent ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                                aria-hidden="true"
                              >
                                ▶
                              </span>
                            )}
                          </div>

                          {/* Step badge & label clamped inside the row */}
                          <div
                            className="absolute top-1/2 max-w-[320px]"
                            style={labelPositionStyle}
                          >
                            <div
                              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] shadow-2xs ${
                                isCurrent
                                  ? 'border-emerald-600 bg-white text-slate-900 font-semibold'
                                  : 'border-slate-200 bg-white text-slate-700'
                              }`}
                            >
                              <span
                                className={`font-mono text-[10px] font-semibold tabular-nums ${
                                  isCurrent ? 'text-emerald-700' : 'text-slate-500'
                                }`}
                              >
                                {String(step.order).padStart(2, '0')}
                              </span>
                              <span className="font-mono truncate max-w-[250px]">
                                {step.action}
                              </span>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Step Concept & Source Deck */}
        <aside
          aria-label={t.stepper.stepDetailAria}
          className="flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 bg-white p-5 space-y-5"
        >
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {t.stepper.stepLabel} {String(activeStep.order).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${phaseMeta.textClass}`}>{phaseLabel}</span>
            </div>

            <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-700">
              <span className="font-mono font-semibold text-slate-900">
                {fromParticipant?.label ?? activeStep.from}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              <span className="font-mono font-semibold text-slate-900">
                {toParticipant?.label ?? activeStep.to}
              </span>
            </div>

            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-slate-100 leading-relaxed break-words">
              {activeStep.action}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-900 mb-1.5">
              {t.stepper.technicalExplanation}
            </h4>
            <p className="text-sm leading-relaxed text-slate-700">{activeStep.detail}</p>
          </div>

          {activeStep.callout && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 text-amber-700 shrink-0"
                  aria-hidden="true"
                />
                <p className="text-xs font-medium leading-relaxed text-amber-950">
                  {activeStep.callout}
                </p>
              </div>
            </div>
          )}

          {activeStep.source_ref && (
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-1.5">
                <FileCode2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{t.stepper.sourceRef}</span>
              </h4>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 break-all">
                {activeStep.source_ref}
              </div>
            </div>
          )}

          {activeStep.key_classes && activeStep.key_classes.length > 0 && (
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 mb-2">
                <Code2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{t.stepper.involvedClasses}</span>
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {activeStep.key_classes.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => onOpenClass(cls)}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-800 hover:border-emerald-600 hover:text-emerald-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step progress bar */}
          <div className="mt-auto pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
              <span>{t.stepper.sequenceProgress}</span>
              <span className="font-mono tabular-nums">
                {Math.round(((activeIndex + 1) / steps.length) * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-700 transition-all duration-200"
                style={{ width: `${((activeIndex + 1) / steps.length) * 100}%` }}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
