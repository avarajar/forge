import { type FunctionComponent } from 'preact'
import { useEffect } from 'preact/hooks'
import type { UsageWindow } from '@forge-dev/core'
import { Tabs, ToggleSwitch, showToast } from '@forge-dev/ui'
import { getHarnessStyle, usageBars, formatReset } from '../config/types.js'
import { theme, setTheme, sidebarOpen } from '../shell.js'
import { forgeVersion, loadForgeVersion } from '../hooks/useForgeVersion.js'
import { skills } from '../hooks/useSkills.js'
import { Dot } from './Dot.js'
import { ProjectNav, type ProjectNavItem } from './ProjectNav.js'
import { usage, watchUsage } from '../hooks/useUsage.js'
import { notificationsSupported, notifySessions, setNotifySessions } from '../state/notifications.js'
import { addModuleOpen, modules, moduleWarning, sidebarModules } from '../hooks/useModules.js'
import { moduleCounts } from '../hooks/useModuleNotifications.js'

export type BuiltinView = 'list' | 'accounts' | 'skills' | 'prototypes' | 'qa' | 'memory'
export type View = BuiltinView | `module:${string}`

export const NAV: Array<{ view: BuiltinView; label: string; glyph: string; token: string }> = [
  { view: 'list', label: 'Tasks', glyph: 'T', token: '--blue' },
  { view: 'accounts', label: 'Accounts', glyph: 'A', token: '--purple' },
  { view: 'skills', label: 'Skills', glyph: 'S', token: '--green' },
  { view: 'prototypes', label: 'Prototypes', glyph: 'P', token: '--orange' },
  { view: 'qa', label: 'QA', glyph: 'Q', token: '--teal' },
  { view: 'memory', label: 'Memory', glyph: 'M', token: '--red' },
]

export interface SidebarProps {
  view: View
  counts: Partial<Record<BuiltinView, number | null>>
  projects: ProjectNavItem[]
  accounts: string[]
  selectedProject: string | null
  // sessions that need the person, shown beside the Tasks count
  need: number
  onNavigate: (view: View) => void
  onSelectProject: (project: string) => void
  onAddProject: () => void
  onSearch?: () => void
}

const rowBase = 'flex items-center w-full text-left cursor-pointer transition-colors duration-140 hover:bg-elev'

// the selected row is a card-colored step with a hairline
const rowStyle = (on: boolean) => ({
  gap: '9px', height: '32px', padding: '0 9px', fontSize: '13.5px', fontWeight: on ? 600 : 500,
  borderRadius: 'var(--r-sm)', border: `1px solid ${on ? 'var(--hair-2)' : 'transparent'}`,
  background: on ? 'var(--card)' : 'transparent', color: on ? 'var(--ink)' : 'var(--ink-2)',
})

const tile = (on: boolean) => ({
  width: '18px', height: '18px', borderRadius: 'var(--r-xs)', fontSize: '11px', fontWeight: 600,
  background: on ? 'var(--elev)' : 'transparent', color: on ? 'var(--ink)' : 'var(--ink-3)',
})

const Label: FunctionComponent = ({ children }) => (
  <span style={{ display: 'block', paddingTop: '4px', fontSize: '11px', fontWeight: 600, color: 'var(--ink-3)' }}>{children}</span>
)

// one entry per module view; disabled ones stay listed with their reason
const ModuleNav: FunctionComponent<{ view: View; onNavigate: (view: View) => void }> = ({ view, onNavigate }) => {
  const list = sidebarModules(modules.value)
  const counts = moduleCounts.value
  const add = () => { sidebarOpen.value = false; addModuleOpen.value = true }
  return (
    <nav class="flex flex-col sb-section" style={{ gap: '2px' }} aria-label="Modules">
      <div class="flex items-center justify-between" style={{ padding: '0 9px 4px' }}>
        <Label>Modules</Label>
        <button type="button" aria-label="Add a module" title="Add a module" class="grid place-items-center cursor-pointer" style={{ border: 0, background: 'none', color: 'var(--ink-3)', padding: '0 2px' }} onClick={add}>
          <span class="i-lucide-plus" style={{ width: '14px', height: '14px' }} />
        </button>
      </div>
      {list.length === 0 && (
        <button type="button" class={rowBase} style={{ ...rowStyle(false), color: 'var(--ink-3)' }} onClick={add}>
          <span class="i-lucide-package-plus shrink-0" style={{ width: '15px', height: '15px' }} />
          <span class="flex-1 sb-label truncate">Add a module</span>
        </button>
      )}
      {list.map(m => {
        const target: View = `module:${m.id}`
        const on = view === target
        const off = m.state !== 'enabled'
        const warning = off ? null : moduleWarning(m)
        const c = counts[m.id]
        return (
          <button
            key={`${m.id}-${m.source}`}
            type="button"
            aria-current={on ? 'page' : undefined}
            title={off ? `${m.displayName} is disabled: ${m.reason ?? ''}` : warning ?? m.displayName}
            class={rowBase}
            style={{ ...rowStyle(on), opacity: off ? 0.5 : 1 }}
            onClick={() => onNavigate(target)}
          >
            <span class="grid place-items-center shrink-0" style={tile(on)}>{m.displayName.charAt(0).toUpperCase()}</span>
            <span class="flex-1 sb-label truncate">{m.displayName}</span>
            {warning && <span class="sb-label" aria-label="Has a warning" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--state-wait)' }} />}
            {c && c.attention > 0 && (
              <span class="flex items-center sb-label" aria-label={`${c.attention} need you`} style={{ gap: '4px' }}>
                <Dot size={6} shape="diamond" color="var(--state-err)" />
                <span class="mono num" style={{ fontSize: '11px', fontWeight: 600, color: 'var(--state-err)' }}>{c.attention}</span>
              </span>
            )}
            {c && c.badge > 0 && <span class="mono sb-label" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>{c.badge}</span>}
          </button>
        )
      })}
    </nav>
  )
}

const NotifySwitch: FunctionComponent = () => (
  <label class="flex items-center justify-between" style={{ gap: '8px', padding: '0 9px', fontSize: '12px', color: 'var(--ink-2)' }}>
    <span class="sb-label">Notify when waiting</span>
    <ToggleSwitch
      checked={notifySessions.value}
      label="Notify me when a session or module needs me"
      onChange={(on) => {
        void setNotifySessions(on).then((ok) => { if (!ok) showToast('The browser blocked notifications for Forge', 'error') })
      }}
    />
  </label>
)

const FILL = { normal: '--ink-2', warning: '--state-wait', critical: '--state-err' } as const

// thin meters with a mark at 90 %, the point where a limit starts to bite
const LimitCard: FunctionComponent<{ account: string; harness: string; windows: UsageWindow[]; stale: boolean; onOpen: () => void }> = ({ account, harness, windows, stale, onOpen }) => {
  const tightest = windows.reduce((worst, w) => (w.percent > worst.percent ? w : worst))
  const harnessLabel = getHarnessStyle(harness).label
  return (
    <button
      type="button"
      class="flex flex-col text-left cursor-pointer transition-colors duration-140 hover:bg-elev"
      style={{ gap: '5px', padding: '7px 9px', borderRadius: 'var(--r-sm)', border: 0, background: 'transparent', color: 'var(--ink)' }}
      onClick={onOpen}
      title={`Usage limits for ${account} on ${harnessLabel}`}
    >
      <span class="flex items-center w-full" style={{ gap: '6px' }}>
        <span class="truncate" style={{ fontSize: '12.5px', fontWeight: 600 }}>{account}</span>
        <span class="flex-1" />
        <span class="mono truncate" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>{harnessLabel}</span>
      </span>
      {usageBars(windows).map((bar, i) => {
        const width = Math.max(0, Math.min(100, bar.percent))
        return (
          <span key={i} class="flex items-center w-full" style={{ gap: '6px' }}>
            <span class="mono num shrink-0" style={{ width: '30px', fontSize: '11px', color: 'var(--ink-3)', whiteSpace: 'nowrap' }}>{bar.label}</span>
            <span class="relative block flex-1" style={{ height: '3px', borderRadius: '99px', background: 'var(--well)' }}>
              <span class="block h-full" style={{ width: `${width}%`, borderRadius: '99px', background: `var(${FILL[bar.severity]})`, transition: 'width .6s var(--ease)' }} />
              <span aria-hidden="true" style={{ position: 'absolute', left: '90%', top: '-2px', bottom: '-2px', width: '1px', background: 'var(--ink-4)' }} />
            </span>
            <span class="mono num shrink-0 text-right" style={{ width: '30px', fontSize: '11px', color: 'var(--ink-2)' }}>{Math.round(bar.percent)}%</span>
          </span>
        )
      })}
      <span class="mono truncate w-full" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>
        {stale ? 'last known values' : formatReset(tightest.resetsAt)}
      </span>
    </button>
  )
}

export const Sidebar: FunctionComponent<SidebarProps> = ({
  view, counts, projects, accounts, selectedProject, need, onNavigate, onSelectProject, onAddProject, onSearch,
}) => {
  const version = forgeVersion.value
  const nav = NAV.map(n => ({ ...n, count: n.view === 'skills' ? skills.value?.length ?? null : counts[n.view] ?? null }))
  useEffect(() => watchUsage(), [])
  useEffect(() => { loadForgeVersion().catch(() => {}) }, [])
  const limits = usage.value?.available ? usage.value.usage.filter(u => u.state === 'ok' && u.windows.some(w => !w.scope)) : []
  return (
  <aside
    class={`forge-sidebar flex flex-col${sidebarOpen.value ? ' open' : ''}`}
    aria-label="Sidebar"
    style={{
      position: 'sticky', top: 0, height: '100vh', overflowY: 'auto', overscrollBehavior: 'contain',
      gap: '20px', padding: '14px 10px 12px', background: 'var(--bg-2)', boxShadow: 'inset -1px 0 0 var(--hair)',
    }}
  >
    <div role="button" tabIndex={0} class="flex items-center cursor-pointer" style={{ gap: '9px', padding: '2px 8px' }}
      onClick={() => onNavigate('list')}
      onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') onNavigate('list') }}
    >
      <span style={{ fontFamily: 'var(--serif)', fontSize: '21px', fontWeight: 500, letterSpacing: '-0.01em', lineHeight: 1 }}>F<span class="sb-label">orge</span></span>
      <span class="flex-1 sb-label" />
      {version && <span class="mono sb-label" style={{ fontSize: '11px', color: 'var(--ink-3)' }} title="Forge version">{version}</span>}
    </div>

    {onSearch && (
      <button
        type="button"
        class="flex items-center text-left cursor-pointer transition-colors duration-140 text-ink2 hover:text-ink"
        style={{ gap: '8px', padding: '6px 9px', borderRadius: 'var(--r-sm)', border: '1px solid var(--hair)', background: 'transparent', fontSize: '12.5px' }}
        onClick={onSearch}
        aria-label="Search (⌘K)"
      >
        <span class="i-lucide-search shrink-0" style={{ width: '13px', height: '13px', opacity: 0.7 }} />
        <span class="flex-1 sb-label">Search</span>
        <kbd class="sb-label" style={{ fontSize: '11px', padding: '1px 5px', borderRadius: 'var(--r-xs)', background: 'var(--well)' }}>⌘K</kbd>
      </button>
    )}

    <nav class="flex flex-col" style={{ gap: '2px' }} aria-label="Sections">
      {nav.map(n => {
        const on = view === n.view
        return (
          <button
            key={n.view}
            type="button"
            aria-current={on ? 'page' : undefined}
            title={n.label}
            class={rowBase}
            style={rowStyle(on)}
            onClick={() => onNavigate(n.view)}
          >
            <span class="grid place-items-center shrink-0" style={tile(on)}>{n.glyph}</span>
            <span class="flex-1 sb-label">{n.label}</span>
            {n.view === 'list' && n.count !== null && need > 0 ? (
              <span class="mono num sb-label" style={{ fontSize: '11px', color: 'var(--ink-3)' }} title={`${need} need you · ${n.count} tasks`}>
                <span style={{ color: 'var(--state-perm)', fontWeight: 600 }}>{need}</span> · {n.count}
              </span>
            ) : n.count !== null && <span class="mono num sb-label" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>{n.count}</span>}
          </button>
        )
      })}
    </nav>

    <ModuleNav view={view} onNavigate={onNavigate} />

    <ProjectNav projects={projects} accounts={accounts} selected={selectedProject} onSelect={onSelectProject} onAdd={onAddProject} />

    <div class="flex flex-col" style={{ marginTop: 'auto', flex: 'none', gap: '8px' }}>
      {limits.length > 0 && (
        <div class="flex flex-col sb-section" style={{ gap: '2px' }}>
          <span style={{ padding: '0 9px' }}><Label>Limits</Label></span>
          {limits.map(l => (
            <LimitCard
              key={`${l.account}/${l.harness}`}
              account={l.account}
              harness={l.harness}
              windows={l.windows.filter(w => !w.scope)}
              stale={l.stale}
              onOpen={() => onNavigate('accounts')}
            />
          ))}
        </div>
      )}
      {notificationsSupported && <div class="sb-section"><NotifySwitch /></div>}
      <div class="sb-section">
        <Tabs
          fill
          size="xs"
          label="Appearance"
          tabs={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]}
          active={theme.value}
          onChange={(id) => setTheme(id === 'light' ? 'light' : 'dark')}
        />
      </div>
    </div>
  </aside>
  )
}
