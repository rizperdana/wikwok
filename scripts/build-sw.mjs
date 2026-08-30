import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const BASE = '/wikwok/';

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(DIST).map((f) => relative(DIST, f).replace(/\\/g, '/'));
const precache = [BASE, `${BASE}index.html`];

for (const f of files) {
  if (f === 'sw.js' || f.endsWith('.map')) continue;
  if (f.endsWith('.html')) {
    if (f === 'index.html') continue;
    if (f === '404.html') {
      precache.push(`${BASE}404.html`);
      continue;
    }
    // about/index.html → /wikwok/about/
    precache.push(`${BASE}${f.replace(/index\.html$/, '')}`);
    continue;
  }
  if (f.startsWith('assets/') || f.startsWith('icons/') || f.startsWith('cats/') || f === 'manifest.webmanifest') {
    precache.push(`${BASE}${f}`);
  }
}

const swPath = join(DIST, 'sw.js');
if (!existsSync(swPath)) {
  console.error('dist/sw.js missing — did Vite copy public/?');
  process.exit(1);
}
const build = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
const source = readFileSync(swPath, 'utf8');
const inlined = source
  .replace("const BUILD = '__BUILD__';", `const BUILD = '${build}';`)
  .replace('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(precache)};`);
if (inlined.includes('__BUILD__') || inlined.includes('__PRECACHE__')) {
  console.error('sw.js placeholders were not fully replaced');
  process.exit(1);
}
writeFileSync(swPath, inlined);
console.log(`sw.js: build ${build}, ${precache.length} precache entries`);
