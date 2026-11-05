/**
 * The audio engine status line of the Music Studio header (DAW-B6). Pure: turns what the engine reported into
 * one honest state and a sentence. Nothing here names a device (ids and names stay in the device dialog).
 */
export type EngineStatus =
  | { kind: 'starting' }
  | { kind: 'ready'; sampleRate: number }
  | { kind: 'unavailable'; reason: string }

export const STARTING: EngineStatus = { kind: 'starting' }

/** Short, plain-language reason; never longer than a line and never empty. */
export function cleanReason(raw: unknown, fallback = 'The audio engine is not available.'): string {
  const t = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() : ''
  return (t || fallback).slice(0, 160)
}

export function statusLabel(s: EngineStatus): string {
  switch (s.kind) {
    case 'starting': return 'Audio: starting…'
    case 'ready': return `Audio: ready, ${s.sampleRate / 1000} kHz`
    case 'unavailable': return `Audio: unavailable. ${s.reason}`
  }
}

/** Whether sound can play now. Playback controls (when they exist) are disabled with `statusLabel` as the explanation. */
export const canPlay = (s: EngineStatus): boolean => s.kind === 'ready'

/** A live device state (`audio:state`) as a status; closed and disconnected mean unavailable, with the engine's own reason. */
export function fromDeviceState(st: { state: string; sampleRate: number; reason?: string }): EngineStatus {
  if (st.state === 'open') return { kind: 'ready', sampleRate: st.sampleRate }
  return { kind: 'unavailable', reason: cleanReason(st.reason, st.state === 'disconnected' ? 'The audio device was disconnected.' : 'No audio device is open. Open device setup to choose one.') }
}
