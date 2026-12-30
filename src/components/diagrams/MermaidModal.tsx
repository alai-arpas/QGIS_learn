import { useEffect, useId, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import mermaid from 'mermaid';
import { useLanguage } from '../../contexts/LanguageContext';

let mermaidInitialized = false;

interface MermaidBlockProps {
  code: string;
  onOpenInteractive?: () => void;
}

export function MermaidBlock({ code, onOpenInteractive }: MermaidBlockProps) {
  const { t } = useLanguage();
  const uniqueId = useId().replace(/:/g, '');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [hasError, setHasError] = useState<boolean>(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderChart() {
      try {
        if (!mermaidInitialized) {
          mermaid.initialize({
            startOnLoad: false,
            theme: 'neutral',
            securityLevel: 'strict',
          });
          mermaidInitialized = true;
        }
        const { svg } = await mermaid.render(`mmd_${uniqueId}`, code);
        if (!cancelled) {
          setSvgMarkup(svg);
          setHasError(false);
        }
      } catch {
        if (!cancelled) {
          setHasError(true);
        }
      }
    }

    void renderChart();
    return () => {
      cancelled = true;
    };
  }, [code, uniqueId]);

  return (
    <div className="my-5 rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <span className="text-xs font-medium text-slate-600">{t.mermaid.headerLabel}</span>
        <div className="flex items-center gap-2">
          {onOpenInteractive && (
            <button
              type="button"
              onClick={onOpenInteractive}
              className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              {t.mermaid.openInteractive}
            </button>
          )}
          {svgMarkup && (
            <button
              type="button"
              onClick={() => setIsZoomOpen(true)}
              aria-label={t.mermaid.zoomAria}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              <span>{t.mermaid.zoomBtn}</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto p-4">
        {hasError ? (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">{t.mermaid.fallbackError}</p>
            <pre className="text-xs text-slate-600 font-mono whitespace-pre-wrap">{code}</pre>
          </div>
        ) : svgMarkup ? (
          <div
            className="flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="py-8 text-center text-xs text-slate-500">{t.mermaid.rendering}</div>
        )}
      </div>

      {isZoomOpen && svgMarkup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.mermaid.zoomDialogAria}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 sm:p-8"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-6xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <span className="font-display text-sm font-semibold text-slate-900">
                {t.mermaid.zoomModalTitle}
              </span>
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                aria-label={t.mermaid.closeZoomAria}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-auto p-6 bg-slate-50">
              <div
                className="flex justify-center [&_svg]:max-w-none"
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
