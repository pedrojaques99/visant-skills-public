#!/usr/bin/env node
/**
 * revisa: the audit's before/after as one page the owner decides on.
 *
 * Why it exists. An audit used to end as a markdown table in chat: the owner
 * read a summary of the change instead of the change, approved "all" to get it
 * over with, and a taste call nobody looked at went into the file. Every audit
 * skill already says "show before and after, ask before applying"; this makes
 * that the cheapest thing to do. One card per proposed change, before beside
 * after, the words that changed marked, approve / reject / comment by click or
 * key, and one button that copies the decisions back as a short reply.
 *
 *   node revisa.mjs review.json out.html
 *   node revisa.mjs review.json out.html --embed --lang en
 *   node revisa.mjs --self-test
 *
 * review.json:
 *   { "title": "Home, copy",
 *     "items": [
 *       { "at": "src/Hero.tsx:42", "why": "one line: what it fixes",
 *         "before": "text, code, or an image path", "after": "...",
 *         "kind": "text" | "code" | "img" }            // kind optional: guessed
 *     ] }
 *
 * Image paths are relative to the JSON file. `before` or `after` may be empty
 * (something added, or removed). Ids default to 1..n, the numbers the reply uses.
 *
 * Zero dependencies. Opens nothing: it prints the path of the page it wrote.
 * Exit 0: page written. Exit 2: bad arguments or bad JSON.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { dirname, extname, relative, resolve, parse, sep, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const HELP = `revisa: an audit's before/after as one page to approve, reject or comment.

usage:
  node revisa.mjs <review.json> <out.html> [--embed] [--lang pt|en]
  node revisa.mjs --self-test

review.json: { "title": "...", "items": [ { "at", "why", "before", "after", "kind"? } ] }
  kind: text | code | img (guessed: an existing image path is img, multi-line with ; { } is code)

page: one card per change, before left and after right, changed words marked.
keys: j/k or arrows to move, a approve, r reject, c comment, u undo.
"copy" puts the decisions on the clipboard as a reply ("✓ 1 3  ✕ 2  ...").`;

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml' };

const T = {
  pt: { before: 'antes', after: 'depois', copy: 'copiar resposta', copied: 'copiado', rest: 'aprovar o resto', left: 'faltam', none: 'vazio', note: 'comentário', keys: 'a aprova · r rejeita · c comenta · j/k anda' },
  en: { before: 'before', after: 'after', copy: 'copy reply', copied: 'copied', rest: 'approve the rest', left: 'left', none: 'empty', note: 'comment', keys: 'a approve · r reject · c comment · j/k move' },
};

const argv = process.argv.slice(2);
if (argv.includes('--self-test')) selfTest();
else main(argv);

function main(args) {
  if (!args.length || args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    process.exit(args.length ? 0 : 2);
  }
  const embed = args.includes('--embed');
  let lang = 'pt';
  const pos = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--lang') lang = args[++i];
    else if (a === '--embed') continue;
    else if (a.startsWith('--')) fail(`unknown option ${a}`);
    else pos.push(a);
  }
  if (pos.length !== 2) fail('needs <review.json> <out.html>');
  if (!T[lang]) fail(`--lang is pt or en, got "${lang}"`);
  const [inp, out] = pos;
  if (!existsSync(inp)) fail(`not found: ${inp}`);
  let spec;
  try { spec = JSON.parse(readFileSync(inp, 'utf8')); } catch (e) { fail(`bad JSON in ${inp}: ${e.message}`); }
  const { html, count } = build(spec, { base: dirname(resolve(inp)), outAbs: resolve(out), embed, lang });
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(resolve(out), html);
  console.log(`revisa: ${count} change(s) -> ${resolve(out)}`);
}

export function build(spec, { base, outAbs, embed = false, lang = 'pt' }) {
  const items = Array.isArray(spec) ? spec : spec?.items;
  if (!Array.isArray(items) || !items.length) fail('the JSON needs "items": [ ... ] with at least one item');
  const t = T[lang];
  const outDir = dirname(outAbs);

  const src = (file) => {
    if (embed) return `data:${MIME[extname(file).toLowerCase()]};base64,${readFileSync(file).toString('base64')}`;
    if (parse(file).root.toLowerCase() === parse(outAbs).root.toLowerCase()) return relative(outDir, file).split(sep).map(encodeURIComponent).join('/');
    return pathToFileURL(file).href;
  };
  const asImage = (v) => {
    if (typeof v !== 'string' || !v || v.includes('\n') || !MIME[extname(v).toLowerCase()]) return null;
    const f = resolve(base, v);
    return existsSync(f) ? f : null;
  };

  const cards = items.map((it, n) => {
    const before = it.before ?? '';
    const after = it.after ?? '';
    const bImg = asImage(before);
    const aImg = asImage(after);
    let kind = it.kind;
    if (!kind) kind = bImg || aImg ? 'img' : /\n/.test(before + after) && /[;{}<>=]/.test(before + after) ? 'code' : 'text';
    const card = { id: String(it.id ?? n + 1), at: it.at ?? '', why: it.why ?? '', kind };
    if (kind === 'img') {
      for (const [k, v, f] of [['b', before, bImg], ['a', after, aImg]]) {
        if (v && !f) console.error(`warning: item ${card.id}: image not found: ${v}`);
        card[k] = f ? src(f) : null;
      }
    } else {
      const [b, a] = diff(String(before), String(after));
      card.b = b;
      card.a = a;
    }
    return card;
  });

  const title = (!Array.isArray(spec) && spec.title) || 'revisa';
  const data = JSON.stringify(cards).replace(/</g, '\\u003c');
  const html = page({ title, data, t, lang });
  return { html, count: cards.length };
}

/* Word diff (LCS on tokens). Returns two token lists: [text, mark] where mark
   is 0 (same) or 1 (only on this side). Long inputs fall back to whole-side marks. */
export function diff(a, b) {
  const tok = (s) => s.match(/\s+|[\p{L}\p{N}_'-]+|[^\s\p{L}\p{N}_'-]/gu) ?? [];
  const x = tok(a);
  const y = tok(b);
  if (x.length * y.length > 4e6) return [x.length ? [[a, 1]] : [], y.length ? [[b, 1]] : []];
  const m = x.length;
  const n = y.length;
  const L = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const A = [];
  const B = [];
  const push = (arr, s, mk) => {
    const last = arr[arr.length - 1];
    if (last && last[1] === mk) last[0] += s;
    else arr.push([s, mk]);
  };
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (x[i] === y[j]) { push(A, x[i], 0); push(B, y[j], 0); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) push(A, x[i++], 1);
    else push(B, y[j++], 1);
  }
  while (i < m) push(A, x[i++], 1);
  while (j < n) push(B, y[j++], 1);
  /* Whitespace alone between two marks reads as part of the change. */
  for (const arr of [A, B]) for (let k = 1; k < arr.length - 1; k++) if (arr[k][1] === 0 && /^\s+$/.test(arr[k][0]) && arr[k - 1][1] && arr[k + 1][1]) arr[k][1] = 1;
  return [A, B];
}

function page({ title, data, t, lang }) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  return `<!DOCTYPE html>
<html lang="${lang === 'pt' ? 'pt-BR' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  :root { color-scheme: dark; --bg: #111; --card: #181818; --ink: #ececec; --dim: #7d7d7d; --faint: #2a2a2a;
    --ok: #5bd18b; --no: #f06b6b; --del: rgba(240,107,107,.16); --add: rgba(91,209,139,.18); --ease: cubic-bezier(.2,.8,.2,1); }
  * { box-sizing: border-box; }
  html { scroll-padding: 96px 0 120px; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; padding-bottom: 120px; }
  header { position: sticky; top: 0; z-index: 2; background: linear-gradient(var(--bg) 70%, transparent); padding: 20px 32px 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 32px; max-width: 1440px; margin: 0 auto; }
  header h1 { grid-column: 1 / -1; margin: 0; font-size: 15px; font-weight: 600; }
  header span { color: var(--dim); font-size: 12px; letter-spacing: .04em; }
  main { max-width: 1440px; margin: 0 auto; padding: 0 32px; display: flex; flex-direction: column; gap: 20px; }
  article { position: relative; background: var(--card); border-radius: 14px; padding: 18px 20px 20px; outline: none; transition: opacity .25s var(--ease), box-shadow .2s var(--ease); }
  article::before { content: ""; position: absolute; left: 0; top: 16px; bottom: 16px; width: 3px; border-radius: 3px; background: transparent; transition: background .2s var(--ease); }
  article.ok::before { background: var(--ok); }
  article.no::before { background: var(--no); }
  article.ok, article.no { opacity: .55; }
  article:focus-visible, article.cur { box-shadow: 0 0 0 1px #3a3a3a; opacity: 1; }
  .top { display: flex; align-items: baseline; gap: 14px; margin-bottom: 14px; }
  .n { color: var(--dim); font-variant-numeric: tabular-nums; min-width: 1.5em; }
  .why { flex: 1; }
  .at { color: var(--dim); font: 12px ui-monospace, SFMono-Regular, Consolas, monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 32%; }
  .act { display: flex; gap: 6px; }
  .act button { width: 32px; height: 32px; border-radius: 50%; border: 0; background: var(--faint); color: var(--dim); font: 15px system-ui; cursor: pointer; transition: background .15s var(--ease), color .15s var(--ease), transform .1s var(--ease); }
  .act button:hover { color: var(--ink); }
  .act button:active { transform: scale(.92); }
  .act button:focus-visible { outline: 1px solid var(--ink); }
  article.ok .act .y { background: var(--ok); color: #0d2a19; }
  article.no .act .x { background: var(--no); color: #2e0e0e; }
  article.has-note .act .c { color: var(--ink); }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
  .side { min-width: 0; }
  .side.b { color: #b4b4b4; }
  .txt { white-space: pre-wrap; overflow-wrap: anywhere; }
  .code { white-space: pre-wrap; overflow-wrap: anywhere; font: 13px/1.6 ui-monospace, SFMono-Regular, Consolas, monospace; }
  .b mark { background: var(--del); color: inherit; text-decoration: line-through; text-decoration-color: rgba(240,107,107,.6); border-radius: 3px; }
  .a mark { background: var(--add); color: inherit; border-radius: 3px; }
  .side img { display: block; max-width: 100%; max-height: 70vh; border-radius: 8px; cursor: zoom-in; }
  .empty { color: var(--dim); font-style: italic; }
  textarea { display: none; width: 100%; margin-top: 14px; min-height: 64px; resize: vertical; background: var(--bg); color: var(--ink); border: 1px solid var(--faint); border-radius: 10px; padding: 10px 12px; font: inherit; }
  article.noting textarea, article.has-note textarea { display: block; }
  textarea:focus { outline: none; border-color: #444; }
  footer { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 3; display: flex; align-items: center; gap: 16px; background: #1f1f1f; border-radius: 999px; padding: 8px 8px 8px 20px; box-shadow: 0 12px 40px rgba(0,0,0,.5); white-space: nowrap; }
  footer .tally { font-variant-numeric: tabular-nums; color: var(--dim); }
  footer .tally b { color: var(--ink); font-weight: 600; }
  footer button { border: 0; border-radius: 999px; padding: 9px 16px; font: 500 14px system-ui; cursor: pointer; transition: background .15s var(--ease), transform .1s var(--ease); }
  footer button:active { transform: scale(.96); }
  #rest { background: transparent; color: var(--dim); }
  #rest:hover { color: var(--ink); }
  #copy { background: var(--ink); color: #111; }
  .keys { position: fixed; right: 24px; bottom: 30px; color: #555; font-size: 12px; }
  #zoom { position: fixed; inset: 0; z-index: 9; background: var(--bg); overflow: auto; display: none; cursor: zoom-out; }
  #zoom.on { display: block; }
  #zoom img { display: block; margin: auto; max-width: none; }
  @media (max-width: 820px) {
    header { grid-template-columns: 1fr; } header span { display: none; }
    main, header { padding-left: 16px; padding-right: 16px; }
    .pair { grid-template-columns: 1fr; gap: 14px; }
    .side.b::before, .side.a::before { display: block; color: var(--dim); font-size: 12px; margin-bottom: 4px; }
    .side.b::before { content: "${esc(t.before)}"; } .side.a::before { content: "${esc(t.after)}"; }
    .at, .keys { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
</head>
<body>
<header><h1>${esc(title)}</h1><span>${esc(t.before)}</span><span>${esc(t.after)}</span></header>
<main id="list"></main>
<footer><span class="tally" id="tally"></span><button id="rest">${esc(t.rest)}</button><button id="copy">${esc(t.copy)}</button></footer>
<div class="keys">${esc(t.keys)}</div>
<div id="zoom"><img alt=""></div>
<script>
const ITEMS = ${data};
const T = ${JSON.stringify(t)};
const KEY = 'revisa:' + location.pathname + ':' + ${JSON.stringify(title)};
const st = Object.assign({}, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(st));
const list = document.getElementById('list');
const zoom = document.getElementById('zoom');
let cur = 0;
const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

function side(it, k) {
  const s = h('div', 'side ' + k);
  const v = it[k];
  if (it.kind === 'img') {
    if (!v) { s.append(h('div', 'empty', T.none)); return s; }
    const img = new Image(); img.src = v; img.alt = '';
    img.onclick = () => { zoom.firstElementChild.src = v; zoom.classList.add('on'); };
    s.append(img); return s;
  }
  if (!v.length) { s.append(h('div', 'empty', T.none)); return s; }
  const p = h('div', it.kind === 'code' ? 'code' : 'txt');
  for (const [txt, mk] of v) p.append(mk ? h('mark', null, txt) : document.createTextNode(txt));
  s.append(p); return s;
}

const cards = ITEMS.map((it, i) => {
  const a = h('article'); a.tabIndex = 0; a.dataset.id = it.id;
  const top = h('div', 'top');
  top.append(h('span', 'n', it.id), h('span', 'why', it.why), h('span', 'at', it.at));
  const act = h('div', 'act');
  const y = h('button', 'y', '✓'), x = h('button', 'x', '✕'), c = h('button', 'c', '…');
  y.title = 'a'; x.title = 'r'; c.title = 'c ' + T.note;
  y.onclick = () => decide(i, 'ok'); x.onclick = () => decide(i, 'no'); c.onclick = () => note(i);
  act.append(y, x, c); top.append(act);
  const pair = h('div', 'pair'); pair.append(side(it, 'b'), side(it, 'a'));
  const ta = h('textarea'); ta.placeholder = T.note; ta.value = (st[it.id] || {}).note || '';
  ta.oninput = () => { (st[it.id] ||= {}).note = ta.value; paint(i); save(); tally(); };
  ta.onkeydown = (e) => { if (e.key === 'Escape') { ta.blur(); a.classList.remove('noting'); a.focus(); } e.stopPropagation(); };
  a.append(top, pair, ta);
  a.onfocus = () => setCur(i);
  list.append(a);
  return a;
});

function paint(i) {
  const s = st[ITEMS[i].id] || {};
  const a = cards[i];
  a.classList.toggle('ok', s.d === 'ok'); a.classList.toggle('no', s.d === 'no');
  a.classList.toggle('has-note', !!(s.note && s.note.trim()));
}
function setCur(i) { cards[cur]?.classList.remove('cur'); cur = Math.max(0, Math.min(cards.length - 1, i)); cards[cur].classList.add('cur'); }
function go(i) { setCur(i); cards[cur].focus({ preventScroll: true }); cards[cur].scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
function decide(i, d) {
  const s = (st[ITEMS[i].id] ||= {});
  s.d = s.d === d ? undefined : d;
  paint(i); save(); tally();
  if (s.d) { const next = ITEMS.findIndex((it, k) => k > i && !(st[it.id] || {}).d); if (next >= 0) go(next); }
}
function note(i) { const a = cards[i]; a.classList.add('noting'); setCur(i); a.querySelector('textarea').focus(); }

function reply() {
  const ok = [], no = [], open = [], notes = [];
  for (const it of ITEMS) {
    const s = st[it.id] || {};
    (s.d === 'ok' ? ok : s.d === 'no' ? no : open).push(it.id);
    if (s.note && s.note.trim()) notes.push(it.id + ': ' + s.note.trim().replace(/\\s*\\n\\s*/g, ' / '));
  }
  const parts = [];
  if (ok.length) parts.push('✓ ' + ok.join(' '));
  if (no.length) parts.push('✕ ' + no.join(' '));
  if (open.length) parts.push('? ' + open.join(' '));
  return [${JSON.stringify(title)}, parts.join('   '), ...notes].join('\\n');
}
function tally() {
  let ok = 0, no = 0;
  for (const it of ITEMS) { const d = (st[it.id] || {}).d; if (d === 'ok') ok++; else if (d === 'no') no++; }
  const left = ITEMS.length - ok - no;
  document.getElementById('tally').innerHTML = '<b>' + ok + '</b> ✓ &nbsp; <b>' + no + '</b> ✕' + (left ? ' &nbsp; ' + left + ' ' + T.left : '');
  document.getElementById('rest').style.display = left ? '' : 'none';
}
document.getElementById('rest').onclick = () => { ITEMS.forEach((it, i) => { const s = (st[it.id] ||= {}); if (!s.d) { s.d = 'ok'; paint(i); } }); save(); tally(); };
document.getElementById('copy').onclick = async (e) => {
  const txt = reply(); const b = e.currentTarget;
  try { await navigator.clipboard.writeText(txt); }
  catch { const ta = h('textarea'); ta.value = txt; ta.style.cssText = 'display:block;position:fixed;opacity:0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  b.textContent = T.copied; setTimeout(() => (b.textContent = T.copy), 1400);
};
zoom.onclick = () => zoom.classList.remove('on');
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return zoom.classList.remove('on');
  if (e.metaKey || e.ctrlKey || e.altKey || zoom.classList.contains('on')) return;
  const k = e.key.toLowerCase();
  if (k === 'j' || k === 'arrowdown') { e.preventDefault(); go(cur + 1); }
  else if (k === 'k' || k === 'arrowup') { e.preventDefault(); go(cur - 1); }
  else if (k === 'a' || k === 'y') decide(cur, 'ok');
  else if (k === 'r' || k === 'x' || k === 'n') decide(cur, 'no');
  else if (k === 'u') { const s = st[ITEMS[cur].id]; if (s) { s.d = undefined; paint(cur); save(); tally(); } }
  else if (k === 'c') { e.preventDefault(); note(cur); }
});
ITEMS.forEach((_, i) => paint(i));
tally(); setCur(0);
</script>
</body>
</html>
`;
}

function fail(msg) {
  console.error(`revisa: ${msg}\nrun with --help for usage`);
  process.exit(2);
}

function selfTest() {
  let bad = 0;
  const check = (ok, name) => { if (!ok) { bad++; console.error(`FAIL ${name}`); } };
  /* Diff marks only what changed, on the right side. */
  const [A, B] = diff('Transforme sua marca hoje', 'Sua marca, hoje');
  check(A.some(([s, m]) => m && /Transforme/.test(s)), 'removed word marked on before');
  check(!A.some(([s, m]) => m && /marca/.test(s)), 'kept word not marked');
  check(B.some(([s, m]) => m && s.includes(',')), 'added comma marked on after');
  check(A.map(([s]) => s).join('') === 'Transforme sua marca hoje', 'before text round-trips');
  check(B.map(([s]) => s).join('') === 'Sua marca, hoje', 'after text round-trips');
  /* A page builds, kinds are guessed, a missing image warns instead of dying. */
  const dir = mkdtempSync(join(tmpdir(), 'revisa-'));
  writeFileSync(join(dir, 'a.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  const spec = { title: 'self-test', items: [
    { at: 'x.tsx:1', why: 'tic', before: 'Potencialize seu fluxo', after: 'Seu fluxo' },
    { why: 'code', before: 'a {\n  transition: all;\n}', after: 'a {\n  transition: opacity;\n}' },
    { why: 'shot', before: '', after: 'a.png' },
  ] };
  const { html, count } = build(spec, { base: dir, outAbs: join(dir, 'out.html'), lang: 'en' });
  check(count === 3, 'three cards');
  check(html.includes('"kind":"code"'), 'code guessed');
  check(html.includes('"kind":"img"') && html.includes('a.png'), 'image guessed and linked');
  const inj = build({ items: [{ why: '</script><b>', before: 'x', after: 'y' }] }, { base: dir, outAbs: join(dir, 'o.html') }).html;
  check(!inj.includes('</script><b>'), 'data cannot close the script tag');
  if (bad) { console.error(`revisa self-test: ${bad} failure(s)`); process.exit(1); }
  console.log('revisa self-test: ok');
}
