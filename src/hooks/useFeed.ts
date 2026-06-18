import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { appendArticles, createFeed, type FeedItem, type FeedState } from '../lib/feed';
import { fetchJson, randomUrl } from '../lib/wiki';
import { normalizeQuery } from '../lib/normalize';
import { MONETIZATION } from '../config/monetization';
import type { SeenStore } from '../lib/seen';

const BATCH = 8;
const MIN_GAP = MONETIZATION.supportEvery.min;
const MAX_GAP = MONETIZATION.supportEvery.max;

export interface UseFeedOptions {
  lang: string;
  seen: SeenStore;
}

export interface FeedApi {
  items: FeedItem[];
  loading: boolean;
  error: string | null;
  loadMore: () => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
}

export function useRandomFeed({ lang, seen }: UseFeedOptions): FeedApi {
  const [state, setState] = useState<FeedState>(() => createFeed(undefined, MIN_GAP, MAX_GAP));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const langRef = useRef(lang);
  const stateRef = useRef(state);
  stateRef.current = state;

  const loadMore = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    setError(null);
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const payload = await fetchJson(randomUrl(langRef.current, BATCH));
        const articles = normalizeQuery(payload, langRef.current);
        const { state: next, added } = appendArticles(stateRef.current, articles, seen, undefined, MIN_GAP, MAX_GAP);
        if (added.length > 0) {
          seen.mark(added.map((a) => a.id));
          seen.flush();
          setState(next);
          return;
        }
        // Every page came back filtered (stubs/disambiguation/duplicates) — try another random batch.
      }
      if (stateRef.current.items.length === 0) {
        setError('No new articles came back. Tap retry.');
      }
    } catch {
      setError("Couldn't reach Wikipedia. Check your connection and retry.");
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }, [seen]);

  // Reset + reload whenever the language changes.
  useEffect(() => {
    langRef.current = lang;
    setState(createFeed(undefined, MIN_GAP, MAX_GAP));
    setError(null);
    busyRef.current = false;
    void loadMore();
  }, [lang, loadMore]);

  const retry = useCallback(async () => {
    await loadMore();
  }, [loadMore]);

  const reset = useCallback(() => {
    setState(createFeed(undefined, MIN_GAP, MAX_GAP));
    setError(null);
  }, []);

  return { items: state.items, loading, error, loadMore, retry, reset };
}
