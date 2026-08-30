import { describe, it, expect } from 'vitest';
import {
  normalizePage,
  normalizeQuery,
  normalizeSuggestions,
  normalizeTrending,
  normalizeCommonsImage,
  stripUtm,
  formatViews,
} from '../src/lib/normalize';

const longExtract = 'A '.repeat(120).trim();

describe('normalizePage', () => {
  it('maps a valid page', () => {
    const a = normalizePage(
      {
        pageid: 123,
        title: 'Black hole',
        extract: longExtract,
        description: ' Compact astronomical body ',
        thumbnail: {
          source: 'https://upload.wikimedia.org/x.jpg?utm_source=en.wikipedia.org&utm_campaign=api',
          width: 640,
          height: 480,
        },
        fullurl: 'https://en.wikipedia.org/wiki/Black_hole',
      },
      'en',
    );
    expect(a).not.toBeNull();
    expect(a!.id).toBe('en:123');
    expect(a!.description).toBe('Compact astronomical body');
    expect(a!.thumbnail!.source).toBe('https://upload.wikimedia.org/x.jpg');
    expect(a!.url).toBe('https://en.wikipedia.org/wiki/Black_hole');
  });

  it('drops disambiguation pages', () => {
    const a = normalizePage({ title: 'Mercury', extract: longExtract, pageprops: { disambiguation: '' } }, 'en');
    expect(a).toBeNull();
  });

  it('drops short extracts', () => {
    expect(normalizePage({ title: 'Stub', extract: 'too short' }, 'en')).toBeNull();
  });

  it('drops namespace titles', () => {
    expect(normalizePage({ title: 'File:Cat.jpg', extract: longExtract }, 'en')).toBeNull();
    expect(normalizePage({ title: 'Wikipedia:About', extract: longExtract }, 'en')).toBeNull();
  });

  it('falls back to a constructed URL when fullurl is missing', () => {
    const a = normalizePage({ title: 'Black hole', extract: longExtract }, 'en');
    expect(a!.url).toBe('https://en.wikipedia.org/wiki/Black_hole');
    expect(a!.id).toBe('en:Black hole');
  });

  it('ignores malformed raw values', () => {
    expect(normalizePage(null, 'en')).toBeNull();
    expect(normalizePage('x', 'en')).toBeNull();
    expect(normalizePage({ title: 5, extract: longExtract }, 'en')).toBeNull();
  });
});

describe('normalizeQuery', () => {
  it('keeps API order via index and filters invalid pages', () => {
    const pages = [
      { title: 'Second', extract: longExtract, index: 2 },
      { title: 'Short', extract: 'no', index: 1 },
      { title: 'First', extract: longExtract, index: 1 },
    ];
    const out = normalizeQuery({ query: { pages } }, 'en');
    expect(out.map((a) => a.title)).toEqual(['First', 'Second']);
  });
  it('returns [] for malformed payloads', () => {
    expect(normalizeQuery(null, 'en')).toEqual([]);
    expect(normalizeQuery({ query: {} }, 'en')).toEqual([]);
  });
});

describe('normalizeSuggestions', () => {
  it('dedupes and caps at 8', () => {
    const titles = Array.from({ length: 12 }, (_, i) => ({ title: `T${i}` }));
    titles.push({ title: 'T0' });
    const out = normalizeSuggestions({ query: { prefixsearch: titles } });
    expect(out.length).toBe(8);
    expect(new Set(out).size).toBe(out.length);
  });
});

describe('normalizeTrending', () => {
  it('filters namespaces and Main_Page, converts underscores, caps 10', () => {
    const articles = [
      { article: 'Main_Page', views: 9 },
      { article: 'Special:Search', views: 9 },
      { article: 'File:Cat.jpg', views: 9 },
      ...Array.from({ length: 12 }, (_, i) => ({ article: `Article_${i}`, views: 100 + i })),
    ];
    const out = normalizeTrending({ items: [{ articles }] });
    expect(out.length).toBe(10);
    expect(out[0]).toEqual({ title: 'Article 0', views: 100 });
  });
});

describe('normalizeCommonsImage', () => {
  const page = (title: string, info: Record<string, unknown>) => ({ query: { pages: [{ title, imageinfo: [info] }] } });

  it('picks the first usable bitmap thumbnail and strips tracking query', () => {
    const out = normalizeCommonsImage(
      page('File:Village view.jpg', {
        mime: 'image/jpeg',
        width: 1600,
        thumbwidth: 640,
        thumbheight: 480,
        thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/v.jpg/640px-v.jpg?utm_source=commons.wikimedia.org',
      }),
    );
    expect(out).toEqual({
      source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/v.jpg/640px-v.jpg',
      width: 640,
      height: 480,
    });
  });

  it('skips logos, svg, and tiny images', () => {
    const payload = {
      query: {
        pages: [
          { title: 'File:Coat of arms.svg', imageinfo: [{ mime: 'image/svg+xml', width: 400, thumburl: 'https://x/1' }] },
          { title: 'File:Logo.png', imageinfo: [{ mime: 'image/png', width: 800, thumburl: 'https://x/2' }] },
          { title: 'File:Tiny.jpg', imageinfo: [{ mime: 'image/jpeg', width: 120, thumburl: 'https://x/3' }] },
          { title: 'File:Good.jpg', imageinfo: [{ mime: 'image/jpeg', width: 900, thumburl: 'https://x/4' }] },
        ],
      },
    };
    expect(normalizeCommonsImage(payload)?.source).toBe('https://x/4');
  });

  it('returns undefined for empty or malformed payloads', () => {
    expect(normalizeCommonsImage(null)).toBeUndefined();
    expect(normalizeCommonsImage({})).toBeUndefined();
    expect(normalizeCommonsImage({ query: { pages: [] } })).toBeUndefined();
  });
});

describe('helpers', () => {
  it('strips query strings', () => {
    expect(stripUtm('https://upload.wikimedia.org/a.jpg?x=1&y=2')).toBe('https://upload.wikimedia.org/a.jpg');
    expect(stripUtm('not a url')).toBe('not a url');
  });
  it('formats view counts', () => {
    expect(formatViews(950)).toBe('950');
    expect(formatViews(12_400)).toBe('12k');
    expect(formatViews(1_250_000)).toBe('1.3M');
  });
});
