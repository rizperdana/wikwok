import { fetchJson, onThisDayUrl } from './wiki';
import { normalizePage, type WikiArticle } from './normalize';
import { asArray, isRecord, isString } from './guards';

export interface OnThisDayItem {
  text: string;
  year?: number;
  kind: 'selected' | 'events' | 'births' | 'deaths' | 'holidays';
  pages: WikiArticle[];
}

const KINDS = ['selected', 'events', 'births', 'deaths', 'holidays'] as const;

function yearOf(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const m = isString(raw) ? /\b(\d{3,4})\b/.exec(raw) : null;
  return m ? Number(m[1]) : undefined;
}

/** Parse the Wikimedia "on this day" payload into displayable items. */
export function normalizeOnThisDay(payload: unknown, lang: string): OnThisDayItem[] {
  if (!isRecord(payload)) return [];
  const out: OnThisDayItem[] = [];
  for (const kind of KINDS) {
    for (const item of asArray(payload[kind])) {
      if (!isRecord(item) || !isString(item.text) || !item.text.trim()) continue;
      const pages = asArray(item.pages)
        .map((p) => {
          if (!isRecord(p)) return p;
          const fixed: Record<string, unknown> = { ...p };
          if (isString(p.normalizedtitle)) fixed.title = p.normalizedtitle;
          else if (isString(p.title)) fixed.title = p.title.replace(/_/g, ' ');
          const cu = p.content_urls;
          if (isRecord(cu) && isRecord(cu.desktop) && isString(cu.desktop.page)) fixed.fullurl = cu.desktop.page;
          return fixed;
        })
        .map((p) => normalizePage(p, lang))
        .filter((p): p is WikiArticle => p !== null);
      if (pages.length === 0) continue;
      out.push({ text: item.text.trim(), year: yearOf(item.year), kind, pages });
    }
  }
  return out;
}

export async function fetchOnThisDay(lang: string): Promise<OnThisDayItem[]> {
  try {
    const payload = await fetchJson(onThisDayUrl(lang, new Date()), 7000);
    return normalizeOnThisDay(payload, lang);
  } catch {
    return [];
  }
}
