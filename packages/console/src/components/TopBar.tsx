import { type FunctionComponent } from 'preact'
import { useState, useRef, useEffect, useCallback } from 'preact/hooks'
import type { CWSession } from '@forge-dev/core'
import { QUICK_TYPES, type DotShape, formatReset, getHarnessStyle, projectOf, quickLabel, sessionKey, sessionLabel, stateLabel, stateShape, stateToken } from '../config/types.js'
import { sessionStates } from '../hooks/useSessionStates.js'
import { usage, watchUsage } from '../hooks/useUsage.js'
import { tightest, unreadCount, warmTone, windowPace } from '../config/limits.js'
import { TypeTile } from './TaskCard.js'
import { Dot } from './Dot.js'
import { MenuButton } from './PageHeader.js'

export interface TopBarProps {
  pageLabel: string
  tabs: CWSession[]
  activeIndex: number
  detailShown: boolean
  onPage: () => void
  onActivate: (index: number) => void
  onClose: (index: number) => void
  onNewTask: (type?: string) => void
  onAccounts: () => void
  counts: { need: number; working: number; idle: number }
  // closed sessions the + menu offers to resume
  allSessions: CWSession[]
  openTabKeys: Set<string>
  onOpenSession: (session: CWSession) => void
}

const menuItem = 'flex items-center w-full text-left cursor-pointer transition-colors duration-140 hover:bg-elev'
const menuText = { gap: '10px', padding: '7px 10px', borderRadius: 'var(--r-sm)', border: 0, background: 'none', color: 'var(--ink)', fontSize: '13px' }
const menuHead = { fontSize: '11px', fontWeight: 600, color: 'var(--ink-3)' }

const AddMenu: FunctionComponent<{
  sessions: CWSession[]
  openTabKeys: Set<string>
  onOpenSession: (s: CWSession) => void
  onNewTask: (type?: string) => void
  onClose: () => void
  position: { top: number; left: number }
}> = ({ sessions, openTabKeys, onOpenSession, onNewTask, onClose, position }) => {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [onClose])

  const closed = sessions.filter(s => !openTabKeys.has(sessionKey(s)))

  return (
    <div
      ref={ref}
      class="popover fixed z-[60] flex flex-col"
      style={{ top: `${position.top}px`, left: `${position.left}px`, width: 'min(320px, calc(100vw - 16px))', maxHeight: '420px', overflowY: 'auto', padding: '6px', borderRadius: '14px' }}
    >
      <div style={{ padding: '7px 10px 3px', ...menuHead }}>New</div>
      {QUICK_TYPES.map(t => (
        <button key={t.key} type="button" class={menuItem} style={menuText} onClick={() => { onNewTask(t.key); onClose() }}>
          <TypeTile type={t.sessionType} size={22} radius={7} font={10} />
          <span class="flex-1">{quickLabel(t.key)}</span>
        </button>
      ))}
      {closed.length > 0 && (
        <>
          <div style={{ padding: '9px 10px 3px', ...menuHead }}>Resume</div>
          {closed.map(s => (
            <button key={sessionKey(s)} type="button" class={menuItem} style={menuText} onClick={() => { onOpenSession(s); onClose() }}>
              <TypeTile type={s.type} size={22} radius={7} font={10} />
              <span class="flex-1 truncate">{sessionLabel(s)}</span>
              <span class="mono truncate" style={{ fontSize: '11px', color: 'var(--ink-3)', maxWidth: '110px' }}>{projectOf(s)}</span>
            </button>
          ))}
        </>
      )}
    </div>
  )
}

const pill = (on: boolean) => ({
  gap: '8px', height: '30px', padding: '0 11px', borderRadius: 'var(--r-sm)', fontSize: '13px',
  background: on ? 'var(--card)' : 'transparent',
  border: `1px solid ${on ? 'var(--hair-2)' : 'transparent'}`,
  color: on ? 'var(--ink)' : 'var(--ink-2)',
  fontWeight: on ? 600 : 500,
})

const Counter: FunctionComponent<{ n: number; label: string; shape: DotShape; token: string; strong?: boolean }> = ({ n, label, shape, token, strong }) => (
  <span class="flex items-center shrink-0 whitespace-nowrap" style={{ gap: '6px', fontSize: '12.5px', color: 'var(--ink-2)' }}>
    <Dot size={7} shape={shape} color={`var(${token})`} />
    <span class="mono num" style={{ fontWeight: 600, color: strong && n > 0 ? `var(${token})` : 'var(--ink)' }}>{n}</span>
    <span class="tb-count-label">{label}</span>
  </span>
)

const CELLS = 10

// "about 40 m", "about 2 h 10 m"
const spanText = (ms: number): string => {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} m`
  const hours = Math.floor(minutes / 60)
  return `${hours} h${minutes % 60 ? ` ${minutes % 60} m` : ''}`
}

const BudgetPopover: FunctionComponent<{ anchor: HTMLElement | null; onClose: () => void; onAccounts: () => void }> = ({ anchor, onClose, onAccounts }) => {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (ref.current && !ref.current.contains(t) && !anchor?.contains(t)) onClose()
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { onClose(); anchor?.focus() } }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [anchor, onClose])

  const now = Date.now()
  const rect = anchor?.getBoundingClientRect()
  const entries = usage.value?.available ? usage.value.usage : []
  return (
    <div
      ref={ref}
      class="popover fixed z-[60] flex flex-col"
      role="dialog"
      aria-label="Usage limits"
      style={{ top: `${(rect?.bottom ?? 40) + 6}px`, right: '16px', width: 'min(340px, calc(100vw - 16px))', maxHeight: '70vh', overflowY: 'auto', padding: '6px', borderRadius: '14px' }}
    >
      {entries.map(u => {
        const name = (
          <span class="truncate flex-1" style={{ fontWeight: 600 }}>{u.account} <span style={{ fontWeight: 400, color: 'var(--ink-3)' }}>{getHarnessStyle(u.harness).label}</span></span>
        )
        const failed = u.state !== 'ok'
        const old = failed || u.stale
        const windows = u.windows.filter(w => !w.scope)
        return (
          <div key={`${u.account}/${u.harness}`} class="flex flex-col" style={{ gap: '6px' }}>
            {failed && (
              <div class="flex flex-col" style={{ padding: '9px 10px', fontSize: '12.5px', color: 'var(--ink-3)' }}>
                <span>
                  <span style={{ fontWeight: 600 }}>{u.account}</span> · {getHarnessStyle(u.harness).label} — couldn't read limits{u.detail ? ` (${u.detail})` : ''}
                </span>
              </div>
            )}
            {windows.map(w => {
              const pace = windowPace(w, now)
              const reset = formatReset(w.resetsAt, now)
              const meta = [`${w.label} window`, reset, pace ? (pace.ahead ? 'ahead of pace' : 'under pace') : null, old ? '(last reading)' : null].filter(Boolean).join(' · ')
              const width = Math.max(0, Math.min(100, w.percent))
              return (
                <div key={w.label} class="flex flex-col" style={{ gap: '6px', padding: '9px 10px', opacity: old ? 0.7 : 1 }}>
                  <span class="flex items-center" style={{ gap: '8px', fontSize: '13px' }}>
                    {name}
                    <span class="mono num" style={{ fontWeight: 600, color: `var(${warmTone(w.percent)})` }}>{Math.round(w.percent)}%</span>
                  </span>
                  <span class="relative block" style={{ height: '4px' }}>
                    <span class="absolute block overflow-hidden" style={{ inset: 0, borderRadius: '99px', background: 'var(--well)' }}>
                      <span class="block h-full" style={{ width: `${width}%`, borderRadius: '99px', background: `var(${warmTone(w.percent)})` }} />
                    </span>
                    {pace && (
                      <span class="absolute block" style={{ left: `calc(${pace.elapsed * 100}% - 1px)`, top: '-4px', bottom: '-4px', width: '2px', background: 'var(--ink)', borderRadius: '1px' }} aria-hidden="true" />
                    )}
                  </span>
                  <span style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>{meta}</span>
                  {!old && pace?.runsOutMs != null && (
                    <span style={{ fontSize: '11.5px', color: 'var(--state-err)' }}>runs out in about {spanText(pace.runsOutMs)}</span>
                  )}
                </div>
              )
            })}
          </div>
        )
      })}
      <button
        type="button"
        class="cursor-pointer hover:bg-elev text-left"
        style={{ margin: '2px 0 0', padding: '8px 10px', borderRadius: 'var(--r-sm)', border: 0, background: 'none', color: 'var(--ink-2)', fontSize: '12.5px', boxShadow: 'inset 0 1px 0 var(--hair)' }}
        onClick={() => { onClose(); onAccounts() }}
      >
        See accounts
      </button>
    </div>
  )
}

// the tightest limit across accounts as ten cells; opens the full list
const BudgetPill: FunctionComponent<{ onAccounts: () => void }> = ({ onAccounts }) => {
  useEffect(() => watchUsage(), [])
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const top = usage.value?.available ? tightest(usage.value.usage) : null
  const unread = usage.value?.available ? unreadCount(usage.value.usage) : 0
  if (!top) return null
  const { window: w } = top
  const filled = Math.min(CELLS, Math.ceil(Math.max(0, w.percent) / 10))
  const color = `var(${warmTone(w.percent)})`
  const reset = formatReset(w.resetsAt)
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        class="flex items-center shrink-0 whitespace-nowrap cursor-pointer transition-colors duration-140 hover:bg-elev"
        style={{ gap: '8px', height: '28px', padding: '0 9px', borderRadius: 'var(--r-sm)', border: '1px solid var(--hair-2)', background: 'transparent', color: 'var(--ink-2)', fontSize: '12px' }}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`Usage limits: ${top.account} on ${getHarnessStyle(top.harness).label}`}
        onClick={() => setOpen(o => !o)}
      >
        <span class="tb-count-label">{getHarnessStyle(top.harness).label} {w.label}</span>
        <span class="flex" style={{ gap: '2px' }} aria-hidden="true">
          {Array.from({ length: CELLS }, (_, i) => (
            <span key={i} style={{ width: '5px', height: '12px', borderRadius: '1.5px', background: i < filled ? color : 'var(--hair-2)' }} />
          ))}
        </span>
        <span class="mono num" style={{ fontWeight: 600, color }}>{Math.round(w.percent)}%</span>
        {reset && <span class="tb-count-label" style={{ color: 'var(--ink-3)' }}>{reset.replace(/^resets /, '')}</span>}
        {unread > 0 && (
          <span style={{ color: 'var(--ink-3)', fontSize: '11.5px' }}>
            <span aria-hidden="true">· {unread} unread</span>
            <span class="sr-only">{unread} {unread === 1 ? 'account' : 'accounts'} could not be read</span>
          </span>
        )}
      </button>
      {open && <BudgetPopover anchor={btnRef.current} onClose={close} onAccounts={onAccounts} />}
    </>
  )
}

export const TopBar: FunctionComponent<TopBarProps> = ({
  pageLabel, tabs, activeIndex, detailShown, onPage, onActivate, onClose, onNewTask, onAccounts, counts, allSessions, openTabKeys, onOpenSession,
}) => {
  // where the + menu sits while it is open
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null)
  const addBtnRef = useRef<HTMLButtonElement>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const toggleMenu = () => {
    if (menu || !addBtnRef.current) return setMenu(null)
    const rect = addBtnRef.current.getBoundingClientRect()
    setMenu({ top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - 328)) })
  }

  // the menu renders outside the bar so a scrolling tab strip cannot clip it
  return (
    <>
      <div
        class="flex items-center shrink-0"
        style={{ position: 'sticky', top: 0, zIndex: 30, height: 'var(--topbar-h)', gap: '12px', padding: '0 16px', background: 'var(--bg)', boxShadow: 'inset 0 -1px 0 var(--hair)' }}
      >
        <MenuButton />
        <div class="flex items-center flex-1 min-w-0 overflow-x-auto" role="tablist" aria-label="Open sessions" style={{ gap: '4px' }}>
          <button type="button" role="tab" aria-selected={!detailShown} class="flex items-center shrink-0 whitespace-nowrap cursor-pointer transition-colors duration-140 hover:bg-elev" style={pill(!detailShown)} onClick={onPage}>
            {pageLabel}
          </button>
          {tabs.map((session, i) => {
            const on = detailShown && i === activeIndex
            const state = sessionStates.value[sessionKey(session)]
            return (
              <div
                key={sessionKey(session)}
                role="tab"
                tabIndex={0}
                aria-selected={on}
                title={[state ? stateLabel(state) : null, i < 5 ? `⌘${i + 1}` : null].filter(Boolean).join(' · ') || undefined}
                class="flex items-center shrink-0 whitespace-nowrap cursor-pointer transition-colors duration-140 hover:bg-elev"
                style={pill(on)}
                onClick={() => onActivate(i)}
                onKeyDown={(e: KeyboardEvent) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(i) } }}
              >
                <Dot size={7} live={state?.state === 'working'} color={state ? `var(${stateToken(state)})` : undefined} shape={state ? stateShape(state) : 'hollow'} />
                <span class="truncate" style={{ maxWidth: '180px' }}>{sessionLabel(session)}</span>
                <button
                  type="button"
                  class="grid place-items-center cursor-pointer text-ink3 hover:text-ink"
                  style={{ border: 0, background: 'none', padding: '0 1px' }}
                  onClick={(e: Event) => { e.stopPropagation(); onClose(i) }}
                  title="Close tab (⌘W)"
                  aria-label={`Close ${sessionLabel(session)}`}
                >
                  <span class="i-lucide-x" style={{ width: '13px', height: '13px' }} />
                </button>
              </div>
            )
          })}
          <button
            ref={addBtnRef}
            type="button"
            class="grid place-items-center shrink-0 cursor-pointer text-ink2 hover:text-ink hover:bg-elev"
            style={{ width: '28px', height: '28px', borderRadius: 'var(--r-sm)', border: 0, background: 'none' }}
            onClick={toggleMenu}
            aria-expanded={menu !== null}
            title="Open or create a tab"
            aria-label="Open or create a tab"
          >
            <span class="i-lucide-plus" style={{ width: '15px', height: '15px' }} />
          </button>
        </div>
        <div class="flex items-center shrink-0" style={{ gap: '16px' }} aria-label="Session states">
          <Counter n={counts.need} label="need you" shape="diamond" token="--state-perm" strong />
          <Counter n={counts.working} label="working" shape="solid" token="--state-work" />
          <Counter n={counts.idle} label="idle" shape="hollow" token="--state-idle" />
        </div>
        <BudgetPill onAccounts={onAccounts} />
      </div>
      {menu && (
        <AddMenu sessions={allSessions} openTabKeys={openTabKeys} onOpenSession={onOpenSession} onNewTask={onNewTask} onClose={closeMenu} position={menu} />
      )}
    </>
  )
}
