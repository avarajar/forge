import type { CSSProperties, FC, ReactNode } from 'react';
import { fonts } from './fonts';
import { STATES, type HarnessKey, type ProjectKey, type StateKey, type TypeKey } from './data';
import { Button, HarnessChip, ProjectBar, StateDot, TypeBlock } from './primitives';

export type TaskRowProps = {
  type: TypeKey;
  title: string;
  project: ProjectKey;
  state: StateKey;
  harness?: HarnessKey;
  ticket?: string;
  // the line under the title: changes, checks or schedule
  git?: string;
  age?: string;
  // the button on the right; defaults by state
  verb?: string;
  pressed?: number;
  // hide the project column when the row is narrow
  narrow?: boolean;
  style?: CSSProperties;
};

const verbFor = (state: StateKey): string => (state === 'permission' ? 'Approve' : state === 'waiting' ? 'Reply' : state === 'idle' ? 'Resume' : 'Open');

// one task: type block, state glyph, title and changes, project, state, age, verb
export const TaskRow: FC<TaskRowProps> = ({ type, title, project, state, harness, ticket, git, age, verb, pressed = 0, narrow, style }) => {
  const st = STATES[state];
  const c = `var(${st.token})`;
  const need = st.attention;
  const quiet = state === 'idle' || state === 'exited';
  const sub: ReactNode = [ticket, git].filter(Boolean).join(' · ');
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: narrow ? '66px 14px minmax(0,1fr) 128px 34px 84px' : '66px 14px minmax(0,1fr) 96px 128px 34px 84px',
        alignItems: 'center',
        gap: 12,
        height: 58,
        paddingRight: 14,
        borderRadius: 'var(--r-md)',
        overflow: 'hidden',
        background: need ? `color-mix(in srgb, ${c} 8%, var(--card))` : 'var(--card)',
        boxShadow: need ? `var(--lit), 0 0 0 1.5px color-mix(in srgb, ${c} 85%, transparent)` : 'var(--shadow-card)',
        ...style,
      }}
    >
      <TypeBlock type={type} quiet={quiet} width={66} />
      <StateDot state={state} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, fontSize: 14.5, fontWeight: quiet ? 400 : 500, color: quiet ? 'var(--ink-2)' : 'var(--ink)' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {harness && <HarnessChip harness={harness} height={18} style={{ fontSize: 11 }} />}
        </span>
        {sub && <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>}
      </span>
      {!narrow && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'var(--ink-2)', minWidth: 0 }}>
          <ProjectBar project={project} />
          {project}
        </span>
      )}
      <span style={{ fontSize: 12.5, fontWeight: quiet ? 400 : 500, color: quiet ? 'var(--ink-3)' : c, whiteSpace: 'nowrap' }}>{st.label}</span>
      <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)', textAlign: 'right' }}>{age}</span>
      <Button primary={state === 'permission'} pressed={pressed} height={28} style={{ justifySelf: 'end', fontSize: 12 }}>{verb ?? verbFor(state)}</Button>
    </div>
  );
};

// the heading over the task list, e.g. "Today · 4 running · 3 done"
export const ListHead: FC<{ title: string; meta?: string; style?: CSSProperties }> = ({ title, meta, style }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '4px 8px 0', ...style }}>
    <h2 style={{ margin: 0, fontFamily: fonts.serif, fontWeight: 600, fontSize: 22, letterSpacing: '-.02em' }}>{title}</h2>
    {meta && <small style={{ fontSize: 12, color: 'var(--ink-3)' }}>{meta}</small>}
  </div>
);
