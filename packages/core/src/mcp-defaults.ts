import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// The MCPs a new Claude Code session loads unless told otherwise (Linear, GitHub, Slack, Notion…).
// null means no list was saved, so a session loads every MCP, as before.
export const MAX_DEFAULT_MCPS = 64
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.:-]{0,79}$/

export function readMcpDefaults(file: string): string[] | null {
  if (!existsSync(file)) return null
  try {
    const names = (JSON.parse(readFileSync(file, 'utf-8')) as { names?: unknown }).names
    return checkMcpDefaults(names)
  } catch {
    return null
  }
}

// a list of MCP names, each once; null for anything else
export function checkMcpDefaults(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_DEFAULT_MCPS) return null
  if (!value.every((v): v is string => typeof v === 'string' && NAME_RE.test(v.trim()))) return null
  return [...new Set(value.map(v => v.trim()))]
}

export function writeMcpDefaults(file: string, names: string[] | null): void {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ names }, null, 2))
}
