import { type FunctionComponent, type ComponentChildren } from 'preact'

export const PaneHeader: FunctionComponent<{ title: string; sub?: string; children?: ComponentChildren }> = ({ title, sub, children }) => (
  <div class="glass flex items-center flex-wrap shrink-0" style={{ gap: '10px', padding: '12px 20px', boxShadow: 'var(--chrome-edge)' }}>
    <div class="min-w-0">
      <h2 style={{ font: '400 22px/1.2 var(--serif)', letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>{title}</h2>
      {sub && <p class="mono" style={{ marginTop: '1px', fontSize: '11px', color: 'var(--ink-3)', overflowWrap: 'anywhere' }}>{sub}</p>}
    </div>
    <span style={{ flex: '1 1 40px' }} />
    {children}
  </div>
)
