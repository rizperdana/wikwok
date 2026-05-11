import { describe, it, expect } from 'vitest';
import { pickLang, isSupported } from '../src/lib/lang';

describe('pickLang', () => {
  it('maps region subtags to base language', () => {
    expect(pickLang(['id-ID', 'en'])).toBe('id');
    expect(pickLang(['en-US'])).toBe('en');
  });
  it('skips unsupported languages', () => {
    expect(pickLang(['xx-YY', 'en-US'])).toBe('en');
  });
  it('falls back to English when empty or undefined', () => {
    expect(pickLang([])).toBe('en');
    expect(pickLang(undefined)).toBe('en');
  });
  it('supports known codes only', () => {
    expect(isSupported('id')).toBe(true);
    expect(isSupported('jv')).toBe(true);
    expect(isSupported('xx')).toBe(false);
  });
});
