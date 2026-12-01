import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CWReader } from './cw-reader.js'
import { createPluginFinder, parsePluginQuery } from './plugin-finder.js'
import { writeMarketplaceFixture } from './test-plugins.js'
import type { Runner } from './task-review.js'

describe('parsePluginQuery', () => {
  it.each([
    ['', { kind: 'all' }],
    ['https://github.com/obra/superpowers', { kind: 'repo', repo: 'obra/superpowers' }],
    ['https://github.com/obra/superpowers/tree/main/skills', { kind: 'repo', repo: 'obra/superpowers' }],
    ['github.com/obra/superpowers.git', { kind: 'repo', repo: 'obra/superpowers' }],
    ['git@github.com:obra/superpowers.git', { kind: 'repo', repo: 'obra/superpowers' }],
    ['obra/superpowers', { kind: 'repo', repo: 'obra/superpowers' }],
    ['superpowers@superpowers-marketplace', { kind: 'id', name: 'superpowers', marketplace: 'superpowers-marketplace' }],
    ['/plugin install superpowers@superpowers-marketplace', { kind: 'id', name: 'superpowers', marketplace: 'superpowers-marketplace' }],
    ['$ claude plugin install --scope user a@b', { kind: 'id', name: 'a', marketplace: 'b' }],
    ['`/plugin marketplace add obra/superpowers-marketplace`', { kind: 'repo', repo: 'obra/superpowers-marketplace' }],
    ['/plugin marketplace add https://example.com/m.json', { kind: 'source', source: 'https://example.com/m.json' }],
    ['playwright', { kind: 'name', text: 'playwright' }],
    ['code review', { kind: 'name', text: 'code review' }],
  ])('%s', (input, expected) => {
    expect(parsePluginQuery(input)).toEqual(expected)
  })
})

describe('createPluginFinder', () => {
  let home: string
  let cw: string
  let calls: string[][]
  const files: Record<string, string> = {}
  let searchResult: { code: number; stdout: string; stderr: string }

  // gh api for repository files and code search, answered from `files` and `searchResult`
  const gh: Runner = async (_bin, args) => {
    calls.push(args)
    if (args.includes('search/code')) return searchResult
    const path = args[args.length - 1] ?? ''
    const body = files[path]
    return body === undefined ? { code: 1, stdout: '', stderr: 'gh: Not Found (HTTP 404)' } : { code: 0, stdout: body, stderr: '' }
  }
  const catalog = (name: string, plugins: Array<{ name: string; description?: string }>) => JSON.stringify({ name, plugins })

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'forge-finder-home-'))
    cw = join(home, '.cw')
    process.env.HOME = home
    mkdirSync(join(cw, 'accounts', 'monoku'), { recursive: true })
    writeMarketplaceFixture(join(cw, 'accounts', 'monoku'), 'monoku-skills', { source: 'github', repo: 'monoku/skills' }, [
      { name: 'monoku-skills', description: 'Debug and review skills' },
    ])
    calls = []
    for (const k of Object.keys(files)) delete files[k]
    searchResult = { code: 0, stdout: '[]', stderr: '' }
  })

  afterEach(() => rmSync(home, { recursive: true, force: true }))

  const finder = () => createPluginFinder(new CWReader(cw), gh)

  it('lists every plugin the accounts know for an empty query, without asking GitHub', async () => {
    const res = await finder()('')
    expect(res.plugins.map(p => [p.id, p.source, p.known])).toEqual([['monoku-skills@monoku-skills', 'monoku/skills', true]])
    expect(calls).toEqual([])
  })

  it('reads a pasted GitHub repository and offers its plugins with the repository as source', async () => {
    files['repos/obra/superpowers-marketplace/contents/.claude-plugin/marketplace.json'] = catalog('superpowers-marketplace', [
      { name: 'superpowers', description: 'Skills' }, { name: 'elements-of-style' },
    ])
    const res = await finder()('https://github.com/obra/superpowers-marketplace')
    expect(res.repo).toBe('obra/superpowers-marketplace')
    expect(res.plugins.map(p => [p.id, p.source, p.known])).toEqual([
      ['superpowers@superpowers-marketplace', 'obra/superpowers-marketplace', false],
      ['elements-of-style@superpowers-marketplace', 'obra/superpowers-marketplace', false],
    ])
  })

  it('says why a repository has nothing to install', async () => {
    files['repos/acme/one/contents/.claude-plugin/plugin.json'] = '{}'
    expect((await finder()('acme/one')).note).toMatch(/single plugin that no plugin list includes/)
    expect((await finder()('acme/none')).note).toBe('acme/none has no Claude Code plugins')
  })

  it('reads a repository once in ten minutes', async () => {
    files['repos/a/b/contents/.claude-plugin/marketplace.json'] = catalog('b', [{ name: 'x' }])
    const find = finder()
    await find('a/b')
    await find('a/b')
    expect(calls).toHaveLength(1)
  })

  it('finds words in known catalogs and in GitHub, exact names first', async () => {
    searchResult = { code: 0, stdout: JSON.stringify(['acme/tools', 'acme/tools', 'acme/broken']), stderr: '' }
    files['repos/acme/tools/contents/.claude-plugin/marketplace.json'] = catalog('acme', [
      { name: 'review-helper' }, { name: 'review' }, { name: 'unrelated' },
    ])
    const res = await finder()('review')
    expect(res.plugins.map(p => p.id)).toEqual(['review@acme', 'review-helper@acme', 'monoku-skills@monoku-skills'])
    expect(calls.find(a => a.includes('search/code'))).toContain('q=review filename:marketplace.json path:.claude-plugin')
  })

  it('keeps the known matches when GitHub search fails', async () => {
    searchResult = { code: 1, stdout: '', stderr: 'gh: Requires authentication (HTTP 401)' }
    const res = await finder()('debug')
    expect(res.plugins.map(p => p.id)).toEqual(['monoku-skills@monoku-skills'])
    expect(res.note).toBe('GitHub search failed: gh: Requires authentication (HTTP 401)')
  })

  it('finds name@marketplace locally, or on GitHub by the plugin list name', async () => {
    expect((await finder()('/plugin install monoku-skills@monoku-skills')).plugins.map(p => p.known)).toEqual([true])
    expect(calls).toEqual([])

    searchResult = { code: 0, stdout: JSON.stringify(['someone/fork', 'obra/superpowers-marketplace']), stderr: '' }
    files['repos/someone/fork/contents/.claude-plugin/marketplace.json'] = catalog('other', [{ name: 'superpowers' }])
    files['repos/obra/superpowers-marketplace/contents/.claude-plugin/marketplace.json'] = catalog('superpowers-marketplace', [{ name: 'superpowers' }])
    const res = await finder()('superpowers@superpowers-marketplace')
    expect(res.plugins.map(p => [p.id, p.source])).toEqual([['superpowers@superpowers-marketplace', 'obra/superpowers-marketplace']])
  })
})
