import { isRecord, isString, isNumber, asArray } from './guards';

export interface Thumb {
  source: string;
  width?: number;
  height?: number;
}

export interface WikiArticle {
  id: string;
  title: string;
  description?: string;
  extract: string;
  thumbnail?: Thumb;
  lang: string;
  url: string;
}

export interface TrendingTopic {
  title: string;
  views: number;
}

export function stripUtm(url: string): string {
  try {
    const u = new URL(url);
    u.search = '';
    return u.toString();
  } catch {
    return url;
  }
}

export function normalizePage(raw: unknown, lang: string): WikiArticle | null {
  if (!isRecord(raw)) return null;
  const title = isString(raw.title) ? raw.title : '';
  if (!title || title.includes(':')) return null; // namespace pages (File:, Wikipedia:, …)

  const pageprops = raw.pageprops;
  if (isRecord(pageprops) && 'disambiguation' in pageprops) return null;

  const extract = isString(raw.extract) ? raw.extract.trim() : '';
  if (extract.length < 120) return null;

  let thumbnail: Thumb | undefined;
  const thumbRaw = raw.thumbnail;
  if (isRecord(thumbRaw) && isString(thumbRaw.source)) {
    thumbnail = {
      source: stripUtm(thumbRaw.source),
      width: isNumber(thumbRaw.width) ? thumbRaw.width : undefined,
      height: isNumber(thumbRaw.height) ? thumbRaw.height : undefined,
    };
  }

  const description = isString(raw.description) && raw.description.trim() ? raw.description.trim() : undefined;
  const pageid = isNumber(raw.pageid) ? raw.pageid : undefined;
  const url = isString(raw.fullurl)
    ? raw.fullurl
    : `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

  return {
    id: `${lang}:${pageid ?? title}`,
    title,
    description,
    extract,
    thumbnail,
    lang,
    url,
  };
}

export function normalizeCommonsImage(payload: unknown): Thumb | undefined {
  if (!isRecord(payload) || !isRecord(payload.query)) return undefined;
  for (const raw of asArray(payload.query.pages)) {
    if (!isRecord(raw)) continue;
    const title = isString(raw.title) ? raw.title.toLowerCase() : '';
    if (/(logo|icon|flag|seal|coat[_ ]of[_ ]arms|symbol|diagram|map)/.test(title)) continue;
    const info = asArray(raw.imageinfo)[0];
    if (!isRecord(info)) continue;
    const mime = isString(info.mime) ? info.mime : '';
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) continue;
    const width = isNumber(info.width) ? info.width : 0;
    if (width < 300) continue;
    const src = isString(info.thumburl) ? info.thumburl : isString(info.url) ? info.url : '';
    if (!src) continue;
    return {
      source: stripUtm(src),
      width: isNumber(info.thumbwidth) ? info.thumbwidth : undefined,
      height: isNumber(info.thumbheight) ? info.thumbheight : undefined,
    };
  }
  return undefined;
}

export function normalizeQuery(payload: unknown, lang: string): WikiArticle[] {
  if (!isRecord(payload) || !isRecord(payload.query)) return [];
  const pages = asArray(payload.query.pages);
  const ranked: { article: WikiArticle; index: number }[] = [];
  pages.forEach((raw, i) => {
    const article = normalizePage(raw, lang);
    if (!article) return;
    const idx = isRecord(raw) && isNumber(raw.index) ? raw.index : i;
    ranked.push({ article, index: idx });
  });
  return ranked.sort((a, b) => a.index - b.index).map((r) => r.article);
}

export function normalizeSuggestions(payload: unknown): string[] {
  if (!isRecord(payload) || !isRecord(payload.query)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of asArray(payload.query.prefixsearch)) {
    if (isRecord(item) && isString(item.title) && !seen.has(item.title)) {
      seen.add(item.title);
      out.push(item.title);
    }
    if (out.length >= 8) break;
  }
  return out;
}

export function normalizeTrending(payload: unknown): TrendingTopic[] {
  if (!isRecord(payload)) return [];
  const first = asArray(payload.items)[0];
  if (!isRecord(first)) return [];
  const out: TrendingTopic[] = [];
  for (const a of asArray(first.articles)) {
    if (!isRecord(a) || !isString(a.article)) continue;
    const article = a.article;
    if (article.includes(':') || article === 'Main_Page') continue;
    out.push({ title: article.replace(/_/g, ' '), views: isNumber(a.views) ? a.views : 0 });
    if (out.length >= 10) break;
  }
  return out;
}

export function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}
