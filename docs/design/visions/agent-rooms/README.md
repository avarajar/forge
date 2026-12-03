# Agent rooms

Takes on showing a session's agents in the session page's right column: the main agent and, while it delegates, its subagents. Open `index.html` for the gallery.

| Folder | Kind | Idea |
| --- | --- | --- |
| `sober-timeline/` | Sober | Lanes on a shared 5-minute clock, tool calls as ticks, fork marks, a detail card for the selected lane |
| `sober-scoreboard/` | Sober | LED counters and a numbered slot per subagent lit in its state colour |
| `sober-editorial/` | Sober | Only type and hairlines: a headline sentence, one sentence per subagent, the story so far |
| `toy-pixel/` | Characters | 16-bit pixel office, sprites at desks, finished ones on break |
| `toy-aquarium/` | Characters | Orcas in a tank, the one that needs you at the glass, finished ones on the sand |
| `toy-isometric/` | Characters | A cut-open isometric building, one room per subagent, lights on and off |
| `first-pass/` | Both | The first sketch: a sober tree (A) and an orca office (B) |

Every page keeps the same session shell and scenario, and has With subagents, Main only and Replay at the bottom.

## First pass

Two takes in `first-pass/index.html`; the bar at the bottom switches proposal, shows the main-agent-only case and replays a short script (one subagent finishes, a new one walks in, an approval is granted).

### A · Sober

An **Agents** section at the top of the side panel. The main agent is a card with its state glyph, harness, live time, the tool it is running and a strip of its last twelve tool calls. Subagents hang from it as a tree: role chip (Explore, general-purpose, code-review…), the task they were given, the current tool and tool count, a live time. A subagent that needs approval gets the state ring and a Go to terminal button. Finished ones fold under "N finished" with their duration. With no subagents the tree is replaced by one dashed line saying they show up while it delegates. Links stay; Session facts and Memory fold to one row each so the agents fit.

### B · Little orcas

**The room**: a night office (window, door, plant, sofa) where each agent is a small orca at a desk, its fin and scarf in the role's hue. The main agent sits in front, bigger, with a headset in its harness color. State is pose plus bubble: typing with a glowing laptop (working), flipper raised and an orange `!` (needs approval), `?` (waiting), shaking with `×` (failed). A new subagent comes in through the door; a finished one leaves its desk for the sofa with a check. Hover shows the same card as A. A plain list under the scene keeps every task readable and clickable, so nothing lives only in the drawing. The LED sign counts who is at work.

### Both

- Same state grammar as the console (glyph per state, `--state-*` colors); role hues reuse the identity hues.
- Clicking a subagent opens its transcript.
- Reduced motion turns every animation off.

## Where the data would come from

Orky launches Claude Code with its own hooks (`claude-hooks.ts`). Subagent start and stop, with type and task, would come from those hooks if Claude Code sends them; otherwise a small Claude Code mod loaded in the sessions Orky launches can report `agent.spawn` and its end. The current tool per subagent needs tool-call events tagged with the subagent's id. To be confirmed before building.
