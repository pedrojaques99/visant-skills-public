#!/usr/bin/env node
/**
 * revisa: the audit's before/after as one page the owner decides on.
 *
 * Why it exists. An audit used to end as a markdown table in chat: the owner
 * read a summary of the change instead of the change, approved "all" to get it
 * over with, and a taste call nobody looked at went into the file. Every audit
 * skill already says "show before and after, ask before applying"; this makes
 * that the cheapest thing to do. One card per proposed change, approve / reject
 * / comment by click or key, and one button that copies the decisions back as a
 * short reply.
 *
 * Each kind gets the view that reads fastest, and can switch:
 *   text   short: one line, what left struck, what came in marked (the edit as
 *          a proofreader writes it). Long: side by side.
 *   code   line diff with a -/+ gutter, the changed words marked inside the
 *          changed lines. Or split, rows aligned.
 *   img    a curtain (the @visant/ui photo-compare anatomy: the top layer is
 *          clipped, never resized; drag, keys and screen reader come from an
 *          invisible range). Images of different proportions fall back to side
 *          by side on their own.
 * Decided cards fold to one line, so the list shrinks as the owner works.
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

views: short text inline, long text side by side, code as a line diff, images as a curtain.
keys: j/k move, a approve, r reject, c comment, u undo, v switch view, enter open/fold.
"copy" puts the decisions on the clipboard as a reply ("✓ 1 3   ✕ 2").`;

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml' };

const T = {
  pt: { before: 'antes', after: 'depois', copy: 'copiar resposta', copied: 'copiado', rest: 'aprovar o resto', left: 'faltam', added: 'novo', removed: 'removido', note: 'comentário', uni: 'junto', split: 'lado a lado', curtain: 'cortina', keys: 'a aprova · r rejeita · c comenta · v vista · j/k anda', drag: 'Comparar antes e depois', done: 'tudo decidido' },
  en: { before: 'before', after: 'after', copy: 'copy reply', copied: 'copied', rest: 'approve the rest', left: 'left', added: 'new', removed: 'removed', note: 'comment', uni: 'inline', split: 'side by side', curtain: 'curtain', keys: 'a approve · r reject · c comment · v view · j/k move', drag: 'Compare before and after', done: 'all decided' },
};

/* Text this short and on one line reads best as one edited sentence. */
const INLINE_MAX = 160;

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
    const before = String(it.before ?? '');
    const after = String(it.after ?? '');
    const bImg = asImage(before);
    const aImg = asImage(after);
    let kind = it.kind;
    if (!kind) kind = bImg || aImg ? 'img' : /\n/.test(before + after) && /[;{}<>=]/.test(before + after) ? 'code' : 'text';
    const card = { id: String(it.id ?? n + 1), at: it.at ?? '', why: it.why ?? '', kind };
    if (!before) card.only = 'added';
    else if (!after) card.only = 'removed';
    if (kind === 'img') {
      for (const [k, v, f] of [['b', before, bImg], ['a', after, aImg]]) {
        if (v && !f) console.error(`warning: item ${card.id}: image not found: ${v}`);
        card[k] = f ? src(f) : null;
      }
      card.views = card.b && card.a ? ['curtain', 'split'] : [];
    } else if (kind === 'code') {
      card.rows = lineDiff(before, after);
      card.views = card.only ? [] : ['uni', 'split'];
    } else {
      card.ops = diff(before, after);
      /* A rewrite, not an edit: marking every fragment is noise, show the two texts clean. */
      const changed = card.ops.reduce((n, [s, op]) => n + (op === '=' ? 0 : s.length), 0);
      if (!card.only && changed / (before.length + after.length) > 0.6) card.rewrite = true;
      const short = Math.max(before.length, after.length) <= INLINE_MAX && !/\n/.test(before + after);
      card.views = card.only ? [] : short ? ['uni', 'split'] : ['split', 'uni'];
    }
    return card;
  });

  const title = (!Array.isArray(spec) && spec.title) || 'revisa';
  const data = JSON.stringify(cards).replace(/</g, '\\u003c');
  return { html: page({ title, data, t, lang }), count: cards.length };
}

/* LCS over two token lists. Returns [[token, op]] with op '=', '-' or '+',
   adjacent tokens of the same op merged when `merge` is set. */
function lcs(x, y, merge) {
  const m = x.length;
  const n = y.length;
  if (m * n > 4e6) return [...x.map((s) => [s, '-']), ...y.map((s) => [s, '+'])];
  const L = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  const push = (s, op) => {
    const last = out[out.length - 1];
    if (merge && last && last[1] === op) last[0] += s;
    else out.push([s, op]);
  };
  let i = 0;
  let j = 0;
  /* Deletions before insertions inside a run, so an edit reads "old new". */
  while (i < m || j < n) {
    if (i < m && j < n && x[i] === y[j]) { push(x[i++], '='); j++; }
    else if (j >= n || (i < m && L[i + 1][j] >= L[i][j + 1])) push(x[i++], '-');
    else push(y[j++], '+');
  }
  return out;
}

/* Word diff: [[text, op]]. Whitespace alone between two changes joins them,
   so "com soluções inovadoras" is one struck phrase, not three. */
export function diff(a, b) {
  const tok = (s) => s.match(/\s+|[\p{L}\p{N}_'-]+|[^\s\p{L}\p{N}_'-]/gu) ?? [];
  const ops = lcs(tok(a), tok(b), false);
  for (let k = 1; k < ops.length - 1; k++) {
    if (ops[k][1] === '=' && /^\s+$/.test(ops[k][0]) && ops[k - 1][1] !== '=' && ops[k + 1][1] !== '=') {
      /* Keep the space on both sides: once as removed, once as added. */
      ops.splice(k, 1, [ops[k][0], '-'], [ops[k][0], '+']);
      k++;
    }
  }
  /* Regroup each changed run as all removals, then all additions. */
  const out = [];
  let del = '';
  let ins = '';
  const flush = () => { if (del) out.push([del, '-']); if (ins) out.push([ins, '+']); del = ins = ''; };
  for (const [s, op] of ops) {
    if (op === '-') del += s;
    else if (op === '+') ins += s;
    else { flush(); const last = out[out.length - 1]; if (last && last[1] === '=') last[0] += s; else out.push([s, '=']); }
  }
  flush();
  return out;
}

/* Line diff for code: rows of { op: '=' | '-' | '+' | '~', a?, b? }. A removed
   line facing an added one becomes '~', with the word diff of the pair. */
export function lineDiff(a, b) {
  const A = a ? a.split('\n') : [];
  const B = b ? b.split('\n') : [];
  const ops = lcs(A, B, false);
  const rows = [];
  let dels = [];
  let adds = [];
  const flush = () => {
    const k = Math.min(dels.length, adds.length);
    for (let i = 0; i < k; i++) rows.push({ op: '~', w: diff(dels[i], adds[i]) });
    for (const l of dels.slice(k)) rows.push({ op: '-', a: l });
    for (const l of adds.slice(k)) rows.push({ op: '+', b: l });
    dels = [];
    adds = [];
  };
  for (const [l, op] of ops) {
    if (op === '-') dels.push(l);
    else if (op === '+') adds.push(l);
    else { flush(); rows.push({ op: '=', a: l }); }
  }
  flush();
  return rows;
}

function page({ title, data, t, lang }) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  return `<!DOCTYPE html>
<html lang="${lang === 'pt' ? 'pt-BR' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600&display=swap">
<style>
  :root {
    color-scheme: dark;
    --bg: #0d0d0d; --card: #141414; --raise: #1c1c1c; --line: rgba(255,255,255,.07);
    --ink: #f2f2f2; --soft: #b9b9b9; --dim: #8a8a8a; --faint: #555;
    --accent: #52ddeb; --ok: #6fd49a; --no: #f07a7a;
    --del-bg: rgba(240,122,122,.13); --del-ink: #f3a3a3; --ins-bg: rgba(111,212,154,.15); --ins-ink: #a7ecc3;
    --ease: cubic-bezier(.22,1,.36,1); --d1: 160ms; --d2: 280ms;
    --mono: ui-monospace, "SF Mono", "JetBrains Mono", Consolas, monospace;
    --r: 16px;
  }
  * { box-sizing: border-box; }
  html { scroll-padding: 110px 0 140px; -webkit-font-smoothing: antialiased; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.6 Manrope, system-ui, -apple-system, "Segoe UI", sans-serif; padding-bottom: 140px; }
  button { font: inherit; color: inherit; }
  svg { display: block; }

  /* Header: title, the place, and a progress line that is the tally drawn. */
  header { position: sticky; top: 0; z-index: 4; background: rgba(13,13,13,.86); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
  .bar { max-width: 1180px; margin: 0 auto; padding: 22px 32px 18px; display: flex; align-items: baseline; gap: 16px; }
  h1 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -.01em; }
  .count { color: var(--dim); font-variant-numeric: tabular-nums; font-size: 13px; }
  .progress { height: 2px; background: var(--line); display: flex; }
  .progress i { display: block; height: 100%; transition: width var(--d2) var(--ease); }
  .progress .p-ok { background: var(--ok); } .progress .p-no { background: var(--no); }

  main { max-width: 1180px; margin: 28px auto 0; padding: 0 32px; display: flex; flex-direction: column; gap: 14px; }

  /* Card */
  article { position: relative; background: var(--card); border-radius: var(--r); outline: none; box-shadow: inset 0 0 0 1px var(--line); transition: box-shadow var(--d1) var(--ease), background var(--d2) var(--ease); }
  article.cur { box-shadow: inset 0 0 0 1px rgba(82,221,235,.35), 0 0 0 4px rgba(82,221,235,.06); }
  .top { display: flex; align-items: center; gap: 14px; padding: 16px 16px 16px 22px; min-height: 64px; cursor: default; }
  article.done .top { cursor: pointer; }
  .n { color: var(--faint); font-variant-numeric: tabular-nums; font-size: 13px; width: 1.6em; flex: none; }
  .why { flex: 1; min-width: 0; font-weight: 500; transition: color var(--d1) var(--ease); }
  article.done .why { color: var(--dim); }
  .at { color: var(--faint); font: 12px var(--mono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 28%; direction: rtl; text-align: left; }
  .tag { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--dim); background: var(--raise); padding: 3px 8px; border-radius: 99px; }
  .tag.added { color: var(--ins-ink); background: var(--ins-bg); } .tag.removed { color: var(--del-ink); background: var(--del-bg); }

  /* Segmented view switch: icons, the active pill slides. */
  .seg { position: relative; display: inline-flex; background: var(--bg); border-radius: 10px; padding: 3px; box-shadow: inset 0 0 0 1px var(--line); }
  .seg button { position: relative; z-index: 1; width: 32px; height: 26px; border: 0; background: none; color: var(--faint); border-radius: 7px; cursor: pointer; display: grid; place-items: center; transition: color var(--d1) var(--ease); }
  .seg button:hover { color: var(--soft); }
  .seg button[aria-pressed="true"] { color: var(--ink); }
  .seg .thumb { position: absolute; top: 3px; left: 3px; width: 32px; height: 26px; border-radius: 7px; background: var(--raise); box-shadow: 0 1px 2px rgba(0,0,0,.4); transition: transform var(--d2) var(--ease); }
  article.done .seg { display: none; }

  /* Decision buttons */
  .act { display: flex; gap: 6px; flex: none; }
  .act button { width: 36px; height: 36px; border-radius: 12px; border: 0; background: var(--raise); color: var(--dim); cursor: pointer; display: grid; place-items: center; transition: background var(--d1) var(--ease), color var(--d1) var(--ease), transform 90ms var(--ease); }
  .act button:hover { color: var(--ink); background: #242424; }
  .act button:active { transform: scale(.9); }
  .act button:focus-visible, .seg button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  article.ok .act .y { background: var(--ok); color: #0b2416; }
  article.no .act .x { background: var(--no); color: #2b0c0c; }
  article.has-note .act .c { color: var(--accent); }
  article.done:not(.ok) .act .y, article.done:not(.no) .act .x { opacity: .35; }

  /* Fold: decided cards keep only their top row. */
  .fold { display: grid; grid-template-rows: 1fr; transition: grid-template-rows var(--d2) var(--ease); }
  .fold > div { overflow: hidden; min-height: 0; }
  article.done:not(.open) .fold { grid-template-rows: 0fr; }
  .body { padding: 0 22px 22px 60px; }

  /* Text */
  .prose { font-size: 17px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; letter-spacing: -.005em; }
  del, ins { text-decoration: none; border-radius: 4px; padding: 1px 2px; margin: 0 -1px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  del { background: var(--del-bg); color: var(--del-ink); text-decoration: line-through; text-decoration-color: rgba(243,163,163,.55); text-decoration-thickness: 1.5px; }
  ins { background: var(--ins-bg); color: var(--ins-ink); }
  del + ins { margin-left: 4px; }
  .split { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
  .split > div { min-width: 0; padding-right: 28px; }
  .split > div + div { padding: 0 0 0 28px; box-shadow: inset 1px 0 0 var(--line); }
  .split .prose.b { color: var(--soft); }
  .cap { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--faint); margin-bottom: 8px; }

  /* Code */
  .code { font: 13px/1.7 var(--mono); background: var(--bg); border-radius: 12px; padding: 10px 0; overflow-x: auto; box-shadow: inset 0 0 0 1px var(--line); }
  .ln { display: grid; grid-template-columns: 28px 1fr; white-space: pre-wrap; overflow-wrap: anywhere; padding-right: 16px; }
  .ln > span:first-child { color: var(--faint); text-align: center; user-select: none; }
  .ln.d { background: rgba(240,122,122,.06); } .ln.d > span:first-child { color: var(--del-ink); }
  .ln.i { background: rgba(111,212,154,.06); } .ln.i > span:first-child { color: var(--ins-ink); }
  .ln.d del, .ln.i ins { padding: 0 1px; }
  .code.split2 { display: grid; grid-template-columns: 1fr 1fr; }
  .code.split2 .ln:nth-child(2n) { box-shadow: inset 1px 0 0 var(--line); }
  .ln.e { background: repeating-linear-gradient(135deg, transparent 0 6px, rgba(255,255,255,.015) 6px 12px); }

  /* Images: curtain (photo-compare anatomy) and side by side */
  .cmp { position: relative; border-radius: 12px; overflow: hidden; background: var(--bg); max-height: 58vh; margin: 0 auto; user-select: none; touch-action: pan-y; }
  .cmp img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
  .cmp .top-img { clip-path: inset(0 calc(100% - var(--p) * 1%) 0 0); }
  .cmp .handle { position: absolute; top: 0; bottom: 0; left: calc(var(--p) * 1%); width: 2px; margin-left: -1px; background: var(--ink); box-shadow: 0 0 12px rgba(0,0,0,.5); pointer-events: none; }
  .cmp .handle::after { content: ""; position: absolute; top: 50%; left: 50%; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; background: var(--ink); box-shadow: 0 4px 16px rgba(0,0,0,.45);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='%230d0d0d' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m9 7-5 5 5 5'/%3E%3Cpath d='m15 7 5 5-5 5'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: center; transition: transform var(--d1) var(--ease); }
  .cmp:active .handle::after { transform: scale(.92); }
  .cmp input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; }
  .cmp input:focus-visible ~ .handle::after { box-shadow: 0 0 0 3px var(--accent); }
  .cmp .lab { position: absolute; top: 12px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #fff; background: rgba(0,0,0,.5); backdrop-filter: blur(8px); padding: 4px 9px; border-radius: 99px; pointer-events: none; transition: opacity var(--d1) var(--ease); }
  .cmp .lab.l { left: 12px; } .cmp .lab.r { right: 12px; }
  .pics { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .pics figure { margin: 0; min-width: 0; }
  .pics img, .solo img { display: block; max-width: 100%; max-height: 58vh; margin: 0 auto; border-radius: 12px; cursor: zoom-in; }

  /* Note */
  textarea { display: none; width: 100%; margin-top: 16px; min-height: 44px; resize: none; overflow: hidden; background: var(--bg); color: var(--ink); border: 0; box-shadow: inset 0 0 0 1px var(--line); border-radius: 12px; padding: 11px 14px; font: inherit; line-height: 1.5; transition: box-shadow var(--d1) var(--ease); }
  article.noting textarea, article.has-note textarea { display: block; }
  textarea:focus { outline: none; box-shadow: inset 0 0 0 1px rgba(82,221,235,.5); }
  textarea::placeholder { color: var(--faint); }

  /* Dock */
  footer { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 5; display: flex; align-items: center; gap: 6px; background: rgba(28,28,28,.9); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border-radius: 18px; padding: 6px 6px 6px 18px; box-shadow: inset 0 0 0 1px var(--line), 0 18px 50px rgba(0,0,0,.55); white-space: nowrap; }
  .tally { display: flex; gap: 14px; margin-right: 10px; font-variant-numeric: tabular-nums; color: var(--dim); font-size: 14px; }
  .tally b { font-weight: 600; } .tally .t-ok b { color: var(--ok); } .tally .t-no b { color: var(--no); }
  footer button { border: 0; border-radius: 12px; padding: 10px 16px; font-weight: 500; font-size: 14px; cursor: pointer; transition: background var(--d1) var(--ease), color var(--d1) var(--ease), transform 90ms var(--ease); }
  footer button:active { transform: scale(.96); }
  #rest { background: transparent; color: var(--dim); } #rest:hover { color: var(--ink); background: var(--raise); }
  #copy { background: var(--raise); color: var(--ink); min-width: 148px; }
  footer.complete #copy { background: var(--ink); color: var(--bg); }
  .keys { position: fixed; right: 24px; bottom: 34px; color: var(--faint); font-size: 12px; }

  #zoom { position: fixed; inset: 0; z-index: 9; background: rgba(13,13,13,.97); overflow: auto; display: none; cursor: zoom-out; }
  #zoom.on { display: block; }
  #zoom img { display: block; margin: 40px auto; max-width: none; }

  @media (max-width: 860px) {
    .bar, main { padding-left: 16px; padding-right: 16px; }
    .top { flex-wrap: wrap; padding-left: 16px; } .at, .keys { display: none; }
    .why { flex-basis: calc(100% - 3em); order: 0; } .n { order: -1; } .act { margin-left: auto; }
    .body { padding: 0 16px 18px; }
    .split, .pics, .code.split2 { grid-template-columns: 1fr; }
    .split > div + div { padding: 16px 0 0; box-shadow: inset 0 1px 0 var(--line); margin-top: 16px; }
    footer { left: 12px; right: 12px; transform: none; justify-content: space-between; }
    #rest { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
</head>
<body>
<header><div class="bar"><h1>${esc(title)}</h1><span class="count" id="count"></span></div><div class="progress"><i class="p-ok" id="pok"></i><i class="p-no" id="pno"></i></div></header>
<main id="list"></main>
<footer id="dock"><span class="tally" id="tally"></span><button id="rest">${esc(t.rest)}</button><button id="copy">${esc(t.copy)}</button></footer>
<div class="keys">${esc(t.keys)}</div>
<div id="zoom"><img alt=""></div>
<script>
const ITEMS = ${data};
const T = ${JSON.stringify(t)};
const KEY = 'revisa:' + location.pathname + ':' + ${JSON.stringify(title)};
const st = Object.assign({}, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(st));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const list = document.getElementById('list');
const zoom = document.getElementById('zoom');
let cur = 0;

const ICON = {
  y: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  c: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  uni: '<path d="M4 7h16M4 12h10M4 17h13"/>',
  split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
  curtain: '<path d="m9 7-5 5 5 5"/><path d="m15 7 5 5-5 5"/><path d="M12 3v18"/>',
};
const svg = (k, s = 16) => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON[k] + '</svg>';
const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const S = (id) => (st[id] ||= {});

/* ---------- views ---------- */
function marks(ops, keep) {
  const f = document.createDocumentFragment();
  for (const [s, op] of ops) {
    if (op === '=') f.append(s);
    else if (keep.includes(op)) f.append(h(op === '-' ? 'del' : 'ins', null, s));
  }
  return f;
}
function textView(it, view) {
  if (it.only) { const p = h('div', 'prose'); p.append(marks(it.ops, ['-', '+'])); return p; }
  if (view === 'uni') { const p = h('div', 'prose'); p.append(marks(it.ops, ['-', '+'])); return p; }
  const g = h('div', 'split');
  for (const [k, keep, cap] of [['b', ['-'], T.before], ['a', ['+'], T.after]]) {
    const c = h('div'); c.append(h('div', 'cap', cap));
    const p = h('div', 'prose ' + k);
    if (it.rewrite) p.textContent = it.ops.filter(([, op]) => op === '=' || keep.includes(op)).map(([s]) => s).join('');
    else p.append(marks(it.ops, keep));
    c.append(p); g.append(c);
  }
  return g;
}
function line(sign, cls, content) {
  const r = h('div', 'ln' + (cls ? ' ' + cls : ''));
  r.append(h('span', null, sign));
  const c = h('span'); if (typeof content === 'string') c.textContent = content || ' '; else c.append(content); r.append(c);
  return r;
}
function codeView(it, view) {
  if (view === 'split' && !it.only) {
    const g = h('div', 'code split2');
    for (const r of it.rows) {
      if (r.op === '=') { g.append(line('', '', r.a), line('', '', r.a)); }
      else if (r.op === '-') { g.append(line('−', 'd', r.a), line('', 'e', '')); }
      else if (r.op === '+') { g.append(line('', 'e', ''), line('+', 'i', r.b)); }
      else { g.append(line('−', 'd', marks(r.w, ['-'])), line('+', 'i', marks(r.w, ['+']))); }
    }
    return g;
  }
  const g = h('div', 'code');
  for (const r of it.rows) {
    if (r.op === '=') g.append(line('', '', r.a));
    else if (r.op === '-') g.append(line('−', 'd', r.a));
    else if (r.op === '+') g.append(line('+', 'i', r.b));
    else g.append(line('−', 'd', marks(r.w, ['-'])), line('+', 'i', marks(r.w, ['+'])));
  }
  return g;
}
function zoomable(src) {
  const img = new Image(); img.src = src; img.alt = '';
  img.onclick = () => { zoom.firstElementChild.src = src; zoom.classList.add('on'); };
  return img;
}
function imgView(it, view, card) {
  if (!it.b || !it.a) { const d = h('div', 'solo'); const s = it.a || it.b; if (s) d.append(zoomable(s)); return d; }
  if (view === 'split') {
    const g = h('div', 'pics');
    for (const [src, cap] of [[it.b, T.before], [it.a, T.after]]) { const f = h('figure'); f.append(h('div', 'cap', cap), zoomable(src)); g.append(f); }
    return g;
  }
  /* Curtain: "after" is the base, "before" sits on top clipped from the left,
     so the left reads "antes" and the right "depois", in reading order. */
  const box = h('div', 'cmp');
  box.style.setProperty('--p', 50);
  const base = new Image(); base.src = it.a; base.alt = '';
  const top = new Image(); top.src = it.b; top.alt = ''; top.className = 'top-img';
  const range = h('input'); range.type = 'range'; range.min = 0; range.max = 100; range.step = 0.1; range.value = 50; range.setAttribute('aria-label', T.drag);
  const handle = h('div', 'handle');
  const ll = h('span', 'lab l', T.before), lr = h('span', 'lab r', T.after);
  const set = (p) => { box.style.setProperty('--p', p); ll.style.opacity = p < 12 ? 0 : 1; lr.style.opacity = p > 88 ? 0 : 1; };
  range.oninput = () => set(+range.value);
  range.onkeydown = (e) => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) return; e.stopPropagation(); };
  box.append(base, top, range, handle, ll, lr);
  /* Same proportion or it is not a fair curtain: fall back to side by side. */
  Promise.all([base, top].map((im) => im.decode().catch(() => null))).then(() => {
    const ra = base.naturalWidth / base.naturalHeight, rb = top.naturalWidth / top.naturalHeight;
    if (!ra || !rb) return;
    if (Math.abs(ra - rb) / ra > 0.02) { it.views = ['split']; render(card, 'split'); return; }
    box.style.aspectRatio = base.naturalWidth + ' / ' + base.naturalHeight;
    box.style.width = 'min(100%, calc(58vh * ' + ra + '))';
    peek(box, set, range);
  });
  return box;
}
/* One discovery peek the first time a curtain is seen. */
function peek(box, set, range) {
  if (reduce) return;
  new IntersectionObserver((es, ob) => {
    if (!es[0].isIntersecting) return; ob.disconnect();
    const t0 = performance.now(), D = 1100;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / D);
      const p = 50 - 14 * Math.sin(k * Math.PI) * (1 - k * 0.2);
      if (document.activeElement !== range) { set(p); range.value = p; }
      if (k < 1) requestAnimationFrame(step); else { set(50); range.value = 50; }
    };
    setTimeout(() => requestAnimationFrame(step), 250);
  }, { threshold: 0.6 }).observe(box);
}

/* ---------- cards ---------- */
const cards = ITEMS.map((it, i) => {
  const a = h('article'); a.tabIndex = 0; a.dataset.id = it.id;
  const top = h('div', 'top');
  top.append(h('span', 'n', it.id), h('span', 'why', it.why));
  if (it.only) top.append(h('span', 'tag ' + it.only, T[it.only]));
  if (it.at) { const at = h('span', 'at'); at.textContent = it.at; at.title = it.at; top.append(at); }
  if (it.views.length > 1) {
    const seg = h('div', 'seg'); seg.setAttribute('role', 'group');
    const thumb = h('span', 'thumb'); seg.append(thumb);
    it.views.forEach((v, k) => {
      const b = h('button'); b.innerHTML = svg(v, 15); b.title = T[v]; b.setAttribute('aria-label', T[v]); b.dataset.v = v;
      b.onclick = (e) => { e.stopPropagation(); render(a, v); };
      seg.append(b);
    });
    top.append(seg);
  }
  const act = h('div', 'act');
  for (const [k, fn, tip] of [['y', () => decide(i, 'ok'), 'a'], ['x', () => decide(i, 'no'), 'r'], ['c', () => note(i), 'c · ' + T.note]]) {
    const b = h('button', k); b.innerHTML = svg(k); b.title = tip; b.setAttribute('aria-label', tip);
    b.onclick = (e) => { e.stopPropagation(); fn(); };
    act.append(b);
  }
  top.append(act);
  top.onclick = () => { if (a.classList.contains('done')) a.classList.toggle('open'); };
  const fold = h('div', 'fold'), inner = h('div'), body = h('div', 'body'), stage = h('div', 'stage');
  const ta = h('textarea'); ta.rows = 1; ta.placeholder = T.note; ta.value = S(it.id).note || '';
  const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  ta.oninput = () => { S(it.id).note = ta.value; grow(); paint(i); save(); tally(); };
  ta.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) { ta.blur(); a.classList.remove('noting'); a.focus(); } };
  body.append(stage, ta); inner.append(body); fold.append(inner);
  a.append(top, fold);
  a.onfocus = () => setCur(i);
  a.onclick = () => setCur(i);
  list.append(a);
  a._it = it; a._stage = stage; a._grow = grow;
  render(a, S(it.id).v && it.views.includes(S(it.id).v) ? S(it.id).v : it.views[0]);
  return a;
});

function render(a, v) {
  const it = a._it;
  if (v) { S(it.id).v = v; save(); }
  const view = it.views.length ? (it.views.includes(v) ? v : it.views[0]) : null;
  const el = it.kind === 'img' ? imgView(it, view, a) : it.kind === 'code' ? codeView(it, view) : textView(it, view);
  a._stage.replaceChildren(el);
  const seg = a.querySelector('.seg');
  if (seg) {
    const bs = [...seg.querySelectorAll('button')];
    if (!bs.some((b) => b.dataset.v === view)) { seg.remove(); return; }
    bs.forEach((b, k) => { const on = b.dataset.v === view; b.setAttribute('aria-pressed', on); if (on) seg.querySelector('.thumb').style.transform = 'translateX(' + k * 32 + 'px)'; });
  }
}

function paint(i) {
  const s = st[ITEMS[i].id] || {};
  const a = cards[i];
  a.classList.toggle('ok', s.d === 'ok'); a.classList.toggle('no', s.d === 'no');
  a.classList.toggle('done', !!s.d);
  if (!s.d) a.classList.remove('open');
  a.classList.toggle('has-note', !!(s.note && s.note.trim()));
}
function setCur(i) { cards[cur]?.classList.remove('cur'); cur = Math.max(0, Math.min(cards.length - 1, i)); cards[cur].classList.add('cur'); }
function go(i) { setCur(i); cards[cur].focus({ preventScroll: true }); cards[cur].scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
function decide(i, d) {
  const s = S(ITEMS[i].id);
  s.d = s.d === d ? undefined : d;
  cards[i].classList.remove('open');
  paint(i); save(); tally();
  if (s.d) { const next = ITEMS.findIndex((it, k) => k > i && !(st[it.id] || {}).d); const any = next >= 0 ? next : ITEMS.findIndex((it) => !(st[it.id] || {}).d); if (any >= 0) go(any); }
}
function note(i) { const a = cards[i]; a.classList.add('noting', 'open'); setCur(i); const ta = a.querySelector('textarea'); ta.focus(); a._grow(); }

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
  const N = ITEMS.length, left = N - ok - no;
  document.getElementById('tally').innerHTML = '<span class="t-ok"><b>' + ok + '</b> ✓</span><span class="t-no"><b>' + no + '</b> ✕</span>' + (left ? '<span>' + left + ' ' + T.left + '</span>' : '');
  document.getElementById('count').textContent = left ? (ok + no) + ' / ' + N : T.done;
  document.getElementById('pok').style.width = (ok / N * 100) + '%';
  document.getElementById('pno').style.width = (no / N * 100) + '%';
  document.getElementById('rest').style.display = left ? '' : 'none';
  document.getElementById('dock').classList.toggle('complete', !left);
}
document.getElementById('rest').onclick = () => { ITEMS.forEach((it, i) => { const s = S(it.id); if (!s.d) { s.d = 'ok'; paint(i); } }); save(); tally(); };
document.getElementById('copy').onclick = async (e) => {
  const txt = reply(); const b = e.currentTarget;
  try { await navigator.clipboard.writeText(txt); }
  catch { const ta = h('textarea'); ta.value = txt; ta.style.cssText = 'display:block;position:fixed;opacity:0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  b.textContent = T.copied; setTimeout(() => (b.textContent = T.copy), 1400);
};
zoom.onclick = () => zoom.classList.remove('on');
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { zoom.classList.remove('on'); return; }
  if (e.metaKey || e.ctrlKey || e.altKey || zoom.classList.contains('on')) return;
  const k = e.key.toLowerCase(), a = cards[cur];
  if (k === 'j' || k === 'arrowdown') { e.preventDefault(); go(cur + 1); }
  else if (k === 'k' || k === 'arrowup') { e.preventDefault(); go(cur - 1); }
  else if (k === 'a' || k === 'y') decide(cur, 'ok');
  else if (k === 'r' || k === 'x' || k === 'n') decide(cur, 'no');
  else if (k === 'u') { const s = st[ITEMS[cur].id]; if (s) { s.d = undefined; paint(cur); save(); tally(); } }
  else if (k === 'c') { e.preventDefault(); note(cur); }
  else if (k === 'enter' && a.classList.contains('done')) a.classList.toggle('open');
  else if (k === 'v') { const vs = a._it.views; if (vs.length > 1) { const now = S(a._it.id).v || vs[0]; render(a, vs[(vs.indexOf(now) + 1) % vs.length]); } }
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
  const side = (ops, keep) => ops.filter(([, op]) => op === '=' || op === keep).map(([s]) => s).join('');
  /* Word diff marks only what changed and both sides round-trip. */
  const ops = diff('Transforme sua marca hoje', 'Sua marca, hoje');
  check(ops.some(([s, op]) => op === '-' && /Transforme/.test(s)), 'removed word marked');
  check(!ops.some(([s, op]) => op !== '=' && /marca/.test(s)), 'kept word not marked');
  check(ops.some(([s, op]) => op === '+' && s.includes(',')), 'added comma marked');
  check(side(ops, '-') === 'Transforme sua marca hoje', 'before round-trips');
  check(side(ops, '+') === 'Sua marca, hoje', 'after round-trips');
  /* A struck phrase is one run, not word by word with live spaces between. */
  const ph = diff('com soluções inovadoras e transformadoras agora', 'pronta agora');
  check(ph.filter(([, op]) => op === '-').length === 1, 'removed phrase is one run');
  /* Line diff pairs a changed line and keeps the rest. */
  const rows = lineDiff('a {\n  transition: all;\n}', 'a {\n  transition: opacity;\n}');
  check(rows.length === 3 && rows[1].op === '~', 'changed line paired');
  check(rows[1].w.some(([s, op]) => op === '-' && s.includes('all')), 'word marked inside line');
  /* A page builds, kinds and views are guessed, a missing image warns instead of dying. */
  const dir = mkdtempSync(join(tmpdir(), 'revisa-'));
  writeFileSync(join(dir, 'a.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  const long = 'palavra '.repeat(40);
  const spec = { title: 'self-test', items: [
    { at: 'x.tsx:1', why: 'tic', before: 'Potencialize seu fluxo', after: 'Seu fluxo' },
    { why: 'code', before: 'a {\n  transition: all;\n}', after: 'a {\n  transition: opacity;\n}' },
    { why: 'shot', before: '', after: 'a.png' },
    { why: 'long', before: long, after: long + 'fim' },
  ] };
  const { html, count } = build(spec, { base: dir, outAbs: join(dir, 'out.html'), lang: 'en' });
  check(count === 4, 'four cards');
  check(html.includes('"kind":"code"'), 'code guessed');
  check(html.includes('"kind":"img"') && html.includes('a.png') && html.includes('"only":"added"'), 'image guessed, added');
  check(html.includes('"views":["uni","split"]'), 'short text opens inline');
  check(html.includes('"views":["split","uni"]'), 'long text opens side by side');
  const rw = build({ items: [{ why: 'rw', before: 'Somos uma agência apaixonada por design e inovação', after: 'Estúdio de branding em Curitiba desde 2019' }] }, { base: dir, outAbs: join(dir, 'r.html') }).html;
  check(rw.includes('"rewrite":true'), 'a rewrite is shown clean');
  const inj = build({ items: [{ why: '</script><b>', before: 'x', after: 'y' }] }, { base: dir, outAbs: join(dir, 'o.html') }).html;
  check(!inj.includes('</script><b>'), 'data cannot close the script tag');
  if (bad) { console.error(`revisa self-test: ${bad} failure(s)`); process.exit(1); }
  console.log('revisa self-test: ok');
}
