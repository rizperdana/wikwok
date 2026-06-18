import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { fetchJson, prefixUrl, searchUrl } from '../lib/wiki';
import { normalizeQuery, normalizeSuggestions, type WikiArticle } from '../lib/normalize';
import { Sheet } from './Sheet';
import { Feed } from './Feed';
import { SearchIcon } from './icons';

interface SearchPanelProps {
  lang: string;
  isLiked: (id: string) => boolean;
  isSaved: (id: string) => boolean;
  reducedMotion: boolean;
  onLike: (article: WikiArticle, forceLike?: boolean) => void;
  onSave: (article: WikiArticle) => void;
  onShare: (article: WikiArticle) => void;
  onRead: (article: WikiArticle) => void;
  onClose: () => void;
}

export function SearchPanel({
  lang,
  isLiked,
  isSaved,
  reducedMotion,
  onLike,
  onSave,
  onShare,
  onRead,
  onClose,
}: SearchPanelProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [results, setResults] = useState<WikiArticle[] | null>(null);
  const [resultsFor, setResultsFor] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<number | undefined>(undefined);
  const seqRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setResults(null);
    setResultsFor('');
    setError(null);
    setLoading(false);
    setSuggestions([]);
    seqRef.current += 1;
  }, []);

  const runSearch = useCallback(
    async (q: string) => {
      const term = q.trim();
      if (!term) return;
      const seq = ++seqRef.current;
      setLoading(true);
      setError(null);
      setSuggestions([]);
      try {
        const payload = await fetchJson(searchUrl(lang, term, 10), 8000);
        const articles = normalizeQuery(payload, lang);
        if (seq !== seqRef.current) return;
        setResults(articles);
        setResultsFor(term);
        if (articles.length === 0) setError('No articles found for that search.');
      } catch {
        if (seq === seqRef.current) setError('Search failed. Try again.');
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    },
    [lang],
  );

  // Debounced autocomplete.
  const onInput = (value: string) => {
    setQuery(value);
    window.clearTimeout(debounceRef.current);
    const term = value.trim();
    if (term.length < 2) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = window.setTimeout(async () => {
      const seq = ++seqRef.current;
      try {
        const payload = await fetchJson(prefixUrl(lang, term, 8), 5000);
        if (seq === seqRef.current) setSuggestions(normalizeSuggestions(payload));
      } catch {
        if (seq === seqRef.current) setSuggestions([]);
      }
    }, 250);
  };

  useEffect(() => () => window.clearTimeout(debounceRef.current), []);

  // Reset results when the language changes.
  useEffect(() => {
    reset();
    setQuery('');
  }, [lang, reset]);

  if (results !== null) {
    const items = results.map((a) => ({ type: 'article' as const, id: a.id, article: a }));
    return (
      <div class="absolute inset-0 z-50 bg-ink">
        <Sheet title={resultsFor ? `Results for “${resultsFor}”` : 'Results'} onClose={onClose} onBack={reset}>
          <div class="relative h-full">
            {items.length > 0 ? (
              <Feed
                items={items}
                isLiked={isLiked}
                isSaved={isSaved}
                reducedMotion={reducedMotion}
                onLike={onLike}
                onSave={onSave}
                onShare={onShare}
                onRead={onRead}
              />
            ) : (
              <div class="grid h-full place-items-center px-6 text-center text-sm text-white/60">
                <div>
                  <p>{error ?? 'No results found.'}</p>
                  <button type="button" class="mt-4 rounded-full bg-white px-4 py-2 text-xs font-black uppercase tracking-widest text-black" onClick={reset}>
                    Try another search
                  </button>
                </div>
              </div>
            )}
          </div>
        </Sheet>
      </div>
    );
  }

  return (
    <Sheet title="Search" onClose={onClose}>
      <div class="px-4 pt-4">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query);
          }}
          class="relative"
        >
          <SearchIcon size={18} class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onInput={(e) => onInput((e.target as HTMLInputElement).value)}
            placeholder="Search Wikipedia…"
            aria-label="Search Wikipedia"
            enterkeyhint="search"
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            class="w-full rounded-full border border-white/15 bg-white/5 py-3 pl-11 pr-4 text-base text-white placeholder:text-white/35 focus:border-cyan/60 focus:outline-none"
            autoFocus
          />
        </form>
        {loading && (
          <div class="mt-6 flex items-center justify-center gap-2 text-xs text-white/60" role="status">
            <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-cyan" />
            Searching…
          </div>
        )}
        {error && !loading && <p class="mt-6 text-center text-sm text-white/60">{error}</p>}
      </div>

      {suggestions.length > 0 && (
        <ul class="mt-3 px-3" aria-label="Suggestions">
          {suggestions.map((s) => (
            <li key={s}>
              <button
                type="button"
                class="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] text-white/90 hover:bg-white/5"
                onClick={() => {
                  setQuery(s);
                  void runSearch(s);
                }}
              >
                <SearchIcon size={16} class="shrink-0 text-white/35" />
                <span class="truncate">{s}</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              class="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-bold text-cyan hover:bg-white/5"
              onClick={() => void runSearch(query)}
            >
              <SearchIcon size={16} class="shrink-0" />
              <span class="truncate">Search all results for “{query.trim()}”</span>
            </button>
          </li>
        </ul>
      )}

      {suggestions.length === 0 && !loading && !error && query.trim().length < 2 && (
        <div class="mt-10 px-8 text-center text-sm leading-relaxed text-white/45">
          <p class="mb-2 text-3xl" aria-hidden="true">
            🔎
          </p>
          Type at least two letters to see suggestions, or press Enter to search.
        </div>
      )}
    </Sheet>
  );
}
