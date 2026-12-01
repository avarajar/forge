import { randomUUID } from 'node:crypto'
import { createWriteStream, existsSync } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { findOnPath } from './cw-install.js'
import { createRunner, type Runner } from './task-review.js'

export const VOICE_MODEL = 'small'
export const MODEL_URL = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-${VOICE_MODEL}.bin`
export const INSTALL_COMMAND = 'brew install whisper-cpp'
// about five minutes of 16 kHz mono 16-bit audio
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024

export interface VoiceStatus {
  ready: boolean
  binary: string | null
  install: string
  model: { name: string; path: string; present: boolean }
  download: { received: number; total: number | null } | null
  downloadError: string | null
}

export class VoiceError extends Error {
  constructor(message: string, readonly status: 400 | 409 | 500 = 400) { super(message) }
}

export const tooLong = () => new VoiceError('the recording is too long')

export interface VoiceOptions {
  modelPath: string
  pathVar?: string
  fetch?: typeof fetch
  run?: Runner
}

export function resolveWhisperBin(pathVar = process.env.PATH): string | null {
  return findOnPath('whisper-cli', pathVar) ?? findOnPath('whisper-cpp', pathVar)
}

export function validLanguage(language: string | undefined): string {
  const value = (language ?? 'auto').trim().toLowerCase() || 'auto'
  if (!/^(auto|[a-z]{2,3})$/.test(value)) throw new VoiceError(`unknown language: ${value}`)
  return value
}

// whisper prints one line per segment, plus markers such as [BLANK_AUDIO] for silence
export function cleanTranscript(stdout: string): string {
  return stdout.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()
}

export class Voice {
  private download: VoiceStatus['download'] = null
  private downloadError: string | null = null
  // found once, then kept: the binary does not move while Forge runs
  private binary: string | null = null
  private readonly modelPath: string
  private readonly pathVar: string | undefined
  private readonly fetchImpl: typeof fetch
  private readonly run: Runner

  constructor(options: VoiceOptions) {
    this.modelPath = options.modelPath
    this.pathVar = options.pathVar
    this.fetchImpl = options.fetch ?? fetch
    this.run = options.run ?? createRunner(undefined, 120_000)
  }

  private whisper(): string | null {
    this.binary ??= resolveWhisperBin(this.pathVar)
    return this.binary
  }

  status(): VoiceStatus {
    const binary = this.whisper()
    const present = existsSync(this.modelPath)
    return {
      ready: binary !== null && present,
      binary,
      install: INSTALL_COMMAND,
      model: { name: VOICE_MODEL, path: this.modelPath, present },
      download: this.download,
      downloadError: this.downloadError,
    }
  }

  // starts the download in the background; status() reports its progress
  downloadModel(): VoiceStatus {
    if (!this.download && !existsSync(this.modelPath)) {
      const progress = { received: 0, total: null as number | null }
      this.download = progress
      this.downloadError = null
      this.fetchModel(progress)
        .catch((err: unknown) => { this.downloadError = err instanceof Error ? err.message : String(err) })
        .finally(() => { this.download = null })
    }
    return this.status()
  }

  private async fetchModel(progress: NonNullable<VoiceStatus['download']>): Promise<void> {
    const part = `${this.modelPath}.part`
    await mkdir(dirname(this.modelPath), { recursive: true })
    const res = await this.fetchImpl(MODEL_URL)
    if (!res.ok || !res.body) throw new Error(`the model download answered ${res.status}`)
    const length = Number(res.headers.get('content-length'))
    progress.total = length > 0 ? length : null
    const out = createWriteStream(part)
    try {
      const reader = res.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (!out.write(value)) await new Promise<void>(resolve => out.once('drain', () => resolve()))
        progress.received += value.byteLength
      }
      await new Promise<void>((resolve, reject) => out.end((err?: Error | null) => err ? reject(err) : resolve()))
      await rename(part, this.modelPath)
    } catch (err) {
      out.destroy()
      await rm(part, { force: true })
      throw err
    }
  }

  async transcribe(wav: Uint8Array, language?: string): Promise<string> {
    const lang = validLanguage(language)
    if (wav.byteLength === 0) throw new VoiceError('the recording is empty')
    if (wav.byteLength > MAX_AUDIO_BYTES) throw tooLong()
    const binary = this.whisper()
    if (!binary) throw new VoiceError(`whisper-cli is not installed: ${INSTALL_COMMAND}`, 409)
    if (!existsSync(this.modelPath)) throw new VoiceError(`the ${VOICE_MODEL} model is not downloaded`, 409)
    const file = join(tmpdir(), `forge-voice-${randomUUID()}.wav`)
    try {
      await writeFile(file, wav)
      const { code, stdout, stderr } = await this.run(binary, ['-m', this.modelPath, '-f', file, '-l', lang, '-nt', '-np'], tmpdir())
      if (code !== 0) throw new VoiceError(stderr.trim().split('\n').pop() || 'whisper failed', 500)
      return cleanTranscript(stdout)
    } finally {
      await rm(file, { force: true })
    }
  }
}
