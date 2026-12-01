import { signal } from '@preact/signals'
import type { VoiceStatus } from '@forge-dev/core'
import { readJson, requestJson } from './api.js'

// whisper reads 16 kHz mono
const RATE = 16000
const LANGUAGE_KEY = 'forge.voice.language'

export const VOICE_LANGUAGES = ['auto', 'es', 'en', 'pt', 'fr', 'de', 'it']
export const languageLabel = (code: string) => code === 'auto' ? 'Auto' : code.toUpperCase()

export const voiceStatus = signal<VoiceStatus | null>(null)

let inFlight: Promise<VoiceStatus | null> | null = null

// every open session's button asks at once, so they share one request
export function loadVoiceStatus(): Promise<VoiceStatus | null> {
  inFlight ??= requestJson<VoiceStatus>('GET', '/api/voice/status')
    .then((status) => { voiceStatus.value = status })
    .catch(() => { /* the button stays in setup mode */ })
    .then(() => voiceStatus.value)
    .finally(() => { inFlight = null })
  return inFlight
}

function readLanguage(): string {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY)
    return saved && VOICE_LANGUAGES.includes(saved) ? saved : 'auto'
  } catch { return 'auto' }
}

export const voiceLanguage = signal(readLanguage())

export function setVoiceLanguage(code: string): void {
  voiceLanguage.value = code
  try { localStorage.setItem(LANGUAGE_KEY, code) } catch { /* private mode */ }
}

function encodeWav(samples: Float32Array): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)) }
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE')
  text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  text(36, 'data'); view.setUint32(40, samples.length * 2, true)
  const pcm = new Int16Array(buffer, 44)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

// an offline context decodes without opening the audio device, resampling to its own rate
async function toWav(recording: Blob): Promise<Blob> {
  const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await recording.arrayBuffer())
  if (audio.numberOfChannels === 1) return encodeWav(audio.getChannelData(0))
  const mono = new Float32Array(audio.length)
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const channel = audio.getChannelData(c)
    for (let i = 0; i < channel.length; i++) mono[i] += channel[i] / audio.numberOfChannels
  }
  return encodeWav(mono)
}

export async function transcribe(recording: Blob): Promise<string> {
  const res = await fetch(`/api/voice/transcribe?language=${encodeURIComponent(voiceLanguage.value)}`, { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: await toWav(recording) })
  return (await readJson<{ text: string }>(res)).text
}

// dictated text joins what is already typed with one space
export const appendText = (current: string, text: string) => current.trim() ? `${current.trimEnd()} ${text}` : text
