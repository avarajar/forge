import { type FunctionComponent } from 'preact'
import { copyText } from '../config/api.js'

// the exact command an action runs, to copy into a terminal
export const Command: FunctionComponent<{ text: string }> = ({ text }) => (
  <div class="flex items-center min-w-0" style={{ gap: '6px' }}>
    <code class="truncate" title={text} style={{ fontSize: '11px', color: 'var(--ink-2)', padding: '2px 6px', borderRadius: '6px', background: 'var(--elev)' }}>{text}</code>
    <button type="button" aria-label="Copy command" title="Copy command" class="grid place-items-center shrink-0 cursor-pointer hover:text-ink" style={{ padding: '2px', color: 'var(--ink-3)', background: 'none', border: 0 }} onClick={() => copyText(text, 'Command')}>
      <span class="i-lucide-copy" style={{ width: '12px', height: '12px' }} />
    </button>
  </div>
)
