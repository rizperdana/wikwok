export async function shareArticle(article: { title: string; url: string }): Promise<'shared' | 'copied' | 'failed'> {
  const payload = { title: article.title, text: `${article.title} — via Wikwok`, url: article.url };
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
      await navigator.clipboard.writeText(article.url);
      return 'copied';
    }
  } catch {
    // ignored
  }
  return 'failed';
}
