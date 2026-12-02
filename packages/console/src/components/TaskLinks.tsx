import { type FunctionComponent } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { showToast } from '@forge-dev/ui'
import type { CWSession } from '@forge-dev/core'
import type { ReviewEntry } from '../hooks/useTaskReview.js'
import { editorsInfo, loadEditors, openTaskInEditor } from '../hooks/useEditors.js'
import { ticketLink } from '../config/types.js'

export const secondaryButton = {
  padding: '6px 12px', borderRadius: 'var(--r-sm)', border: 0, background: 'var(--card)',
  color: 'var(--ink)', fontSize: '12.5px', fontWeight: 500, boxShadow: 'var(--shadow-s)', whiteSpace: 'nowrap' as const, textDecoration: 'none',
}
export const secondaryClass = 'inline-flex items-center gap-1 cursor-pointer transition-all duration-180 ease-spring hover:-translate-y-px hover:shadow-m hover:text-ink'

const disabledButton = { ...secondaryButton, background: 'var(--well)', color: 'var(--ink-4)', boxShadow: 'var(--inset-s)' }

const LinkButton: FunctionComponent<{ href: string; title: string }> = ({ href, title, children }) => (
  <a class={secondaryClass} style={secondaryButton} href={href} target="_blank" rel="noopener noreferrer" title={title}>
    {children} <span class="i-lucide-external-link" style={{ width: '12px', height: '12px' }} />
  </a>
)

// always rendered, so the action stays findable while review state loads or when it does not apply
export const GitHubButton: FunctionComponent<{ entry: ReviewEntry | null }> = ({ entry }) => {
  const github = entry?.state?.github
  if (!github || github.url === null) {
    const reason = !entry ? 'Checking the repository…' : entry.error ?? github?.reason ?? 'This task has no GitHub remote'
    return (
      <button type="button" class="inline-flex items-center gap-1 cursor-not-allowed" style={disabledButton} disabled title={reason}>
        GitHub <span class="i-lucide-external-link" style={{ width: '12px', height: '12px' }} />
      </button>
    )
  }
  return <LinkButton href={github.url} title={github.label}>GitHub</LinkButton>
}

// only tasks started from a Linear or Notion link have one
export const TicketButton: FunctionComponent<{ session: CWSession }> = ({ session }) => {
  const ticket = ticketLink(session)
  return ticket && <LinkButton href={ticket.url} title={ticket.url}>{ticket.label}</LinkButton>
}

export const EditorButton: FunctionComponent<{ session: CWSession; entry: ReviewEntry | null }> = ({ session, entry }) => {
  const [menuOpen, setMenuOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { void loadEditors() }, [])
  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setMenuOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const editors = editorsInfo.value
  const editorList = editors?.enabled ? editors.editors : []
  // editors only open on the machine running Forge
  if (editorList.length === 0) return null
  const workspace = entry?.state?.workspace
  if (workspace !== 'ready') {
    const reason = !entry ? 'Checking the worktree…' : workspace === 'missing' ? 'Workspace not created yet' : 'This session has no worktree'
    return <button type="button" class="cursor-not-allowed" style={disabledButton} disabled title={reason}>Open in {editorList.length === 1 ? editorList[0].label : 'editor'}</button>
  }

  const open = async (editorId: string) => {
    setMenuOpen(false)
    try {
      await openTaskInEditor(session, editorId)
    } catch (err) {
      showToast((err as Error).message, 'error')
    }
  }

  if (editorList.length === 1) {
    return <button type="button" class={secondaryClass} style={secondaryButton} onClick={() => open(editorList[0].id)}>Open in {editorList[0].label}</button>
  }
  return (
    <div class="relative" ref={ref}>
      <button type="button" class={secondaryClass} style={secondaryButton} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
        Open in editor <span class="i-lucide-chevron-down" style={{ width: '12px', height: '12px' }} />
      </button>
      {menuOpen && (
        <div class="popover absolute right-0 top-full z-30 flex flex-col" style={{ marginTop: '6px', minWidth: '160px', padding: '5px', borderRadius: '12px' }}>
          {editorList.map(editor => (
            <button key={editor.id} type="button" class="text-left cursor-pointer hover:bg-elev" style={{ padding: '7px 10px', borderRadius: '8px', border: 0, background: 'none', color: 'var(--ink)', fontSize: '13px' }} onClick={() => open(editor.id)}>
              {editor.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
