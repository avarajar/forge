import type { CSSProperties } from 'react';

// Aurora+ dark values, copied from packages/console/src/styles/theme.css
export const tokens = {
  '--bg': '#0B0D22',
  '--bg-2': '#0F1230',
  '--card': '#161A3D',
  '--card-2': '#1C2049',
  '--elev': 'rgba(178,188,255,.055)',
  '--hair': 'rgba(178,188,255,.10)',
  '--hair-2': 'rgba(178,188,255,.18)',
  '--hair-soft': 'rgba(178,188,255,.06)',
  '--ring': 'rgba(178,188,255,.09)',
  '--ink': '#EEF0FF',
  '--ink-2': '#B7BCE6',
  '--ink-3': '#8C92C6',
  '--ink-4': '#4B5183',
  '--well': '#0A0C1F',
  '--blue': '#86A4FF',
  '--blue-2': '#9DB5FF',
  '--blue-edge': '#4E5F94',
  '--on-accent': '#0B0D22',
  '--green': '#4FE0A0',
  '--orange': '#FF8A4C',
  '--red': '#FF6680',
  '--purple': '#AD95FF',
  '--teal': '#47D3E3',
  '--glass': 'rgba(15,18,48,.72)',
  '--lit': 'inset 0 1px 0 rgba(214,220,255,.06)',
  '--shadow-m': '0 0 0 1px rgba(178,188,255,.09), 0 2px 6px rgba(3,4,16,.35)',
  '--shadow-l': '0 0 0 1px rgba(178,188,255,.18), 0 24px 48px -16px rgba(3,4,16,.7)',
  '--shadow-card': 'inset 0 1px 0 rgba(214,220,255,.06), 0 0 0 1px rgba(178,188,255,.09), 0 2px 6px rgba(3,4,16,.35)',
  '--shadow-primary': '0 6px 16px -8px rgba(134,164,255,.55)',
  '--term': '#080A1C',
  '--term-ink': '#DCE0FF',
  '--term-chrome': '#8C92C6',
  '--sel': 'rgba(134,164,255,.24)',
  '--focus': 'rgba(134,164,255,.7)',
  '--sheen': 'rgba(214,220,255,.16)',
  '--harness-claude': '#E9997A',
  '--harness-codex': '#3ED0A8',
  '--harness-pi': '#7FA8FF',
  '--harness-opencode': '#EDBE57',
  '--state-work': '#4FE0A0',
  '--state-wait': '#FFC75F',
  '--state-perm': '#FF8A4C',
  '--state-err': '#FF6680',
  '--state-idle': '#8C92C6',
  '--on-state': '#0B0D22',
  '--hue-azure': '#86A4FF',
  '--hue-lime': '#C6E465',
  '--hue-orchid': '#E585EC',
  '--hue-cyan': '#47D3E3',
  '--hue-sky': '#6DB9FF',
  '--hue-iris': '#AD95FF',
  '--aurora-a': 'rgba(71,211,227,.36)',
  '--aurora-b': 'rgba(173,149,255,.34)',
  '--aurora-c': 'rgba(229,133,236,.26)',
  '--type-task': '#86A4FF',
  '--type-create': '#C6E465',
  '--type-review': '#AD95FF',
  '--type-review-ink': '#C3B1FF',
  '--type-loop': '#52BFEF',
  '--type-general': '#A9AFD6',
  '--type-on': '#0B0D22',
  '--led-bg': '#06071A',
  '--led-dim': '#262B57',
  '--led-off': '#8C92C6',
  '--led-ink': '#DCE0FF',
  '--led-idle': '#A9AFD6',
  '--r-sm': '10px',
  '--r-md': '14px',
  '--r-lg': '18px',
  '--r-xl': '24px',
} as const;

export const cssVars = tokens as unknown as CSSProperties;

// the logical canvas the kit is laid out on; Stage scales it to the render size
export const LOGICAL = { width: 1100, height: 688 } as const;
export const RENDER = { width: 1650, height: 1032, fps: 30 } as const;
export const SCALE = RENDER.width / LOGICAL.width;

// centre of the task board beside the lane, where key presses show, in logical px
export const BOARD_X = 740;
// a task row's height plus the list gap
export const ROW_STEP = 64;

// the dim layer behind overlays (palette, phone sidebar)
export const scrim = (alpha: number): string => `rgba(4,5,18,${alpha})`;

// a tint of a token, like soft() in the console
export const soft = (token: string, pct = 16): string => `color-mix(in srgb, var(${token}) ${pct}%, transparent)`;
