import type { CSSProperties, FC } from 'react';
import { fonts } from './fonts';
import { PROJECTS, STATES, type HarnessKey, type ProjectKey, type StateKey, type TypeKey } from './data';
import { HarnessChip, ProjectBar, StateSticker, TypeChip } from './primitives';

// context used, as a ring; the tick marks where the harness compacts
export const ContextRing: FC<{ percent: number; size?: number; color?: string; compactAt?: number }> = ({ percent, size = 52, color = 'var(--blue)', compactAt = 80 }) => {
  const r = size * 0.4;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flex: 'none' }}>
      <circle cx={mid} cy={mid} r={r} fill="none" stroke="var(--well)" strokeWidth={size * 0.115} />
      <circle cx={mid} cy={mid} r={r} fill="none" stroke={color} strokeWidth={size * 0.115} strokeLinecap="round" strokeDasharray={`${(c * Math.min(percent, 100)) / 100} ${c}`} transform={`rotate(-90 ${mid} ${mid})`} />
      <line x1={mid} y1={size * 0.04} x2={mid} y2={size * 0.17} stroke="var(--state-wait)" strokeWidth={2} transform={`rotate(${(compactAt / 100) * 360} ${mid} ${mid})`} />
    </svg>
  );
};

export type DetailHeaderProps = {
  state: StateKey;
  // how long it has been in that state, e.g. "for 14 m"
  since?: string;
  title: string;
  type: TypeKey;
  project: ProjectKey;
  harness: HarnessKey;
  ticket?: string;
  branch?: string;
  pr?: string;
  model?: string;
  context: number;
  tokens?: string;
  cost?: string;
  added?: number;
  removed?: number;
  files?: number;
  // 0..1 pop of the sticker when the state changes
  stickerPop?: number;
  style?: CSSProperties;
};

// the task detail head: sticker and wait, serif title, meta line, context ring and figures
export const DetailHeader: FC<DetailHeaderProps> = ({ state, since, title, type, project, harness, ticket, branch, pr, model = 'opus · personal', context, tokens = '1.42M', cost = '$3.18', added = 0, removed = 0, files = 0, stickerPop = 1, style }) => {
  const p = `var(${PROJECTS[project].token})`;
  const total = Math.max(1, added + removed);
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 28, padding: '22px 0 18px', ...style }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600, color: `var(${STATES[state].token})` }}>
          <StateSticker state={state} large style={{ scale: String(stickerPop) }} />
          {since && <span style={{ fontFamily: fonts.mono, fontWeight: 400, fontSize: 12, color: 'var(--ink-3)' }}>{since}</span>}
        </div>
        <h1 style={{ margin: '10px 0 10px', fontFamily: fonts.serif, fontWeight: 700, fontSize: 32, lineHeight: 1.1, letterSpacing: '-.03em' }}>{title}</h1>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 14px', fontSize: 12.5, color: 'var(--ink-3)' }}>
          <TypeChip type={type} />
          {ticket && <span style={{ fontFamily: fonts.mono, fontSize: 12, color: 'var(--ink-2)' }}>{ticket}</span>}
          {branch && <span style={{ fontFamily: fonts.mono, fontSize: 12, color: 'var(--ink-2)' }}>{branch}</span>}
          {pr && <span style={{ fontFamily: fonts.mono, fontSize: 12, color: 'var(--ink-2)' }}>{pr}</span>}
          <HarnessChip harness={harness} />
          <span>{model}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ProjectBar project={project} />{project}</span>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, flex: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <ContextRing percent={context} color={p} />
          <div>
            <div style={{ fontFamily: fonts.serif, fontWeight: 600, fontSize: 32, lineHeight: 1, letterSpacing: '-.03em', fontVariantNumeric: 'tabular-nums' }}>
              {Math.round(context)}<small style={{ fontSize: 16, color: 'var(--ink-3)' }}>%</small>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>Context · compacts at 80</div>
          </div>
        </div>
        <Fig value={tokens} label="Tokens" />
        <Fig value={cost} label="Cost" />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: 18, lineHeight: 1.2 }}>+{added} −{removed}</div>
          <div style={{ display: 'flex', gap: 2, marginTop: 6, width: 96 }}>
            <i style={{ flex: added / total, height: 5, borderRadius: 2, background: 'var(--ink-2)' }} />
            <i style={{ flex: removed / total, height: 5, borderRadius: 2, background: 'var(--ink-4)' }} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>Diff · {files} files</div>
        </div>
      </div>
    </div>
  );
};

const Fig: FC<{ value: string; label: string }> = ({ value, label }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <div style={{ fontFamily: fonts.serif, fontWeight: 600, fontSize: 22, lineHeight: 1, letterSpacing: '-.02em', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{label}</div>
  </div>
);
