# Spatial surfaces (canvas, maps, free-form editors)

Screens where content doesn't flow in a column: geographic maps, editing
canvases, infinite boards, any surface the user pans/zooms instead of
scrolling. Still class **B — work** (the variable is still throughput ×
decision quality), but the chrome doesn't live "above the first item", it
lives **over** the content.

## Full-bleed with floating docks

The canvas/map occupies 100% of the viewport. Menus, filters and telemetry
live in floating, translucent panels (glassmorphism: blur + subtle border +
semi-transparent background), never pushing the canvas into a fixed-column
grid — that would reintroduce exactly the problem this pattern exists to
avoid.

- **One dock per function**, not one per feature added. Same rule as "one
  stage, one home per control" in work-surface.md: more than one bar of
  general tools in the same corner needs a reason.
- Docks sit over the canvas with a deliberate z-index; they are not part of
  the canvas's own document flow, so they don't compete for space with its
  `flex`/`grid`.

## Sidedeck: an icon rail glued to the floating deck

When the controls of a full-bleed surface live in one floating deck, its
categories and sections become a column of icons **glued to the deck's left
edge**. The rail and the deck are one object, not two docks: they move, open
and fold together. Which tabs exist and how they are named is the
[mode rail](work-surface.md#mode-rail-one-tab-per-task) rule. This section
covers how the pair is built and how it behaves.

**Anatomy**

- **One surface.** The rail shares the deck's material (same blur, border and
  outer radius). A 1px divider separates them, never a gap. A rail floating
  apart from its deck is two docks pretending to be one.
- **Size.** Rail 40–48px wide, icon 16–20px inside a 32–36px target (44px on
  touch). The order follows frequency of use; settings and help sit at the
  bottom, set apart by space and not by a line.
- **Active state with two cues:** a filled tile plus an edge mark on the side
  that touches the deck, so the mark points at the content it opened. The
  highlight slides between icons (shared `layoutId`, duration and easing from
  the motion SSoT). It does not blink from one icon to the next.
- **The icon is named once, in the deck header.** The open section's name is the
  deck's title. Hover shows a tooltip on the **outer** side, never over the
  deck, with the section's shortcut. Use a tooltip group: the first tooltip
  waits about 300ms, and the next ones appear at once while the pointer runs
  down the rail.
- **Badge per section.** A dot on the icon means a value in that section
  differs from its default (it pairs with the
  [per-folder reset](../../visant-refine/references/control-panels.md#3-the-chrome-takes-the-shape-of-the-state))
  or that the section needs attention. It is never a counter that is always on.

**Behavior**

- **Clicking the active icon folds the deck down to the rail.** The canvas gets
  its room back, and the rail stays as the way back in. Clicking any icon
  reopens the deck on that section. Never close the whole thing to an `×`.
- **Constant width.** Every section opens at the same deck width. A deck that
  jumps 280 → 360 → 300 between tabs moves everything under the pointer.
  Animate with `transform` and opacity only (the refine-scan bans width
  animation).
- **Swap in place, keep the place.** The section content swaps without the deck
  closing, and each section remembers its scroll and its open folders.
- **The selection section follows the selection** (mode rail rule). The other
  sections stay where the person left them.
- **Keyboard:** `role="tablist"` with `aria-orientation="vertical"`, roving
  tabindex, arrows to move inside the rail, a shortcut per section (digits
  1–6 or a letter), and `Esc` to fold. Radix `Tabs` with
  `orientation="vertical"` already gives you this; do not write it by hand.
- **Docked to a side.** The deck can be dragged by the top of the rail and snaps
  to the left or right edge. The rail stays on the side that faces the center
  of the canvas, so the deck folds toward the edge of the screen.
- **Under ~640px** the same tabs become the bottom bar of a sheet. Same icons,
  same order, same shortcuts: one map, two layouts.

**Inside each section** the controls are dynamic, not a list of the same
row: [control panels](../../visant-refine/references/control-panels.md). That
means one control per shape of data, conditional controls that appear only
when they apply, scrub + typing + arrows on every number, and reset only when
something is dirty.

**Before building:** look for this pair in the registry (`visant-registry`) and
in the repo. If it is not there, compose it from Radix `Tabs` + `Tooltip` + the
repo's panel primitive. The custom part is the edge mark and the fold, nothing
else.

**Anti-patterns:** rail and deck as separate docks; an icon with no tooltip
and no name in the header; an accordion inside a section that repeats the
rail's categories ([tabs inside tabs](work-surface.md#navigation-depth-tabs-inside-tabs-are-a-map));
a rail that grows one icon per feature; a deck whose width changes between
sections.

## Clickable pins with state

Each pin summarizes its main datum right on the map — status, badge, note —
without requiring a click to learn the basics (the same "weight follows the
decision" logic from work-surface.md, applied to a point in space instead of
a table row).

Clicking the pin or the canvas point opens the **side panel**
(see [work-surface.md → Side panel (non-blocking inspector)](work-surface.md#side-panel-non-blocking-inspector)),
never a separate detail component — otherwise the product ends up with two
detail panels doing the same job, the
[two doors for the same gesture](../../visant-killer/references/slop-catalog.md#21-two-doors-for-the-same-gesture)
anti-pattern.

## Resize invalidation

Maps and canvases (Mapbox, Leaflet, Konva, Fabric, R3F) don't re-render on
their own when their container changes size — a grey or clipped band is left
until the next event fires. Always attach a `ResizeObserver` on the
container that calls the library's own invalidation method (`map.resize()`,
`stage.batchDraw()`, etc.) whenever the side panel opens/closes or the
window resizes. Specifically test the moment the side panel opens: it's the
most common width change and the easiest one to forget to test.

## Neighbors

- [work-surface.md](work-surface.md): general chrome budget and the side
  panel pins open
- `visant-motion`: the dock's enter/exit transition follows the same rules
  as any other overlay
- `visant-refine`: telemetry inside a dock (gauges, sparklines) is drawn
  there; this page only decides that it exists and where it lives
