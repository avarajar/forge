// The banner over the task list: the board's three counts that ask for something, and a way in
import { h } from 'preact'
import { definePanel, type PanelProps } from '@forge-dev/sdk'
import { useRady } from './load'
import { summarize, type Column } from './rules'
import { COLUMN_COLOR, S } from './ui'

function Cell({ n, label, color }: { n: number; label: string; color: string }) {
  return h('span', { style: { display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--led-bg)', borderRadius: '10px', padding: '4px 10px', boxShadow: 'inset 0 1px 2px var(--led-inset)' } },
    h('span', { style: { fontFamily: 'var(--pixel)', fontSize: '20px', lineHeight: '24px', color: n ? color : 'var(--ink-4)' } }, n),
    h('span', { style: { fontSize: '12px', color: 'var(--ink-2)' } }, label))
}

function Banner({ forge }: PanelProps) {
  const { data } = useRady()
  if (!data) return null
  const items = summarize(data, 14, Date.now()).flatMap(p => p.items)
  const count = (col: Column) => items.filter(i => i.col === col).length
  return h('div', { style: { ...S.card, borderRadius: 'var(--r-md)', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
    h('b', { style: { fontFamily: 'var(--serif)', fontSize: '15px' } }, 'Rady'),
    h('span', { style: S.meta }, 'all projects · 14 days'),
    h(Cell, { n: count('waiting'), label: 'waiting on you', color: COLUMN_COLOR.waiting }),
    h(Cell, { n: count('halfDone'), label: 'half done', color: COLUMN_COLOR.halfDone }),
    h(Cell, { n: count('ready'), label: 'ready to close', color: COLUMN_COLOR.ready }),
    h('button', { type: 'button', style: { ...S.primary, marginLeft: 'auto' }, onClick: () => forge.openPage() }, 'Open board'))
}

export default definePanel({ id: 'banner', title: 'Rady', component: Banner })
