import { Hono } from 'hono'
import { MAX_AUDIO_BYTES, Voice, VoiceError, tooLong } from './voice.js'

export function voiceRoutes(voice: Voice): Hono {
  const app = new Hono()

  app.onError((err, c) => {
    if (err instanceof VoiceError) return c.json({ error: err.message }, err.status)
    throw err
  })

  app.get('/status', (c) => c.json(voice.status()))

  app.post('/model', (c) => c.json(voice.downloadModel()))

  // the body is the recording as 16 kHz mono WAV; the header check spares buffering a body that is too big
  app.post('/transcribe', async (c) => {
    if (Number(c.req.header('content-length')) > MAX_AUDIO_BYTES) throw tooLong()
    const wav = new Uint8Array(await c.req.arrayBuffer())
    return c.json({ text: await voice.transcribe(wav, c.req.query('language')) })
  })

  return app
}
