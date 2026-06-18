import type { WikiArticle } from '../lib/normalize';
import { HeartIcon, BookmarkIcon, ShareIcon, ExpandIcon } from './icons';

interface ActionRailProps {
  article: WikiArticle;
  liked: boolean;
  saved: boolean;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
  onRead: () => void;
}

export function ActionRail({ article, liked, saved, onLike, onSave, onShare, onRead }: ActionRailProps) {
  const btn =
    'flex h-12 w-12 items-center justify-center rounded-full bg-black/35 backdrop-blur-md border border-white/10 transition active:scale-90 hover:bg-black/55';
  const label = 'mt-1 text-[10px] font-semibold text-white/80 text-shadow';

  return (
    <div class="absolute right-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-4">
      <div class="flex flex-col items-center">
        <button
          type="button"
          class={btn}
          aria-label={liked ? `Liked ${article.title} — tap to remove like` : `Like ${article.title}`}
          aria-pressed={liked}
          onClick={(e) => {
            e.stopPropagation();
            onLike();
          }}
        >
          <HeartIcon size={24} filled={liked} class={liked ? 'text-pink' : 'text-white'} />
        </button>
        <span class={label}>{liked ? 'Liked' : 'Like'}</span>
      </div>

      <div class="flex flex-col items-center">
        <button
          type="button"
          class={btn}
          aria-label={saved ? `Saved ${article.title} — tap to remove` : `Save ${article.title}`}
          aria-pressed={saved}
          onClick={(e) => {
            e.stopPropagation();
            onSave();
          }}
        >
          <BookmarkIcon size={22} filled={saved} class={saved ? 'text-cyan' : 'text-white'} />
        </button>
        <span class={label}>{saved ? 'Saved' : 'Save'}</span>
      </div>

      <div class="flex flex-col items-center">
        <button
          type="button"
          class={btn}
          aria-label={`Share ${article.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onShare();
          }}
        >
          <ShareIcon size={22} class="text-white" />
        </button>
        <span class={label}>Share</span>
      </div>

      <div class="flex flex-col items-center">
        <button
          type="button"
          class={btn}
          aria-label={`Read ${article.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onRead();
          }}
        >
          <ExpandIcon size={22} class="text-white" />
        </button>
        <span class={label}>Read</span>
      </div>
    </div>
  );
}
