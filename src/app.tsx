import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { languageOption } from './config/site';
import { pickLang } from './lib/lang';
import { readJson, writeJson, KEYS } from './lib/storage';
import { capList, toggleInList } from './lib/feed';
import type { WikiArticle } from './lib/normalize';
import { shareArticle } from './lib/share';
import { createSeenStore } from './lib/seen';
import { fetchSummaryArticle } from './lib/summary';
import { parseDeepLink } from './lib/deeplink';
import { useRandomFeed } from './hooks/useFeed';
import { useMedia } from './hooks/useMedia';
import { Feed } from './components/Feed';
import { TabBar, type Tab } from './components/TabBar';
import { RegionSheet } from './components/RegionSheet';
import { SearchPanel } from './components/SearchPanel';
import { TrendingPanel } from './components/TrendingPanel';
import { OnThisDayPanel } from './components/OnThisDayPanel';
import { SavedPanel } from './components/SavedPanel';
import { MorePanel } from './components/MorePanel';
import { ReaderSheet } from './components/ReaderSheet';
import { GlobeIcon, SearchIcon } from './components/icons';

function initialLang(): string {
  const stored = readJson<unknown>(KEYS.lang, '');
  if (typeof stored === 'string' && stored.length >= 2) return stored;
  return pickLang(typeof navigator !== 'undefined' ? navigator.languages : undefined);
}

function loadLikes(): string[] {
  const raw = readJson<unknown>(KEYS.likes, []);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
}

function loadSaves(): WikiArticle[] {
  const raw = readJson<unknown>(KEYS.saves, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is WikiArticle => {
    if (typeof x !== 'object' || x === null) return false;
    const o = x as Record<string, unknown>;
    return typeof o.id === 'string' && typeof o.title === 'string' && typeof o.lang === 'string' && typeof o.url === 'string';
  });
}

export function App() {
  const [tab, setTab] = useState<Tab>('for-you');
  const [lang, setLang] = useState<string>(initialLang);
  const [likes, setLikes] = useState<string[]>(loadLikes);
  const [saves, setSaves] = useState<WikiArticle[]>(loadSaves);
  const [readerStack, setReaderStack] = useState<WikiArticle[]>([]);
  const [regionOpen, setRegionOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [updateReady, setUpdateReady] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const reducedMotion = useMedia('(prefers-reduced-motion: reduce)');

  const seen = useMemo(() => createSeenStore(), []);
  const feed = useRandomFeed({ lang, seen });

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Persist likes / saves.
  useEffect(() => {
    writeJson(KEYS.likes, likes);
  }, [likes]);
  useEffect(() => {
    writeJson(KEYS.saves, saves);
  }, [saves]);

  // Service worker update notice.
  useEffect(() => {
    const onUpdate = () => setUpdateReady(true);
    window.addEventListener('wikwok:update', onUpdate);
    return () => window.removeEventListener('wikwok:update', onUpdate);
  }, []);

  const likeIds = useMemo(() => new Set(likes), [likes]);
  const saveIds = useMemo(() => new Set(saves.map((s) => s.id)), [saves]);

  const handleLike = useCallback((article: WikiArticle, forceLike = false) => {
    setLikes((prev) => {
      if (forceLike) return prev.includes(article.id) ? prev : capList([article.id, ...prev], 300);
      return capList(toggleInList(prev, article.id), 300);
    });
  }, []);

  const handleSave = useCallback(
    (article: WikiArticle) => {
      setSaves((prev) => {
        if (prev.some((s) => s.id === article.id)) {
          showToast('Removed from Saved');
          return prev.filter((s) => s.id !== article.id);
        }
        showToast('Saved to your list');
        return capList([article, ...prev], 300);
      });
    },
    [showToast],
  );

  const handleShare = useCallback(
    async (article: WikiArticle) => {
      const result = await shareArticle(article);
      if (result === 'copied') showToast('Link copied to clipboard');
      else if (result === 'shared') showToast('Shared');
      else showToast('Couldn’t share — long-press the link instead');
    },
    [showToast],
  );

  const handleActiveChange = useCallback((article: WikiArticle) => {
    writeJson(KEYS.active, {
      id: article.id,
      title: article.title,
      extract: article.extract,
      description: article.description,
      thumbnail: article.thumbnail,
      lang: article.lang,
      url: article.url,
    });
  }, []);

  // Deep link: /wikwok/?article=Title&lang=en opens the reader on launch.
  useEffect(() => {
    const link = parseDeepLink(window.location.search);
    if (link.tab) setTab(link.tab);
    if (!link.article) return;
    void fetchSummaryArticle(link.article.lang, link.article.title).then((article) => {
      if (article) setReaderStack((prev) => [...prev, article]);
    });
    // Remove the query so a reload does not reopen the same article.
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const handleRead = useCallback((article: WikiArticle) => {
    setReaderStack((prev) => [...prev, article]);
  }, []);

  const handleReaderNavigate = useCallback((article: WikiArticle) => {
    setReaderStack((prev) => [...prev, article]);
  }, []);

  const handlePickLang = useCallback((code: string) => {
    setLang(code);
    writeJson(KEYS.lang, code);
    setRegionOpen(false);
    setTab('for-you');
  }, []);

  const openFromTrending = useCallback(
    async (title: string) => {
      setTab('for-you');
      const article = await fetchSummaryArticle(lang, title);
      if (article) {
        setReaderStack((prev) => [...prev, article]);
      } else {
        // Fall back to the search panel for unusual titles.
        setTab('search');
        showToast(`Search for “${title}”`);
      }
    },
    [lang, showToast],
  );

  const current = languageOption(lang);
  const topReader = readerStack.length > 0 ? readerStack[readerStack.length - 1] : null;

  return (
    <div class="app-shell">
      <div class="device relative overflow-hidden bg-ink">
        {/* For You feed stays mounted (keeps scroll position) while overlays open. */}
        <div class="absolute inset-0" hidden={tab !== 'for-you'}>
          <Feed
            items={feed.items}
            isLiked={(id) => likeIds.has(id)}
            isSaved={(id) => saveIds.has(id)}
            reducedMotion={reducedMotion}
            onActiveChange={handleActiveChange}
            onLike={handleLike}
            onSave={handleSave}
            onShare={handleShare}
            onRead={handleRead}
            onLoadMore={feed.loadMore}
            loading={feed.loading}
            error={feed.error}
            onRetry={feed.retry}
            canLoadMore={!feed.error}
          />

          {/* Top bar */}
          <header class="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[calc(10px+env(safe-area-inset-top))]">
            <div class="pointer-events-auto flex items-center gap-1.5">
              <span class="text-shadow text-[17px] font-black tracking-tight text-white">For You</span>
              <span class="mt-0.5 h-1.5 w-1.5 rounded-full bg-pink" aria-hidden="true" />
            </div>
            <div class="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                class="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md active:scale-95"
                aria-label={`Language: ${current.name} (${current.code}). Change language`}
                onClick={() => setRegionOpen(true)}
              >
                <GlobeIcon size={14} />
                <span>{current.code}</span>
              </button>
              <button
                type="button"
                class="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur-md active:scale-95"
                aria-label="Search Wikipedia"
                onClick={() => setTab('search')}
              >
                <SearchIcon size={18} />
              </button>
            </div>
          </header>
        </div>

        {tab === 'search' && (
          <SearchPanel
            lang={lang}
            isLiked={(id) => likeIds.has(id)}
            isSaved={(id) => saveIds.has(id)}
            reducedMotion={reducedMotion}
            onLike={handleLike}
            onSave={handleSave}
            onShare={handleShare}
            onRead={handleRead}
            onClose={() => setTab('for-you')}
          />
        )}
        {tab === 'trending' && (
          <TrendingPanel
            lang={lang}
            onOpen={(title) => void openFromTrending(title)}
            onOpenOnThisDay={() => setTab('on-this-day')}
            onClose={() => setTab('for-you')}
          />
        )}
        {tab === 'on-this-day' && (
          <OnThisDayPanel
            lang={lang}
            onOpen={(title) => void openFromTrending(title)}
            onClose={() => setTab('trending')}
          />
        )}
        {tab === 'saved' && (
          <SavedPanel
            saves={saves}
            onOpen={(a) => handleRead(a)}
            onRemove={(a) => {
              setSaves((prev) => prev.filter((s) => s.id !== a.id));
              showToast('Removed from Saved');
            }}
            onClose={() => setTab('for-you')}
          />
        )}
        {tab === 'more' && <MorePanel lang={lang} onPickLang={() => setRegionOpen(true)} onClose={() => setTab('for-you')} />}

        <TabBar tab={tab} onTab={setTab} />

        {regionOpen && <RegionSheet lang={lang} onPick={handlePickLang} onClose={() => setRegionOpen(false)} />}

        {topReader && (
          <ReaderSheet
            article={topReader}
            onClose={() => setReaderStack((prev) => prev.slice(0, -1))}
            onExitAll={() => setReaderStack([])}
            onNavigate={handleReaderNavigate}
          />
        )}

        {toast && (
          <div class="toast pointer-events-none absolute inset-x-0 bottom-24 z-[70] flex justify-center px-4" role="status">
            <span class="rounded-full bg-white px-4 py-2 text-xs font-bold text-black shadow-xl">{toast}</span>
          </div>
        )}

        {updateReady && (
          <button
            type="button"
            class="absolute inset-x-4 top-[calc(56px+env(safe-area-inset-top))] z-[80] rounded-full bg-cyan px-4 py-2 text-xs font-black uppercase tracking-widest text-black shadow-xl"
            onClick={() => window.dispatchEvent(new Event('wikwok:apply-update'))}
          >
            New version available — Reload
          </button>
        )}

      </div>
    </div>
  );
}
