import { describe, it, expect } from 'vitest';
import { normalizeOnThisDay } from '../src/lib/onthisday';

const longExtract = 'A '.repeat(120).trim();

describe('normalizeOnThisDay', () => {
  it('collects items across kinds and normalizes pages', () => {
    const payload = {
      selected: [
        {
          text: 'Something important happened.',
          year: 1945,
          pages: [
            {
              pageid: 1,
              title: 'Some_Article',
              normalizedtitle: 'Some Article',
              extract: longExtract,
              content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Some_Article' } },
            },
          ],
        },
      ],
      births: [
        {
          text: 'A notable person was born.',
          year: 1900,
          pages: [{ pageid: 2, title: 'Person', extract: 'too short' }],
        },
      ],
      events: [],
      deaths: [],
      holidays: [],
    };
    const items = normalizeOnThisDay(payload, 'en');
    expect(items).toHaveLength(1);
    expect(items[0].kind).toBe('selected');
    expect(items[0].year).toBe(1945);
    expect(items[0].pages[0].title).toBe('Some Article');
    expect(items[0].pages[0].url).toBe('https://en.wikipedia.org/wiki/Some_Article');
  });

  it('returns empty for malformed payloads', () => {
    expect(normalizeOnThisDay(null, 'en')).toEqual([]);
    expect(normalizeOnThisDay({}, 'en')).toEqual([]);
  });
});
