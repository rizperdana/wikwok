import { buildArticleLink } from './deeplink';

export async function shareArticle(article: { title: string; url: string; lang?: string }): Promise<'shared' | 'copied' | 'failed'> {
  const url = article.lang ? buildArticleLink({ title: article.title, lang: article.lang }) : article.url;
  const payload = { title: article.title, text: `${article.title} — via Wikwok`, url };
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(payload);
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'failed';
      // fall through to clipboard
    }
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
  } catch {
    // ignored
  }
  return 'failed';
}
