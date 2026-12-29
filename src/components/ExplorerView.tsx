import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Code2, Layers, Package, Search, X } from 'lucide-react';
import type { ArchitectureLayer } from '../../docs/types';
import { c4GraphDiagrams, manifest } from '../data/content';
import { findDiagramTargetForEntity } from '../utils/c4Layout';
import { LAYER_STYLES } from '../utils/layerTheme';

interface ExplorerViewProps {
  onLocateInC4: (diagramId: string, nodeId: string) => void;
  onOpenChapter: (chapterId: string) => void;
}

const LAYER_FILTERS: { id: 'all' | ArchitectureLayer; label: string }[] = [
  { id: 'all', label: 'Tutti gli strati' },
  { id: 'core', label: 'Core' },
  { id: 'domain', label: 'Domain' },
  { id: 'ui', label: 'UI' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'application', label: 'Application' },
];

const VALID_LAYERS = new Set<string>(LAYER_FILTERS.map((l) => l.id));

const KIND_LABELS: Record<string, string> = {
  library: 'Libreria C++',
  plugins: 'Plugin dinamici',
  bindings: 'Bindings SIP/PyQt6',
  executable: 'Eseguibile',
  library_and_executable: 'Libreria + Eseguibile',
};

export function ExplorerView({
  onLocateInC4,
  onOpenChapter,
}: ExplorerViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const section: 'classes' | 'modules' =
    searchParams.get('tab') === 'modules' ? 'modules' : 'classes';
  const query = searchParams.get('q') ?? '';
  const rawLayer = searchParams.get('layer') ?? 'all';
  const layerFilter: 'all' | ArchitectureLayer = VALID_LAYERS.has(rawLayer)
    ? (rawLayer as 'all' | ArchitectureLayer)
    : 'all';

  const updateParams = (updates: {
    tab?: 'classes' | 'modules';
    q?: string;
    layer?: 'all' | ArchitectureLayer;
  }) => {
    const next = new URLSearchParams(searchParams);
    if (updates.tab !== undefined) {
      if (updates.tab === 'classes') next.delete('tab');
      else next.set('tab', updates.tab);
    }
    if (updates.q !== undefined) {
      if (!updates.q) next.delete('q');
      else next.set('q', updates.q);
    }
    if (updates.layer !== undefined) {
      if (updates.layer === 'all') next.delete('layer');
      else next.set('layer', updates.layer);
    }
    setSearchParams(next, { replace: true });
  };

  const setSection = (nextSection: 'classes' | 'modules') => updateParams({ tab: nextSection });
  const setQuery = (nextQuery: string) => updateParams({ q: nextQuery });
  const setLayerFilter = (nextLayer: 'all' | ArchitectureLayer) =>
    updateParams({ layer: nextLayer });

  const moduleById = useMemo(
    () => new Map(manifest.modules.map((m) => [m.id, m])),
    [],
  );

  const chapterById = useMemo(
    () => new Map(manifest.chapters.map((c) => [c.id, c])),
    [],
  );

  const c4List = useMemo(() => Object.values(c4GraphDiagrams), []);

  const filteredClasses = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = manifest.classes.filter((cls) => {
      const mod = moduleById.get(cls.module);
      if (layerFilter !== 'all' && mod?.layer !== layerFilter) return false;
      if (!q) return true;
      return (
        cls.name.toLowerCase().includes(q) ||
        cls.module.toLowerCase().includes(q) ||
        cls.header.toLowerCase().includes(q) ||
        cls.role.toLowerCase().includes(q) ||
        cls.related.some((r) => r.toLowerCase().includes(q))
      );
    });
    if (!q) return matches;
    const rank = (name: string) => {
      const lower = name.toLowerCase();
      if (lower === q) return 0;
      if (lower.startsWith(q)) return 1;
      if (lower.includes(q)) return 2;
      return 3;
    };
    return [...matches].sort((a, b) => rank(a.name) - rank(b.name));
  }, [query, layerFilter, moduleById]);

  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = manifest.modules.filter((mod) => {
      if (layerFilter !== 'all' && mod.layer !== layerFilter) return false;
      if (!q) return true;
      return (
        mod.id.toLowerCase().includes(q) ||
        mod.path.toLowerCase().includes(q) ||
        mod.summary.toLowerCase().includes(q) ||
        mod.depends_on.some((d) => d.toLowerCase().includes(q))
      );
    });
    if (!q) return matches;
    const rank = (id: string) => {
      const lower = id.toLowerCase();
      if (lower === q) return 0;
      if (lower.startsWith(q)) return 1;
      if (lower.includes(q)) return 2;
      return 3;
    };
    return [...matches].sort((a, b) => rank(a.id) - rank(b.id));
  }, [query, layerFilter]);

  const handleResetFilters = () => {
    updateParams({ q: '', layer: 'all' });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Esploratore Classi &amp; Moduli QGIS
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cerca classi cardinali C++ o moduli della codebase e localizzali direttamente nei diagrammi C4.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Tipo di entità da esplorare"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 self-start"
        >
          <button
            role="tab"
            type="button"
            aria-selected={section === 'classes'}
            onClick={() => setSection('classes')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              section === 'classes'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Classi C++ ({manifest.classes.length})</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={section === 'modules'}
            onClick={() => setSection('modules')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              section === 'modules'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Moduli ({manifest.modules.length})</span>
          </button>
        </div>
      </div>

      {/* Search & Layer Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="explorer-search" className="sr-only">
            Cerca classi, moduli o percorsi header
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="explorer-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              section === 'classes'
                ? 'Cerca QgsProject, QgsApplication, header...'
                : 'Cerca qgis_core, src/gui, provider...'
            }
            className="w-full rounded-lg border border-slate-300 bg-slate-50/50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Cancella ricerca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filtra per strato architetturale"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
        >
          {LAYER_FILTERS.map((lf) => (
            <button
              key={lf.id}
              type="button"
              aria-pressed={layerFilter === lf.id}
              onClick={() => setLayerFilter(lf.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                layerFilter === lf.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {section === 'classes' ? (
        filteredClasses.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              Nessuna classe corrisponde ai filtri selezionati.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Prova a rimuovere la ricerca o a selezionare tutti gli strati architetturali.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Ripristina filtri
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredClasses.map((cls) => {
              const mod = moduleById.get(cls.module);
              const layerStyle = mod ? LAYER_STYLES[mod.layer] : LAYER_STYLES.core;
              const c4Target =
                findDiagramTargetForEntity(c4List, { className: cls.name }) ??
                findDiagramTargetForEntity(c4List, { moduleId: cls.module });

              return (
                <article
                  key={cls.name}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <span className={`font-medium ${layerStyle.tagText}`}>
                          {cls.module}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{layerStyle.shortLabel}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 truncate">
                        {cls.header}
                      </span>
                    </div>

                    <h2 className="mt-2 font-mono text-base font-semibold text-slate-900">
                      {cls.name}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {cls.role}
                    </p>

                    {cls.related.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-slate-500">Correlate:</span>
                        {cls.related.map((rel) => (
                          <button
                            key={rel}
                            type="button"
                            onClick={() => setQuery(rel)}
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:border-emerald-600 hover:text-emerald-800 transition-colors"
                          >
                            {rel}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {cls.chapters.map((cid) => {
                        const ch = chapterById.get(cid);
                        if (!ch) return null;
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => onOpenChapter(cid)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-emerald-800 transition-colors whitespace-nowrap"
                          >
                            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cap. 0{ch.order}</span>
                          </button>
                        );
                      })}
                    </div>

                    {c4Target && (
                      <button
                        type="button"
                        onClick={() => onLocateInC4(c4Target.diagramId, c4Target.nodeId)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                      >
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Evidenzia nel C4</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredModules.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            Nessun modulo trovato per i filtri correnti.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Ripristina filtri
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Modulo &amp; Percorso</th>
                  <th className="px-4 py-3">Strato &amp; Tipo</th>
                  <th className="px-4 py-3 text-right">File Sorgente</th>
                  <th className="px-4 py-3">Dipendenze</th>
                  <th className="px-4 py-3 text-right">Diagramma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredModules.map((mod) => {
                  const layerStyle = LAYER_STYLES[mod.layer];
                  const c4Target = findDiagramTargetForEntity(c4List, { moduleId: mod.id });

                  const metricParts: string[] = [];
                  if (mod.cpp_header_files)
                    metricParts.push(`${mod.cpp_header_files.toLocaleString('it-IT')} C++`);
                  if (mod.ui_files)
                    metricParts.push(`${mod.ui_files.toLocaleString('it-IT')} .ui`);
                  if (mod.py_files)
                    metricParts.push(`${mod.py_files.toLocaleString('it-IT')} .py`);
                  if (mod.sip_files)
                    metricParts.push(`${mod.sip_files.toLocaleString('it-IT')} .sip`);

                  return (
                    <tr key={mod.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 align-top max-w-md">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-sm font-semibold text-slate-900">
                            {mod.id}
                          </span>
                          <span className="font-mono text-xs text-slate-500">{mod.path}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {mod.summary}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className={`text-xs font-medium ${layerStyle.tagText}`}>
                          {layerStyle.shortLabel}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {KIND_LABELS[mod.kind] ?? mod.kind}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {metricParts.length > 0 ? metricParts.join(' · ') : '—'}
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-xs text-slate-600">
                        {mod.depends_on.length > 0 ? mod.depends_on.join(', ') : 'Nessuna (Base)'}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        {c4Target ? (
                          <button
                            type="button"
                            onClick={() => onLocateInC4(c4Target.diagramId, c4Target.nodeId)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline whitespace-nowrap"
                          >
                            <span>Evidenzia C4</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
