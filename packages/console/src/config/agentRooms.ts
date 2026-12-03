import type { SubagentEntry } from '@forge-dev/core'

// The agent rooms on the session page: one room per subagent in a small isometric building, the main agent in
// the big room in front. Pure helpers, tested; the drawing is components/AgentRooms.tsx.

export type RoomState = 'work' | 'perm' | 'wait' | 'err' | 'done'

const ROLE_HUES: Record<string, string> = {
  Explore: '--hue-cyan',
  'general-purpose': '--hue-iris',
  'code-review': '--hue-orchid',
  'claude-code-guide': '--hue-lime',
  Plan: '--hue-sky',
}
const OTHER_HUES = ['--hue-azure', '--hue-sky', '--hue-iris', '--hue-orchid', '--hue-lime', '--hue-cyan']

// a subagent type's identity hue token; types Forge does not know get a stable one from their name
export function roleHue(type: string): string {
  const known = ROLE_HUES[type] ?? ROLE_HUES[type.split(':').pop() ?? '']
  if (known) return known
  let h = 0
  for (const ch of type) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return OTHER_HUES[h % OTHER_HUES.length]
}

// a plugin's agent is `<plugin>:<name>`; the room shows the name
export const roleLabel = (type: string): string => type.split(':').pop() || type

export function subagentRoomState(a: SubagentEntry): RoomState {
  return a.state === 'permission' ? 'perm' : a.state === 'done' ? 'done' : 'work'
}

// the main agent's room follows the session's own state
export function mainRoomState(state: string | undefined): RoomState {
  switch (state) {
    case 'working': return 'work'
    case 'permission': return 'perm'
    case 'waiting': return 'wait'
    case 'error': return 'err'
    default: return 'done'
  }
}

export const ROOM_STATE_WORD: Record<RoomState, string> = {
  work: 'Working', perm: 'Needs approval', wait: 'Waiting for you', err: 'Failed', done: 'Done',
}

// six rooms; new subagents fill them in this order, the corner room last
export const ROOM_SLOTS = ['A', 'B', 'C', 'F', 'E', 'D'] as const
export type RoomSlot = typeof ROOM_SLOTS[number]

// keeps every subagent in the room it got; a new one takes a free room, else the room of the subagent that
// finished first; with six live subagents a seventh has no room and shows only in the list
export function assignRooms(prev: Readonly<Record<string, RoomSlot>>, agents: readonly SubagentEntry[]): Record<string, RoomSlot> {
  const byId = new Map(agents.map(a => [a.id, a]))
  const next: Record<string, RoomSlot> = {}
  for (const [id, slot] of Object.entries(prev)) if (byId.has(id)) next[id] = slot
  const fresh = agents.filter(a => !(a.id in next)).sort((x, y) => x.startedAt - y.startedAt)
  for (const a of fresh) {
    const used = new Set(Object.values(next))
    let slot: RoomSlot | undefined = ROOM_SLOTS.find(s => !used.has(s))
    if (!slot) {
      const oldest = Object.entries(next)
        .map(([id, s]) => ({ id, s, a: byId.get(id)! }))
        .filter(x => x.a.state === 'done')
        .sort((x, y) => (x.a.endedAt ?? 0) - (y.a.endedAt ?? 0))[0]
      if (!oldest) continue
      delete next[oldest.id]
      slot = oldest.s
    }
    next[a.id] = slot
  }
  return next
}

export function formatSpan(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`
}
