import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { appendArticles, createFeed, seedFeed, type FeedItem, type FeedState } from '../lib/feed';
import { fetchJson, randomUrl } from '../lib/wiki';
import { normalizeQuery, type WikiArticle, type Thumb } from '../lib/normalize';
import { isRecord, isString, isNumber } from '../lib/guards';
import { MONETIZATION } from '../config/monetization';
import { readJson, KEYS } from '../lib/storage';
import type { SeenStore } from '../lib/seen';

function loadResumeArticle(lang: string): WikiArticle | null {
  const raw = readJson<unknown>(KEYS.active, null);
  if (!isRecord(raw)) return null;
  if (raw.lang !== lang) return null;
  if (!isString(raw.id) || !isString(raw.title) || !isString(raw.extract) || !isString(raw.url)) return null;
  let thumbnail: Thumb | undefined;
  if (isRecord(raw.thumbnail) && isString(raw.thumbnail.source)) {
    thumbnail = {
      source: raw.thumbnail.source,
      width: isNumber(raw.thumbnail.width) ? raw.thumbnail.width : undefined,
      height: isNumber(raw.thumbnail.height) ? raw.thumbnail.height : undefined,
    };
  }
  return {
    id: raw.id,
    title: raw.title,
    extract: raw.extract,
    lang,
    url: raw.url,
    description: isString(raw.description) ? raw.description : undefined,
    thumbnail,
  };
}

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
  const [state, setState] = useState<FeedState>(() =>
    seedFeed(createFeed(undefined, MIN_GAP, MAX_GAP), loadResumeArticle(lang)),
  );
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

  // Reset + reload whenever the language changes (seed with the last article read in that language).
  useEffect(() => {
    langRef.current = lang;
    const fresh = seedFeed(createFeed(undefined, MIN_GAP, MAX_GAP), loadResumeArticle(lang));
    stateRef.current = fresh;
    setState(fresh);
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
