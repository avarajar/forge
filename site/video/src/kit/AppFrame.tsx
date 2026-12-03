import type { CSSProperties, FC, ReactNode } from 'react';
import { fonts } from './fonts';
import { Icon, OrkyMark, type IconName } from './icons';
import { PROJECT_KEYS, PROJECTS, STATES, type ProjectKey, type StateKey } from './data';
import { BudgetCells, Kbd, Led, ProjectBar, StateDot, StateGlyph } from './primitives';

export type SidebarVariant = 'full' | 'rail' | 'none';

export type Counters = { need: number; working: number; idle: number };
// flash per counter (0..1), the glow after a tick
export type CounterFlash = Partial<Record<keyof Counters, number>>;

export type SessionTab = { title: string; state: StateKey; project: ProjectKey; selected?: boolean };

export type Budget = { percent: number; label?: string };

const NAV: Array<{ icon: IconName; label: string; count?: string }> = [
  { icon: 'tasks', label: 'Tasks' },
  { icon: 'accounts', label: 'Accounts', count: '3' },
  { icon: 'skills', label: 'Skills', count: '24' },
  { icon: 'prototypes', label: 'Prototypes' },
  { icon: 'qa', label: 'QA', count: '2' },
  { icon: 'memory', label: 'Memory' },
];

export type SidebarProps = {
  variant?: Exclude<SidebarVariant, 'none'>;
  page?: string;
  // a count and the state that colours it, per project
  projects?: Partial<Record<ProjectKey, { count: number; state?: StateKey }>>;
  width?: number;
};

export const Sidebar: FC<SidebarProps> = ({ variant = 'full', page = 'Tasks', projects = {}, width }) => {
  const rail = variant === 'rail';
  const item = (on: boolean): CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: rail ? 'center' : undefined,
    gap: 10,
    height: 34,
    padding: rail ? 0 : '0 10px',
    borderRadius: 'var(--r-sm)',
    color: on ? 'var(--ink)' : 'var(--ink-2)',
    fontSize: 13.5,
    ...(on ? { background: 'var(--card-2)', boxShadow: 'var(--lit), 0 0 0 1px var(--ring)' } : {}),
  });
  return (
    <aside
      style={{
        width: width ?? (rail ? 60 : 212),
        flex: 'none',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        padding: rail ? '14px 10px' : '16px 12px 14px',
        background: 'var(--glass)',
        boxShadow: 'inset -1px 0 0 var(--hair)',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: rail ? 'center' : undefined, gap: 10, padding: rail ? 0 : '2px 8px' }}>
        <OrkyMark size={26} />
        {!rail && <b style={{ fontFamily: fonts.serif, fontSize: 19, fontWeight: 700, letterSpacing: '-.02em', lineHeight: 1 }}>Orky</b>}
        {!rail && <small style={{ marginLeft: 'auto', fontFamily: fonts.mono, fontSize: 11, color: 'var(--ink-3)' }}>0.1.48</small>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: rail ? 'center' : undefined, gap: 8, height: 34, padding: rail ? 0 : '0 10px', borderRadius: 'var(--r-sm)', background: 'var(--well)', boxShadow: 'inset 0 0 0 1px var(--hair)', color: 'var(--ink-3)', fontSize: 13 }}>
        <Icon name="search" size={16} />
        {!rail && <span>Search</span>}
        {!rail && <Kbd style={{ marginLeft: 'auto' }}>⌘K</Kbd>}
      </div>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {NAV.map((n) => {
          const on = n.label === page;
          return (
            <div key={n.label} style={item(on)}>
              <Icon name={n.icon} size={16} color={on ? 'var(--blue)' : 'var(--ink-3)'} />
              {!rail && <span>{n.label}</span>}
              {!rail && n.count && <span style={{ marginLeft: 'auto', fontFamily: fonts.mono, fontSize: 11, color: 'var(--ink-3)' }}>{n.count}</span>}
            </div>
          );
        })}
      </nav>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {!rail && (
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 10px 6px', fontSize: 12, fontWeight: 500, color: 'var(--ink-3)' }}>
            Projects <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
          </div>
        )}
        {PROJECT_KEYS.map((p) => {
          const info = projects[p];
          return (
            <div key={p} style={{ ...item(false), gap: rail ? 5 : 10 }}>
              <ProjectBar project={p} />
              {rail ? (
                <span style={{ fontFamily: fonts.serif, fontWeight: 600, fontSize: 12, color: 'var(--ink-2)' }}>{PROJECTS[p].initial}</span>
              ) : (
                <>
                  <span>{p}</span>
                  {info && (
                    <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontFamily: fonts.mono, fontSize: 11, color: 'var(--ink-3)' }}>
                      {info.state && STATES[info.state].attention && <StateDot state={info.state} size={7} />}
                      {info.count}
                    </span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </nav>
      {!rail && (
        <div style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', padding: 3, borderRadius: 'var(--r-sm)', background: 'var(--well)', boxShadow: 'inset 0 0 0 1px var(--hair)' }}>
          <span style={{ height: 26, borderRadius: 7, fontSize: 12, display: 'grid', placeItems: 'center', background: 'var(--card-2)', color: 'var(--ink)', boxShadow: 'var(--shadow-m)' }}>Night</span>
          <span style={{ height: 26, borderRadius: 7, fontSize: 12, display: 'grid', placeItems: 'center', color: 'var(--ink-3)' }}>Day</span>
        </div>
      )}
    </aside>
  );
};

export type TopBarProps = {
  page?: string;
  tabs?: SessionTab[];
  counters: Counters;
  flash?: CounterFlash;
  budget?: Budget;
  // hide the counter labels when the bar is narrow
  compact?: boolean;
};

export const COUNTERS: Array<{ key: keyof Counters; state: StateKey; color: string; label: string }> = [
  { key: 'need', state: 'permission', color: 'var(--state-perm)', label: 'need you' },
  { key: 'working', state: 'working', color: 'var(--state-work)', label: 'working' },
  { key: 'idle', state: 'idle', color: 'var(--led-idle)', label: 'idle' },
];

// the need, working and idle LEDs; only the counters passed are shown
export const CounterLeds: FC<{ counters: Partial<Counters>; flash?: CounterFlash; size?: number; gap?: number; labels?: boolean; style?: CSSProperties }> = ({ counters, flash = {}, size = 19, gap = 12, labels, style }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap, flex: 'none', fontSize: 12, color: 'var(--ink-2)', ...style }}>
    {COUNTERS.filter((c) => counters[c.key] !== undefined).map((c) => (
      <span key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <StateGlyph shape={STATES[c.state].shape} color={c.color} />
        <Led color={c.color} size={size} flash={flash[c.key]}>{counters[c.key]}</Led>
        {labels && <span>{c.label}</span>}
      </span>
    ))}
  </div>
);

export const TopBar: FC<TopBarProps> = ({ page = 'Tasks', tabs = [], counters, flash = {}, budget = { percent: 62, label: '5 h' }, compact }) => (
  <header style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, height: 54, flex: 'none', padding: '0 16px', background: 'var(--glass)', boxShadow: '0 1px 0 var(--hair)', zIndex: 3 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32, padding: '0 12px 0 6px', borderRadius: 99, background: 'var(--card-2)', boxShadow: 'var(--lit), 0 0 0 1px var(--ring)', fontWeight: 600, fontSize: 13, flex: 'none' }}>
      <span style={{ display: 'grid', placeItems: 'center', width: 20, height: 20, borderRadius: 99, background: 'var(--blue)', color: 'var(--on-accent)' }}>
        <Icon name="tasks" size={12} stroke={2.4} />
      </span>
      {page}
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 1, minWidth: 0, overflow: 'hidden', maskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)' }}>
      {tabs.map((t) => (
        <div
          key={t.title}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            height: 32,
            maxWidth: 190,
            padding: '0 10px',
            borderRadius: 10,
            fontSize: 12.5,
            flex: 'none',
            color: t.selected ? 'var(--ink)' : 'var(--ink-2)',
            ...(t.selected ? { background: 'var(--card)', boxShadow: 'var(--lit), 0 0 0 1px var(--hair-2)' } : {}),
          }}
        >
          <StateDot state={t.state} />
          <ProjectBar project={t.project} height={11} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</span>
        </div>
      ))}
      <span style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', color: 'var(--ink-3)', fontSize: 18, flex: 'none' }}>+</span>
    </div>
    <CounterLeds counters={counters} flash={flash} gap={compact ? 8 : 12} labels={!compact} />
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none', fontSize: 12, color: 'var(--ink-2)' }}>
      <Led size={17} style={{ height: 30, gap: 8 }}>
        <BudgetCells percent={budget.percent} />
        <span>{budget.percent}%</span>
      </Led>
      {budget.label && <span>{budget.label}</span>}
    </div>
  </header>
);

export type AppFrameProps = {
  sidebar?: SidebarVariant;
  sidebarProps?: SidebarProps;
  topBar: TopBarProps;
  children: ReactNode;
  style?: CSSProperties;
};

// the console shell: sidebar on the left, top bar over the page
export const AppFrame: FC<AppFrameProps> = ({ sidebar = 'full', sidebarProps, topBar, children, style }) => (
  <div style={{ position: 'absolute', inset: 0, display: 'flex', ...style }}>
    {sidebar !== 'none' && <Sidebar variant={sidebar} page={topBar.page} {...sidebarProps} />}
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <TopBar {...topBar} />
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>{children}</div>
    </div>
  </div>
);
