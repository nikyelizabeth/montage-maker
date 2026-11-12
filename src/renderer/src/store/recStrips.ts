import { useEffect, useState } from 'react'
import { validateRecStatus, type RecStatusReport } from '../../../shared/audioProtocol'

/**
 * MX-1c: the recorder's status for the mixer strips (arm and input per audio track). One shared subscription; nothing here starts the
 * audio service: when recording is not available (video-only, flag off) `available` stays false and the strips show no record controls.
 * Input N records to the N-th audio track (see RecordInputs), so the arm state belongs to the recording session, not to the saved project.
 */
interface RecStripState { available: boolean; status: RecStatusReport | null }
let state: RecStripState = { available: false, status: null }
const listeners = new Set<() => void>()
let off: (() => void) | null = null
const emit = (): void => { for (const l of listeners) l() }
const set = (s: RecStripState): void => { state = s; emit() }

function start(): void {
  if (off) return
  let alive = true
  const api = window.api?.audio?.rec
  if (!api) return
  const stops: (() => void)[] = []
  void api.available().then((r) => {
    if (!alive || (r as { available?: boolean }).available !== true) return
    set({ ...state, available: true })
    stops.push(api.onStatus((raw) => {
      const v = validateRecStatus(raw)
      if (v.ok) set({ available: true, status: v.value })
    }))
    void api.status().then((r2) => {
      const v = validateRecStatus((r2 as { status?: unknown }).status)
      if (v.ok) set({ available: true, status: v.value })
    })
  })
  off = () => { alive = false; for (const s of stops) s(); off = null }
}

/** Non-reactive read for command handlers (the subscription is started by the mixer/arrangement strips). */
export function getRecStrips(): RecStripState {
  return state
}

export function useRecStrips(): RecStripState {
  const [, tick] = useState(0)
  useEffect(() => {
    const l = (): void => tick((n) => n + 1)
    listeners.add(l)
    start()
    return () => {
      listeners.delete(l)
      if (listeners.size === 0) off?.()
    }
  }, [])
  return state
}
