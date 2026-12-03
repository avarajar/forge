import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { PTYManager } from './pty-manager.js'
import { StateTracker } from './session-state.js'
import { CWReader } from './cw-reader.js'
import { parseTerminalUpgradeUrl, takeSession } from './pty-routes.js'
import { pendingSessions } from './cw-routes.js'
import { GeneralSessions } from './general-sessions.js'
import { mkdirSync, writeFileSync, chmodSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const TEST_CW = join(import.meta.dirname, '../.test-pty-routes')

// buildLaunch runs `sh -c "cw …"`, which resolves cw from PATH. Put a fake
// one first so this never spawns the real, host-installed cw.
const FAKE_CW_DIR = join(import.meta.dirname, '../.test-fake-cw-pty-routes')
let originalPath: string | undefined

let manager: PTYManager

beforeAll(() => {
  mkdirSync(join(TEST_CW, 'sessions/testproj/task-mytask'), { recursive: true })
  writeFileSync(join(TEST_CW, 'projects.json'), JSON.stringify({
    testproj: { path: '/tmp/testproj', account: 'default', type: 'fullstack', registered: '2026-01-01T00:00:00Z' }
  }))
  writeFileSync(join(TEST_CW, 'sessions/testproj/task-mytask/session.json'), JSON.stringify({
    project: 'testproj', task: 'mytask', type: 'task', account: 'default',
    worktree: '/tmp/testproj/.tasks/mytask', notes: '',
    status: 'active', created: '2026-04-01T10:00:00Z', last_opened: '2026-04-02T15:00:00Z', opens: 2
  }))

  mkdirSync(FAKE_CW_DIR, { recursive: true })
  writeFileSync(join(FAKE_CW_DIR, 'cw'), '#!/bin/sh\nexit 0\n')
  chmodSync(join(FAKE_CW_DIR, 'cw'), 0o755)
  originalPath = process.env.PATH
  process.env.PATH = `${FAKE_CW_DIR}:${originalPath ?? ''}`

  manager = new PTYManager()
})

afterAll(() => {
  manager.dispose()
  rmSync(TEST_CW, { recursive: true, force: true })
  process.env.PATH = originalPath
  rmSync(FAKE_CW_DIR, { recursive: true, force: true })
})

describe('PTY Routes', () => {
  it('PTYManager creates session for valid CW session', () => {
    const reader = new CWReader(TEST_CW)
    const session = reader.getSession('testproj', 'task-mytask')
    expect(session).not.toBeNull()

    const ptySession = manager.getOrCreate('testproj', 'task-mytask', session!)
    expect(ptySession).toBeDefined()
    expect(ptySession.command).toContain("cw work 'testproj' 'mytask'")
  })

  it('general session with skipPermissions passes flag directly to claude', () => {
    const sessionId = '__general::general-test'
    if (manager.has(sessionId)) manager.kill(sessionId)

    const session = {
      project: '__general', type: 'general' as const, account: 'default',
      workflow: '', worktree: '', notes: '', status: 'active' as const,
      created: '', last_opened: '', opens: 0, skipPermissions: true,
    }
    const ptySession = manager.getOrCreate('__general', 'general-test', session)
    expect(ptySession).toBeDefined()
    expect(ptySession.command).toContain('--dangerously-skip-permissions')
    expect(ptySession.command).not.toContain('--skip-permissions')
    manager.kill(sessionId)
  })

  it('resizes the PTY and the screen the state tracker reads', () => {
    const states = new StateTracker()
    const resize = vi.spyOn(states, 'resize')
    const sized = new PTYManager(states)
    const session = new CWReader(TEST_CW).getSession('testproj', 'task-mytask')!
    const ptySession = sized.getOrCreate('testproj', 'task-mytask', session)!
    sized.resize('testproj::task-mytask', 90, 30)
    expect(ptySession.pty.cols).toBe(90)
    expect(resize).toHaveBeenCalledWith('testproj::task-mytask', 90, 30)
    sized.dispose()
    states.dispose()
  })

  it('PTYManager returns undefined for missing session ID', () => {
    expect(manager.get('nonexistent::session')).toBeUndefined()
  })

  it('attach sends scrollback to new client', () => {
    const reader = new CWReader(TEST_CW)
    const session = reader.getSession('testproj', 'task-mytask')!
    const ptySession = manager.getOrCreate('testproj', 'task-mytask', session)

    // Simulate some scrollback data
    ptySession.scrollback.push('line1\r\n', 'line2\r\n')

    const sent: string[] = []
    const fakeClient = {
      send: (data: string) => { sent.push(data) },
      close: () => {}
    }

    manager.attach('testproj::task-mytask', fakeClient)

    expect(sent.length).toBe(1)
    const parsed = JSON.parse(sent[0])
    expect(parsed.type).toBe('scrollback')
    expect(parsed.data).toContain('line1')
    expect(parsed.data).toContain('line2')
  })
})

describe('PTY Routes — integration', () => {
  it('getOrCreate + attach + detach lifecycle', () => {
    const reader = new CWReader(TEST_CW)
    const session = reader.getSession('testproj', 'task-mytask')!
    const sessionId = 'testproj::task-mytask'

    // Ensure clean state
    if (manager.has(sessionId)) manager.kill(sessionId)

    // Create
    const ptySession = manager.getOrCreate('testproj', 'task-mytask', session)
    expect(ptySession.clients.size).toBe(0)

    // Attach two clients
    const client1 = { send: vi.fn(), close: vi.fn() }
    const client2 = { send: vi.fn(), close: vi.fn() }
    manager.attach(sessionId, client1)
    manager.attach(sessionId, client2)
    expect(ptySession.clients.size).toBe(2)

    // Detach one — PTY stays
    manager.detach(sessionId, client1)
    expect(ptySession.clients.size).toBe(1)
    expect(manager.has(sessionId)).toBe(true)

    // Detach last — PTY still stays (just marks lastClientDisconnect)
    manager.detach(sessionId, client2)
    expect(ptySession.clients.size).toBe(0)
    expect(manager.has(sessionId)).toBe(true)
    expect(ptySession.lastClientDisconnect).not.toBeNull()
  })

  it('reconnects to running PTY without session metadata', () => {
    const reader = new CWReader(TEST_CW)
    const session = reader.getSession('testproj', 'task-mytask')!
    const sessionId = 'testproj::task-mytask'

    // Ensure clean state and create a PTY
    if (manager.has(sessionId)) manager.kill(sessionId)
    manager.getOrCreate('testproj', 'task-mytask', session)

    // Attach first client, then detach (simulating initial connect + disconnect)
    const client1 = { send: vi.fn(), close: vi.fn() }
    manager.attach(sessionId, client1)
    manager.detach(sessionId, client1)

    // PTY should still be running with 0 clients
    expect(manager.has(sessionId)).toBe(true)
    expect(manager.get(sessionId)!.clients.size).toBe(0)

    // Second client connects — should be able to reattach via manager.get()
    // even if pendingSessions and reader.getSession both miss
    const existingPty = manager.get(sessionId)
    expect(existingPty).toBeDefined()

    const client2 = { send: vi.fn(), close: vi.fn() }
    manager.attach(sessionId, client2)
    expect(existingPty!.clients.size).toBe(1)
  })

  it('parses simple terminal upgrade URL', () => {
    expect(parseTerminalUpgradeUrl('/ws/terminal/forge/task-mytask'))
      .toEqual({ project: 'forge', sessionDir: 'task-mytask' })
  })

  it('parses encoded slashes inside sessionDir (branch-like task names)', () => {
    // When the user types `task/form-header`, sessionDir is `task-task/form-header`.
    // The client URL-encodes it so the path stays single-segment.
    const encoded = encodeURIComponent('task-task/form-header')
    expect(parseTerminalUpgradeUrl(`/ws/terminal/forge/${encoded}`))
      .toEqual({ project: 'forge', sessionDir: 'task-task/form-header' })
  })

  it('rejects malformed paths', () => {
    expect(parseTerminalUpgradeUrl('/ws/other/forge/task')).toBeNull()
    expect(parseTerminalUpgradeUrl('/ws/terminal/forge')).toBeNull()
    // Literal slash inside sessionDir (i.e. client did not encode) must not match
    expect(parseTerminalUpgradeUrl('/ws/terminal/forge/task-task/form-header')).toBeNull()
  })

  it('kill removes session completely', () => {
    const reader = new CWReader(TEST_CW)
    const session = reader.getSession('testproj', 'task-mytask')!
    const sessionId = 'testproj::task-mytask'

    if (!manager.has(sessionId)) {
      manager.getOrCreate('testproj', 'task-mytask', session)
    }

    manager.kill(sessionId)
    expect(manager.has(sessionId)).toBe(false)
  })
})

describe('takeSession', () => {
  it('treats a pending session as new and consumes it', () => {
    const reader = new CWReader(TEST_CW)
    const pending = { ...reader.getSession('testproj', 'task-mytask')!, harness: 'codex' }
    pendingSessions.set('testproj::task-mytask', pending)
    expect(takeSession(reader, 'testproj', 'task-mytask')).toEqual({ session: pending, isNew: true })
    expect(pendingSessions.has('testproj::task-mytask')).toBe(false)
  })

  it('treats a session read from disk as a resume', () => {
    const taken = takeSession(new CWReader(TEST_CW), 'testproj', 'task-mytask')
    expect(taken?.isNew).toBe(false)
    expect(taken?.session.harness).toBe('claude')
  })

  it('returns null when the session exists nowhere', () => {
    expect(takeSession(new CWReader(TEST_CW), 'testproj', 'task-missing')).toBeNull()
  })

  it('relaunches a general session after its PTY and pending entry are gone', () => {
    const reader = new CWReader(TEST_CW)
    const general = new GeneralSessions()
    const session = { ...reader.getSession('testproj', 'task-mytask')!, type: 'general' as const, harness: 'codex', sessionDir: 'general-default-1' }
    pendingSessions.set('__general::general-default-1', session)
    expect(takeSession(reader, '__general', 'general-default-1', general)?.isNew).toBe(true)
    expect(takeSession(reader, '__general', 'general-default-1', general)).toEqual({ session, isNew: true })
    general.forget('__general::general-default-1')
    expect(takeSession(reader, '__general', 'general-default-1', general)).toBeNull()
  })

  it('relaunches a general session into its last conversation while the transcript is on disk', () => {
    const reader = new CWReader(TEST_CW)
    const general = new GeneralSessions()
    const transcript = join(TEST_CW, 'conversation.jsonl')
    const session = { ...reader.getSession('testproj', 'task-mytask')!, type: 'general' as const, sessionDir: 'general-default-2' }
    general.remember('__general::general-default-2', session)
    general.noteHook('__general::general-default-2', { name: 'SessionStart', sessionId: '21e10a6c-4497-446f-84a0-dc20e9db464a', source: 'startup', transcriptPath: transcript })
    expect(takeSession(reader, '__general', 'general-default-2', general)?.session.harness_session_id).toBeUndefined()
    writeFileSync(transcript, '{}\n')
    expect(takeSession(reader, '__general', 'general-default-2', general)?.session.harness_session_id).toBe('21e10a6c-4497-446f-84a0-dc20e9db464a')
  })
})
