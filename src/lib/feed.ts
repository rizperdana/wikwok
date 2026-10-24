import type { WikiArticle } from './normalize';

export type FeedItem =
  | { type: 'article'; id: string; article: WikiArticle }
  | { type: 'support'; id: string };

export interface FeedState {
  items: FeedItem[];
  sinceLastSupport: number;
  nextSupportGap: number;
}

export function randGap(min = 8, max = 10, rnd: () => number = Math.random): number {
  const value = Math.floor(rnd() * (max - min + 1)) + min;
  return Math.min(max, Math.max(min, value));
}

export function createFeed(rnd: () => number = Math.random, min = 8, max = 10): FeedState {
  return { items: [], sinceLastSupport: 0, nextSupportGap: randGap(min, max, rnd) };
}

/** Start a feed with the last article the user was reading (if it belongs to the current language). */
export function seedFeed(state: FeedState, article: WikiArticle | null): FeedState {
  if (!article || state.items.length > 0) return state;
  return {
    ...state,
    items: [{ type: 'article', id: article.id, article }],
    sinceLastSupport: state.sinceLastSupport + 1,
  };
}

export interface SeenLike {
  has(id: string): boolean;
}

export function appendArticles(
  state: FeedState,
  articles: WikiArticle[],
  seen: SeenLike,
  rnd: () => number = Math.random,
  min = 8,
  max = 10,
): { state: FeedState; added: WikiArticle[] } {
  const existing = new Set<string>();
  for (const item of state.items) {
    if (item.type === 'article') existing.add(item.id);
  }
  const items: FeedItem[] = [...state.items];
  let since = state.sinceLastSupport;
  let gap = state.nextSupportGap;
  const added: WikiArticle[] = [];
  let supportSeq = items.filter((i) => i.type === 'support').length;

  for (const article of articles) {
    if (existing.has(article.id) || seen.has(article.id)) continue;
    existing.add(article.id);
    added.push(article);
    items.push({ type: 'article', id: article.id, article });
    since += 1;
    if (since >= gap) {
      supportSeq += 1;
      items.push({ type: 'support', id: `support-${supportSeq}` });
      since = 0;
      gap = randGap(min, max, rnd);
    }
  }
  return { state: { items, sinceLastSupport: since, nextSupportGap: gap }, added };
}

export function toggleInList(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
}

export function capList<T>(list: readonly T[], max: number): T[] {
  return list.length > max ? list.slice(0, max) : [...list];
}
