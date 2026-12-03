import type { CSSProperties, FC } from 'react';
import { fonts } from './fonts';

// a pointer in logical coordinates; pressed (0..1) shrinks it and shows a click ripple
export const Cursor: FC<{ x: number; y: number; pressed?: number; opacity?: number }> = ({ x, y, pressed = 0, opacity = 1 }) => (
  <div style={{ position: 'absolute', left: x, top: y, zIndex: 50, pointerEvents: 'none', opacity }}>
    {pressed > 0 && (
      <span style={{ position: 'absolute', left: -14, top: -14, width: 28, height: 28, borderRadius: '50%', border: '2px solid var(--blue-2)', opacity: pressed, scale: String(0.6 + 0.6 * pressed) }} />
    )}
    <svg width="22" height="26" viewBox="0 0 22 26" style={{ position: 'absolute', left: -3, top: -2, scale: String(1 - 0.1 * pressed), transformOrigin: '3px 2px', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.5))' }}>
      <path d="M3 2 L3 21 L8 16.5 L11.5 24 L15 22.5 L11.5 15 L18 15 Z" fill="#EEF0FF" stroke="#0B0D22" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  </div>
);

export type KeyPressProps = {
  // keycaps in order, e.g. ['⌘', 'K'] or ['↵']
  keys: string[];
  // what the press does, shown beside the caps
  label?: string;
  // 0..1 visibility; use pop()/tween() to bring it in and out
  show: number;
  // 0..1, the caps being pushed down
  pressed?: number;
  // where it sits; bottom centre by default
  position?: 'bottom' | 'top' | 'center';
  // horizontal centre in logical px; the whole canvas by default
  x?: number;
  style?: CSSProperties;
};

// large keycaps that show which key the viewer would press
export const KeyPress: FC<KeyPressProps> = ({ keys, label, show, pressed = 0, position = 'bottom', x, style }) => {
  if (show <= 0.001) return null;
  const place: CSSProperties = position === 'top' ? { top: 74 } : position === 'center' ? { top: '50%', marginTop: -34 } : { bottom: 30 };
  return (
    <div style={{ position: 'absolute', display: 'flex', justifyContent: 'center', zIndex: 60, pointerEvents: 'none', ...(x === undefined ? { left: 0, right: 0 } : { left: x - 400, width: 800 }), ...place, ...style }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 16px 10px 10px',
          borderRadius: 18,
          background: 'rgba(15,18,48,.86)',
          boxShadow: '0 0 0 1px var(--hair-2), 0 24px 48px -16px rgba(3,4,16,.8)',
          opacity: Math.min(1, show * 1.5),
          scale: String(0.85 + 0.15 * show),
          translate: `0 ${(1 - show) * 12}px`,
        }}
      >
        {keys.map((k) => (
          <span
            key={k}
            style={{
              display: 'grid',
              placeItems: 'center',
              minWidth: 46,
              height: 46,
              padding: '0 12px',
              borderRadius: 11,
              fontFamily: k.length > 1 ? fonts.sans : fonts.mono,
              fontWeight: 600,
              fontSize: k.length > 1 ? 16 : 22,
              color: 'var(--ink)',
              background: 'linear-gradient(180deg, #262B5C, #1C2049)',
              boxShadow: `inset 0 1px 0 rgba(214,220,255,.14), 0 ${4 * (1 - pressed)}px 0 #0A0C24, 0 0 0 1px var(--hair-2)`,
              translate: `0 ${4 * pressed}px`,
            }}
          >
            {k}
          </span>
        ))}
        {label && <span style={{ marginLeft: 4, fontFamily: fonts.serif, fontWeight: 600, fontSize: 18, color: 'var(--ink)' }}>{label}</span>}
      </div>
    </div>
  );
};
