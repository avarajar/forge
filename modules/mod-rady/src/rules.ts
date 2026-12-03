// Rady's rules: where each session stands, worked out from what Orky already serves. Pure: no fetch, no DOM.

export const DAY = 86_400_000
const TICKET_RE = /\b([A-Z][A-Z0-9]+-\d+)\b/
// a merge into one of these means the work shipped; anything else (develop, uat, staging) is still in QA
const DELIVERED_BASE = /^(main|master|production|prod|release\/.+|v\d.*)$/i

export type PullRequest =
  | { status: 'found'; number: number; url: string; state: 'OPEN' | 'MERGED' | 'CLOSED'; isDraft: boolean; baseRefName: string; checks: 'passing' | 'failing' | 'pending' | 'none'; review: 'APPROVED' | 'CHANGES_REQUESTED' | 'REVIEW_REQUIRED' | null }
  | { status: 'none' }
  | { status: 'unavailable'; reason?: string }

export interface Review {
  branch: string | null
  commits: number | null
  upstream: string | null
  unpushed: number | null
  uncommitted: number
  diff: { files: number; insertions: number; deletions: number } | null
  pr: PullRequest
  closeWarnings: string[]
}

// a PR that names the ticket in its title: teams that merge through other branches never open one from the task's
export interface RelatedPr { number: number; title: string; state: 'OPEN' | 'MERGED' | 'CLOSED'; baseRefName: string; headRefName: string; url: string; mergedAt?: string | null }

export interface Space {
  project: string
  sessionDir: string
  type: string
  status: 'active' | 'done'
  task?: string
  pr?: string
  account?: string
  harness?: string
  source_url?: string
  worktree?: string
  firstPrompt?: string
  created: string
  last_opened: string
  closed?: string
}

export interface Live { state: string; since: number; source: string }

export interface Session extends Space {
  key: string
  live: Live | null
  review: Review | null
  related?: RelatedPr[]
  ticket: string | null
  title: string
  subtitle?: string
}

export interface Decision { kind: 'snooze' | 'paused' | 'discarded'; project: string; sessionDir: string; title: string; note: string; at: number; until: number | null }

export interface Answer { done: string; missing: string; recommendation: string; why: string; next: string; at: number; costUsd: number | null }

export interface KiokuStatus {
  projects?: Record<string, { name: string; tier: string }[]>
  activity?: { title: string; brain: string; date: string }[]
}

export interface RadyData {
  at: number
  sessions: Session[]
  kioku: KiokuStatus | null
  decisions: Record<string, Decision>
  answers: Record<string, Answer>
  skipped: number
}

export type BlockKind =
  | 'permission' | 'waiting' | 'error' | 'ci' | 'changes'
  | 'unreviewed' | 'unpushed' | 'uncommitted' | 'no-pr'
  | 'qa' | 'delivered' | 'merged' | 'closed-pr'

export interface Block { kind: BlockKind; since: number | null; count?: number }

export type Column = 'waiting' | 'halfDone' | 'qa' | 'ready' | 'parked'

export interface Item { s: Session; col: Column; blocks: Block[]; decision?: Decision }

export interface Note { title: string; meta: string; date: number }

export interface ProjectSummary {
  name: string
  items: Item[]
  closed: Session[]
  // active sessions with nothing to decide
  running: Session[]
  usesTickets: boolean
  chain: { name: string; tier: string }[]
  notes: Note[]
  last: number
}

export const ts = (v: string | null | undefined): number => (v ? new Date(v).getTime() : NaN)

export function ticketOf(s: Space, review: Review | null): string | null {
  const fromUrl = s.source_url ? decodeURIComponent(s.source_url).split('/').find(p => TICKET_RE.test(p)) : undefined
  for (const t of [s.task, fromUrl, review?.branch?.toUpperCase()]) {
    const m = t ? TICKET_RE.exec(t) : null
    if (m) return m[1]
  }
  return null
}

export function titleOf(s: Space): string {
  if (s.type === 'general') return s.firstPrompt ? s.firstPrompt.slice(0, 70) : 'General session'
  if (s.type === 'review') return `Review PR #${s.task || s.pr}`
  return s.task || s.pr || s.sessionDir
}

// a related PR's title without its "[UAT]" tag and the ticket key, the human name of the work
export function subtitleFrom(title: string, ticket: string | null): string {
  let t = title.replace(/^\[[^\]]*\]\s*/, '')
  if (ticket) t = t.replace(new RegExp(`^${ticket}[:\\s-]*`, 'i'), '')
  return t.trim()
}

export interface Stage { kind: 'delivered' | 'qa' | 'open'; label: string; pr: RelatedPr }

export function stageOf(s: Session): Stage | null {
  const rel = s.related ?? []
  const merged = rel.filter(p => p.state === 'MERGED')
  const shipped = merged.find(p => DELIVERED_BASE.test(p.baseRefName))
  if (shipped) return { kind: 'delivered', label: `#${shipped.number} → ${shipped.baseRefName}`, pr: shipped }
  if (merged.length) return { kind: 'qa', label: merged.map(p => `#${p.number} → ${p.baseRefName}`).join(', '), pr: merged[0] }
  const open = rel.find(p => p.state === 'OPEN')
  if (open) return { kind: 'open', label: `#${open.number} open → ${open.baseRefName}`, pr: open }
  return null
}

const LIVE: Record<string, BlockKind> = { permission: 'permission', waiting: 'waiting', error: 'error' }

// the column a session belongs in, or null when it needs nothing; every session lands in at most one
export function classify(s: Session, now: number): { col: Exclude<Column, 'parked'>; blocks: Block[] } | null {
  if (s.status !== 'active' || (s.type === 'general' && !s.live)) return null
  const pr = s.review?.pr
  const quiet = now - ts(s.last_opened)
  const lastTouched = ts(s.last_opened)
  const stage = stageOf(s)

  if (stage?.kind === 'delivered' && !s.live) return { col: 'ready', blocks: [{ kind: 'delivered', since: ts(stage.pr.mergedAt) || lastTouched }] }
  if (pr?.status === 'found' && pr.state !== 'OPEN' && !s.live) return { col: 'ready', blocks: [{ kind: pr.state === 'MERGED' ? 'merged' : 'closed-pr', since: lastTouched }] }

  const urgent: Block[] = []
  if (s.live && LIVE[s.live.state]) urgent.push({ kind: LIVE[s.live.state], since: s.live.since })
  if (pr?.status === 'found' && pr.state === 'OPEN') {
    if (pr.checks === 'failing') urgent.push({ kind: 'ci', since: null })
    if (pr.review === 'CHANGES_REQUESTED') urgent.push({ kind: 'changes', since: null })
  }
  if (urgent.length) return { col: 'waiting', blocks: urgent }
  if (s.live) return null

  const left: Block[] = []
  if (pr?.status === 'found' && pr.state === 'OPEN' && !pr.isDraft && pr.review !== 'APPROVED' && quiet > DAY) left.push({ kind: 'unreviewed', since: lastTouched })
  // a branch never pushed has no upstream: all its commits are only on this machine
  const unpushed = s.review ? (s.review.unpushed ?? (s.review.upstream ? 0 : s.review.commits ?? 0)) : 0
  if (unpushed > 0 && quiet > DAY) left.push({ kind: 'unpushed', since: lastTouched, count: unpushed })
  else if ((s.review?.uncommitted ?? 0) > 0 && quiet > DAY) left.push({ kind: 'uncommitted', since: lastTouched })
  // merged into develop or uat: waiting for QA, nothing to do
  if (stage?.kind === 'qa' && !s.review?.uncommitted) return { col: 'qa', blocks: [{ kind: 'qa', since: ts(stage.pr.mergedAt) || lastTouched }] }
  // a PR open from another branch: it moved on
  if (stage && !s.review?.unpushed && !s.review?.uncommitted) return null
  if (!left.length && pr?.status === 'none' && (s.review?.commits ?? 0) > 0 && unpushed === 0 && quiet > 2 * DAY) left.push({ kind: 'no-pr', since: lastTouched })
  return left.length ? { col: 'halfDone', blocks: left } : null
}

function isParked(d: Decision | undefined, now: number): boolean {
  return !!d && (d.kind === 'paused' || (d.kind === 'snooze' && (d.until ?? 0) > now))
}

export function summarize(data: RadyData, periodDays: number, now: number): ProjectSummary[] {
  const from = now - periodDays * DAY
  const by = new Map<string, ProjectSummary>()
  for (const s of data.sessions) {
    const touched = Math.max(ts(s.last_opened) || 0, ts(s.closed) || 0, s.live ? now : 0)
    if (touched < from) continue
    let p = by.get(s.project)
    if (!p) by.set(s.project, (p = { name: s.project, items: [], closed: [], running: [], usesTickets: false, chain: [], notes: [], last: 0 }))
    p.last = Math.max(p.last, touched)
    if (s.status === 'done') {
      if (ts(s.closed) >= from) p.closed.push(s)
      continue
    }
    const at = classify(s, now)
    const decision = data.decisions[s.key]
    // a parked session leaves its column, except when it needs you this minute
    if (at && at.col !== 'waiting' && isParked(decision, now)) p.items.push({ s, col: 'parked', blocks: at.blocks, decision })
    else if (at) p.items.push({ s, col: at.col, blocks: at.blocks })
    else if (s.type !== 'general') p.running.push(s)
  }
  const k = data.kioku
  return [...by.values()].map(p => {
    const sessions = [...p.items.map(i => i.s), ...p.running, ...p.closed].filter(s => s.type !== 'general' && s.type !== 'review')
    // only project and team brains: the personal brain holds corrections and preferences, never a project's log
    const chain = (k?.projects?.[p.name] ?? []).filter(b => b.tier !== 'personal')
    const kioku = (k?.activity ?? []).filter(a => chain.some(b => b.name === a.brain)).slice(0, 4).map(a => ({ title: a.title, meta: a.brain, date: ts(a.date) }))
    const discards = Object.values(data.decisions)
      .filter(d => d.kind === 'discarded' && d.project === p.name && d.at >= from)
      .map(d => ({ title: `Discarded: ${d.title || d.sessionDir}${d.note ? ` (${d.note})` : ''}`, meta: 'Rady', date: d.at }))
    return { ...p, usesTickets: sessions.some(s => s.ticket), chain, notes: [...discards, ...kioku].sort((a, b) => b.date - a.date) }
  }).sort((a, b) => weightOf(b) - weightOf(a) || b.last - a.last)
}

function weightOf(p: ProjectSummary): number {
  return p.items.reduce((n, i) => n + ({ waiting: 100, halfDone: 10, ready: 1, qa: 0, parked: 0 }[i.col]), 0)
}

// the order across columns: what blocks an agent first, then what has been still the longest
export function weight(item: Item, now: number): number {
  const quietDays = (now - ts(item.s.last_opened)) / DAY
  if (item.col === 'waiting') return 1000 + (item.s.live ? 100 : 0)
  if (item.col === 'halfDone') return 500 + Math.min(quietDays, 30) * 10
  if (item.col === 'ready') return 100
  return 0
}

export function ago(ms: number | null | undefined, now: number): string {
  if (!ms || Number.isNaN(ms)) return '—'
  const d = now - ms
  if (d < 3_600_000) return `${Math.max(1, Math.round(d / 60_000))} min`
  if (d < DAY) return `${Math.round(d / 3_600_000)} h`
  const days = Math.floor(d / DAY)
  const hrs = Math.floor((d % DAY) / 3_600_000)
  return hrs && days < 7 ? `${days} d ${hrs} h` : `${days} d`
}

export function dur(ms: number): string {
  if (!ms || Number.isNaN(ms) || ms < 0) return '—'
  if (ms < DAY) return `${Math.max(1, Math.round(ms / 3_600_000))} h`
  return `${(ms / DAY).toFixed(1)} d`
}

export function median(xs: number[]): number {
  if (!xs.length) return NaN
  const a = [...xs].sort((x, y) => x - y)
  const m = a.length >> 1
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

// the console's projectHue: a hash of the name onto --project-1..6
export function hueVar(name: string): string {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return `var(--project-${(h % 6) + 1})`
}

// what happened, in plain words, never the rule that caught it
export function plain(item: Item, now: number): string {
  const { s } = item
  const b = item.blocks[0]
  if (item.col === 'parked' && item.decision) {
    if (item.decision.kind === 'paused') return item.decision.note ? `Paused: ${item.decision.note}` : 'Paused on purpose'
    return `Back in ${dur((item.decision.until ?? now) - now)}`
  }
  const age = ago(b?.since ?? ts(s.last_opened), now)
  const stage = stageOf(s)
  switch (b?.kind) {
    case 'permission': return 'The agent is asking for permission'
    case 'waiting': return 'The agent finished and is waiting for your reply'
    case 'error': return 'The session hit an error'
    case 'ci': return 'Checks are failing on your PR'
    case 'changes': return 'Changes were requested on the PR'
    case 'unreviewed': return s.type === 'review' ? `The PR has waited for your review for ${age}` : `Nobody has reviewed your PR in ${age}`
    case 'unpushed': return `${b.count} commit${b.count === 1 ? '' : 's'} only on this machine`
    case 'uncommitted': return `Uncommitted changes, untouched for ${age}`
    case 'no-pr': return 'Pushed, but no PR yet'
    case 'qa': return stage ? `Already in ${stage.label.replace(/#\d+ → /g, '')}` : 'Waiting for QA'
    case 'delivered': return stage ? `Already merged into ${stage.pr.baseRefName}` : 'Already merged'
    case 'merged': return 'The PR is merged'
    case 'closed-pr': return 'The PR was closed without merging'
    default: return ''
  }
}

export function why(item: Item, now: number): string {
  switch (item.col) {
    case 'waiting': return 'An agent or a review is stopped until you act. This is what holds work back right now.'
    case 'halfDone': return `No agent is running and work was left half done. Nobody has touched it for ${ago(ts(item.s.last_opened), now)}.`
    case 'qa': return 'Not forgotten: the change already reached the test branches. Once it reaches main it moves to Ready to close on its own.'
    case 'ready': return 'The work is delivered. All that is left is closing the session to free its folder.'
    case 'parked': return item.decision?.kind === 'paused' ? 'You paused it on purpose. It does not count as pending.' : 'You snoozed it. It comes back when the time is up.'
  }
}

export type ActionKind = 'respond' | 'continue' | 'snooze' | 'pause' | 'reactivate' | 'close' | 'discard'

export const ACTIONS: { kind: ActionKind; label: string; hint: string }[] = [
  { kind: 'respond', label: 'Respond', hint: 'Opens the session where the agent is waiting.' },
  { kind: 'continue', label: 'Continue', hint: 'Picks it up with a message for the agent; you send it.' },
  { kind: 'snooze', label: 'Snooze', hint: 'Leaves the board and comes back when you choose.' },
  { kind: 'pause', label: 'Paused on purpose', hint: 'Out of the flow until you pick it up again.' },
  { kind: 'reactivate', label: 'Reactivate', hint: 'Goes back to the column it belongs in.' },
  { kind: 'close', label: 'Close', hint: 'Closes the session with cw --done.' },
  { kind: 'discard', label: 'Discard', hint: 'Closes the session and notes why.' },
]

export function mainAction(item: Item): ActionKind | null {
  return ({ waiting: 'respond', halfDone: 'continue', ready: 'close', parked: 'reactivate', qa: null } as const)[item.col]
}

// every action is reachable from every column; only the ones that make no sense there are left out
export function actionsFor(item: Item, skip: ActionKind | null) {
  return ACTIONS.filter(a => a.kind !== skip
    && !(a.kind === 'respond' && item.col !== 'waiting')
    && !(a.kind === 'reactivate' && item.col !== 'parked')
    && !((a.kind === 'pause' || a.kind === 'snooze') && item.col === 'parked'))
}

// what closing would put at risk, from Orky's own close warnings
export function closeRisk(s: Session): string[] {
  const w = s.review?.closeWarnings ?? []
  const out: string[] = []
  if (w.includes('uncommitted')) out.push('it has uncommitted changes')
  if (w.includes('unpushed') && !(s.related ?? []).some(p => p.state === 'MERGED')) out.push('it has commits that were never pushed')
  if (w.includes('pr-open')) out.push('its PR is still open')
  return out
}
