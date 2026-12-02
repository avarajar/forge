# Aurora

Forge as a cockpit at night: a deep indigo base where color comes back as identity, with each project, task type and harness getting its own hue. State keeps a reserved set of solid signal colors and its own shapes, so the extra color never competes with "this session needs you".

## Palette (dark is the default)

| Role | Dark | Light |
|---|---|---|
| bg / bg-2 / card / card-2 | #0B0D22 / #0F1230 / #161A3D / #1C2049 | #F3F4FB / #ECEEF8 / #FFFFFF / #F7F8FD |
| ink / ink-2 / ink-3 | #EEF0FF / #B7BCE6 / #8C92C6 | #14163A / #454A7A / #5A5F92 |
| accent (`--blue`, primary buttons) | #86A4FF on #0B0D22 text | #3557D6, white text |
| state: working / waiting / permission / error | #4FE0A0 / #FFC75F / #FF8A4C / #FF6680 | #0B744A / #8C5B00 / #AE440C / #C01F43 |
| identity hues: azure, lime, orchid, cyan, sky, iris, slate | #86A4FF #C6E465 #E585EC #47D3E3 #6DB9FF #AD95FF #A9AFD6 | #3557D6 #4F6B00 #9B2EA6 #006E7F #1765C2 #5B3FD6 #5A5F8C |
| harness: Claude Code, Codex, Pi, OpenCode | #E9997A #3ED0A8 #7FA8FF #EDBE57 | #A04B2A #0A7058 #2858B8 #7F5600 |

## Type

- Display: **Bricolage Grotesque** 600/700 for the lane count, card and page titles, figures. It takes the `--serif` slot, so every title changes at once.
- UI: **Onest** 400/500/600. Mono: **JetBrains Mono** (unchanged).

## What changes

- **One shape per meaning.** A round glyph is state (solid working, ring waiting, diamond permission, cross error, hollow idle, hollow with a stop bar exited). A 3 px vertical bar is a project. A 22 px rounded square with a letter is a task type: Feature F azure, Fix X lime, Review R orchid, Loop L cyan, General G slate. A pill is a harness. Identity color never appears as a round dot.
- **Identity is quiet, state is loud.** Project and harness colors appear as small bars and 13 % tints. Only state gets solid color on text, the lane card edge, the row tint and the left rule.
- **Depth.** Sidebar, top bar and lane are translucent glass over the indigo base. Cards carry a 1 px inner top light. Radii go up (14/18/24).
- **Light, used in a few places only.** One slow aurora drift (60 s, cyan, iris, orchid, up to 36 % alpha, blurred) behind the lane header. The selected lane card gets an underlight in its own state hue. The task detail header gets a faint wash in the project's hue, and its context ring draws in that hue until it turns warm.
- **Lane.** The count sits in an inverted ink block ("3 need you"). Cards show the actual ask: the command waiting for approval, the agent's question, or the failing test.
- **Start card.** The type picker becomes colored tiles, the project picker shows its bar, Start moves into the field. Under 1280 px only the selected type keeps its label, so the row stays on one line.
- **Rows.** Two lines, 56 px: title and harness pill on top, ticket id and git status in Mono below, so titles stop truncating at 1440 px.
- **Icon rail (under 1280 px).** Project bars carry the project's initial so they still read as projects.
- **Diffs** are drawn in ink (+ bright, − dim), not green and red, so green always means working.
- **Motion.** Rows and cards rise in at 0.5 s with `--ease`, the working glyph breathes, the aurora drifts. Everything stops under reduced motion.

## What stays

The same information architecture and copy, the same keyboard model (J/K/↵/R, D, ⌘K, ⌘1–5), the budget pill's ten cells and warm tones, and Mono for ids, branches and figures. All existing token names are kept.

## Accessibility

- State never relies on hue: each state has its own glyph shape and always comes with a label word ("Needs approval", "Waiting for you"). Identity marks use shapes no state uses.
- Contrast, checked: ink-3 is 5.2:1 or better on every dark surface and 4.9:1 or better on every light surface (well included). State inks are 5.5:1 or better on dark and 4.6:1 or better on light. Text on the accent: 8.0:1 dark, 6.0:1 light. Text on tiles is `--on-tile`: dark on the vivid hues, white on the light-theme hues.
- The aurora is decorative (`aria-hidden`), sits at 36 % alpha or less behind the heading, and is masked out before the cards.

## Implementation cost (medium)

- `styles/theme.css`: paste `tokens.css`, add the `.g`/`.pbar`/`.tile`/`.hchip` primitives, the aurora layer and the font import (`index.html`).
- `config/types.ts`: `TYPE_STYLES` gets one `--type-*` token per type (adds Feature/Fix split if CW exposes it, else Dev keeps azure), plus a `projectHue(name)` helper that cycles `--project-1..6`.
- `packages/ui/src/StateGlyph.tsx`: tune ring and cross weights. `components/Lane.tsx`: count block, ask preview line, underlight. `components/TaskCard.tsx`: type tile column, project bar, harness pill.
- `components/StartCard.tsx` (tile picker, Start inside the field), `components/TopBar.tsx` (project bar in tabs), `components/Sidebar.tsx` (project bars, Night/Day labels), `pages/TaskDetail.tsx` (project wash, ring hue, ink diff bar, Restart in the terminal bar). `TaskCard.tsx` rows go to two lines.
- The xterm theme in `@forge-dev/ui` Terminal needs the new `--term` and `--term-ink` values.

## Mockup

`index.html#detail`, `#light` and `#detail-light` open a screen and theme directly. The Night/Day and screen buttons at the bottom right are mockup-only.
