import { fetchJson } from './wiki';
import { isRecord, isString } from './guards';
import { normalizePage, type WikiArticle } from './normalize';

/** Build a WikiArticle from the Wikipedia REST summary endpoint (used for trending taps). */
export async function fetchSummaryArticle(lang: string, title: string): Promise<WikiArticle | null> {
  const encoded = encodeURIComponent(title.replace(/ /g, '_'));
  try {
    const payload = await fetchJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encoded}`, 6000);
    if (!isRecord(payload)) return null;
    if (isString(payload.type) && payload.type !== 'standard') return null;
    const thumb = isRecord(payload.thumbnail) ? payload.thumbnail : isRecord(payload.originalimage) ? payload.originalimage : null;
    const urls = isRecord(payload.content_urls) ? payload.content_urls : null;
    const desktop = urls && isRecord(urls.desktop) && isString(urls.desktop.page) ? urls.desktop.page : undefined;
    return normalizePage(
      {
        title: payload.title,
        extract: payload.extract,
        description: payload.description,
        thumbnail: thumb && isString(thumb.source) ? { source: thumb.source, width: thumb.width, height: thumb.height } : undefined,
        fullurl: desktop,
      },
      lang,
    );
  } catch {
    return null;
  }
}


