import type { ComponentChildren, FunctionComponent } from 'preact'
import type { SessionStateEntry } from '@forge-dev/core'
import { StateGlyph } from '@forge-dev/ui'
import { stateLabel, stateShape, stateToken } from '../config/types.js'

// a solid, tilted state tag; the glyph keeps the shape so state never rests on hue alone
export const StateSticker: FunctionComponent<{ entry: SessionStateEntry; large?: boolean; children?: ComponentChildren }> = ({ entry, large, children }) => (
  <span class={large ? 'sticker lg' : 'sticker'} style={{ '--c': `var(${stateToken(entry)})` }}>
    <StateGlyph shape={stateShape(entry)} color="var(--on-state)" live={entry.state === 'working'} size={large ? 10 : 9} />
    <span class="truncate">{children ?? stateLabel(entry)}</span>
  </span>
)
