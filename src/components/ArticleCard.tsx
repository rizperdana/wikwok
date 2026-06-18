import { useRef, useState } from 'preact/hooks';
import type { WikiArticle } from '../lib/normalize';
import { gradientFor } from '../lib/hash';
import { HeartIcon, ExpandIcon } from './icons';

interface ArticleCardProps {
  article: WikiArticle;
  active: boolean;
  /** Mount the image for the active card and its immediate neighbours only. */
  mountImage: boolean;
  reducedMotion: boolean;
  onLike: (article: WikiArticle, forceLike?: boolean) => void;
  onRead: (article: WikiArticle) => void;
}

export function ArticleCard({ article, active, mountImage, reducedMotion, onLike, onRead }: ArticleCardProps) {
  const [burst, setBurst] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const lastTapRef = useRef(0);
  const burstTimer = useRef<number | undefined>(undefined);

  const handlePointerUp = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      lastTapRef.current = 0;
      onLike(article, true);
      setBurst(true);
      window.clearTimeout(burstTimer.current);
      burstTimer.current = window.setTimeout(() => setBurst(false), 720);
    } else {
      lastTapRef.current = now;
    }
  };

  const showImage = mountImage && article.thumbnail?.source && imgOk;
  const extract = article.extract.length > 230 ? `${article.extract.slice(0, 230).trimEnd()}…` : article.extract;

  return (
    <section
      class="relative h-full w-full overflow-hidden bg-ink text-white select-none"
      aria-label={article.title}
      aria-current={active ? 'true' : undefined}
      data-article-id={article.id}
      onPointerUp={handlePointerUp}
    >
      {/* Background layer */}
      <div class="absolute inset-0" style={{ background: gradientFor(article.id) }}>
        {showImage && (
          <div class={active && !reducedMotion ? 'kenburns absolute inset-0' : 'absolute inset-0'}>
            <img
              src={article.thumbnail!.source}
              alt=""
              class="h-full w-full object-cover"
              loading={active ? 'eager' : 'lazy'}
              decoding="async"
              fetchpriority={active ? 'high' : 'auto'}
              onError={() => setImgOk(false)}
              draggable={false}
            />
          </div>
        )}
        {!article.thumbnail?.source && (
          <div class="absolute inset-0 grid place-items-center opacity-25">
            <span class="text-7xl font-black tracking-tighter">W</span>
          </div>
        )}
        <div class="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/15" />
        <div class="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-transparent" />
      </div>

      {/* Heart burst */}
      {burst && (
        <div class="pointer-events-none absolute inset-0 z-30 grid place-items-center">
          <HeartIcon size={120} filled class="heart-burst text-pink drop-shadow-[0_8px_30px_rgba(254,44,85,0.6)]" />
        </div>
      )}

      {/* Text block */}
      <div class="card-text absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 px-4 pb-[calc(84px+env(safe-area-inset-bottom))] pr-20">
        {article.description && (
          <span class="text-shadow w-fit rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white/85 backdrop-blur-sm">
            # {article.description}
          </span>
        )}
        <h2 class="text-shadow line-clamp-3 text-[26px] font-black leading-[1.08] tracking-tight sm:text-3xl">
          {article.title}
        </h2>
        <p class="text-shadow line-clamp-3 text-[15px] leading-snug text-white/90">{extract}</p>
        <div class="mt-1 flex items-center gap-2 text-[11px] text-white/60">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            class="underline decoration-white/30 underline-offset-2 hover:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            Wikipedia
          </a>
          <span aria-hidden="true">·</span>
          <span>CC BY-SA 4.0</span>
        </div>
        <button
          type="button"
          class="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-bold uppercase tracking-widest backdrop-blur-sm transition active:scale-95"
          onClick={(e) => {
            e.stopPropagation();
            onRead(article);
          }}
        >
          Read article
          <ExpandIcon size={14} />
        </button>
      </div>
    </section>
  );
}
