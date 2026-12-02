import { type FunctionComponent } from 'preact'
import { useMemo, useState } from 'preact/hooks'
import { Dot } from './Dot.js'
import { navOn, projectHue, projectToken, soft } from '../config/types.js'

export interface ProjectNavItem { name: string; account: string; count: number; live: number }

interface ProjectNavProps {
  projects: ProjectNavItem[]
  accounts: string[]
  selected: string | null
  onSelect: (project: string) => void
  onAdd: () => void
}

const PREVIEW = 5
const COLLAPSED_KEY = 'forge-sidebar-collapsed'

const readCollapsed = (): string[] => {
  try {
    const raw = localStorage.getItem(COLLAPSED_KEY)
    return raw ? JSON.parse(raw) as string[] : []
  } catch {
    return []
  }
}

// live projects first, then the busiest, then by name
const byActivity = (a: ProjectNavItem, b: ProjectNavItem) =>
  b.live - a.live || b.count - a.count || a.name.localeCompare(b.name)

export const ProjectNav: FunctionComponent<ProjectNavProps> = ({ projects, accounts, selected, onSelect, onAdd }) => {
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<string[]>(readCollapsed)
  const [expanded, setExpanded] = useState<string[]>([])
  const q = query.trim().toLowerCase()

  const groups = useMemo(() => {
    const order = [...accounts, ...projects.map(p => p.account).filter(a => !accounts.includes(a))]
    return Array.from(new Set(order))
      .map((account) => ({
        account,
        items: projects.filter(p => p.account === account && (!q || p.name.toLowerCase().includes(q))).sort(byActivity),
        active: projects.filter(p => p.account === account).reduce((n, p) => n + p.count, 0),
      }))
      .filter(g => g.items.length > 0)
  }, [projects, accounts, q])

  const toggleCollapsed = (account: string) => {
    const next = collapsed.includes(account) ? collapsed.filter(a => a !== account) : [...collapsed, account]
    setCollapsed(next)
    try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next)) } catch {}
  }

  return (
    <nav class="flex flex-col min-h-0" aria-label="Projects" style={{ gap: '6px', flex: '0 1 auto', minHeight: '120px' }}>
      <div class="flex items-center justify-between shrink-0 sb-section" style={{ padding: '0 10px' }}>
        <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--ink-3)' }}>Projects</span>
        <button type="button" aria-label="Add project" title="Add project (P)" class="grid place-items-center cursor-pointer" style={{ border: 0, background: 'none', color: 'var(--ink-3)', padding: '0 2px' }} onClick={onAdd}>
          <span class="i-lucide-plus" style={{ width: '14px', height: '14px' }} />
        </button>
      </div>

      <label class="relative block shrink-0 sb-section" style={{ margin: '0 2px' }}>
        <span class="i-lucide-search absolute pointer-events-none" style={{ left: '9px', top: '8px', width: '12px', height: '12px', color: 'var(--ink-3)' }} />
        <input
          type="search"
          class="field"
          aria-label="Filter projects"
          placeholder="Filter projects"
          value={query}
          style={{ height: '28px', padding: '0 8px 0 27px', borderRadius: 'var(--r-sm)', fontSize: '12.5px', background: 'var(--elev)' }}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => { if (e.key === 'Escape') setQuery('') }}
        />
      </label>

      <div class="flex flex-col overflow-y-auto min-h-0" style={{ gap: '8px', overscrollBehavior: 'contain' }}>
        {groups.length === 0 && (
          <p class="sb-label" style={{ padding: '4px 9px', fontSize: '12px', color: 'var(--ink-3)' }}>No project matches “{query.trim()}”.</p>
        )}
        {groups.map(g => {
          const open = q !== '' || !collapsed.includes(g.account)
          const showAll = q !== '' || expanded.includes(g.account) || g.items.some((p, i) => i >= PREVIEW && p.name === selected)
          const visible = showAll ? g.items : g.items.slice(0, PREVIEW)
          const live = g.items.some(p => p.live > 0)
          return (
            <div key={g.account} class="flex flex-col shrink-0" style={{ gap: '1px' }}>
              <button
                type="button"
                aria-expanded={open}
                class="flex items-center w-full text-left cursor-pointer transition-colors duration-160 hover:bg-elev sb-section"
                style={{ gap: '7px', height: '26px', padding: '0 7px', borderRadius: 'var(--r-sm)', border: 0, background: 'none', color: 'var(--ink-2)' }}
                onClick={() => toggleCollapsed(g.account)}
              >
                <span class="i-lucide-chevron-right shrink-0" style={{ width: '11px', height: '11px', color: 'var(--ink-3)', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .2s var(--ease)' }} />
                <span class="grid place-items-center shrink-0" style={{ width: '16px', height: '16px', borderRadius: 'var(--r-xs)', background: 'var(--elev)', color: 'var(--ink-2)', fontSize: '10px', fontWeight: 700 }}>
                  {g.account.charAt(0).toUpperCase()}
                </span>
                <span class="flex-1 truncate" style={{ fontSize: '12px', fontWeight: 600 }}>{g.account}</span>
                {live && <Dot size={5} color="var(--state-work)" />}
                <span class="mono num" style={{ fontSize: '11px', color: 'var(--ink-3)' }} title={`${g.items.length} projects · ${g.active} active tasks`}>{g.items.length}</span>
              </button>

              {open && (
                <div class="flex flex-col" style={{ gap: '2px', animation: 'riseIn .24s var(--ease) both' }}>
                  {visible.map(p => {
                    const on = selected === p.name
                    const color = projectHue(p.name)
                    const busy = p.count > 0 || p.live > 0
                    const detail = busy ? `${p.live > 0 ? `${p.live} live · ` : ''}${p.count} active` : ''
                    return (
                      <button
                        key={p.name}
                        type="button"
                        aria-pressed={on}
                        aria-label={detail ? `${p.name}, ${detail}` : p.name}
                        title={p.name}
                        class="sb-project flex items-center w-full text-left shrink-0 cursor-pointer transition-colors duration-140 hover:bg-elev"
                        style={{
                          gap: '8px', height: '32px', padding: '0 10px 0 24px', borderRadius: 'var(--r-sm)', fontSize: '13px', border: 0,
                          color: on ? 'var(--ink)' : 'var(--ink-2)',
                          ...(on ? navOn : { background: 'transparent', boxShadow: 'none' }),
                        }}
                        onClick={() => onSelect(p.name)}
                      >
                        <span aria-hidden="true" class="shrink-0" style={{ width: '3px', height: '13px', borderRadius: '2px', background: color, boxShadow: on ? `0 0 0 3px ${soft(projectToken(p.name), 22)}` : 'none' }} />
                        {/* the first letter stays in the icon rail, beside the bar */}
                        <span class="truncate" aria-hidden="true" style={{ flex: '0 1 auto', minWidth: 0, fontWeight: on ? 600 : 450, opacity: busy || on ? 1 : 0.62 }}>
                          {p.name.charAt(0)}<span class="sb-label">{p.name.slice(1)}</span>
                        </span>
                        {busy && (
                          <span class="mono num sb-label" aria-hidden="true" style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--ink-3)' }} title={`${p.live} live · ${p.count} active`}>
                            {p.live > 0 && <><span style={{ color: 'var(--state-work)', fontWeight: 600 }}>{p.live} live</span> · </>}{p.count}
                          </span>
                        )}
                      </button>
                    )
                  })}
                  {g.items.length > PREVIEW && q === '' && (
                    <button
                      type="button"
                      class="text-left cursor-pointer hover:underline sb-label"
                      style={{ padding: '3px 8px', border: 0, background: 'none', color: 'var(--ink-2)', fontSize: '11.5px', fontWeight: 500 }}
                      onClick={() => setExpanded(showAll ? expanded.filter(a => a !== g.account) : [...expanded, g.account])}
                    >
                      {showAll ? 'Show less' : `Show all ${g.items.length}`}
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </nav>
  )
}
