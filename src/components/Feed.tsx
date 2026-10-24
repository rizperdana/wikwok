import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { FeedItem } from '../lib/feed';
import type { WikiArticle } from '../lib/normalize';
import { ArticleCard } from './ArticleCard';
import { ActionRail } from './ActionRail';
import { SupportCard } from './SupportCard';

interface FeedProps {
  items: FeedItem[];
  isLiked: (id: string) => boolean;
  isSaved: (id: string) => boolean;
  reducedMotion: boolean;
  onActiveChange?: (article: WikiArticle) => void;
  onLike: (article: WikiArticle, forceLike?: boolean) => void;
  onSave: (article: WikiArticle) => void;
  onShare: (article: WikiArticle) => void;
  onRead: (article: WikiArticle) => void;
  /** Infinite feed controls (omitted for search results). */
  onLoadMore?: () => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  canLoadMore?: boolean;
}

export function Feed({
  items,
  isLiked,
  isSaved,
  reducedMotion,
  onActiveChange,
  onLike,
  onSave,
  onShare,
  onRead,
  onLoadMore,
  loading = false,
  error = null,
  onRetry,
  canLoadMore = true,
}: FeedProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(active);
  activeRef.current = active;

  const goTo = useCallback((index: number) => {
    const root = scrollerRef.current;
    if (!root) return;
    const target = root.querySelector<HTMLElement>(`[data-index="${index}"]`);
    if (target) target.scrollIntoView({ block: 'start' });
  }, []);

  // Track the card that fills the viewport.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-index]'));
    if (cards.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.index);
            if (!Number.isNaN(idx)) setActive(idx);
          }
        }
      },
      { root, threshold: 0.6 },
    );
    for (const card of cards) io.observe(card);
    return () => io.disconnect();
  }, [items.length]);

  // Keyboard navigation (desktop).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      let next: number | null = null;
      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') next = activeRef.current + 1;
      else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') next = activeRef.current - 1;
      else return;
      e.preventDefault();
      goTo(Math.min(items.length - 1, Math.max(0, next)));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items.length, goTo]);

  // Prefetch more when the sentinel (below the cards) comes near the viewport.
  useEffect(() => {
    if (!onLoadMore || !canLoadMore) return;
    const sentinel = sentinelRef.current;
    const root = scrollerRef.current;
    if (!sentinel || !root || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore();
      },
      { root, rootMargin: '700px 0px' },
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [onLoadMore, canLoadMore, items.length, loading]);

  // Also top up when the active card is near the end (keyboard/scroll without sentinel).
  useEffect(() => {
    if (!onLoadMore || !canLoadMore || loading) return;
    if (items.length > 0 && active >= items.length - 2) onLoadMore();
  }, [active, items.length, onLoadMore, canLoadMore, loading]);

  const activeItem = items[active];
  const activeArticle = activeItem?.type === 'article' ? activeItem.article : null;
  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;
  useEffect(() => {
    if (activeArticle) onActiveChangeRef.current?.(activeArticle);
  }, [activeArticle]);

  return (
    <div class="relative h-full w-full overflow-hidden">
      <div ref={scrollerRef} class="snap" role="feed" aria-label="Wikipedia articles" aria-busy={loading}>
        {items.map((item, index) => (
          <div
            key={item.id}
            data-index={index}
            role="article"
            aria-posinset={index + 1}
            aria-setsize={items.length}
            aria-label={item.type === 'article' ? item.article.title : 'Support Wikwok'}
          >
            {item.type === 'article' ? (
              <ArticleCard
                article={item.article}
                active={index === active}
                mountImage={Math.abs(index - active) <= 1}
                reducedMotion={reducedMotion}
                onLike={onLike}
                onRead={onRead}
              />
            ) : (
              <SupportCard seed={item.id} active={index === active} />
            )}
          </div>
        ))}
        {/* Spacer acts as the intersection target so the scroller never scrolls past the last card. */}
        {onLoadMore && (
          <div ref={sentinelRef} aria-hidden="true" class="snap-sentinel pointer-events-none w-full" />
        )}
      </div>

      {activeArticle && (
        <ActionRail
          article={activeArticle}
          liked={isLiked(activeArticle.id)}
          saved={isSaved(activeArticle.id)}
          onLike={() => onLike(activeArticle)}
          onSave={() => onSave(activeArticle)}
          onShare={() => onShare(activeArticle)}
          onRead={() => onRead(activeArticle)}
        />
      )}

      {/* Loading state */}
      {loading && (
        <div
          class="pointer-events-none absolute inset-x-0 bottom-20 z-20 flex items-center justify-center gap-2 text-xs font-semibold text-white/70"
          role="status"
        >
          <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/25 border-t-white" />
          Loading more…
        </div>
      )}

      {/* Error card */}
      {error && onRetry && (
        <div class="absolute inset-x-4 bottom-24 z-30 rounded-2xl border border-white/10 bg-[#141416] p-4 text-center shadow-2xl">
          <p class="text-sm text-white/80">{error}</p>
          <button
            type="button"
            class="mt-3 rounded-full bg-white px-5 py-2 text-xs font-black uppercase tracking-widest text-black active:scale-95"
            onClick={onRetry}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && items.length === 0 && !error && (
        <div class="grid h-full w-full place-items-center">
          <div class="flex flex-col items-center gap-3 text-white/70" role="status">
            <span class="h-8 w-8 animate-spin rounded-full border-4 border-white/15 border-t-pink" />
            <p class="text-sm font-semibold">Discovering knowledge…</p>
          </div>
        </div>
      )}
    </div>
  );
}
