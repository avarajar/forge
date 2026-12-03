import { type FunctionComponent } from 'preact'

// the O that looks: the orca's head as an O, its fin on top and the eye patch inside
export const OrkyMark: FunctionComponent<{ size?: number }> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" class="shrink-0">
    <defs>
      <linearGradient id="orky-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C2049" /><stop offset="1" stop-color="#0B0D22" /></linearGradient>
      <linearGradient id="orky-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C3B1FF" /><stop offset="1" stop-color="#86A4FF" /></linearGradient>
    </defs>
    <rect width="64" height="64" rx="14" fill="url(#orky-t)" />
    <circle cx="32" cy="38" r="15" fill="none" stroke="url(#orky-f)" stroke-width="7" />
    <path d="M23 27 C28 22 31 16 40 7 C36 14 36 21 41 26 C36 23.5 29 23.5 23 27 Z" fill="url(#orky-f)" />
    <path d="M29 33 C33 29.5 40 30.5 40.5 35.5 C41 40 36 40.5 32.5 38.5 C30 37 28.5 35.5 29 33 Z" fill="#EEF0FF" />
  </svg>
)
