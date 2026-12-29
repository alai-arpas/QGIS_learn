import { useEffect, useId, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import mermaid from 'mermaid';

let mermaidInitialized = false;

interface MermaidBlockProps {
  code: string;
  onOpenInteractive?: () => void;
}

export function MermaidBlock({ code, onOpenInteractive }: MermaidBlockProps) {
  const uniqueId = useId().replace(/:/g, '');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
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
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setError('Anteprima Mermaid non disponibile; consulta la versione interattiva C4.');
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
        <span className="text-xs font-medium text-slate-600">
          Diagramma Mermaid (versione GitHub)
        </span>
        <div className="flex items-center gap-2">
          {onOpenInteractive && (
            <button
              type="button"
              onClick={onOpenInteractive}
              className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              Apri versione interattiva C4
            </button>
          )}
          {svgMarkup && (
            <button
              type="button"
              onClick={() => setIsZoomOpen(true)}
              aria-label="Espandi diagramma Mermaid a schermo intero"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              <span>Ingrandisci</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto p-4">
        {error ? (
          <pre className="text-xs text-slate-600 font-mono whitespace-pre-wrap">{code}</pre>
        ) : svgMarkup ? (
          <div
            className="flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="py-8 text-center text-xs text-slate-500">
            Rendering diagramma Mermaid...
          </div>
        )}
      </div>

      {isZoomOpen && svgMarkup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoom diagramma Mermaid"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 sm:p-8"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-6xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <span className="font-display text-sm font-semibold text-slate-900">
                Diagramma Mermaid — Vista ingrandita
              </span>
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                aria-label="Chiudi modale zoom"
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
