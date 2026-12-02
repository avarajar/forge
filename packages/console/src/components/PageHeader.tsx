import { type FunctionComponent, type ComponentChildren } from 'preact'
import { sidebarOpen } from '../shell.js'

export const PageHeader: FunctionComponent<{
  title: ComponentChildren
  subtitle?: ComponentChildren
  leading?: ComponentChildren
  children?: ComponentChildren
  sticky?: boolean
  size?: 'lg' | 'md'
}> = ({ title, subtitle, leading, children, sticky = true, size = 'lg' }) => (
  <header
    class={`glass flex items-center flex-wrap shrink-0 ${sticky ? 'sticky z-20' : ''}`}
    style={{ top: 'var(--topbar-h)', gap: '12px 14px', padding: size === 'lg' ? '24px 32px 16px' : '14px 24px', boxShadow: 'var(--chrome-edge)' }}
  >
    {leading}
    <div class="min-w-0">
      <h1 class="truncate" style={{ font: `400 ${size === 'lg' ? 32 : 22}px/1.1 var(--serif)`, letterSpacing: '-0.015em' }}>{title}</h1>
      {subtitle && <p class="truncate" style={{ marginTop: size === 'lg' ? '8px' : '2px', fontSize: '13px', color: 'var(--ink-3)' }}>{subtitle}</p>}
    </div>
    <span style={{ flex: '1 1 40px' }} />
    {children && <div class="flex items-center flex-wrap" style={{ gap: '7px' }}>{children}</div>}
  </header>
)

export const MenuButton: FunctionComponent = () => (
  <button
    type="button"
    class="sb-toggle place-items-center shrink-0 cursor-pointer text-ink2 hover:text-ink"
    style={{ width: '30px', height: '30px', borderRadius: 'var(--r-sm)', border: 0, background: 'var(--card)', boxShadow: 'var(--shadow-s)' }}
    aria-label="Open sidebar"
    onClick={() => { sidebarOpen.value = true }}
  >
    <span class="i-lucide-menu" style={{ width: '15px', height: '15px' }} />
  </button>
)
