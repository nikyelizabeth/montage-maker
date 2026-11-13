import { useSyncExternalStore } from 'react'
import type { LoopRange } from '../../../shared/audioPlayback'

/**
 * Music Studio transport view state shared by the transport bar and the arrangement: the playhead (project samples) as last
 * shown, and the loop range. "Add audio" places a clip at the playhead. The engine stays the authority while playing; when
 * stopped, this is the position the user last set (locate or stop).
 */
type Reply = { ok?: boolean; error?: string } | undefined

let playhead = 0
let loop: LoopRange = { start: null, end: null, enabled: false }
const listeners = new Set<() => void>()
const emit = (): void => listeners.forEach((l) => l())
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const setMusicPlayhead = (samples: number): void => {
  const next = Number.isFinite(samples) && samples > 0 ? Math.round(samples) : 0
  if (next === playhead) return
  playhead = next
  emit()
}
export const musicPlayhead = (): number => playhead
export const useMusicPlayhead = (): number => useSyncExternalStore(subscribe, musicPlayhead)

/** Whether the engine reports playing (set by the transport bar from transportState; read by the Space shortcut). */
let playing = false
const playingListeners = new Set<(playing: boolean) => void>()
export const setMusicPlaying = (v: boolean): void => {
  const changed = v !== playing
  playing = v
  if (changed) playingListeners.forEach((l) => l(v))
}
/** DAW-E7d: told when the transport starts or stops (automation write / latch gestures end on stop). */
export const onMusicPlaying = (l: (playing: boolean) => void): (() => void) => {
  playingListeners.add(l)
  return () => playingListeners.delete(l)
}
export const musicPlaying = (): boolean => playing

export const musicLoop =(): LoopRange => loop
export const setMusicLoop = (next: LoopRange): void => {
  loop = next
  emit()
}
export const useMusicLoop = (): LoopRange => useSyncExternalStore(subscribe, musicLoop)

export const validLoop = (l: LoopRange): boolean => l.start !== null && l.end !== null && l.end > l.start

/** Moves the engine playhead (and the shown one when the engine accepts). Resolves to an error text or null. */
export async function locateMusic(samples: number): Promise<string | null> {
  const to = Math.max(0, Math.round(samples))
  const r = (await window.api.audio.playback.transport({ action: 'locate', position: to })) as Reply
  if (r && r.ok === false) return r.error ?? 'The audio engine did not answer.'
  setMusicPlayhead(to)
  return null
}

/** Stores a loop range and tells the engine (a valid range is sent with its flag; a turned-off range keeps its old bounds). */
export async function commitMusicLoop(next: LoopRange): Promise<string | null> {
  const prev = loop
  setMusicLoop(next)
  const send = async (l: LoopRange, enabled: boolean): Promise<string | null> => {
    const r = (await window.api.audio.playback.transport({ action: 'loop', start: l.start!, end: l.end!, enabled })) as Reply
    return r && r.ok === false ? (r.error ?? 'The audio engine did not answer.') : null
  }
  if (validLoop(next)) return send(next, next.enabled)
  if (prev.enabled && validLoop(prev)) return send(prev, false)
  return null
}
