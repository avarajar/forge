import { type FunctionComponent } from 'preact'
import { useState } from 'preact/hooks'
import type { CWSession, TaskReviewState } from '@forge-dev/core'
import { StateGlyph } from '@forge-dev/ui'
import {
  getHarnessStyle, getTypeStyle, needsYou, projectOf, sessionKey, sessionLabel, shortAgo, soft,
  stateLabel, stateShape, stateToken, ticketId, ticketLink,
} from '../config/types.js'
import { formatWait, rowVerb } from '../config/lane.js'
import { rowStatus } from '../config/review.js'
import { sessionStates } from '../hooks/useSessionStates.js'
import { useTaskReview } from '../hooks/useTaskReview.js'
import { Key } from './Key.js'
import { useNow } from '../hooks/useNow.js'
import { MemoryPill } from './MemoryPill.js'

/* ── Small pieces ── */

export const TypeTile: FunctionComponent<{ type: string; size?: number; radius?: number; font?: number }> = ({ type, size = 28, radius = 9, font = 11 }) => {
  const s = getTypeStyle(type)
  return (
    <span
      class="grid place-items-center shrink-0"
      title={s.label}
      style={{ width: `${size}px`, height: `${size}px`, borderRadius: `${radius}px`, background: s.fill, color: s.ink, fontSize: `${font}px`, fontWeight: 700 }}
    >
      {s.glyph}
    </span>
  )
}

// the ticket as a short mono link; the row stays the button around it
const TicketTag: FunctionComponent<{ session: CWSession }> = ({ session }) => {
  const ticket = ticketLink(session)
  const id = ticketId(session)
  if (!ticket || !id || id.toLowerCase() === sessionLabel(session).toLowerCase()) return null
  return (
    <a
      class="mono shrink-0 hover:text-ink"
      style={{ fontSize: '12px', color: 'var(--ink-3)', marginRight: '8px', textDecoration: 'none' }}
      href={ticket.url}
      target="_blank"
      rel="noopener noreferrer"
      title={ticket.url}
      onClick={(e: Event) => e.stopPropagation()}
      onKeyDown={(e: KeyboardEvent) => e.stopPropagation()}
    >
      {id}
    </a>
  )
}

const plainStatus = (s: CWSession): string =>
  s.type === 'loop' ? (s.loop_interval ? `every ${s.loop_interval}` : 'self-paced')
  : `${s.opens} session${s.opens === 1 ? '' : 's'}`

// the state label and how long it has held; a session without a terminal is not running
const StateCell: FunctionComponent<{ sessionKeyed: string; tone: string | null }> = ({ sessionKeyed, tone }) => {
  const current = useNow()
  const entry = sessionStates.value[sessionKeyed]
  return (
    <span class="task-state truncate" style={{ fontSize: '12px', color: tone ? `var(${tone})` : 'var(--ink-3)' }}>
      {entry ? <>{stateLabel(entry)} <span class="mono num">{formatWait(current - entry.since)}</span></> : 'Not running'}
    </span>
  )
}

/* ── Active task row ── */

interface TaskRowProps {
  session: CWSession
  onSelect: () => void
  onMarkDone?: () => void | Promise<void>
  showProject?: boolean
  // the list's common harness; a row on another one names it
  defaultHarness?: string
}

const RowView: FunctionComponent<TaskRowProps & { review: TaskReviewState | null; status: string }> = ({
  session, onSelect, onMarkDone, showProject, defaultHarness, review, status,
}) => {
  const [closing, setClosing] = useState(false)
  const key = sessionKey(session)
  const entry = sessionStates.value[key]
  const need = needsYou(entry)
  const token = entry ? stateToken(entry) : '--state-idle'
  const verb = rowVerb(entry, review)
  const harness = session.harness ?? 'claude'
  const projectNote = showProject ? projectOf(session) || 'no project' : ''
  const notes = [
    defaultHarness !== undefined && harness !== defaultHarness ? getHarnessStyle(harness).label : '',
    getTypeStyle(session.type).label,
  ].filter(Boolean)
  // closing waits for cw --done, so the button stays busy and cannot send a second close
  const markDone = async () => {
    if (!onMarkDone || closing) return
    setClosing(true)
    try {
      await onMarkDone()
    } finally {
      setClosing(false)
    }
  }
  const stateTone = need ? token : entry?.state === 'working' ? '--state-work' : null
  return (
    <div
      class="task-row group cursor-pointer transition-colors duration-150 hover:bg-card"
      style={need ? { background: soft(token, 6), boxShadow: `inset 3px 0 0 var(${token})` } : undefined}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-label={`${verb.label} ${sessionLabel(session)}`}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect() }
      }}
    >
      <span class="grid place-items-center">
        <StateGlyph
          shape={entry ? stateShape(entry) : 'hollow'}
          color={`var(${token})`}
          live={entry?.state === 'working'}
          size={9}
        />
      </span>
      <div class="flex items-center min-w-0" style={{ fontSize: '14px' }}>
        <TicketTag session={session} />
        <span class="truncate">{sessionLabel(session)}</span>
        <span class="flex items-center min-w-0 shrink-0" style={{ maxWidth: '50%', gap: '8px', marginLeft: '8px', fontSize: '12px', color: 'var(--ink-3)' }}>
          {projectNote && <span class="truncate">{projectNote}</span>}
          <MemoryPill project={projectOf(session)} quiet />
          {notes.length > 0 && <span class="truncate">{notes.join(' · ')}</span>}
        </span>
      </div>
      <StateCell sessionKeyed={key} tone={stateTone} />
      <span class="task-git truncate" style={{ fontSize: '12px', color: 'var(--ink-2)' }} title={status}>{status}</span>
      <span class="mono num text-right whitespace-nowrap" style={{ fontSize: '12px', color: 'var(--ink-3)' }} title={new Date(session.last_opened).toLocaleString()}>
        {shortAgo(session.last_opened)}
      </span>
      <span class="task-done-cell grid place-items-center">
        {onMarkDone && (
          <button
            type="button"
            class={`task-done grid place-items-center cursor-pointer transition-colors duration-150 hover:text-ink disabled:cursor-wait${closing ? ' busy' : ''}`}
            style={{ width: '26px', height: '26px', borderRadius: '8px', border: '1px solid var(--hair-2)', background: 'var(--card)', color: 'var(--ink-2)' }}
            onClick={(e: Event) => { e.stopPropagation(); void markDone() }}
            disabled={closing}
            title={closing ? 'Closing…' : 'Mark done'}
            aria-label="Mark done"
          >
            <span class={closing ? 'i-lucide-loader-2 animate-spin' : 'i-lucide-check'} style={{ width: '13px', height: '13px' }} />
          </button>
        )}
      </span>
      {verb.label === 'Close' && onMarkDone
        ? (
          <button
            type="button"
            class="justify-self-end inline-flex items-center cursor-pointer hover:text-ink"
            style={{ gap: '8px', padding: 0, border: 0, background: 'transparent', fontSize: '12px', fontWeight: 500, color: 'var(--ink-2)' }}
            onClick={(e: Event) => { e.stopPropagation(); void markDone() }}
            disabled={closing}
          >
            Close
          </button>
        )
        : (
          // decorative: the row itself is the button
          <span class="justify-self-end inline-flex items-center whitespace-nowrap" aria-hidden="true" style={{ gap: '8px', fontSize: '12px', fontWeight: 500, color: need ? `var(${token})` : 'var(--ink-2)' }}>
            {verb.label}
            {verb.key && <Key>{verb.key}</Key>}
          </span>
        )}
    </div>
  )
}

// only task and review rows read review state
const ReviewedRow: FunctionComponent<TaskRowProps> = (props) => {
  const entry = useTaskReview(props.session)
  const status = !entry ? 'checking…' : entry.error !== null ? 'changes unknown' : rowStatus(entry.state)
  return <RowView {...props} review={entry?.state ?? null} status={status} />
}

export const TaskRow: FunctionComponent<TaskRowProps> = (props) =>
  props.session.type === 'task' || props.session.type === 'review'
    ? <ReviewedRow {...props} />
    : <RowView {...props} review={null} status={plainStatus(props.session)} />

/* ── Done row — struck through, muted ── */

export const DoneRow: FunctionComponent<{ session: CWSession; onSelect: () => void }> = ({ session, onSelect }) => (
  <div
    class="done-row cursor-pointer transition-colors duration-150 hover:bg-card"
    onClick={onSelect}
    role="button"
    tabIndex={0}
    onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect() } }}
  >
    <span class="grid place-items-center"><StateGlyph shape="hollow" color="var(--state-idle)" size={9} /></span>
    <span class="truncate" style={{ textDecoration: 'line-through', textDecorationColor: 'var(--ink-4)' }}>{sessionLabel(session)}</span>
    <span class="done-project truncate">{[projectOf(session), ticketId(session)].filter(Boolean).join(' · ')}</span>
    <span class="mono num text-right">{shortAgo(session.closed ?? session.last_opened)}</span>
  </div>
)
