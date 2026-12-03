import { describe, expect, it } from 'vitest'
import type { CWSession } from '@forge-dev/core'
import { getTypeStyle, projectHue, sessionLabel, ticketId } from './types.js'

const s = (source?: string, source_url?: string) => ({ project: 'api', type: 'task', source, source_url } as CWSession)

describe('ticketId', () => {
  it('reads the Linear id from the ticket URL', () => {
    expect(ticketId(s('linear', 'https://linear.app/acme/issue/eng-431/export-invoices'))).toBe('ENG-431')
  })

  it('falls back to the source name', () => {
    expect(ticketId(s('linear', 'https://linear.app/acme/view/123'))).toBe('Linear')
    expect(ticketId(s('notion', 'https://www.notion.so/acme/Page-abc'))).toBe('Notion')
  })

  it('is null without a ticket', () => {
    expect(ticketId(s())).toBeNull()
    expect(ticketId(s('linear', 'http://linear.app/acme/issue/ENG-1'))).toBeNull()
  })
})

describe('projectHue', () => {
  it('gives a project the same hue every time, from the six project tokens', () => {
    expect(projectHue('atlas-web')).toBe(projectHue('atlas-web'))
    for (const name of ['atlas-web', 'pulse-api', 'ledger', 'notes-app', '']) expect(projectHue(name)).toMatch(/^var\(--project-[1-6]\)$/)
  })
})

describe('getTypeStyle', () => {
  it('colours each type with its own token and falls back to Dev', () => {
    expect(getTypeStyle('review')).toMatchObject({ token: '--type-review', solid: 'var(--type-review)', on: 'var(--type-review-on)' })
    expect(getTypeStyle('unknown').label).toBe('Dev')
  })
})

describe('sessionLabel for general sessions', () => {
  const general = (extra: Partial<CWSession>): CWSession => ({
    project: '__general', type: 'general', account: 'monoku', worktree: '', notes: '', status: 'active', created: '', last_opened: '', opens: 0, ...extra,
  })
  it('reads by its name, else by what it was first asked, else by its account', () => {
    expect(sessionLabel(general({ task: 'Shorts' , firstPrompt: 'Sort out the script' }))).toBe('Shorts')
    expect(sessionLabel(general({ firstPrompt: 'Sort out the script' }))).toBe('Sort out the script')
    expect(sessionLabel(general({}))).toBe('General (monoku)')
  })
})
