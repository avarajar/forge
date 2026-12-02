import type { FunctionComponent } from 'preact'
import { useEffect, useMemo, useRef } from 'preact/hooks'
import { useSignal } from '@preact/signals'
import type { CWSession, SessionStateEntry } from '@forge-dev/core'
import { StateGlyph } from '@forge-dev/ui'
import { getHarnessStyle, projectOf, sessionKey, sessionLabel, stateLabel, stateShape, stateToken, ticketId } from '../config/types.js'
import { laneSessions, rowVerb } from '../config/lane.js'
import { sessionStates } from '../hooks/useSessionStates.js'
import { modalOpen, useShortcut } from '../hooks/useShortcut.js'
import { StateAge } from './StateAge.js'
import { Key } from './Key.js'

/* ── Cards ── */

const BODY: Partial<Record<SessionStateEntry['state'], string>> = {
  permission: 'Wants approval',
  waiting: 'Waiting for your reply',
  error: 'Open it to see what failed',
}

// the key that answers a card, when it has one
const KEYCAP: Partial<Record<SessionStateEntry['state'], string>> = { permission: '↵', waiting: 'R' }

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
      onClick={() => { onSelect(); onOpen() }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '12px', bottom: '12px', width: selected ? '4px' : '3px', borderRadius: '0 2px 2px 0', background: tone }} />
      <div class="flex items-center" style={{ gap: '8px', fontSize: '12px', fontWeight: 500, color: tone }}>
        <StateGlyph shape={stateShape(entry)} color={tone} size={9} />
        <span class="truncate">{stateLabel(entry)}</span>
        <span style={{ marginLeft: 'auto', fontWeight: 400, color: 'var(--ink-3)' }}><StateAge entry={entry} /></span>
      </div>
      <h3 style={{ font: '400 18px/1.25 var(--serif)', overflowWrap: 'anywhere' }}>{sessionLabel(session)}</h3>
      <div class="truncate" style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{where}</div>
      <p style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--ink-2)' }}>{BODY[entry.state] ?? 'Open it to see what happened'}</p>
      <div class="flex flex-wrap" style={{ gap: '8px', opacity: selected ? 1 : 0.72 }}>
        <LaneButton label={rowVerb(entry).label} keycap={KEYCAP[entry.state]} solid={entry.state === 'permission'} onClick={onOpen} />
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
  const asks = useMemo(() => laneSessions(spaces, states, project), [spaces, states, project])
  const chosen = useSignal<string | null>(null)
  const selectedKey = asks.some(s => sessionKey(s) === chosen.value) ? chosen.value : asks[0] ? sessionKey(asks[0]) : null
  const listRef = useRef<HTMLDivElement>(null)

  useShortcut((e) => {
    const k = e.key.toLowerCase()
    const move = k === 'j' || k === 'k'
    const wantsOpen = (e.key === 'Enter' && !ownsEnter(e.target)) || k === 'r'
    if ((!move && !wantsOpen) || asks.length === 0 || modalOpen()) return
    const at = Math.max(0, asks.findIndex(s => sessionKey(s) === selectedKey))
    if (move) {
      e.preventDefault()
      chosen.value = sessionKey(asks[Math.min(asks.length - 1, Math.max(0, at + (k === 'j' ? 1 : -1)))])
    } else if (k !== 'r' || states[sessionKey(asks[at])]?.state === 'waiting') {
      e.preventDefault()
      onOpen(asks[at])
    }
  })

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
