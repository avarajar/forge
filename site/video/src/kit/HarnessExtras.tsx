import type { CSSProperties, FC } from 'react';
import { fonts } from './fonts';
import { Icon } from './icons';
import { HARNESSES, STATES, type HarnessKey, type ProjectKey, type StateKey } from './data';
import { BudgetCells, HarnessChip, ProjectBar, StateDot, warmTone } from './primitives';

// sample accounts and the hue each one wears
export type AccountKey = 'personal' | 'work';
const ACCOUNT_HUE: Record<AccountKey, string> = { personal: 'var(--teal)', work: 'var(--hue-orchid)' };

// account tag: initial disc and name; glow (0..1) rings it
export const AccountTag: FC<{ account: AccountKey; glow?: number; style?: CSSProperties }> = ({ account, glow = 0, style }) => {
  const c = ACCOUNT_HUE[account];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 22,
        padding: '0 9px 0 3px',
        borderRadius: 99,
        fontSize: 11.5,
        fontWeight: 500,
        color: 'var(--ink-2)',
        background: 'var(--well)',
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${c} ${Math.round(25 + 55 * glow)}%, transparent), 0 0 ${14 * glow}px color-mix(in srgb, ${c} ${Math.round(50 * glow)}%, transparent)`,
        flex: 'none',
        ...style,
      }}
    >
      <span style={{ display: 'grid', placeItems: 'center', width: 16, height: 16, borderRadius: 99, background: c, color: 'var(--on-state)', fontFamily: fonts.serif, fontWeight: 700, fontSize: 10 }}>{account[0]}</span>
      {account}
    </span>
  );
};

export type SessionCardProps = {
  harness: HarnessKey;
  account: AccountKey;
  title: string;
  project: ProjectKey;
  state: StateKey;
  ticket?: string;
  // a few lines of the harness's own output
  lines: string[];
  accountGlow?: number;
  style?: CSSProperties;
};

// a running session: state, title, project, a peek at its terminal, harness and account
export const SessionCard: FC<SessionCardProps> = ({ harness, account, title, project, state, ticket, lines, accountGlow = 0, style }) => {
  const h = `var(${HARNESSES[harness].token})`;
  const st = STATES[state];
  return (
    <article
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: '14px 14px 14px',
        borderRadius: 'var(--r-md)',
        background: `radial-gradient(90% 60% at 100% 0%, color-mix(in srgb, ${h} 12%, transparent), transparent 70%), var(--card)`,
        boxShadow: `var(--lit), 0 0 0 1px color-mix(in srgb, ${h} 28%, var(--hair))`,
        overflow: 'hidden',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <HarnessChip harness={harness} height={24} style={{ fontSize: 13, fontWeight: 600, padding: '0 10px' }} />
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: `var(${st.token})` }}>
          <StateDot state={state} size={9} />
          {state === 'waiting' ? 'Waiting' : st.label}
        </span>
      </div>
      <h3 style={{ margin: 0, fontFamily: fonts.serif, fontWeight: 600, fontSize: 17, lineHeight: 1.25, letterSpacing: '-.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</h3>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'var(--ink-2)' }}>
        <ProjectBar project={project} />
        {project}
        {ticket && <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)' }}>{ticket}</span>}
      </div>
      <div style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--term)', boxShadow: 'inset 0 0 0 1px var(--hair)', fontFamily: fonts.mono, fontSize: 11.5, lineHeight: 1.6, color: 'var(--term-ink)', whiteSpace: 'nowrap', overflow: 'hidden' }}>
        {lines.map((l, i) => (
          <div key={l} style={{ overflow: 'hidden', textOverflow: 'ellipsis', color: i === 0 ? h : i === lines.length - 1 ? 'var(--term-ink)' : 'var(--term-chrome)' }}>{l}</div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>Account</span>
        <AccountTag account={account} glow={accountGlow} />
      </div>
    </article>
  );
};

export type PickerGroup = { account: AccountKey; harnesses: HarnessKey[] };

// the start card's harness menu, grouped by account; enter (0..1) drops it in
export const HarnessMenu: FC<{ groups: PickerGroup[]; selected: { account: AccountKey; harness: HarnessKey }; current: { account: AccountKey; harness: HarnessKey }; enter: number; style?: CSSProperties }> = ({ groups, selected, current, enter, style }) => {
  if (enter <= 0.001) return null;
  return (
    <div
      style={{
        position: 'absolute',
        width: 240,
        padding: 6,
        borderRadius: 'var(--r-md)',
        background: 'var(--card-2)',
        boxShadow: 'var(--shadow-l)',
        zIndex: 30,
        opacity: Math.min(1, enter * 1.4),
        translate: `0 ${(1 - enter) * -8}px`,
        scale: String(0.96 + 0.04 * enter),
        transformOrigin: 'top left',
        ...style,
      }}
    >
      {groups.map((g) => (
        <div key={g.account}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 8px 4px' }}>
            <AccountTag account={g.account} />
          </div>
          {g.harnesses.map((h) => {
            const on = selected.account === g.account && selected.harness === h;
            const cur = current.account === g.account && current.harness === h;
            return (
              <div key={h} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 34, padding: '0 10px', borderRadius: 9, background: on ? 'var(--sel)' : undefined }}>
                <HarnessChip harness={h} height={20} />
                <span style={{ marginLeft: 'auto', color: 'var(--blue)', opacity: cur ? 1 : 0 }}><Icon name="check" size={14} stroke={2.4} /></span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export type UsageRow = { harness: HarnessKey; window: string; percent: number | null; resets?: string };

// the budget pill's popover: each account's usage windows
export const BudgetPopover: FC<{ accounts: Array<{ account: AccountKey; rows: UsageRow[] }>; enter: number; style?: CSSProperties }> = ({ accounts, enter, style }) => {
  if (enter <= 0.001) return null;
  return (
    <div
      style={{
        position: 'absolute',
        width: 380,
        padding: '14px 16px 10px',
        borderRadius: 'var(--r-lg)',
        background: 'var(--card)',
        boxShadow: 'var(--shadow-l)',
        zIndex: 30,
        opacity: Math.min(1, enter * 1.4),
        translate: `0 ${(1 - enter) * -10}px`,
        scale: String(0.96 + 0.04 * enter),
        transformOrigin: 'top right',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
        <b style={{ fontFamily: fonts.serif, fontWeight: 600, fontSize: 17, letterSpacing: '-.01em' }}>Usage limits</b>
        <small style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>every account</small>
      </div>
      {accounts.map((a) => (
        <div key={a.account} style={{ padding: '8px 0 4px', borderTop: '1px solid var(--hair)' }}>
          <AccountTag account={a.account} style={{ marginBottom: 6 }} />
          {a.rows.map((r) => (
            <div key={`${r.harness}-${r.window}`} style={{ display: 'grid', gridTemplateColumns: '96px 40px auto 1fr', alignItems: 'center', gap: 10, height: 30 }}>
              <HarnessChip harness={r.harness} height={20} style={{ justifySelf: 'start' }} />
              <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)' }}>{r.window}</span>
              {r.percent === null ? (
                <span style={{ gridColumn: 'span 2', fontSize: 12, color: 'var(--ink-3)' }}>no limits reported</span>
              ) : (
                <>
                  <BudgetCells percent={r.percent} size="md" partial tone="all" />
                  <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: 8 }}>
                    <b style={{ fontFamily: fonts.pixel, fontWeight: 400, fontSize: 15, color: warmTone(r.percent) === 'var(--led-off)' ? 'var(--led-ink)' : warmTone(r.percent) }}>{Math.round(r.percent)}%</b>
                    {r.resets && <small style={{ fontSize: 11, color: 'var(--ink-3)', minWidth: 52, textAlign: 'right' }}>{r.resets}</small>}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};
