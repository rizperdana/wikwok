import { SITE } from '../config/site';
import { readJson, writeJson, KEYS } from './storage';
import { isRecord, isString, isNumber, asArray } from './guards';

export interface CatGif {
  src: string;
  alt: string;
}

/** Local fallback cat GIFs, pre-shrunk so the support card works offline. */
export const CAT_GIFS: readonly CatGif[] = [
  { src: `${SITE.base}cats/typing.gif`, alt: 'Black cat furiously typing on a laptop' },
  { src: `${SITE.base}cats/laptop.gif`, alt: 'Black cat pawing at a laptop keyboard' },
  { src: `${SITE.base}cats/gamer.gif`, alt: 'Tabby cat in headphones gaming' },
  { src: `${SITE.base}cats/glasses.gif`, alt: 'Cat in pink glasses typing' },
  { src: `${SITE.base}cats/knife.gif`, alt: 'Black cat holding a tiny knife' },
  { src: `${SITE.base}cats/lazy.gif`, alt: 'White cat flopped upside down' },
];

export const CAT_MESSAGES = [
  'The cat unplugged the server. Send coffee or he will unplug the moon next.',
  'This cat has read every Wikipedia article. He thinks you are wrong.',
  'No ads. No tracking. One cat. He demands tribute in tuna.',
  'The cat says the encyclopedia is lies. Prove him wrong with Saweria.',
  'This silly little guy runs the whole website. Pay him or he sits on the router.',
  'The cat typed this message with his paws. Send coffee before he types again.',
  'Your free encyclopedia subscription costs one (1) can of tuna per cat.',
  'The cat has infinite wisdom and zero shame. Fund the wisdom.',
  'Cat.exe stopped working. Insert coffee to continue.',
  'Somewhere a cat is deleting your DNS records. You can stop him with Saweria.',
  'This website is held together by cat hair and caffeine. Mostly caffeine.',
  'Wikipedia has 60 million articles. This cat has one brain cell and it is ours.',
  'The cat demands a coffee or he reads the entire article about you out loud.',
  'Warning: cat has discovered the keyboard. Send help. And coffee.',
  'I am not a cat. I am a very serious webmaster. Pay me in tuna.',
  'Knowledge is free. Cat upkeep is not.',
  'The tabby has your search history. He is judging you. Donate to make him stop.',
  'Do not feed the cat after midnight. Feed him via Saweria instead.',
  'The cat has been staring at the router for 4 hours. He knows something.',
  'One coffee = one more day the cat does not unplug the internet.',
  'This is a threat. The cat will swipe every article until you buy him a coffee.',
  'Cat math: 1 coffee = 9 lives = 9 more days online.',
  'The cat has 4 paws and all of them are on the keyboard. Send coffee.',
  'If you do not donate, the cat will read you the article on tax law.',
] as const;

/** Giphy free key: 100 calls/hour. Set VITE_GIPHY_KEY at build time to use your own key. */
const GIPHY = {
  key: (import.meta.env.VITE_GIPHY_KEY as string | undefined) ?? '',
  queries: ['silly cat', 'funny cat', 'unhinged cat', 'cat typing', 'cat meme'],
  ttlMs: 60 * 60 * 1000,
  maxCallsPerHour: 12,
  maxBytes: 1_500_000,
};

interface PoolCache {
  ts: number;
  gifs: CatGif[];
}

let pool: CatGif[] = [];
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function validGif(value: unknown): value is CatGif {
  return (
    isRecord(value) &&
    isString(value.src) &&
    /^https:\/\/media\d*\.giphy\.com\//.test(value.src) &&
    isString(value.alt)
  );
}

function readCache(): PoolCache | null {
  const raw = readJson<unknown>(KEYS.gifs, null);
  if (!isRecord(raw) || !isNumber(raw.ts)) return null;
  const gifs = asArray(raw.gifs).filter(validGif);
  return { ts: raw.ts, gifs };
}

function writeCache(ts: number, gifs: CatGif[]): void {
  writeJson(KEYS.gifs, { ts, gifs });
}

function fromCache(): void {
  const cache = readCache();
  if (!cache) return;
  pool = cache.gifs;
}

fromCache();

function notify(): void {
  for (const fn of listeners) fn();
}

export function onCatPoolChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Parse a Giphy search response into a bounded pool of usable cat GIFs. */
export function normalizeGiphy(payload: unknown): CatGif[] {
  if (!isRecord(payload)) return [];
  const out: CatGif[] = [];
  const seen = new Set<string>();
  for (const item of asArray(payload.data)) {
    if (!isRecord(item) || !isRecord(item.images)) continue;
    const fw = item.images.fixed_width;
    if (!isRecord(fw) || !isString(fw.url)) continue;
    if (!/^https:\/\/media\d*\.giphy\.com\//.test(fw.url)) continue;
    const size = isString(fw.size) ? Number(fw.size) : isNumber(fw.size) ? fw.size : 0;
    if (size > GIPHY.maxBytes) continue;
    if (seen.has(fw.url)) continue;
    seen.add(fw.url);
    const title = isString(item.title) && item.title.trim() ? item.title.trim() : 'Silly cat';
    out.push({ src: fw.url, alt: title });
    if (out.length >= 50) break;
  }
  return out;
}

function hasBudget(now = Date.now()): boolean {
  const raw = readJson<unknown>(KEYS.giphyCalls, []);
  const calls = asArray(raw).filter(isNumber).filter((t) => now - t < 3_600_000);
  if (calls.length >= GIPHY.maxCallsPerHour) {
    writeJson(KEYS.giphyCalls, calls);
    return false;
  }
  calls.push(now);
  writeJson(KEYS.giphyCalls, calls);
  return true;
}

async function fetchPool(): Promise<void> {
  const now = Date.now();
  const cache = readCache();
  if (cache && now - cache.ts < GIPHY.ttlMs) {
    pool = cache.gifs;
    return;
  }
  if (!GIPHY.key) return;
  if (!hasBudget(now)) return;

  const query = GIPHY.queries[Math.floor(Math.random() * GIPHY.queries.length)]!;
  const url =
    `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY.key}` +
    `&q=${encodeURIComponent(query)}&limit=50&rating=pg-13&lang=en`;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const gifs = normalizeGiphy((await res.json()) as unknown);
    if (gifs.length >= 3) {
      pool = gifs;
      writeCache(now, gifs);
      notify();
      return;
    }
    throw new Error('too few gifs');
  } catch {
    // Remember the attempt so every card mount does not retry until the TTL passes.
    writeCache(now, pool);
  }
}

/** Load (or refresh) the Giphy cat pool once per hour. Safe to call on every mount. */
export function loadCatPool(): Promise<void> {
  const cache = readCache();
  if (cache && Date.now() - cache.ts < GIPHY.ttlMs) {
    if (pool.length === 0 && cache.gifs.length > 0) pool = cache.gifs;
    return Promise.resolve();
  }
  if (inflight) return inflight;
  inflight = fetchPool().finally(() => {
    inflight = null;
  });
  return inflight;
}

function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}

function seededIndex(seed: string | undefined, length: number): number {
  if (!seed) return randInt(length);
  let n = 0;
  for (let i = 0; i < seed.length; i++) n = (n + seed.charCodeAt(i)) % length;
  return n;
}

export function pickCatMessage(seed?: string): string {
  return CAT_MESSAGES[seededIndex(seed, CAT_MESSAGES.length)]!;
}

export function pickCatGif(seed?: string): CatGif {
  const list = pool.length > 0 ? pool : CAT_GIFS;
  return list[seededIndex(seed, list.length)]!;
}
