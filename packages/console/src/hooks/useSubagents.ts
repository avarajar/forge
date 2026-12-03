import { useEffect, useState } from 'preact/hooks'
import type { SubagentsView } from '@forge-dev/core'

const EVERY_MS = 2000

// a session's subagents, read from its Claude Code hooks; polls only while `enabled` and the tab is visible
export function useSubagents(project: string, sessionDir: string, enabled: boolean): SubagentsView | null {
  const [view, setView] = useState<SubagentsView | null>(null)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    let inFlight = false
    const load = async () => {
      if (inFlight || document.visibilityState !== 'visible') return
      inFlight = true
      try {
        const res = await fetch(`/api/cw/subagents/${encodeURIComponent(project)}/${encodeURIComponent(sessionDir)}`)
        if (res.ok && alive) setView(await res.json() as SubagentsView)
      } catch {
        // the server restarting; the next poll catches up
      } finally {
        inFlight = false
      }
    }
    void load()
    const timer = setInterval(load, EVERY_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [project, sessionDir, enabled])

  return view
}
