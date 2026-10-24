export interface MinimalStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStore(): MinimalStore | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, fallback: T, store: MinimalStore | null = defaultStore()): T {
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown, store: MinimalStore | null = defaultStore()): void {
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded or private mode — ignore
  }
}

export const KEYS = {
  lang: 'wikwok:lang',
  likes: 'wikwok:likes',
  saves: 'wikwok:saves',
  seen: 'wikwok:seen',
  gifs: 'wikwok:gifs',
  giphyCalls: 'wikwok:giphy-calls',
  active: 'wikwok:active',
} as const;
