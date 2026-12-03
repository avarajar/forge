// Reads what Orky already serves: sessions, live states, review state (git and PR), Kioku, and Rady's own decisions.
import { useEffect, useState } from 'preact/hooks'
import { subtitleFrom, ticketOf, titleOf, ts, type Answer, type Decision, type KiokuStatus, type Live, type RadyData, type RelatedPr, type Review, type Session, type Space } from './rules'

// review-state calls gh; only the most recent active sessions are read
export const REVIEW_CAP = 40
const FRESH_MS = 30_000

async function getJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { credentials: 'same-origin', ...init })
  if (!r.ok) throw new Error(`${url} answered ${r.status}`)
  return r.json() as Promise<T>
}

async function mapLimit<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<(R | null)[]> {
  const out: (R | null)[] = new Array(items.length).fill(null)
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++
      try { out[k] = await fn(items[k]) } catch { out[k] = null }
    }
  }))
  return out
}

let cache: RadyData | null = null
let inflight: Promise<RadyData> | null = null

export async function loadRady(force = false): Promise<RadyData> {
  if (cache && !force && Date.now() - cache.at < FRESH_MS) return cache
  if (inflight) return inflight
  inflight = (async () => {
    const [spaces, st, kioku, decided] = await Promise.all([
      getJSON<Space[]>('/api/cw/spaces'),
      getJSON<{ states?: Record<string, Live> }>('/api/cw/session-states'),
      getJSON<KiokuStatus>('/api/kioku/status').catch(() => null),
      getJSON<{ decisions: Record<string, Decision>; answers: Record<string, Answer> }>('/api/modules/rady/decisions').catch(() => ({ decisions: {}, answers: {} })),
    ])
    const states = st.states ?? {}
    const active = spaces.filter(s => s.status === 'active' && s.type !== 'login').sort((a, b) => ts(b.last_opened) - ts(a.last_opened))
    const withRepo = active.filter(s => s.type !== 'general')
    const toReview = withRepo.slice(0, REVIEW_CAP)
    const reviews = await mapLimit(toReview, 6, s => getJSON<Review>(`/api/cw/review-state/${encodeURIComponent(s.project)}/${encodeURIComponent(s.sessionDir)}`))
    const reviewBy = new Map(toReview.map((s, i) => [`${s.project}::${s.sessionDir}`, reviews[i]]))
    const sessions: Session[] = spaces.filter(s => s.type !== 'login').map(s => {
      const key = `${s.project}::${s.sessionDir}`
      const review = reviewBy.get(key) ?? null
      return { ...s, key, live: states[key] ?? null, review, ticket: ticketOf(s, review), title: titleOf(s) }
    })

    // tickets whose task branch has no PR: look for PRs that name the ticket (merge branches, cherry-picks)
    const lookups = sessions.filter(s => s.status === 'active' && s.ticket && s.review && s.review.pr.status !== 'found')
    if (lookups.length) {
      const res = await getJSON<{ related: Record<string, RelatedPr[]> }>('/api/modules/rady/related', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ items: lookups.map(s => ({ project: s.project, ticket: s.ticket })) }),
      }).catch(() => ({ related: {} as Record<string, RelatedPr[]> }))
      for (const s of lookups) s.related = res.related[`${s.project}::${s.ticket}`] ?? []
    }
    for (const s of sessions) {
      const title = s.related?.find(p => p.title)?.title
      if (title) s.subtitle = subtitleFrom(title, s.ticket)
    }
    cache = { at: Date.now(), sessions, kioku, decisions: decided.decisions ?? {}, answers: decided.answers ?? {}, skipped: Math.max(0, withRepo.length - REVIEW_CAP) }
    return cache
  })()
  try { return await inflight } finally { inflight = null }
}

export function useRady() {
  const [data, setData] = useState<RadyData | null>(cache)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const reload = async (force: boolean) => {
    setBusy(true)
    try { setData(await loadRady(force)); setError(null) } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  useEffect(() => {
    void reload(false)
    const t = setInterval(() => void reload(false), FRESH_MS)
    return () => clearInterval(t)
  }, [])
  return { data, error, busy, reload: () => reload(true) }
}
