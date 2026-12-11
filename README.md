# Wikwok

A TikTok-style feed for Wikipedia: full-screen swipeable articles, search, trending, saved list and an in-app
reader. Static, serverless and tiny — built to load fast on cheap phones.

**Live:** <https://rizperdana.github.io/wikwok/>

## Features

- **For You feed** — full-screen vertical snap feed of random Wikipedia articles with photos and opening extracts
- **Swipe anywhere** — touch/mouse scroll-snap, plus `ArrowUp`/`ArrowDown` (or `J`/`K`) on desktop
- **Double-tap to like**, single-tap rail for Like / Save / Share / Read. Likes and Saved live in `localStorage`.
- **Search-as-you-type** — Wikipedia prefix suggestions, Enter opens the top result as a swipeable results feed
- **Trending** — the most-read Wikipedia articles (yesterday's pageviews, falling back to recent days)
- **Reader** — full article HTML fetched from Wikipedia, sanitized with DOMPurify, in-app links stay in the app
- **20 languages** — starts from your browser language, remembered when you switch
- **PWA** — installable; service worker precaches the shell, caches API JSON (stale-while-revalidate) and images
- **Support card** every 8–10 articles with an optional Saweria link and optional ad-network slots

## Stack

Vite 7, Preact 10, TypeScript 5, Tailwind CSS 4, Vitest, DOMPurify (reader only, lazy chunk), a ~5 KB hand-written
service worker. No framework runtime, no web fonts, no icon library, no analytics.

Budget (enforced by `npm run check:budget`): first-load JS ≤ 40 KB gzip, CSS ≤ 15 KB gzip. Current: **~20 KB JS**, **~8 KB CSS**.

## How it works

There is no backend. Every request goes directly from the browser to Wikipedia, whose APIs allow cross-origin
requests (`origin=*`):

| Data | API |
|---|---|
| Feed | `w/api.php` `generator=random` + `prop=extracts\|pageimages\|description\|info\|pageprops` |
| Search suggestions | `w/api.php` `list=prefixsearch` |
| Search results | `w/api.php` `generator=search` |
| Trending | `wikimedia.org/api/rest_v1/metrics/pageviews/top/...` |
| Reader | `wikipedia.org/api/rest_v1/page/html/{title}` |

The feed engine dedupes against seen article IDs (`localStorage`, last 600) so articles are never repeated, and
inserts the support card every 8–10 articles.

## Development

```bash
npm install
npm run dev        # http://127.0.0.1:5173/wikwok/
npm test           # Vitest unit tests
npm run build      # vite build + service-worker injection + gzip budget check
npm run preview    # http://127.0.0.1:4173/wikwok/
```

The support card pulls cat GIFs from Giphy when `VITE_GIPHY_KEY` is set at build time (free key, opt-in). Leave it
unset and the card falls back to the bundled static cat GIFs.

```bash
VITE_GIPHY_KEY=your_key npm run build
```

`scripts/e2e-check.mjs` is a manual Playwright run against the preview (not in CI):

```bash
npm run preview &
PW_CHROME=/path/to/chrome node scripts/e2e-check.mjs http://127.0.0.1:4173/wikwok/
```

## Deployment

Push to `main` → `.github/workflows/pages.yml` runs tests + build, uploads `dist/` and deploys to GitHub Pages.
The repo must stay named `wikwok` so the site URL is `/wikwok/` (see `base` in `vite.config.ts` and `SITE` in
`src/config/site.ts`).

## Monetization

All ad-network support is opt-in in `src/config/monetization.ts`; nothing external is requested until a value is set.

| Setting | What it does |
|---|---|
| `saweriaUrl` | Shows the Support card every `supportEvery` articles (default 8–10) |
| `adsterra.scriptUrl` | Injects the Adsterra script lazily inside the support card when scrolled into view |
| `monetag.tagUrl` | Injects the Monetag tag URL lazily inside the support card |
| `adsense.client` | Enables AdSense only on `adsense.domain` (`rizperdana.github.io`); requires an `ads.txt` at that domain's root |

## Project layout

```
index.html              app shell (feed)
about/ privacy/ terms/ contact/   static pages, no JS
public/                 icons, manifest, robots, sitemap, 404, sw.js
src/
  app.tsx               top-level state & overlays
  components/           Feed, ArticleCard, ActionRail, TabBar, SupportCard, ReaderSheet, search/trending/saved/more sheets
  hooks/                useRandomFeed, useMedia
  lib/                  wiki API builders, normalize, feed engine, seen store, reader rewrite, storage, share
  config/               site constants, monetization
  styles/               app.css (Tailwind), legal.css
tests/                  Vitest unit tests
scripts/                build-sw.mjs, check-budget.mjs, e2e-check.mjs
docs/                   design spec and implementation plan
```

## Credits & license

Article text and images come from Wikipedia and Wikimedia Commons, licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) unless noted otherwise. Wikwok is independent and
not affiliated with the Wikimedia Foundation.

MIT License.
