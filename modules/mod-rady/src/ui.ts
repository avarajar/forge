// Shared styles, all from the console's theme.css tokens
import { h } from 'preact'

export const S = {
  card: { background: 'var(--card)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-card)' },
  led: { background: 'var(--led-bg)', borderRadius: '10px', padding: '8px 10px', display: 'flex', flexDirection: 'column', boxShadow: 'inset 0 1px 2px var(--led-inset)' },
  ledNum: { fontFamily: 'var(--pixel)', fontSize: '22px', lineHeight: '26px', color: 'var(--led-ink)' },
  meta: { fontSize: 'var(--fs-meta)', color: 'var(--ink-3)' },
  mono: { fontFamily: 'var(--mono)', fontSize: '12px' },
  h2: { margin: 0, fontFamily: 'var(--serif)', fontSize: 'var(--fs-head)', fontWeight: 700 },
  primary: { font: 'inherit', fontSize: '12px', fontWeight: 600, padding: '6px 14px', borderRadius: 'var(--r-sm)', border: 0, background: 'var(--blue)', color: 'var(--on-accent)', cursor: 'pointer', boxShadow: '0 2px 0 var(--blue-edge)' },
  danger: { font: 'inherit', fontSize: '12px', fontWeight: 600, padding: '6px 14px', borderRadius: 'var(--r-sm)', border: 0, background: 'var(--red-fill)', color: '#fff', cursor: 'pointer' },
  btn: { font: 'inherit', fontSize: '12px', padding: '3px 10px', borderRadius: '8px', border: '1px solid var(--hair-2)', background: 'transparent', color: 'var(--ink-2)', cursor: 'pointer' },
  field: { font: 'inherit', fontSize: '13px', background: 'var(--well)', color: 'var(--ink)', border: '1px solid var(--hair-2)', borderRadius: 'var(--r-sm)', padding: '8px 10px' },
  link: { background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'var(--ink-3)', fontSize: '12px', textDecoration: 'underline' },
} as const

export const COLUMN_COLOR = {
  waiting: 'var(--state-perm)',
  halfDone: 'var(--state-wait)',
  qa: 'var(--blue)',
  ready: 'var(--green)',
  parked: 'var(--ink-2)',
} as const

export function Icon({ d, size = 14 }: { d: string; size?: number }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', 'aria-hidden': 'true' }, h('path', { d }))
}

export function Dots() {
  return h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' },
    h('circle', { cx: 5, cy: 12, r: 1.8 }), h('circle', { cx: 12, cy: 12, r: 1.8 }), h('circle', { cx: 19, cy: 12, r: 1.8 }))
}
