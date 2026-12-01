import { type FunctionComponent, type ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { signal, useSignal } from '@preact/signals'
import type { CWSession, SessionStateEntry } from '@forge-dev/core'
import { StateGlyph } from '@forge-dev/ui'
import { getHarnessStyle, projectOf, sessionKey, sessionLabel, stateLabel, stateShape, stateToken, ticketId } from '../config/types.js'
import { formatWait, isTypingTarget, laneSessions } from '../config/lane.js'
import { sessionStates } from '../hooks/useSessionStates.js'

/* ── One clock for every live counter ── */

const now = signal(Date.now())
let clockUsers = 0
let clockTimer: ReturnType<typeof setInterval> | null = null

// the current time, ticking once a second while any counter is on screen
export function useNow(): number {
  useEffect(() => {
    if (clockUsers++ === 0) {
      now.value = Date.now()
      clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
    }
    return () => {
      if (--clockUsers === 0 && clockTimer) {
        clearInterval(clockTimer)
        clockTimer = null
      }
    }
  }, [])
  return now.value
}

export const Key: FunctionComponent<{ onInk?: boolean; children: ComponentChildren }> = ({ onInk, children }) => (
  <kbd class={onInk ? 'kbd kbd-on-ink' : 'kbd'}>{children}</kbd>
)

/* ── Cards ── */

const BODY: Partial<Record<SessionStateEntry['state'], string>> = {
  permission: 'Wants approval',
  waiting: 'Waiting for your reply',
  error: 'Exited with an error',
}

const LaneButton: FunctionComponent<{ label: string; keycap?: string; solid?: boolean; onClick: () => void }> = ({ label, keycap, solid, onClick }) => (
  <button
    type="button"
    class="inline-flex items-center cursor-pointer whitespace-nowrap transition-colors duration-150"
    style={{
      gap: '8px', height: '28px', padding: '0 8px', borderRadius: '8px', fontSize: '12px', fontWeight: 500,
      border: `1px solid ${solid ? 'var(--ink)' : 'var(--hair-2)'}`,
      background: solid ? 'var(--ink)' : 'var(--card)',
      color: solid ? 'var(--bg)' : 'var(--ink)',
    }}
    onClick={(e: Event) => { e.stopPropagation(); onClick() }}
  >
    {label}
    {keycap && <Key onInk={solid}>{keycap}</Key>}
  </button>
)

const AskCard: FunctionComponent<{ session: CWSession; entry: SessionStateEntry; selected: boolean; onSelect: () => void; onOpen: () => void }> = ({
  session, entry, selected, onSelect, onOpen,
}) => {
  const current = useNow()
  const tone = `var(${stateToken(entry)})`
  const where = [projectOf(session) || 'No project', getHarnessStyle(session.harness).label, ticketId(session)].filter(Boolean).join(' · ')
  return (
    <div
      data-lane-key={sessionKey(session)}
      aria-current={selected ? 'true' : undefined}
      class="relative flex flex-col cursor-pointer"
      style={{
        gap: '8px', padding: '12px 16px 16px 20px', borderRadius: '12px', background: 'var(--card)',
        boxShadow: selected ? '0 0 0 1px var(--hair-2), 0 12px 32px -24px rgba(40,30,20,.45)' : '0 0 0 1px var(--hair)',
        transition: 'box-shadow .15s var(--ease)',
      }}
      onClick={onSelect}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '12px', bottom: '12px', width: selected ? '4px' : '3px', borderRadius: '0 2px 2px 0', background: tone }} />
      <div class="flex items-center" style={{ gap: '8px', fontSize: '12px', fontWeight: 500, color: tone }}>
        <StateGlyph shape={stateShape(entry)} color={tone} size={9} />
        <span class="truncate">{stateLabel(entry)}</span>
        <span class="mono num" style={{ marginLeft: 'auto', fontWeight: 400, color: 'var(--ink-3)' }}>{formatWait(current - entry.since)}</span>
      </div>
      <h3 style={{ font: '400 18px/1.25 var(--serif)', overflowWrap: 'anywhere' }}>{sessionLabel(session)}</h3>
      <div class="truncate" style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{where}</div>
      <p style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--ink-2)' }}>{BODY[entry.state] ?? stateLabel(entry)}</p>
      <div class="flex flex-wrap" style={{ gap: '8px', opacity: selected ? 1 : 0.72 }}>
        {entry.state === 'permission' && <LaneButton label="Open" keycap="↵" solid onClick={onOpen} />}
        {entry.state === 'waiting' && <LaneButton label="Reply" keycap="R" onClick={onOpen} />}
        {entry.state !== 'permission' && entry.state !== 'waiting' && <LaneButton label="Open" onClick={onOpen} />}
      </div>
    </div>
  )
}

/* ── Lane ── */

// Enter on a focused control belongs to that control
const ownsEnter = (el: EventTarget | null): boolean =>
  Boolean((el as Partial<Element> | null)?.closest?.('button, a, select, [role="button"], [role="tab"], [role="option"], [role="menuitem"]'))

export const Lane: FunctionComponent<{ spaces: CWSession[]; project: string | null; onOpen: (s: CWSession) => void }> = ({ spaces, project, onOpen }) => {
  const states = sessionStates.value
  const asks = laneSessions(spaces, states, project)
  const chosen = useSignal<string | null>(null)
  const selectedKey = asks.some(s => sessionKey(s) === chosen.value) ? chosen.value : asks[0] ? sessionKey(asks[0]) : null
  const listRef = useRef<HTMLDivElement>(null)

  // the key handler reads the latest render without re-registering
  const latest = useRef({ asks, selectedKey, states, onOpen })
  latest.current = { asks, selectedKey, states, onOpen }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      if (document.querySelector('[aria-modal="true"]')) return
      const { asks: list, selectedKey: key, states: st, onOpen: open } = latest.current
      if (list.length === 0) return
      const at = Math.max(0, list.findIndex(s => sessionKey(s) === key))
      const k = e.key.toLowerCase()
      if (k === 'j' || k === 'k') {
        e.preventDefault()
        const next = list[Math.min(list.length - 1, Math.max(0, at + (k === 'j' ? 1 : -1)))]
        chosen.value = sessionKey(next)
      } else if (e.key === 'Enter' && !ownsEnter(e.target)) {
        e.preventDefault()
        open(list[at])
      } else if (k === 'r' && st[sessionKey(list[at])]?.state === 'waiting') {
        e.preventDefault()
        open(list[at])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!selectedKey) return
    const card = listRef.current?.querySelector(`[data-lane-key="${CSS.escape(selectedKey)}"]`)
    card?.scrollIntoView({ block: 'nearest' })
  }, [selectedKey])

  return (
    <aside class="task-lane flex flex-col min-h-0" style={{ background: 'var(--bg-2)', boxShadow: 'inset -1px 0 0 var(--hair)', overflowY: 'auto' }} aria-label="Sessions that need you">
      <div class="flex items-baseline justify-between" style={{ gap: '12px', padding: '20px 20px 12px' }}>
        <h2 style={{ font: '400 26px/1.1 var(--serif)', letterSpacing: '-0.01em' }}>
          {asks.length > 0 ? <><span style={{ color: 'var(--state-perm)' }}>{asks.length}</span> need you</> : 'All clear'}
        </h2>
        <span class="truncate" style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{project ?? 'oldest first'}</span>
      </div>
      <div ref={listRef} class="flex flex-col" style={{ gap: '8px', padding: '0 12px' }}>
        {asks.map(s => (
          <AskCard
            key={sessionKey(s)}
            session={s}
            entry={states[sessionKey(s)]!}
            selected={sessionKey(s) === selectedKey}
            onSelect={() => { chosen.value = sessionKey(s) }}
            onOpen={() => onOpen(s)}
          />
        ))}
        {asks.length === 0 && (
          <div style={{ margin: '8px 0', padding: '24px 20px', borderRadius: '12px', border: '1px dashed var(--hair-2)', color: 'var(--ink-3)', fontSize: '13px', lineHeight: 1.5 }}>
            <b style={{ display: 'block', font: '400 18px var(--serif)', color: 'var(--ink)', marginBottom: '4px' }}>Nothing needs you</b>
            Agents keep working. An approval, a question or an error lands here, oldest first.
          </div>
        )}
      </div>
      <div class="flex flex-wrap" style={{ marginTop: 'auto', gap: '8px 16px', padding: '16px 20px', boxShadow: 'inset 0 1px 0 var(--hair)', fontSize: '12px', color: 'var(--ink-3)' }}>
        <span class="inline-flex items-center" style={{ gap: '4px' }}><Key>J</Key><Key>K</Key> move</span>
        <span class="inline-flex items-center" style={{ gap: '4px' }}><Key>↵</Key> open</span>
        <span class="inline-flex items-center" style={{ gap: '4px' }}><Key>R</Key> reply</span>
      </div>
    </aside>
  )
}
