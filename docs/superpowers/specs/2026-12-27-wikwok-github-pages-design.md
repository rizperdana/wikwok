# Wikwok 2.0 — TikTok-style Wikipedia feed, static on GitHub Pages

Date: 2026-12-27
Status: approved (user)
Scope: refactor of `rizperdana/WikWok` (renamed `rizperdana/wikwok`) into a static, dependency-light web app deployed at `https://rizperdana.github.io/wikwok/`.

## 1. Goal

Replace the Next.js server app (Vercel/Cloudflare) with a static Vite + Preact + TypeScript single-page app that
loads Wikipedia content directly in the browser, looks and feels as close to TikTok as possible (full-screen
vertical snap feed, action rail, bottom tabs, double-tap like, search-as-you-type, trending, saved), loads fast
and uses little memory so it runs on low-end phones, and deploys automatically to GitHub Pages.

## 2. Decisions (from user)

- Repo rename `WikWok` → `wikwok` so Pages serves the lowercase `/wikwok/` URL.
- Stack: whatever gives the best Lighthouse/UX/memory — chosen Vite + Preact + TS, no UI framework.
- Blood (`blood-lang.org`): evaluated and rejected for the UI (canvas-only `ui.web`, ~140 KB JS host before app
  code, 1.3 MB official demo bundle, pre-alpha). No Blood in this build.
- TikTok scope: full TikTok shell (right action rail, double-tap heart burst, bottom tabs, For You header,
  Ken Burns motion, swipe + keyboard).
- Comments: omitted (no fake comments, no backend).
- Search: live autocomplete (debounced) + Enter opens top result; results shown as a swipeable feed.
- Reader: in-app reader sheet fetching Wikipedia REST HTML, sanitized client-side.
- For You logic: light — seen-articles memory and no repeats; likes/saves local only; trending re-ranked to
  the current language. No topic-affinity profiling.
- Ads: Saweria support card every 8–10 articles; configurable slots for Adsterra and Monetag (inert until
  IDs are set); AdSense support keyed to the root `rizperdana.github.io` only (inert until ID set).
- Language default: user's browser language if supported, else English; manual choice remembered in localStorage.

## 3. Non-goals

- No accounts, backend, database, server functions, or server-side rendering.
- No paid ad-network account setup (user supplies IDs/scripts later).
- No changes to `rizperdana/rizperdana.github.io` beyond adding `ads.txt` at its root (for future AdSense).
- No offline article storage (only shell + image/API runtime caches).

## 4. Architecture

```
wikwok/
  index.html                  app shell (feed)
  about/index.html            static page (multi-page build)
  privacy/index.html
  terms/index.html
  contact/index.html
  404.html                    GitHub Pages SPA fallback
  public/                     icons, manifest.webmanifest, robots.txt, sitemap.xml, _headers(ignored), 404.html
  src/
    main.tsx                  mounts <App/>
    app.tsx                   top-level state: tab, lang, search query, overlays
    config/monetization.ts    SAWERIA_URL, ADSTERRA_SCRIPT_URL, MONETAG_ZONE_ID, ADSENSE_CLIENT, cadence
    config/site.ts            BASE_PATH '/wikwok', SITE_URL, app name, copy
    lib/wiki.ts               Wikipedia API URL builders + fetch wrappers (random batch, search, prefixsearch, trending, page html)
    lib/normalize.ts          response → WikiArticle / SearchResult / ArticleHtml
    lib/feed.ts               feed engine: merge, dedupe, seen filter, cadence of support cards
    lib/storage.ts            safe localStorage JSON helper (likes, saves, seen, lang)
    lib/reader.ts             DOMPurify sanitize + rewrite links/images for in-app reader
    lib/lang.ts               browser language → supported wiki code
    lib/share.ts              Web Share API / clipboard fallback
    hooks/useFeed.ts          infinite feed state (page fetch, loading, error, seen)
    hooks/useMedia.ts         prefers-reduced-motion, online
    components/Feed.tsx       snap scroller + active-index tracking (IntersectionObserver) + keyboard
    components/ArticleCard.tsx full-screen card, double-tap like, image swap only for active ±1
    components/ActionRail.tsx Like/Save/Share/Read buttons
    components/TabBar.tsx     For You / Search / Trending / Saved / More
    components/RegionSheet.tsx language picker
    components/SearchPanel.tsx autocomplete + results
    components/TrendingPanel.tsx
    components/SavedPanel.tsx
    components/MorePanel.tsx  links to legal pages + Support
    components/ReaderSheet.tsx full article HTML
    components/SupportCard.tsx Saweria interstitial + optional ad slot host
    components/AdSlot.tsx      lazy script loader for Adsterra / Monetag / AdSense-if-root
    styles/app.css            Tailwind 4 import + theme tokens + card/keyframes
  sw.js                       service worker (precache shell, runtime caches)
  scripts/build-sw.mjs        post-build: inject hashed asset list into sw.js
  scripts/check-budget.mjs    gzip size budget: JS ≤ 40 KB, CSS ≤ 15 KB
  scripts/self-check.mjs      unit checks via Vitest? no — vitest for logic, this script optional
  vitest.config.ts, tests/    unit tests for lib/*
  playwright e2e (dev-only, run manually)
  .github/workflows/pages.yml GitHub Actions Pages deploy
```

Removed: `src/app/api/*`, `vercel.json`, Cloudflare workflow and `@cloudflare/next-on-pages`, `next-pwa`,
framer-motion, react-query, lucide-react, next, react-dom, `proxy.ts`, `useWikwokFeed_DRAFT.ts`,
AdSense/cat-GIF AdCard (replaced by SupportCard), Vercel Analytics script.

### 4.1 Data layer (browser → Wikipedia, CORS verified)

All requests go to `https://<lang>.wikipedia.org/w/api.php` with `origin=*` and `formatversion=2`:
- random batch: `action=query&generator=random&grnnamespace=0&grnlimit=8&prop=extracts|pageimages|description|info|pageprops&inprop=url&exintro=1&explaintext=1&exlimit=max&piprop=thumbnail&pithumbsize=640&pilicense=any`
- prefixsearch (autocomplete): `action=query&list=prefixsearch&pssearch=…&pslimit=8&namespace=0`
- search (results): `action=query&generator=search&gsrsearch=…&gsrnamespace=0&gsrlimit=8&prop=extracts|pageimages|description|info&inprop=url&exintro=1&explaintext=1&exlimit=max&piprop=thumbnail&pithumbsize=640`
- trending: `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/<lang>.wikipedia/all-access/YYYY/MM/DD` (yesterday; fallback today, fallback `en`)
- page html: `https://<lang>.wikipedia.org/api/rest_v1/page/html/<title>` (follows 303 via fetch redirect)

Normalizer filters: drop disambiguation pages (`pageprops.disambiguation`), empty/missing extracts, extracts shorter
than 120 chars, and titles failing a `/:` namespace check. Result type:

```ts
interface WikiArticle {
  id: string;            // `${lang}:${pageid}` fallback title
  title: string;
  description?: string;  // short description ("Compact astronomical body")
  extract: string;
  thumbnail?: { source: string; width?: number; height?: number };
  lang: string;          // 2+ letter wiki code
  url: string;           // canonical desktop URL
  wikiTitle: string;     // title with underscores for API
}
```

Feed engine: each page request returns up to 8 articles; the engine removes duplicates against the current feed and
against the `seen` store (localStorage, max 600, FIFO). After `nextAdGap` (= random 8–10) article items the engine
inserts one SupportCard item, then picks a new gap. Infinite loading is triggered by an IntersectionObserver on a
sentinel after the last card, and by active-index proximity (≥ total−3) for keyboard/desktop users.

### 4.2 Storage keys

`wikwok:lang`, `wikwok:likes` (string[] of ids), `wikwok:saves` (string[] ids), `wikwok:seen` (string[] ids).
All JSON; failures swallowed; reads return defaults.

### 4.3 Reader

`ReaderSheet` opens for an article, lazy-imports `DOMPurify`, fetches REST HTML, rewrites:
- relative `./` and `/wiki/` hrefs and `src`s to absolute `https://<lang>.wikipedia.org/...`
- `//upload...` protocol-relative to https
- links to other wiki articles (`/wiki/X`) → `data-wiki-link="<lang>|<title>"`, intercepted: clicking opens that
  article in a new reader stack entry (`back` button returns); external links keep `target=_blank rel=noopener`.
- strips `script`, `style`, `link`, `iframe`, `meta` elements via DOMPurify config.
The sheet is dark-themed, body copy 16–17px, tables/infoboxes overflow-x auto, images lazy.

### 4.4 Service worker

Precache: `/wikwok/`, `/wikwok/index.html`, hashed JS/CSS (injected at build), manifest, icons, `about/`,
`privacy/`, `terms/`, `contact/`. Runtime:
- hashed assets: cache-first (immutable).
- Wikimedia API/JSON: stale-while-revalidate, 15-min freshness, max 60 entries.
- upload.wikimedia.org images: cache-first, max 80 entries, ignore query.
- navigation: network-first with shell fallback (never cache Wikipedia page HTML responses).
Version key from build hash; `skipWaiting` only after user confirms toast "New version available — Reload".

### 4.5 Monetization (config only, all optional)

`src/config/monetization.ts`:

```ts
export const MONETIZATION = {
  saweriaUrl: 'https://saweria.co/rizperdana',
  supportCardEvery: { min: 8, max: 10 },
  adsterra: { scriptUrl: '', format: 'native' as 'native' | 'socialbar' | 'banner' },
  monetag: { zoneId: '' },
  adsense: { client: '', domain: 'rizperdana.github.io' }, // active only on root host
};
```

`AdSlot` renders only when the corresponding value is non-empty. Scripts load with `loading=lazy`-style trigger
(IntersectionObserver, rootMargin 200%) and never on the first two cards. AdSense code checks
`location.hostname === 'rizperdana.github.io' && location.pathname === '/'`-or-root-flag — since wikwok lives under
`/wikwok/`, the root site repo will carry the AdSense meta/ads.txt; `AdSlot` will load AdSense only if
`adsense.client` is set AND host is the configured domain (path can be anything); this is opt-in via config.

### 4.6 PWA + meta

- `manifest.webmanifest`: name Wikwok, scope/start_url `/wikwok/`, display standalone, dark theme `#060606`,
  icons 192/512 from existing repo PNGs.
- index.html: title, description, theme-color, OG/Twitter tags (og:image `/wikwok/icon.png`), canonical
  `https://rizperdana.github.io/wikwok/`, JSON-LD WebSite (minimal), preconnect `https://upload.wikimedia.org`
  and `https://id.wikipedia.org`? (preconnect to `https://*.wikipedia.org` not allowed cross-origin patterns —
  preconnect only to `https://upload.wikimedia.org` and `https://wikimedia.org`).
- `robots.txt` allows all, `sitemap.xml` lists the 5 routes.
- `404.html` redirects to `/wikwok/` with a small script (`location.replace`).

### 4.7 GitHub Pages deploy

`.github/workflows/pages.yml` (on push `main`, `workflow_dispatch`):
checkout v4 → setup-node 22 with npm cache → `npm ci` → `npm test -- --run` (vitest) → `npm run build`
(vite build + `build-sw.mjs` + `check-budget.mjs`) → configure-pages → upload-pages-artifact (path `dist`) →
deploy-pages. `permissions: contents: read, pages: write, id-token: write`, `environment: github-pages`.
Repo settings: Pages source = GitHub Actions (done via API by the agent after rename).

### 4.8 UI behaviour details

- Active card tracked by IntersectionObserver (threshold 0.6) on each card; `activeId` state drives image mounting
  (active ±1 mount `<img>`, others a gradient placeholder derived from title hash), rail state, and `aria-current`.
- Card height `100dvh`, scroll container `overflow-y: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain;`
  hidden scrollbar. Desktop: app centred in a 430px device column with blurred backdrop; keyboard ArrowUp/Down
  scrolls to prev/next card (`scrollIntoView({block:'start'})`), J/K alias, Space/Enter = Read, L = like, S = save.
- Double-tap (two `pointerup` within 300 ms on the card image area) toggles like and shows a heart burst
  (CSS keyframe, 600 ms, removed after animation; disabled for reduced motion).
- Header: "For You" title with underline dot, language pill (flag emoji + code) opening RegionSheet, search icon
  button. Bottom: 5 tabs with 20px inline SVG icons (no icon library), labels 10px, active white / inactive 55%.
- Rail icons: heart, bookmark, share, expand (Read). Each is a 44px button with count (like/save counts are
  conceptual — show only filled/unfilled state, no fake numbers).
- Support card: full-viewport dark card with Saweria link, one of 6 short lines ("Wiki knowledge is free; hosting
  isn't."), optional AdSlot. Cat GIF from cataas.com is removed (external dependency; slow on bad networks).
- Search panel: input autofocus, 250 ms debounce, prefixsearch list of 8 suggestions; Enter or tapping a suggestion
  runs full search and shows "Results for …" feed; Back returns to For You. Empty state copy.
- Trending panel: list of up to 10 top articles with view count (compact: 1.2M / 45k), tap → search that title →
  open article directly in the swipeable results feed (same as search).
- Saved panel: list/grid of saved articles from storage; tap opens card; un-save updates storage and panel.
- More panel/sheet: About, Contact, Privacy, Terms links (base-aware, plain `<a>` full page loads), Support (Saweria), language.
- All copy in English.

### 4.9 Error handling

- Feed fetch failure → error card with Retry and the last good cards kept.
- Search failure → inline "Search failed — retry".
- Reader failure → "Could not load article — Open on Wikipedia" link.
- Trending failure → empty state copy (never blocking).
- Offline: SW serves shell; feed fetch errors show "You're offline" card.
- Storage unavailable (private mode) → defaults, silent.

### 4.10 Performance budgets (verified by `check-budget.mjs`)

- First-load JS from `dist/index.html` scripts: ≤ 40 KB gzip (target ~25 KB).
- CSS: ≤ 15 KB gzip.
- No web fonts; no external CSS.
- Lighthouse mobile (simulated slow 4G), local preview: Performance ≥ 95, A11y ≥ 95, Best practices ≥ 95, SEO ≥ 95.

## 5. Testing

Vitest unit tests:
- `wiki.ts`: URL builders include `origin=*`, `formatversion=2`, correct encoding; trending URL date formatting.
- `normalize.ts`: filters disambiguation/short articles; maps fields; strips utm params from thumbnails.
- `feed.ts`: dedupe against existing + seen; support card cadence bounds 8–10 and reset; gap continuity.
- `storage.ts`: round-trip, corrupt JSON, quota error.
- `lang.ts`: `id-ID` → `id`, `en-US` → `en`, unsupported → `en`.
- `reader.ts`: link/image rewrite rules; javascript: URLs removed; script tags removed.

Playwright e2e (against `vite preview` at `/wikwok/`, 390×844 and 1280×800):
load → first card visible, no console errors; scroll to card 2; double-tap like → heart filled and persisted after
reload; save → Saved tab lists it; search "black hole" → suggestions → Enter → result feed → Read opens reader with
<h1>; language switch to `id` reloads feed in Indonesian; Trending opens; Reader links rewrite; SW registered;
no horizontal overflow; budget script passes.

## 6. Rollout steps

1. Commit on a branch in `~/Projects/wikwok` (worktree optional), push `main` after user rename of repo.
2. `gh repo rename wikwok -R rizperdana/WikWok` (user approved), set Pages source to Actions via API.
3. Push; watch workflow; verify live URL with curl + Playwright; clear SW before live checks.
4. Add `ads.txt` line to `rizperdana/rizperdana.github.io` root (for AdSense when approved).
