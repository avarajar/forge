import type { CWReader } from './cw-reader.js'
import type { FoundPlugin, PluginSearch } from './cw-types.js'
import { listMarketplaces } from './plugins.js'
import type { Runner } from './task-review.js'

// What someone pasted into the plugin search: a plugin id, a place plugins live, or words to look for
export type FinderQuery =
  | { kind: 'all' }
  | { kind: 'id'; name: string; marketplace: string }
  | { kind: 'repo'; repo: string }
  | { kind: 'source'; source: string }
  | { kind: 'name'; text: string }

const ID_RE = /^(\w[\w.-]*)@(\w[\w.-]*)$/
const REPO_RE = /^([\w.-]+)\/([\w.-]+?)(?:\.git)?$/
// any github.com URL, with or without a path after the repository (tree/main/..., blob/...)
const GITHUB_URL_RE = /^(?:git@github\.com:|(?:https?|ssh|git):\/\/(?:[^@/]+@)?(?:www\.)?github\.com\/|github\.com\/)([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i

function sourceQuery(value: string): FinderQuery {
  const github = value.match(GITHUB_URL_RE)
  if (github) return { kind: 'repo', repo: `${github[1]}/${github[2]}` }
  const repo = value.match(REPO_RE)
  if (repo) return { kind: 'repo', repo: `${repo[1]}/${repo[2]}` }
  return { kind: 'source', source: value }
}

export function parsePluginQuery(raw: string): FinderQuery {
  // a README's command: "/plugin install x@y", "claude plugin marketplace add owner/repo", with or without a prompt sign
  const text = raw.trim().replace(/^[$>]\s*/, '').replace(/^`+|`+$/g, '').trim()
  if (!text) return { kind: 'all' }
  const command = text.match(/^(?:\/plugin|claude\s+plugins?)\s+(.*)$/i)
  if (command) {
    // options go, and so does the value of --scope, the one option of these commands that takes one
    const words = (command[1] ?? '').replace(/(?:--scope|-s)\s+\S+/g, '').split(/\s+/).filter(w => w && !w.startsWith('-'))
    if (words[0] === 'marketplace' && words[1] === 'add' && words[2]) return sourceQuery(words[2])
    if ((words[0] === 'install' || words[0] === 'i') && words[1]) return parsePluginQuery(words[1])
  }
  const id = text.match(ID_RE)
  if (id) return { kind: 'id', name: id[1] ?? '', marketplace: id[2] ?? '' }
  if (/\s/.test(text) || !/[/:]/.test(text)) return { kind: 'name', text }
  return sourceQuery(text)
}

type Json = Record<string, unknown>
const isRecord = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

interface RemoteCatalog { name: string; plugins: Array<{ name: string; description: string; category?: string }> }
type RemoteRead = { catalog: RemoteCatalog } | { error: string; plugin?: boolean }

const CACHE_MS = 10 * 60_000
const SEARCH_REPOS = 6

const lower = (s: string) => s.toLowerCase()
const matches = (p: { name: string; description: string }, text: string) =>
  lower(p.name).includes(lower(text)) || lower(p.description).includes(lower(text))

function parseCatalog(stdout: string): RemoteCatalog | null {
  try {
    const value: unknown = JSON.parse(stdout)
    if (!isRecord(value) || typeof value['name'] !== 'string' || !Array.isArray(value['plugins'])) return null
    return {
      name: value['name'],
      plugins: value['plugins']
        .filter((p): p is Json => isRecord(p) && typeof p['name'] === 'string')
        .map(p => ({
          name: String(p['name']),
          description: String(p['description'] ?? ''),
          ...(typeof p['category'] === 'string' ? { category: p['category'] } : {}),
        })),
    }
  } catch {
    return null
  }
}

const ghFailure = (stderr: string, code: number) =>
  code === 127 ? 'the gh CLI is not installed' : stderr.trim().split('\n').pop() || `gh exited with code ${code}`

// Finds plugins wherever they are listed: the catalogs this machine's accounts already know first,
// then GitHub (read with gh, so private repositories the person can see work too)
export function createPluginFinder(reader: CWReader, gh: Runner, now: () => number = Date.now) {
  const cache = new Map<string, { at: number; value: Promise<RemoteRead> }>()

  const readRepo = (repo: string): Promise<RemoteRead> => {
    const key = lower(repo)
    const hit = cache.get(key)
    if (hit && now() - hit.at < CACHE_MS) return hit.value
    const value = (async (): Promise<RemoteRead> => {
      const raw = ['-H', 'Accept: application/vnd.github.raw+json']
      const listed = await gh('gh', ['api', ...raw, `repos/${repo}/contents/.claude-plugin/marketplace.json`], process.cwd())
      if (listed.code === 0) {
        const catalog = parseCatalog(listed.stdout)
        return catalog ? { catalog } : { error: `${repo} has a plugin list Claude Code cannot read` }
      }
      if (!/404|Not Found/i.test(listed.stderr)) return { error: ghFailure(listed.stderr, listed.code) }
      const single = await gh('gh', ['api', ...raw, `repos/${repo}/contents/.claude-plugin/plugin.json`], process.cwd())
      if (single.code === 0) return { error: `${repo} is a single plugin that no plugin list includes, so Claude Code cannot install it from here`, plugin: true }
      return { error: `${repo} has no Claude Code plugins` }
    })()
    cache.set(key, { at: now(), value })
    // a failure is not kept: the next search tries again
    void value.then(r => { if ('error' in r && !r.plugin) cache.delete(key) })
    return value
  }

  // repositories whose plugin list mentions the words, best matches first
  const searchGithub = async (words: string): Promise<{ repos: string[] } | { error: string }> => {
    const q = `${words} filename:marketplace.json path:.claude-plugin`
    const res = await gh('gh', ['api', '-X', 'GET', 'search/code', '-f', `q=${q}`, '-f', 'per_page=20', '--jq', '[.items[].repository.full_name]'], process.cwd())
    if (res.code !== 0) return { error: ghFailure(res.stderr, res.code) }
    try {
      const names: unknown = JSON.parse(res.stdout)
      return { repos: [...new Set(Array.isArray(names) ? names.filter((n): n is string => typeof n === 'string') : [])].slice(0, SEARCH_REPOS) }
    } catch {
      return { repos: [] }
    }
  }

  const known = (): FoundPlugin[] => listMarketplaces(reader).flatMap(m => m.plugins.map(p => ({
    id: p.id, name: p.name, description: p.description, ...(p.category ? { category: p.category } : {}),
    marketplace: m.name, source: m.source, known: true,
  })))

  const fromCatalog = (repo: string, catalog: RemoteCatalog): FoundPlugin[] => catalog.plugins.map(p => ({
    id: `${p.name}@${catalog.name}`, name: p.name, description: p.description, ...(p.category ? { category: p.category } : {}),
    marketplace: catalog.name, source: repo, known: false,
  }))

  const merge = (lists: FoundPlugin[][]): FoundPlugin[] => {
    const byId = new Map<string, FoundPlugin>()
    for (const p of lists.flat()) if (!byId.has(p.id)) byId.set(p.id, p)
    return [...byId.values()]
  }

  return async function find(raw: string): Promise<PluginSearch> {
    const query = parsePluginQuery(raw)
    const local = known()
    switch (query.kind) {
      case 'all':
        return { query: 'all', plugins: local.sort((a, b) => a.name.localeCompare(b.name)) }
      case 'source':
        return { query: 'source', plugins: local.filter(p => p.source === query.source), note: local.some(p => p.source === query.source) ? undefined : 'Only GitHub repositories can be looked into. Paste a github.com link or owner/repo.' }
      case 'repo': {
        const read = await readRepo(query.repo)
        const mine = local.filter(p => lower(p.source) === lower(query.repo))
        if ('error' in read) return { query: 'repo', repo: query.repo, plugins: mine, note: mine.length ? undefined : read.error }
        return { query: 'repo', repo: query.repo, plugins: merge([mine, fromCatalog(query.repo, read.catalog)]) }
      }
      case 'id': {
        const exact = local.filter(p => p.name === query.name && p.marketplace === query.marketplace)
        if (exact.length) return { query: 'id', plugins: exact }
        const search = await searchGithub(`"${query.marketplace}"`)
        if ('error' in search) return { query: 'id', plugins: [], note: `GitHub search failed: ${search.error}` }
        const reads = await Promise.all(search.repos.map(async repo => ({ repo, read: await readRepo(repo) })))
        const found = reads.flatMap(({ repo, read }) => 'catalog' in read && read.catalog.name === query.marketplace
          ? fromCatalog(repo, read.catalog).filter(p => p.name === query.name) : [])
        return { query: 'id', plugins: merge([found]), note: found.length ? undefined : `No plugin list called ${query.marketplace} was found on GitHub` }
      }
      case 'name': {
        const mine = local.filter(p => matches(p, query.text))
        const search = await searchGithub(query.text)
        if ('error' in search) return { query: 'name', plugins: mine, note: `GitHub search failed: ${search.error}` }
        const reads = await Promise.all(search.repos.map(async repo => ({ repo, read: await readRepo(repo) })))
        const remote = reads.flatMap(({ repo, read }) => 'catalog' in read ? fromCatalog(repo, read.catalog).filter(p => matches(p, query.text)) : [])
        // the exact name first, then the ones named after the words, then description matches
        const rank = (p: FoundPlugin) => lower(p.name) === lower(query.text) ? 0 : lower(p.name).includes(lower(query.text)) ? 1 : 2
        return { query: 'name', plugins: merge([mine, remote]).sort((a, b) => rank(a) - rank(b) || Number(b.known) - Number(a.known)) }
      }
    }
  }
}
