import { useEffect, useRef, useState } from 'preact/hooks';
import type { Thumb, WikiArticle } from '../lib/normalize';
import { normalizeCommonsImage } from '../lib/normalize';
import { commonsImageSearchUrl, fetchJson } from '../lib/wiki';
import { gradientFor, hashString } from '../lib/hash';
import { useCatGif } from '../hooks/useCatGif';
import { HeartIcon, ExpandIcon } from './icons';

const fallbackCache = new Map<string, Thumb | undefined>();

interface ArticleCardProps {
  article: WikiArticle;
  active: boolean;
  /** Mount the image for the active card and its immediate neighbours only. */
  mountImage: boolean;
  reducedMotion: boolean;
  onLike: (article: WikiArticle, forceLike?: boolean) => void;
  onRead: (article: WikiArticle) => void;
}

const KENBURNS = ['kb-a', 'kb-b', 'kb-c', 'kb-d'] as const;

export function ArticleCard({ article, active, mountImage, reducedMotion, onLike, onRead }: ArticleCardProps) {
  const [burst, setBurst] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const [fallback, setFallback] = useState<Thumb | undefined>(() => fallbackCache.get(article.id));
  const catEnabled = mountImage && Boolean(article.thumbnail?.source ? !imgOk : true);
  const cat = useCatGif(undefined, catEnabled);
  const lastTapRef = useRef(0);
  const burstTimer = useRef<number | undefined>(undefined);

  // Lead thumbnail missing or failed to load: ask Wikimedia Commons for a suitable image.
  useEffect(() => {
    if (article.thumbnail?.source && imgOk) return;
    if (fallbackCache.has(article.id)) {
      setFallback(fallbackCache.get(article.id));
      return;
    }
    let cancelled = false;
    fetchJson(commonsImageSearchUrl(article.title), 7000)
      .then((payload) => {
        const found = normalizeCommonsImage(payload);
        fallbackCache.set(article.id, found);
        if (!cancelled) setFallback(found);
      })
      .catch(() => {
        fallbackCache.set(article.id, undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [article.id, article.title, article.thumbnail, imgOk]);

  const handlePointerUp = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      lastTapRef.current = 0;
      setBurst(true);
      window.clearTimeout(burstTimer.current);
      burstTimer.current = window.setTimeout(() => setBurst(false), 700);
      onLike(article, true);
    } else {
      lastTapRef.current = now;
    }
  };

  const imageSrc =
    imgOk && article.thumbnail?.source ? article.thumbnail.source : fallback?.source ? fallback.source : undefined;
  const showImage = mountImage && Boolean(imageSrc);
  const showCat = mountImage && !showImage;
  const kbClass = KENBURNS[hashString(article.id) % KENBURNS.length];
  const motionClass = active && !reducedMotion ? kbClass : '';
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
          <>
            {/* Ambient backdrop: same image, blurred and scaled, so any letterbox edge blends in */}
            <img
              src={imageSrc}
              alt=""
              aria-hidden="true"
              class="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl saturate-150"
              loading={mountImage ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
            />
            <div class={`${motionClass} absolute inset-0`} data-kenburns={motionClass || undefined}>
              <img
                src={imageSrc}
                alt=""
                class="h-full w-full object-cover"
                loading={mountImage ? 'eager' : 'lazy'}
                decoding="async"
                fetchpriority={active ? 'high' : 'auto'}
                onError={() => setImgOk(false)}
                draggable={false}
              />
            </div>
          </>
        )}
        {showCat && (
          <div class={`${motionClass} absolute inset-0`} data-kenburns={motionClass || undefined}>
            <img
              src={cat.src}
              alt=""
              class="h-full w-full object-cover opacity-20 saturate-150"
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </div>
        )}
        {!showImage && !article.thumbnail?.source && showCat === false && (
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
      <div class={`card-text absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 px-4 pb-[calc(84px+env(safe-area-inset-bottom))] pr-20 ${showImage ? '' : 'card-text-hero'}`}>
        {article.description && (
          <span class="text-shadow w-fit rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white/85 backdrop-blur-sm">
            # {article.description}
          </span>
        )}
        <h2 class={`text-shadow line-clamp-3 font-black leading-[1.08] tracking-tight ${showImage ? 'text-[26px] sm:text-3xl' : 'text-[38px] sm:text-5xl'}`}>
          {article.title}
        </h2>
        <p class={`text-shadow line-clamp-3 leading-snug text-white/90 ${showImage ? 'text-[15px]' : 'text-[17px]'}`}>{extract}</p>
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
          {showCat && (
            <>
              <span aria-hidden="true">·</span>
              <a
                href="https://wikimedia.org/"
                target="_blank"
                rel="noopener noreferrer"
                class="underline decoration-white/30 underline-offset-2 hover:text-white"
                onClick={(e) => e.stopPropagation()}
              >
                Commons
              </a>
            </>
          )}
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
