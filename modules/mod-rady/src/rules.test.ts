import { describe, it, expect } from 'vitest'
import { actionsFor, ago, classify, closeRisk, DAY, mainAction, plain, stageOf, subtitleFrom, summarize, ticketOf, weight, type Item, type RadyData, type RelatedPr, type Review, type Session } from './rules'

const NOW = Date.parse('2026-12-03T12:00:00Z')
const daysAgo = (n: number) => new Date(NOW - n * DAY).toISOString()

const review = (over: Partial<Review> = {}): Review => ({ branch: 'feature/web-1-x', commits: 1, upstream: 'origin/feature/web-1-x', unpushed: 0, uncommitted: 0, diff: null, pr: { status: 'none' }, closeWarnings: [], ...over })
const openPr = (over: Record<string, unknown> = {}) => ({ status: 'found' as const, number: 7, url: 'https://github.com/o/r/pull/7', state: 'OPEN' as const, isDraft: false, baseRefName: 'main', checks: 'passing' as const, review: 'REVIEW_REQUIRED' as const, ...over })
const rel = (over: Partial<RelatedPr> = {}): RelatedPr => ({ number: 11, title: '[UAT] WEB-1: Fix login', state: 'MERGED', baseRefName: 'uat', headRefName: 'merge/web-1-to-uat', url: 'https://github.com/o/r/pull/11', mergedAt: daysAgo(1), ...over })
const session = (over: Partial<Session> = {}): Session => ({
  project: 'shop', sessionDir: 'task-WEB-1', type: 'task', status: 'active', task: 'WEB-1', created: daysAgo(10), last_opened: daysAgo(3),
  key: 'shop::task-WEB-1', live: null, review: review(), ticket: 'WEB-1', title: 'WEB-1', ...over,
})

describe('ticketOf', () => {
  it('reads the key from the task, then the issue URL, then the branch', () => {
    expect(ticketOf({ ...session(), task: 'ABC-6915' }, null)).toBe('ABC-6915')
    expect(ticketOf({ ...session(), task: 'local-setup', source_url: 'https://linear.app/x/issue/APP-311/login' }, null)).toBe('APP-311')
    expect(ticketOf({ ...session(), task: 'oa' }, review({ branch: 'feature/abc-9355-export-report' }))).toBe('ABC-9355')
    expect(ticketOf({ ...session(), task: 'redesign' }, review({ branch: 'feat/redesign' }))).toBeNull()
  })
})

describe('stageOf and subtitleFrom', () => {
  it('a merge into uat or develop is QA, into main or a release is delivered', () => {
    expect(stageOf(session({ related: [rel(), rel({ number: 10, baseRefName: 'develop' })] }))?.kind).toBe('qa')
    expect(stageOf(session({ related: [rel({ baseRefName: 'main' })] }))?.kind).toBe('delivered')
    expect(stageOf(session({ related: [rel({ baseRefName: 'release/v1.6.1' })] }))?.kind).toBe('delivered')
    expect(stageOf(session({ related: [rel({ state: 'OPEN', mergedAt: null })] }))?.kind).toBe('open')
    expect(stageOf(session())).toBeNull()
  })
  it('drops the bracket tag and the ticket from a PR title', () => {
    expect(subtitleFrom('[UAT] WEB-1: Fix login', 'WEB-1')).toBe('Fix login')
    expect(subtitleFrom('Fix login', null)).toBe('Fix login')
  })
})

describe('classify', () => {
  it('a live session asking for permission waits on you', () => {
    expect(classify(session({ live: { state: 'permission', since: NOW - 60_000, source: 'hook' } }), NOW)?.col).toBe('waiting')
  })
  it('failing checks or requested changes wait on you even with no agent running', () => {
    expect(classify(session({ review: review({ pr: openPr({ checks: 'failing' }) }) }), NOW)?.blocks[0].kind).toBe('ci')
    expect(classify(session({ review: review({ pr: openPr({ review: 'CHANGES_REQUESTED' }) }) }), NOW)?.blocks[0].kind).toBe('changes')
  })
  it('a quiet PR without review, commits never pushed, or uncommitted changes are half done', () => {
    expect(classify(session({ review: review({ pr: openPr() }) }), NOW)?.blocks[0].kind).toBe('unreviewed')
    expect(classify(session({ review: review({ upstream: null, unpushed: null, commits: 3 }) }), NOW)?.blocks[0]).toMatchObject({ kind: 'unpushed', count: 3 })
    expect(classify(session({ review: review({ uncommitted: 4 }) }), NOW)?.blocks[0].kind).toBe('uncommitted')
    expect(classify(session({ review: review({ commits: 2 }) }), NOW)?.blocks[0].kind).toBe('no-pr')
  })
  it('a branch merged into uat through a merge branch is in QA, not half done', () => {
    expect(classify(session({ review: review({ commits: 2 }), related: [rel()] }), NOW)?.col).toBe('qa')
  })
  it('a merged own PR, or a related one merged into main, is ready to close', () => {
    expect(classify(session({ review: review({ pr: openPr({ state: 'MERGED' }) }) }), NOW)?.col).toBe('ready')
    expect(classify(session({ related: [rel({ baseRefName: 'main' })] }), NOW)?.col).toBe('ready')
  })
  it('recent work, a working agent, a closed session and a general session without a terminal need nothing', () => {
    expect(classify(session({ last_opened: new Date(NOW - 3_600_000).toISOString(), review: review({ uncommitted: 2 }) }), NOW)).toBeNull()
    expect(classify(session({ live: { state: 'working', since: NOW, source: 'hook' }, review: review({ uncommitted: 2 }) }), NOW)).toBeNull()
    expect(classify(session({ status: 'done' }), NOW)).toBeNull()
    expect(classify(session({ type: 'general', review: null }), NOW)).toBeNull()
  })
})

const data = (sessions: Session[], over: Partial<RadyData> = {}): RadyData => ({ at: NOW, sessions, kioku: null, decisions: {}, answers: {}, skipped: 0, ...over })

describe('summarize', () => {
  it('puts each active session in at most one column and counts the rest as running', () => {
    const half = session({ review: review({ uncommitted: 2 }) })
    const quietOk = session({ key: 'shop::task-WEB-2', sessionDir: 'task-WEB-2', task: 'WEB-2', ticket: 'WEB-2', review: review({ commits: 0 }) })
    const [p] = summarize(data([half, quietOk]), 14, NOW)
    expect(p.items.map(i => [i.s.key, i.col])).toEqual([['shop::task-WEB-1', 'halfDone']])
    expect(p.running.map(s => s.key)).toEqual(['shop::task-WEB-2'])
  })
  it('a snoozed or paused session moves to parked, but one that waits on you stays', () => {
    const half = session({ review: review({ uncommitted: 2 }) })
    const snoozed = { kind: 'snooze' as const, project: 'shop', sessionDir: 'task-WEB-1', title: '', note: '', at: NOW, until: NOW + DAY }
    expect(summarize(data([half], { decisions: { [half.key]: snoozed } }), 14, NOW)[0].items[0].col).toBe('parked')
    const expired = { ...snoozed, until: NOW - 1 }
    expect(summarize(data([half], { decisions: { [half.key]: expired } }), 14, NOW)[0].items[0].col).toBe('halfDone')
    const asking = session({ live: { state: 'permission', since: NOW, source: 'hook' } })
    expect(summarize(data([asking], { decisions: { [asking.key]: { ...snoozed, kind: 'paused' } } }), 14, NOW)[0].items[0].col).toBe('waiting')
  })
  it('leaves out sessions untouched in the period and reads only project and team brains', () => {
    const old = session({ last_opened: daysAgo(40) })
    expect(summarize(data([old]), 14, NOW)).toEqual([])
    const kioku = { projects: { shop: [{ name: 'me', tier: 'personal' }, { name: 'shop-brain', tier: 'project' }] }, activity: [{ title: 'Personal note', brain: 'me', date: daysAgo(1) }, { title: 'Prices live on the server', brain: 'shop-brain', date: daysAgo(1) }] }
    const [p] = summarize(data([session()], { kioku }), 14, NOW)
    expect(p.notes.map(n => n.title)).toEqual(['Prices live on the server'])
  })
  it('notes discards with their reason in the log', () => {
    const decisions = { 'shop::task-WEB-9': { kind: 'discarded' as const, project: 'shop', sessionDir: 'task-WEB-9', title: 'Old spike', note: 'superseded', at: NOW - DAY, until: null } }
    const [p] = summarize(data([session()], { decisions }), 14, NOW)
    expect(p.notes[0].title).toBe('Discarded: Old spike (superseded)')
  })
})

const item = (over: Partial<Item> = {}): Item => ({ s: session(), col: 'halfDone', blocks: [{ kind: 'uncommitted', since: NOW - 3 * DAY }], ...over })

describe('actions', () => {
  it('every column offers Close, and the main action follows the column', () => {
    for (const col of ['waiting', 'halfDone', 'qa', 'ready', 'parked'] as const) {
      expect(actionsFor(item({ col }), null).some(a => a.kind === 'close')).toBe(true)
    }
    expect(mainAction(item({ col: 'waiting' }))).toBe('respond')
    expect(mainAction(item({ col: 'qa' }))).toBeNull()
    expect(actionsFor(item({ col: 'parked' }), null).map(a => a.kind)).toEqual(['continue', 'reactivate', 'close', 'discard'])
  })
  it('warns before closing work that is not safe', () => {
    expect(closeRisk(session({ review: review({ closeWarnings: ['uncommitted', 'unpushed'] }) }))).toEqual(['it has uncommitted changes', 'it has commits that were never pushed'])
    expect(closeRisk(session({ review: review({ closeWarnings: ['unpushed'] }), related: [rel()] }))).toEqual([])
  })
})

describe('words and order', () => {
  it('says what happened in plain words, and reads a review the right way round', () => {
    expect(plain(item({ blocks: [{ kind: 'no-pr', since: null }] }), NOW)).toBe('Pushed, but no PR yet')
    expect(plain(item({ s: session({ type: 'review' }), blocks: [{ kind: 'unreviewed', since: NOW - 8 * DAY }] }), NOW)).toBe('The PR has waited for your review for 8 d')
    expect(plain(item({ col: 'qa', s: session({ related: [rel()] }), blocks: [{ kind: 'qa', since: null }] }), NOW)).toBe('Already in uat')
  })
  it('ranks what waits on you above what was left, and older leftovers first', () => {
    const waiting = item({ col: 'waiting' })
    const old = item({ s: session({ last_opened: daysAgo(9) }) })
    const recent = item({ s: session({ last_opened: daysAgo(2) }) })
    expect(weight(waiting, NOW)).toBeGreaterThan(weight(old, NOW))
    expect(weight(old, NOW)).toBeGreaterThan(weight(recent, NOW))
  })
  it('formats ages without a 24 h remainder', () => {
    expect(ago(NOW - (DAY + 23.9 * 3_600_000), NOW)).toBe('1 d 23 h')
  })
})
