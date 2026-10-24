import { describe, it, expect } from 'vitest';
import { preprocessHtml, wikiTitleFromHref, makeSafeExternal } from '../src/lib/reader';

describe('preprocessHtml', () => {
  it('rewrites relative hrefs and image sources to absolute wiki URLs', () => {
    const html =
      '<a href="./Black_hole">x</a><img src="./File:C.jpg"><a href="/wiki/Cat">c</a>' +
      '<img src="//upload.wikimedia.org/a.jpg"><img src="//thumb.wikimedia.org/wikipedia/commons/thumb/x/330px-x.jpg">';
    const out = preprocessHtml(html, 'en');
    expect(out).toContain('href="https://en.wikipedia.org/wiki/Black_hole"');
    expect(out).toContain('src="https://en.wikipedia.org/wiki/File:C.jpg"');
    expect(out).toContain('href="https://en.wikipedia.org/wiki/Cat"');
    expect(out).toContain('src="https://upload.wikimedia.org/a.jpg"');
    expect(out).toContain('src="https://thumb.wikimedia.org/wikipedia/commons/thumb/x/330px-x.jpg"');
  });

  it('uses the article language for the base', () => {
    const out = preprocessHtml('<a href="./Kucing">k</a>', 'id');
    expect(out).toContain('https://id.wikipedia.org/wiki/Kucing');
  });
});

describe('wikiTitleFromHref', () => {
  it('extracts article titles', () => {
    expect(wikiTitleFromHref('https://en.wikipedia.org/wiki/Black_hole', 'en')).toBe('Black hole');
    expect(wikiTitleFromHref('https://en.wikipedia.org/wiki/Black_hole#Event_horizon', 'en')).toBe('Black hole');
    expect(wikiTitleFromHref('https://en.wikipedia.org/wiki/Caf%C3%A9', 'en')).toBe('Café');
  });
  it('rejects other languages, other sites and namespaces', () => {
    expect(wikiTitleFromHref('https://id.wikipedia.org/wiki/Kucing', 'en')).toBeNull();
    expect(wikiTitleFromHref('https://example.com/wiki/X', 'en')).toBeNull();
    expect(wikiTitleFromHref('https://en.wikipedia.org/wiki/File:Cat.jpg', 'en')).toBeNull();
    expect(wikiTitleFromHref('https://en.wikipedia.org/wiki/Category:Cats', 'en')).toBeNull();
    expect(wikiTitleFromHref('https://en.wikipedia.org/wiki/Wikipedia:About', 'en')).toBeNull();
    expect(wikiTitleFromHref('https://en.wikipedia.org/wiki/', 'en')).toBeNull();
  });
});

describe('makeSafeExternal', () => {
  it('accepts http(s) only', () => {
    expect(makeSafeExternal('https://example.com/a')).toBe('https://example.com/a');
    expect(makeSafeExternal('http://example.com')).toBe('http://example.com/');
    expect(makeSafeExternal('javascript:alert(1)')).toBeNull();
    expect(makeSafeExternal('data:text/html,x')).toBeNull();
    expect(makeSafeExternal('not a url')).toBeNull();
  });
});
