import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const JS_BUDGET_KB = 40;
const CSS_BUDGET_KB = 15;

const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="(\/wikwok\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const unique = [...new Set(refs)];

let jsBytes = 0;
let cssBytes = 0;
for (const ref of unique) {
  const file = join(DIST, ref.replace(/^\/wikwok\//, ''));
  if (!existsSync(file)) {
    console.error(`missing referenced asset: ${ref}`);
    process.exit(1);
  }
  const raw = readFileSync(file);
  const gz = gzipSync(raw, { level: 9 }).length;
  if (ref.endsWith('.js')) jsBytes += gz;
  else cssBytes += gz;
  console.log(`  ${(gz / 1024).toFixed(1).padStart(6)} KB gz  ${ref}`);
}

// Lazy chunks are reported for visibility but do not count toward first-load budget.
const assetsDir = join(DIST, 'assets');
let lazy = [];
if (existsSync(assetsDir)) {
  for (const name of readdirSync(assetsDir)) {
    if (name.endsWith('.js')) {
      const full = join(assetsDir, name);
      const gz = gzipSync(readFileSync(full), { level: 9 }).length;
      if (!unique.some((u) => u.endsWith(name))) lazy.push(`${(gz / 1024).toFixed(1)} KB gz ${name}`);
    }
  }
}

const jsKb = jsBytes / 1024;
const cssKb = cssBytes / 1024;
console.log(`first-load JS: ${jsKb.toFixed(1)} KB gz (budget ${JS_BUDGET_KB} KB)`);
console.log(`CSS: ${cssKb.toFixed(1)} KB gz (budget ${CSS_BUDGET_KB} KB)`);
if (lazy.length > 0) console.log(`lazy chunks (not counted): ${lazy.join(', ')}`);

let failed = false;
if (jsKb > JS_BUDGET_KB) {
  console.error(`JS budget exceeded: ${jsKb.toFixed(1)} > ${JS_BUDGET_KB} KB`);
  failed = true;
}
if (cssKb > CSS_BUDGET_KB) {
  console.error(`CSS budget exceeded: ${cssKb.toFixed(1)} > ${CSS_BUDGET_KB} KB`);
  failed = true;
}
process.exit(failed ? 1 : 0);
