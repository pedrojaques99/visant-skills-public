#!/usr/bin/env node
/**
 * life: the counterweight to check.mjs. That one finds what is wrong and its score
 * improves with every box you delete, so a stripped page wins. This one finds the folds
 * where nothing is happening: no picture, no color, no movement. Shine surfaces only
 * (landing, launch, brand page). A table or a settings screen is allowed to be still.
 *
 *   node life.mjs http://localhost:3000 [more urls] [--width 1440] [--out dir]
 *
 * Per fold: empty (pixels equal to the fold's own background), color (saturated pixels),
 * motion (pixels that changed in ~0.9 s by themselves), object (largest img, video,
 * canvas or svg, as a share of the fold).
 * A fold is DEAD when it has no object, no color and no motion. Text alone is dead.
 *
 * Reads the screen, not the taste: a slop gradient also counts as color. Exit 0 always
 * (2 when it could not look): it is a candidate list for references/life.md, never a grade.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const flag = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const urls = argv.filter((a, i) => !a.startsWith('--') && !['--width', '--out'].includes(argv[i - 1]));
if (!urls.length) {
  console.error('usage: node life.mjs <url...> [--width 1440] [--out dir]');
  process.exit(2);
}
const here = dirname(fileURLToPath(import.meta.url));
let chromium;
try {
  ({ chromium } = { chromium: (await import(pathToFileURL(join(here, '..', '..', 'visant-killer', 'scripts', 'tela-harness.mjs')))).loadChromium() });
} catch {}
if (!chromium) {
  console.log('NOT MEASURED: no playwright in this repo or in the npx cache, or visant-killer is missing.');
  process.exit(2);
}
const width = Number(flag('width', 1440));
const height = width < 700 ? 844 : 900;
const out = flag('out');
if (out) mkdirSync(out, { recursive: true });

/* Runs in a blank page: compares two screenshots pixel by pixel, downscaled. */
const compare = async ([a, b]) => {
  const px = async (s) => {
    const i = new Image();
    i.src = 'data:image/png;base64,' + s;
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 360, height: Math.round((360 * i.height) / i.width) });
    const x = c.getContext('2d');
    x.drawImage(i, 0, 0, c.width, c.height);
    return x.getImageData(0, 0, c.width, c.height).data;
  };
  const [p, q] = [await px(a), await px(b)];
  const hist = new Map();
  for (let i = 0; i < p.length; i += 4) {
    const k = ((p[i] >> 3) << 10) | ((p[i + 1] >> 3) << 5) | (p[i + 2] >> 3);
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  const bg = [...hist].sort((m, n) => n[1] - m[1])[0][0];
  const [r, g, l] = [(bg >> 10) << 3, ((bg >> 5) & 31) << 3, (bg & 31) << 3];
  let empty = 0, color = 0, motion = 0;
  for (let i = 0; i < p.length; i += 4) {
    if (Math.abs(p[i] - r - 4) + Math.abs(p[i + 1] - g - 4) + Math.abs(p[i + 2] - l - 4) < 26) empty++;
    if (Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) > 40) color++;
    if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 30) motion++;
  }
  const n = p.length / 4;
  return { empty: (100 * empty) / n, color: (100 * color) / n, motion: (100 * motion) / n };
};

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
let failed = 0;
for (const url of urls) {
  const page = await browser.newPage({ viewport: { width, height } });
  const bench = await browser.newPage();
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
    await page.waitForTimeout(2500);
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    const n = Math.min(12, Math.max(1, Math.round(total / height)));
    console.log(`\n${url}  ${width}px, ${n} folds\n  fold  empty  color  motion  object`);
    let run = 0, worst = 0, dead = 0;
    for (let i = 0; i < n; i++) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), i * height);
      await page.waitForTimeout(1300);
      const a = await page.screenshot();
      await page.waitForTimeout(900);
      const b = await page.screenshot();
      if (out) writeFileSync(join(out, `fold-${String(i + 1).padStart(2, '0')}.png`), a);
      const m = await bench.evaluate(compare, [a, b].map((s) => s.toString('base64')));
      const object = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('img, video, canvas, svg, picture')].map((e) => {
        const r = e.getBoundingClientRect(), s = getComputedStyle(e);
        if (s.visibility === 'hidden' || +s.opacity < 0.1) return 0;
        /* A fixed layer (an editor overlay, a chat bubble) follows every fold: it is not this fold's object. */
        for (let k = e; k; k = k.parentElement) if (getComputedStyle(k).position === 'fixed') return 0;
        return (100 * Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) * Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top))) / (innerWidth * innerHeight);
      })));
      const still = object < 3 && m.color < 2 && m.motion < 0.3;
      run = still ? run + 1 : 0;
      worst = Math.max(worst, run);
      dead += still;
      const f = (v) => `${v.toFixed(v < 10 ? 1 : 0)}%`.padStart(6);
      console.log(`  ${String(i + 1).padStart(4)} ${f(m.empty)} ${f(m.color)}  ${f(m.motion)}  ${f(object)}${still ? '  DEAD' : ''}${i === 0 && m.empty > 85 ? '  FIRST FOLD ALMOST EMPTY' : ''}`);
    }
    console.log(`  ${dead} of ${n} folds dead, longest run ${worst}. ${worst > 1 ? 'Two dead folds in a row on a shine page: read references/life.md.' : 'Now look at the folds: life is not decoration.'}`);
  } catch (e) {
    console.log(`\n${url}\n  NOT MEASURED: ${e.message.split('\n')[0]}`);
    failed++;
  }
  await page.close();
  await bench.close();
}
await browser.close();
process.exit(failed ? 2 : 0);
