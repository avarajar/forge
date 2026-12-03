import { describe, expect, it } from 'vitest'
import { disabledFor, isDefaultMcp, type LoadedMcp } from './mcps.js'

const m = (name: string, prefix: string): LoadedMcp => ({ name, prefix, title: '' })
const mcps = [m('linear', 'mcp__linear'), m('github', 'mcp__plugin_github_github'), m('Slack', 'mcp__claude_ai_Slack'), m('Notion', 'mcp__claude_ai_Notion'), m('playwright', 'mcp__playwright'), m('Gmail', 'mcp__claude_ai_Gmail')]
const defaults = ['Linear', 'GitHub', 'slack', 'notion']

describe('MCP defaults', () => {
  it('matches names whatever their case or punctuation', () => {
    expect(isDefaultMcp(m('GitHub', ''), defaults)).toBe(true)
    expect(isDefaultMcp(m('linear-server', ''), defaults)).toBe(true)
    expect(isDefaultMcp(m('playwright', ''), defaults)).toBe(false)
  })
  it('turns off everything outside the defaults', () => {
    expect(disabledFor(mcps, 'defaults', defaults)).toEqual(['mcp__playwright', 'mcp__claude_ai_Gmail'])
  })
  it('loads everything without a saved list, or when asked for all', () => {
    expect(disabledFor(mcps, 'defaults', null)).toEqual([])
    expect(disabledFor(mcps, 'all', defaults)).toEqual([])
  })
  it('turns every MCP off for none', () => {
    expect(disabledFor(mcps, 'none', defaults)).toHaveLength(6)
  })
})
