# Mercado

Forge as a sunny Latin American market stall: cream paper, fruit-colored blocks, chunky rounded shapes and a strip of papel picado under the top bar. Fruit colors mark *things* (task types, projects, harnesses); status keeps its own shapes, words and outlined stickers, so the color never has to explain itself.

Default theme: **light (Day)**. Dark (Night) is the same stall under string lights: cocoa browns, not grey.

## Palette

| Role | Day | Night |
|---|---|---|
| Base / lane / card | `#FFF4E2` / `#FBEBD3` / `#FFFDF8` | `#1C120D` / `#22160F` / `#2B1C14` |
| Ink / ink-2 / ink-3 | `#2A1A12` / `#6B4F3F` / `#7E604E` | `#FCEFD9` / `#D9BFA3` / `#A88B72` |
| Mango, papaya, guava | `#FFB01F` `#FF7043` `#F0507E` | `#FFB938` `#FF8A5C` `#FF7AA2` |
| Jungle, cobalt, jacaranda | `#1E9E6A` `#2E5BDB` `#7A48E0` | `#4CC98A` `#6E8FFF` `#B18CFF` |
| Agave, lulo, coco | `#3CC7BE` `#9BC53D` `#EBD6B6` | `#3FD1C6` `#B6DB5A` `#C9A97F` |
| State: work, wait, perm, err | `#11773F` `#8F5C00` `#B5440F` `#BA2430` | `#5FD08F` `#F2B63C` `#FF8A4C` `#FF6B6B` |
| Terminal (both themes) | chalkboard `#23170F` | `#150D09` |

Types: feature = mango, fix = cobalt, review = jacaranda, loop = agave, general = coco. Projects cycle papaya, guava, jungle, lulo. Harnesses keep their own hues as monogram stamps (CC, CX, PI, OC); the monogram ink is per harness (`--h-on-*`: cocoa on Claude and OpenCode, white on Codex and Pi, all at least 4.6:1), and Codex is darkened to `#0E7A57` in Day for that.

## Type

- **Fredoka** (variable, wght 400 to 700) for display: page titles, lane count, card titles, type labels. It takes the `--serif` slot that Newsreader holds today.
- **Figtree** for UI text. **JetBrains Mono** for tickets, ages, paths and the terminal.

## What changes

- **Shape:** radii grow (8/12/16/22/28). Rows become separate 58 px cards, each with a full-height **type block** on the left: a color block with an icon and a word. Pills and stamps are rounded rectangles.
- **Papel picado:** a 22 px strip of fruit pennants hangs from a cocoa string under the top bar (a mango string at night) and overlaps the top of the page, which is padded for it. It sways slowly.
- **Rows:** the title gets the room; the ticket moves to the meta line (`project · TICKET · age`), and the harness shows as its monogram stamp only (the name stays for screen readers and in the lane and detail).
- **Depth:** a hard 2 to 5 px bottom edge stands in for blur shadows, like cut paper or a sticker. Primary buttons are cocoa with a hard edge and press down when clicked. Most cards have no blur at all.
- **Color rule:** *upright rounded squares are things, round/diamond/cross glyphs are status.* Type, project and harness color sit only in squares and blocks. State color appears only in a state glyph, an outlined state pill, the tilted sticker tag on lane cards and the outline of a row that needs you. State is never a fill behind running text.
- **Lane:** the count sits in a tilted cocoa tile. Each card wears a tilted state sticker (solid state color, white text, glyph). The selected card gets a 2 px ink outline and a hard edge.
- **Start card:** a mango block with a slowly turning sun. Type chips fill with their type color once chosen.
- **Motion** (`--bounce` = `cubic-bezier(.34,1.56,.64,1)`): rows and cards lift 2 px, the type icon hops on hover, stickers wiggle, the + button turns, the bunting sways, working dots bob. All of it is off under `prefers-reduced-motion`.
- **Terminal:** a dark chalkboard in both themes, with string-light dots in the frame.

## What stays

The information architecture, every label and verb, the `--state-*` names and their glyph shapes (solid, ring, diamond, cross, dashed hollow), plus a new exited glyph (a circle with a bar; error color when the code is not 0), the J/K/Enter/R keys, the done fold, the budget pill's ten cells with a pace mark, and the context ring (`--run`, now cobalt).

## Accessibility

- State never relies on color: each of the six states has its own glyph shape (working solid and bobbing, waiting ring, permission diamond, error cross, exited circle with a bar, idle dashed hollow) and a word ("Needs approval", "Waiting for you", "Error", "Exited, code 1"), and attention rows get an outline as well as a color.
- Measured contrast: state text is at least 4.7:1 on cards and on the lane in Day and at least 5.9:1 in Night. White on state stickers is at least 5.0:1. Ink-3 is 4.9:1 on the lane. Type block labels are 5.5 to 11.8:1 (white on cobalt and jacaranda, cocoa on the rest).
- The focus ring is a 3 px cobalt outline, and nothing else in the UI is drawn as a cobalt outline.
- `--ink-4` is for disabled and empty values only, never text.

## Implementation cost (medium)

- `styles/theme.css`: paste `tokens.css`, add `--bounce` motion, the bunting, `.task-row` as cards and the new radii. Swap the font import in `index.html` (Fredoka, Figtree).
- `config/types.ts`: `TYPE_STYLES` gets per-type tokens (`--type-*`, `--type-*-on`). Forge has one `task` type today, so `fix` needs a source signal (a ticket label or the branch prefix), or Dev renders as feature.
- `components/TaskCard.tsx` (type block, outlined state pill, meta line with project mark and harness stamp), `Lane.tsx` (sticker tag, count tile), `StartCard.tsx` (mango block, colored type chips), `TopBar.tsx` (bunting, outlined need-you counter), `Sidebar.tsx` (project marks), `pages/TaskDetail.tsx` (type tile beside the title, figure cards, chalkboard terminal frame).
- `@forge-dev/ui` `StateGlyph`: the hollow becomes dashed, working bobs instead of breathing, and exited gets its own glyph instead of sharing idle's.
- New: a small project-color helper (index to `--project-n`) and harness monograms.

## Limitations

- Forge has one `task` type today, so splitting it into feature and fix needs a source signal (a ticket label or the branch prefix). Without one, Dev renders as feature.
- The chalkboard terminal changes the light theme's terminal (`--term`) from light to dark.
- The diff figures still use green and pink for added and removed lines, close to the working and error colors; the +/− signs carry the meaning.
- The mockup's own view and theme switch floats bottom-right; the board has bottom padding so the last row can scroll clear of it.
