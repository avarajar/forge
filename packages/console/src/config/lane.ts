import type { CWSession, SessionStateEntry, TaskReviewState } from '@forge-dev/core'
import { needsYou, projectOf, sessionKey } from './types.js'

type States = Record<string, SessionStateEntry>

// sessions that need the user, longest wait first, optionally within one project
export function laneSessions(spaces: CWSession[], states: States, project?: string | null): CWSession[] {
  return spaces
    .filter(s => needsYou(states[sessionKey(s)]) && (project == null || projectOf(s) === project))
    .sort((x, y) => {
      const dx = states[sessionKey(x)]!.since - states[sessionKey(y)]!.since
      if (dx !== 0) return dx
      const kx = sessionKey(x), ky = sessionKey(y)
      return kx < ky ? -1 : kx > ky ? 1 : 0
    })
}

export function stateCounts(spaces: CWSession[], states: States): { need: number; working: number; idle: number } {
  const counts = { need: 0, working: 0, idle: 0 }
  for (const s of spaces) {
    const entry = states[sessionKey(s)]
    if (needsYou(entry)) counts.need++
    else if (entry?.state === 'working') counts.working++
    else counts.idle++
  }
  return counts
}

// the one action a row offers, by what the session is doing
export function rowVerb(entry: SessionStateEntry | undefined, review?: TaskReviewState | null): { label: string; key?: string } {
  if (entry?.state === 'permission') return { label: 'Approve', key: '1' }
  if (entry?.state === 'waiting') return { label: 'Reply', key: 'R' }
  if (entry && (entry.state === 'error' || entry.state === 'working' || (entry.state === 'exited' && (entry.exitCode ?? 0) !== 0))) {
    return { label: 'Open' }
  }
  if (review?.pr.status === 'found' && review.pr.state === 'MERGED') return { label: 'Close' }
  return { label: 'Resume' }
}

export function formatWait(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (h > 0) return `${h} h ${m} m`
  if (m > 0) return `${m} m ${total % 60} s`
  return `${total} s`
}

export const docTitle = (need: number): string => (need > 0 ? `${need} need you · Forge` : 'Forge')

// keys typed here belong to the field or terminal, not to shortcuts
export function isTypingTarget(el: EventTarget | null): boolean {
  const node = el as Partial<Element> | null
  if (!node) return false
  const tag = node.tagName?.toUpperCase()
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if ((node as { isContentEditable?: boolean }).isContentEditable) return true
  return Boolean(node.closest?.('.xterm'))
}
