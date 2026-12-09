---
name: visant-editorial
description: 'Graphic, editorial and print/PDF design: menus, catalogs, lookbooks, sales PDFs, invitations and brand presentations. Adapts craft, typography, rhythm, and layout to each client and medium instead of applying SaaS UI rules. Use on "cardápio", "catálogo", "PDF", "editorial", "capa", "folheto", "menu", "lookbook", "apresentação", /visant-editorial.'
metadata:
  family: design
  routes: visant-design visant-killer
---

# Visant Editorial

Design direction for **graphic, editorial, and print/PDF pieces** (menus, catalogs, lookbooks, commercial PDFs, invitations, brand decks).

> **Core stance:** Nothing here is a rigid mandate. Analyze the client, the brand's material world, and the output medium first — then **suggest and adapt** only the levers that elevate the piece.

## Boundary with SaaS UI (`visant-killer` / `visant-design`)

SaaS UI detectors punish pill chips, display gradients, bleeding illustrations, and multi-font pairings because they create noise in product dashboards. In **editorial and graphic design**, those same devices are native craft when used with intention. Route graphic/editorial work here instead of forcing dashboard rules onto print or PDF layouts.

## 1. Rhythm & Paging

- **Watch for:** Squeezing every item into one dense frame just to minimize page count, shrinking product photos until they lose appetite or detail.
- **Consider suggesting:** Giving hero or distinct-role items (gifts, combos, flagship pieces) their own dedicated breathing page or spread, alternating dense grids (`2×3`) with full-bleed / hero pages so the PDF reads with editorial pacing.

## 2. Expressive Typography & Pairing

- **Watch for:** Using a single "safe" serif or sans-serif at similar weights across titles, subtitles, and body — the #1 tell of generic AI-generated layouts.
- **Consider suggesting:** Pairing contrasting shapes where it fits the brand (e.g., condensed display + humanist serif/script, or crisp geometric sans + editorial serif). Metallic/foil or subtle gradient treatments on a primary display title are valid when they match the brand's finish.

## 3. Multi-Page Continuity (System, Not Isolated Screens)

- **Watch for:** Cover, interior pages, and back cover looking like unrelated templates.
- **Consider suggesting:** Carrying one or two quiet graphic threads across pages — such as a consistent top trim/stripe, shared margin rhythm, or botanical/illustrative elements that echo from cover to footer.

## 4. Integrated Framing & Bleed

- **Watch for:** Symmetric, closed-box borders trapping every page or heavy strokes around photographs that already have strong natural framing.
- **Consider suggesting:** Letting illustrations, foliage, or textures bleed off edges and interact with the typography/cards, and letting photos fill their rounded frames cleanly without redundant outer borders.

## 5. Lightweight Data & Price Hierarchy

- **Watch for:** Heavy solid badge piles competing with photography, or floating unanchored prices that drift away from their item.
- **Consider suggesting:** Anchoring prices/variants next to the item using **lightweight 1px hairline chips** or clean tabular alignment over the card surface — enough structure to scan fast without stealing focus from the product.

## 6. Real Conversion on Cover & Back Cover

- **Watch for:** Decorative fake pills or filler taglines (*"Encomendas Abertas"*, *"Feito com carinho"*) with no actionable contact.
- **Consider suggesting:** Placing the real conversion channel (WhatsApp number, Instagram handle, QR code, or short ordering note) cleanly on the cover and/or back cover so the PDF actually converts when shared.

## Workflow

1. **Understand the brief & brand:** Audience, medium (WhatsApp PDF, print, social), real assets/photos, and tone.
2. **Propose 2–3 directions when exploring:** Varying structure, surface (light/dark/textured), and pacing — not just swapping colors.
3. **Build & visually inspect:** Check every page as a real viewer (legibility on mobile PDF, photo crop, breathing room, continuity across pages).
4. **Refine with the owner:** Adapt based on what feels authentic to the brand and client. Audit changes go to the owner as a review page, page renders as images: `node ../visant-killer/scripts/revisa.mjs review.json revisa.html` (✓ ✕ or a comment per change; apply only the ✓).

## Neighbors

- **[[visant-design]]**: app and SaaS screens; this skill is print, PDF and editorial pieces
- **[[visant-killer]]**: auditing an app screen; its `revisa.mjs` is the review page used above
