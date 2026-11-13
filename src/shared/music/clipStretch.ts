/**
 * Clip time-stretch and pitch shift (DAW-E9), the model side. Pure and Electron-free.
 *
 * A stretched clip plays a DERIVED music source (rendered once, offline, like Reverse) and keeps in `clip.stretch`:
 *  - `base`: the ORIGINAL audio range (media + sourceStart + length) the render came from. The original is never written.
 *  - the settings: `ratio` (output length / base length), `semitones`, `quality`, optional `warp` markers.
 *  - `key`: the stretch key of the render (original source + range + settings). A source carrying the same `stretchKey` is
 *    reused instead of rendering again (the cache); any parameter change gives another key, so a new render.
 * Changing the settings of a stretched clip re-renders from `base` (never a stretch of a stretch). A trimmed or split stretched
 * clip maps its part of the derived audio back to the original range through the inverse time map first.
 * Playback and export both play the derived file, so they agree sample for sample.
 */
import type { MediaRef, MusicClip, MusicCommand, MusicSection, MusicSource, MusicTrack } from './model'
import { isFiniteNum, isMusicId, isObj, isSample } from './check'
import { MAX_RATIO, MAX_SEMITONES, MIN_RATIO, STRETCH_QUALITIES, type StretchQuality, type TimeMapPoint } from './stretchDsp'
import { isNeutralTune, tuneProblem, type PitchTune } from './pitchCorrect'

/** The tune settings when they do something (amount above 0), otherwise undefined: stored and keyed only when active. */
export const activeTune = (t: PitchTune | undefined): PitchTune | undefined => (t && !isNeutralTune(t) ? { scale: t.scale, key: t.key, amount: t.amount, speed: t.speed } : undefined)

/** Longest original range that is stretched (the work is done in memory; nothing is written in plain form for protected profiles). */
export const MAX_STRETCH_INPUT_SECONDS = 300
export const MAX_WARP_MARKERS = 64

export interface WarpMarker { src: number; dst: number }

export interface StretchSettings {
  ratio: number
  semitones: number
  quality: StretchQuality
  /** Interior markers: `src` samples into the base range sit at `dst` samples into the stretched clip. */
  warp?: WarpMarker[]
  /** Basic pitch correction (DAW-E10), applied to the original range before the stretch. Absent or amount 0: none. */
  tune?: PitchTune
}

export interface ClipStretch extends StretchSettings {
  base: { media: MediaRef; sourceStart: number; length: number }
  key: string
  [unknown: string]: unknown
}

export const NEUTRAL_STRETCH: StretchSettings = { ratio: 1, semitones: 0, quality: 'normal' }

export const isNeutral = (s: StretchSettings): boolean => s.ratio === 1 && s.semitones === 0 && !(s.warp && s.warp.length > 0) && !activeTune(s.tune)

/** Output length in samples of a base range stretched by `ratio`. */
export const stretchedLength = (baseLength: number, ratio: number): number => Math.max(1, Math.round(baseLength * ratio))

/** The full time map from the base range to the stretched clip: {0,0}, the markers, {baseLength, outputLength}. */
export function stretchMap(baseLength: number, s: StretchSettings): TimeMapPoint[] {
  return [{ src: 0, dst: 0 }, ...(s.warp ?? []).map((m) => ({ src: m.src, dst: m.dst })), { src: baseLength, dst: stretchedLength(baseLength, s.ratio) }]
}

/** Reason why the settings cannot be used on a base range of `baseLength` samples, or null. */
export function settingsProblem(s: unknown, baseLength: number): string | null {
  if (!isObj(s)) return 'stretch settings are missing'
  if (!isFiniteNum(s.ratio, MIN_RATIO, MAX_RATIO)) return `stretch must be between ${MIN_RATIO}x and ${MAX_RATIO}x`
  if (!isFiniteNum(s.semitones, -MAX_SEMITONES, MAX_SEMITONES)) return `pitch must be within ±${MAX_SEMITONES} semitones`
  if (!(STRETCH_QUALITIES as readonly unknown[]).includes(s.quality)) return 'unknown stretch quality'
  if (s.warp !== undefined) {
    if (!Array.isArray(s.warp) || s.warp.length > MAX_WARP_MARKERS) return `up to ${MAX_WARP_MARKERS} warp markers`
    if (!s.warp.every((m) => isObj(m) && isSample(m.src) && isSample(m.dst))) return 'bad warp marker'
  }
  if (s.tune !== undefined) {
    const tp = tuneProblem(s.tune)
    if (tp) return tp
  }
  const map = stretchMap(baseLength, s as unknown as StretchSettings)
  for (let i = 1; i < map.length; i++) {
    const a = map[i - 1]!
    const b = map[i]!
    if (b.src <= a.src || b.dst <= a.dst) return 'warp markers must be inside the clip and in order'
    const r = (b.dst - a.dst) / (b.src - a.src)
    if (r < MIN_RATIO - 1e-9 || r > MAX_RATIO + 1e-9) return `a warp segment would stretch outside ${MIN_RATIO}x to ${MAX_RATIO}x`
  }
  return null
}

/** Reason why a stored `clip.stretch` is invalid, or null (unknown keys are allowed and kept). */
export function clipStretchProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'stretch is not an object'
  const b = raw.base
  if (!isObj(b) || !isObj(b.media) || (b.media.kind !== 'project' && b.media.kind !== 'library' && b.media.kind !== 'music') || !isMusicId(b.media.id)) return 'stretch base media is invalid'
  if (!isSample(b.sourceStart) || !isSample(b.length) || b.length < 1) return 'stretch base range is invalid'
  if (typeof raw.key !== 'string' || !/^[0-9a-f]{16,64}$/.test(raw.key)) return 'stretch key is invalid'
  return settingsProblem(raw, b.length)
}

/** Base position (fractional) for a position in the stretched clip. */
export function inverseMap(map: readonly TimeMapPoint[], dst: number): number {
  for (let i = 1; i < map.length; i++) {
    const a = map[i - 1]!
    const b = map[i]!
    if (dst <= b.dst || i === map.length - 1) return a.src + ((dst - a.dst) * (b.src - a.src)) / (b.dst - a.dst)
  }
  return 0
}

/** 64-bit FNV-1a as 16 hex digits (pure, deterministic; names a render, not a secret). */
function fnv64(text: string): string {
  let h = 0xcbf29ce484222325n
  const prime = 0x100000001b3n
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i))
    h = (h * prime) & 0xffffffffffffffffn
  }
  return h.toString(16).padStart(16, '0')
}

/** The stretch key: original source identity (id + content hash when known) + base range + section rate + settings. */
export function stretchKey(source: { id: string; contentHash?: string } | null, base: ClipStretch['base'], sampleRate: number, s: StretchSettings): string {
  const warp = (s.warp ?? []).map((m) => `${m.src}:${m.dst}`).join(',')
  const t = activeTune(s.tune)
  // Settings without pitch correction keep the exact key they had before DAW-E10 (existing renders stay cached).
  const tune = t ? [`tune:${t.scale}`, t.key, t.amount, t.speed] : []
  return fnv64(['e9v1', base.media.kind, base.media.id, source?.contentHash ?? '', base.sourceStart, base.length, sampleRate, s.ratio, s.semitones, s.quality, warp, ...tune].join('|'))
}

/** A source made earlier for exactly this key (the render cache), if the project still has it. */
export function cachedStretch(section: MusicSection, key: string): MusicSource | undefined {
  return (section.sources ?? []).find((src) => src.stretchKey === key)
}

/** The original range a clip plays: its `stretch.base` part (inverse-mapped) when stretched, otherwise the clip itself. */
export function baseOf(clip: MusicClip): ClipStretch['base'] {
  const st = clip.stretch as ClipStretch | undefined
  if (!st || clipStretchProblem(st)) return { media: { kind: clip.media.kind, id: clip.media.id }, sourceStart: clip.sourceStart, length: clip.length }
  const map = stretchMap(st.base.length, st)
  const a = Math.max(0, Math.round(inverseMap(map, clip.sourceStart)))
  const b = Math.min(st.base.length, Math.round(inverseMap(map, clip.sourceStart + clip.length)))
  return { media: { kind: st.base.media.kind, id: st.base.media.id }, sourceStart: st.base.sourceStart + a, length: Math.max(1, b - a) }
}

/** Current settings of a clip (neutral when it is not stretched). */
export function settingsOf(clip: MusicClip): StretchSettings {
  const st = clip.stretch as ClipStretch | undefined
  if (!st || clipStretchProblem(st)) return { ...NEUTRAL_STRETCH }
  const tune = activeTune(st.tune)
  return { ratio: st.ratio, semitones: st.semitones, quality: st.quality, ...(st.warp ? { warp: st.warp.map((m) => ({ ...m })) } : {}), ...(tune ? { tune } : {}) }
}

// ---- warp markers (DAW-E9b) ---------------------------------------------------------------------------------------------

export type WarpEdit = { ok: true; warp: WarpMarker[] } | { ok: false; reason: string }

const sentence = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1) + '.'

function checked(s: StretchSettings, baseLength: number, warp: WarpMarker[]): WarpEdit {
  const bad = settingsProblem({ ...s, warp }, baseLength)
  return bad ? { ok: false, reason: sentence(bad) } : { ok: true, warp }
}

/**
 * Whether markers can be placed on this clip: it must be stretched and play its WHOLE stretched render (markers are stored
 * against `stretch.base`; a trimmed or split part would re-base on the next Apply and the markers would no longer match).
 */
export function warpEditableProblem(clip: MusicClip): string | null {
  const st = clip.stretch as ClipStretch | undefined
  if (!st || clipStretchProblem(st)) return 'Apply a stretch first, then add warp markers.'
  if (clip.sourceStart !== 0 || clip.length !== stretchedLength(st.base.length, st.ratio)) return 'Warp markers need the whole stretched clip (this part was trimmed or split).'
  return null
}

/**
 * A new marker at `dst` samples into the stretched clip. It is placed where that moment of the base audio plays now (so nothing
 * moves until its target is changed); the list stays sorted.
 */
export function addWarpMarker(s: StretchSettings, baseLength: number, dst: number): WarpEdit {
  const warp = s.warp ?? []
  if (warp.length >= MAX_WARP_MARKERS) return { ok: false, reason: `Up to ${MAX_WARP_MARKERS} warp markers.` }
  const end = stretchedLength(baseLength, s.ratio)
  const d = Math.round(dst)
  if (!(d > 0 && d < end)) return { ok: false, reason: 'Move the playhead inside the stretched clip to add a marker.' }
  const src = Math.round(inverseMap(stretchMap(baseLength, s), d))
  if (warp.some((m) => m.src === src || m.dst === d)) return { ok: false, reason: 'There is already a marker here.' }
  const next = [...warp.map((m) => ({ ...m })), { src, dst: d }].sort((a, b) => a.src - b.src)
  return checked(s, baseLength, next)
}

/** Marker `index` moved so its base moment plays at `dst` samples into the stretched clip. */
export function setWarpTarget(s: StretchSettings, baseLength: number, index: number, dst: number): WarpEdit {
  const warp = s.warp ?? []
  if (!Number.isInteger(index) || index < 0 || index >= warp.length) return { ok: false, reason: 'No such warp marker.' }
  if (!Number.isFinite(dst)) return { ok: false, reason: 'Enter a time in seconds.' }
  return checked(s, baseLength, warp.map((m, i) => (i === index ? { src: m.src, dst: Math.round(dst) } : { ...m })))
}

/** The list without marker `index`. */
export function removeWarpMarker(s: StretchSettings, index: number): WarpMarker[] {
  return (s.warp ?? []).filter((_, i) => i !== index).map((m) => ({ ...m }))
}

export interface StretchPlan {
  op: 'stretch'
  clipId: string
  trackId: string
  /** What to render: the base range on one neutral track at sample 0 (empty when `reset` or `cached`). */
  renderSection: MusicSection
  startSample: number
  lengthSamples: number
  name: string
  stretch: ClipStretch
  outputLength: number
  /** Settings are neutral: the clip goes back to its original audio, nothing is rendered. */
  reset: boolean
  /** A source already rendered for this key: applied without rendering. */
  cached?: MusicSource
}

export type StretchPlanResult = { ok: true; plan: StretchPlan } | { ok: false; reason: string }

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason })

export function planStretch(section: MusicSection, clipId: string, settings: StretchSettings): StretchPlanResult {
  let track: MusicTrack | undefined
  let clip: MusicClip | undefined
  for (const t of section.tracks) {
    const c = (t.clips ?? []).find((x) => x.id === clipId)
    if (c) { track = t; clip = c; break }
  }
  if (!track || !clip) return fail('Select a clip first.')
  if (track.type !== 'audio') return fail('Only clips on audio tracks can be stretched.')
  const base = baseOf(clip)
  const sources = section.sources ?? []
  const original = base.media.kind === 'music' ? sources.find((s) => s.id === base.media.id) : undefined
  if (base.media.kind === 'music' && !original) return fail('The clip uses audio that is not in the project.')
  // An invalid tune is passed on as given so settingsProblem refuses it; a valid inactive one is dropped.
  const tuneField = settings.tune !== undefined && tuneProblem(settings.tune) ? settings.tune : activeTune(settings.tune)
  const s: StretchSettings = { ratio: settings.ratio, semitones: settings.semitones, quality: settings.quality, ...(settings.warp && settings.warp.length > 0 ? { warp: settings.warp.map((m) => ({ src: m.src, dst: m.dst })) } : {}), ...(tuneField ? { tune: tuneField } : {}) }
  const bad = settingsProblem(s, base.length)
  if (bad) return fail(bad.charAt(0).toUpperCase() + bad.slice(1) + '.')
  if (base.length > MAX_STRETCH_INPUT_SECONDS * section.sampleRate) return fail(`Clips longer than ${MAX_STRETCH_INPUT_SECONDS / 60} minutes cannot be stretched. Split the clip first.`)
  const key = stretchKey(original ?? null, base, section.sampleRate, s)
  const stretch: ClipStretch = { ...s, base, key }
  const outputLength = stretchedLength(base.length, s.ratio)
  const reset = isNeutral(s)
  const plain: MusicClip = { id: clip.id, media: base.media, sourceStart: base.sourceStart, length: base.length, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }
  const rt: MusicTrack = { id: track.id, type: 'audio', name: track.name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [plain] }
  const { loop: _l, punch: _p, takes: _t, takeLanes: _tl, comps: _c, ...rest } = section
  const renderSection: MusicSection = { ...rest, tracks: [rt], master: { gainDb: 0 }, markers: [] }
  const cached = reset ? undefined : cachedStretch(section, key)
  const label = original?.name ?? clip.id
  return { ok: true, plan: { op: 'stretch', clipId: clip.id, trackId: track.id, renderSection, startSample: 0, lengthSamples: base.length, name: `Stretched ${label}`.slice(0, 200), stretch, outputLength, reset, ...(cached ? { cached } : {}) } }
}

/**
 * The ONE command (one undo step) once the stretched audio exists (`made`), a cached source is reused, or the stretch is reset.
 * The clip keeps its id, start, gain and anchor; fades and gain envelope are scaled to the new length.
 */
export function stretchCommand(plan: StretchPlan, made?: MusicSource): MusicCommand | { reason: string } {
  if (plan.reset) {
    const b = plan.stretch.base
    return { op: 'setClipStretch', id: plan.clipId, media: b.media, sourceStart: b.sourceStart, length: b.length, stretch: null }
  }
  const src = made ?? plan.cached
  if (!src) return { reason: 'The stretched audio was not made.' }
  const source: MusicSource = { ...src, stretchKey: plan.stretch.key }
  return { op: 'setClipStretch', id: plan.clipId, media: { kind: 'music', id: source.id }, sourceStart: 0, length: plan.outputLength, stretch: plan.stretch, ...(made ? { source } : {}) }
}

/** Fades and envelope of a clip whose length changes from `from` to `to` samples (proportional, still valid). */
export function scaleClipShape(clip: MusicClip, to: number): Pick<MusicClip, 'fadeIn' | 'fadeOut'> & { gainEnv?: Array<{ at: number; db: number }> } {
  const from = clip.length
  const f = to / from
  const fadeIn = Math.min(to, Math.round(clip.fadeIn * f))
  const fadeOut = Math.min(to - fadeIn, Math.round(clip.fadeOut * f))
  const raw = clip.gainEnv as unknown
  const readable = Array.isArray(raw) && raw.every((p) => isObj(p) && isSample(p.at))
  // A hand-edited (unreadable) envelope is kept untouched rather than dropped (same rule as trim).
  const env = readable ? (raw as Array<{ at: number; db: number }>).map((p) => ({ at: Math.min(to, Math.round(p.at * f)), db: p.db })) : raw
  return { fadeIn, fadeOut, ...(env !== undefined ? { gainEnv: env as Array<{ at: number; db: number }> } : {}) }
}
