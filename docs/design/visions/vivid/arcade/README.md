# Arcade

Forge as a game cabinet: solid color blocks, 2px outlines and hard offset shadows that press in when clicked, with a dot-matrix scoreboard on top and the need-you lane as a queue of players waiting their turn. Color is everywhere, but state keeps its own form: a square with a pixel glyph, and decoration never takes that form.

Default theme: **light** (cream floor, cobalt sidebar, black top bar). Dark is equally built: same blocks, cream outlines, cobalt shadows (black ones vanished on the dark floor), a magenta shadow on the terminal.

## Palette

| Role | Light | Dark |
|---|---|---|
| Floor / card / well | `#F1EEE4` / `#FFFFFF` / `#E4E0D2` | `#16151D` / `#24222F` / `#0F0E14` |
| Ink / ink-3 | `#121117` / `#5C5967` | `#F5F1E6` / `#A39DB3` |
| Outline, shadow (`--line`, `--pop`) | `#121117`, `#121117` | `#F5F1E6`, `#3B32C9` |
| Sidebar block (`--rail`) | `#2B3BFF` | `#2633E8` |
| Top bar (`--bar`) | `#121117` | `#0B0A10` |
| Hot accent (`--accent`) | `#FF2D87` | `#FF2D87` |
| Types: feature, fix, review, loop, general | `#6F8DFF` `#B08CFF` `#3FD0E3` `#FF9BD0` `#FFFFFF` | `#6B8BFF` `#B79BFF` `#4FD9EA` `#FF9BD0` `#F5F1E6` |
| States: work, wait, perm, err, idle | `#22C55E` `#FFD23F` `#FF8A1F` `#FF4B3E` `#C9C5D1` | `#2EE06F` `#FFD43B` `#FF9A2E` `#FF5449` `#6A6579` |

The hue wheel is split: green, yellow, orange and red belong to state only. Decoration (types, projects, harnesses, sidebar, accent) lives in blue, violet, cyan and pink.

## Type

- **Archivo** (variable width): body at 100%, display at `font-stretch: 112%`, weight 750-800, for page titles, lane titles and the task title. Replaces Newsreader.
- **Doto** (dot-matrix): only digits that should feel like a scoreboard, at 17px and up: top bar counters, budget %, the lane's waiting count and slot numbers, detail figures. Small units next to them (`%`, `k`) are Archivo, since Doto's `%` reads as an `x` below 17px.
- **JetBrains Mono**: ages, git, ticket ids, keycaps, harness cartridges, terminal.

## Components

- **Shape and depth**: radii drop to 3-8px. Raised things (cards, start card, buttons, panels, figures) get `2px solid var(--line)` plus `4px 4px 0 var(--pop)`. On `:active` they move 3px and lose the shadow (`steps(2)`, 80ms), like a pressed key.
- **State block** (`.st`): a square with a 2px outline, filled with the state color, holding an 8x8 pixel glyph in ink: play (working, blinks between full and half), ring (waiting), diamond (permission), X with hatching (error, crash), dashed empty square (idle), bar (exited). The glyph is always drawn at a whole 1, 2 or 3px per cell so it stays crisp: 14px block with an 8px glyph in tabs, counters and the legend, 22px with 16px in rows (the row grid's first column is 22px), 28px with 24px on the detail.
- **Decoration forms**: type = rectangle tile with the word; project = round disc; harness = black "cartridge" with two letters (CC, CX, PI, OC) and a thin colored stripe. None of these is a square with a glyph.
- **Top bar**: black bar; sessions as outlined tabs (active one is cream with a magenta shadow); counters as LED wells with Doto digits; the budget pill is a ten-cell HP bar with the windows in a popover (pace mark in magenta).
- **Sidebar**: one cobalt block; the active page is a white block with a hard shadow; projects as discs; Light/Dark switch at the bottom. Icon rail below 1180px.
- **Lane**: dotted floor, the title carries the waiting count in an LED well, cards with a black slot holding the queue number (1, 2, 3...). The selected card lifts with a magenta shadow and its slot turns magenta. J/K move, Enter/R open, keycaps are chunky (4px bottom border).
- **Board**: start card as a big block tinted with the picked type's color (26% over the card), a blinking magenta caret and type keys: unpicked keys are cards with a 6px underline in their type color, the picked one is filled and lifted; today's rows in one outlined block, rows that need you get a yellow wash (14% over the card); done rows fold under D.
- **Detail**: state line as a small block, wide display title, figures in one outlined strip (segmented 20-cell context ring with the 80% cell in magenta, hatched deletions in the diff bar), terminal always a dark screen with a hard shadow, right panel as stacked blocks, Mark done as a full-width magenta button.
- **Motion**: stepped, never eased glows. Working glyph blinks, caret blinks, popover drops in 3 steps. Reduced motion turns all of it off.

## What stays

Information architecture, every token name, the 48-52px top bar, the 360px lane beside the board, row columns, keyboard model, the state set and its shapes, the 300px detail panel.

## Accessibility

- State never rests on color: each has its own glyph and the label word is always written (rows, lane, tabs via title). Error adds hatching, idle and exited are dashed.
- Text on a state fill or a decorative fill is always ink `#121117`: 5.3:1 on the hot accent, 5.7:1 on error red, 6.2:1 or more on every type tile. State color is never used as text color, except the LED digits on black (5.5:1 and up).
- Body text: ink-3 is 5.9:1 on the light floor and on the dark card; white on the cobalt rail is 6.6:1 (light) and 7.7:1 (dark).
- Focus is a 3px magenta outline, visible on cream, dark and cobalt.

## Implementation cost

Medium. `styles/theme.css` takes `tokens.css` as is (new tokens at the end of each block). `packages/ui/src/StateGlyph.tsx` becomes the square block with pixel glyphs. Then `TopBar.tsx` (LED counters, HP pill), `Sidebar.tsx` (rail block), `Lane.tsx` (slot, lift), `TaskCard.tsx` (tile, disc, cartridge, row grid), `StartCard.tsx`, `pages/TaskDetail.tsx` (figures strip, segmented ring, terminal frame), `config/types.ts` (TYPE_STYLES gets one `--type-*` token each, a `projectToken`), `ActionButton` in `packages/ui` (outline + press), and every `font: ... var(--serif)` call site (weight 400 to 750-800 with `font-stretch: 112%`). Load Archivo and Doto in `index.html`.
