// Copies the rendered posters into docs/screenshots for the README; run after `npm run render`
import { copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const out = join(import.meta.dirname, '..', 'out')
const docs = join(import.meta.dirname, '..', '..', '..', 'docs', 'screenshots')
const shots = { hero: 'task-list', start: 'start-card', terminal: 'task-detail', lane: 'need-you', harness: 'harnesses', keyboard: 'command-palette', folds: 'narrow' }

for (const [id, name] of Object.entries(shots)) {
  const from = join(out, `${id}.jpg`)
  if (!existsSync(from)) throw new Error(`${from} is missing: run npm run render first`)
  copyFileSync(from, join(docs, `${name}.jpg`))
  console.log(`docs/screenshots/${name}.jpg`)
}
