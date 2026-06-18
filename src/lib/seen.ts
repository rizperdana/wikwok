import { readJson, writeJson, KEYS } from './storage';
import { capList } from './feed';

const MAX_SEEN = 600;

export interface SeenStore {
  has(id: string): boolean;
  /** Remember ids viewed in the feed; persisted in batches via flush(). */
  mark(idsToAdd: string[]): void;
  flush(): void;
  size(): number;
}

export function loadSeen(): string[] {
  const raw = readJson<unknown>(KEYS.seen, []);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
}

export function createSeenStore(): SeenStore {
  const ids = new Set<string>(loadSeen());
  let pending: string[] = [];

  return {
    has: (id) => ids.has(id),
    mark: (idsToAdd) => {
      for (const id of idsToAdd) {
        if (!ids.has(id)) {
          ids.add(id);
          pending.push(id);
        }
      }
    },
    flush: () => {
      if (pending.length === 0) return;
      pending = [];
      const limited = capList([...ids].reverse(), MAX_SEEN);
      // Rebuild the in-memory set to match the trimmed persisted list.
      ids.clear();
      for (const id of limited) ids.add(id);
      writeJson(KEYS.seen, limited);
    },
    size: () => ids.size,
  };
}
