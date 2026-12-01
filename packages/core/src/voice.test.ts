import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Voice, cleanTranscript, validLanguage } from './voice.js'
import { voiceRoutes } from './voice-routes.js'

describe('voice', () => {
  let dir: string
  let binDir: string
  let modelPath: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'forge-voice-test-'))
    binDir = join(dir, 'bin')
    mkdirSync(binDir)
    modelPath = join(dir, 'models', 'ggml-small.bin')
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  const installBin = () => {
    writeFileSync(join(binDir, 'whisper-cli'), '#!/bin/sh\n')
    chmodSync(join(binDir, 'whisper-cli'), 0o755)
  }
  const installModel = () => {
    mkdirSync(join(dir, 'models'), { recursive: true })
    writeFileSync(modelPath, 'model')
  }

  it('cleans whisper output into one line', () => {
    expect(cleanTranscript('\n Hola, revisa los tests.\n [BLANK_AUDIO]\n y haz commit\n')).toBe('Hola, revisa los tests. y haz commit')
    expect(cleanTranscript('[ Silencio ]\n')).toBe('')
  })

  it('accepts auto and language codes only', () => {
    expect(validLanguage(undefined)).toBe('auto')
    expect(validLanguage(' ES ')).toBe('es')
    expect(() => validLanguage('es; rm -rf')).toThrow(/unknown language/)
  })

  it('reports what is missing', () => {
    const voice = new Voice({ modelPath, pathVar: '/nonexistent' })
    const status = voice.status()
    expect(status.model.present).toBe(false)
    expect(status.install).toBe('brew install whisper-cpp')
    installBin()
    installModel()
    expect(new Voice({ modelPath, pathVar: binDir }).status()).toMatchObject({ ready: true, binary: join(binDir, 'whisper-cli') })
  })

  it('runs whisper with the model, the file and the language', async () => {
    installBin()
    installModel()
    const run = vi.fn(async (_bin: string, args: string[]) => {
      expect(readFileSync(args[args.indexOf('-f') + 1], 'utf8')).toBe('RIFF')
      return { code: 0, stdout: ' Fix the build\n', stderr: '' }
    })
    const voice = new Voice({ modelPath, pathVar: binDir, run })
    await expect(voice.transcribe(new TextEncoder().encode('RIFF'), 'en')).resolves.toBe('Fix the build')
    const [bin, args] = run.mock.calls[0]
    expect(bin).toBe(join(binDir, 'whisper-cli'))
    expect(args).toEqual(expect.arrayContaining(['-m', modelPath, '-l', 'en', '-nt', '-np']))
  })

  it('refuses without whisper or the model, and on an empty recording', async () => {
    const voice = new Voice({ modelPath, pathVar: binDir })
    await expect(voice.transcribe(new Uint8Array([1]))).rejects.toMatchObject({ status: 409 })
    await expect(voice.transcribe(new Uint8Array())).rejects.toThrow(/empty/)
  })

  it('downloads the model through a part file', async () => {
    const body = new Uint8Array(2048).fill(7)
    const fetchImpl = vi.fn(async () => new Response(body, { headers: { 'content-length': String(body.byteLength) } }))
    const voice = new Voice({ modelPath, pathVar: binDir, fetch: fetchImpl as unknown as typeof fetch })
    expect(voice.downloadModel().download).toEqual({ received: 0, total: null })
    await vi.waitFor(() => expect(voice.status().download).toBeNull())
    expect(readFileSync(modelPath).byteLength).toBe(2048)
    expect(existsSync(`${modelPath}.part`)).toBe(false)
    voice.downloadModel()
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('keeps the error of a failed download', async () => {
    const fetchImpl = vi.fn(async () => new Response('nope', { status: 503 }))
    const voice = new Voice({ modelPath, pathVar: binDir, fetch: fetchImpl as unknown as typeof fetch })
    voice.downloadModel()
    await vi.waitFor(() => expect(voice.status().downloadError).toMatch(/503/))
    expect(existsSync(modelPath)).toBe(false)
  })

  it('answers status and transcriptions over HTTP', async () => {
    installBin()
    installModel()
    const run = async () => ({ code: 0, stdout: 'hola mundo\n', stderr: '' })
    const app = voiceRoutes(new Voice({ modelPath, pathVar: binDir, run }))
    expect(await (await app.request('/status')).json()).toMatchObject({ ready: true })
    const res = await app.request('/transcribe?language=es', { method: 'POST', body: new Uint8Array([1, 2, 3]) })
    expect(await res.json()).toEqual({ text: 'hola mundo' })
    const bad = await app.request('/transcribe?language=xx-yy', { method: 'POST', body: new Uint8Array([1]) })
    expect(bad.status).toBe(400)
  })
})
