import { type FunctionComponent } from 'preact'

export type StateGlyphShape = 'solid' | 'ring' | 'diamond' | 'cross' | 'hollow' | 'exit'

// a session state as a shape, so it reads without hue; only the solid one moves, and only when live
export const StateGlyph: FunctionComponent<{ shape: StateGlyphShape; color?: string; live?: boolean; size?: number }> = ({
  shape, color = 'var(--ink-3)', live, size = 8,
}) => {
  const box = { width: `${size}px`, height: `${size}px`, color }
  const base = { display: 'inline-block', flexShrink: 0, position: 'relative' as const, ...box }

  if (shape === 'cross') {
    const bar = { position: 'absolute' as const, left: '50%', top: '50%', width: '2px', height: `${size + 2}px`, marginLeft: '-1px', marginTop: `-${(size + 2) / 2}px`, background: 'currentColor', borderRadius: '1px' }
    return (
      <span aria-hidden="true" style={base}>
        <span style={{ ...bar, transform: 'rotate(45deg)' }} />
        <span style={{ ...bar, transform: 'rotate(-45deg)' }} />
      </span>
    )
  }

  // a hollow ring with a stop bar, so a finished session differs from an idle one
  if (shape === 'exit') {
    return (
      <span aria-hidden="true" style={{ ...base, borderRadius: '50%', boxShadow: 'inset 0 0 0 1.5px currentColor' }}>
        <span style={{ position: 'absolute', left: '25%', right: '25%', top: '50%', height: '1.5px', marginTop: '-0.75px', background: 'currentColor', borderRadius: '1px' }} />
      </span>
    )
  }

  const shaped =
    shape === 'ring' ? { borderRadius: '50%', boxShadow: 'inset 0 0 0 2px currentColor' }
    : shape === 'hollow' ? { borderRadius: '50%', boxShadow: 'inset 0 0 0 1.5px currentColor' }
    : shape === 'diamond' ? { borderRadius: '1.5px', background: 'currentColor', transform: 'rotate(45deg) scale(.85)' }
    : { borderRadius: '50%', background: 'currentColor', animation: live ? 'breathe 2.4s var(--ease) infinite' : undefined }
  return <span aria-hidden="true" style={{ ...base, ...shaped }} />
}
