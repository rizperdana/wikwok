/** Wikipedia/Wikimedia request URL builders. Every API call is made directly from the browser (CORS is open). */

const PROPS =
  'prop=extracts|pageimages|description|info|pageprops&inprop=url&exintro=1&explaintext=1&exlimit=max&piprop=thumbnail&pithumbsize=640&pilicense=any';

export function apiUrl(lang: string, params: string): string {
  return `https://${lang}.wikipedia.org/w/api.php?${params}&format=json&formatversion=2&origin=*`;
}

export function randomUrl(lang: string, count = 8): string {
  return apiUrl(lang, `action=query&generator=random&grnnamespace=0&grnlimit=${count}&${PROPS}`);
}

export function prefixUrl(lang: string, query: string, limit = 8): string {
  return apiUrl(lang, `action=query&list=prefixsearch&pssearch=${encodeURIComponent(query)}&pslimit=${limit}&namespace=0`);
}

export function searchUrl(lang: string, query: string, limit = 8): string {
  return apiUrl(lang, `action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=0&gsrlimit=${limit}&${PROPS}`);
}

export function pageHtmlUrl(lang: string, title: string): string {
  return `https://${lang}.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

/** Last-resort image for articles without a lead thumbnail: search Wikimedia Commons by title. */
export function commonsImageSearchUrl(title: string): string {
  const q = encodeURIComponent(`${title} filetype:bitmap`);
  return `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=640&format=json&formatversion=2&origin=*`;
}

function ymd(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

export function trendingUrlFor(lang: string, date: Date): string {
  return `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lang}.wikipedia/all-access/${ymd(date)}`;
}

/** Top daily pageviews for "yesterday" (UTC), with today as the fallback date. */
export function trendingUrls(lang: string, now: Date = new Date()): string[] {
  const yesterday = new Date(now);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return [trendingUrlFor(lang, yesterday), trendingUrlFor(lang, now)];
}

export function trendingFallbackLangUrl(lang: string, now: Date = new Date()): string {
  if (lang === 'en') return trendingUrls('en', now)[0];
  const yesterday = new Date(now);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return trendingUrlFor('en', yesterday);
}

/** Wikimedia "on this day" feed for a given date (mm/dd). */
export function onThisDayUrl(lang: string, date: Date = new Date()): string {
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `https://api.wikimedia.org/feed/v1/wikipedia/${lang}/onthisday/all/${m}/${d}`;
}

export async function fetchText(url: string, timeoutMs = 12000): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson(url: string, timeoutMs = 7000): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}


