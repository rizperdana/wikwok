import { SITE } from '../config/site';
import type { Tab } from '../components/TabBar';

export interface DeepLink {
  article?: { title: string; lang: string };
  tab?: Tab;
}

const TABS: readonly Tab[] = ['for-you', 'search', 'trending', 'on-this-day', 'saved', 'more'];

/** Wikwok link that opens a specific article's reader in the app. */
export function buildArticleLink(article: { title: string; lang: string }): string {
  return `${SITE.url}?article=${encodeURIComponent(article.title)}&lang=${encodeURIComponent(article.lang)}`;
}

/** Parse `?article=Title&lang=en` / `?tab=search` from a query string. */
export function parseDeepLink(search: string): DeepLink {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return {};
  }
  const out: DeepLink = {};
  const article = params.get('article');
  const lang = params.get('lang');
  if (article && lang) out.article = { title: article, lang };
  const tab = params.get('tab');
  if (tab && (TABS as readonly string[]).includes(tab)) out.tab = tab as Tab;
  return out;
}
