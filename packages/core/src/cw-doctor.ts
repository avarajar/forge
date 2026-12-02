import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CWDoctor } from './cw-types.js'

export type DoctorResult = { available: true; doctor: CWDoctor } | { available: false; reason: string }

const CACHE_MS = 2000
const TIMEOUT_MS = 15000

// an agent host's markers, which would make kioku sign Forge's own writes as that agent's
export function envWithoutHost(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined && key !== 'CLAUDECODE' && !key.startsWith('CLAUDE_CODE_')) out[key] = value
  }
  return out
}

// what a Claude Code session leaves to a Forge started from it: CLAUDE_CODE_CHILD_SESSION turns transcript saving off
// (the session could never be resumed), and its CLAUDE_CONFIG_DIR is another account's
const INHERITED_CLAUDE = new Set(['CLAUDECODE', 'CLAUDE_PID', 'CLAUDE_EFFORT', 'CLAUDE_CONFIG_DIR'])
const isInheritedClaude = (key: string) => INHERITED_CLAUDE.has(key) || key.startsWith('CLAUDE_CODE_')

// what lets a process drive Forge or reach its database or Jev never goes to an agent
export const FORGE_SECRETS = ['FORGE_AUTH_TOKEN', 'FORGE_DB_URL', 'TYPESAFE_API_KEY'] as const

// Forge's environment for an agent: no harness override and none of Forge's secrets
export function envForAgent(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const out = envWithoutHarness(env)
  for (const name of FORGE_SECRETS) delete out[name]
  return out
}

export function envWithoutHarness(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined && key !== 'CW_HARNESS' && !isInheritedClaude(key)) out[key] = value
  }
  return out
}

function runDoctor(cwBin: string): Promise<DoctorResult> {
  return new Promise((resolve) => {
    execFile(cwBin, ['doctor', '--json'], { timeout: TIMEOUT_MS, env: envWithoutHarness(), maxBuffer: 10 * 1024 * 1024 }, (err, stdout) => {
      if (err) return resolve({ available: false, reason: err.message })
      let parsed: { schema?: unknown }
      try {
        parsed = JSON.parse(stdout) as { schema?: unknown }
      } catch {
        return resolve({ available: false, reason: 'cw doctor --json did not print JSON' })
      }
      if (parsed.schema !== 1) return resolve({ available: false, reason: `unsupported doctor schema ${String(parsed.schema)}` })
      resolve({ available: true, doctor: parsed as CWDoctor })
    })
  })
}

export function createDoctorClient(cwBin: string) {
  let inFlight: Promise<DoctorResult> | null = null
  let cached: { at: number; result: DoctorResult } | null = null

  return {
    get(fresh = false): Promise<DoctorResult> {
      if (inFlight) return inFlight
      if (!fresh && cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.result)
      inFlight = runDoctor(cwBin).then((result) => {
        cached = { at: Date.now(), result }
        inFlight = null
        return result
      })
      return inFlight
    },
  }
}

export function readContextTokens(cwHome: string, env: NodeJS.ProcessEnv = process.env): { linear: boolean; notion: boolean } {
  const file = join(cwHome, 'tokens.env')
  const text = existsSync(file) ? readFileSync(file, 'utf-8') : ''
  const has = (name: string) =>
    Boolean(env[name]?.trim()) || new RegExp(`^\\s*(export\\s+)?${name}\\s*=\\s*\\S`, 'm').test(text)
  return { linear: has('LINEAR_API_KEY'), notion: has('NOTION_TOKEN') }
}
