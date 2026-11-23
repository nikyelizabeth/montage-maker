/**
 * Soundboard runtime wiring (LP-soundboard-padsb). Pure + injectable: the controller turns pad events into effects and
 * hands them to ports (player, sinks, store). No Electron, no I/O, nothing here touches the audio thread; the real
 * player lives behind `SoundPlayer` and must queue work off the RT thread.
 */
import { parseMidiControlMessage } from '../midiControlMap'
import {
  emptyPadSet, handlePadEvent, initialPadRuntime, lightCueFor, padEnded, stopAllSounds, validatePadSet,
  type LightsAdapter, type LightsConfig, type PadContext, type PadEffect, type PadEvent, type PadRuntime, type PadSet, type SoundPad
} from './soundboard'

/** Playback port. Implementations decode/play off the RT thread; `start` resolves when a one-shot ends. */
export interface SoundPlayer {
  start(pad: SoundPad, onEnded: () => void): void
  stop(padId: string): void
}

/** Non-sound effects. Scene/mute are applied by LiveWorkspace; marker/replay by whichever session owns them. */
export interface PadSinks {
  scene(sceneId: string): void
  mute(sourceId: string): void
  marker(label: string): void
  replay(): void
}

export interface PadStore {
  load(): unknown
  save(set: PadSet): void
}

export interface SoundboardController {
  readonly set: () => PadSet
  readonly runtime: () => PadRuntime
  /** Returns why nothing happened, or null when an effect ran. */
  handle(ev: PadEvent, ctx: PadContext): string | null
  /** Stop live / curtain / lock: stops every playing pad. */
  stopAll(): void
  replaceSet(set: PadSet): string[]
}

export function createSoundboardController(ports: { player: SoundPlayer; sinks: PadSinks; store?: PadStore }): SoundboardController {
  let set = emptyPadSet()
  let rt = initialPadRuntime()
  if (ports.store) set = validatePadSet(ports.store.load()).set

  const apply = (e: PadEffect): void => {
    switch (e.type) {
      case 'scene': ports.sinks.scene(e.sceneId); break
      case 'mute': ports.sinks.mute(e.sourceId); break
      case 'marker': ports.sinks.marker(e.label); break
      case 'replay': ports.sinks.replay(); break
      case 'sound-start': ports.player.start(e.pad, () => { rt = padEnded(rt, e.pad.id) }); break
      case 'sound-stop': ports.player.stop(e.padId); break
    }
  }

  return {
    set: () => set,
    runtime: () => rt,
    handle(ev, ctx) {
      const r = handlePadEvent(set, rt, ev, ctx)
      rt = r.runtime
      if (r.effect) apply(r.effect)
      return r.ignored
    },
    stopAll() {
      const s = stopAllSounds(rt)
      rt = s.runtime
      s.effects.forEach(apply)
    },
    replaceSet(next) {
      const v = validatePadSet(next)
      set = v.set
      // Pads that no longer exist must not keep playing.
      for (const id of rt.playing.filter((p) => !set.sounds.some((s) => s.id === p))) ports.player.stop(id)
      rt = { ...rt, playing: rt.playing.filter((p) => set.sounds.some((s) => s.id === p)) }
      ports.store?.save(set)
      return v.errors
    }
  }
}

// ---------- MIDI adapter ----------

/**
 * Raw MIDI bytes -> pad event, reusing the MIDI-learn parser (note-on velocity > 0 and CC only; everything else is
 * ignored). Trigger text is "<channel 1-16>:<number>", e.g. "1:36" = channel 1 note 36. MIDI is always global, so
 * the caller passes `focused: true`. CC messages fire on value > 0 (a CC release is value 0).
 * HID usage ids use "vendor:product:usage" (hex or decimal, as the HID descriptor reports them).
 */
export function midiBytesToPadEvent(bytes: readonly number[], at: number): PadEvent | null {
  const m = parseMidiControlMessage(bytes)
  if (!m) return null
  return { source: 'midi', trigger: `${m.source.channel + 1}:${m.source.number}`, at, down: m.source.kind === 'cc' ? m.value > 0 : true }
}

// ---------- duck -> existing keyed compressor ----------

/** The compressor insert (existing built-in, key input from another track) a duck bed track should carry. */
export interface DuckInsertPlan {
  /** Mixer track that plays the bed pad. */
  trackId: string
  insert: { type: 'compressor'; keyFrom: string }
}

/** Maps `PadSet.duck` onto the mixer's sidechain key routing. No second duck stack: the plan is plain data for the mixer. */
export function duckInsertPlan(set: PadSet, trackIdForPad: (padId: string) => string | null): DuckInsertPlan | null {
  if (!set.duck) return null
  const trackId = trackIdForPad(set.duck.padId)
  if (!trackId || trackId === set.duck.keyTrackId) return null
  return { trackId, insert: { type: 'compressor', keyFrom: set.duck.keyTrackId } }
}

// ---------- lights ----------

/** Sends the configured cue for an event through the adapter; failures never reach the live session. */
export async function sendLightEvent(cfg: LightsConfig, adapter: LightsAdapter, event: string, locked = false): Promise<boolean> {
  const cue = lightCueFor(cfg, event, locked)
  if (!cue) return false
  try { await adapter.send(cue); return true } catch { return false }
}
