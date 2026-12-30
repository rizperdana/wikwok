import { useEffect, useRef, useState } from 'preact/hooks';
import type { WikiArticle } from '../lib/normalize';
import { fetchText, pageHtmlUrl } from '../lib/wiki';
import { preprocessHtml, wikiTitleFromHref, makeSafeExternal, wikiBase } from '../lib/reader';
import { CloseIcon, ExternalIcon, ChevronLeftIcon } from './icons';
import { pushModal, popModal, isTopModal } from '../lib/modalStack';

interface ReaderSheetProps {
  article: WikiArticle;
  onClose: () => void;
  /** Close the reader entirely (exit to feed), not just the top article. */
  onExitAll: () => void;
  /** Open another wiki article in the reader (in-app link click). */
  onNavigate: (article: WikiArticle) => void;
}

interface PageHtml {
  html: string;
  title: string;
}

const SANITIZE_CONFIG = {
  FORBID_TAGS: ['script', 'style', 'link', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'meta', 'base'],
  FORBID_ATTR: ['srcset', 'sizes', 'style'],
  ALLOW_DATA_ATTR: false,
};

export function ReaderSheet({ article, onClose, onExitAll, onNavigate }: ReaderSheetProps) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [page, setPage] = useState<PageHtml | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setPage(null);
    (async () => {
      try {
        // Lazy: DOMPurify is ~25 KB gzipped and only needed once a reader is opened;
        // a static import would push it into the first-load bundle and blow the JS budget.
        const [{ default: DOMPurify }, html] = await Promise.all([
          import('dompurify'),
          fetchText(pageHtmlUrl(article.lang, article.title)),
        ]);
        if (cancelled) return;
        const clean = DOMPurify.sanitize(preprocessHtml(html, article.lang), SANITIZE_CONFIG);
        setPage({ html: clean, title: article.title });
        setState('ready');
      } catch {
        if (!cancelled) setState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [article.lang, article.title]);

  // Enhance links and lazy-load images once sanitized HTML is mounted.
  useEffect(() => {
    const root = bodyRef.current;
    if (!root || state !== 'ready') return;
    const base = wikiBase(article.lang);
    for (const img of Array.from(root.querySelectorAll('img'))) {
      img.loading = 'lazy';
      img.decoding = 'async';
      img.removeAttribute('srcset');
    }
    for (const a of Array.from(root.querySelectorAll('a[href]'))) {
      const href = a.getAttribute('href') ?? '';
      if (href.startsWith(`${base}/wiki/`)) {
        const title = wikiTitleFromHref(href, article.lang);
        if (title) {
          a.setAttribute('data-wiki-link', title);
          a.removeAttribute('target');
        } else {
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer nofollow');
        }
      } else {
        const safe = makeSafeExternal(href);
        if (!safe) {
          a.removeAttribute('href');
        } else {
          a.setAttribute('href', safe);
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer nofollow');
        }
      }
    }
    root.scrollTop = 0;
  }, [state, article.lang, article.title]);

  // Close on Escape (only when topmost), focus the dialog.
  const onExitAllRef = useRef(onExitAll);
  onExitAllRef.current = onExitAll;
  useEffect(() => {
    const id = Symbol('reader');
    pushModal(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopModal(id)) onExitAllRef.current();
    };
    window.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      popModal(id);
    };
  }, []);

  const handleClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const link = target?.closest<HTMLAnchorElement>('a[data-wiki-link]');
    if (!link) return;
    const title = link.getAttribute('data-wiki-link');
    if (!title) return;
    e.preventDefault();
    onNavigate({
      id: `${article.lang}:${title}`,
      title,
      extract: '',
      lang: article.lang,
      url: `${wikiBase(article.lang)}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
    });
  };

  return (
    <div class="absolute inset-0 z-[60] flex flex-col bg-[#0c0c0f]" role="dialog" aria-modal="true" aria-label={article.title} ref={dialogRef} tabIndex={-1}>
      <header class="flex items-center gap-2 border-b border-white/10 px-2 py-2.5">
        <button
          type="button"
          class="grid h-10 w-10 place-items-center rounded-full text-white/80 hover:bg-white/10"
          aria-label="Back"
          onClick={onClose}
        >
          <ChevronLeftIcon size={22} />
        </button>
        <h2 class="min-w-0 flex-1 truncate text-sm font-bold text-white">{page?.title ?? article.title}</h2>
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          class="grid h-10 w-10 place-items-center rounded-full text-white/70 hover:bg-white/10"
          aria-label="Open on Wikipedia"
        >
          <ExternalIcon size={18} />
        </a>
        <button
          type="button"
          class="grid h-10 w-10 place-items-center rounded-full text-white/80 hover:bg-white/10"
          aria-label="Close reader"
          onClick={onExitAll}
        >
          <CloseIcon size={20} />
        </button>
      </header>

      <div class="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-4 pb-16 pt-4 sm:px-6" ref={bodyRef} onClick={handleClick}>
        {state === 'loading' && (
          <div class="flex h-full flex-col items-center justify-center gap-3 text-white/60" role="status">
            <span class="h-8 w-8 animate-spin rounded-full border-4 border-white/15 border-t-cyan" />
            <p class="text-sm">Loading article…</p>
          </div>
        )}
        {state === 'error' && (
          <div class="flex h-full flex-col items-center justify-center gap-3 text-center text-white/70">
            <p class="text-sm">Couldn’t load this article.</p>
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              class="rounded-full bg-white px-4 py-2 text-xs font-black uppercase tracking-widest text-black"
            >
              Open on Wikipedia
            </a>
          </div>
        )}
        {state === 'ready' && page && (
          <article class="reader-body mx-auto max-w-2xl" dangerouslySetInnerHTML={{ __html: page.html }} />
        )}
      </div>
    </div>
  );
}
