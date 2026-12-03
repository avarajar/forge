import type { CSSProperties, FC, ReactNode } from 'react';
import { fonts } from './fonts';
import { Icon, OrkyMark } from './icons';
import { STATES, type ProjectKey, type StateKey, type TypeKey } from './data';
import { ProjectBar, StateDot, StateGlyph, TypeBlock } from './primitives';
import { CounterLeds } from './AppFrame';

// a browser window: traffic lights, the local address and a "local only" chip
export const BrowserWindow: FC<{ width: number; radius?: number; children: ReactNode; style?: CSSProperties }> = ({ width, radius = 14, children, style }) => (
  <div
    style={{
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width,
      marginLeft: -width / 2,
      display: 'flex',
      flexDirection: 'column',
      borderRadius: radius,
      overflow: 'hidden',
      background: 'var(--bg)',
      boxShadow: '0 0 0 1px var(--hair-2), 0 30px 70px -30px rgba(3,4,16,.9)',
      ...style,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 34, flex: 'none', padding: '0 12px', background: 'var(--bg-2)', boxShadow: 'inset 0 -1px 0 var(--hair)' }}>
      <span style={{ display: 'flex', gap: 6, flex: 'none' }}>
        {['#FF6680', '#FFC75F', '#4FE0A0'].map((c) => <i key={c} style={{ width: 10, height: 10, borderRadius: 99, background: `color-mix(in srgb, ${c} 70%, var(--bg-2))` }} />)}
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 22, padding: '0 12px', borderRadius: 7, background: 'var(--well)', boxShadow: 'inset 0 0 0 1px var(--hair)', fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>
          <Icon name="qa" size={12} color="var(--ink-3)" stroke={2} />
          127.0.0.1:3000
        </span>
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 22, padding: '0 9px', borderRadius: 99, flex: 'none', fontSize: 11.5, fontWeight: 500, color: 'var(--state-work)', background: 'color-mix(in srgb, var(--state-work) 12%, transparent)', whiteSpace: 'nowrap' }}>
        <StateGlyph shape="solid" color="var(--state-work)" size={7} />
        local only
      </span>
    </div>
    <div style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }}>{children}</div>
  </div>
);

export type FoldsRowProps = { type: TypeKey; title: string; project: ProjectKey; state: StateKey; sub?: string; age?: string; compact?: boolean; style?: CSSProperties };

// a task row that folds: state label in its own column when wide, under the title when narrow
export const FoldsRow: FC<FoldsRowProps> = ({ type, title, project, state, sub, age, compact, style }) => {
  const st = STATES[state];
  const c = `var(${st.token})`;
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: compact ? '52px 12px minmax(0,1fr) 28px' : '60px 12px minmax(0,1fr) 130px 34px',
        alignItems: 'center',
        gap: 12,
        height: compact ? 56 : 54,
        paddingRight: 14,
        borderRadius: 'var(--r-md)',
        overflow: 'hidden',
        background: st.attention ? `color-mix(in srgb, ${c} 8%, var(--card))` : 'var(--card)',
        boxShadow: st.attention ? `var(--lit), 0 0 0 1.5px color-mix(in srgb, ${c} 85%, transparent)` : 'var(--shadow-card)',
        ...style,
      }}
    >
      <TypeBlock type={type} width={compact ? 52 : 60} />
      <StateDot state={state} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--ink-3)', whiteSpace: 'nowrap', overflow: 'hidden' }}>
          <ProjectBar project={project} height={10} />
          {compact ? <span style={{ color: c, fontWeight: 500 }}>{st.label}</span> : <span style={{ fontFamily: fonts.mono }}>{sub}</span>}
        </span>
      </span>
      {!compact && <span style={{ fontSize: 12.5, fontWeight: 500, color: c, whiteSpace: 'nowrap' }}>{st.label}</span>}
      <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)', textAlign: 'right' }}>{age}</span>
    </div>
  );
};

// the phone's top bar: menu button, mark, the need and working counters
export const PhoneTopBar: FC<{ need: number; working: number; menuPressed?: number }> = ({ need, working, menuPressed = 0 }) => (
  <header style={{ display: 'flex', alignItems: 'center', gap: 10, height: 52, flex: 'none', padding: '0 14px', background: 'var(--glass)', boxShadow: '0 1px 0 var(--hair)' }}>
    <span style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: 10, background: menuPressed > 0 ? 'var(--card-2)' : 'var(--card)', boxShadow: '0 0 0 1px var(--hair-2)', scale: String(1 - 0.08 * menuPressed) }}>
      <Icon name="general" size={17} color="var(--ink)" />
    </span>
    <OrkyMark size={24} />
    <b style={{ fontFamily: fonts.serif, fontSize: 18, fontWeight: 700, letterSpacing: '-.02em' }}>Orky</b>
    <CounterLeds counters={{ need, working }} size={17} gap={8} style={{ marginLeft: 'auto' }} />
  </header>
);
