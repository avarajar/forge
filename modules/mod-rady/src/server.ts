import { homedir } from 'node:os'
import { join } from 'node:path'
import { defineModule, defineRoute, ModuleError, type ForgeContext, type SessionInfo } from '@forge-dev/sdk'
import { namesTicket, parseAnswer, promptFor, sessionKey, TICKET_KEY, type Facts } from './explain'

const DAY = 86_400_000
const KINDS = new Set(['snooze', 'paused', 'discarded'])
const MODELS = new Set(['haiku', 'sonnet', 'opus'])
const RELATED_TTL = 10 * 60_000

interface RelatedEntry { at: number; prs: unknown[] }
const related = new Map<string, RelatedEntry>()

function keyOrThrow(body: unknown) {
  const k = sessionKey(body)
  if (!k) throw new ModuleError('bad_request', 'project and sessionDir are required')
  return k
}

async function findSession(ctx: ForgeContext, project: string, sessionDir: string): Promise<SessionInfo> {
  const s = (await ctx.sessions.list()).find(x => x.project === project && x.sessionDir === sessionDir)
  if (!s) throw new ModuleError('not_found', `${project}::${sessionDir} is not a CW session`)
  return s
}

async function git(ctx: ForgeContext, cwd: string, args: string[]): Promise<string> {
  try {
    const r = await ctx.shell.exec('git', args, { cwd, timeoutMs: 8000 })
    return r.exitCode === 0 ? r.output.trim() : ''
  } catch { return '' }
}

// what the agent reads: git facts and the task notes, never terminal text
async function factsFor(ctx: ForgeContext, s: SessionInfo, pr: unknown): Promise<Facts> {
  const wt = s.worktreePath
  const facts: Facts = { branch: '', log: '', status: '', ahead: '', notes: '', pr: typeof pr === 'string' ? pr.slice(0, 300) : '' }
  if (wt) {
    facts.branch = await git(ctx, wt, ['rev-parse', '--abbrev-ref', 'HEAD'])
    facts.log = await git(ctx, wt, ['log', '-12', '--format=%h %ar %s'])
    facts.status = (await git(ctx, wt, ['status', '--short'])).split('\n').slice(0, 30).join('\n')
    facts.ahead = await git(ctx, wt, ['rev-list', '--left-right', '--count', '@{u}...HEAD'])
  }
  try {
    facts.notes = (await ctx.fs.read(join(homedir(), '.cw', 'sessions', s.project, s.sessionDir, 'TASK_NOTES.md'))).slice(0, 4000)
  } catch { /* a session without notes */ }
  return facts
}

export default defineModule({
  routes: [
    defineRoute({
      method: 'GET', path: '/decisions',
      handler: async (_req, ctx) => {
        const decisions: Record<string, unknown> = {}
        for (const k of await ctx.storage.list('decision:')) decisions[k.slice('decision:'.length)] = await ctx.storage.get(k)
        const answers: Record<string, unknown> = {}
        for (const k of await ctx.storage.list('answer:')) answers[k.slice('answer:'.length)] = await ctx.storage.get(k)
        return { decisions, answers }
      },
    }),
    defineRoute({
      method: 'POST', path: '/decide',
      handler: async (req, ctx) => {
        const { key, project, sessionDir } = keyOrThrow(req.body)
        const body = (req.body ?? {}) as Record<string, unknown>
        const kind = String(body.kind ?? '')
        if (kind === 'clear') { await ctx.storage.delete(`decision:${key}`); return { ok: true } }
        if (!KINDS.has(kind)) throw new ModuleError('bad_request', 'kind must be snooze, paused, discarded or clear')
        const days = Number(body.days)
        const decision = {
          kind, project, sessionDir,
          title: String(body.title ?? '').slice(0, 200),
          note: String(body.note ?? '').slice(0, 500),
          at: Date.now(),
          until: kind === 'snooze' ? Date.now() + (days > 0 && days <= 60 ? days : 3) * DAY : null,
        }
        await ctx.storage.set(`decision:${key}`, decision)
        return { ok: true, decision }
      },
    }),
    defineRoute({
      method: 'POST', path: '/explain',
      handler: async (req, ctx) => {
        const { key, project, sessionDir } = keyOrThrow(req.body)
        const body = (req.body ?? {}) as Record<string, unknown>
        const s = await findSession(ctx, project, sessionDir)
        if (!s.account) throw new ModuleError('bad_request', 'the session has no CW account to run the agent under')
        const facts = await factsFor(ctx, s, body.pr)
        const model = typeof ctx.settings.model === 'string' && MODELS.has(ctx.settings.model) ? ctx.settings.model : 'haiku'
        const res = await ctx.agent.run({ account: s.account, prompt: promptFor(s, facts, String(body.why ?? '')), model, allowedTools: [], timeoutMs: 120_000 })
        const answer = { ...parseAnswer(res.text), at: Date.now(), costUsd: res.costUsd ?? null }
        await ctx.storage.set(`answer:${key}`, answer)
        return answer
      },
    }),
    defineRoute({
      method: 'POST', path: '/continue',
      handler: async (req, ctx) => {
        const { project, sessionDir } = keyOrThrow(req.body)
        const text = String(((req.body ?? {}) as Record<string, unknown>).text ?? '').trim()
        if (!text) throw new ModuleError('bad_request', 'text is required')
        if (text.length > 2000) throw new ModuleError('bad_request', 'text is too long')
        const result = await ctx.sessions.send(project, sessionDir, text)
        if (result === 'unsupported') throw new ModuleError('bad_request', 'only Claude Code sessions take a message')
        if (result === 'unavailable') throw new ModuleError('not_found', 'the session is not available')
        return { result }
      },
    }),
    defineRoute({
      // PRs that name the ticket: teams that merge through other branches (merge/<ticket>-to-uat) never open one from the task's branch
      method: 'POST', path: '/related',
      handler: async (req, ctx) => {
        const raw = ((req.body ?? {}) as Record<string, unknown>).items
        const items = Array.isArray(raw) ? raw.slice(0, 40) as Record<string, unknown>[] : []
        const out: Record<string, unknown[]> = {}
        let i = 0
        await Promise.all(Array.from({ length: 3 }, async () => {
          while (i < items.length) {
            const it = items[i++]
            const project = String(it.project ?? '')
            const ticket = String(it.ticket ?? '')
            if (!TICKET_KEY.test(ticket) || !project) continue
            const ck = `${project}::${ticket}`
            const hit = related.get(ck)
            if (hit && Date.now() - hit.at < RELATED_TTL) { out[ck] = hit.prs; continue }
            const dir = await ctx.projects.dir(project)
            if (!dir) continue
            try {
              const r = await ctx.shell.exec('gh', ['pr', 'list', '--search', `${ticket} in:title`, '--state', 'all', '--limit', '10', '--json', 'number,title,state,baseRefName,headRefName,url,mergedAt'], { cwd: dir, timeoutMs: 15_000 })
              if (r.exitCode !== 0) continue
              const prs = (JSON.parse(r.output) as { title: string }[]).filter(p => namesTicket(p.title, ticket))
              related.set(ck, { at: Date.now(), prs })
              out[ck] = prs
            } catch { /* gh missing, not a GitHub repository, or rate limited */ }
          }
        }))
        return { related: out }
      },
    }),
  ],
})
