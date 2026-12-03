import type { QuickType } from './types.js'
import type { McpMode } from './mcps.js'

// A spoken start, read with plain rules: "inicia una sesión general en orky saltando permisos".
// Whisper's text arrives with accents, punctuation and odd spellings of names, so words are
// compared through a rough Spanish/English sound key and a small edit distance.

export interface VoiceCommand {
  transcript: string
  type: QuickType
  // false when the type is only a default, so the clipboard's content may still change it
  typeSaid: boolean
  project?: string
  account?: string
  harness?: string
  model?: string
  skipPermissions: boolean
  // what /api/cw/start takes as the task: a PR number, a Linear link or a slug
  task?: string
  // the ticket id as said, for the card
  ticket?: string
  // the job as said, kept in TASK_NOTES.md
  description?: string
  // "with what I copied": the task comes from the clipboard
  clipboard: boolean
  // "sin MCPs", "solo los MCPs por defecto", "con todos los MCPs"; unsaid means the defaults
  mcps?: McpMode
  // "retoma", "continúa", "abre la sesión de…": open a session that is already running
  resume: boolean
}

// ticketPrefixes: Linear team keys seen in session names (ABC-123), so "abc 123" reads as a ticket
export interface VoiceKnown { projects: string[]; accounts: string[]; ticketPrefixes?: string[] }

interface Token { word: string; key: string; start: number; end: number }

// one character in, one out, so indices in the plain text point into the original
const plainOf = (text: string) => Array.from(text.toLowerCase(), ch => {
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
  return base.length === 1 ? base : ch.length === 1 ? ch : ' '
}).join('')

// how a word sounds, roughly: orqui, orki and orky all become orki
export const soundKey = (word: string) => word
  .replace(/[^a-z0-9]/g, '')
  .replace(/qu/g, 'k').replace(/c/g, 'k').replace(/y/g, 'i').replace(/z/g, 's').replace(/v/g, 'b').replace(/h/g, '')
  .replace(/(.)\1+/g, '$1')

function distance(a: string, b: string): number {
  if (a === b) return 0
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = row
  }
  return prev[b.length]
}

// short names must be heard exactly; longer ones forgive a letter or two
const allowed = (key: string) => key.length <= 4 ? 0 : key.length <= 8 ? 1 : 2

// words that mean something here, so they never stand alone for a name
const KEYWORDS = new Set([
  'review', 'revision', 'revisa', 'revisar', 'general', 'loop', 'bucle', 'tarea', 'task', 'ticket', 'issue', 'sesion', 'session',
  'pr', 'mcp', 'mcps', 'modelo', 'model', 'cuenta', 'account', 'permisos', 'permiso', 'permissions', 'inicia', 'iniciar', 'abre', 'abrir', 'crea', 'crear', 'start', 'open',
])
const PROJECT_ANCHORS = new Set(['proyecto', 'project', 'en', 'in', 'de', 'del', 'para', 'repo'])
const FILLER = new Set(['el', 'la', 'los', 'las', 'the', 'de', 'del', 'mi', 'my'])

const MODELS: Record<string, string> = { opus: 'opus', sonet: 'sonnet', aiku: 'haiku', fable: 'fable' }
const HARNESSES: Record<string, string> = { kodex: 'codex', klaude: 'claude', openkode: 'opencode' }

interface Match { start: number; end: number }

const SKIP_RE = /\b(?:(?:skip|s?esquip|eskip|salt|omit|ignor|bypass)[a-z]*|sin|without)\s+(?:(?:los|las|el|la|the|pedir|preguntar|ningun|any)\s+)*(?:permis|permission)[a-z]*|\byolo\b|\bdangerous[a-z]*|\bsin\s+preguntar\b/
const CLIPBOARD_RE = /\b(?:lo\s+que\s+(?:te\s+|tengo\s+|he\s+)?copi[a-z]*|lo\s+copiado|copiado|portapapeles|clipboard|what\s+i\s+copied)\b/
const PR_RE = /\b(?:pr|pull\s*request|pul\s*request|pe\s*erre|p\s+r)\s+(?:(?:numero|number|no|la|el)\s+)*#?(\d{1,6})\b/
const DEFAULT_MODEL_RE = /\b(?:(?:con|with)\s+)?(?:el\s+|the\s+)?(?:modelo\s+por\s+defecto|default\s+model|modelo\s+default)\b/
// "MCP's" reaches here as "mcp s"
const MCP = String.raw`(?:mcp(?:s|\s+s)?|m\s+c\s+p(?:s|\s+s)?|em\s*ce\s*pe(?:s|es)?)\b`
const MCP_NONE_RE = new RegExp(String.raw`\b(?:sin|without|no)\s+(?:(?:ningun|ninguno|ninguna|los|las|el|any|the)\s+)*${MCP}`)
const MCP_ALL_RE = new RegExp(String.raw`\b(?:(?:con|with)\s+)?(?:todos\s+los|all(?:\s+the)?)\s+${MCP}`)
const MCP_DEFAULTS_RE = new RegExp(String.raw`\b(?:(?:solo|solamente|only|just)\s+)?(?:(?:con|with)\s+)?(?:(?:los|the)\s+)?(?:${MCP}\s*(?:por\s+defecto|default|predeterminados?|basicos?)|(?:default|basic)\s+${MCP})`)
const NEW_RE = /\b(?:nueva|nuevo|new|otra|otro|another)\b/
const RESUME_RE = /\b(?:re[\s-]?tom[a-z]*|continu[a-z]*|sigue|seguir|resume|reanud[a-z]*|reabr[a-z]*|vuelve\s+a|volver\s+a|regresa\s+a)\b|\babr[a-z]*\s+la\s+(?:sesion|session|tarea|review|de)\b/
const LOOP_RE = /\b(?:loop|bucle)\b/
const REVIEW_RE = /\b(?:review|revision|revisa[a-z]*|revisar)\b/
const DEV_RE = /\b(?:tarea|task)\b/
const GENERAL_RE = /\bgeneral\b/
const JOB_RE = /\b(?:para|llamad[ao]|que\s+se\s+llame|called|named|to)\s+/g

// letters then digits: "mon 123", "M O N 123", "mon-123", "mon guion 123"
const TICKET_CANDIDATE_RE = /\b((?:[a-z]\s+){1,4}[a-z]|[a-z]{2,6})\s*(-|\s+(?:guion|dash|menos)\s+)?\s*(\d{1,6})\b/g
// words that may stand before a ticket id, a few words back: "una tarea en orky de MON 123"
const TICKET_ANCHORS = new Set(['ticket', 'tiquet', 'tiket', 'tickets', 'issue', 'incidencia', 'tarea', 'task', 'tarjeta', 'card', 'historia', 'story', 'linear'])
// never a team key, even after an anchor
const NOT_A_TEAM = new Set(['pr', 'para', 'con', 'las', 'los', 'una', 'uno', 'del', 'que', 'por', 'the', 'and', 'for', 'with', 'sin', 'mas', 'solo', 'opus', 'sonnet', 'sonet', 'haiku', 'fable', 'la', 'el', 'de', 'en', 'in', 'of', 'to', 'no', 'numero', 'number', 'version', 'sesion', 'session', 'review', 'tarea', 'task', 'loop', 'top', 'cada', 'every', 'hace', 'ago'])

function findTicket(plain: string, spoken = plain, prefixes: string[] = []): (Match & { id: string }) | null {
  const teams = new Set(prefixes.map(p => p.toLowerCase()))
  for (const m of plain.matchAll(TICKET_CANDIDATE_RE)) {
    const letters = m[1].replace(/\s+/g, '')
    if (NOT_A_TEAM.has(letters) || letters.length < 2) continue
    const start = m.index
    const raw = spoken.slice(start, start + m[1].length)
    const before = plain.slice(Math.max(0, start - 40), start).match(/[a-z]+/g) ?? []
    const anchored = before.slice(-5).some(w => TICKET_ANCHORS.has(w))
    const capitals = /^[A-Z](?:\s*[A-Z])+$/.test(raw)
    const dashed = m[2] === '-'
    if (anchored || capitals || dashed || teams.has(letters)) {
      return { id: `${letters.toUpperCase()}-${m[3]}`, start, end: start + m[0].length }
    }
  }
  return null
}

// Linear team keys among session names (ABC-9355, BE-30), in the order they appear
export function ticketPrefixesOf(sessions: Array<{ task?: string }>): string[] {
  return [...new Set(sessions.map(s => /^([A-Z]{2,6})-\d+$/.exec(s.task ?? '')?.[1]).filter((p): p is string => !!p))]
}

// a Linear id however whisper wrote it: "mon 123", "M O N 123", "MON-123"
export const voiceTicket = (text: string): string | null => findTicket(plainOf(text))?.id ?? null

// a bare Linear id becomes a link CW reads as a Linear ticket (it only uses the id)
export const linearLink = (id: string) => `https://linear.app/issue/${id}`
export const TICKET_ID_RE = /^[A-Z]{2,6}-\d{1,6}$/

const exec = (re: RegExp, plain: string): Match | null => {
  const m = re.exec(plain)
  return m ? { start: m.index, end: m.index + m[0].length } : null
}

// lexicographic: the first place two ranks differ decides
const before = (a: number[], b: number[]) => {
  const i = a.findIndex((v, x) => v !== b[x])
  return i >= 0 && a[i] < b[i]
}

// the name among `names` that a run of 1 to 3 words sounds like; words after "en" or "proyecto" go first
function findName(tokens: Token[], names: string[], used: (t: Token) => boolean, anchors: Set<string>, onlyAnchored = false): { name: string; from: number; to: number } | null {
  const keys = names.map(name => ({ name, key: soundKey(name.toLowerCase()) })).filter(k => k.key)
  let best: { name: string; from: number; to: number; rank: number[] } | null = null
  for (let i = 0; i < tokens.length; i++) {
    const anchored = i > 0 && anchors.has(tokens[i - 1].word) ? 0 : 1
    if (onlyAnchored && anchored) continue
    for (let n = 1; n <= 3 && i + n <= tokens.length; n++) {
      const run = tokens.slice(i, i + n)
      if (run.some(used)) break
      const key = run.map(t => t.key).join('')
      const onlyKeywords = run.every(t => KEYWORDS.has(t.word) || FILLER.has(t.word))
      for (const k of keys) {
        const d = distance(key, k.key)
        if (d > (onlyKeywords ? 0 : allowed(k.key))) continue
        const rank = [anchored, d, -k.key.length, n]
        if (!best || before(rank, best.rank)) best = { name: k.name, from: i, to: i + n, rank }
      }
    }
  }
  return best && { name: best.name, from: best.from, to: best.to }
}

const slugify = (plain: string) => plain.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '')

const TRAILING_RE = /(?:[\s,.;:!?]+(?:y|e|con|and|with|usando|using|el|la))*[\s,.;:!?]*$/
const LEADING_RE = /^[\s,.;:!?]+/

// whisper writes 11892 as "11.892" or "11,892"
// and glues it to the word before ("PR11892", "PR#11892")
const joinThousands = (text: string) => text
  .replace(/\b\d{1,3}(?:[.,]\d{3})+\b/g, m => m.replace(/[.,]/g, ''))
  .replace(/\b(pr|PR|Pr)[#-]?(?=\d)/g, '$1 ')

export function parseVoiceCommand(transcript: string, known: VoiceKnown): VoiceCommand {
  const spoken = joinThousands(transcript)
  const lower = spoken.toLowerCase()
  const plain = plainOf(spoken)
  const removed: Match[] = []
  const take = (m: Match | null) => { if (m) removed.push(m); return m }

  const ticket = findTicket(plain, spoken, known.ticketPrefixes)
  take(ticket)
  const pr = PR_RE.exec(plain)
  if (pr) take({ start: pr.index, end: pr.index + pr[0].length })
  const skip = take(exec(SKIP_RE, plain))
  const clipboard = take(exec(CLIPBOARD_RE, plain))
  const mcps: McpMode | undefined = take(exec(MCP_NONE_RE, plain)) ? 'none'
    : take(exec(MCP_ALL_RE, plain)) ? 'all'
    : take(exec(MCP_DEFAULTS_RE, plain)) ? 'defaults'
    : undefined
  take(exec(DEFAULT_MODEL_RE, plain))

  const tokens: Token[] = []
  for (const m of plain.matchAll(/[a-z0-9]+/g)) tokens.push({ word: m[0], key: soundKey(m[0]), start: m.index, end: m.index + m[0].length })
  const inRemoved = (t: Token) => removed.some(r => t.start >= r.start && t.end <= r.end)

  let model: string | undefined
  let harness: string | undefined
  tokens.forEach((t, i) => {
    if (inRemoved(t)) return
    if (!model && MODELS[t.key]) { model = MODELS[t.key]; take(t) }
    else if (!harness && HARNESSES[t.key]) { harness = HARNESSES[t.key]; take(t) }
    else if (!harness && t.word === 'open' && tokens[i + 1]?.key === 'kode') { harness = 'opencode'; take({ start: t.start, end: tokens[i + 1].end }) }
    else if (!harness && t.word === 'pi' && ['con', 'with', 'harness'].includes(tokens[i - 1]?.word ?? '')) { harness = 'pi'; take(t) }
  })

  // an account only after the word for it, so a project's name is never read as one
  const account = findName(tokens, known.accounts, inRemoved, new Set(['cuenta', 'account']), true)
  if (account) take({ start: tokens[account.from].start, end: tokens[account.to - 1].end })

  const project = findName(tokens, known.projects, inRemoved, PROJECT_ANCHORS)
  if (project) take({ start: tokens[project.from].start, end: tokens[project.to - 1].end })

  // the job: what follows "para" or "called", without the parts read above
  let description: string | undefined
  let jobSlug: string | undefined
  for (const m of plain.matchAll(JOB_RE)) {
    const from = m.index + m[0].length
    const chars = Array.from(lower.slice(from))
    const plainChars = Array.from(plain.slice(from))
    for (const r of removed) {
      for (let i = Math.max(r.start, from); i < r.end; i++) { chars[i - from] = ' '; plainChars[i - from] = ' ' }
    }
    const text = chars.join('').replace(TRAILING_RE, '').replace(LEADING_RE, '').replace(/\s+/g, ' ')
    const slug = slugify(plainChars.join('').replace(TRAILING_RE, ''))
    if (slug) { description = text; jobSlug = slug; break }
  }

  let type: QuickType = 'general'
  let typeSaid = true
  if (LOOP_RE.test(plain)) type = 'loop'
  else if (GENERAL_RE.test(plain) && !ticket && !pr) type = 'general'
  else if (pr || REVIEW_RE.test(plain)) type = 'review'
  else if (ticket || DEV_RE.test(plain) || jobSlug) type = 'dev'
  else if (clipboard) { type = 'dev'; typeSaid = false }
  else typeSaid = false

  const task = type === 'general' || type === 'loop' ? undefined
    : pr ? pr[1]
    : ticket ? linearLink(ticket.id)
    : jobSlug

  return {
    transcript,
    type,
    typeSaid,
    project: project?.name,
    account: account?.name,
    harness,
    model,
    skipPermissions: !!skip,
    task,
    ticket: ticket?.id,
    description: type === 'dev' && !ticket ? description : undefined,
    clipboard: !!clipboard,
    mcps,
    resume: RESUME_RE.test(plain),
  }
}

// what findExisting needs of a session
export interface OpenSession { project: string; type: string; task?: string; sessionDir?: string; status: string; last_opened: string; firstPrompt?: string }

// words that say how, not which: never used to pick a session by its name
const PLAIN_WORDS = new Set(['saltando', 'esquipiando', 'skipping', 'modelo', 'defecto', 'default', 'todos', 'solo', 'copie', 'copiado', 'portapapeles', 'clipboard', 'opus', 'sonnet', 'haiku', 'fable', 'claude', 'codex', 'nueva', 'nuevo', 'retoma', 'retomar', 'continua', 'continuar', 'sigue', 'seguir', 'resume', 'reanuda', 'reabre', 'vuelve', 'volver', 'regresa', 'abre', 'abrir', 'sesion', 'session', 'tarea', 'task', 'review', 'general', 'loop', 'ticket', 'issue', 'proyecto', 'project', 'cuenta', 'account', 'para', 'with', 'that', 'esta', 'este', 'donde', 'which', 'mcps', 'permisos'])

// the open session a command means: the same ticket, PR or task name in its project, or,
// when it asks to resume, the one whose name shares its words (the latest when nothing else tells them apart)
export function findExisting<S extends OpenSession>(c: VoiceCommand, sessions: S[]): S | undefined {
  const open = sessions.filter(s => s.status === 'active' && s.type !== 'login' && s.type !== 'create')
  if ((c.type === 'dev' || c.type === 'review') && c.task && c.project) {
    // CW names a review after its PR number and a task after its ticket id or slug
    const prNumber = c.type === 'review' ? c.task.match(/(\d+)\s*$/)?.[1] : undefined
    const slug = c.ticket ?? prNumber ?? c.task
    const dir = c.type === 'review' ? `review-pr-${slug}` : `task-${slug}`
    const same = open.find(s => s.project === c.project && (s.sessionDir === dir || s.task?.toLowerCase() === slug.toLowerCase()))
    if (same) return same
  }
  const plain = plainOf(joinThousands(c.transcript))
  // "una sesión nueva" or a general session said as such starts one, unless it asks to resume
  if (!c.resume && (NEW_RE.test(plain) || (c.typeSaid && c.type === 'general'))) return undefined

  const sessionType = c.type === 'dev' ? 'task' : c.type
  const pool = open.filter(s => (!c.project || s.project === c.project) && (!c.typeSaid || s.type === sessionType))
  const projectKey = c.project ? soundKey(c.project.toLowerCase()) : ''
  const tokens = [...plain.matchAll(/[a-z0-9]+/g)].map(m => m[0])
  // a PR number or the digits of a ticket name one session; a word of its name counts once
  const numbers = tokens.filter(w => /^\d{2,6}$/.test(w))
  const words = tokens
    .filter(w => w.length >= 4 && !/^\d+$/.test(w) && !PLAIN_WORDS.has(w) && !KEYWORDS.has(w) && !(projectKey && projectKey.includes(soundKey(w))))
    .map(soundKey)
  const score = (s: S) => {
    const names = namesOf(s)
    const named = names.filter(w => w.length >= 4).map(soundKey)
    // an exact number counts most; whisper often gets a digit or two of a long one wrong
    const exact = numbers.filter(n => names.includes(n)).length * 4
    const near = numbers.filter(n => !names.includes(n) && names.some(w => closeNumber(n, w))).length * 2
    return exact + near + words.filter(w => named.some(n => distance(w, n) <= allowed(n))).length
  }
  const ranked = pool.map(s => ({ s, hits: score(s) })).sort((a, b) => b.hits - a.hits || b.s.last_opened.localeCompare(a.s.last_opened))
  const best = ranked[0]
  if (!best) return undefined
  if (best.hits > 0) return best.s
  // asked to resume in a project with nothing else to go on: its latest session; a number that names none is not "nothing else"
  return c.resume && c.project && numbers.length === 0 ? best.s : undefined
}

// a review keeps its PR number only in its folder name (review-pr-11892)
const namesOf = (s: OpenSession) => `${s.task ?? ''} ${s.firstPrompt ?? ''} ${s.sessionDir ?? ''}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

// 11189 for 11892: same size give or take a digit, two edits at most, at least three digits
const closeNumber = (said: string, name: string) =>
  /^\d+$/.test(name) && said.length >= 3 && Math.abs(said.length - name.length) <= 1 && distance(said, name) <= (said.length >= 5 ? 2 : 1)

// the number said when the session found has a different one ("heard 11189"), so the card can say so
export function misheard(c: VoiceCommand, s: OpenSession): string | undefined {
  const names = namesOf(s)
  const said = [...plainOf(joinThousands(c.transcript)).matchAll(/\d{2,6}/g)].map(m => m[0])
  if (said.length === 0 || said.some(n => names.includes(n))) return undefined
  return said.find(n => names.some(w => closeNumber(n, w)))
}

export type VoiceMissing = 'project' | 'task' | 'loop'

// what still keeps a command from starting on its own; a loop needs its prompt and interval in the drawer
export function missingFor(c: VoiceCommand): VoiceMissing[] {
  if (c.type === 'loop') return ['loop']
  if (c.type === 'general') return []
  const missing: VoiceMissing[] = []
  if (!c.project) missing.push('project')
  if (!c.task && !c.clipboard) missing.push('task')
  return missing
}

// what the clipboard holds becomes the task: a link, a PR number or a Linear id
export function withClipboard(c: VoiceCommand, clip: string): VoiceCommand {
  const text = clip.trim().split(/\s+/)[0] ?? ''
  if (!text) return { ...c, clipboard: false }
  const pr = /github\.com\/.+\/pull\/\d+/.test(text) || /^#?\d{1,6}$/.test(text)
  const ticket = TICKET_ID_RE.test(text.toUpperCase()) ? text.toUpperCase() : undefined
  const type: QuickType = c.typeSaid ? c.type : pr ? 'review' : 'dev'
  if (type === 'general' || type === 'loop') return { ...c, clipboard: false }
  return {
    ...c,
    type,
    clipboard: false,
    ticket: ticket ?? c.ticket,
    task: ticket ? linearLink(ticket) : text.replace(/^#/, ''),
  }
}
