import type { CSSProperties, FC, ReactNode } from 'react';
import { fonts } from './fonts';
import { Icon, type IconName } from './icons';
import { Kbd } from './primitives';
import { scrim } from './tokens';

export type PaletteItem = {
  label: string;
  // a leading node (state glyph, type chip); falls back to icon
  lead?: ReactNode;
  icon?: IconName;
  hint?: string;
  group?: string;
};

export type CommandPaletteProps = {
  query: string;
  caret?: boolean;
  items: PaletteItem[];
  selected?: number;
  width?: number;
  // 0..1 entrance: fades the scrim and drops the panel in
  enter?: number;
  style?: CSSProperties;
};

// the ⌘K palette over a scrim; place it inside the page area or the whole Stage
export const CommandPalette: FC<CommandPaletteProps> = ({ query, caret = true, items, selected = 0, width = 560, enter = 1, style }) => {
  let lastGroup: string | undefined;
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: 86, background: scrim(0.6 * enter), zIndex: 20, ...style }}>
      <div style={{ width, borderRadius: 'var(--r-lg)', background: 'var(--card)', boxShadow: 'var(--shadow-l)', overflow: 'hidden', opacity: enter, translate: `0 ${(1 - enter) * -14}px`, scale: String(0.97 + 0.03 * enter) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 52, padding: '0 16px', borderBottom: '1px solid var(--hair)', fontSize: 16 }}>
          <Icon name="search" size={17} color="var(--ink-3)" />
          <span style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            {query ? <span>{query}</span> : <span style={{ color: 'var(--ink-3)' }}>Jump to a task, page or action</span>}
            {caret && <span style={{ width: 1.5, height: 19, marginLeft: 1, background: 'var(--ink)', order: query ? 0 : -1 }} />}
          </span>
          <Kbd>esc</Kbd>
        </div>
        <div style={{ padding: 6 }}>
          {items.map((it, i) => {
            const head = it.group && it.group !== lastGroup ? it.group : undefined;
            lastGroup = it.group ?? lastGroup;
            const on = i === selected;
            return (
              <div key={`${it.group}-${it.label}`}>
                {head && <div style={{ padding: '8px 10px 4px', fontSize: 11.5, fontWeight: 500, color: 'var(--ink-3)' }}>{head}</div>}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 38, padding: '0 10px', borderRadius: 10, fontSize: 14, background: on ? 'var(--sel)' : undefined, color: on ? 'var(--ink)' : 'var(--ink-2)' }}>
                  {it.lead ?? (it.icon && <Icon name={it.icon} size={16} color={on ? 'var(--blue)' : 'var(--ink-3)'} />)}
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.label}</span>
                  {it.hint && <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: 'var(--ink-3)' }}>{it.hint}</span>}
                  {on && <Kbd>↵</Kbd>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
