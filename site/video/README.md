# Orky landing videos

Remotion scenes for the landing page (`site/`). Standalone npm project, not part of the pnpm workspace.

```bash
npm ci
npm run studio                         # preview every scene at http://localhost:3000
npm run render                         # all scenes → out/
npm run render -- --only=hero,lane     # some scenes; manifest.json still lists every scene
npm run readme-shots                   # copy the posters into docs/screenshots for the repo README
npm run lint                           # eslint + tsc
```

`out/` gets `<id>.mp4` (H.264), `<id>.webm` (VP9), `<id>.jpg` (poster at the scene's `posterFrame`) and `manifest.json`:

```json
{ "videos": { "lane": { "duration": 10, "width": 1650, "height": 1032, "steps": [{ "label": "Cards enter the lane", "start": 0 }] } } }
```

`VIDEO_MP4_CRF` (default 20) and `VIDEO_WEBM_CRF` (default 30) tune size. Remotion renders the mp4 directly (x264 `slow`); the webm is encoded from it with Remotion's bundled ffmpeg.

## Scenes

Ids, in page order: `hero`, `start`, `terminal`, `lane`, `harness`, `keyboard`, `folds` (`src/registry.ts`). Each module in `src/scenes/<id>.tsx` exports:

```ts
export const durationInFrames = 300;          // 30 fps
export const steps: Step[] = [{ label: 'Paste a link', startFrame: 0 }, …];  // 2–4, none for hero
export const posterFrame = 150;
export const Scene = () => { … };
```

The page seeks to `start` seconds from the manifest, so change `steps` together with the choreography.

Writing a scene:

- Wrap everything in `<Stage opacity={loopFade(frame, durationInFrames)}>`. Stage lays the kit out on a **logical 1100 x 688 canvas** and scales it 1.5x to 1650 x 1032, so use console-sized pixels (13–15 px text) and logical coordinates for `Cursor` and `KeyPress`.
- Drive every change from `useCurrentFrame()`; no CSS transitions or animations. Kit components are stateless: pass the state for the current frame (`state`, `tint`, `pressed`, `flash`, `stickerPop`…).
- Sample data only (`atlas-web`, `pulse-api`, `ledger`, `notes-app`; tickets like `ATL-311`). Never real client names.
- Check frames with `npx remotion still <id> /tmp/f.jpg --frame=120`.

## Kit (`src/kit`, import from `'../kit'`)

Colours are the Aurora+ dark tokens from `packages/console/src/styles/theme.css`, set as CSS variables on `Stage` (`var(--card)`, `var(--state-perm)`, `var(--type-task)`…); `tokens.ts` holds the copy. `fonts` has `serif` (Bricolage Grotesque), `sans` (Onest), `pixel` (DotGothic16), `mono` (JetBrains Mono).

### Animation helpers (`anim.ts`)

| Helper | What it returns |
|---|---|
| `tween(frame, [a, b], [x, y], easing?)` | clamped interpolate, console ease by default |
| `pop(frame, fps, start, damping?)` | 0 → 1 spring from `start` (overshoots with low damping) |
| `press(frame, at, len?)` | 0 → 1 → 0 over `len` frames, for `pressed` props |
| `flash(frame, at, len?)` | 1 → 0 after `at`, for LED `flash` props |
| `at(frame, [[0, a], [120, b]])` | the value whose frame has been reached |
| `span(frame, inStart, outEnd, len, outLen?)` | fade in over `len` from `inStart`, fade out over `outLen` ending at `outEnd` |
| `popInOut(frame, fps, start, end, damping?, fadeLen?)` | `pop` in at `start`, fade out ending at `end`, for `KeyPress` and menus |
| `blink(frame, period?)` | caret on/off phase (16 frames) |
| `typed(text, frame, start, fps, cps?)` | the part of `text` typed so far |
| `loopFade(frame, duration)` | fade in and out to the background, for a clean loop |
| `EASE` | the console's curve |

### Shell

| Component | Props |
|---|---|
| `Stage` | `opacity?` |
| `AppFrame` | `sidebar?: 'full' \| 'rail' \| 'none'`, `sidebarProps?`, `topBar: TopBarProps`, children = page area |
| `Sidebar` | `variant?`, `page?`, `projects?: { [project]: { count, state? } }`, `width?` |
| `CounterLeds` | `counters` (any of need, working, idle), `flash?`, `size?`, `gap?`, `labels?` |
| `TopBar` | `page?`, `tabs?: { title, state, project, selected? }[]`, `counters: { need, working, idle }`, `flash?: { need?, working?, idle? }`, `budget?: { percent, label? }`, `compact?` (hides counter labels) |

### Task list

| Component | Props |
|---|---|
| `StartCard` | `text`, `caret?`, `focused?`, `type: TypeKey \| null`, `tint?` 0..1, `project?`, `harness?`, `inference?: ReactNode`, `pressed?` |
| `Inference` | `type`, `project`, `source?` ("Linear"), `account?` |
| `ListHead` | `title`, `meta?` |
| `TaskRow` | `type`, `title`, `project`, `state`, `harness?`, `ticket?`, `git?`, `age?`, `verb?`, `pressed?`, `narrow?` (drops the project column) |
| `Lane` | `count`, `countFlash?`, `drift?` (pass `frame`), `width?` (320), children = `LaneCard`s |
| `LaneCard` | `slot`, `state`, `title`, `project`, `harness?`, `ticket?`, `quote?`, `quoteMono?`, `age?`, `current?`, `action?: 'approve' \| 'reply' \| 'open'`, `pressed?`, `stickerPop?` |

`SAMPLE_ROWS` has ready `TaskRow` props (`<TaskRow {...SAMPLE_ROWS.checkout} />`), `SAMPLE_TABS` the matching short tab titles (`{ ...SAMPLE_TABS.checkout, state: 'working' }`), `DATEPICKER_LINK` the Linear link for ATL-311. Layout: `BOARD_X` (centre of the board beside the lane, for `KeyPress`), `ROW_STEP` (row height plus gap), `scrim(alpha)` (the overlay dim).

### Task detail

| Component | Props |
|---|---|
| `DetailHeader` | `state`, `since?`, `title`, `type`, `project`, `harness`, `ticket?`, `branch?`, `pr?`, `model?`, `context` (0–100), `tokens?`, `cost?`, `added?`, `removed?`, `files?`, `stickerPop?` |
| `ContextRing` | `percent`, `size?`, `color?`, `compactAt?` |
| `Terminal` | `title?`, `lines: TermLine[]`, `visible?` (lines shown), `partial?` (chars of the last one), `permission?: { title, command, detail?, options?, selected? }`, `status?: string[]`, `caret?`, `glow?` |

`TermLine` kinds: `you` (prompt), `tool` (`verb`, `detail`), `ok`, `add`, `del`, `say`, `out`, `blank`.

### Overlays

| Component | Props |
|---|---|
| `CommandPalette` | `query`, `caret?`, `items: { label, lead?, icon?, hint?, group? }[]`, `selected?`, `width?`, `enter?` 0..1 |
| `Cursor` | `x`, `y` (logical px), `pressed?`, `opacity?` |
| `KeyPress` | `keys: string[]`, `label?`, `show` 0..1, `pressed?`, `position?: 'bottom' \| 'top' \| 'center'`, `x?` (centre, logical px) |

### Primitives

`StateGlyph` (`shape`, `color`, `size?`), `StateDot` (`state`), `StateSticker` (`state`, `label?`, `large?`), `Led` (children, `color?`, `size?`, `flash?`), `BudgetCells` (`percent`, `cells?`, `size?: 'sm' | 'md'`, `partial?`, `tone?: 'last' | 'all'`), `warmTone(percent)`, `TypeBlock` (`type`, `quiet?`), `TypeChip` (`type`), `HarnessChip` (`harness`), `ProjectBar` (`project`), `Kbd` (children, `onAccent?`), `Button` (children, `primary?`, `pressed?`, `height?`), `Icon` (`name`), `OrkyMark` (`size?`). Every component takes `style?` where it makes sense, for entrance transforms.

Keys: `TypeKey` `task | review | loop | general | create` (task shows as Dev), `StateKey` `working | waiting | permission | error | idle | exited`, `HarnessKey` `claude | codex | pi | opencode`, `ProjectKey` `atlas-web | pulse-api | ledger | notes-app`.

## CI

Node 20.19+, 22.13+ or 24. On `ubuntu-latest`:

```bash
cd site/video
npm ci
npx remotion browser ensure   # downloads Chrome Headless Shell (the render script also does it)
npm run render
```

Chrome Headless Shell needs a few shared libraries; if the render fails to launch the browser, install them with
`sudo apt-get install -y libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2t64 libxrandr2 libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2`.
