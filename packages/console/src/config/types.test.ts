import { describe, expect, it } from 'vitest'
import type { CWSession } from '@forge-dev/core'
import { ticketId } from './types.js'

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
