import { describe, it, expect } from 'vitest';
import { createFeed, appendArticles, randGap, toggleInList, capList } from '../src/lib/feed';
import type { WikiArticle } from '../src/lib/normalize';

function article(n: number): WikiArticle {
  return { id: `en:${n}`, title: `Article ${n}`, extract: 'x'.repeat(200), lang: 'en', url: `https://en.wikipedia.org/wiki/A_${n}` };
}

function seq(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

describe('feed engine', () => {
  it('randGap stays within bounds', () => {
    for (const r of [0, 0.25, 0.5, 0.99, 1]) {
      const g = randGap(8, 10, () => r);
      expect(g).toBeGreaterThanOrEqual(8);
      expect(g).toBeLessThanOrEqual(10);
    }
  });

  it('dedupes against existing items and seen set', () => {
    const state = createFeed(seq([0]), 8, 10);
    const first = appendArticles(state, [article(1), article(2), article(2)], new Set(['en:9']), seq([0]));
    const second = appendArticles(
      first.state,
      [article(1), article(3), article(9)],
      new Set(['en:9']),
      seq([0]),
    );
    const ids = second.state.items.filter((i) => i.type === 'article').map((i) => i.id);
    expect(ids).toEqual(['en:1', 'en:2', 'en:3']);
    expect(second.added.map((a) => a.id)).toEqual(['en:3']);
  });

  it('inserts a support card exactly every gap articles (min)', () => {
    const state = createFeed(seq([0]), 8, 10); // gap = 8
    const arts = Array.from({ length: 20 }, (_, i) => article(i));
    const { state: s } = appendArticles(state, arts, new Set(), seq([0]));
    const types = s.items.map((i) => i.type);
    expect(types.slice(0, 9)).toEqual(['article', 'article', 'article', 'article', 'article', 'article', 'article', 'article', 'support']);
    expect(types.filter((t) => t === 'support').length).toBe(2);
    expect(s.sinceLastSupport).toBe(4);
  });

  it('uses the maximum gap when rnd returns ~1', () => {
    const state = createFeed(seq([0.99]), 8, 10); // gap = 10
    const arts = Array.from({ length: 10 }, (_, i) => article(i));
    const { state: s } = appendArticles(state, arts, new Set(), seq([0.99]));
    expect(s.items[9]).toMatchObject({ type: 'article' });
    expect(s.items[10]).toMatchObject({ type: 'support' });
  });

  it('toggles list membership and caps length', () => {
    expect(toggleInList(['a', 'b'], 'c')).toEqual(['c', 'a', 'b']);
    expect(toggleInList(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(capList([1, 2, 3, 4], 2)).toEqual([1, 2]);
  });
});
