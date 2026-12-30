# Life: clean is the floor, not the finish

Read this for every shine surface (landing, launch, brand page, first use). The house owner's review, 29/12/2026: *"the design always comes out clean but almost lifeless. The course page has life and personality, it isn't slop, it has soul without being generic. It doesn't have to be fully minimalist black on white, always the same, the way the house skills' rules demand."*

The bar is that page: [visant.club/ia-para-designers](https://visant.club/ia-para-designers). Open it before you start. It passes the anti-slop checks and nobody would call it minimal.

## Why cleaned pages die

Every rule against slop removes something, and none of them asks for anything back. Follow them all and you get the same page each time: near-black, one grey, one white pill, a big headline and an empty half screen. That sameness is a tell too. A page is not finished because the detector is quiet.

The rules about one accent, quiet neutrals and hiding belong to **work screens**, where people read data all day. On a shine surface the color, the picture and the movement *are* the content.

## What the bar does

| Move | On the course page | What it asks of yours |
|---|---|---|
| **The product opens the page, moving** | A showreel of real work fills most of the first fold; the headline sits beside it | The largest surface of the first fold is the thing itself, working. Never a headline alone in the dark |
| **Color has an owner** | Everything the brand says is near-black and its cyan, up to a whole wall of it at the end; the orange, the lime and the thermal purple stay inside the pieces shown | Spend the brand color as a surface, not as a dot. Any other hue lives inside a piece and stops at its edge |
| **Each item is a small demo** | A slider crossing between photo and halftone, letters bleeding ink as a control moves | A thumb shows its item doing its job, not an icon of it |
| **One object belongs to this product** | The course is a VHS tape. It turns, travels down the page and becomes the box at checkout | One object, invented for this product, that comes back with a new role |
| **The material is made, not bought** | Ink bleed, halftone and dither from the studio's own tools | Reach for the brand's own generators first ([tempero](../../visant-methodology/references/tempero.md)) |
| **The rhythm changes** | Media, list, cards, three lines of giant type alone, video, portraits, price | No two neighboring sections share a layout. At least one is only type or only image |
| **People are in it** | Faces, names, a room with books | A face, a hand or a signature, when real ones exist. Never invented |
| **The end is a finale** | Dithered light rises and the logo soaks in ink as you reach the bottom | The footer is a scene, not a row of links |

## From dead to alive, once

A page for a visual editor. The first version was correct and scored clean: big title, one pill, half a screen of black, and the demo hidden in the second fold. The owner called it lifeless. What changed, using only what the product already had:

- **The demo moved into the first fold**, as a table with three ugly pieces to fix (a class, a party, a pastel stand) instead of one.
- **Light tied to meaning.** A soft smoke behind the table rises, in the brand color, as the piece gets fixed. Undo, and it goes down. It is a brand effect that also tells you how far you got.
- **Each product gets its own material.** The dithered light belongs to the Club, so it did not travel. The editor is called Visant Midas (whatever the king touched changed) and got a printed word: it lands dry and white, cyan ink bleeds through it, and it bursts where the visitor touches. Name, symbol and material come from the same idea.
- **The brand color took whole surfaces:** the light, a frame, the finale. The first try painted them orange, lime and lilac, borrowed from the sample cards, and the owner called it *"a branding crime"*. Life never means a new brand color.
- **Text rows became three little scenes** that move: a locked block beside a selected one, a weight and a color changing, a card snapping back.
- **The phone got the same toy.** Where the editor cannot run, one button plays the fix step by step.

## Life or slop

| Slop | Life |
|---|---|
| The effect would fit any brand | It comes from this product's material or subject |
| It loops for its own sake | It answers something: the scroll, the pointer, the work being done |
| A new hue painted on the interface or the logo's light | The brand color in a bigger dose; other hues only inside the thing shown |
| One gradient behind everything | A different scene per section |
| You remove it and lose nothing | You remove it and lose the explanation, or the joke |

## Before you call it done

1. `node <skill-dir>/scripts/life.mjs <url>` lists, per fold, how much is empty, colored and moving. Two dead folds in a row, or a first fold above 85% empty, means go back. It sees pixels, not taste: a bad gradient passes too.
2. Name the object, the finale and one thing a visitor would tell a friend. A blank answer is the work left to do.
3. Put it beside the last page you made. Same black, same pill, same headline size? Then it is a template with new words.
4. Life costs battery and attention: effects start near the viewport and stop when still, `prefers-reduced-motion` gets the finished frame, and the text stays readable over all of it.
