import { useEffect, useRef } from 'preact/hooks'
import { shortcutBlocked } from '../config/lane.js'

// true while a dialog is open; handlers check it once a key matched
export const modalOpen = (): boolean => document.querySelector('[aria-modal="true"]') !== null

// one window key listener that skips modified keys and typing, reading the latest handler
export function useShortcut(handler: (e: KeyboardEvent) => void): void {
  const latest = useRef(handler)
  latest.current = handler
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (!shortcutBlocked(e)) latest.current(e) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
