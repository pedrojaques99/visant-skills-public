---
name: visant-killer
description: 'Single UI audit door: runs detectors as a hard gate, applies frontend/motion/refine judgment, ends with an adversarial interrogation and a score. Use on "looks AI-made", "this is slop", "too cluttered", "tá com cara de IA", "tá slop", "tá poluído", "audita essa tela", "mata essa tela", "nível vale do silício", auditing UI before a PR.'
metadata:
  family: design
---

# Visant Killer

**Tempero:** On shine regions and brand pieces, imagine a competitor's logo on the screen. If it still fits, flag that it may lack tempero. Work screens are exempt. Creative direction, with the dose for each piece: [tempero.md](../visant-methodology/references/tempero.md). Adversarial UI audit. The screen is the defendant, not the client. Two halves
that do not replace each other: the **gate** (deterministic scripts, binary:
AI tell, token, voice, **chrome noise**) and **judgment** (you, with the skills
loaded), because AI slop survives any linter: the problem is decision, not syntax.

> **Rule zero: ask before editing.** An audit changes no file until the user says so: the report comes first and ends with the question ("Corrijo estes N?"). "Corrige", "conserta" or "limpa" in the request already count as the answer, for confirmed defects only. What passes clean stays untouched, even if it sounds flat. Taste improvements go as a proposal table; the user picks line by line. With no user in the loop (CI, a scheduled run, a sub-agent), output the proposal table and stop. Never invent an approval.

> **A green gate is not a seen screen.** A frozen `AnimatePresence` in a lead
> form passed six gates. So `killer-scan` **refuses** "gate open" without the
> surface table and the record of having opened the screen.

> **The score is not the verdict, and cleaning is not the goal.** Removing used to always improve the score: a screen stripped of its cards scored zero and read as "too clean" (detectors count only what is left, so deleting always scores), and a first run wiped of its tells "lost its soul". Now a `shine` row needs its brand moment, a dead core costs 8, and `regressao` flags lost brand art. Compare before and after side by side and show the owner before shipping; `--report` asks for it in `## Before and after`.

Where each rule came from: [references/cases.md](references/cases.md), optional context, never required reading. **Boundary:** For graphic, editorial, or print/PDF pieces (menus, catalogs, lookbooks, brand decks), route to [visant-editorial](../visant-editorial/SKILL.md) instead of applying SaaS dashboard rules — hairline price chips, display gradients, and bleeding illustrations are native to that medium. **Stack.** The gate reads React JSX and plain HTML + CSS (each `.html` is a route; a linked stylesheet counts only where its rules reach the page, [how](references/gates.md#plain-html--css)). On Vue, Svelte or Astro it refuses (exit 2): audit by hand, plus the browser scans.

## Hard prohibitions (you break them while writing, not reviewing)

| Forbidden | Write | Why |
|---|---|---|
| arrow glyph as a UI control (`→`, `←`, `↑`, `↓` in a button, link or nav) and hand-drawn icon SVG | an icon from the icon library the repo already installs (any: lucide, Phosphor, Radix, Heroicons) | **LAW for UI controls.** The character arrow inherits font metrics, drifts off the baseline and has no controllable weight or size. A hand SVG is the same disease in more lines. Never strip a text arrow in prose or copy (`A → B` in a sentence is typography): the detector flags it too, so release it with a written exception. Brand art is not an icon: marks, mascots, illustrations and list thumbs in the brand idiom live in one shared module (`*Art`, `*Mark`) |
| hover that lifts or scales (`hover:scale-*`, `whileHover={{ scale }}`, `y<0`) | change color, shadow or border | home: [catalog 31](references/slop-catalog.md#31-the-card-that-jumps). Hover never moves the element. The detector is warn-only |
| hover that grows **over** neighboring text | reserve the lane permanently and grow inside it | hover reveals, hover does not run over things |
| `hover:bg-accent` **when `--accent` is emphasis** | `hover:bg-muted` or `hover:bg-primary` | emphasis turned into a mouse state. Check the token: in stock shadcn `--accent` is the neutral hover color, and there `hover:bg-accent` is right |
| `border-accent`, unless it is the selection state | `border-border` | same confusion: emphasis turned into chrome. Selection is color plus a second cue, never color alone (catalog 65) |
| `backdrop-blur` where nothing scrolls behind it | solid token background | blur is for a floating bar over scrolling content. On a flat background or with nothing behind it, it is decoration paid in frames |
| `white-space: nowrap` in an overlay without `max-width` | `max-width: calc(100% - 12px)` and let it wrap | inside an `overflow: hidden` parent the word gets CUT, and the cut only exists after the font loads: no linter sees it |
| a fixed highlight (`on: true`, `active: true`) in an item factory | the condition that decides (`on: q.live`) | a highlight that runs once per item lights up the whole list, and emphasis on everything is emphasis on nothing |
| two doors for the same kind of data on one screen | one per screen | home: [catalog 21](references/slop-catalog.md#21-two-doors-for-the-same-gesture) |
| the same gap inside a group and between groups (`space-y-4` on every level) | tight inside, open between: each level at least 2× the one inside it (8 / 16 / 32) | the eye groups by distance: when the label is as far from its value as from the next block, the screen reads wrong with every token right (catalog 6) |
| `transition-all` | `transition-colors` or an explicit list | animates what you did not ask for, layout included |
| a UI duration over 300ms (`duration-300`+ on an interactive element) | `DUR.base` / `DUR.slow` | one number, owned by `visant-motion` |
| raw hex, `rgb()`, `rgba()` | a token from the repo's own layer | read how it stores values first: loose channels need `hsl(var(--x))`, a full color (oklch in current shadcn) is `var(--x)` |
| component demo with a fake frame, "hover me" caption, stacked variations | the piece large and centered, **one at a time**, a quiet selector | catalog 35-38: in the tile the piece disappears behind the explanation |
| the pretty state (glow, tilt, open menu) only on hover | born in its best state; hover intensifies | it does not exist on touch, in the tile or in a screenshot (catalog 37) |
| clickable button/card without `cursor: pointer`; drag without `grab` | a rule in the shell (`:is(button,[role=button],a[href])`) | Tailwind v4 preflight resets the cursor (catalog 46) |
| client copy in a library piece | generic text, spoken pt-BR | the library sells to every client (catalog 42) |

Exceptions exist (route transition, marketing piece, `#fff`/`#000` as a WCAG contrast reference, blur in a `Dialog`, scrim over a photo). An exception goes
**with a written reason on the line**, in the scanner format
([references/gates.md](references/gates.md#written-exception-one-contract-every-scanner)),
never with a mute `audit-ignore`.

Scripts (`<skill-dir>` is the folder holding this file; replace it with the real path):

```bash
K=<skill-dir>/scripts/killer-scan.mjs
R=<skill-dir>/../visant-refine/scripts/refine-scan.mjs
D=<skill-dir>/scripts/dist-scan.mjs
C=<skill-dir>/../visant-copy/scripts/copy-lint.mjs
T=<skill-dir>/scripts/corta-scan.js; E=${T%corta-scan.js}ritmo-scan.js  # IN THE BROWSER (Step 5): clipping; spacing
V=<skill-dir>/scripts/verify-screens.mjs  # opens the app logged in (Step 5)
S=<skill-dir>/scripts/tela-scan.js; G=<skill-dir>/scripts/regressao.mjs  # what the screen lost (brand art too); before vs after
W=<skill-dir>/scripts/stroke-scan.mjs  # strokes over 1px in CSS, style objects and Tailwind
# grafo.mjs is a library (import graph for --roots and repeated-door), not a CLI
```

## Step 0: Root first (large target)

Dozens of files: `node $K --roots <target>` first ([how](references/gates.md#how---roots-ranks)). One wrong
container makes hundreds of leaves; primitives and the shell before any page, then `--all`.

## Step 1: Classify the target (never skip)

The tier decides how much interrogation the target deserves; a wrong tier
wastes context, or audits what pays the bills too shallowly.

| Tier | The target is | Signals | Interrogation |
|---|---|---|---|
| **T1 Leaf** | one component, one card, one list row | 1 to 3 files, no route of its own, does not write to the database | 5 questions |
| **T2 Route** | a whole screen | has `page.tsx`, has states (loading, empty, error), has keyboard | 12 questions |
| **T3 Core** | a flow that moves money, identity, or several routes | database writes, billing, permissions, onboarding, sales pipeline | 20 questions plus positioning |

Mixed target: classify **by region**, not folder (a billing row inside a
listing screen is T3 inside a T2).

**Complaint only about excess** ("too much text", "cluttered", "template look",
"tá poluído", "muita label"): go straight to
[declutter.md](references/declutter.md), the path that needs nothing of the
house (any repo, any language, no linter).

## Step 2: Gate (runs before reading the code)

**Report first, detector second** (an exit code feels like completion, and agents stop there):

```bash
node $K --init-report AUDIT.md <target>    # skeleton, one row per route (Shell hint to confirm)
# fill the table BEFORE fixing anything
node $K --report AUDIT.md <target>
```

Without a complete `--report` it prints **GATE INCOMPLETE** and exits 1
([details](references/gates.md#what---init-report-writes)). Two required columns:

- **surface**: A acquisition (not yet a customer), B work (uses it every day),
  C trust (money, permission, destructive action). A instincts on a B screen is
  the most expensive frontend mistake.
- **business variable**: what this element moves. Dash, "TBD" or empty is
  rejected: filling it with nothing is skipping the step.
- **craft** and **brand moment**: where to spend (shine / alive / sober). A
  `shine` row with no brand moment is rejected the same way
  ([brand-idiom](../visant-design/references/brand-idiom.md)).

The `## Screen seen` section (exact heading; `## Tela vista` also parses) is the
other half: one row per screen **opened**, with route, width, data state and
what happened. Read [environment.md](references/environment.md) first: the dev server lies.

`killer-scan` runs four detectors, prints one scoreboard and ends with a
`gates: N/4 ran [...]` line naming anything skipped: **impeccable** (AI tells);
**token** (the repo's `audit:design`-like gate, else a labeled built-in FALLBACK
for raw hex/rgb/hsl and palette classes, aware of the repo's token layer); **copy** (voice, only on
strings that reach the eye: JSX text, `label`, `title`, `placeholder`,
`aria-label`, `alt`); **chrome noise** (`noise-scan`: each line defensible, the
sum unreadable). Details and the 25 noise rules: [gates.md](references/gates.md).

**Discover the target repo's gates.** The four detectors are the floor: run the repo's
lint/audit/design/token/ui/theme/i18n scripts too, and record what ran and what was
skipped, and why ([commands](references/gates.md#discover-the-target-repos-gates)).

Side gates: `node $W <target>` always (warn-only: 1px chrome, selection by color plus a second cue, focus 2px on `:focus-visible`);
`node $R <target>` when there is a chart, gauge or animation;
`node $D <app-root>` on surface A, **before** polish, because a page that shares
without a card or converts without an event is not fixable by tokens and no UI
detector lights up ([distribution.md](references/distribution.md)).

**A failed gate is a defect, not a taste call, after confirming each finding at
`file:line`** (legacy code is noisy; fixing unread lines writes bugs). It goes on
the fix list in the report, and rule zero decides when it enters the file.

- A confirmed false positive has ONE right fix: **repair the rule and lock the
  case in the fixture**, never an `audit-ignore` in the file (it hides the next one).
- **Written exception:** `EXCEPTION to <scanner>/<rule>: reason` (or `EXCEÇÃO
  ao`) on the line or up to 8 above; mute allowlists are forbidden
  ([contract](references/gates.md#written-exception-one-contract-every-scanner)).
- **CI ratchet:** re-record a baseline only when the total dropped, never to
  absorb a rise, always over the whole app ([gates.md](references/gates.md#ci-ratchet)).
- **Rule before finding:** many findings, almost none real, means the defect is
  in the RULE. Group by folder, read the rule's intent, scope it with a **reason
  written inside the rule**, then fix what is left
  ([false-positives.md](references/false-positives.md)).

## Step 3: Judgment (load by tier, not everything always)

Skill memory is not the skill; load by tier, and report what was **not** loaded.

| Tier | Load | Do not load |
|---|---|---|
| **T1 leaf** | nothing beyond this skill | the four. The prohibitions table and the `slop-catalog` are enough for a card |
| **T2 route** | `visant-frontend` + `visant-motion` | `revenue-centric-design`, unless the route sells something |
| **T3 core** | all four | none |

**Lean T3** (tight context): only each SKILL.md; a reference only **for a finding**.
Order: **`visant-frontend`** (the *cut test* and its mirror, the *keep test*), then
**`visant-motion`** (easing/duration SSoT and feel gotchas), **`visant-copy`**
(voice; the gate caught syntax), **`revenue-centric-design`** (only as Step 4
ammunition).

Read [slop-catalog.md](references/slop-catalog.md) before judging (slop that
passes every linter: symptom, cause, fix). **Several agents at once:** exclusive file ownership, i18n by fragment merged
once, measure after edits stop, then one fresh review of the whole diff for the seams ([multi-agent.md](references/multi-agent.md)).

## Step 4: Devil's advocate

The goal is the **concept** change that makes half the pixel work unnecessary.
Question bank per tier: [devils-advocate.md](references/devils-advocate.md).

- Pick the tier's questions, no more (extra on T1 is philosophy about a card).
  The **fixed block F1 to F7** runs on every tier: reuse, design-system
  consistency, measured responsiveness and performance, progressive flow for the
  ICP, what to hide or iconize, what is missing for Silicon Valley level, and
  the swap test (with a competitor's logo, could this screen be theirs?).
- **Answer it yourself first**, with `file:line`. A question handed back with no
  attempt is laziness dressed as rigor. Only what **changes what gets built** and
  the code cannot answer goes to the user, with your recommendation first.
- Name the `revenue-centric-design` mechanism when there is one (attention
  hierarchy, Swiss Knife Index, optimal play, default as decision, promise the
  size of the proof). Naming the lever is the value.
- One question that kills the screen beats twelve token fixes. If the honest
  answer is "this screen should not exist", write that.
- **T2 and T3 get a reviewer who cannot read your defense:** a fresh agent with the
  frames and the owner's decisions as quoted, never your plan or reasons ([how](references/devils-advocate.md#fresh-reviewer)).

## Step 5: Verification (what compiles is not what someone saw)

**First, open the screen** (it fills `## Screen seen`). App behind login: `node $V` from the target repo (overflow, cut text, raw i18n
keys, console, `/api` 4xx/5xx, empty screen, theme; paid routes locked). Published URL: `corta-url.mjs <base> route`.
By hand: `$T`/`$E` in the console. Flags: [verification.md](references/verification.md). Before measuring, the four
signals in [environment.md](references/environment.md): route warmed up, hydration confirmed by a DOM mark (not
`readyState`), real data including the worst record, node count matching the page opened by hand.

Then, and only then (whatever did not run goes in the report). While iterating, run only the affected tests and the screen that changed; the full suite and every screen run once, before the commit:

| Check | How |
|---|---|
| types and lint | `npx tsc --noEmit` and the repo's lint. **Never `next build` with dev running** (it breaks `.next`) |
| horizontal overflow | `$V` (`estouro` column): `scrollWidth - clientWidth` **of the document** at 390px, re-measured after each fix. Not on an element: a decorative blob under `overflow-hidden` once became 64px of overflow that did not exist |
| **cut text and stacked overlay** | `$V` (`corta` column) or `$T` in the console: a word eaten by a clipping parent, an overlay covering another in the same corner, a piece that left its box |
| **spacing that lies** | `$V` (`spacing` column), `corta-url.mjs`, or `$E` in the console (`ritmo()`): more space inside a group than between groups, three levels with the same gap, one sibling drifting a few px. Off-scale values (15px, `p-[13px]`) are the repo's scale linter, not this ([gates.md](references/gates.md#spacing-two-layers)) |
| **what it lost** | `$V` or `corta-url.mjs` (`screen`, `axe`), or `$S` in the console (`tela()`). Before editing: `node $G snap <url> --out antes.json`; after: `diff`, or `node $G git <ref> <paths>`. Rules and calibration: [verification.md](references/verification.md#tela-scanjs-what-the-screen-lost) |
| distribution | does the page exist outside itself? `title`, `description`, share card, conversion event, `sitemap`, `robots` ([distribution.md](references/distribution.md)) |
| real data | the screen with the best record and the worst; empty hides every overflow |
| light theme | `$V --theme both`. A dark-first app breaks in light where nobody looks |
| signed out, sister tools | `$V --login none` on every route a visitor can reach (footer, header and gated actions change; the default run is logged in). Frames of tools doing the same job, side by side: the same control elsewhere or renamed ([catalog 21](references/slop-catalog.md#21-two-doors-for-the-same-gesture)) |
| **real gesture** | a custom drag on a real iPhone. Chromium with touch emulation stays green while it breaks ([recipe](../visant-frontend/references/stack-tailwind-react.md#a-touch-gesture-that-holds)) |
| backend failure | run with the backend down: a failed fetch must not paint "0" ([Q11 and Q12](references/devils-advocate.md#3-data-truth)) |
| keyboard | `focus-visible` reaches everything hover reveals |
| feel | DevTools, Animations, 25% speed |

## Step 6: Report

The same `AUDIT.md`, now with findings and score first, never just chat text
([scorecard.md](references/scorecard.md)). `## Not checked` is required: widths, states and data you did not see, a custom gesture that never ran on a real iPhone, or "nothing" with the screens that prove it. A score is not a compliment: 100 on
the gate with a T3 and no positioning interrogation is an incomplete audit, and
the report says so.

**End by asking, on a page.** Every confirmed defect and every proposal becomes one item in `review.json` (`at` file:line, `why` in one line, `before`, `after`: text, code or a screenshot path), then `node <skill-dir>/scripts/revisa.mjs review.json revisa.html`: before beside after, changed words marked, ✓ ✕ or a comment per card, and one button that copies the owner's reply (`✓ 1 3  ✕ 2`). In chat: the path and one question, no table of labels. Apply only the ✓ rows. Without anyone to answer (CI, a scheduled run), stop at the report and the page.

## Do not

- Edit a file during an audit before the user answers. An obvious defect is not an answer.
- Declare a high score without running the script, or a "full pass" with the
  surface table blank. The score comes from the process, not the vibe.
- Create a new design-system component without explicit permission. Reuse and parametrize; if a piece is missing, look first in the [Visant library](https://ui.visantlabs.com) (index at `/llms.txt`, sheet at `/r/<name>.md`), then the official shadcn primitive. Both install via `npx shadcn@latest add @visant/<name>` (registry `"@visant": "https://ui.visantlabs.com/r/{name}.json"` in `components.json`); say so before.
- Fix leaves before roots (Step 0, `--roots`).
- Open a route that spends credits on load without the `verify-screens` lock.
- Refactor on top of a reported defect without confirming it in the code.
  Diagnosis is `file:line`, not opinion.
- Declare done without having opened the screen: the line this whole skill
  exists to defend.
- Clear a finding by hiding what it points at. The cause goes, not the symptom.
- Re-run a green gate on an unchanged screen. Stop and get the fresh reviewer.
- Apply it to a gambling, casino or betting product. Refuse and explain: it is a
  reuse condition of `revenue-centric-design`, not taste.

Credits and lineage: [references/credits.md](references/credits.md).

## Neighbors

- **Feedback**: when the work is delivered, ask once per session, in one line, what helped and what was missing; it goes to https://ui.visantlabs.com/skills#feedback
- **[[visant-design]]**: the door when the ask is not yet an audit; **[[visant-editorial]]** for print and PDF pieces, where SaaS UI rules do not apply
- **[[visant-frontend]]**: decide what the screen should be; this skill judges what it is
- **[[visant-motion]]**: how to fix what moves badly
- **[[visant-refine]]**: how to fix a chart or panel
- **[[visant-copy]]**: rewrite the words; this skill only flags them
- **[[visant-preflight]]**: the entry gate; this is the exit gate
- **[[visant-new-site]]** (Visant internal): the client site flow, which ends here
- **[[visant-registry]]** (Visant internal): where a missing piece comes from; publicly, [ui.visantlabs.com](https://ui.visantlabs.com/llms.txt)
