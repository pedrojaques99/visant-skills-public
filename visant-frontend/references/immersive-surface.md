# Immersive surfaces (games, kiosks, brand experiences, configurators, installations)

Screens where the interface belongs to a world: a game HUD, a museum kiosk, a
car or sneaker configurator in 3D, a launch microsite built as a place, a
retail installation. The person is not processing a queue, they are inside
something. Classify **per region**, like any page: the HUD or the configurator's
controls are class **B — work** (the variable is play, or time to a choice), the
title screen, the reveal and the reward are `shine`, and a purchase or a save
that can be lost is class **C — trust**.

## The UI is an object of the world

Menus, meters, inventories and prompts are made of what the world is made of:
a dial on the dashboard, a ticket from the booth, a label on the crate, a
plate on the machine. A generic web panel floated over a 3D scene breaks the
place the rest of the work built.

- **Same materials, same light.** A panel in a world of wood and brass is wood
  and brass; in a clean product render it is the product's own matte surface.
  The finish follows the world ([brand-idiom §8](../../visant-design/references/brand-idiom.md#8-finish-and-material)).
- **Diegetic where it reads, overlay where it must.** Put information on the
  object when it can be read there (the ammo on the weapon, the price on the
  tag, the battery on the device); keep a flat overlay only for what needs to
  be read at a glance in every frame (health, a timer, the checkout total).
- **One home per control,** as on any work surface: the pause menu, the
  configurator's options and the kiosk's back button each live in one place.

## State by material and effect

Rarity, tier, locked, selected, damaged, sold out: say it with the object
(heavier, cracked, sealed, lit from inside, dimmed, pushed back), not with a
colored outline or a halo ([taste 13](../../visant-design/references/taste.md#13-state-lives-in-the-object-color-only-confirms)).
The change itself is the feedback: the chest opens, the part snaps on, the
counter ticks ([taste 17](../../visant-design/references/taste.md#17-show-the-change-dont-announce-it)).
Example: a game's reward chests were four recolors of one box with a glow per
tier; the approved version gave each tier its own material and lid, and color
only confirmed it. A configurator does the same with trims: the premium wheel
is a different object, not the base wheel with a gold ring.

## Juice, dosed

Shake, particles, flashes, slow motion and big sounds are the immersive
surface's brand moment: spend them where the person earns something (a level
cleared, the reveal, the finished configuration), and keep the repeated loop
quiet. Juice on every hit becomes the background, and the one moment that
matters has nothing left to stand on. Sound follows the same weights
([visant-motion §2b](../../visant-motion/SKILL.md#2b-sound-sfx-analog-clicks-only-where-the-person-acts)).
The payoff screen shows everything it gave ([taste 16](../../visant-design/references/taste.md#16-the-payoff-never-truncates)).

## Readability floor

The world's style never costs the read:

- **Type size by distance**, not by the web default: a TV across the room, a
  kiosk at arm's length, a phone in hand. Check at the real distance or its
  equivalent scale.
- **Contrast against the moving scene,** not the mockup's flat background:
  test over the brightest and busiest frame. Fix with position, a plate of the
  world's material, or size; not with a soft dark halo behind the letters
  ([catalog 69](../../visant-killer/references/slop-catalog.md#69-drop-shadow-on-type-over-video)).
- **Reduced motion and flashes:** shake, strobe and camera moves have an off
  switch; the moment still reads standing still.

## Input modes

Design for every way in the surface allows, and show the prompt for the one in
use: gamepad, keyboard and mouse, touch, a physical button on a kiosk.

- **Focus is visible and travels in a predictable grid** for pad and keyboard;
  every action reachable without a pointer.
- **Prompts swap with the last input used** (a button glyph after the pad, a
  key after the keyboard), never both at once.
- **Touch targets for the thumb or the standing visitor,** and a kiosk resets
  itself after idle, to its attract state.

## Neighbors

- [work-surface.md](work-surface.md): the chrome budget, which the HUD obeys
- [spatial-surface.md](spatial-surface.md): pan/zoom canvases and resize
  invalidation, which a 3D configurator also needs
- `visant-refine`: health bars, meters and gauges are drawn there; this page
  decides that they exist and that they look like the world
- `visant-motion`: the curve follows the medium (§1 rule 8) and the sound
  weights (§2b)
