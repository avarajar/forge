import type { CSSProperties, FC, ReactNode } from 'react';
import { fonts } from './fonts';
import { Icon } from './icons';
import { HARNESSES, PROJECTS, STATES, TYPES, type HarnessKey, type ProjectKey, type Shape, type StateKey, type TypeKey } from './data';

// state as shape: solid working, ring waiting, diamond approval, cross error, hollow idle, exit
export const StateGlyph: FC<{ shape: Shape; color: string; size?: number; style?: CSSProperties }> = ({ shape, color, size = 10, style }) => {
  const base: CSSProperties = { position: 'relative', display: 'inline-block', flex: 'none', width: size, height: size, color, ...style };
  if (shape === 'solid') return <i style={{ ...base, borderRadius: '50%', background: color }} />;
  if (shape === 'ring') return <i style={{ ...base, borderRadius: '50%', boxShadow: `inset 0 0 0 ${size * 0.22}px ${color}` }} />;
  if (shape === 'hollow') return <i style={{ ...base, borderRadius: '50%', boxShadow: `inset 0 0 0 ${size * 0.15}px ${color}` }} />;
  if (shape === 'diamond') return <i style={{ ...base, width: size * 0.9, height: size * 0.9, margin: `0 ${size * 0.05}px`, borderRadius: size * 0.15, background: color, rotate: '45deg' }} />;
  if (shape === 'exit') {
    return (
      <i style={{ ...base, borderRadius: '50%', boxShadow: `inset 0 0 0 ${size * 0.15}px ${color}` }}>
        <i style={{ position: 'absolute', left: size * 0.25, right: size * 0.25, top: size * 0.425, height: size * 0.15, borderRadius: 1, background: color }} />
      </i>
    );
  }
  const bar: CSSProperties = { position: 'absolute', left: size * 0.38, top: -size * 0.1, width: size * 0.24, height: size * 1.2, borderRadius: 2, background: color };
  return (
    <i style={base}>
      <i style={{ ...bar, rotate: '45deg' }} />
      <i style={{ ...bar, rotate: '-45deg' }} />
    </i>
  );
};

// a state's glyph in its own colour
export const StateDot: FC<{ state: StateKey; size?: number; style?: CSSProperties }> = ({ state, size, style }) => (
  <StateGlyph shape={STATES[state].shape} color={`var(${STATES[state].token})`} size={size} style={style} />
);

// recessed scoreboard well with dot-matrix digits; flash (0..1) is the glow after a tick
export const Led: FC<{ children: ReactNode; color?: string; size?: number; flash?: number; style?: CSSProperties }> = ({ children, color = 'var(--led-ink)', size = 20, flash = 0, style }) => (
  <span
    style={{
      display: 'inline-grid',
      gridAutoFlow: 'column',
      alignItems: 'center',
      justifyItems: 'center',
      gap: 8,
      minWidth: size * 1.5,
      height: size * 1.4,
      padding: `0 ${size * 0.3}px`,
      borderRadius: size * 0.4,
      background: 'var(--led-bg)',
      color,
      fontFamily: fonts.pixel,
      fontSize: size,
      lineHeight: 1,
      letterSpacing: '.04em',
      boxShadow: `inset 0 2px 5px rgba(0,0,0,.65), inset 0 0 0 1px rgba(255,255,255,.05), 0 1px 0 var(--sheen)${flash > 0 ? `, 0 0 ${18 * flash}px ${4 * flash}px color-mix(in srgb, ${color} ${Math.round(45 * flash)}%, transparent)` : ''}`,
      textShadow: `0 0 ${9 + 14 * flash}px color-mix(in srgb, ${color} ${60 + Math.round(40 * flash)}%, transparent)`,
      scale: String(1 + 0.12 * flash),
      ...style,
    }}
  >
    {children}
  </span>
);

// warm tone of a usage share, like warmTone() in the console
export const warmTone = (percent: number): string => (percent >= 90 ? 'var(--state-err)' : percent >= 75 ? 'var(--state-wait)' : 'var(--led-off)');

const CELL = { sm: { width: 5, height: 14, gap: 2, radius: 1.5 }, md: { width: 7, height: 16, gap: 2.5, radius: 2 } } as const;

export type BudgetCellsProps = {
  percent: number;
  cells?: number;
  size?: keyof typeof CELL;
  // fill the last cell part way from the bottom instead of rounding to whole cells
  partial?: boolean;
  // 'last': the last lit cell turns warm past 50 %; 'all': every lit cell takes warmTone(percent)
  tone?: 'last' | 'all';
};

// a row of budget cells lit up to `percent`
export const BudgetCells: FC<BudgetCellsProps> = ({ percent, cells = 10, size = 'sm', partial = false, tone = 'last' }) => {
  const d = CELL[size];
  const lit = Math.round((percent / 100) * cells);
  const all = warmTone(percent);
  return (
    <span style={{ display: 'flex', gap: d.gap }}>
      {Array.from({ length: cells }, (_, i) => {
        const fill = partial ? Math.max(0, Math.min(1, (percent / 100) * cells - i)) : i < lit ? 1 : 0;
        const c = tone === 'all' ? all : i === lit - 1 && percent > 50 ? 'var(--state-wait)' : 'var(--led-off)';
        const glow = fill > 0 ? `0 0 6px color-mix(in srgb, ${c} 55%, transparent)` : undefined;
        const cell = { width: d.width, height: d.height, borderRadius: d.radius, background: 'var(--led-dim)' };
        if (!partial) return <i key={i} style={{ ...cell, background: fill ? c : cell.background, boxShadow: glow }} />;
        return (
          <i key={i} style={{ ...cell, position: 'relative', overflow: 'hidden' }}>
            <i style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${fill * 100}%`, background: c, boxShadow: glow }} />
          </i>
        );
      })}
    </span>
  );
};

// solid, tilted state tag; the glyph keeps the shape so state never rests on hue alone
export const StateSticker: FC<{ state: StateKey; label?: string; large?: boolean; style?: CSSProperties }> = ({ state, label, large, style }) => {
  const c = `var(${STATES[state].token})`;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        height: large ? 30 : 25,
        padding: large ? '0 13px 0 11px' : '0 10px 0 8px',
        borderRadius: 8,
        background: c,
        color: 'var(--on-state)',
        fontFamily: fonts.sans,
        fontWeight: 600,
        fontSize: large ? 14.5 : 12.5,
        whiteSpace: 'nowrap',
        rotate: '-2deg',
        transformOrigin: 'left center',
        boxShadow: `0 2px 0 color-mix(in srgb, ${c} 55%, #000), 0 8px 16px -8px color-mix(in srgb, ${c} 70%, transparent)`,
        ...style,
      }}
    >
      <StateGlyph shape={STATES[state].shape} color="var(--on-state)" size={large ? 10 : 9} />
      {label ?? STATES[state].label}
    </span>
  );
};

// a project's vertical bar
export const ProjectBar: FC<{ project: ProjectKey; height?: number }> = ({ project, height = 13 }) => (
  <span style={{ display: 'inline-block', flex: 'none', width: 3, height, borderRadius: 2, background: `var(${PROJECTS[project].token})` }} />
);

// harness pill: tinted background, harness colour text
export const HarnessChip: FC<{ harness: HarnessKey; height?: number; style?: CSSProperties }> = ({ harness, height = 20, style }) => {
  const h = `var(${HARNESSES[harness].token})`;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', height, padding: '0 8px', borderRadius: 99, fontSize: 11.5, fontWeight: 500, whiteSpace: 'nowrap', color: h, background: `color-mix(in srgb, ${h} 13%, transparent)`, flex: 'none', ...style }}>
      {HARNESSES[harness].label}
    </span>
  );
};

// full-height type block at the start of a row; quiet rows get the tint
export const TypeBlock: FC<{ type: TypeKey; quiet?: boolean; width?: number }> = ({ type, quiet, width = 68 }) => {
  const t = TYPES[type];
  return (
    <span
      style={{
        alignSelf: 'stretch',
        width,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        fontFamily: fonts.serif,
        fontWeight: 600,
        fontSize: 12,
        background: quiet ? `color-mix(in srgb, var(${t.token}) 15%, var(--card))` : `linear-gradient(180deg, rgba(255,255,255,.16), transparent 55%), var(${t.token})`,
        color: quiet ? `var(${t.ink})` : 'var(--type-on)',
        boxShadow: quiet ? 'inset -1px 0 0 var(--hair)' : 'inset -1px 0 0 rgba(0,0,0,.14)',
      }}
    >
      <Icon name={t.icon} size={17} stroke={2.2} />
      {t.label}
    </span>
  );
};

// small tilted type chip, used in headers
export const TypeChip: FC<{ type: TypeKey; style?: CSSProperties }> = ({ type, style }) => {
  const t = TYPES[type];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 23, padding: '0 9px 0 7px', borderRadius: 7, background: `var(${t.token})`, color: 'var(--type-on)', fontFamily: fonts.serif, fontWeight: 600, fontSize: 12, rotate: '-2deg', ...style }}>
      <Icon name={t.icon} size={13} stroke={2.2} />
      {t.label}
    </span>
  );
};

// keycap hint
export const Kbd: FC<{ children: ReactNode; onAccent?: boolean; style?: CSSProperties }> = ({ children, onAccent, style }) => (
  <span
    style={{
      display: 'inline-grid',
      placeItems: 'center',
      minWidth: 19,
      height: 19,
      padding: '0 5px',
      fontFamily: fonts.mono,
      fontWeight: 500,
      fontSize: 11,
      lineHeight: 1,
      borderRadius: 5,
      ...(onAccent
        ? { color: 'var(--on-accent)', border: '1px solid color-mix(in srgb, var(--on-accent) 35%, transparent)' }
        : { color: 'var(--ink-2)', background: 'var(--card-2)', border: '1px solid var(--hair-2)', borderBottomWidth: 2 }),
      ...style,
    }}
  >
    {children}
  </span>
);

// console button; pressed (0..1) pushes the primary one down onto its edge
export const Button: FC<{ children: ReactNode; primary?: boolean; pressed?: number; height?: number; style?: CSSProperties }> = ({ children, primary, pressed = 0, height = 31, style }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      height,
      padding: '0 11px',
      borderRadius: 9,
      fontSize: 13,
      fontWeight: primary ? 600 : 500,
      whiteSpace: 'nowrap',
      flex: 'none',
      ...(primary
        ? { background: pressed > 0 ? 'var(--blue-2)' : 'var(--blue)', color: 'var(--on-accent)', translate: `0 ${2 * pressed}px`, boxShadow: `0 ${2 * (1 - pressed)}px 0 var(--blue-edge), var(--shadow-primary)` }
        : { background: 'var(--card-2)', color: 'var(--ink)', boxShadow: '0 0 0 1px var(--hair-2)', scale: String(1 - 0.03 * pressed) }),
      ...style,
    }}
  >
    {children}
  </span>
);

