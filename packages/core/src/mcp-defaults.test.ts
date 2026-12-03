import { describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkMcpDefaults, readMcpDefaults, writeMcpDefaults } from './mcp-defaults.js'

const file = () => join(mkdtempSync(join(tmpdir(), 'mcp-defaults-')), 'mcp-defaults.json')

describe('mcp defaults', () => {
  it('reads null when nothing was saved', () => {
    expect(readMcpDefaults(file())).toBeNull()
  })

  it('keeps what was written', () => {
    const f = file()
    writeMcpDefaults(f, ['linear', 'github', 'Slack', 'Notion'])
    expect(readMcpDefaults(f)).toEqual(['linear', 'github', 'Slack', 'Notion'])
    writeMcpDefaults(f, null)
    expect(readMcpDefaults(f)).toBeNull()
  })

  it('reads a broken file as no list', () => {
    const f = file()
    writeFileSync(f, '{nope')
    expect(readMcpDefaults(f)).toBeNull()
  })

  it('accepts names only', () => {
    expect(checkMcpDefaults([' linear ', 'linear', 'claude.ai Gmail'])).toEqual(['linear', 'claude.ai Gmail'])
    expect(checkMcpDefaults('linear')).toBeNull()
    expect(checkMcpDefaults(['$(rm -rf)'])).toBeNull()
    expect(checkMcpDefaults(Array.from({ length: 65 }, (_, i) => `m${i}`))).toBeNull()
  })
})
