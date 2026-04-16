# Wikwok 2.0 Static Vite App — Implementation Plan

> **For agentic workers:** execute task-by-task in order; each task ends with a verification command that must pass.

**Goal:** Rebuild Wikwok as a Vite + Preact + TypeScript static SPA at `https://rizperdana.github.io/wikwok/` — TikTok-style full-screen Wikipedia feed, search, trending, saved, reader, PWA, optional ad slots.

**Architecture:** Direct browser → Wikipedia APIs (CORS verified, `origin=*`). Pure TS libs for data/normalize/feed/storage/reader, Preact components for UI, Tailwind 4 CSS. GitHub Actions deploys `dist/` to Pages. No backend.

**Tech Stack:** Vite 7, Preact 10, TypeScript 5, Tailwind CSS 4 (`@tailwindcss/vite`), Vitest, DOMPurify (lazy reader chunk only), hand-written service worker. Dev-only: Playwright.

## Global Constraints

- Base path `/wikwok/` — every asset/URL in code must be base-aware (`import.meta.env.BASE_URL`).
- JS first-load ≤ 40 KB gzip; CSS ≤ 15 KB gzip (`npm run check:budget` fails otherwise).
- No web fonts, no icon library (inline SVG), no animation library, no Next.js, no Blood.
- All copy English. Dark theme tokens: bg `#060606`, accent pink `#FE2C55`, cyan `#25F4EE`, cerulean `#457b9d`.
- localStorage keys: `wikwok:lang`, `wikwok:likes`, `wikwok:saves`, `wikwok:seen`.
- Tests run with `npx vitest run`.
- Commit after each task.

---

## Task 1: Replace Next.js project scaffolding with Vite + Preact + TS + Tailwind 4

**Files:**
- Delete: `src/app`, `src/components`, `src/lib`, `src/types`, `src/proxy.ts`, `next.config.ts`, `next-env.d.ts`, `vercel.json`, `postcss.config.mjs`, `eslint.config.mjs`, `public/next.svg`, `public/vercel.svg`, `public/file.svg`, `public/globe.svg`, `public/window.svg`, `public/_headers`, `public/ads.txt`, `public/manifest.json`, `public/robots.txt`, `.github/workflows/deploy.yml`, `package-lock.json`, `node_modules`
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/app.tsx` (placeholder), `src/styles/app.css`, `.gitignore` (update), `src/vite-env.d.ts`
- Copy icons: `src/app/android-chrome-192x192.png`, `android-chrome-512x512.png`, `apple-touch-icon.png`, `favicon-32x32.png`, `favicon-16x16.png`, `favicon.ico`, `icon.png` → `public/icons/` (keep names: `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon-32.png`, `favicon-16.png`, `favicon.ico`, `icon.png`); copy `public/wikwok-icon.svg` → `public/icons/wikwok-icon.svg`.

**package.json**
```json
{
  "name": "wikwok",
  "private": true,
  "version": "2.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1 --port 5173",
    "build": "vite build && node scripts/build-sw.mjs && node scripts/check-budget.mjs",
    "preview": "vite preview --host 127.0.0.1 --port 4173",
    "test": "vitest run",
    "check:budget": "node scripts/check-budget.mjs"
  },
  "dependencies": {
    "dompurify": "^3.2.4",
    "preact": "^10.26.4"
  },
  "devDependencies": {
    "@preact/preset-vite": "^2.10.1",
    "@tailwindcss/vite": "^4.1.4",
    "tailwindcss": "^4.1.4",
    "typescript": "^5.8.2",
    "vite": "^7.1.0",
    "vitest": "^3.1.1"
  }
}
```
(Install latest matching via `npm install`; versions above are minimums.)

**vite.config.ts**
```ts
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/wikwok/',
  plugins: [preact(), tailwindcss()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        main: 'index.html',
        about: 'about/index.html',
        privacy: 'privacy/index.html',
        terms: 'terms/index.html',
        contact: 'contact/index.html',
      },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
```

**tsconfig.json**: `target ES2020`, `module ESNext`, `moduleResolution bundler`, `jsx react-jsx`, `jsxImportSource preact`, `strict true`, `noEmit true`, `types ["vite/client"]`, `include ["src","tests","scripts"]`.

**index.html** (base template; full meta in Task 10):
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>Wikwok — Wikipedia, one swipe at a time</title>
    <meta name="description" content="A TikTok-style feed for Wikipedia. Swipe through random articles, search any topic, and read in-app." />
    <meta name="theme-color" content="#060606" />
    <link rel="icon" href="/wikwok/icons/favicon.ico" sizes="any" />
    <link rel="icon" type="image/svg+xml" href="/wikwok/icons/wikwok-icon.svg" />
    <link rel="apple-touch-icon" href="/wikwok/icons/apple-touch-icon.png" />
    <link rel="manifest" href="/wikwok/manifest.webmanifest" />
    <link rel="preconnect" href="https://upload.wikimedia.org" crossorigin />
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```
Note: Vite rewrites absolute `/wikwok/...` public paths only if written without base or via `%BASE_URL%`. Use `%BASE_URL%icons/favicon.ico` in HTML templates (Vite replaces `%BASE_URL%` with `/wikwok/`).

**src/main.tsx**
```tsx
import { render } from 'preact';
import { App } from './app';
import './styles/app.css';
render(<App />, document.getElementById('app')!);
```

**src/styles/app.css**
```css
@import "tailwindcss";

@theme {
  --color-ink: #060606;
  --color-panel: #111111;
  --color-pink: #fe2c55;
  --color-cyan: #25f4ee;
  --color-cerulean: #457b9d;
  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}
html, body, #app { height: 100%; }
body { margin: 0; background: #060606; color: #fff; font-family: var(--font-sans); overscroll-behavior: none; }
```

Verify: `npm install`, `npx vite build` produces `dist/wikwok`? (no: `dist/index.html` with base `/wikwok/`), `dist/about/index.html` etc. Commit.

---

## Task 2: Core libs with unit tests — `config`, `lang`, `storage`, `wiki`, `normalize`

**Files:**
- Create: `src/config/site.ts`, `src/config/monetization.ts`, `src/lib/lang.ts`, `src/lib/storage.ts`, `src/lib/wiki.ts`, `src/lib/normalize.ts`
- Test: `tests/lang.test.ts`, `tests/storage.test.ts`, `tests/wiki.test.ts`, `tests/normalize.test.ts`

**src/config/site.ts**
```ts
export const SITE = {
  name: 'Wikwok',
  base: import.meta.env.BASE_URL,               // '/wikwok/'
  origin: 'https://rizperdana.github.io',
  url: 'https://rizperdana.github.io/wikwok/',
  tagline: 'Wikipedia, one swipe at a time',
};
export const LANGUAGES: { code: string; name: string; flag: string }[] = [
  { code: 'en', name: 'English', flag: '🇬🇧' }, { code: 'id', name: 'Indonesia', flag: '🇮🇩' },
  { code: 'es', name: 'Español', flag: '🇪🇸' }, { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪' }, { code: 'ja', name: '日本語', flag: '🇯🇵' },
  { code: 'zh', name: '中文', flag: '🇨🇳' }, { code: 'ko', name: '한국어', flag: '🇰🇷' },
  { code: 'pt', name: 'Português', flag: '🇵🇹' }, { code: 'ru', name: 'Русский', flag: '🇷🇺' },
  { code: 'it', name: 'Italiano', flag: '🇮🇹' }, { code: 'nl', name: 'Nederlands', flag: '🇳🇱' },
  { code: 'pl', name: 'Polski', flag: '🇵🇱' }, { code: 'tr', name: 'Türkçe', flag: '🇹🇷' },
  { code: 'vi', name: 'Tiếng Việt', flag: '🇻🇳' }, { code: 'th', name: 'ไทย', flag: '🇹🇭' },
  { code: 'hi', name: 'हिन्दी', flag: '🇮🇳' }, { code: 'ar', name: 'العربية', flag: '🇸🇦' },
  { code: 'jv', name: 'Jawa', flag: '☕' }, { code: 'su', name: 'Sunda', flag: '🌋' },
];
export const DEFAULT_LANG = 'en';
```

**src/config/monetization.ts**
```ts
export const MONETIZATION = {
  saweriaUrl: 'https://saweria.co/rizperdana',
  supportEvery: { min: 8, max: 10 },
  adsterra: { scriptUrl: '' },              // paste Adsterra invoke.js URL to enable
  monetag: { zoneId: '' },                  // paste Monetag zone ID to enable
  adsense: { client: '', domain: 'rizperdana.github.io' }, // enable only after approval
};
```

**src/lib/lang.ts**
```ts
import { LANGUAGES, DEFAULT_LANG } from '../config/site';
export function pickLang(navigatorLangs: readonly string[] | undefined): string {
  for (const raw of navigatorLangs ?? []) {
    const code = raw.toLowerCase().split('-')[0];
    if (LANGUAGES.some(l => l.code === code)) return code;
  }
  return DEFAULT_LANG;
}
export function isSupported(code: string): boolean { return LANGUAGES.some(l => l.code === code); }
```
Tests: `pickLang(['id-ID','en'])==='id'`, `pickLang(['xx-YY','en-US'])==='en'`, `pickLang([])==='en'`, `pickLang(undefined)==='en'`, `isSupported('id')`, `!isSupported('xx')`.

**src/lib/storage.ts**
```ts
type Store = Pick<Storage, 'getItem' | 'setItem'>;
function store(): Store | null { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } }
export function readJson<T>(key: string, fallback: T, s: Store | null = store()): T {
  if (!s) return fallback;
  try { const raw = s.getItem(key); if (!raw) return fallback; return JSON.parse(raw) as T; } catch { return fallback; }
}
export function writeJson(key: string, value: unknown, s: Store | null = store()): void {
  if (!s) return;
  try { s.setItem(key, JSON.stringify(value)); } catch { /* quota/private mode */ }
}
export const KEYS = { lang: 'wikwok:lang', likes: 'wikwok:likes', saves: 'wikwok:saves', seen: 'wikwok:seen' } as const;
```
Tests with fake store: round-trip; corrupt JSON → fallback; setItem throws → no throw; null store → fallback.

**src/lib/wiki.ts** — pure URL builders + fetchers.
```ts
export const API = (lang: string, params: string) => `https://${lang}.wikipedia.org/w/api.php?${params}&format=json&formatversion=2&origin=*`;
const PROPS = 'prop=extracts|pageimages|description|info|pageprops&inprop=url&exintro=1&explaintext=1&exlimit=max&piprop=thumbnail&pithumbsize=640&pilicense=any';
export const randomUrl = (lang: string, n = 8) => API(lang, `action=query&generator=random&grnnamespace=0&grnlimit=${n}&${PROPS}`);
export const prefixUrl = (lang: string, q: string, n = 8) => API(lang, `action=query&list=prefixsearch&pssearch=${encodeURIComponent(q)}&pslimit=${n}&namespace=0`);
export const searchUrl = (lang: string, q: string, n = 8) => API(lang, `action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=0&gsrlimit=${n}&${PROPS}`);
export const pageHtmlUrl = (lang: string, title: string) => `https://${lang}.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(title.replace(/ /g, '_'))}`;
export function trendingUrl(lang: string, date = new Date()): string {
  const d = new Date(date); d.setDate(d.getDate() - 1);
  const y = d.getUTCFullYear(), m = String(d.getUTCMonth() + 1).padStart(2, '0'), day = String(d.getUTCDate()).padStart(2, '0');
  return `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lang}.wikipedia/all-access/${y}/${m}/${day}`;
}
export function trendingFallbackUrl(lang: string, date = new Date()): string {
  const y = date.getUTCFullYear(), m = String(date.getUTCMonth() + 1).padStart(2, '0'), day = String(date.getUTCDate()).padStart(2, '0');
  return `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lang}.wikipedia/all-access/${y}/${m}/${day}`;
}
export const summaryUrl = (lang: string, title: string) => `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;

export async function fetchJson<T>(url: string, timeoutMs = 6000): Promise<T> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally { clearTimeout(t); }
}
```
Tests: assert `origin=*`, `formatversion=2`, encoding (`black hole` → `black%20hole`), `randomUrl('id',5)` contains `grnlimit=5`, `pageHtmlUrl('en','Black hole')` → `.../Black_hole`, trending URL uses UTC yesterday, fallback uses today.

**src/lib/normalize.ts**
```ts
export interface Thumb { source: string; width?: number; height?: number }
export interface WikiArticle { id: string; title: string; description?: string; extract: string; thumbnail?: Thumb; lang: string; url: string; }
interface RawPage { pageid?: number; title: string; extract?: string; description?: string; thumbnail?: Thumb; fullurl?: string; pageprops?: Record<string, unknown>; }
export function stripUtm(u: string): string { try { const x = new URL(u); x.search = ''; return x.toString(); } catch { return u; } }
export function normalizePage(p: RawPage, lang: string): WikiArticle | null {
  const extract = (p.extract ?? '').trim();
  if (!extract || extract.length < 120) return null;
  if (p.pageprops && 'disambiguation' in p.pageprops) return null;
  if (p.title.includes(':')) return null;
  const thumb = p.thumbnail?.source ? { source: stripUtm(p.thumbnail.source), width: p.thumbnail.width, height: p.thumbnail.height } : undefined;
  const url = p.fullurl ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`;
  return { id: `${lang}:${p.pageid ?? p.title}`, title: p.title, description: p.description?.trim() || undefined, extract, thumbnail: thumb, lang, url };
}
export function normalizeQuery(data: { query?: { pages?: RawPage[] } }, lang: string): WikiArticle[] {
  const pages = data?.query?.pages ?? [];
  const out: WikiArticle[] = [];
  for (const p of pages) { const a = normalizePage(p, lang); if (a) out.push(a); }
  return out.sort((a, b) => (b.extract.length - a.extract.length)); // deterministic; random order comes from API
}
export function normalizeSuggestions(data: { query?: { prefixsearch?: { title: string }[] } }): string[] {
  return (data?.query?.prefixsearch ?? []).map(s => s.title).filter(Boolean).slice(0, 8);
}
export function normalizeTrending(data: { items?: { articles?: { article: string; views: number }[] }[] }): { title: string; views: number }[] {
  const arts = data?.items?.[0]?.articles ?? [];
  return arts.filter(a => a.article && !a.article.includes(':') && a.article !== 'Main_Page')
    .slice(0, 10).map(a => ({ title: a.article.replace(/_/g, ' '), views: a.views }));
}
```
Tests: filter short/disambiguation/colon; strip utm from thumbnail; description trimmed to undefined; fullurl fallback; suggestions capped 8; trending filters Special:, Main_Page, underscore→space, caps 10.

Commit.

---

## Task 3: Feed engine, hooks, reader lib, share lib (+tests)

**Files:**
- Create: `src/lib/feed.ts`, `src/lib/reader.ts`, `src/lib/share.ts`, `src/lib/hash.ts`
- Test: `tests/feed.test.ts`, `tests/reader.test.ts`

**src/lib/feed.ts**
```ts
import type { WikiArticle } from './normalize';
export type FeedItem = { type: 'article'; id: string; article: WikiArticle } | { type: 'support'; id: string };
export interface FeedState { items: FeedItem[]; sinceLastSupport: number; nextSupportGap: number; }
export function randGap(min: number, max: number, rnd: () => number = Math.random): number { return Math.floor(rnd() * (max - min + 1)) + min; }
export function initialFeed(seen: string[], min = 8, max = 10, rnd = Math.random): FeedState { return { items: [], sinceLastSupport: 0, nextSupportGap: randGap(min, max, rnd), ...{ seen } } as FeedState & { seen: string[] }; }
```
Simpler API: keep `seen` outside. Final:
```ts
export function createFeed(rnd = Math.random, min = 8, max = 10): FeedState { return { items: [], sinceLastSupport: 0, nextSupportGap: randGap(min, max, rnd) }; }
export function appendArticles(state: FeedState, articles: WikiArticle[], seen: ReadonlySet<string>, rnd = Math.random, min = 8, max = 10): { state: FeedState; added: WikiArticle[] } {
  const existing = new Set(state.items.filter(i => i.type === 'article').map(i => i.id));
  const items = [...state.items]; let since = state.sinceLastSupport; let gap = state.nextSupportGap; const added: WikiArticle[] = []; let n = 0;
  for (const a of articles) {
    if (existing.has(a.id) || seen.has(a.id)) continue;
    existing.add(a.id); added.push(a);
    items.push({ type: 'article', id: a.id, article: a });
    since = since + 1;
    if (since >= gap) { items.push({ type: 'support', id: `support-${items.length}` }); since = 0; gap = randGap(min, max, rnd); }
  }
  return { state: { items, sinceLastSupport: since, nextSupportGap: gap }, added };
}
export function toggleInSet(list: readonly string[], id: string): string[] { return list.includes(id) ? list.filter(x => x !== id) : [id, ...list]; }
export function capList(list: readonly string[], max: number): string[] { return list.length > max ? list.slice(0, max) : [...list]; }
```
Tests: seen & existing dedupe; support card inserted after gap in [8,10] exactly (seeded rnd); gap resets; toggling; capList 600.

**src/lib/hash.ts**: `export function hashString(s: string): number` (djb2, positive) and `export function gradientFor(id: string): string` returning `linear-gradient(160deg, hsl(h 45% 18%), hsl(h2 50% 8%))`.

**src/lib/reader.ts**
```ts
export function rewriteArticleHtml(html: string, lang: string, base = `https://${lang}.wikipedia.org`): string { ... }
```
Rules (string-level pre-pass before DOMPurify, safe because DOMPurify runs after):
- `href="./X"` → `href="/wiki/X"`? Wikipedia REST HTML uses `./Title` and `//upload...`. Rewrite:
  - `href="./` → `href="${base}/wiki/`
  - `src="./` and `srcset` entries `./` → `${base}/wiki/`
  - `href="//` → `href="https://`, `src="//` → `src="https://`
  - `href="/wiki/` → `href="${base}/wiki/`
- After DOMPurify sanitize (allow default + `img src/srcset/width/height/loading`, add `loading=lazy` and `decoding=async` to imgs).
- Post-pass via DOMParser in caller (DOM): links starting with `${base}/wiki/` get class `wiki-link` and `data-wiki-title`, remove target; other external links get `target=_blank rel="noopener noreferrer nofollow"`; remove `style` attributes? (keep; DOMPurify allows style) — remove `mw-editsection`, `.navbox`, `.reference`? Keep references, hide `.mw-editsection` with CSS.
Pure helper testable in node:
```ts
export function preprocessHtml(html: string, lang: string): string  // only string rewrites above, no DOM
export function wikiTitleFromHref(href: string, lang: string): string | null // '/wiki/Black_hole' → 'Black hole' (decoded), skip 'File:'/'Wikipedia:'/'Help:'/'Category:' namespaces
export function makeSafeExternal(url: string): string | null // http/https only, strip javascript:
```
Tests: preprocess rewrites `./Foo` and `//upload` and `/wiki/Bar`; `wikiTitleFromHref('/wiki/Black_hole', 'en')==='Black hole'`; `wikiTitleFromHref('/wiki/File:X.png')===null`; `makeSafeExternal('javascript:alert(1)')===null`; `makeSafeExternal('https://example.com')` ok. (Sanitizer itself is DOMPurify — verified in e2e.)

**src/lib/share.ts**
```ts
export async function shareArticle(a: { title: string; url: string }): Promise<'shared' | 'copied' | 'failed'> {
  const payload = { title: a.title, text: `${a.title} — via Wikwok`, url: a.url };
  if (typeof navigator !== 'undefined' && 'share' in navigator) { try { await navigator.share(payload); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'failed'; } }
  try { await navigator.clipboard.writeText(a.url); return 'copied'; } catch { return 'failed'; }
}
```
Commit.

---

## Task 4: Reader component + hooks (`useFeed`, `useMedia`) — app skeleton renders feed

**Files:**
- Create: `src/hooks/useFeed.ts`, `src/hooks/useMedia.ts`, `src/hooks/useLocalSet.ts`, `src/lib/seen.ts`
- `src/components/Feed.tsx`, `ArticleCard.tsx`, `ActionRail.tsx`, `TabBar.tsx`, `SupportCard.tsx`, `ReaderSheet.tsx`, `AdSlot.tsx`
- Modify: `src/app.tsx`

Behaviour:
- `useFeed(lang, {onSeen})`: state `FeedState`, `loading`, `error`, `exhausted`; `loadMore()` fetches random batch, normalizes, calls `appendArticles(state, articles, seenSet)`, marks seen via `seen.ts` (`markSeen(ids)` debounced write, in-memory Set, max 600). Guard concurrent loads. On lang change: reset state (`createFeed`) and reload.
- `useLocalSet(key, max)`: `[list, toggle, has]` backed by storage.
- `useMedia('(prefers-reduced-motion: reduce)')` boolean.
- `Feed`: scroll container; IntersectionObserver root=container threshold 0.6 → `setActive(index)`; sentinel element after last item with rootMargin `600px` → `loadMore()`; keyboard listener ArrowDown/ArrowUp/PageDown/PageUp/Home/End; renders items; item key = id; card wrapper `<section aria-roledescription="article" aria-label="${title}">`.
- `ArticleCard`: full-screen; background: active±1 → `<img src={thumb} loading="lazy" decoding="async" alt="">` with `object-cover`, else `<div style={{background: gradientFor(id)}}>`; Ken Burns class when `!reducedMotion`; gradient scrim; bottom-left text block: description pill (`# + description`), title (clamp 3), extract (clamp 3, show up to 220 chars), attribution line “From Wikipedia · CC BY-SA 4.0” with link opening `article.url`; double-tap handler (`pointerup` within 300ms toggles like + heart burst overlay); `onRead` button.
- `ActionRail`: absolutely right, bottom ~120px, column of 4 buttons: Like (`liked` fill pink), Save (fill cyan), Share (toast on result), Read (opens ReaderSheet). Buttons 44px, `aria-pressed` for like/save, labels via `aria-label`.
- `TabBar`: fixed bottom, safe-area padding, 5 tabs (For You, Search, Trending, Saved, More) with simple SVG icons; `aria-current="page"`.
- `SupportCard`: full-screen with message lines array, Saweria link button, `<AdSlot kind="support" />`; every card shows.
- `ReaderSheet`: overlay dialog `role=dialog aria-modal`; lazy `import('dompurify')` and `import('../lib/reader')`; fetch `pageHtmlUrl(lang,title)`; DOMPurify sanitize with preprocess; inject via ref innerHTML; link click delegation (wiki-link → onNavigate(title) pushing stack; external → new tab); close button; header title; loading/error states with “Open on Wikipedia” link fallback.
- `AdSlot`: props `kind: 'support' | 'feed'`; reads `MONETIZATION`; renders `<div data-ad-slot>`; on intersection (rootMargin 200px) and only when configured: Adsterra → inject `<script src={scriptUrl}>` once; Monetag → `import`? (script `//upgulpinon.com/1?z=ID` cannot be verified — instead create `<ins class="monetag" data-zone={zoneId}>` plus script tag `https://upgraderoutine.com/...`?) — KEEP SIMPLE: for Monetag call a documented SDK loader `https://fpyf8.com/88/tag.min.js` style URL is account-specific; implement generic: `<script async data-cfasync="false" src={tagUrl}>` where config holds full `tagUrl` (user pastes from Monetag "tag" copy). Adjust config: `monetag: { tagUrl: '' }`. AdSense: if `client` set and `location.hostname === domain` → add `script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXX" crossorigin="anonymous"` once + `<ins class="adsbygoogle" data-ad-client data-ad-format="auto" data-full-width-responsive="true">` + push `{｡}`. All guarded `typeof document`.
- `app.tsx`: state `tab` ('for-you'|'search'|'trending'|'saved'|'more'), `lang` (from storage or pickLang(navigator.languages), persist on manual change), likes/saves local sets, `readerStack: WikiArticle[]`, `toast`; renders `ForYou` when tab==='for-you' (Feed + TabBar + rail), placeholders for others in next tasks; Toast component inline.

Verify: `npm run dev` manual curl 200; `npm run build` passes; vitest passes. Commit.

---

## Task 5: Search panel, Trending panel, Saved panel, More panel, Region sheet

**Files:** Create `src/components/SearchPanel.tsx`, `TrendingPanel.tsx`, `SavedPanel.tsx`, `MorePanel.tsx`, `RegionSheet.tsx`, `Sheet.tsx` (shared bottom-sheet/overlay), `Toast.tsx`; modify `app.tsx`.

- `SearchPanel`: input (`type="search"`, `autocomplete="off"`, `enterkeyhint="search"`), debounce 250ms → `prefixUrl` → suggestion buttons; Enter/submit → `searchUrl` → normalize → show result list as swipeable Feed (reuse `Feed` with `items` from articles; `mode="search"`, header “Results for …” + Back). Tapping suggestion runs full search. Cancel/Back → For You.
- `TrendingPanel`: fetch `trendingUrl(lang)`; on failure `trendingFallbackUrl(lang)`; on failure again `en` fallback? (keep lang fallback only); normalize → list rows (rank, title, views compact `formatViews`); click → `searchUrl(lang, title, 1)` → open first result into ReaderSheet directly (as current app does) — spec says open article directly in swipeable results feed: simpler + consistent: run search, set search results feed and switch to results view. Implement `onOpenArticle(title)` → fetch search result, push article into search results feed.
- `SavedPanel`: list saved ids → need article data: store full saved article objects in `wikwok:saves` instead of ids (array of WikiArticle, cap 300). This changes Task 3 storage: `saves` stores objects; likes store ids. Update `useLocalSet` to generic `useLocalList<T>(key, idOf, max)`.
  - Saved row: thumb 56px, title, description; click opens reader; remove button.
- `MorePanel`: links About/Contact/Privacy/Terms using `${SITE.base}about/` etc (plain `<a>`), Support Saweria, language row opens RegionSheet, version/credits “Content from Wikipedia, CC BY-SA 4.0”.
- `RegionSheet`: search filter input + list of LANGUAGES with flag, name, code; selected check; selecting calls `onPick(code)`.
- `Sheet`: generic modal overlay with backdrop click close, Escape close, focus trap-lite (focus first input/button on mount), `role="dialog" aria-modal="true"`.

Verify build + unit tests. Commit.

---

## Task 6: Static informational pages (About/Privacy/Terms/Contact), 404, robots, sitemap, manifest

**Files:** Create `about/index.html`, `privacy/index.html`, `terms/index.html`, `contact/index.html`, `public/404.html`, `public/robots.txt`, `public/sitemap.xml`, `public/manifest.webmanifest`; create shared `src/styles/prose.css`? Simpler: each page is self-contained HTML with an inline `<link rel="stylesheet" href="%BASE_URL%assets/legal.css">`? Vite handles CSS per html entry if linked via `<link rel="stylesheet" href="/src/styles/legal.css">`; create `src/styles/legal.css` (small, Tailwind imported too) and a `src/legal.ts` script for nothing? Pages need no JS (Lighthouse!). Use no JS on legal pages.
- Copy content from old `src/app/about|privacy|terms|contact/page.tsx` rewritten for static no-tracking reality: no fake contact form (mailto + GitHub issues link), privacy = local storage only + Wikipedia + optional ad partners, terms = CC BY-SA 4.0 attribution, not affiliated with Wikimedia Foundation, contact email `rizperdana16@proton.me` (found in old about page) + GitHub `https://github.com/rizperdana/wikwok/issues`.
- `404.html`: `<script>location.replace('/wikwok/')</script>` + link fallback (works for unknown paths; GitHub Pages serves it from root of project site with 404 status).
- `robots.txt`: allow all, `Sitemap: https://rizperdana.github.io/wikwok/sitemap.xml`.
- `sitemap.xml`: 5 URLs with lastmod 2026-12-27.
- `manifest.webmanifest`: name/short_name Wikwok, description, `start_url: "/wikwok/"`, `scope: "/wikwok/"`, `display: "standalone"`, `background_color/theme_color: "#060606"`, `orientation: "portrait"`, icons `icons/icon-192.png` (192), `icons/icon-512.png` (512), `icons/wikwok-icon.svg` (any, svg).
- `icons/`: ensure files exist (icon.png from old `public/icon.png` is actually an SVG — replace `public/icons/icon.png` with `src/app/icon.png` 500x500 PNG; copy 192/512 pngs to `icon-192.png`,`icon-512.png`).

Verify: `npm run build` → `dist/about/index.html` etc. exist; `dist/404.html`, `dist/robots.txt` etc. Commit.

---

## Task 7: Service worker, build-sw script, budget check script

**Files:** Create `public/sw.js`, `scripts/build-sw.mjs`, `scripts/check-budget.mjs`; modify `src/main.tsx` to register SW (production only), add update toast in `app.tsx`.

- `build-sw.mjs`: scan `dist/assets/*` (js/css) + `dist/index.html`, `dist/about/index.html`, ... → write `dist/sw.js` replacing placeholder `self.__PRECACHE__` with JSON list of URLs prefixed `/wikwok/` + build id `Date.now()`.
- `public/sw.js`: cache name `wikwok-${BUILD}`; install: precache all; activate: delete old caches; fetch handler:
  - GET only; ignore cross-origin requests except `upload.wikimedia.org` images (cache-first, cap 80 via simple LRU trim using cache.keys() when count > 80) and wikipedia API (`*.wikipedia.org/w/api.php`, `wikimedia.org/api/rest_v1/metrics`) → stale-while-revalidate, cap 60, only cache `res.ok && res.type === 'basic' || 'cors'`.
  - same-origin `/wikwok/assets/` → cache-first; same-origin navigations → network-first fallback to cached page → `/wikwok/index.html`; `page/html` REST → network only.
  - messages: `SKIP_WAITING` → skipWaiting; postMessage `{type:'UPDATE_READY'}` on found waiting in registration.
- `src/main.tsx` (or a small `src/sw-register.ts` dynamic import in idle callback): if `'serviceWorker' in navigator && import.meta.env.PROD` register `${BASE}sw.js` with `{scope: BASE}`; on `updatefound`/new worker `statechange==='installed' && navigator.serviceWorker.controller` → dispatch custom event `wikwok:update`; `app.tsx` listens → toast button "New version — Reload" → postMessage SKIP_WAITING → `location.reload()` on controllerchange.
- `check-budget.mjs`: read `dist/index.html`, collect `<script src>` and `<link rel=stylesheet>` local files, gzip with `zlib.gzipSync(level 9)`, sum; print `first-load JS: X KB gz (budget 40)`, `CSS: Y KB gz (budget 15)`; exit 1 if over. Also print total JS in `dist/assets`.

Verify: build passes; `node scripts/check-budget.mjs` prints numbers under budget; `dist/sw.js` contains precache list. Commit.

---

## Task 8: Polish pass — CSS animations (Ken Burns, heart burst), reduced motion, safe-area, desktop frame, focus styles, a11y

**Files:** modify `src/styles/app.css`, components as needed.

- `.kenburns { animation: kenburns 14s ease-out both; }` keyframes scale 1.08→1; `@media (prefers-reduced-motion: reduce) { .kenburns { animation: none } }`.
- `.heart-burst` keyframe scale/opacity 600ms; hidden under reduced motion.
- `.snap { scroll-snap-type: y mandatory; overflow-y: auto; height: 100dvh; overscroll-behavior: contain; scrollbar-width: none; } .snap::-webkit-scrollbar{display:none}` `.snap > * { scroll-snap-align: start; scroll-snap-stop: always; height: 100dvh; }`
- Desktop (`min-width: 900px`): body shows blurred gradient; `.device { width: min(430px, 100vw); height: min(100dvh, 932px); margin: auto; border-radius: 28px; overflow: hidden; box-shadow...; }` and tabs/rail positioned inside device (they're inside Feed container anyway — ensure `position: absolute` relative to device container, not viewport, with fallback for mobile where device = 100dvh).
  Implementation: `.device { position: relative; height: 100dvh; width: 100%; max-width: 100vw; }` on mobile; media query desktop: `height: min(100dvh, 932px); width: 430px; border-radius: 24px;` body flex center. TabBar `position:absolute; bottom:0; left:0; right:0`; rail `absolute`.
- Focus-visible outline cyan 2px for buttons/links.
- `@supports (padding: env(safe-area-inset-bottom))` tab bar padding.
- `line-clamp` utilities (Tailwind provides `line-clamp-3`).
- Text shadows for readability (`text-shadow: 0 1px 12px rgba(0,0,0,.6)`).
- `overscroll-behavior: none` on body; `touch-action: pan-y` on snap.
- iOS Safari: `100dvh` with fallback `100vh` first then `100dvh`.

Verify: build + budget; screenshot check via Playwright in Task 10. Commit.

---

## Task 9: Unit test sweep + full build verification

- Add any missing tests for `hash.ts`, `share.ts`? (share is navigator-dependent; skip). Run `npx vitest run` all green.
- `npm run build` exit 0; `check:budget` output recorded.
- `npm run preview` (background, port 4173) + curl `http://127.0.0.1:4173/wikwok/` 200 and `/wikwok/about/` 200.
Commit fixes.

---

## Task 10: GitHub Actions Pages workflow + README rewrite + ads.txt on personal site

**Files:** Create `.github/workflows/pages.yml`; rewrite `README.md`; remove old docs? keep `docs/` (spec/plans) and old docs folder as history (move old `docs/specs`, `docs/plans` → `docs/archive/`? optional — keep them).

**pages.yml**
```yaml
name: Pages
on:
  push: { branches: [main] }
  workflow_dispatch:
permissions: { contents: read }
concurrency: { group: pages, cancel-in-progress: false }
jobs:
  deploy:
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions: { pages: write, id-token: write }
    environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist, retention-days: 7 }
      - id: deployment
        uses: actions/deploy-pages@v4
```
- README: features, stack, local dev, build, budget, deployment, monetization config table, credits/license.
- `ads.txt` for root personal site: add line `google.com, pub-2762935447490628, DIRECT, f08c47fec0942fa0` to `rizperdana/rizperdana.github.io/ads.txt` (create file at root via API) — do after main deploy verification.

Commit all; push.

---

## Task 11: Rename repo, enable Pages (Actions), push, watch deploy, verify live

Commands (with `gh auth switch -u rizperdana` then restore `rizkisourcesage` as per COLLAGE workflow):
```sh
gh repo rename wikwok -R rizperdana/WikWok --yes
gh api -X POST repos/rizperdana/wikwok/pages -f build_type=workflow
# (if 409: PATCH /pages with build_type=workflow)
git remote set-url origin https://github.com/rizperdana/wikwok.git
git push -u origin main
gh run list -R rizperdana/wikwok --limit 1
gh run watch <id> -R rizperdana/wikwok --exit-status
```
Verify live:
- `curl -sI https://rizperdana.github.io/wikwok/` → 200; `/wikwok/about/` 200; `/wikwok/sw.js` 200; `/wikwok/manifest.webmanifest` 200.
- Playwright: open live URL (new context, SW not yet registered), wait for first card title, screenshot; scroll; search “black hole”; open reader; assert h1; run Lighthouse via Chrome DevTools (if available) or at least Playwright-based perf metrics.
- Add root `ads.txt` to `rizperdana/rizperdana.github.io`.

## Self-review notes

- Coverage: deployment rename (Task 11), stack (Task 1), data layer (2–3), UI (4–5, 8), legal pages (6), PWA/perf (7), tests (2,3,9,11), monetization config (Task 4 AdSlot + config in Task 2).
- Interface names consistent: `WikiArticle`, `FeedItem`, `createFeed/appendArticles`, `randomUrl/prefixUrl/searchUrl/trendingUrl/pageHtmlUrl/fetchJson`, `normalizeQuery/normalizeSuggestions/normalizeTrending`, `preprocessHtml/wikiTitleFromHref/makeSafeExternal`.
- Saves stored as objects (Task 5) — update Task 3/4 accordingly.
- Monetag config uses `tagUrl` (full script URL pasted from dashboard).
