import type { CSSProperties, FC, ReactNode } from 'react';
import { Icon } from './icons';
import { QUICK_TYPES, TYPES, type HarnessKey, type ProjectKey, type TypeKey } from './data';
import { Button, HarnessChip, Kbd, ProjectBar } from './primitives';

export type StartCardProps = {
  // what is in the field; empty shows the placeholder
  text: string;
  caret?: boolean;
  focused?: boolean;
  // the detected or picked type; null leaves the card neutral
  type: TypeKey | null;
  // 0..1, how far the card has taken the type's hue
  tint?: number;
  project?: ProjectKey;
  harness?: HarnessKey;
  // the line under the card, e.g. "Looks like Dev in atlas-web from Linear"
  inference?: ReactNode;
  // 0..1, the Start button being pressed
  pressed?: number;
  style?: CSSProperties;
};

// the start card: compose field, type chips, project and harness pickers, inference line
export const StartCard: FC<StartCardProps> = ({ text, caret, focused, type, tint = type ? 1 : 0, project = 'atlas-web', harness = 'claude', inference, pressed = 0, style }) => {
  const t = type ? `var(${TYPES[type].token})` : 'var(--ink-4)';
  const k = (pct: number) => `${Math.round(pct * tint)}%`;
  return (
    <section
      style={{
        position: 'relative',
        flex: 'none',
        padding: 16,
        borderRadius: 'var(--r-lg)',
        overflow: 'hidden',
        background: `radial-gradient(70% 120% at 0% 0%, color-mix(in srgb, ${t} ${k(28)}, transparent), transparent 70%), radial-gradient(50% 90% at 100% 100%, color-mix(in srgb, ${t} ${k(10)}, transparent), transparent 70%), color-mix(in srgb, ${t} ${k(5)}, var(--card))`,
        boxShadow: `var(--lit), 0 0 0 1px color-mix(in srgb, ${t} ${Math.round(14 + 31 * tint)}%, transparent), 0 22px 44px -28px color-mix(in srgb, ${t} ${k(70)}, transparent)`,
        ...style,
      }}
    >
      <span style={{ position: 'absolute', left: '8%', right: '8%', top: 0, height: 1, opacity: tint, background: `linear-gradient(90deg, transparent, ${t}, transparent)`, boxShadow: `0 0 12px 1px color-mix(in srgb, ${t} 70%, transparent)` }} />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          height: 50,
          padding: '0 8px 0 16px',
          borderRadius: 'var(--r-md)',
          background: 'var(--well)',
          boxShadow: focused ? 'inset 0 0 0 1px var(--focus), 0 0 0 3px var(--sel)' : `inset 0 0 0 1px color-mix(in srgb, ${t} ${k(30)}, var(--hair-2))`,
        }}
      >
        <Icon name={text ? 'link' : 'plus'} size={16} color="var(--ink-3)" />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden' }}>
          {text ? <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--ink)' }}>{text}</span> : <span style={{ color: 'var(--ink-3)' }}>Name a task, paste a ticket or a pull request</span>}
          {caret && <span style={{ flex: 'none', width: 1.5, height: 19, marginLeft: 1, background: 'var(--ink)', order: text ? 0 : -1 }} />}
        </span>
        <span style={{ width: 32, height: 32, display: 'grid', placeItems: 'center', color: 'var(--ink-3)' }}><Icon name="mic" size={16} /></span>
        <Button primary pressed={pressed} height={34} style={{ padding: '0 12px 0 14px' }}>Start <Kbd onAccent>↵</Kbd></Button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
        <div style={{ display: 'flex', gap: 4, padding: 3, borderRadius: 12, background: 'var(--well)' }}>
          {QUICK_TYPES.map((key) => {
            const ty = TYPES[key];
            const on = key === type;
            const c = `var(${ty.token})`;
            return (
              <span
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  height: 30,
                  padding: '0 11px 0 8px',
                  borderRadius: 9,
                  fontSize: 12.5,
                  // bold dark text only once the fill is strong enough to carry it
                  fontWeight: on && tint >= 0.5 ? 600 : 500,
                  color: on && tint >= 0.5 ? 'var(--type-on)' : `var(${ty.ink})`,
                  background: on ? `color-mix(in srgb, ${c} ${Math.round(12 + 88 * tint)}%, transparent)` : `color-mix(in srgb, ${c} 12%, transparent)`,
                  boxShadow: on ? `0 2px 0 color-mix(in srgb, color-mix(in srgb, ${c} 55%, #000) ${k(100)}, transparent), 0 8px 18px -10px color-mix(in srgb, ${c} ${k(100)}, transparent)` : undefined,
                  translate: on ? `0 ${-2 * Math.sin(tint * Math.PI)}px` : undefined,
                }}
              >
                <Icon name={ty.icon} size={15} stroke={2.2} />
                {ty.label}
              </span>
            );
          })}
        </div>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, height: 36, padding: '0 12px', borderRadius: 10, background: 'var(--well)', boxShadow: 'inset 0 0 0 1px var(--hair)', fontSize: 12.5 }}>
          <ProjectBar project={project} />
          {project}
          <Icon name="chevron" size={12} color="var(--ink-3)" stroke={2} />
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, height: 36, padding: '0 12px', borderRadius: 10, background: 'var(--well)', boxShadow: 'inset 0 0 0 1px var(--hair)', fontSize: 12.5 }}>
          <HarnessChip harness={harness} height={18} />
          <Icon name="chevron" size={12} color="var(--ink-3)" stroke={2} />
        </span>
      </div>
      <div style={{ marginTop: 10, minHeight: 18, fontSize: 12.5, color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 7 }}>{inference}</div>
    </section>
  );
};

// the inference line the console shows once the type is detected
export const Inference: FC<{ type: TypeKey; project: ProjectKey; source?: string; account?: string; style?: CSSProperties }> = ({ type, project, source, account = 'personal', style }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--ink-2)', ...style }}>
    <span style={{ display: 'grid', placeItems: 'center', width: 16, height: 16, borderRadius: '50%', background: 'color-mix(in srgb, var(--ink-2) 16%, transparent)' }}>
      <Icon name="check" size={10} stroke={2.6} />
    </span>
    <span>
      Looks like <b style={{ color: `var(${TYPES[type].ink})`, fontWeight: 600 }}>{TYPES[type].label}</b> in <b style={{ fontWeight: 500 }}>{project}</b>
      {source ? ` from ${source}` : ''} · {account} account
    </span>
  </span>
);
