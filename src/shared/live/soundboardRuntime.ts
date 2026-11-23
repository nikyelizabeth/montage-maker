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

// ---------- profile-scoped store ----------

/** Minimal Storage shape (window.localStorage fits). */
export interface KeyValueStorage {
  getItem(k: string): string | null
  setItem(k: string, v: string): void
}

/** One pad set per profile; load() is validated by the controller (validatePadSet). Failures degrade to an empty set. */
export function createStoragePadStore(storage: KeyValueStorage, profileId: string): PadStore {
  const key = `mm.live.soundboard.${profileId || 'default'}`
  return {
    load() { try { const raw = storage.getItem(key); return raw ? JSON.parse(raw) : null } catch { return null } },
    save(set) { try { storage.setItem(key, JSON.stringify(set)) } catch { /* quota/private mode: keep running */ } }
  }
}

// ---------- audio-path player ----------

/** Facade over the existing audio path. `play` only queues work (off the RT thread) and returns a handle. */
export interface AudioPathFacade {
  play(path: string, opts: { loop: boolean; gain: number }, onEnded: () => void): string
  stop(handle: string): void
}

export function createFacadePlayer(facade: AudioPathFacade): SoundPlayer {
  const handles = new Map<string, string>()
  return {
    start(pad, onEnded) {
      const h = facade.play(pad.path, { loop: !!pad.loop, gain: pad.gain ?? 1 }, () => { handles.delete(pad.id); onEnded() })
      handles.set(pad.id, h)
    },
    stop(padId) {
      const h = handles.get(padId)
      if (h === undefined) return
      handles.delete(padId)
      facade.stop(h)
    }
  }
}

// ---------- main-process MIDI input ----------

/** Handler for raw MIDI bytes from the main-process input subscription. Returns why nothing happened, or null. */
export function createMidiPadInput(
  controller: SoundboardController, ctx: () => PadContext, now: () => number = Date.now
): (bytes: readonly number[]) => string | null {
  return (bytes) => {
    const ev = midiBytesToPadEvent(bytes, now())
    if (!ev) return 'not a pad message'
    return controller.handle(ev, ctx())
  }
}

// ---------- live session sinks + duck ----------

export interface LiveSessionPorts {
  addMarker(label: string): void
  saveReplay(): void
  setScene(sceneId: string): void
  toggleMute(sourceId: string): void
}

/** Binds pad marker/replay/scene/mute effects to the live session. */
export function sinksForSession(s: LiveSessionPorts): PadSinks {
  return { scene: (id) => s.setScene(id), mute: (id) => s.toggleMute(id), marker: (l) => s.addMarker(l), replay: () => s.saveReplay() }
}

/** Applies the duck plan to the bed's mixer track through the mixer's insert API; returns whether an insert was added. */
export function applyDuckPlan(
  plan: DuckInsertPlan | null, mixer: { addInsert(trackId: string, insert: DuckInsertPlan['insert']): void }
): boolean {
  if (!plan) return false
  mixer.addInsert(plan.trackId, plan.insert)
  return true
}

// ---------- media-element facade (renderer, off the RT audio thread) ----------

/** The slice of HTMLAudioElement the facade needs; tests pass a fake. */
export interface PadAudioElement {
  src: string
  loop: boolean
  volume: number
  onended: (() => void) | null
  play(): Promise<void> | void
  pause(): void
}

/**
 * AudioPathFacade over media elements. Playback is decoded by the browser media pipeline, never the RT audio thread, and
 * never starts the audio service (video-only sessions stay service-free). `toUrl` maps a validated local path to a media URL.
 */
export function createMediaElementFacade(make: () => PadAudioElement, toUrl: (path: string) => string): AudioPathFacade {
  const live = new Map<string, PadAudioElement>()
  let n = 0
  return {
    play(path, opts, onEnded) {
      const el = make()
      const handle = `h${++n}`
      el.src = toUrl(path)
      el.loop = opts.loop
      el.volume = Math.min(1, Math.max(0, opts.gain))
      const done = (): void => { if (live.delete(handle)) onEnded() }
      el.onended = done
      live.set(handle, el)
      try { void Promise.resolve(el.play()).catch(done) } catch { done() }
      return handle
    },
    stop(handle) {
      const el = live.get(handle)
      if (!el) return
      live.delete(handle)
      el.onended = null
      el.pause()
    }
  }
}

// ---------- session binding (marker/replay + duck) ----------

export interface SessionBindingPorts extends LiveSessionPorts {
  /** Mixer insert API; absent in a Live-only session, where the duck plan is simply not applied. */
  mixer?: { addInsert(trackId: string, insert: DuckInsertPlan['insert']): void }
  trackIdForPad?: (padId: string) => string | null
}

/** Sinks for the live session plus a duck apply that returns false without a mixer. */
export function bindSoundboardSession(ports: SessionBindingPorts): { sinks: PadSinks; applyDuck(set: PadSet): boolean } {
  return {
    sinks: sinksForSession(ports),
    applyDuck: (set) => (ports.mixer && ports.trackIdForPad ? applyDuckPlan(duckInsertPlan(set, ports.trackIdForPad), ports.mixer) : false)
  }
}

// ---------- lights ----------

/** Sends the configured cue for an event through the adapter; failures never reach the live session. */
export async function sendLightEvent(cfg: LightsConfig, adapter: LightsAdapter, event: string, locked = false): Promise<boolean> {
  const cue = lightCueFor(cfg, event, locked)
  if (!cue) return false
  try { await adapter.send(cue); return true } catch { return false }
}
