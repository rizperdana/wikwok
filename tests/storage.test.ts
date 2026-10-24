import { describe, it, expect } from 'vitest';
import { readJson, writeJson, KEYS } from '../src/lib/storage';
import type { MinimalStore } from '../src/lib/storage';

function memoryStore(initial: Record<string, string> = {}): MinimalStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

describe('storage', () => {
  it('round-trips JSON', () => {
    const s = memoryStore();
    writeJson('k', ['a', 'b'], s);
    expect(readJson('k', [] as string[], s)).toEqual(['a', 'b']);
  });
  it('returns fallback for corrupt JSON', () => {
    const s = memoryStore({ k: '{oops' });
    expect(readJson('k', 42, s)).toBe(42);
  });
  it('returns fallback when the store is null', () => {
    expect(readJson('k', 'fallback', null)).toBe('fallback');
  });
  it('swallows quota errors', () => {
    const throwing: MinimalStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(() => writeJson('k', { big: true }, throwing)).not.toThrow();
  });
  it('exposes stable keys', () => {
    expect(KEYS).toEqual({
      lang: 'wikwok:lang',
      likes: 'wikwok:likes',
      saves: 'wikwok:saves',
      seen: 'wikwok:seen',
      gifs: 'wikwok:gifs',
      giphyCalls: 'wikwok:giphy-calls',
      active: 'wikwok:active',
    });
  });
});
