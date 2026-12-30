export interface OfficialResourceItem {
  name: string;
  url: string;
  description: string;
  hostname: string;
}

export interface OfficialResourceCategory {
  id: string;
  title: string;
  shortLabel: string;
  columnLabel: string;
  items: OfficialResourceItem[];
}

function slugifyCategory(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function deriveCategoryId(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('qgis')) return 'qgis-api';
  if (lower.includes('qt 6') || lower.includes('pyqt')) return 'qt6-sip';
  if (
    lower.includes('geospazial') ||
    lower.includes('geospatial') ||
    lower.includes('osgeo')
  ) {
    return 'osgeo-ogc';
  }
  if (lower.includes('c++') || lower.includes('build')) return 'cpp20-build';
  return slugifyCategory(title);
}

function deriveShortLabel(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('qgis')) return 'QGIS & API';
  if (lower.includes('qt 6') || lower.includes('pyqt')) return 'Qt 6 & SIP';
  if (
    lower.includes('geospazial') ||
    lower.includes('geospatial') ||
    lower.includes('osgeo')
  ) {
    return 'OSGeo & OGC';
  }
  if (lower.includes('c++') || lower.includes('build')) return 'C++20 & Build';
  const cleaned = title.replace(/^\d+\.\s*/, '').trim();
  return cleaned.length > 22 ? `${cleaned.slice(0, 20).trim()}…` : cleaned;
}

function cleanMarkdownText(raw: string): string {
  return raw
    .trim()
    .replace(/^\*\*(.+)\*\*$/, '$1')
    .replace(/\*\*/g, '');
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function parseOfficialResources(markdown: string): OfficialResourceCategory[] {
  const categories: OfficialResourceCategory[] = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  let current: OfficialResourceCategory | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const headingMatch = line.match(/^##\s+(?:\d+\.\s*)?(.+)$/);
    if (headingMatch) {
      const title = headingMatch[1].trim();
      current = {
        id: deriveCategoryId(title),
        title,
        shortLabel: deriveShortLabel(title),
        columnLabel: 'Ruolo / Utilità',
        items: [],
      };
      categories.push(current);
      continue;
    }

    if (!current || !line.startsWith('|') || !line.endsWith('|')) {
      continue;
    }

    const cells = line
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());

    if (cells.length < 3) continue;

    // Skip separator row |---|---|---|
    if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) {
      continue;
    }

    // Header row (Italian "Risorsa" or English "Resource")
    const firstCol = cells[0].toLowerCase();
    if (
      (firstCol === 'risorsa' || firstCol === 'resource') &&
      cells[1].toLowerCase() === 'url'
    ) {
      current.columnLabel = cells[2] || current.columnLabel;
      continue;
    }

    const urlCandidate = cells[1].replace(/^<|>$/g, '').trim();
    if (!/^https?:\/\//i.test(urlCandidate)) continue;

    current.items.push({
      name: cleanMarkdownText(cells[0]),
      url: urlCandidate,
      description: cells[2],
      hostname: safeHostname(urlCandidate),
    });
  }

  return categories.filter((cat) => cat.items.length > 0);
}
