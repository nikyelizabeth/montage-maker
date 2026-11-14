import { MAX_GAIN_DB, MIN_GAIN_DB } from '../../../shared/music/model'
import type { MidiControlAction, MidiControlMap } from '../../../shared/midiControlMap'
import { clearMidiControls, validateMidiControlMap } from '../../../shared/midiControlMap'
import { musicCommand } from './musicEdits'
import { playStopMusic, toggleMusicLoop } from './musicShortcuts'
import { musicPlaying } from './musicTransport'
import { isViewWindow } from './project'

type MidiControlBridge = NonNullable<Window['api']['audio']>['midiControl']

function midiControlBridge(): MidiControlBridge | undefined {
  return window.api.audio?.midiControl
}

/** Profile-scoped controller map load for the learn dialog (not project content). */
export async function loadProfileMidiControlMap(): Promise<{ map: MidiControlMap; notice?: string }> {
  const r = await midiControlBridge()?.get() as { map?: unknown; notice?: string } | undefined
  return {
    map: validateMidiControlMap(r?.map) ?? clearMidiControls(),
    notice: typeof r?.notice === 'string' ? r.notice : undefined
  }
}

/** Persist the profile controller map; refusals keep the previous table. */
export async function saveProfileMidiControlMap(map: MidiControlMap): Promise<{ ok: boolean; error?: string }> {
  const r = await midiControlBridge()?.set(map) as { ok?: boolean; error?: string } | undefined
  if (r?.ok !== true) return { ok: false, error: r?.error ?? 'The controller mapping could not be saved.' }
  return { ok: true }
}

export async function setMidiControlLearnMode(on: boolean): Promise<void> {
  await midiControlBridge()?.learn(on)
}

export function onMidiControlLearned(cb: (bytes: unknown) => void): () => void {
  return midiControlBridge()?.onLearned(cb) ?? (() => {})
}

/**
 * DAW-E8b cp3: the one dispatch path for a mapped MIDI controller message. Every action calls the same store function the
 * on-screen control calls (mixer fader / pan -> musicCommand setTrack, play/stop -> the transport command, loop -> toggleMusicLoop),
 * so a mapped message and a click are indistinguishable to undo, locking and the model's own validation.
 * Record is NOT dispatched yet: its stop path (take, latency compensation) lives in the Record inputs panel (see report).
 */
export interface MidiControlDeps {
  command(cmd: Parameters<typeof musicCommand>[0], opts?: Parameters<typeof musicCommand>[1]): unknown
  playStop(): Promise<void>
  stop(): Promise<void>
  loopToggle(): Promise<void>
  playing(): boolean
}

const defaults: MidiControlDeps = {
  command: musicCommand,
  playStop: playStopMusic,
  stop: async () => { await window.api.audio.playback.transport({ action: 'stop' }) },
  loopToggle: toggleMusicLoop,
  playing: musicPlaying
}

/** Controller position 0..1 -> fader dB: 0 = minimum, 0.75 = unity (0 dB), 1 = maximum. Never NaN. */
export function volumeToDb(position: number): number {
  const p = Number.isFinite(position) ? Math.max(0, Math.min(1, position)) : 0
  return p <= 0.75 ? MIN_GAIN_DB + (p / 0.75) * (0 - MIN_GAIN_DB) : ((p - 0.75) / 0.25) * MAX_GAIN_DB
}

/** Returns true when the action was handed to a store function. */
export function applyMidiControlAction(action: MidiControlAction, deps: MidiControlDeps = defaults): boolean {
  if (action.kind === 'setTrack') {
    // Coalesced so a sweep is one undo step, like dragging the fader.
    const coalesce = `midi:${action.trackId}:${action.parameter}`
    if (action.parameter === 'volume') deps.command({ op: 'setTrack', id: action.trackId, gainDb: volumeToDb(action.value) }, { coalesce })
    else deps.command({ op: 'setTrack', id: action.trackId, pan: Math.max(-1, Math.min(1, action.value)) }, { coalesce })
    return true
  }
  switch (action.action) {
    case 'play': if (!deps.playing()) void deps.playStop(); return true
    case 'stop': void deps.stop(); return true
    case 'loop': void deps.loopToggle(); return true
    default: return false // record: deferred
  }
}

const bridge = (): NonNullable<Window['api']['audio']>['midiControl'] | undefined => window.api.audio?.midiControl

/** Learn dialog services (DAW-E8b cp4): the per-profile table and main's learn mode. The view never calls window.api itself. */
export async function loadMidiControlMap(): Promise<{ map: unknown; notice?: string }> {
  const r = await bridge()?.get() as { map?: unknown; notice?: string } | undefined
  return { map: r?.map, notice: r?.notice }
}
export async function saveMidiControlMap(map: unknown): Promise<{ ok: boolean; error?: string }> {
  const r = await bridge()?.set(map) as { ok?: boolean; error?: string } | undefined
  // ok only when main said ok: an absent bridge or an empty reply is a failure, never a silent success.
  return r?.ok === true ? { ok: true } : { ok: false, error: r?.error ?? 'The controller mapping could not be saved.' }
}
export function setMidiLearn(on: boolean): void { void bridge()?.learn(on) }
export function onMidiLearned(cb: (bytes: unknown) => void): () => void { return bridge()?.onLearned(cb) ?? (() => {}) }

/** Subscribes to main's `midiControl:action` events. Editor window only (the preload bridge is absent elsewhere). */
export function startMidiControlDispatch(): () => void {
  // Main broadcasts to every window; only the editor applies it (a pop-out view must not apply it a second time).
  const bridge = window.api.audio?.midiControl
  if (!bridge || isViewWindow()) return () => {}
  return bridge.onAction((a: unknown) => { applyMidiControlAction(a as MidiControlAction) })
}
