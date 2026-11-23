/**
 * Live soundboard + macro pads + creator lights (LP-soundboard-pads). Pure: no I/O, no Electron, no audio
 * thread. Dark behind `liveStudio`.
 *
 * - Soundboard: pads bound to a user-chosen file path (no bundled audio, so no licence rows). Playback itself is
 *   done by the existing audio path; this module only decides WHAT to start/stop.
 * - Music bed: an optional pad that loops; "duck under voice" is a DESCRIPTOR for the mixer's existing compressor
 *   sidechain key routing (R12b-strip-sidechain-routing). There is deliberately no second duck stack here.
 * - Macro pads: a generic trigger (hotkey / MIDI note / HID usage) -> one of five actions. Imports are plain data
 *   and are validated; nothing in them can run code.
 * - Lights: opt-in LOCAL cues (colour per scene/event). The adapter is a stub interface; no vendor SDK, no cloud.
 */

export const PAD_ACTIONS = ['scene', 'mute', 'marker', 'replay', 'soundboard'] as const
export type PadAction = (typeof PAD_ACTIONS)[number]

export const PAD_SOURCES = ['hotkey', 'midi', 'hid'] as const
export type PadSource = (typeof PAD_SOURCES)[number]

export const SOUNDBOARD_MAX_PADS = 32
export const PAD_DEBOUNCE_MS = 120
const MAX_LABEL = 40
const AUDIO_EXT = /\.(wav|mp3|flac|ogg|m4a|aac)$/i

export interface SoundPad {
  id: string
  label: string
  /** User file. Never an URL; checked against the allowed audio extensions. */
  path: string
  loop: boolean
  /** 0..1 */
  gain: number
  /** A looping music bed that ducks under the voice (descriptor only). */
  bed?: boolean
}

export interface DuckRequest {
  /** The voice track/source id that keys the existing sidechain compressor. */
  keyTrackId: string
  /** The pad (bed) whose track gets the keyed compressor. */
  padId: string
}

export interface MacroPad {
  id: string
  source: PadSource
  /** hotkey accelerator, MIDI "ch:note", or HID "vendor:product:usage". */
  trigger: string
  action: PadAction
  /** scene id / source id / marker label / sound pad id. Unused for replay. */
  target: string
}

export interface PadSet {
  sounds: SoundPad[]
  macros: MacroPad[]
  duck?: DuckRequest
}

export const emptyPadSet = (): PadSet => ({ sounds: [], macros: [] })

const text = (v: unknown, max = MAX_LABEL): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').trim().slice(0, max) : ''

/** Local file path with an audio extension. URLs, UNC shares and traversal are refused. */
export function validSoundPath(p: unknown): boolean {
  if (typeof p !== 'string' || p.length === 0 || p.length > 260) return false
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(p) || p.startsWith('\\\\') || p.startsWith('//')) return false
  if (p.split(/[\\/]/).includes('..')) return false
  return AUDIO_EXT.test(p)
}

/** Normalised trigger text, so "Ctrl+1" and "ctrl + 1" collide as duplicates. */
export function normalizeTrigger(source: PadSource, trigger: string): string {
  const t = text(trigger, 60).toLowerCase().replace(/\s+/g, '')
  return `${source}:${t}`
}

export interface PadValidation {
  set: PadSet
  errors: string[]
}

/** Validate an untrusted pad set (import or stored). Drops bad entries; never throws; unknown fields are ignored. */
export function validatePadSet(raw: unknown): PadValidation {
  const errors: string[] = []
  const out = emptyPadSet()
  if (!raw || typeof raw !== 'object') return { set: out, errors: ['Not a pad set.'] }
  const r = raw as Record<string, unknown>
  const ids = new Set<string>()

  for (const s of Array.isArray(r.sounds) ? r.sounds : []) {
    const o = (s ?? {}) as Record<string, unknown>
    const id = text(o.id, 24)
    if (!id || ids.has(id)) { errors.push(`Pad "${id || '?'}" has a missing or duplicate id.`); continue }
    if (out.sounds.length >= SOUNDBOARD_MAX_PADS) { errors.push('Too many pads; extra pads were dropped.'); break }
    if (!validSoundPath(o.path)) { errors.push(`Pad "${id}" needs a local audio file.`); continue }
    ids.add(id)
    const gain = typeof o.gain === 'number' && Number.isFinite(o.gain) ? Math.max(0, Math.min(1, o.gain)) : 1
    out.sounds.push({ id, label: text(o.label) || id, path: o.path as string, loop: o.loop === true, gain, ...(o.bed === true ? { bed: true } : {}) })
  }

  const seen = new Map<string, string>()
  for (const m of Array.isArray(r.macros) ? r.macros : []) {
    const o = (m ?? {}) as Record<string, unknown>
    const id = text(o.id, 24)
    const source = o.source as PadSource
    const action = o.action as PadAction
    if (!id || ids.has(id)) { errors.push(`Macro "${id || '?'}" has a missing or duplicate id.`); continue }
    if (!PAD_SOURCES.includes(source) || !PAD_ACTIONS.includes(action)) { errors.push(`Macro "${id}" has an unknown source or action.`); continue }
    const trigger = text(o.trigger, 60)
    if (!trigger) { errors.push(`Macro "${id}" has no trigger.`); continue }
    const key = normalizeTrigger(source, trigger)
    if (seen.has(key)) { errors.push(`Macro "${id}" uses the same trigger as "${seen.get(key)}"; it was dropped.`); continue }
    seen.set(key, id)
    ids.add(id)
    out.macros.push({ id, source, trigger, action, target: text(o.target, 60) })
  }

  const d = r.duck as Record<string, unknown> | undefined
  if (d && typeof d === 'object') {
    const padId = text(d.padId, 24)
    const keyTrackId = text(d.keyTrackId, 40)
    const bed = out.sounds.find((p) => p.id === padId)
    if (bed && keyTrackId) out.duck = { keyTrackId, padId }
    else errors.push('Duck setting needs an existing pad and a voice track.')
  }
  return { set: out, errors }
}

/** Macros whose action targets something that no longer exists (scene deleted, pad removed). */
export function danglingMacros(set: PadSet, sceneIds: string[], sourceIds: string[]): MacroPad[] {
  return set.macros.filter((m) => {
    if (m.action === 'scene') return !sceneIds.includes(m.target)
    if (m.action === 'mute') return !sourceIds.includes(m.target)
    if (m.action === 'soundboard') return !set.sounds.some((p) => p.id === m.target)
    return false
  })
}

// ---------- runtime: trigger -> effect ----------

export interface PadEvent {
  source: PadSource
  trigger: string
  /** ms timestamp from the caller (tests pass synthetic time). */
  at: number
  /** false = key/note release (ignored). */
  down?: boolean
}

export interface PadRuntime {
  lastFire: Record<string, number>
  playing: string[]
  /** An input device went away; held state is cleared on reconnect. */
  connected: Partial<Record<PadSource, boolean>>
}

export const initialPadRuntime = (): PadRuntime => ({ lastFire: {}, playing: [], connected: {} })

export type PadEffect =
  | { type: 'scene'; sceneId: string }
  | { type: 'mute'; sourceId: string }
  | { type: 'marker'; label: string }
  | { type: 'replay' }
  | { type: 'sound-start'; pad: SoundPad }
  | { type: 'sound-stop'; padId: string }

export interface PadContext {
  /** The app window has operator focus, or the trigger is global (MIDI/HID are always global). */
  focused: boolean
  locked: boolean
  /** The live session is armed for these actions (never fire against a stopped session). */
  armed: boolean
}

export interface PadResult {
  runtime: PadRuntime
  effect: PadEffect | null
  /** Why nothing happened (debounced, locked, no binding...). Null when it fired. */
  ignored: string | null
}

/** Resolve one trigger event. Pure; the caller applies the effect and keeps the runtime. */
export function handlePadEvent(set: PadSet, rt: PadRuntime, ev: PadEvent, ctx: PadContext): PadResult {
  const none = (why: string, next = rt): PadResult => ({ runtime: next, effect: null, ignored: why })
  if (ev.down === false) return none('release')
  if (ctx.locked) return none('Locked: pads are off until you unlock.')
  if (ev.source === 'hotkey' && !ctx.focused) return none('Hotkeys only work while the app has focus.')
  if (!ctx.armed) return none('Live is not running.')

  const key = normalizeTrigger(ev.source, ev.trigger)
  const macro = set.macros.find((m) => normalizeTrigger(m.source, m.trigger) === key)
  if (!macro) return none('No pad bound to that trigger.')

  const last = rt.lastFire[key]
  if (last !== undefined && ev.at - last >= 0 && ev.at - last < PAD_DEBOUNCE_MS) return none('Debounced.')
  const next: PadRuntime = { ...rt, lastFire: { ...rt.lastFire, [key]: ev.at } }

  switch (macro.action) {
    case 'scene': return { runtime: next, effect: { type: 'scene', sceneId: macro.target }, ignored: null }
    case 'mute': return { runtime: next, effect: { type: 'mute', sourceId: macro.target }, ignored: null }
    case 'marker': return { runtime: next, effect: { type: 'marker', label: macro.target || 'Marker' }, ignored: null }
    case 'replay': return { runtime: next, effect: { type: 'replay' }, ignored: null }
    case 'soundboard': {
      const pad = set.sounds.find((p) => p.id === macro.target)
      if (!pad) return none('That sound pad is gone.', next)
      // Pressing a playing pad again stops it (loops and beds especially).
      if (next.playing.includes(pad.id)) {
        return { runtime: { ...next, playing: next.playing.filter((id) => id !== pad.id) }, effect: { type: 'sound-stop', padId: pad.id }, ignored: null }
      }
      return { runtime: { ...next, playing: [...next.playing, pad.id] }, effect: { type: 'sound-start', pad }, ignored: null }
    }
  }
}

/** A one-shot pad finished by itself. */
export function padEnded(rt: PadRuntime, padId: string): PadRuntime {
  return { ...rt, playing: rt.playing.filter((id) => id !== padId) }
}

/** Device disconnect/reconnect. Disconnect keeps nothing held; reconnect resets the debounce so the first press works. */
export function setDeviceConnected(rt: PadRuntime, source: PadSource, connected: boolean): PadRuntime {
  const lastFire = connected ? Object.fromEntries(Object.entries(rt.lastFire).filter(([k]) => !k.startsWith(`${source}:`))) : rt.lastFire
  return { ...rt, lastFire, connected: { ...rt.connected, [source]: connected } }
}

/** Stop everything (Stop live, curtain, lock). Returns the stop effects. */
export function stopAllSounds(rt: PadRuntime): { runtime: PadRuntime; effects: PadEffect[] } {
  return { runtime: { ...rt, playing: [] }, effects: rt.playing.map((padId) => ({ type: 'sound-stop' as const, padId })) }
}

// ---------- lights (opt-in, local) ----------

export interface LightCue {
  /** 'scene:<id>' | 'live:start' | 'live:stop' | 'marker' | 'mute'. */
  on: string
  /** #rrggbb */
  color: string
  /** 0..1 */
  brightness: number
}

export interface LightsConfig {
  enabled: boolean
  cues: LightCue[]
}

export const defaultLights = (): LightsConfig => ({ enabled: false, cues: [] })

const HEX = /^#[0-9a-f]{6}$/i

export function validateLights(raw: unknown): { config: LightsConfig; errors: string[] } {
  const errors: string[] = []
  const cfg = defaultLights()
  if (!raw || typeof raw !== 'object') return { config: cfg, errors }
  const r = raw as Record<string, unknown>
  cfg.enabled = r.enabled === true
  const seen = new Set<string>()
  for (const c of Array.isArray(r.cues) ? r.cues : []) {
    const o = (c ?? {}) as Record<string, unknown>
    const on = text(o.on, 60)
    if (!/^(scene:.+|live:start|live:stop|marker|mute)$/.test(on)) { errors.push(`Light cue "${on || '?'}" is not a known event.`); continue }
    if (typeof o.color !== 'string' || !HEX.test(o.color)) { errors.push(`Light cue "${on}" needs a #rrggbb colour.`); continue }
    if (seen.has(on)) { errors.push(`Light cue "${on}" is listed twice; the second was dropped.`); continue }
    seen.add(on)
    const b = typeof o.brightness === 'number' && Number.isFinite(o.brightness) ? Math.max(0, Math.min(1, o.brightness)) : 1
    cfg.cues.push({ on, color: o.color.toLowerCase(), brightness: b })
  }
  return { config: cfg, errors }
}

/** The cue to send for an event, or null (lights off, no cue, locked). */
export function lightCueFor(cfg: LightsConfig, event: string, locked = false): LightCue | null {
  if (!cfg.enabled || locked) return null
  return cfg.cues.find((c) => c.on === event) ?? null
}

/**
 * The local adapter contract. The real implementation lives in main and needs OWNER-PRESENT hardware to test;
 * until then only this stub exists. An adapter must never change device settings (colour/brightness only), never
 * touch the network beyond the user's own LAN device, and never run on the audio thread.
 */
export interface LightsAdapter {
  readonly name: string
  send(cue: LightCue): Promise<void>
}

export const noLightsAdapter: LightsAdapter = { name: 'none', send: async () => {} }
