# Calm control: console redesign

Date: 2026-12-01
Status: waiting for approval

## Intent

Forge's job is to let one person run several coding agents at once and step in only when one needs them. Today the console shows sessions as a list grouped by project, and the moments that need a person (an approval, a question, an error) look much like everything else. The user explored five visual directions (PR #104, `docs/design/visions/`) and then asked for a mix of two: Mission control's way of working and Calm focus's look. The result, "Calm control", was mocked and then built as a clickable prototype that keeps everything the current console has. The user asked to implement it.

Reference material, all on the `docs/design-visions` branch (PR #104):
- `docs/design/visions/calm-control/prototype.html`: the clickable prototype, the source of truth for layout and behavior
- `docs/design/visions/calm-control/index.html`: static overview, detail and dark screens
- `docs/design/visions/index.html`: the gallery with the scoring of the five directions

## Goals

1. A person sees what needs them before anything else: a lane of sessions waiting on a person, oldest first, with how long each has waited.
2. Color means state and nothing else. Task types become words.
3. A Claude Code permission can be answered from the lane (Allow, Always, Deny) without opening the session.
4. Every session shows what it did today as a line across the day (working, waited, approval, error), and that history survives a Forge restart.
5. Nothing the console has today is lost: modules, projects, limits, banners, the start card, tabs, every page.

## Non-goals

- New pages or features beyond the prototype. Accounts, Skills, Prototypes, QA, Memory and module pages get the new look only, not new behavior.
- Answering from the lane for Codex, Pi or OpenCode. Their lane cards offer Open.
- A narrow or mobile layout beyond what the console already does (the sidebar overlay stays).
- Keeping the old look as an option. The new look replaces it (user decision).

## Anti-goals

- A permission answered on the wrong dialog. If there is any doubt that the dialog on screen is the one shown on the card, Forge must not type.
- Terminal text or tool input stored on disk. History keeps states and tool names, never command text or output.
- Blinking or looping motion beyond the breathing dot of a working session.
- Module views breaking because tokens they use disappear.

## Constraints

- Preact, UnoCSS, inline `style` with `theme.css` tokens; no runtime CSS library (CLAUDE.md).
- `config/types.ts` stays the single source of type styles.
- `@forge-dev/ui` components are shared with module views through the import map; their props stay compatible.
- Every new route sits behind the auth token and the origin guard.
- Team mode (PostgreSQL) must keep starting; the history table exists in both databases.
- `npx forge-cw` keeps working with no configuration; the new table is created on start.

## Approaches considered

1. **Replace the look and layout in place, three deliveries (chosen).** Delivery 1 restyles tokens and rebuilds the task list around the lane with the data that exists; delivery 2 adds hook details and answering; delivery 3 adds persisted history. Each delivery is its own PR and leaves the console working. Chosen because the visual change is the largest and needs no new data, and the later deliveries build on its components.
2. **A parallel console behind a flag.** A second app shell while the old one keeps shipping. Rejected: the user chose to replace, and two shells double every later change.
3. **Data first, then visuals.** Build history and hook details, then redesign. Rejected: nothing visible for the longest part of the work, and the shape of the data is easier to settle once the lane and daybook exist.

## Decided by the user

- Mix Mission control (lane, counters, verbs, events, limits in view) with Calm focus (paper and ink, serif, shape carries state).
- All three deliveries, in order, each with its own PR.
- Replace the current look for everyone; light and dark both remain.
- History survives restarts (SQLite locally, the same table in PostgreSQL).
- Keep everything the current console has (modules, projects, live counts, limits, notify switch, appearance, banners, start card, tabs, pages), except the sidebar's Live now cards, which go.

## Design

### Look (delivery 1)

Tokens in `theme.css` change values, not names, wherever a name maps cleanly, so module views keep working. The palette from the prototype:

| Role | Light | Dark |
|---|---|---|
| App background `--bg` | `#F4F2EC` | `#1B1A18` |
| Sidebar and lane `--bg-2` | `#EFECE5` | `#1F1E1B` |
| Card `--card` | `#FBFAF6` | `#262522` |
| Well `--well` | `#E9E6DE` | `#151412` |
| Ink, three roles `--ink`, `--ink-2`, `--ink-3` (and `--ink-4`) | `#262521`, `#5F5B53`, `#8A857B`, `#B9B3A7` | `#E8E4DA`, `#ABA69B`, `#7E796F`, `#55514A` |
| Hairlines `--hair`, `--hair-2` | ink at 9 % and 16 % | ink at 8 % and 14 % |
| Working | `#4F7D5E` | `#86B394` |
| Waiting | `#A8771F` | `#D9AC55` |
| Approval | `#B35F2E` | `#DC8A57` |
| Error | `#A8352B` | `#E0705F` |
| Terminal `--term` | `#FAF9F4` | `#1F1E1B` |
| Day track working segment `--run` (new) | `#7C776D` | `#8F8A7F` |

New state tokens `--state-work`, `--state-wait`, `--state-perm`, `--state-err`, `--state-idle` carry those four colors plus `--ink-4`. Existing hue tokens (`--blue`, `--green`, `--orange`, `--red`, `--purple`, `--teal` and their `-ink`/`-fill` variants) stay defined for module views and harness colors but the console stops using them for task types. The primary action becomes ink on paper (`--ink` background, `--bg` text), not blue.

Type: Newsreader (400, 500) for page titles, the lane heading, card titles and session titles in the detail view; Geist stays the interface face (it is close to today's `--font`; the builder may keep the current system stack if Geist adds load time worth avoiding, but must say so in the PR); JetBrains Mono for figures, times, tickets and branches. Fonts load from Google Fonts in `index.html`. No uppercase tracked labels, no italic emphasis.

State glyphs, used everywhere a state appears: working is a filled dot that breathes, waiting a ring, approval a diamond, error a cross, idle a hollow dot. One component, `StateGlyph`, in `@forge-dev/ui`.

`TYPE_STYLES` keeps its shape but every type renders in neutral ink; the type shows as its label word. Harness colors stay where they identify a harness (picker, account rows).

Motion: one easing (`--ease`), color and background transitions of 150 ms, the working dot's breathing, and nothing else that loops. `prefers-reduced-motion` stops it all, as today.

### Shell (delivery 1)

- **Sidebar** (240 px, `--bg-2`) keeps today's contents and order: brand and version, Search ⌘K, sections with counts (Tasks shows `need · total`), Modules with Add a module, warning dot, attention count and badge, Projects with Add project and `n live · total` (click filters), then at the bottom Limits as thin meters with a 90 % mark, Notify when waiting, Appearance. The "Live now" cards leave the sidebar because the lane and the list show the same sessions (user decision).
- **Top bar** (48 px) holds the tab bar on the left (the current page, then one pill per open session with its state glyph and a close button, then +) and the state counters on the right: `◆ n need you · ● n working · ○ n idle`. The counters also set `document.title` (`3 need you · Forge`).

### Task list (delivery 1, data added in 2 and 3)

Two columns under the top bar: the lane (360 px) and the board.

**Who needs you.** The lane uses the console's existing `needsYou` (`config/types.ts`): `waiting`, `permission`, `error`, and `exited` with a non-zero code. `waiting` includes a Claude Code session that finished its turn (`Stop`, `idle_prompt`), because a finished turn is waiting on a person; this matches today's notifications and is not changed (builder's call, settled from the existing code).

**Lane.** Heading `n need you` (serif, count in the approval color) or `All clear` with an empty card. One card per session whose state is `permission`, `waiting` or `error`, filtered by the selected project, oldest first by `since`. A card shows: state glyph and label, a live `m s` counter since the state began, title, `project · harness · ticket`, then a body by state, then actions. The selected card has a stronger edge; J/K move the selection; Enter opens it.

| State | Delivery 1 body and actions | Delivery 2 body and actions (Claude Code) |
|---|---|---|
| permission | "Wants approval", Open ↵ | The tool and command from the hook (`Bash · pnpm prisma migrate dev …`), Allow 1, Always 2, Deny 3, Open ↵ |
| waiting | "Waiting for your reply", Reply R (opens the session focused on the terminal) | Same; the question text is out of scope (see Left open) |
| error | "Exited with an error", Open | Same |

A footer lists the lane keys.

**Board**, top to bottom: module banners (unchanged `ModuleBanners`), the start card (one line, type segmented control, Start; the inference line below it now also says `in <project> as <account> · <harness> · change`, where change opens the New task drawer), the project banner when a project is selected (unchanged content, new look), the list, and in delivery 3 the events.

**List.** Heading `Today` with counts and date; All types and Any harness filters; Recent / By project layout switch (kept from today). Rows are 40 px: state glyph, ticket and title with the project in muted text (hidden when filtered), the day track (delivery 3; in deliveries 1 and 2 this column shows the state label and its duration instead), git status, age, and a verb that follows the state (Open for an error, Reply R, Approve 1, Open, Resume, Close for a merged PR). Git status and the merged PR come from the review state task and review rows already read today (`config/review.ts`); no new server call. Rows that need a person get a 3 px left edge and a 6 % tint in their state color. Done tasks fold into one line (D), as today.

### Detail (delivery 1, data added in 2 and 3)

The terminal stays the page. Above it: a state line in the state color (`Needs approval for 2 m 14 s`), the serif title, facts (ticket link, branch, PR, harness · account), and figures on the right (context with a ring that marks 80 %, tokens, cost, diff). Delivery 3 adds the session's day track under the title. The right panel (300 px) keeps today's context: ticket/GitHub/editor links, Session facts (base, MCPs, Memory with Remember…), and Mark done; delivery 3 adds the Flight log (tool calls with time and ok or failed, the waiting call highlighted; no output is kept, so no `+4 −1` or test counts) on top. The terminal bar keeps the voice button.

### Pages (delivery 1)

Accounts, Skills, Prototypes, QA, Memory and module pages take the new tokens, the serif page title and sentence-case labels. No structural change beyond what tokens and `@forge-dev/ui` restyling give. `Modal`, `Drawer`, `Toast`, `ActionButton`, `Tabs` and `UsageMeter` in `@forge-dev/ui` are restyled in place with the same props.

### Hook details and answering (delivery 2)

- `server.ts` hook parsing also reads `tool_name` and, for `PermissionRequest` and `PreToolUse`, a summary of `tool_input`: for Bash the `command`, for file tools the `file_path`, otherwise the tool name only. The summary is cut to 200 characters and kept only in memory on the tracked session as `pending: { tool, summary, at }`, cleared on the next state change away from permission.
- `GET /api/cw/session-states` adds `pending` to each entry. It never returns terminal text; the summary is the hook's own field.
- `pending` exists only when the permission came from a `PermissionRequest` hook. A permission from a `Notification` (`permission_prompt`, `elicitation_dialog`) has no `pending`, and its card offers Open only.
- `POST /api/cw/sessions/answer` with `{ project, sessionDir, choice: 1 | 2 | 3, at }` types the digit into the PTY only when the session is Claude Code, its state is `permission`, the source is hooks, `pending.at` equals `at`, and the headless screen (`terminal-screen.ts`) shows the dialog with the pending summary and an option numbered `choice` whose label matches the button (1 a yes, 2 a yes that remembers, 3 a no). A dialog without a remembering option makes Always unavailable on the card. Otherwise `409 { error }` and the console shows "The dialog changed, open the session". Success answers 204; the state then moves through the normal hook flow.
- The console's lane uses 1/2/3 on the selected card and the buttons; R focuses the session's terminal.

### History (delivery 3)

- New table `session_events` in both databases: `id`, `session_key` (`project::sessionDir`), `at` (ms), `kind` (`state` or `tool`), `state` (for `state`), `tool` (tool name for `tool`, no input), `ok` (for `tool`, from PostToolUse or PostToolUseFailure). Index on `(session_key, at)`. Rows older than 14 days are deleted on start.
- `IForgeDB` gets `addSessionEvent(row)`, `listSessionEvents(key, since)` and `listRecentSessionEvents(since, limit)`.
- `StateTracker` takes an `onTransition(key, state, at)` callback, called whenever `entry.state` changes; `server.ts` writes it. Hook-driven transitions are stored as they come; screen-classified ones (Codex, Pi, OpenCode, Claude Code without hooks) are stored only once the state has held for 10 s, so a flapping screen does not flood the table. Tool events come from the hook route.
- `GET /api/cw/session-history?since=<ms>` returns per session the transitions since `since` (default the start of the local day) as segments `{ from, to, state }`, plus the last 50 events across sessions for the events panel. `GET /api/cw/session-history/:project/:sessionDir/tools` returns that session's tool calls today.
- The console's day track draws working segments in `--run` (a neutral ink), waiting in the waiting color, permission in the approval color, error in the error color, from 9:00 (or the first event, if earlier) to now. A session with no events today shows "No activity today".
- Events panel under the list: time, glyph, session short name, a sentence built from the event (`asked to run a migration` needs delivery 2's summary; otherwise `needs approval`, `is waiting for you`, `exited with an error`, `started`, `went idle`). Module events are out of scope.

## Left to the builder

- Component split and file names, as long as shared pieces (`StateGlyph`, `DayTrack`) live in `@forge-dev/ui`.
- Whether `useSessionStates` grows the `pending` field or a sibling store holds it.
- The polling interval for history (suggested 30 s while Tasks is visible).
- How keyboard shortcuts register so they never fire while typing or while a terminal has focus (the xterm must keep 1/2/3/J/K).

## Settled during the builder check

- Where the prototype and this document differ, this document wins. The prototype's Fix F (a new agent on an error), Dismiss, the inline reply box and events such as "PR merged" are out of scope.
- The flight log stores ok or failed only.
- Answering checks the screen before typing; cards without a `PermissionRequest` offer Open only.

## Left open

- The exact question text of a `waiting` session is not available from hooks; reading it from the transcript is a later change.
- Showing the lane on pages other than Tasks.

## Deliveries and acceptance

**Delivery 1, visual and layout** (console and `@forge-dev/ui`, no core change)
1. Light and dark use the new palette; module views still render (checked with mod-today and mod-qa).
2. Sidebar shows brand, version, search, sections with counts, modules (add, warning, attention, badge), projects (add, live counts, filter), limits, notify, appearance.
3. Top bar shows tabs with state glyphs and the three counters; `document.title` follows the need-you count.
4. The lane lists permission, waiting and error sessions oldest first with a live counter; J/K/Enter work and never fire while typing or in a terminal.
5. Rows show state glyph, verb by state and the need tint; types render as words without color.
6. All pages render in the new look with no console errors; `npx tsc --noEmit -p packages/console` and `pnpm test` pass.

**Delivery 2, answer from the lane** (core and console)
1. A Claude Code permission card shows the tool and command summary.
2. 1/2/3 and the buttons answer the dialog; a stale card gets 409 and a message, and nothing is typed.
3. Non-Claude sessions show Open only.
4. Tests cover the summary extraction, the 409 guards and the route's auth.

**Delivery 3, history** (core and console)
1. Transitions and tool calls are stored and survive a restart.
2. Rows and the detail show the day track; the events panel lists recent events.
3. The detail shows the flight log for Claude Code sessions.
4. No command text or terminal output reaches the database (test).
5. Rows older than 14 days are pruned on start.
