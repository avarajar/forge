import { type FunctionComponent } from 'preact'

// mirrors UsageSeverity in @forge-dev/core, which this package does not depend on
type Severity = 'normal' | 'warning' | 'critical'

export interface UsageBar {
  label: string
  percent: number
  severity: Severity
  scope: string | null
  reset: string | null
  // share of the window already gone, 0..1; drawn as a mark on the track
  pace?: number
}

interface UsageMeterProps {
  bars: UsageBar[]
  size?: 'sm' | 'md'
}

// the warm rule: calm below 75 %, warmer from there, red from 90 % (mirrors warmTone in the console)
const warmToken = (percent: number): string => (percent >= 90 ? '--state-err' : percent >= 75 ? '--state-wait' : '--run')

const Bar: FunctionComponent<{ bar: UsageBar; size: 'sm' | 'md' }> = ({ bar, size }) => {
  const token = warmToken(bar.percent)
  const warm = token !== '--run'
  const color = `var(${token})`
  const small = size === 'sm'
  const width = Math.max(0, Math.min(100, bar.percent))
  return (
    <span class="flex items-center w-full" style={{ gap: small ? '6px' : '9px' }}>
      <span class="mono num shrink-0 text-right" style={{ width: small ? '28px' : '32px', fontSize: '11px', color: 'var(--ink-3)' }}>{bar.label}</span>
      <span class="relative block flex-1" style={{ height: small ? '3px' : '4px' }}>
        <span class="absolute block overflow-hidden" style={{ inset: 0, borderRadius: '99px', background: 'var(--well)' }}>
          <span class="block h-full" style={{ width: `${width}%`, borderRadius: '99px', background: color, transition: 'width .6s var(--ease)' }} />
          <span class="absolute block" style={{ left: '90%', top: 0, bottom: 0, width: '1px', background: 'var(--ink-3)', opacity: 0.6 }} aria-hidden="true" />
        </span>
        {bar.pace !== undefined && (
          <span class="absolute block" style={{ left: `calc(${Math.max(0, Math.min(1, bar.pace)) * 100}% - 1px)`, top: '-4px', bottom: '-4px', width: '2px', background: 'var(--ink)', borderRadius: '1px' }} aria-hidden="true" />
        )}
      </span>
      <span class="mono num shrink-0 text-right" style={{ width: small ? '30px' : '36px', fontSize: '11px', fontWeight: 600, color: warm ? color : 'var(--ink-2)' }}>
        {Math.round(bar.percent)}%
      </span>
      {/* always rendered, so every track on a card ends at the same x */}
      {!small && (
        <span class="shrink-0 text-right whitespace-nowrap" style={{ width: '112px', fontSize: '11px', color: 'var(--ink-3)' }}>{bar.reset ?? '—'}</span>
      )}
    </span>
  )
}

export const UsageMeter: FunctionComponent<UsageMeterProps> = ({ bars, size = 'md' }) => (
  <span class="flex flex-col w-full" style={{ gap: size === 'sm' ? '4px' : '6px' }}>
    {bars.map((bar, i) => (
      <span key={i} class="flex flex-col w-full" style={{ gap: '2px' }}>
        <Bar bar={bar} size={size} />
        {bar.scope && size === 'md' && (
          <span style={{ paddingLeft: '39px', fontSize: '11px', color: 'var(--ink-3)' }}>{bar.scope}</span>
        )}
      </span>
    ))}
  </span>
)
