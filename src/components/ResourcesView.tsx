import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Globe, Search, X } from 'lucide-react';
import { officialResourcesMarkdown } from '../data/content';
import { parseOfficialResources } from '../utils/resources';

function renderInlineCode(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ResourcesView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const categories = useMemo(
    () => parseOfficialResources(officialResourcesMarkdown),
    [],
  );

  const validCategoryIds = useMemo(
    () => new Set(categories.map((c) => c.id)),
    [categories],
  );

  const rawCategory = searchParams.get('cat') ?? 'all';
  const activeCategory = validCategoryIds.has(rawCategory) ? rawCategory : 'all';
  const query = searchParams.get('q') ?? '';

  const totalCount = useMemo(
    () => categories.reduce((sum, cat) => sum + cat.items.length, 0),
    [categories],
  );

  const updateParams = (updates: { cat?: string; q?: string }) => {
    const next = new URLSearchParams(searchParams);
    if (updates.cat !== undefined) {
      if (updates.cat === 'all') next.delete('cat');
      else next.set('cat', updates.cat);
    }
    if (updates.q !== undefined) {
      if (!updates.q) next.delete('q');
      else next.set('q', updates.q);
    }
    setSearchParams(next, { replace: true });
  };

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .filter((cat) => activeCategory === 'all' || cat.id === activeCategory)
      .map((cat) => ({
        ...cat,
        items: !q
          ? cat.items
          : cat.items.filter(
              (item) =>
                item.name.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q) ||
                item.hostname.toLowerCase().includes(q),
            ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [categories, activeCategory, query]);

  const matchedCount = filteredCategories.reduce((sum, c) => sum + c.items.length, 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-medium text-emerald-800">
              docs/risorse_ufficiali.md
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalCount} collegamenti curati</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Risorse Ufficiali e Documentazione
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">
            Raccolta curata dei portali ufficiali di QGIS, API C++ e PyQGIS, Qt 6 / SIP, librerie geospaziali OSGeo e toolchain C++20 / CMake citati nei capitoli 01–08.
          </p>
        </div>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="resources-search" className="sr-only">
            Cerca risorse ufficiali
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="resources-search"
            type="search"
            value={query}
            onChange={(e) => updateParams({ q: e.target.value })}
            placeholder="Cerca QGIS API, GDAL, Qt 6, SIP, CMake..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50/50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => updateParams({ q: '' })}
              aria-label="Cancella ricerca risorse"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filtra risorse per categoria"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
        >
          <button
            type="button"
            aria-pressed={activeCategory === 'all'}
            onClick={() => updateParams({ cat: 'all' })}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tutte ({totalCount})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={activeCategory === cat.id}
              onClick={() => updateParams({ cat: cat.id })}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === cat.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat.shortLabel} ({cat.items.length})
            </button>
          ))}
        </div>
      </div>

      {/* Category Tables */}
      {filteredCategories.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            Nessuna risorsa corrisponde a &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => updateParams({ cat: 'all', q: '' })}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Ripristina filtri
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {query && (
            <div className="text-xs text-slate-500 tabular-nums">
              {matchedCount} {matchedCount === 1 ? 'risorsa trovata' : 'risorse trovate'}
            </div>
          )}

          {filteredCategories.map((cat) => (
            <div
              key={cat.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  {cat.title}
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  {cat.items.length} link
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="px-5 py-2.5 w-[280px]">Risorsa</th>
                      <th className="px-5 py-2.5">{cat.columnLabel}</th>
                      <th className="px-5 py-2.5 text-right w-[180px]">Dominio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {cat.items.map((item) => (
                      <tr
                        key={item.url}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-5 py-3 align-top">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex items-start gap-1.5 font-medium text-slate-900 hover:text-emerald-800 transition-colors"
                          >
                            <span>{renderInlineCode(item.name)}</span>
                            <ExternalLink
                              className="mt-0.5 h-3.5 w-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                        </td>
                        <td className="px-5 py-3 align-top text-xs leading-relaxed text-slate-600">
                          {renderInlineCode(item.description)}
                        </td>
                        <td className="px-5 py-3 align-top text-right whitespace-nowrap">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-xs text-emerald-700 hover:text-emerald-900 hover:underline"
                          >
                            <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{item.hostname}</span>
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
