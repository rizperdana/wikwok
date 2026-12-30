import { useEffect, useState } from 'preact/hooks';
import { fetchTrending } from '../lib/trending';
import { formatViews, type TrendingTopic } from '../lib/normalize';
import { Sheet } from './Sheet';
import { CalendarIcon, TrendIcon } from './icons';

interface TrendingPanelProps {
  lang: string;
  onOpen: (title: string) => void;
  onOpenOnThisDay: () => void;
  onClose: () => void;
}

export function TrendingPanel({ lang, onOpen, onOpenOnThisDay, onClose }: TrendingPanelProps) {
  const [topics, setTopics] = useState<TrendingTopic[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setTopics(null);
    fetchTrending(lang).then((list) => {
      if (!cancelled) setTopics(list);
    });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  return (
    <Sheet title="Trending on Wikipedia" onClose={onClose}>
      <div class="px-4 pt-4">
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-2xl border border-cyan/25 bg-cyan/10 px-4 py-3 text-left"
          onClick={onOpenOnThisDay}
        >
          <CalendarIcon size={20} class="text-cyan" />
          <span class="flex-1">
            <span class="block text-sm font-bold text-white">On This Day</span>
            <span class="block text-xs text-white/50">What happened on today’s date in history</span>
          </span>
        </button>
      </div>
      {topics === null && (
        <div class="mt-12 flex flex-col items-center gap-2 text-white/60" role="status">
          <span class="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-pink" />
          <p class="text-xs">Loading today’s most-read articles…</p>
        </div>
      )}
      {topics !== null && topics.length === 0 && (
        <div class="mt-12 px-8 text-center text-sm text-white/50">
          <TrendIcon size={30} class="mx-auto mb-3 opacity-50" />
          <p>Trending data isn’t available right now. Try again later.</p>
        </div>
      )}
      {topics !== null && topics.length > 0 && (
        <ol class="px-3 pt-3">
          {topics.map((t, i) => (
            <li key={t.title}>
              <button
                type="button"
                class="mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-white/5 active:bg-white/10"
                onClick={() => onOpen(t.title)}
              >
                <span class={`w-6 shrink-0 text-center text-lg font-black ${i < 3 ? 'text-pink' : 'text-white/35'}`}>{i + 1}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[15px] font-bold text-white">{t.title}</span>
                  <span class="block text-xs text-white/45">{formatViews(t.views)} views yesterday</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}
