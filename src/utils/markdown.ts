export interface TocHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

export interface ParsedMarkdownDoc {
  frontmatter: Record<string, string | string[]>;
  body: string;
  headings: TocHeading[];
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function parseSimpleYamlFrontmatter(rawYaml: string): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  const lines = rawYaml.split(/\r?\n/);
  let currentKey: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (trimmed.startsWith('- ') && currentKey) {
      const value = trimmed.slice(2).trim().replace(/^["']|["']$/g, '');
      const existing = result[currentKey];
      if (Array.isArray(existing)) {
        existing.push(value);
      } else {
        result[currentKey] = [value];
      }
      continue;
    }

    const colonIndex = line.indexOf(':');
    if (colonIndex > 0) {
      const key = line.slice(0, colonIndex).trim();
      const rawVal = line.slice(colonIndex + 1).trim();
      currentKey = key;

      if (rawVal === '[]') {
        result[key] = [];
      } else if (rawVal === '') {
        result[key] = [];
      } else {
        result[key] = rawVal.replace(/^["']|["']$/g, '');
      }
    }
  }

  return result;
}

export function extractHeadings(markdownBody: string): TocHeading[] {
  const headings: TocHeading[] = [];
  const lines = markdownBody.split(/\r?\n/);
  let inCodeFence = false;
  const seenIds = new Map<string, number>();

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const match = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (!match) continue;

    const level = match[1].length as 2 | 3;
    const rawText = match[2].replace(/`/g, '').trim();
    const baseId = slugifyHeading(rawText);
    const count = seenIds.get(baseId) ?? 0;
    seenIds.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count}`;

    headings.push({ id, level, text: rawText });
  }

  return headings;
}

export function parseMarkdownDocument(raw: string): ParsedMarkdownDoc {
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  const rawBody = fmMatch ? fmMatch[2].trimStart() : raw;
  const body = rawBody.replace(/^#\s+.+\r?\n+/, '');
  const frontmatter = fmMatch ? parseSimpleYamlFrontmatter(fmMatch[1]) : {};

  return {
    frontmatter,
    body,
    headings: extractHeadings(body),
  };
}
