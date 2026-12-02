# Aurora+

Aurora stays the protagonist: the deep indigo night base, glass sidebar, top bar and lane, identity hues for project, type and harness, loud state colors with one shape per state, and Bricolage Grotesque with Onest. Aurora's weak spot was that color lived only in small marks (tiles, bars, pills), so it read tidy rather than fun. Aurora+ grafts seven ideas from Mercado and Arcade, redrawn in Aurora's palette and glass, to add color mass and a little play without losing density.

## Grafted from Mercado

1. **Type blocks.** Each row opens with a full-height block in its type color, icon over word (Feature, Fix, Review, Loop, General), in place of the 22 px letter tile. This is now the list's main color mass. Rows stay two lines and 56 px, but become separate glass strips with 6 px between them so the blocks read as tiles. Idle and exited rows get a quiet block (15 % tint, colored word), so live work stays brightest.
2. **Tinted start card.** The card takes the picked type's hue: a soft wash from the top left, a 1 px luminous top edge and a colored ring. The picked chip fills with its color; the others are tints with an icon. Picking a type retints the card.
3. **State stickers.** Lane cards (and the task detail header) carry a solid state tag, tilted 2°, with the glyph in the tag's ink and the words ("Needs approval"). This replaces the plain colored state line.
4. **Micro-interactions.** Rows lift 2 px and cards lift 3 px on hover, both with an overshoot curve (`--bounce`). The type icon hops on row and chip hover, and the sticker tilts a little more on hover.

## Grafted from Arcade

5. **Scoreboard top bar.** The need, working and idle counts sit in recessed wells with Doto dot-matrix digits in their state hue, each beside its glyph. The budget is ten cells plus "62%" in one well, with the window ("5 h") outside it.
6. **Lane queue.** Each lane card has a numbered slot (1, 2, 3) in an LED well. The selected card's digit lights in its state hue. The lane count uses the same LED style.
7. **Key-press primary buttons.** A 2 px solid bottom edge in a darker blue (`--blue-edge`), which goes away on `:active` while the button moves down 2 px.

## Changed from the plan, and why

- **Loop moved from cyan to sky (#52BFEF on Night).** At block size, cyan sat too close to the working mint. On Day, Fix moved from olive to a bright lime with dark text (#B5D334), because olive next to the deep working green read as state. Day's Loop is also a bright cyan with dark text, so Day gets lively blocks too.
- **State now outlines a row.** The old 3 px left rule clashed with the type block, so a row that needs you gets a 1.5 px ring plus a tint in its state hue. The rule is simple: type fills, state outlines.
- **The detail header uses the sticker too**, so the two screens speak the same state language.
- **LED wells stay dark on Day**, inverted like Aurora's old ink count block. The digits use the bright state set there.
- **Fix to Aurora:** on Day, `--lit: none` silently voided every shadow list it was part of, so cards had no ring at all. It is now `0 0 0 transparent`.

## Left out on purpose

Papel picado, thick black outlines and hard offset shadows, Arcade's cobalt sidebar, any change to harness colors, and Mercado's cream base. Doto is used only for digits 17 px and up (counters 20, slots 22, lane count 28). It never appears in text.

## Accessibility

- State is never color alone. Every state keeps its own glyph (solid, ring, diamond, cross, hollow, exit) and its words, in the sticker, the row and the detail header. Type blocks always carry an icon and a word, and no type fill uses a state hue.
- Contrast, checked: text on type fills is 8.0:1 or better on Night and 6.0:1 on Day. A quiet block's word on its tint is 5.3:1 (Night) and 4.9:1 (Day) or better. Sticker text is 6.8:1 (Night) and 5.8:1 (Day) or better. LED digits on their wells are 6.7:1 or better. Aurora's body text values are unchanged.
- `prefers-reduced-motion` turns off the lifts, the hop, the sticker wiggle, the key travel and the aurora drift. The static 2° sticker tilt stays.

## Implementation cost (medium, about one day on top of Aurora)

- `styles/theme.css`: Aurora's tokens plus the Aurora+ group in `tokens.css`; `.tblk`, `.tchip`, `.sticker`, `.led` and the key-press `.btn.primary`; the `hop` keyframes; the reduced-motion overrides. `index.html` adds the Doto font.
- `config/types.ts`: `TYPE_STYLES` gets fill, on and ink per type and an icon per type. TypeTile becomes the block.
- `components/TaskCard.tsx`: block column, ring for need rows, rows as separate strips. `components/StartCard.tsx`: `--t` from the picked type, filled chips.
- `components/Lane.tsx`: slot and sticker. `components/TopBar.tsx`: LED wells for the counters and budget. `pages/TaskDetail.tsx`: sticker and type chip.

## Mockup

`index.html#detail`, `#light` and `#detail-light` open a screen and theme directly. In the start card, click a type to retint it. The switcher at the bottom right is mockup-only.
