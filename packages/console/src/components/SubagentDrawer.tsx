import { type FunctionComponent } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { SubagentEntry, SubagentTranscript } from '@forge-dev/core'
import { Drawer } from '@forge-dev/ui'
import { useNow } from '../hooks/useNow.js'
import { soft } from '../config/types.js'
import { formatSpan, roleHue, roleLabel, ROOM_STATE_WORD, subagentRoomState } from '../config/agentRooms.js'

const EVERY_MS = 3000

// what one subagent was asked, the tools it called and its answer, read from its own transcript
export const SubagentDrawer: FunctionComponent<{ project: string; sessionDir: string; agent: SubagentEntry; onClose: () => void }> = ({ project, sessionDir, agent, onClose }) => {
  const now = useNow()
  const [transcript, setTranscript] = useState<SubagentTranscript | null>(null)
  const [missing, setMissing] = useState(false)
  const done = agent.state === 'done'

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const res = await fetch(`/api/cw/subagents/${encodeURIComponent(project)}/${encodeURIComponent(sessionDir)}/${encodeURIComponent(agent.id)}`)
        if (!alive) return
        if (res.ok) { setTranscript(await res.json() as SubagentTranscript); setMissing(false) } else setMissing(true)
      } catch {
        // the next poll catches up
      }
    }
    void load()
    // a running subagent keeps writing; a finished one is read once more in case the last poll was early
    const timer = setInterval(load, EVERY_MS)
    const stop = done ? setTimeout(() => clearInterval(timer), EVERY_MS + 500) : null
    return () => { alive = false; clearInterval(timer); if (stop) clearTimeout(stop) }
  }, [project, sessionDir, agent.id, done])

  const hue = roleHue(agent.type)
  const state = subagentRoomState(agent)
  const span = formatSpan((agent.endedAt ?? now) - agent.startedAt)
  const label = { font: '600 12px/16px var(--serif)', color: 'var(--ink-3)', marginBottom: '6px' }

  return (
    <Drawer title={agent.description ?? roleLabel(agent.type)} onClose={onClose}>
      <div class="flex items-center flex-wrap" style={{ gap: '8px', fontSize: '12.5px', color: 'var(--ink-2)' }}>
        <span style={{ height: '20px', padding: '0 7px', borderRadius: '6px', font: '600 11.5px/20px var(--serif)', color: `var(${hue})`, background: soft(hue, 15) }}>{roleLabel(agent.type)}</span>
        <span style={{ color: state === 'perm' ? 'var(--state-perm)' : state === 'work' ? 'var(--state-work)' : 'var(--ink-3)' }}>{ROOM_STATE_WORD[state]}</span>
        <span class="mono" style={{ color: 'var(--ink-3)' }}>{done ? `took ${span}` : span}</span>
        <span class="mono" style={{ marginLeft: 'auto', color: 'var(--ink-3)' }}>{agent.toolUses} tool uses</span>
      </div>
      {state === 'perm' && (
        <div style={{ padding: '10px 12px', borderRadius: '10px', background: soft('--state-perm', 10), boxShadow: `inset 0 0 0 1px ${soft('--state-perm', 40)}`, fontSize: '12.5px', color: 'var(--ink)' }}>
          It wants to run <b class="mono">{agent.tool?.name}{agent.tool?.target ? ` ${agent.tool.target}` : ''}</b>. Answer it in the session's terminal.
        </div>
      )}

      {!transcript && (
        <div style={{ padding: '11px 13px', borderRadius: '12px', border: '1px dashed var(--hair-2)', color: 'var(--ink-3)', fontSize: '12.5px' }}>
          {missing ? 'Its transcript shows up here once it starts writing it.' : 'Reading its transcript…'}
        </div>
      )}

      {transcript?.prompt && (
        <section>
          <div style={label}>What it was asked</div>
          <div style={{ maxHeight: '180px', overflow: 'auto', padding: '10px 12px', borderRadius: '10px', background: 'var(--well)', boxShadow: 'inset 0 0 0 1px var(--hair)', fontSize: '12.5px', lineHeight: '19px', color: 'var(--ink-2)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{transcript.prompt}</div>
        </section>
      )}

      {transcript && (
        <section>
          <div style={label}>What it did · {transcript.steps.length}</div>
          {transcript.steps.length === 0
            ? <div style={{ fontSize: '12.5px', color: 'var(--ink-3)' }}>No tool calls yet.</div>
            : (
              <ol class="flex flex-col" style={{ margin: 0, padding: 0, listStyle: 'none', gap: '1px' }}>
                {transcript.steps.map((s, i) => (
                  <li key={i} class="flex items-center mono" style={{ gap: '8px', padding: '4px 8px', borderRadius: '7px', fontSize: '11.5px', color: 'var(--ink-3)', background: i === transcript.steps.length - 1 && !done ? 'var(--elev)' : undefined }}>
                    <b style={{ fontWeight: 500, color: 'var(--ink-2)' }}>{s.tool}</b>
                    <span class="truncate flex-1 min-w-0">{s.target ?? ''}</span>
                    {s.at != null && <span class="shrink-0">{formatSpan(now - s.at)} ago</span>}
                  </li>
                ))}
              </ol>
            )}
        </section>
      )}

      {transcript?.answer && (
        <section>
          <div style={label}>{done ? 'Its answer' : 'What it says so far'}</div>
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--card)', boxShadow: 'var(--lit), var(--shadow-m)', fontSize: '13px', lineHeight: '20px', color: 'var(--ink)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{transcript.answer}</div>
        </section>
      )}
    </Drawer>
  )
}
