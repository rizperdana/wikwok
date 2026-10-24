/** Pure string helpers for the in-app reader. DOMPurify sanitizes the result inside the ReaderSheet. */

export function wikiBase(lang: string): string {
  return `https://${lang}.wikipedia.org`;
}

/** Rewrite Wikipedia REST HTML relative links/images into absolute URLs before sanitizing. */
export function preprocessHtml(html: string, lang: string): string {
  const base = wikiBase(lang);
  return html
    .replace(/\b(href|src)="\.\//g, (_m, attr: string) => `${attr}="${base}/wiki/`)
    .replace(/\b(href|src)="\/\/(upload|thumb)\./g, (_m, attr: string, host: string) => `${attr}="https://${host}.`)
    .replace(/\b(srcset)="\.\//g, (_m, attr: string) => `${attr}="${base}/wiki/`)
    .replace(/\b(href|src)="\/wiki\//g, (_m, attr: string) => `${attr}="${base}/wiki/`);
}

/** Extract an article title from an absolute wiki URL; returns null for other namespaces. */
export function wikiTitleFromHref(href: string, lang: string): string | null {
  const prefix = `${wikiBase(lang)}/wiki/`;
  if (!href.startsWith(prefix)) return null;
  let raw = href.slice(prefix.length);
  const hash = raw.indexOf('#');
  if (hash >= 0) raw = raw.slice(0, hash);
  if (!raw) return null;
  let title: string;
  try {
    title = decodeURIComponent(raw);
  } catch {
    title = raw;
  }
  title = title.replace(/_/g, ' ').trim();
  if (!title) return null;
  // Skip non-article namespaces (File:, Category:, Help:, Wikipedia:, …); keep the main namespace only.
  const colon = title.indexOf(':');
  if (colon > 0) {
    const ns = title.slice(0, colon).toLowerCase();
    if (!ALLOWED_NAMESPACES[ns]) return null;
  }
  return title;
}

/** Talk pages are still wiki articles; every other namespace (File:, Category:, Wikipedia:, …) is skipped. */
const ALLOWED_NAMESPACES: Record<string, true> = {
  talk: true,
  'user talk': true,
  'wikipedia talk': true,
  'file talk': true,
  'template talk': true,
  'help talk': true,
  'category talk': true,
};

export function makeSafeExternal(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}
