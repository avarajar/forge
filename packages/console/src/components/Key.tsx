import type { FunctionComponent, ComponentChildren } from 'preact'

export const Key: FunctionComponent<{ onInk?: boolean; children: ComponentChildren }> = ({ onInk, children }) => (
  <kbd class={onInk ? 'kbd kbd-on-ink' : 'kbd'}>{children}</kbd>
)
