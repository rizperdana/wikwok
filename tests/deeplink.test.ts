import { describe, it, expect } from 'vitest';
import { buildArticleLink, parseDeepLink } from '../src/lib/deeplink';
import { normalizeGiphy } from '../src/lib/cats';
import { createFeed, seedFeed } from '../src/lib/feed';

describe('deep links', () => {
  it('builds a query with encoded title and lang', () => {
    const url = buildArticleLink({ title: 'C++ & life', lang: 'en' });
    expect(url).toContain('/wikwok/?article=C%2B%2B%20%26%20life&lang=en');
  });

  it('parses article and tab query params', () => {
    expect(parseDeepLink('?article=Black%20hole&lang=en')).toEqual({ article: { title: 'Black hole', lang: 'en' } });
    expect(parseDeepLink('?tab=search')).toEqual({ tab: 'search' });
    expect(parseDeepLink('?tab=nope')).toEqual({});
    expect(parseDeepLink('')).toEqual({});
  });
});

describe('feed resume', () => {
  it('seeds an empty feed with the last article and ignores non-empty feeds', () => {
    const article = { id: 'en:1', title: 'A', extract: 'x'.repeat(150), lang: 'en', url: 'https://en.wikipedia.org/wiki/A' };
    const seeded = seedFeed(createFeed(() => 0, 8, 10), article);
    expect(seeded.items).toHaveLength(1);
    expect(seeded.items[0]).toMatchObject({ type: 'article', id: 'en:1' });
    expect(seeded.sinceLastSupport).toBe(1);
    expect(seedFeed(seeded, { ...article, id: 'en:2' }).items).toHaveLength(1);
  });
});

describe('normalizeGiphy', () => {
  const gif = (url: string, size: string, title = 'Cat') => ({ title, images: { fixed_width: { url, size } } });

  it('keeps only Giphy CDN GIFs under the size cap and dedupes', () => {
    const payload = {
      data: [
        gif('https://media3.giphy.com/media/a/200w.gif', '100000', 'A'),
        gif('https://media3.giphy.com/media/a/200w.gif', '100000', 'dup'),
        gif('https://evil.example/x.gif', '1000'),
        gif('https://media1.giphy.com/media/big/200w.gif', '9999999'),
        gif('https://media1.giphy.com/media/ok/200w.gif', '500000', ''),
      ],
    };
    const out = normalizeGiphy(payload);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ src: 'https://media3.giphy.com/media/a/200w.gif', alt: 'A' });
    expect(out[1].alt).toBe('Silly cat');
  });

  it('returns [] for malformed payloads', () => {
    expect(normalizeGiphy(null)).toEqual([]);
    expect(normalizeGiphy({ data: [{ images: {} }] })).toEqual([]);
  });
});
