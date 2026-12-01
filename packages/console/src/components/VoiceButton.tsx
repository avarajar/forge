import { type FunctionComponent, type JSX } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { ActionButton, Modal, showToast } from '@forge-dev/ui'
import { errorText, postJson } from '../config/api.js'
import { VOICE_LANGUAGES, appendText, languageLabel, loadVoiceStatus, setVoiceLanguage, transcribe, voiceLanguage, voiceStatus } from '../config/voice.js'
import type { VoiceStatus } from '@forge-dev/core'
import { Command } from './Command.js'
import { inputValue } from './Field.js'

type Phase = 'idle' | 'opening' | 'recording' | 'transcribing'

// right Option held this long starts push-to-talk; a shorter tap keeps the microphone open
const HOLD_MS = 200

// the terminal bar is dark in both themes; a form field follows the theme
const INK = { terminal: 'var(--term-chrome)', field: 'var(--ink-3)' }
const RED = '#ff453a'

const formatMb = (bytes: number) => `${Math.round(bytes / 1048576)} MB`

interface VoiceButtonProps {
  onText: (text: string) => void
  disabled?: boolean
  // whether right Option dictates here; only one shown button should be active
  active?: boolean
  // what the text goes into, for the tooltip
  target?: string
  tone?: keyof typeof INK
}

export const VoiceButton: FunctionComponent<VoiceButtonProps> = ({ onText, disabled, active = true, target = 'the terminal', tone = 'terminal' }) => {
  const chrome = INK[tone]
  // a form field keeps the language picked in a terminal bar
  const picker = tone === 'terminal'
  const button = useRef<HTMLButtonElement>(null)
  const [phase, setPhaseState] = useState<Phase>('idle')
  const [seconds, setSeconds] = useState(0)
  const [setupOpen, setSetupOpen] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const cancelled = useRef(false)
  // a stop asked for while the microphone is still opening
  const pendingStop = useRef(false)
  // the key handler reads the phase between renders
  const phaseRef = useRef(phase)
  // the text lands in what the field holds when transcription ends, not when recording began
  const onTextRef = useRef(onText)
  onTextRef.current = onText
  const setPhase = (next: Phase) => { phaseRef.current = next; setPhaseState(next) }

  useEffect(() => { if (!voiceStatus.value) void loadVoiceStatus() }, [])

  useEffect(() => {
    if (phase !== 'recording') return
    setSeconds(0)
    const timer = setInterval(() => setSeconds(s => s + 1), 1000)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(true) }
    window.addEventListener('keydown', onKey, true)
    return () => { clearInterval(timer); window.removeEventListener('keydown', onKey, true) }
  }, [phase])

  // a closed tab must not keep the microphone open
  useEffect(() => () => stop(true), [])

  const start = async () => {
    if (phaseRef.current !== 'idle') return
    setPhase('opening')
    cancelled.current = false
    pendingStop.current = false
    const rec = await openRecorder()
    if (!rec) return setPhase('idle')
    recorder.current = rec
    rec.start()
    setPhase('recording')
    if (pendingStop.current) rec.stop()
  }
  const startRef = useRef(start)
  startRef.current = start

  const openRecorder = async (): Promise<MediaRecorder | null> => {
    const status = voiceStatus.value ?? await loadVoiceStatus()
    if (!status?.ready) { setSetupOpen(true); return null }
    if (!navigator.mediaDevices?.getUserMedia) { showToast('This page cannot use the microphone (it needs localhost or HTTPS)', 'error'); return null }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      showToast(`Microphone refused: ${errorText(err)}`, 'error')
      return null
    }
    const chunks: Blob[] = []
    const rec = new MediaRecorder(stream)
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
    rec.onstop = async () => {
      stream.getTracks().forEach(t => t.stop())
      recorder.current = null
      if (cancelled.current || !chunks.length) return setPhase('idle')
      setPhase('transcribing')
      try {
        const text = await transcribe(new Blob(chunks, { type: rec.mimeType }))
        if (text) onTextRef.current(text)
        else showToast('Nothing was heard', 'info')
      } catch (err) {
        showToast(errorText(err), 'error')
      } finally {
        setPhase('idle')
      }
    }
    return rec
  }

  function stop(cancel = false) {
    cancelled.current = cancel
    if (phaseRef.current === 'opening') pendingStop.current = true
    else if (recorder.current?.state === 'recording') recorder.current.stop()
  }

  // right Option alone: hold to talk, tap to toggle; with another key (⌥2 = @) it stays a modifier
  useEffect(() => {
    if (!active || disabled) return
    let down = false
    let chord = false
    let holding = false
    let wasOn = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const release = () => { clearTimeout(timer); down = false }
    const onDown = (e: KeyboardEvent) => {
      if (e.code !== 'AltRight') { if (down) { chord = true; clearTimeout(timer) } return }
      if (e.repeat || down || behindModal(button.current)) return
      down = true; chord = false; holding = false
      wasOn = phaseRef.current === 'opening' || phaseRef.current === 'recording'
      if (phaseRef.current === 'idle') timer = setTimeout(() => { holding = true; void startRef.current() }, HOLD_MS)
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== 'AltRight' || !down) return
      release()
      if (chord && !holding) return
      if (holding || wasOn) stop()
      else void startRef.current()
    }
    const onBlur = () => { if (down && holding) stop(); release() }
    const listening = new AbortController()
    const options = { capture: true, signal: listening.signal }
    window.addEventListener('keydown', onDown, options)
    window.addEventListener('keyup', onUp, options)
    window.addEventListener('blur', onBlur, options)
    return () => { release(); listening.abort() }
  }, [active, disabled])

  const status = voiceStatus.value
  const recording = phase === 'recording'
  const title = recording ? 'Stop and paste the text (release or tap right ⌥; Esc cancels)'
    : phase === 'opening' ? 'Opening the microphone…'
    : phase === 'transcribing' ? 'Transcribing on this machine…'
    : status?.ready ? `Dictate into ${target}: hold right ⌥ to talk, or tap it to start and stop (transcribed locally with Whisper)`
    : 'Set up voice input'

  return (
    <span class="flex items-center" style={{ gap: '4px' }}>
      {recording && <span class="mono" style={{ fontSize: '11px', color: RED }}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>}
      {picker && <select
        class="mono cursor-pointer"
        aria-label="Dictation language"
        title="Dictation language"
        value={voiceLanguage.value}
        onChange={(e) => setVoiceLanguage((e.target as HTMLSelectElement).value)}
        style={{ fontSize: '11px', color: chrome, background: 'transparent', border: 0, outline: 'none' }}
      >
        {VOICE_LANGUAGES.map(code => <option key={code} value={code}>{languageLabel(code)}</option>)}
      </select>}
      <button
        ref={button}
        type="button"
        class="grid place-items-center cursor-pointer transition-colors duration-180"
        aria-label={title}
        aria-pressed={recording}
        title={title}
        disabled={disabled || phase === 'opening' || phase === 'transcribing'}
        onClick={() => recording ? stop() : void start()}
        style={{
          width: '22px', height: '22px', borderRadius: '50%', border: 0,
          background: recording ? `color-mix(in srgb, ${RED} 22%, transparent)` : 'transparent',
          color: recording ? RED : chrome,
          opacity: disabled ? 0.4 : status && !status.ready && !recording ? 0.6 : 1,
          animation: recording ? 'breathe 1.4s var(--ease) infinite' : undefined,
        }}
      >
        <span class={phase === 'opening' || phase === 'transcribing' ? 'i-lucide-loader-2 animate-spin' : 'i-lucide-mic'} style={{ width: '13px', height: '13px' }} />
      </button>
      {setupOpen && <VoiceSetup onClose={() => setSetupOpen(false)} />}
    </span>
  )
}

// the dialog on top takes the shortcut from everything outside it
const behindModal = (el: HTMLElement | null) => {
  const modal = [...document.querySelectorAll('[aria-modal="true"]')].pop()
  return !!modal && !modal.contains(el)
}

// right padding a field gives its microphone
export const FIELD_MIC_PAD = '40px'

// a microphone pinned inside a text field's right edge; the field needs FIELD_MIC_PAD
export const FieldVoice: FunctionComponent<{ target: string; onText: (text: string) => void; disabled?: boolean; bottom?: boolean }> = ({ bottom, ...props }) => (
  <span class="absolute flex items-center" style={bottom ? { right: '9px', bottom: '9px' } : { right: '9px', top: 0, bottom: 0 }}>
    <VoiceButton tone="field" {...props} />
  </span>
)

// a textarea whose microphone appends what it hears
export const VoiceTextarea: FunctionComponent<{ value: string; onValue: (value: string) => void; target: string; rows: number; placeholder: string; style?: JSX.CSSProperties; disabled?: boolean }> = ({ value, onValue, target, rows, placeholder, style, disabled }) => (
  <div class="relative">
    <textarea
      rows={rows}
      placeholder={placeholder}
      class="field w-full"
      style={{ ...style, paddingRight: FIELD_MIC_PAD }}
      value={value}
      onInput={(e) => onValue(inputValue(e))}
    />
    <FieldVoice bottom target={target} disabled={disabled} onText={(text) => onValue(appendText(value, text))} />
  </div>
)

const VoiceSetup: FunctionComponent<{ onClose: () => void }> = ({ onClose }) => {
  const status = voiceStatus.value

  // poll while the model downloads, and once more when the dialog opens
  useEffect(() => {
    void loadVoiceStatus()
    if (!status?.download) return
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void loadVoiceStatus() }, 1000)
    return () => clearInterval(timer)
  }, [!!status?.download])

  const download = async () => {
    try {
      voiceStatus.value = await postJson<VoiceStatus>('/api/voice/model', {})
    } catch (err) {
      showToast(errorText(err), 'error')
    }
  }

  const progress = status?.download
  const footer = <ActionButton label={status?.ready ? 'Done' : 'Close'} variant={status?.ready ? 'primary' : 'secondary'} onClick={onClose} />

  return (
    <Modal open title="Voice input" onClose={onClose} footer={footer} width={480}>
      <p style={{ fontSize: '13px', color: 'var(--ink-2)', margin: '0 0 14px' }}>
        Dictation works with every harness: Forge records, transcribes on this machine with Whisper and pastes the text into the terminal without pressing Enter. The audio never leaves the machine.
      </p>
      {!status ? <p style={{ fontSize: '12px', color: 'var(--ink-3)', margin: 0 }}>Reading what this machine has…</p> : (
        <>
          <Step done={!!status.binary} title="Install whisper.cpp">
            {status.binary
              ? <span class="mono" style={{ fontSize: '12px' }}>{status.binary}</span>
              : (
                <span class="flex items-center" style={{ gap: '8px' }}>
                  <Command text={status.install} />
                  <ActionButton label="Check again" variant="secondary" size="sm" onClick={() => void loadVoiceStatus()} />
                </span>
              )}
          </Step>
          <Step done={status.model.present} title={`Download the ${status.model.name} model (multilingual, about 470 MB)`}>
            {status.model.present
              ? <span class="mono" style={{ fontSize: '12px' }}>{status.model.path}</span>
              : progress
                ? <span style={{ fontSize: '12px' }}>Downloading… {formatMb(progress.received)}{progress.total ? ` of ${formatMb(progress.total)}` : ''}</span>
                : (
                  <span class="flex items-center" style={{ gap: '8px' }}>
                    <ActionButton label="Download" variant="primary" size="sm" onClick={download} />
                    {status.downloadError && <span style={{ fontSize: '12px', color: 'var(--red-ink)' }}>{status.downloadError}</span>}
                  </span>
                )}
          </Step>
        </>
      )}
    </Modal>
  )
}

const Step: FunctionComponent<{ done: boolean; title: string }> = ({ done, title, children }) => (
  <div class="flex" style={{ gap: '10px', marginBottom: '12px' }}>
    <span class={done ? 'i-lucide-circle-check' : 'i-lucide-circle'} style={{ width: '16px', height: '16px', flexShrink: 0, marginTop: '2px', color: done ? 'var(--green)' : 'var(--ink-3)' }} />
    <div class="min-w-0" style={{ display: 'grid', gap: '4px' }}>
      <span style={{ fontSize: '13px', fontWeight: 600 }}>{title}</span>
      {children}
    </div>
  </div>
)
