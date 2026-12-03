import { describe, it, expect } from 'vitest'
import type { SubagentEntry } from '@forge-dev/core'
import { assignRooms, formatSpan, mainRoomState, roleHue, roleLabel, subagentRoomState } from './agentRooms.js'

const agent = (id: string, startedAt: number, state: SubagentEntry['state'] = 'working', endedAt: number | null = null): SubagentEntry => ({
  id, type: 'Explore', description: null, state, tool: null, toolUses: 0, startedAt, endedAt,
})

describe('assignRooms', () => {
  it('fills rooms in order and keeps each subagent in its room', () => {
    let rooms = assignRooms({}, [agent('a', 1), agent('b', 2)])
    expect(rooms).toEqual({ a: 'A', b: 'B' })
    rooms = assignRooms(rooms, [agent('a', 1, 'done', 5), agent('b', 2), agent('c', 3)])
    expect(rooms).toEqual({ a: 'A', b: 'B', c: 'C' })
  })

  it('reuses the room of the subagent that finished first once all six are taken', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => agent(id, i, i === 1 ? 'done' : i === 3 ? 'done' : 'working', i === 1 ? 50 : i === 3 ? 20 : null))
    const rooms = assignRooms({}, six)
    expect(Object.values(rooms)).toHaveLength(6)
    const next = assignRooms(rooms, [...six, agent('g', 10)])
    expect(next.g).toBe(rooms.d)
    expect(next.d).toBeUndefined()
  })

  it('leaves a seventh live subagent without a room', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => agent(id, i))
    const rooms = assignRooms(assignRooms({}, six), [...six, agent('g', 10)])
    expect(rooms.g).toBeUndefined()
    expect(Object.keys(rooms)).toHaveLength(6)
  })

  it('drops subagents the server no longer lists', () => {
    expect(assignRooms({ gone: 'A', b: 'B' }, [agent('b', 1), agent('c', 2)])).toEqual({ b: 'B', c: 'A' })
  })
})

describe('room helpers', () => {
  it('maps states, hues and labels', () => {
    expect(subagentRoomState(agent('a', 1, 'permission'))).toBe('perm')
    expect(subagentRoomState(agent('a', 1, 'done'))).toBe('done')
    expect(mainRoomState('waiting')).toBe('wait')
    expect(mainRoomState('exited')).toBe('done')
    expect(roleHue('Explore')).toBe('--hue-cyan')
    expect(roleHue('superpowers:code-review')).toBe('--hue-orchid')
    expect(roleHue('my-agent')).toBe(roleHue('my-agent'))
    expect(roleLabel('plugin:reviewer')).toBe('reviewer')
    expect(formatSpan(52_000)).toBe('52s')
    expect(formatSpan(252_000)).toBe('4m 12s')
    expect(formatSpan(3_900_000)).toBe('1h 05m')
  })
})
