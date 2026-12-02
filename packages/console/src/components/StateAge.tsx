import type { FunctionComponent } from 'preact'
import type { SessionStateEntry } from '@forge-dev/core'
import { stateLabel } from '../config/types.js'
import { formatWait } from '../config/lane.js'
import { useNow } from '../hooks/useNow.js'

// how long a state has held; only this counter re-renders each second
export const StateAge: FunctionComponent<{ entry: SessionStateEntry; withLabel?: boolean }> = ({ entry, withLabel }) => (
  <>
    {withLabel && <>{stateLabel(entry)} </>}
    <span class="mono num">{formatWait(useNow() - entry.since)}</span>
  </>
)
