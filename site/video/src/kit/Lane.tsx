import type { CSSProperties, FC, ReactNode } from 'react';
import { fonts } from './fonts';
import { STATES, type HarnessKey, type ProjectKey, type StateKey } from './data';
import { Button, HarnessChip, Kbd, Led, ProjectBar, StateSticker } from './primitives';

export type LaneProps = {
  count: number;
  // glow after the header count changes (0..1)
  countFlash?: number;
  // frame number, drifts the aurora slowly
  drift?: number;
  width?: number;
  children?: ReactNode;
  style?: CSSProperties;
};

// the need-you lane: aurora behind the header, LED count, cards oldest first, key hints
export const Lane: FC<LaneProps> = ({ count, countFlash = 0, drift = 0, width = 320, children, style }) => (
  <aside style={{ position: 'relative', width, flex: 'none', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden', background: 'color-mix(in srgb, var(--bg-2) 82%, transparent)', boxShadow: 'inset -1px 0 0 var(--hair)', ...style }}>
    <div style={{ position: 'absolute', inset: '0 0 auto 0', height: 300, overflow: 'hidden', maskImage: 'linear-gradient(#000 25%, transparent 90%)' }}>
      <div
        style={{
          position: 'absolute',
          inset: '-60% -40%',
          background: 'radial-gradient(40% 26% at 30% 42%, var(--aurora-a), transparent 70%), radial-gradient(34% 30% at 58% 34%, var(--aurora-b), transparent 70%), radial-gradient(30% 28% at 78% 46%, var(--aurora-c), transparent 70%)',
          filter: 'blur(6px)',
          translate: `${Math.sin(drift / 90) * 6}% ${Math.sin(drift / 130) * 3}%`,
          rotate: `${Math.sin(drift / 110) * 5}deg`,
        }}
      />
    </div>
    <div style={{ position: 'relative', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '22px 20px 14px' }}>
      <h2 style={{ margin: 0, fontFamily: fonts.serif, fontWeight: 600, fontSize: 30, lineHeight: 1.05, letterSpacing: '-.025em', display: 'flex', alignItems: 'center' }}>
        <Led color="var(--state-perm)" size={27} flash={countFlash} style={{ minWidth: 40, height: 38, marginRight: 10, borderRadius: 11 }}>{count}</Led>
        need you
      </h2>
      <small style={{ fontSize: 12, color: 'var(--ink-3)' }}>oldest first</small>
    </div>
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, padding: '0 12px' }}>{children}</div>
    <div style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: '8px 16px', marginTop: 'auto', padding: '14px 20px', boxShadow: 'inset 0 1px 0 var(--hair)', fontSize: 12, color: 'var(--ink-3)' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Kbd>J</Kbd><Kbd>K</Kbd> move</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Kbd>↵</Kbd> open</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Kbd>R</Kbd> reply</span>
    </div>
  </aside>
);

export type LaneCardProps = {
  slot: number;
  state: StateKey;
  title: string;
  project: ProjectKey;
  harness?: HarnessKey;
  ticket?: string;
  // the agent's question or the command waiting for approval
  quote?: string;
  quoteMono?: boolean;
  age?: string;
  // the selected card: lit slot, state ring and underlight
  current?: boolean;
  // which button the card shows
  action?: 'approve' | 'reply' | 'open';
  pressed?: number;
  // 0..1, scales the sticker in with overshoot when the card arrives
  stickerPop?: number;
  style?: CSSProperties;
};

// one session that needs you, with its queue slot and state sticker
export const LaneCard: FC<LaneCardProps> = ({ slot, state, title, project, harness, ticket, quote, quoteMono, age, current, action = 'open', pressed = 0, stickerPop = 1, style }) => {
  const c = `var(${STATES[state].token})`;
  return (
    <article
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '30px minmax(0,1fr)',
        gap: 12,
        padding: '14px 16px 16px 14px',
        borderRadius: 'var(--r-md)',
        background: 'color-mix(in srgb, var(--card) 88%, transparent)',
        boxShadow: current
          ? `var(--lit), 0 0 0 1px color-mix(in srgb, ${c} 50%, transparent), 0 24px 44px -26px color-mix(in srgb, ${c} 52%, transparent)`
          : 'var(--lit), 0 0 0 1px var(--hair)',
        ...style,
      }}
    >
      <span style={{ position: 'absolute', left: 0, top: 14, bottom: 14, width: current ? 4 : 3, borderRadius: '0 3px 3px 0', background: c }} />
      <Led color={current ? c : 'var(--led-off)'} size={22} style={{ width: 30, minWidth: 0, height: 36, padding: 0 }}>{slot}</Led>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 2 }}>
          <StateSticker state={state} style={{ scale: String(stickerPop), opacity: Math.min(1, stickerPop * 2) }} />
          {age && <span style={{ marginLeft: 'auto', fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)' }}>{age}</span>}
        </div>
        <h3 style={{ margin: 0, fontFamily: fonts.serif, fontWeight: 600, fontSize: 18, lineHeight: 1.25, letterSpacing: '-.01em' }}>{title}</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--ink-2)', minWidth: 0 }}>
          <ProjectBar project={project} />
          {project}
          {harness && <HarnessChip harness={harness} />}
          {ticket && <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)' }}>{ticket}</span>}
        </div>
        {quote && (
          <div style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--well)', fontSize: quoteMono ? 12 : 13, fontFamily: quoteMono ? fonts.mono : undefined, color: 'var(--ink-2)', lineHeight: 1.45, ...(quoteMono ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}) }}>
            {quoteMono && <span style={{ color: c }}>$ </span>}
            {quote}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, opacity: current ? 1 : 0.75 }}>
          {action === 'approve' && <Button primary pressed={pressed}>Approve <Kbd onAccent>↵</Kbd></Button>}
          {action === 'reply' && <Button pressed={pressed}>Reply <Kbd>R</Kbd></Button>}
          {action !== 'reply' && <Button>Open</Button>}
        </div>
      </div>
    </article>
  );
};
