import { type FunctionComponent } from 'preact'
import { StateGlyph } from '@forge-dev/ui'

import type { DotShape } from '../config/types.js'

// a status dot; a thin wrapper over StateGlyph, live solid dots breathe
export const Dot: FunctionComponent<{ size?: number; color?: string; live?: boolean; shape?: DotShape }> = ({
  size = 8, color, live, shape = 'solid',
}) => (
  <StateGlyph shape={shape} size={size} live={live} color={color ?? (live ? 'var(--state-work)' : 'var(--ink-3)')} />
)
