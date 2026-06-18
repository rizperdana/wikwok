import { fetchJson, trendingUrls, trendingFallbackLangUrl, trendingUrlFor } from './wiki';
import { normalizeTrending, type TrendingTopic } from './normalize';

export async function fetchTrending(lang: string): Promise<TrendingTopic[]> {
  const candidates = [...trendingUrls(lang)];
  // Pageview top data for the current UTC day is usually not published until the next day;
  // walk back up to 5 further days before giving up.
  for (let back = 2; back <= 6; back++) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - back);
    candidates.push(trendingUrlFor(lang, d));
  }
  candidates.push(trendingFallbackLangUrl(lang));
  for (let back = 2; back <= 4 && lang !== 'en'; back++) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - back);
    candidates.push(trendingUrlFor('en', d));
  }
  for (const url of candidates) {
    try {
      const payload = await fetchJson(url, 5000);
      const items = normalizeTrending(payload);
      if (items.length > 0) return items;
    } catch {
      // try the next candidate URL
    }
  }
  return [];
}
