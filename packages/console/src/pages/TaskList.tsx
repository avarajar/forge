import { type FunctionComponent } from 'preact'
import { useMemo, useState } from 'preact/hooks'
import { ActionButton, Tabs } from '@forge-dev/ui'
import type { CWSession } from '@forge-dev/core'
import { QUICK_TYPES, getHarnessStyle, projectOf, quickLabel, sessionKey, type QuickType } from '../config/types.js'
import { modalOpen, useShortcut } from '../hooks/useShortcut.js'
import { TaskRow, DoneRow } from '../components/TaskCard.js'
import { ProjectBanner } from '../components/ProjectBanner.js'
import { StartCard, type ProjectMap } from '../components/StartCard.js'
import { ModuleBanners } from '../components/ModuleBanners.js'
import { Lane } from '../components/Lane.js'
import { Key } from '../components/Key.js'
import { stackParts, useProjectStack } from '../hooks/useProjectStack.js'

interface TaskListProps {
  spaces: CWSession[]
  allSpaces: CWSession[]
  matchesFilters: (s: CWSession, ignoreType?: boolean) => boolean
  projects: ProjectMap
  accountNames: string[]
  filterAccount: string | null
  filterProject: string | null
  onFilterProject: (p: string | null) => void
  filterType: QuickType | null
  onFilterType: (t: QuickType | null) => void
  harnessNames: string[]
  filterHarness: string | null
  onFilterHarness: (h: string | null) => void
  showDone: boolean
  onShowDone: (v: boolean) => void
  onSelectTask: (session: CWSession) => void
  onMarkDone: (session: CWSession) => void | Promise<void>
  onNewTask: () => void
  onRefresh: () => void
  onStarted: (session?: CWSession) => void
}

const DONE_LIMIT = 10
const LAYOUT_KEY = 'forge-task-layout'

type Layout = 'recent' | 'project'

const readLayout = (): Layout => {
  try {
    return localStorage.getItem(LAYOUT_KEY) === 'project' ? 'project' : 'recent'
  } catch {
    return 'recent'
  }
}

// the harness most of a list's tasks run on; ties go to the first one seen
const commonHarness = (list: CWSession[]): string => {
  const counts = new Map<string, number>()
  for (const s of list) {
    const h = s.harness ?? 'claude'
    counts.set(h, (counts.get(h) ?? 0) + 1)
  }
  let best = 'claude'
  let top = 0
  for (const [h, n] of counts) if (n > top) { best = h; top = n }
  return best
}

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

const sameDay = (iso: string | undefined, day: Date): boolean => {
  if (!iso) return false
  const d = new Date(iso)
  return d.getFullYear() === day.getFullYear() && d.getMonth() === day.getMonth() && d.getDate() === day.getDate()
}

// a quiet button look over the existing choices
const QuietSelect: FunctionComponent<{ label: string; value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }> }> = ({ label, value, onChange, options }) => (
  <select
    class="cursor-pointer bg-transparent hover:bg-well transition-colors duration-150"
    aria-label={label}
    value={value}
    onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
    style={{ height: '28px', padding: '0 26px 0 8px', borderRadius: '8px', border: 0, color: 'var(--ink-2)', fontSize: '12px', fontWeight: 500 }}
  >
    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
)

const GroupHead: FunctionComponent<{ project: string; account: string; count: number }> = ({ project, account, count }) => {
  const stack = stackParts(useProjectStack(project))
  return (
    <div class="flex items-baseline min-w-0" style={{ gap: '12px', padding: '16px 8px 8px', fontSize: '14px', fontWeight: 500 }}>
      <span class="shrink-0">{project || 'No project'}</span>
      <span class="truncate" style={{ fontSize: '12px', fontWeight: 400, color: 'var(--ink-3)' }}>{[account, stack.join(' · '), String(count)].filter(Boolean).join(' · ')}</span>
    </div>
  )
}

export const TaskList: FunctionComponent<TaskListProps> = ({
  spaces, allSpaces, matchesFilters, projects, accountNames, filterAccount, filterProject, onFilterProject,
  filterType, onFilterType, harnessNames, filterHarness, onFilterHarness, showDone, onShowDone,
  onSelectTask, onMarkDone, onNewTask, onRefresh, onStarted,
}) => {
  const [layout, setLayout] = useState<Layout>(readLayout)
  const changeLayout = (next: Layout) => {
    setLayout(next)
    try { localStorage.setItem(LAYOUT_KEY, next) } catch {}
  }

  // spaces arrive most recently opened first
  const active = useMemo(() => spaces.filter(s => s.status === 'active'), [spaces])
  // one pass over every task: done and active lists, and the type counts, which ignore the type filter
  const { done, allActive, scopedActive, typeCounts } = useMemo(() => {
    const done: CWSession[] = []
    const allActive: CWSession[] = []
    const scopedActive: CWSession[] = []
    const typeCounts = new Map<string, number>()
    for (const s of allSpaces) {
      if (s.status === 'done') {
        // spaces drops done tasks while the fold is closed, so they come from here
        if (matchesFilters(s)) done.push(s)
      } else if (s.status === 'active') {
        allActive.push(s)
        if (matchesFilters(s, true)) {
          scopedActive.push(s)
          typeCounts.set(s.type, (typeCounts.get(s.type) ?? 0) + 1)
        }
      }
    }
    return { done, allActive, scopedActive, typeCounts }
  }, [allSpaces, matchesFilters])
  const today = new Date()
  const doneToday = useMemo(() => done.filter(s => sameDay(s.closed, new Date())).length, [done])

  // D folds the done tasks, never while typing or behind a dialog
  useShortcut((e) => {
    if (e.key.toLowerCase() !== 'd' || modalOpen()) return
    e.preventDefault()
    onShowDone(!showDone)
  })

  const groups = useMemo(() => {
    const byProject = new Map<string, CWSession[]>()
    for (const s of active) {
      const key = projectOf(s)
      const list = byProject.get(key) ?? []
      list.push(s)
      byProject.set(key, list)
    }
    return Array.from(byProject, ([project, sessions]) => ({ project, sessions }))
  }, [active])

  const defaultHarness = useMemo(() => commonHarness(active), [active])
  const projectAccount = filterProject ? projects[filterProject]?.account ?? active[0]?.account : undefined

  const row = (s: CWSession, showProject: boolean) => (
    <TaskRow
      key={sessionKey(s)}
      session={s}
      defaultHarness={defaultHarness}
      showProject={showProject}
      onSelect={() => onSelectTask(s)}
      onMarkDone={s.type === 'login' ? undefined : () => onMarkDone(s)}
    />
  )

  return (
    <div class="tasks-grid page-fill">
      <Lane spaces={allActive} project={filterProject} onOpen={onSelectTask} />

      <div class="task-board">
        <div class="flex flex-col" style={{ padding: '16px 24px 0', gap: '12px' }}>
          <ModuleBanners />
          <StartCard projects={projects} accounts={accountNames} onStarted={onStarted} onOpenDrawer={onNewTask} />
        </div>

        {filterProject && (
          <div style={{ padding: '16px 24px 0' }}>
            <ProjectBanner
              project={filterProject}
              account={projectAccount}
              accounts={accountNames}
              onDeleted={() => { onFilterProject(null); onRefresh() }}
              onMoved={onRefresh}
            />
          </div>
        )}

        <section class="task-list" style={{ padding: '20px 24px 32px' }} aria-label="Today">
          <div class="flex items-center flex-wrap justify-between" style={{ gap: '8px 16px', marginBottom: '8px' }}>
            <h2 class="flex items-baseline flex-wrap" style={{ gap: '4px 12px', font: '400 20px/1.2 var(--serif)' }}>
              Today
              <span style={{ font: '400 13px var(--font)', color: 'var(--ink-3)' }}>
                {active.length} session{active.length === 1 ? '' : 's'} · {doneToday} done · {DAY.format(today).replace(',', '')}
              </span>
            </h2>
            <div class="flex items-center flex-wrap" style={{ gap: '8px' }}>
              <QuietSelect
                label="Filter by type"
                value={filterType ?? 'all'}
                onChange={(v) => onFilterType(v === 'all' ? null : v as QuickType)}
                options={[
                  { value: 'all', label: `All types ${scopedActive.length}` },
                  ...QUICK_TYPES.map(t => ({ value: t.key, label: `${quickLabel(t.key)} ${typeCounts.get(t.sessionType) ?? 0}` })),
                ]}
              />
              {harnessNames.length > 1 && (
                <QuietSelect
                  label="Filter by harness"
                  value={filterHarness ?? 'all'}
                  onChange={(v) => onFilterHarness(v === 'all' ? null : v)}
                  options={[{ value: 'all', label: 'Any harness' }, ...harnessNames.map(h => ({ value: h, label: getHarnessStyle(h).label }))]}
                />
              )}
              {!filterProject && (
                <Tabs
                  size="sm"
                  label="Order tasks"
                  tabs={[{ id: 'recent', label: 'Recent' }, { id: 'project', label: 'By project' }]}
                  active={layout}
                  onChange={(id) => changeLayout(id === 'project' ? 'project' : 'recent')}
                />
              )}
            </div>
          </div>

          {layout === 'recent' && !filterProject && active.map(s => row(s, true))}

          {(layout === 'project' || filterProject) && groups.map(g => (
            <div key={g.project}>
              {!filterProject && <GroupHead project={g.project} account={projects[g.project]?.account ?? g.sessions[0].account} count={g.sessions.length} />}
              {g.sessions.map(s => row(s, false))}
            </div>
          ))}

          {active.length === 0 && (
            <div class="flex flex-col items-center text-center" style={{ padding: '28px 16px', gap: '12px', borderTop: '1px solid var(--hair)' }}>
              <p style={{ fontSize: '13px', color: 'var(--ink-2)' }}>
                {filterType || filterHarness ? 'No active tasks match these filters.' : filterProject ? `No active tasks on ${filterProject}.` : 'No active tasks. Start something new.'}
              </p>
              <ActionButton label="New task" variant="primary" onClick={onNewTask} />
            </div>
          )}

          {done.length > 0 && (
            <button
              type="button"
              aria-expanded={showDone}
              class="flex items-center w-full text-left cursor-pointer hover:text-ink2"
              style={{ minHeight: '40px', padding: '0 8px', border: 0, borderTop: '1px solid var(--hair)', background: 'transparent', fontSize: '13px', color: 'var(--ink-3)' }}
              onClick={() => onShowDone(!showDone)}
            >
              <span class="inline-flex items-center" style={{ gap: '6px' }}>
                <span><b style={{ fontWeight: 500, color: 'var(--ink-2)' }}>{done.length} done</b> · {showDone ? 'hide' : 'show'}</span>
                <Key>D</Key>
              </span>
            </button>
          )}
          {showDone && done.slice(0, DONE_LIMIT).map(s => (
            <DoneRow key={sessionKey(s)} session={s} onSelect={() => onSelectTask(s)} />
          ))}
          {showDone && done.length > DONE_LIMIT && (
            <p style={{ padding: '8px', fontSize: '12px', color: 'var(--ink-3)' }}>Last {DONE_LIMIT} of {done.length}</p>
          )}
        </section>
      </div>
    </div>
  )
}
