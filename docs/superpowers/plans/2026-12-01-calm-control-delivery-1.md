# Calm control, delivery 1: visual and layout, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the console's look and rebuild the task list around a "need you" lane, using only data the console already has.

**Architecture:** Token values in `theme.css` change and new `--state-*`/`--run` tokens are added, so every page and module view picks up the palette without prop changes. Pure decisions (who is in the lane, counters, verbs, key guards) move into `config/lane.ts` with Vitest tests; components stay thin. A new always-visible `TopBar` replaces the tabs-only `TabBar` strip; `TaskList` becomes lane plus board.

**Tech Stack:** Preact, `@preact/signals`, UnoCSS plus inline `style` with tokens, Vite, Vitest (new in `packages/console`), TypeScript strict.

**Spec:** `docs/superpowers/specs/2026-12-01-calm-control-console-design.md` (sections Look, Shell, Task list, Detail, Pages, Delivery 1 acceptance). Visual reference: `docs/design/visions/calm-control/prototype.html` on branch `docs/design-visions` (read with `git show docs/design-visions:docs/design/visions/calm-control/prototype.html`); the spec wins where they differ.

## Global Constraints

- No core (`packages/core`) changes in this delivery.
- Token names stay; values change. Module views (mod-today, mod-qa) must still render.
- Palette values exactly as the spec's table; `--run` `#7C776D` light, `#8F8A7F` dark.
- Fonts: Newsreader 400/500, Geist 400/500/600, JetBrains Mono 400/500 from Google Fonts.
- No uppercase tracked labels, no italic emphasis, sentence case, no trailing periods on short strings.
- Only the working dot loops (breathing); `prefers-reduced-motion` stops it.
- Task types render as words in neutral ink; color means state only. Harness colors stay on harness pickers and account rows.
- Keyboard shortcuts never fire while focus is in an input, textarea, contenteditable or an xterm.
- Comments one short line; no task or PR numbers in code.
- `npx tsc --noEmit -p packages/console`, `pnpm --filter @forge-dev/console test` and `pnpm test` pass at the end of every task.

## Review Focus

- A session whose state entry is missing (no live PTY): it is not in the lane and counts as idle, never as need-you. Test in Task 2.
- `exited` with a non-zero code: in the lane as an error, verb Open. Test in Task 2.
- Two lane items with the same `since`: order is stable (then by session key). Test in Task 2.
- Pressing J/K/Enter/R/D while typing in the start card or inside the terminal: nothing happens. Test of `isTypingTarget` in Task 2; manual check in Task 4.
- Project filter with no sessions needing you: lane shows "All clear", counters still count every project. Test in Task 2 (`laneSessions` with project), manual in Task 4.

---

### Task 1: Palette, fonts and the state glyph

**Files:**
- Modify: `packages/console/src/styles/theme.css` (both theme blocks; add `--state-work`, `--state-wait`, `--state-perm`, `--state-err`, `--state-idle`, `--run`, `--serif`; point `--font` at Geist first, `--mono` at JetBrains Mono first)
- Modify: `packages/console/index.html` (Google Fonts link)
- Create: `packages/ui/src/StateGlyph.tsx`
- Modify: `packages/ui/src/index.ts`
- Modify: `packages/console/src/components/Dot.tsx` (render through `StateGlyph`, add `cross`)
- Modify: `packages/console/src/config/types.ts` (`DotShape` gains `'cross'`; `STATE_STYLES` tokens become `--state-*`, error shape `cross`; `stateToken`/`stateShape` for a crash return `--state-err`/`cross`; `TYPE_STYLES` render neutral: each entry's `token` becomes `--ink-2`, keeping `label` and `glyph`)

**Interfaces:**
- Produces: `StateGlyph: FunctionComponent<{ shape: 'solid' | 'ring' | 'diamond' | 'cross' | 'hollow'; color?: string; live?: boolean; size?: number }>` exported from `@forge-dev/ui`. Solid breathes when `live`; no glow or shadow on any shape.
- Produces: CSS tokens `--state-work|wait|perm|err|idle`, `--run`, `--serif`.

- [ ] **Step 1:** Set the light and dark values from the spec's table: `--bg`, `--bg-2`, `--card`, `--well`, `--ink`…`--ink-4`, `--hair`, `--hair-2`, `--term`, new tokens. Map existing derived tokens so nothing turns blue by default: `--accent-top`/`--accent-bot`/`--blue` used as primary fill become `--ink`; `--on-accent` becomes `--bg`; `--focus`/`--ring` become ink at 40 %. Keep `--green/--orange/--red/--purple/--teal` defined (module views and harness colors).
- [ ] **Step 2:** Add the fonts link to `index.html`; `--serif: 'Newsreader', 'Iowan Old Style', Georgia, serif`.
- [ ] **Step 3:** Write `StateGlyph` (8 px default; cross drawn with two rotated 2 px bars; diamond a rotated square) and export it; make `Dot` a wrapper that maps its props to `StateGlyph` and drops `glow`.
- [ ] **Step 4:** Update `STATE_STYLES`, `stateToken`, `stateShape`, `TYPE_STYLES` as listed above.
- [ ] **Step 5:** Run `npx tsc --noEmit -p packages/console && pnpm --filter @forge-dev/console build`. Expected: no errors; `check-shared` passes.
- [ ] **Step 6:** Start Forge (`FORGE_NO_OPEN=1 FORGE_PORT=3100 node packages/platform/dist/index.js` after `pnpm build`), screenshot the task list and the Today module page in light and dark; no blue primary buttons, module page readable.
- [ ] **Step 7:** Commit `feat(console): calm control palette, fonts and state glyph`.

### Task 2: Lane, counter and verb logic with tests

**Files:**
- Modify: `packages/console/package.json` (add `vitest` devDependency `^4.0.0`; `test` becomes `node scripts/check-shared.mjs && vitest run`)
- Create: `packages/console/src/config/lane.ts`
- Test: `packages/console/src/config/lane.test.ts`

**Interfaces:**
- Consumes: `needsYou`, `sessionKey`, `projectOf` from `config/types.ts`; `SessionStateEntry`, `CWSession` types; `TaskReviewState` from `config/review.ts`.
- Produces:
  - `laneSessions(spaces: CWSession[], states: Record<string, SessionStateEntry>, project?: string | null): CWSession[]` — sessions where `needsYou` is true, filtered by `projectOf(s) === project` when given, sorted by `since` ascending, ties by `sessionKey`.
  - `stateCounts(spaces: CWSession[], states: Record<string, SessionStateEntry>): { need: number; working: number; idle: number }` — need = `needsYou`; working = state `working`; idle = everything else including missing entries.
  - `rowVerb(entry: SessionStateEntry | undefined, review?: TaskReviewState | null): { label: string; key?: string }` — permission → `Approve`/`1`; waiting → `Reply`/`R`; error or non-zero exit → `Open`; working → `Open`; otherwise `Close` when review says the PR is merged, else `Resume`.
  - `formatWait(ms: number): string` — `"2 m 14 s"`; under a minute `"14 s"`; an hour or more `"1 h 4 m"`.
  - `docTitle(need: number): string` — `"3 need you · Forge"` or `"Forge"`.
  - `isTypingTarget(el: EventTarget | null): boolean` — true for input, textarea, select, contenteditable, or anything inside `.xterm`.

- [ ] **Step 1: Write the failing tests** in `lane.test.ts` (happy-dom not needed except for `isTypingTarget`; use `// @vitest-environment happy-dom` on that block only if `happy-dom` is already in the workspace, else build minimal fake objects with `closest`/`tagName`/`isContentEditable`):

```ts
const s = (project: string, sessionDir: string) => ({ project, sessionDir, type: 'task' } as CWSession)
const e = (state: SessionState, since: number, exitCode?: number) => ({ state, since, confidence: 1, source: 'hook', exitCode } as SessionStateEntry)

it('lane holds need-you sessions oldest first', () => {
  const a = s('api', 'a'), b = s('api', 'b'), c = s('web', 'c'), d = s('web', 'd')
  const st = { 'api::a': e('waiting', 30), 'api::b': e('permission', 10), 'web::c': e('working', 5), 'web::d': e('exited', 20, 1) }
  expect(laneSessions([a, b, c, d], st).map(x => x.sessionDir)).toEqual(['b', 'd', 'a'])
})
it('lane breaks ties by key and filters by project', () => { /* two waiting at since 10 → key order; project 'web' → only d */ })
it('missing entries count as idle and never need you', () => {
  expect(stateCounts([s('api', 'x')], {})).toEqual({ need: 0, working: 0, idle: 1 })
})
it('verbs follow the state', () => {
  expect(rowVerb(e('permission', 0))).toEqual({ label: 'Approve', key: '1' })
  expect(rowVerb(e('waiting', 0))).toEqual({ label: 'Reply', key: 'R' })
  expect(rowVerb(e('exited', 0, 2))).toEqual({ label: 'Open' })
  expect(rowVerb(undefined)).toEqual({ label: 'Resume' })
})
it('formats waits', () => {
  expect(formatWait(14_000)).toBe('14 s'); expect(formatWait(134_000)).toBe('2 m 14 s'); expect(formatWait(3_840_000)).toBe('1 h 4 m')
})
it('titles the tab', () => { expect(docTitle(3)).toBe('3 need you · Forge'); expect(docTitle(0)).toBe('Forge') })
it('knows when the user is typing', () => { /* input, textarea, contenteditable, element inside .xterm → true; a button → false */ })
```

Fill the two commented tests with concrete objects and assertions as described. The merged-PR case of `rowVerb` asserts `Close` with a `TaskReviewState` whose pull request state is merged (read the field name from `config/review.ts`).

- [ ] **Step 2:** Run `pnpm --filter @forge-dev/console exec vitest run src/config/lane.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `config/lane.ts` with the signatures above.
- [ ] **Step 4:** Run the same command. Expected: all pass. Then `pnpm --filter @forge-dev/console test`.
- [ ] **Step 5:** Commit `feat(console): lane, counter and verb logic`.

### Task 3: Sidebar and top bar

**Files:**
- Modify: `packages/console/src/components/Sidebar.tsx` (remove the Live now block and `LiveCard`; restyle rows per spec: 32 px rows, selected row is a card-colored step with a hairline, counts in mono, Tasks count shows `need · total` with need in `--state-perm`; brand as serif wordmark plus version; limits as thin meters with a 90 % mark; module attention count uses `StateGlyph` diamond plus the number in `--state-err` instead of the red pill)
- Modify: `packages/console/src/components/ProjectNav.tsx` (`n live · total`, live part in `--state-work`)
- Create: `packages/console/src/components/TopBar.tsx`
- Modify: `packages/console/src/app.tsx` (render `TopBar` above both the page and the detail; the detail area no longer renders `TabBar`; set `document.title` from `docTitle`)
- Delete: `packages/console/src/components/TabBar.tsx` once nothing imports it (its add menu moves into `TopBar`'s + button, same `onNewTask` behavior)

**Interfaces:**
- Consumes: `stateCounts`, `docTitle` (Task 2); `StateGlyph` (Task 1); `useTabManager` values already in `app.tsx`.
- Produces: `TopBar: FunctionComponent<{ pageLabel: string; tabs: CWSession[]; activeIndex: number; detailShown: boolean; onPage: () => void; onActivate: (i: number) => void; onClose: (i: number) => void; onNewTask: () => void; counts: { need: number; working: number; idle: number } }>`. 48 px tall; left: page pill (selected when `!detailShown`), one pill per tab with its state glyph and a close ×, then +; right: `◆ n need you`, `● n working`, `○ n idle`.

- [ ] **Step 1:** Build `TopBar` and wire it in `app.tsx`; keep every keyboard shortcut `useTabManager` already has.
- [ ] **Step 2:** Restyle `Sidebar` and `ProjectNav`; delete Live now.
- [ ] **Step 3:** `useEffect` in `app.tsx` sets `document.title = docTitle(counts.need)`.
- [ ] **Step 4:** `npx tsc --noEmit -p packages/console`, build, screenshot list and an open session in both themes. Expected: tabs visible on every page, counters right, no Live now, modules show attention and badge.
- [ ] **Step 5:** Commit `feat(console): calm control sidebar and top bar`.

### Task 4: Lane and board on the task list

**Files:**
- Create: `packages/console/src/components/Lane.tsx`
- Modify: `packages/console/src/pages/TaskList.tsx` (two columns: `Lane` 360 px, board with `ModuleBanners`, `StartCard`, `ProjectBanner`, list; heading `Today` with `n sessions · n done · <weekday day month>`; Recent / By project kept; type and harness filters become two quiet buttons opening the existing filter choices)
- Modify: `packages/console/src/components/TaskCard.tsx` (`TaskRow`: 40 px grid of state glyph, ticket and title with muted project, state label plus `formatWait` since the state began, git status from `rowStatus`, age, verb from `rowVerb` with a keycap; need rows get `box-shadow: inset 3px 0 0 var(<state token>)` and a 6 % tint; type shown as its label word, no `TypeTile` color; `DoneRow` struck through in muted ink)
- Modify: `packages/console/src/components/StartCard.tsx` (one line: input, type segmented control, Start; inference line gets `in <project> as <account> · <harness> · change`, change opens the New task drawer via the existing `onOpenDrawer`)
- Modify: `packages/console/src/components/ProjectBanner.tsx`, `ModuleBanners.tsx` (new tokens, serif project name; behavior unchanged)

**Interfaces:**
- Consumes: `laneSessions`, `rowVerb`, `formatWait`, `isTypingTarget` (Task 2); `sessionStates` signal; `StateGlyph`.
- Produces: `Lane: FunctionComponent<{ spaces: CWSession[]; project: string | null; onOpen: (s: CWSession) => void }>`. Heading `n need you` (serif, count in `--state-perm`) or `All clear` with a dashed empty card ("Nothing needs you" / "Agents keep working. An approval, a question or an error lands here, oldest first"). Card: glyph and state label in its state color, live `formatWait` counter (one shared 1 s interval), serif title, `project · harness · ticket`, body line by state ("Wants approval", "Waiting for your reply", "Exited with an error" or the exit code label), actions: permission → Open ↵; waiting → Reply R; error → Open. Selection signal local to `Lane`; keys on `window`: J/K move, Enter opens selected, R opens selected when waiting; all ignored when `isTypingTarget(e.target)` or when the lane is not mounted. Footer lists the keys.

- [ ] **Step 1:** Build `Lane` and the two-column `TaskList`.
- [ ] **Step 2:** Rebuild `TaskRow`/`DoneRow` and `StartCard` as above; keep `CloseTaskDialog` and Mark done paths working.
- [ ] **Step 3:** `npx tsc --noEmit -p packages/console && pnpm --filter @forge-dev/console test`. Expected: pass.
- [ ] **Step 4:** Manual check with Forge running and at least one live session: lane order, J/K/Enter, typing J in the start card does not move the selection, typing in the terminal does not either, project filter shows "All clear" when nothing in it needs you while counters stay global.
- [ ] **Step 5:** Commit `feat(console): need-you lane and calm control task list`.

### Task 5: Detail, shared UI and pages

**Files:**
- Modify: `packages/console/src/pages/TaskDetail.tsx` (state line in state color with `formatWait` while it needs you; serif title 30 px; facts row; figures right with a 44 px context ring marking 80 %; right panel 300 px in order: links, Session facts, Memory with Remember…, Mark done at the bottom)
- Modify: `packages/ui/src/{Modal,Drawer,Toast,ActionButton,Tabs,UsageMeter,ToggleSwitch,Badge}.tsx` (restyle with tokens only; props unchanged; primary is ink on paper; `UsageMeter` thin 4 px with a 90 % mark, warm past 75 %)
- Modify: `packages/console/src/components/PageHeader.tsx` (serif 32 px title, muted lede)
- Modify: `packages/console/src/components/CommandPalette.tsx`, `pages/NewTask.tsx` (new tokens; behavior unchanged)
- Modify: other pages only where they hard-code hues for types or uppercase tracked labels (grep `text-transform:\s*uppercase|textTransform: 'uppercase'|letterSpacing` and `--blue` in `packages/console/src`)

**Interfaces:**
- Consumes: `formatWait`, `StateGlyph`, tokens.
- Produces: nothing new for later tasks.

- [ ] **Step 1:** Restyle `TaskDetail`.
- [ ] **Step 2:** Restyle `@forge-dev/ui` components; build `@forge-dev/ui` (`pnpm --filter @forge-dev/ui build`) and the console; `check-shared` passes.
- [ ] **Step 3:** Sweep uppercase labels, italic emphasis and hard-coded `--blue` in console pages.
- [ ] **Step 4:** Screenshot every page (Tasks, an open session, Accounts, Skills, Prototypes, QA, Memory, Today module, ⌘K, New task drawer) in light and dark; no console errors in the browser.
- [ ] **Step 5:** Commit `feat(console): calm control detail, shared components and pages`.

### Task 6: Docs and full check

**Files:**
- Modify: `CHANGELOG.md` (Unreleased: the new look, the lane, tabs always visible, Live now removed)
- Modify: `CLAUDE.md` (Console Architecture tree: `TopBar` replaces `TabBar`, `Lane` under TaskList, `config/lane.ts`, Vitest in console in the Stack table; Key Files entries for `Lane.tsx`, `TopBar.tsx`, `config/lane.ts`, `StateGlyph`)

- [ ] **Step 1:** Update both files.
- [ ] **Step 2:** Run `pnpm build && pnpm test`. Expected: pass. Compare `main` and this branch by starting each on a free port and loading `/`, `/api/health` and a module view: same endpoints answer, no new console errors.
- [ ] **Step 3:** Run `/simplify` on the branch diff and apply its fixes; re-run Step 2.
- [ ] **Step 4:** Commit `docs: calm control console`.
