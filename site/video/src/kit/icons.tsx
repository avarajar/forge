import type { CSSProperties, FC } from 'react';

// lucide-style strokes, the set the console uses
const PATHS = {
  dev: ['m18 16 4-4-4-4', 'm6 8-4 4 4 4', 'm14.5 4-5 16'],
  review: ['M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0', 'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6'],
  loop: ['m17 2 4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'm7 22-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3'],
  general: ['M15 18H3', 'M17 6H3', 'M21 12H3'],
  create: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z'],
  tasks: ['M4 6h16', 'M4 12h16', 'M4 18h10'],
  accounts: ['M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7', 'M3 20c.8-3.5 3.2-5 6-5s5.2 1.5 6 5', 'M16 4.5a3.5 3.5 0 0 1 0 7', 'M18 15c1.6.6 2.6 2.2 3 5'],
  skills: ['M12 3l2.6 5.6L20 9.5l-4 4 1 5.8L12 16.6 7 19.3l1-5.8-4-4 5.4-.9z'],
  prototypes: ['M5.5 4.5h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z', 'M8 20h8', 'M12 16.5V20'],
  qa: ['M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z', 'm9 12 2 2 4-4'],
  memory: ['M12 4c-4.5 0-7 2.7-7 6 0 2 .9 3.4 2 4.4V19l3-1.5c.6.1 1.3.2 2 .2 4.5 0 7-2.7 7-6s-2.5-7.7-7-7.7z'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14', 'm20 20-3.5-3.5'],
  plus: ['M12 5v14', 'M5 12h14'],
  mic: ['M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3'],
  chevron: ['m7 10 5 5 5-5'],
  check: ['M20 6 9 17l-5-5'],
  link: ['M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7', 'M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7'],
  terminal: ['m4 17 6-6-6-6', 'M12 19h8'],
  branch: ['M6 3v12', 'M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M18 9a9 9 0 0 1-9 9'],
  folder: ['M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'],
} as const;

export type IconName = keyof typeof PATHS;

export const Icon: FC<{ name: IconName; size?: number; color?: string; stroke?: number; style?: CSSProperties }> = ({ name, size = 16, color = 'currentColor', stroke = 1.8, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', ...style }}>
    {PATHS[name].map((d) => <path key={d} d={d} />)}
  </svg>
);

// the O that looks, same drawing as packages/console/public/favicon.svg
export const OrkyMark: FC<{ size?: number }> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{ flex: 'none' }}>
    <defs>
      <linearGradient id="orky-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1C2049" /><stop offset="1" stopColor="#0B0D22" /></linearGradient>
      <linearGradient id="orky-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#C3B1FF" /><stop offset="1" stopColor="#86A4FF" /></linearGradient>
    </defs>
    <rect width="64" height="64" rx="14" fill="url(#orky-t)" />
    <circle cx="32" cy="38" r="15" fill="none" stroke="url(#orky-f)" strokeWidth="7" />
    <path d="M23 27 C28 22 31 16 40 7 C36 14 36 21 41 26 C36 23.5 29 23.5 23 27 Z" fill="url(#orky-f)" />
    <path d="M29 33 C33 29.5 40 30.5 40.5 35.5 C41 40 36 40.5 32.5 38.5 C30 37 28.5 35.5 29 33 Z" fill="#EEF0FF" />
  </svg>
);
