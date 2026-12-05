#!/usr/bin/env node
/**
 * compara: a comparison gallery for the owner. Before/after, option A/B/C.
 *
 * Why it exists. Options shown as a bordered table of thumbnails get judged as
 * thumbnails: the eye compares the frames, not the work. The owner decides
 * better with one set at a time, at natural size, on a dark neutral ground,
 * stepping with the keyboard. Writing that page by hand every round is the
 * repetitive part; this writes it.
 *
 *   node compara.mjs out.html --col before=shots/before-*.png --col after=shots/after-*.png
 *   node compara.mjs out.html --col antes=dir/antes-*.png --col A=dir/a-*.png --col B=dir/b-*.png --title "Chests"
 *
 * Each --col is <label>=<pattern>, with one `*` in the file name. What the `*`
 * matched is the key: files with the same key across columns form one set
 * (`before-home.png` and `after-home.png` are the set "home"). A column with no
 * file for a key shows the gap, it never shifts the others.
 *
 * Zero dependencies. Opens nothing: it prints the path of the page it wrote.
 * Exit 0: page written. Exit 2: bad arguments or no image matched.
 */
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, extname, relative, resolve, parse, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const HELP = `compara: comparison gallery (before/after, options) as one static HTML page.

usage:
  node compara.mjs <out.html> --col <label>=<dir/prefix-*.png> [--col ...] [options]

options:
  --col <label>=<pattern>  a column; one "*" in the file name, matched part = the set key
  --title <text>           page title (default: the labels joined by " / ")
  --embed                  inline the images as data URIs (a single portable file)
  --pixel                  nearest-neighbour scaling in the zoom (pixel art, screenshots)
  --help                   this text

page: one set at a time at natural size (shrunk only to fit, never enlarged),
labels above each column, <- -> or A/D to step, Home/End, click an image to see
it 1:1 (Esc or click to close), #key in the URL opens that set.

example:
  node compara.mjs /tmp/cmp.html --col before=shots/before-*.png --col after=shots/after-*.png`;

const argv = process.argv.slice(2);
if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
  console.log(HELP);
  process.exit(argv.length ? 0 : 2);
}

const cols = [];
let title = null;
let out = null;
const embed = argv.includes('--embed');
const pixel = argv.includes('--pixel');
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--col') {
    const v = argv[++i] ?? '';
    const eq = v.indexOf('=');
    if (eq < 1) fail(`--col needs <label>=<pattern>, got "${v}"`);
    cols.push({ label: v.slice(0, eq), pattern: v.slice(eq + 1) });
  } else if (a === '--title') title = argv[++i];
  else if (a === '--embed' || a === '--pixel') continue;
  else if (a.startsWith('--')) fail(`unknown option ${a}`);
  else if (!out) out = a;
  else fail(`unexpected argument "${a}" (one output path only)`);
}
if (!out) fail('missing the output path (first argument)');
if (!cols.length) fail('at least one --col <label>=<pattern>');

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml' };
const outAbs = resolve(out);
const outDir = dirname(outAbs);

/* Each column: key -> absolute file. */
for (const c of cols) {
  const dir = resolve(dirname(c.pattern));
  const name = basename(c.pattern);
  const star = name.indexOf('*');
  if (star < 0 || name.indexOf('*', star + 1) >= 0) fail(`--col ${c.label}: the file name needs exactly one "*" (got "${name}")`);
  if (!existsSync(dir)) fail(`--col ${c.label}: folder not found: ${dir}`);
  const pre = name.slice(0, star);
  const suf = name.slice(star + 1);
  c.files = new Map();
  for (const f of readdirSync(dir).sort()) {
    if (!f.startsWith(pre) || !f.endsWith(suf) || f.length < pre.length + suf.length + 1) continue;
    if (!MIME[extname(f).toLowerCase()]) continue;
    c.files.set(f.slice(pre.length, f.length - suf.length), resolve(dir, f));
  }
  if (!c.files.size) console.error(`warning: --col ${c.label} matched no image (${c.pattern})`);
}

/* Keys in the first column's order, then any extra key the others bring. */
const keys = [];
for (const c of cols) for (const k of c.files.keys()) if (!keys.includes(k)) keys.push(k);
if (!keys.length) fail('no image matched any --col');

const src = (file) => {
  if (embed) return `data:${MIME[extname(file).toLowerCase()]};base64,${readFileSync(file).toString('base64')}`;
  /* Relative when both sit on the same drive/root, so the folder can move as one; file URL otherwise. */
  if (parse(file).root.toLowerCase() === parse(outAbs).root.toLowerCase()) return relative(outDir, file).split(sep).map(encodeURIComponent).join('/');
  return pathToFileURL(file).href;
};

const sets = keys.map((k) => ({ key: k, cells: cols.map((c) => (c.files.has(k) ? { label: c.label, src: src(c.files.get(k)) } : { label: c.label, src: null })) }));
const pageTitle = title ?? cols.map((c) => c.label).join(' / ');

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const data = JSON.stringify(sets).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<style>
  :root { color-scheme: dark; --bg: #121212; --ink: #e8e8e8; --dim: #8a8a8a; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--bg); color: var(--ink); font: 14px/1.4 system-ui, sans-serif; }
  header { display: flex; align-items: baseline; gap: 16px; padding: 16px 24px 8px; }
  h1 { font-size: 14px; font-weight: 600; margin: 0; }
  #key { font-weight: 600; }
  #pos, .hint { color: var(--dim); font-variant-numeric: tabular-nums; }
  .hint { margin-left: auto; }
  main { display: flex; gap: 32px; justify-content: center; align-items: flex-start; padding: 16px 24px 32px; height: calc(100% - 56px); }
  figure { margin: 0; display: flex; flex-direction: column; gap: 8px; min-width: 0; flex: 0 1 auto; }
  figcaption { color: var(--dim); }
  figure img { display: block; max-width: 100%; max-height: calc(100vh - 120px); width: auto; height: auto; cursor: zoom-in; }
  .gap { color: var(--dim); padding: 48px 0; }
  #zoom { position: fixed; inset: 0; background: var(--bg); overflow: auto; display: none; cursor: zoom-out; }
  #zoom.on { display: block; }
  #zoom img { display: block; margin: auto; max-width: none; ${pixel ? 'image-rendering: pixelated;' : ''} }
</style>
</head>
<body>
<header><h1>${esc(pageTitle)}</h1><span id="key"></span><span id="pos"></span><span class="hint">&larr; &rarr; to step &middot; click to zoom</span></header>
<main id="stage"></main>
<div id="zoom"><img alt=""></div>
<script>
const SETS = ${data};
const stage = document.getElementById('stage');
const zoom = document.getElementById('zoom');
let i = Math.max(0, SETS.findIndex((s) => '#' + encodeURIComponent(s.key) === location.hash));
function show(n) {
  i = (n + SETS.length) % SETS.length;
  const s = SETS[i];
  document.getElementById('key').textContent = s.key;
  document.getElementById('pos').textContent = (i + 1) + ' / ' + SETS.length;
  stage.replaceChildren(...s.cells.map((c) => {
    const f = document.createElement('figure');
    const cap = document.createElement('figcaption');
    cap.textContent = c.label;
    f.append(cap);
    if (c.src) {
      const img = new Image();
      img.src = c.src;
      img.alt = c.label + ' ' + s.key;
      img.onclick = () => { zoom.firstElementChild.src = c.src; zoom.classList.add('on'); };
      f.append(img);
    } else {
      const g = document.createElement('div');
      g.className = 'gap';
      g.textContent = 'no image for this set';
      f.append(g);
    }
    return f;
  }));
  history.replaceState(null, '', '#' + encodeURIComponent(s.key));
}
zoom.onclick = () => zoom.classList.remove('on');
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return zoom.classList.remove('on');
  if (zoom.classList.contains('on')) return;
  if (e.key === 'ArrowRight' || e.key === 'd') show(i + 1);
  else if (e.key === 'ArrowLeft' || e.key === 'a') show(i - 1);
  else if (e.key === 'Home') show(0);
  else if (e.key === 'End') show(SETS.length - 1);
});
show(i);
</script>
</body>
</html>
`;

mkdirSync(outDir, { recursive: true });
writeFileSync(outAbs, html);
const missing = sets.reduce((n, s) => n + s.cells.filter((c) => !c.src).length, 0);
console.log(`compara: ${sets.length} set(s) x ${cols.length} column(s)${missing ? `, ${missing} gap(s)` : ''} -> ${outAbs}`);

function fail(msg) {
  console.error(`compara: ${msg}\nrun with --help for usage`);
  process.exit(2);
}
