// Manual e2e verification against a local preview (not run in CI).
// Usage: NODE_PATH=$(npm root -g)/@playwright/mcp/node_modules PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright node scripts/e2e-check.mjs http://127.0.0.1:4180/wikwok/
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://127.0.0.1:4180/wikwok/';
const OUT = process.argv[3] ?? 'test-results';
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const executablePath = process.env.PW_CHROME || undefined;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'en-US',
});
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on('console', (m) => {
  if (m.type() === 'error') {
    const loc = m.location();
    const url = loc.url ?? '';
    // Expected: Wikimedia pageview-top returns 404 for dates not yet published; we walk back.
    if (url.includes('/metrics/pageviews/top/')) return;
    consoleErrors.push(`${m.text()} @ ${url ? url.slice(0, 120) : '?'}`);
  }
});
page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => {
  const u = r.url();
  const err = r.failure()?.errorText ?? '';
  if (err === 'net::ERR_ABORTED') return; // navigation/reload cancels in-flight image loads
  if (!u.includes('fonts.gstatic') && !u.includes('googlesyndication')) failedRequests.push(`${u} ${err}`);
});

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('section[data-article-id]', { timeout: 15000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/01-feed-mobile.png` });

const firstTitle = await page.locator('section[data-article-id] h2').first().textContent();
check('feed loads with first article card', !!firstTitle, `title="${firstTitle}"`);

const cardCount = await page.locator('section[data-article-id]').count();
check('initial batch has multiple cards', cardCount >= 4, `${cardCount} cards`);

// No horizontal overflow
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('no horizontal overflow', overflow <= 0, `delta=${overflow}`);

// Scroll to second card
await page.evaluate(() => {
  const root = document.querySelector('.snap');
  const cards = root.querySelectorAll('[data-index]');
  cards[1]?.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(700);
const scrollTop = await page.evaluate(() => document.querySelector('.snap')?.scrollTop ?? 0);
const secondTitle = await page.locator('section[data-article-id] h2').nth(1).textContent();
check('scroll reaches second card', scrollTop > 300, `scrollTop=${Math.round(scrollTop)} second="${secondTitle}"`);
await page.screenshot({ path: `${OUT}/02-second-card.png` });

// Double-tap like on the second card
const secondCard = page.locator('section[data-article-id]').nth(1);
const box = await secondCard.boundingBox();
if (box) {
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}
await page.waitForTimeout(500);
const likedPressed = await page.locator('button[aria-label^="Liked "]').count();
const burstSeen = await page.locator('.heart-burst').count();
check('double-tap likes the active article', likedPressed > 0, `burst=${burstSeen}`);
await page.screenshot({ path: `${OUT}/03-double-tap-like.png` });

// Save the active article
const saveBtn = page.locator('button[aria-label^="Save "]').first();
await saveBtn.click({ force: true });
await page.waitForTimeout(300);
const savedPressed = await page.locator('button[aria-label$="tap to remove"][aria-pressed="true"]').count();
check('save button toggles saved state', savedPressed > 0);
const toastText = await page.locator('[role="status"]').filter({ hasText: 'Saved' }).count();
check('toast confirms save', toastText > 0);

// Reload → like & save persist
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('section[data-article-id]', { timeout: 15000 });
await page.waitForTimeout(600);
const persistedLikes = await page.evaluate(() => localStorage.getItem('wikwok:likes'));
const persistedSaves = await page.evaluate(() => localStorage.getItem('wikwok:saves'));
check('likes persist after reload', !!persistedLikes && JSON.parse(persistedLikes).length > 0, persistedLikes?.slice(0, 60));
check('saves persist after reload', !!persistedSaves && JSON.parse(persistedSaves).length > 0);

// Saved tab shows the saved article
await page.locator('nav[aria-label="Main"] button', { hasText: 'Saved' }).click();
await page.waitForTimeout(300);
const savedRows = await page.locator('button[aria-label$="from saved"]').count();
const savedPanelVisible = await page.locator('h2:has-text("Saved articles")').count();
check('Saved tab lists saved article', savedPanelVisible > 0 && savedRows > 0, `rows=${savedRows}`);
await page.screenshot({ path: `${OUT}/04-saved.png` });
await page.locator('button[aria-label="Close"]').first().click();
await page.waitForTimeout(200);

// Search flow
await page.locator('nav[aria-label="Main"] button', { hasText: 'Search' }).click();
const input = page.locator('input[type="search"]').first();
await input.fill('black hole');
await page.waitForSelector('ul[aria-label="Suggestions"] button', { timeout: 8000 });
const suggestions = await page.locator('ul[aria-label="Suggestions"] button').count();
check('search autocomplete shows suggestions', suggestions >= 3, `${suggestions} suggestions`);
await page.screenshot({ path: `${OUT}/05-search-suggestions.png` });
await page.locator('ul[aria-label="Suggestions"] button').first().click();
await page.waitForSelector('section[data-article-id] >> visible=true', { timeout: 15000 });
await page.waitForTimeout(700);
const resultTitle = await page.locator('section[data-article-id] >> visible=true').first().locator('h2').textContent();
check('search results open as swipeable feed', !!resultTitle, `first result="${resultTitle}"`);
await page.screenshot({ path: `${OUT}/06-search-results.png` });

// Open reader
await page.locator('button[aria-label^="Read "] >> visible=true').first().click({ force: true });
await page.waitForSelector('.reader-body', { timeout: 15000 });
await page.waitForTimeout(1000);
const readerH1 = await page.locator('.reader-body h1, .reader-body h2').first().textContent().catch(() => '');
const readerParagraphs = await page.locator('.reader-body p').count();
const externalLinks = await page.locator('.reader-body a[target="_blank"][rel*="noopener"]').count();
const unrewrittenRelative = await page.locator('.reader-body img[src^="./"], .reader-body a[href^="./"]').count();
check('reader renders sanitized article HTML', readerParagraphs > 2, `paragraphs=${readerParagraphs}, h="${readerH1}"`);
check('reader links are absolute and safe', unrewrittenRelative === 0, `external=${externalLinks}`);
const scriptsInReader = await page.locator('.reader-body script').count();
check('reader strips scripts', scriptsInReader === 0);
await page.screenshot({ path: `${OUT}/07-reader.png` });

// In-app wiki link navigation
const wikiLinks = await page.locator('.reader-body a[data-wiki-link]').count();
check('reader has in-app wiki links', wikiLinks > 0, `${wikiLinks} links`);
const visibleWikiLink = page.locator('.reader-body a[data-wiki-link] >> visible=true').first();
if (wikiLinks > 0 && (await visibleWikiLink.count()) > 0) {
  const targetTitle = await visibleWikiLink.getAttribute('data-wiki-link');
  await visibleWikiLink.click();
  await page.waitForTimeout(1500);
  const newTitle = await page.locator('[role="dialog"] header h2').last().textContent();
  check('in-app wiki link navigates inside reader', newTitle === targetTitle, `now="${newTitle}" (expected "${targetTitle}")`);
  await page.screenshot({ path: `${OUT}/08-reader-link.png` });
}
// Close reader (one Escape; in-app link replaces the reader article, so one dialog)
await page.keyboard.press('Escape');
await page.waitForTimeout(350);
const readerGone = await page.locator('.reader-body').count();
const resultsSheetStillOpen = await page.locator('h2:has-text("Results for")').count();
check('Escape closes reader only', readerGone === 0 && resultsSheetStillOpen > 0, `reader=${readerGone} results=${resultsSheetStillOpen}`);

// Back from search results to search panel
await page.locator('button:has-text("Back")').first().click();
await page.waitForTimeout(300);
// Close search panel
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

// Trending tab
await page.locator('nav[aria-label="Main"] button', { hasText: 'Trending' }).click();
await page.waitForTimeout(1500);
const trendingRows = await page.locator('ol button').count();
check('trending panel lists topics', trendingRows > 0, `${trendingRows} topics`);
await page.screenshot({ path: `${OUT}/09-trending.png` });
if (trendingRows > 0) {
  await page.locator('ol button').first().click();
  await page.waitForSelector('.reader-body', { timeout: 15000 });
  check('trending topic opens in reader', true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

// Language change
await page.locator('button[aria-label^="Language:"]').click();
await page.waitForSelector('input[aria-label="Search language"]', { timeout: 5000 });
await page.locator('input[aria-label="Search language"]').fill('indon');
await page.waitForTimeout(200);
await page.locator('button:has-text("Indonesia")').first().click();
await page.waitForTimeout(2500);
const storedLang = await page.evaluate(() => localStorage.getItem('wikwok:lang'));
const indonesianCard = await page.locator('section[data-article-id]').count();
check('language switches to Indonesian and persists', storedLang === '"id"' || storedLang === 'id', `stored=${storedLang}`);
check('feed reloads in new language', indonesianCard > 0, `${indonesianCard} cards`);
await page.screenshot({ path: `${OUT}/10-indonesian.png` });

// More tab
await page.locator('nav[aria-label="Main"] button', { hasText: 'More' }).click();
await page.waitForTimeout(300);
const legalLinks = await page.locator('nav a[href*="/about/"], nav a[href*="/privacy/"]').count();
check('More panel has legal links with base path', legalLinks >= 2, `${legalLinks} links`);
await page.screenshot({ path: `${OUT}/11-more.png` });
await page.keyboard.press('Escape');

// Service worker registration
const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? (reg.active ? 'active' : reg.installing ? 'installing' : 'registered') : 'none';
});
check('service worker registers', sw === 'active' || sw === 'installing' || sw === 'registered', sw);

// Legal pages load with styles and no console errors
for (const slug of ['about', 'privacy', 'terms', 'contact']) {
  await page.goto(`${URL}${slug}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(300);
  const h1 = await page.locator('h1').first().textContent();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(`legal page /${slug}/ renders styled`, !!h1 && bg === 'rgb(6, 6, 6)', `h1="${h1}" bg=${bg}`);
}
await page.screenshot({ path: `${OUT}/12-legal.png` });

// Desktop viewport
const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' });
const dp = await desktop.newPage();
await dp.goto(URL, { waitUntil: 'domcontentloaded' });
await dp.waitForSelector('section[data-article-id]', { timeout: 15000 });
await dp.waitForTimeout(800);
const deviceWidth = await dp.evaluate(() => document.querySelector('.device')?.getBoundingClientRect().width ?? 0);
check('desktop renders a phone frame', deviceWidth > 300 && deviceWidth <= 440, `width=${deviceWidth}`);
await dp.screenshot({ path: `${OUT}/13-desktop.png` });
// Keyboard navigation
const beforeKey = await dp.evaluate(() => document.querySelector('.snap')?.scrollTop ?? 0);
await dp.keyboard.press('ArrowDown');
await dp.waitForTimeout(700);
const afterKey = await dp.evaluate(() => document.querySelector('.snap')?.scrollTop ?? 0);
check('ArrowDown moves to next card', afterKey > beforeKey, `${beforeKey} → ${afterKey}`);
await desktop.close();

// Ken Burns animation on the active card's image layer.
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('section[data-article-id]', { timeout: 15000 });
await page.waitForTimeout(600);
const kbCount = await page.locator('[data-kenburns]').count();
check('active card image uses a Ken Burns animation', kbCount > 0, `${kbCount} animated layers`);
const kbName = kbCount > 0 ? await page.locator('[data-kenburns]').first().getAttribute('data-kenburns') : null;
check('Ken Burns variant classes are applied', /^kb-[a-d]$/.test(kbName ?? ''), `class=${kbName}`);

// Support card: random cat gif + unhinged message. It appears every 8–10 articles, so top up the feed.
for (let i = 0; i < 40; i++) {
  const found = await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Support Wikwok"]');
    if (el) {
      el.scrollIntoView({ block: 'start' });
      return true;
    }
    const scroller = document.querySelector('.snap');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    return false;
  });
  await page.waitForTimeout(400);
  if (found) break;
}
await page.waitForTimeout(600);
const cat = await page.evaluate(() => {
  const wrap = document.querySelector('[aria-label="Support Wikwok"]');
  const img = wrap?.querySelector('img');
  return {
    src: img?.getAttribute('src') ?? '',
    loaded: Boolean(img && img.complete && img.naturalWidth > 0),
    message: wrap?.querySelector('h2')?.textContent ?? '',
  };
});
const catSrcOk = cat.src.startsWith('/wikwok/cats/') || /^https:\/\/media\d*\.giphy\.com\//.test(cat.src);
check('support card shows a cat gif', catSrcOk && cat.loaded, `${cat.src.slice(0, 80)} loaded=${cat.loaded}`);
check('support card shows an unhinged message', cat.message.length > 20, `"${cat.message.slice(0, 60)}…"`);
await page.screenshot({ path: `${OUT}/14-support-card.png` });

check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
check('no failed requests (non-font)', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));

writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
