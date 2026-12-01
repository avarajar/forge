import { useEffect } from 'preact/hooks'
import { signal } from '@preact/signals'

// one clock for every live counter
const now = signal(Date.now())
let clockUsers = 0
let clockTimer: ReturnType<typeof setInterval> | null = null

// the current time, ticking once a second while any counter is on screen
export function useNow(): number {
  useEffect(() => {
    if (clockUsers++ === 0) {
      now.value = Date.now()
      clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
    }
    return () => {
      if (--clockUsers === 0 && clockTimer) {
        clearInterval(clockTimer)
        clockTimer = null
      }
    }
  }, [])
  return now.value
}
