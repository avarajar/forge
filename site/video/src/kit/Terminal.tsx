import type { CSSProperties, FC } from 'react';
import { fonts } from './fonts';
import { StateGlyph, Button } from './primitives';

// one line of agent output; kind picks the colour
export type TermLine =
  | { kind: 'you'; text: string }
  | { kind: 'tool'; verb: string; detail?: string }
  | { kind: 'out'; text: string }
  | { kind: 'ok'; text: string; detail?: string }
  | { kind: 'add'; text: string }
  | { kind: 'del'; text: string }
  | { kind: 'say'; text: string }
  | { kind: 'blank' };

export type TermPermission = {
  title: string;
  command: string;
  detail?: string;
  options?: string[];
  selected?: number;
};

export type TerminalProps = {
  title?: string;
  lines: TermLine[];
  // how many lines are shown; the last shown line can be partly typed
  visible?: number;
  // characters of the last visible line, for a typing effect
  partial?: number;
  permission?: TermPermission | null;
  status?: string[];
  caret?: boolean;
  // tint of the shadow under the frame
  glow?: string;
  style?: CSSProperties;
};

const lineText = (l: TermLine): string => {
  if (l.kind === 'blank') return '';
  if (l.kind === 'tool') return `● ${l.verb}${l.detail ? ` ${l.detail}` : ''}`;
  if (l.kind === 'ok') return `  ⎿  ${l.text}${l.detail ? ` ${l.detail}` : ''}`;
  if (l.kind === 'add' || l.kind === 'del') return `     ${l.text}`;
  if (l.kind === 'you') return `> ${l.text}`;
  if (l.kind === 'say') return `● ${l.text}`;
  return l.text;
};

const Line: FC<{ line: TermLine; cut?: number }> = ({ line, cut }) => {
  const full = lineText(line);
  const text = cut === undefined ? full : full.slice(0, cut);
  if (line.kind === 'you') return <div style={{ color: 'var(--harness-claude)' }}>{text}</div>;
  if (line.kind === 'tool' || line.kind === 'say') {
    const head = line.kind === 'tool' ? `● ${line.verb}` : '●';
    const rest = text.slice(head.length);
    return (
      <div>
        <span style={{ color: 'var(--hue-cyan)' }}>●</span>
        <span>{text.slice(1, head.length)}</span>
        <span style={{ color: line.kind === 'tool' ? 'var(--term-chrome)' : 'var(--term-ink)' }}>{rest}</span>
      </div>
    );
  }
  if (line.kind === 'ok') return <div><span style={{ color: 'var(--term-chrome)' }}>{text.slice(0, 5)}</span><span style={{ color: 'var(--state-work)' }}>{text.slice(5)}</span></div>;
  if (line.kind === 'del') return <div style={{ color: 'var(--term-chrome)', textDecoration: 'line-through', textDecorationColor: 'color-mix(in srgb, var(--term-chrome) 60%, transparent)' }}>{text}</div>;
  return <div style={{ minHeight: '1.65em' }}>{text}</div>;
};

// the framed xterm look: bar with branch and connection, output, permission box, status line
export const Terminal: FC<TerminalProps> = ({ title = 'claude', lines, visible = lines.length, partial, permission, status = [], caret = true, glow = 'var(--hue-iris)', style }) => {
  const shown = lines.slice(0, visible);
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', borderRadius: 'var(--r-lg)', overflow: 'hidden', background: 'var(--term)', boxShadow: `0 0 0 1px var(--hair-2), 0 30px 60px -40px color-mix(in srgb, ${glow} 60%, transparent)`, ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px 8px 16px', borderBottom: '1px solid var(--hair)', fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--term-chrome)' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
        <span style={{ flex: 1 }} />
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--state-work)' }}><StateGlyph shape="solid" color="var(--state-work)" size={7} />connected</span>
        <Button height={24} style={{ fontSize: 11.5, padding: '0 8px' }}>Restart</Button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '14px 18px 10px', fontFamily: fonts.mono, fontSize: 13, lineHeight: 1.65, color: 'var(--term-ink)', whiteSpace: 'pre' }}>
        {shown.map((l, i) => <Line key={i} line={l} cut={i === shown.length - 1 ? partial : undefined} />)}
        {permission && (
          <div style={{ margin: '10px 0 6px', padding: '10px 14px', borderRadius: 10, boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--state-perm) 55%, transparent)' }}>
            <div style={{ color: 'var(--state-perm)', fontWeight: 500 }}>{permission.title}</div>
            <div>  {permission.command}</div>
            {permission.detail && <div style={{ color: 'var(--term-chrome)' }}>  {permission.detail}</div>}
            <div>Do you want to proceed?</div>
            {(permission.options ?? ['Yes', "Yes, and don't ask again", 'No, and tell Claude what to do differently']).map((o, i) => {
              const on = i === (permission.selected ?? 0);
              return (
                <div key={o}>
                  <span style={on ? { background: 'var(--sel)', borderRadius: 4, padding: '0 6px', marginLeft: -6 } : undefined}>{on ? '❯' : ' '} {i + 1}. {o}</span>
                </div>
              );
            })}
          </div>
        )}
        {caret && <span style={{ display: 'inline-block', width: 8, height: 15, background: 'var(--term-ink)' }} />}
      </div>
      {status.length > 0 && (
        <div style={{ display: 'flex', gap: 16, padding: '6px 18px 10px', fontFamily: fonts.mono, fontSize: 11, color: 'var(--term-chrome)' }}>
          {status.map((s) => <span key={s}>{s}</span>)}
        </div>
      )}
    </div>
  );
};
