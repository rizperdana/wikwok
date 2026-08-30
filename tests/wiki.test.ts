import { describe, it, expect } from 'vitest';
import {
  apiUrl,
  randomUrl,
  prefixUrl,
  searchUrl,
  pageHtmlUrl,
  commonsImageSearchUrl,
  trendingUrls,
  trendingFallbackLangUrl,
} from '../src/lib/wiki';

describe('wiki URL builders', () => {
  it('includes CORS origin and formatversion on every API call', () => {
    for (const url of [randomUrl('en'), prefixUrl('en', 'cat'), searchUrl('en', 'cat'), apiUrl('id', 'a=b')]) {
      expect(url).toContain('origin=*');
      expect(url).toContain('formatversion=2');
      expect(url).toContain('format=json');
    }
  });

  it('builds random URLs with lang, namespace and limit', () => {
    const url = randomUrl('id', 5);
    expect(url.startsWith('https://id.wikipedia.org/w/api.php?')).toBe(true);
    expect(url).toContain('generator=random');
    expect(url).toContain('grnlimit=5');
    expect(url).toContain('grnnamespace=0');
    expect(url).toContain('piprop=thumbnail');
  });

  it('encodes queries in prefix and search URLs', () => {
    expect(prefixUrl('en', 'black hole')).toContain('pssearch=black%20hole');
    expect(searchUrl('en', 'black hole')).toContain('gsrsearch=black%20hole');
    expect(searchUrl('en', 'c++ & life')).toContain('gsrsearch=c%2B%2B%20%26%20life');
  });

  it('builds page HTML URLs with underscores', () => {
    expect(pageHtmlUrl('en', 'Black hole')).toBe('https://en.wikipedia.org/api/rest_v1/page/html/Black_hole');
  });

  it('builds a Commons bitmap search URL for fallback images', () => {
    const url = commonsImageSearchUrl('Chak, Sindh');
    expect(url).toContain('commons.wikimedia.org/w/api.php');
    expect(url).toContain('generator=search');
    expect(url).toContain('gsrnamespace=6');
    expect(url).toContain('Chak%2C%20Sindh%20filetype%3Abitmap');
    expect(url).toContain('origin=*');
  });

  it('uses UTC yesterday first for trending and today as fallback', () => {
    const now = new Date('2026-12-27T03:00:00Z');
    const urls = trendingUrls('en', now);
    expect(urls[0]).toBe('https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/2026/12/26');
    expect(urls[1]).toBe('https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/2026/12/27');
  });

  it('handles month boundaries for trending dates', () => {
    const now = new Date('2026-03-01T12:00:00Z');
    expect(trendingUrls('id', now)[0]).toContain('/2026/02/28');
  });

  it('falls back to English pageviews for non-English languages', () => {
    const url = trendingFallbackLangUrl('ja', new Date('2026-12-27T03:00:00Z'));
    expect(url).toBe('https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/2026/12/26');
    expect(trendingFallbackLangUrl('en', new Date('2026-12-27T03:00:00Z'))).toContain('/en.wikipedia/');
  });
});
