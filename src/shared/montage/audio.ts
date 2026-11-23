import { CUT, DEFAULT_AUDIO_MIX, type AudioMix, type AudioTrack, type Eq, type EqBand, type MediaItem, type Project } from '../types'
import { activeBands, eqOutputDb } from './eq'
import type { Arrangement, ClipInstance, MusicClip } from './model'
import { clipFrames, outputDuration, sceneFrames, sourcePanel } from './resolve'
import { placeLayers } from './layers'
import { laneJoins, NO_JOINS, sceneJoins, trimsOf, type Joins } from './transitions'
import { bgCoversScene, bgJoins, bgRuleOf, type BgItem } from './background'
import { clipAudible, clipSpeed } from './speed'
import { effectiveJL, JL_EPS } from './jl'
import { sampleKeys, shiftKeyframes, type Keyframe, type KeyframeMap } from './keyframes'
import { BARS_TONE_DB, BARS_TONE_HZ, countdownBeepsInWindow, effectiveGenerator, generatorHasTone } from './generators'
import { cleanClipGate, type ClipGate } from './clipLoudness'
import { backgroundSoundOn } from './backgroundSound'

/**
 * The sound of a montage as a list of events: pieces of music and of the videos' own sound, each
 * placed at an output time with a gain and fades. The preview plays these through Web Audio and
 * the export mixes the same list with FFmpeg, so both use the same numbers.
 */

/** Below this a gain is silence. */
const SILENT_DB = -60

/** Bands of two EQs in order (inner first), or undefined when neither changes anything. */
function chainEq(inner: Eq | null | undefined, outer: Eq | null | undefined): EqBand[] | undefined {
  const bands = [...activeBands(inner), ...activeBands(outer)]
  return bands.length ? bands : undefined
}

export const dbToGain = (db: number): number => (db <= SILENT_DB ? 0 : Math.pow(10, db / 20))
export const gainToDb = (g: number): number => (g > 0 ? 20 * Math.log10(g) : -Infinity)

export function audioMix(s: { audioMix?: Partial<AudioMix> | null }): AudioMix {
  return { ...DEFAULT_AUDIO_MIX, ...(s.audioMix ?? {}) }
}

/** Loudness targets offered for normalization (integrated LUFS). */
export const LOUDNESS_TARGETS = [
  { lufs: -14, label: '-14 LUFS (streaming sites)' },
  { lufs: -16, label: '-16 LUFS (podcasts, mobile)' },
  { lufs: -23, label: '-23 LUFS (broadcast)' }
]

export interface Loudness {
  /** What was measured (see `loudnessKey`). */
  key: string
  /** Integrated loudness of the mix after the master EQ, before any gain; null when silent. */
  lufs: number | null
}

// Defined in clipLoudness.ts (a leaf) so clipLoudness does not import audio.ts; re-exported for existing callers.
export { MAX_NORMALIZE_BOOST, normalizeGain } from './clipLoudness'

/** 53-bit string hash (cyrb53). */
function hash(s: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/**
 * What a loudness measurement depends on: every event, the master EQ and the length (not the master
 * gain or limiter, which come after normalization). The preview only uses a measurement whose key matches.
 */
export function loudnessKey(events: AudioEvent[], mix: AudioMix, duration: number): string {
  const ev = events.map((e) => [
    e.synth ? `synth:${e.synth.hz}:${e.synth.levelDb}` : e.path,
    e.at,
    e.in,
    e.duration,
    e.loop,
    e.gain,
    e.fades,
    e.eq ?? null,
    e.gate ?? null,
    ...(e.kfDb ? [e.kfDb] : []),
    ...(e.rate ? [e.rate] : [])
  ])
  return hash(JSON.stringify([ev, activeBands(mix.eq), Math.round(duration * 1000)]))
}

/** A linear fade (FFmpeg `afade`'s default curve): `in` rises from silence, `out` falls to it. Seconds from the event start. */
export interface Fade {
  type: 'in' | 'out'
  start: number
  length: number
  /** R14 Fit to length: 'qsin' = equal power, sin(x·π/2) rising (FFmpeg `curve=qsin`); absent = linear. */
  curve?: 'qsin'
}

export interface AudioEvent {
  /** 'music', or `panel:<index>` for a panel's video sound. */
  channel: string
  /** Stable while the arrangement doesn't change (the preview keeps players by it). */
  key: string
  /**
   * Media file path, or empty when `synth` is set (CE-generators tone via lavfi / WAV blob).
   */
  path: string
  /**
   * Built-in sine (CE-generators): export uses lavfi `sine`; preview builds a WAV blob.
   * Never the RT audio engine. Absent = normal file event.
   */
  synth?: { hz: number; levelDb: number }
  /** Output seconds. */
  at: number
  /** Seconds into the source. */
  in: number
  duration: number
  /** The source's length when it loops (a clip longer than its video), else null. */
  loop: number | null
  /** Linear gain from the clip, its panel or track and its group (EQ output gains included); the master comes after. */
  gain: number
  fades: Fade[]
  /** EQ bands in order (the clip's, then its panel's or track's), applied before the gain and fades. */
  eq?: EqBand[]
  /** Volume keyframes in dB, times from this event's start, added to `gain` (K1). Unset: not animated. */
  kfDb?: Keyframe[]
  /** Source seconds played per output second (clip speed, K4; pitch kept). Unset: 1. `in` is the source start; the event uses `duration × rate` of source. */
  rate?: number
  /**
   * Optional clip noise gate (CE-clip-normalize): applied after atrim / before EQ in export and
   * preview. Absent = no gate. Same cleaned params on both paths.
   */
  gate?: ClipGate
}

/** The linear gain of an event's volume keyframes at `local` seconds from its start (1 when not animated). Same curve as the export's `volumeEnvelopeFilter`. */
export const eventKfGain = (e: Pick<AudioEvent, 'kfDb'>, local: number): number => (e.kfDb?.length ? Math.pow(10, sampleKeys(e.kfDb, local, 0) / 20) : 1)

/** The volume keys of an item starting `shift` seconds before its event does (undefined when none). */
function volumeKeys(kf: KeyframeMap | undefined, shift: number): Keyframe[] | undefined {
  if (!kf?.volume?.length) return undefined
  const moved = shift ? shiftKeyframes({ volume: kf.volume }, shift) : { volume: kf.volume }
  return moved?.volume
}

export function fadeGain(fades: Fade[], t: number): number {
  let g = 1
  for (const f of fades) {
    const x = f.length > 0 ? (t - f.start) / f.length : t >= f.start ? 1 : 0
    const ramp = Math.max(0, Math.min(1, x))
    const r = f.type === 'in' ? ramp : 1 - ramp
    g *= f.curve === 'qsin' ? Math.sin((r * Math.PI) / 2) : r
  }
  return g
}

const afNum = (n: number): string => n.toFixed(6)

/**
 * The export's FFmpeg filter for one fade (same law as `fadeGain`), including fades that started before the event
 * (`silence`/`unity` hold the gain reached so far). R14: equal-power fades use afade's quarter-sine curve,
 * sin(x·π/2). Music events, the only ones with that curve, always start their fades inside the event, so the
 * partial-fade branches keep the linear law they were made for.
 */
export function fadeFilter(f: Fade, duration: number): string | null {
  if (f.start >= duration) return null
  const curve = f.curve === 'qsin' ? ':curve=qsin' : ''
  if (f.type === 'in') {
    if (f.start >= 0) return `afade=t=in:st=${afNum(f.start)}:d=${afNum(f.length)}${curve}`
    const g0 = -f.start / f.length
    if (g0 >= 1) return null
    return `afade=t=in:st=0:d=${afNum(f.length + f.start)}:silence=${afNum(g0)}`
  }
  if (f.start >= 0) return `afade=t=out:st=${afNum(f.start)}:d=${afNum(f.length)}${curve}`
  const g0 = 1 - -f.start / f.length
  if (g0 <= 0) return 'volume=0'
  return `afade=t=out:st=0:d=${afNum(f.length + f.start)}:unity=${afNum(g0)}`
}

/** Where each music clip starts, and the crossfade into it (seconds). */
export function musicTimeline(clips: MusicClip[], autoCrossfade: number): { start: number; crossfade: number }[] {
  const out: { start: number; crossfade: number }[] = []
  let at = 0
  clips.forEach((c, i) => {
    if (i === 0) {
      out.push({ start: 0, crossfade: 0 })
      at = c.duration
      return
    }
    const prev = clips[i - 1]
    const want = c.crossfade ?? autoCrossfade
    const x = Math.max(0, Math.min(want || 0, prev.duration / 2, c.duration / 2))
    const start = at - x
    out.push({ start, crossfade: x })
    at = start + c.duration
  })
  return out
}

/** The music as listed: tracks back to back, repeated while `loop` is on and the video is longer. */
export function defaultMusic(tracks: AudioTrack[], loop: boolean, duration: number, autoCrossfade: number): MusicClip[] {
  const list = tracks.filter((t) => t.duration > 0)
  const clips: MusicClip[] = []
  if (!list.length) return clips
  const add = (): void => {
    for (const t of list) clips.push({ id: `m${clips.length}`, sourceId: t.id, in: 0, duration: t.duration })
  }
  add()
  const end = (): number => {
    const tl = musicTimeline(clips, autoCrossfade)
    const last = tl[tl.length - 1]
    return last.start + clips[clips.length - 1].duration
  }
  while (loop && end() < duration && clips.length < 10000) add()
  return clips
}

/** The music track's clips: the edited ones, or the tracks as listed. */
export function musicClips(project: Pick<Project, 'audio' | 'render'>, a: Arrangement): MusicClip[] {
  if (a.music) return syncMusic(a.music, project.audio)
  return defaultMusic(project.audio, project.render.loopAudio, a.duration, audioMix(project.render).autoCrossfade)
}

// ---------- Music edits (pure: each returns a new clip list) ----------

/** Shortest piece of music an edit leaves. */
export const MIN_MUSIC = 0.1

function newMusicId(clips: MusicClip[]): string {
  let n = clips.length
  while (clips.some((c) => c.id === `m${n}`)) n++
  return `m${n}`
}

/** Adds a piece of a track (`in`, `duration` of its source) at the end of the music. */
export function appendMusicRange(clips: MusicClip[], sourceId: string, inPoint: number, duration: number): MusicClip[] {
  return [...clips, { id: newMusicId(clips), sourceId, in: inPoint, duration }]
}

/** Splits the clip playing at output time `t`. */
export function splitMusic(clips: MusicClip[], autoCrossfade: number, t: number): MusicClip[] | null {
  const tl = musicTimeline(clips, autoCrossfade)
  for (let i = clips.length - 1; i >= 0; i--) {
    const local = t - tl[i].start
    const c = clips[i]
    if (local < 0 || local >= c.duration) continue
    if (local < MIN_MUSIC || c.duration - local < MIN_MUSIC) return null
    const left: MusicClip = { ...c, duration: local }
    delete left.fadeOut
    // The right half follows on without a crossfade, so nothing moves.
    const right: MusicClip = { ...c, id: newMusicId(clips), in: c.in + local, duration: c.duration - local, crossfade: 0 }
    delete right.fadeIn
    return [...clips.slice(0, i), left, right, ...clips.slice(i + 1)]
  }
  return null
}

/** Moves a clip's start or end by `delta` seconds of its track (later clips follow). */
export function trimMusic(clips: MusicClip[], id: string, edge: 'start' | 'end', delta: number, trackDuration: number): MusicClip[] {
  return clips.map((c) => {
    if (c.id !== id) return c
    if (edge === 'start') {
      const nextIn = Math.max(0, Math.min(c.in + c.duration - MIN_MUSIC, c.in + delta))
      return { ...c, in: nextIn, duration: c.duration - (nextIn - c.in) }
    }
    return { ...c, duration: Math.max(MIN_MUSIC, Math.min(trackDuration - c.in, c.duration + delta)) }
  })
}

export function removeMusic(clips: MusicClip[], id: string): MusicClip[] {
  return clips.filter((c) => c.id !== id)
}

export function setMusicFields(clips: MusicClip[], id: string, patch: Partial<Omit<MusicClip, 'id' | 'sourceId'>>): MusicClip[] {
  return clips.map((c) => {
    if (c.id !== id) return c
    const next: MusicClip = { ...c, ...patch }
    for (const k of Object.keys(patch) as (keyof MusicClip)[]) if (patch[k as keyof typeof patch] === undefined) delete next[k]
    return next
  })
}

/** Keeps edited music in step with the track list: removed tracks go, new ones are added at the end. */
export function syncMusic(clips: MusicClip[], tracks: AudioTrack[]): MusicClip[] {
  const ids = new Set(tracks.map((t) => t.id))
  // Sync-lock silence spacers have no track; keep them so peer shifts survive regenerate/sync.
  const kept = clips.filter((c) => c.spacer === true || c.sourceId === '' || ids.has(c.sourceId))
  // a track stacked as an alternate take on a piece counts as used (else cycling would add it back as a new piece)
  const used = new Set(
    kept.flatMap((c) => (c.spacer || !c.sourceId ? [] : [c.sourceId, ...(c.alts ?? []).map((a) => a.sourceId)]))
  )
  let n = 0
  const id = (): string => {
    while (kept.some((c) => c.id === `m${n}`)) n++
    return `m${n++}`
  }
  for (const t of tracks) if (!used.has(t.id) && t.duration > 0) kept.push({ id: id(), sourceId: t.id, in: 0, duration: t.duration })
  return kept.length === clips.length && kept.every((c, i) => c === clips[i]) ? clips : kept
}

/** True when the sound is exactly what older versions made: the tracks back to back at full level, no video sound. */
export function isLegacyMix(project: Pick<Project, 'audio' | 'render' | 'panels'>, a: Arrangement): boolean {
  const m = audioMix(project.render)
  return (
    !a.music &&
    m.panelsMute &&
    !m.musicMute &&
    !m.musicSolo &&
    m.musicGain === 0 &&
    m.master === 0 &&
    !m.limiter &&
    !m.eq &&
    !m.normalize &&
    !(m.autoCrossfade > 0) &&
    project.audio.every((t) => !t.gain && !t.mute && !t.eq) &&
    !a.layers?.some((l) => l.sound && !l.hidden) &&
    // (Background sound or its solo needs the full mix.)
    !backgroundSoundOn(project.render, a)
  )
}

/** Seconds [a, b) minus the intervals already taken (sorted, non-overlapping). */
function subtract(taken: [number, number][], a: number, b: number): [number, number][] {
  const out: [number, number][] = []
  let from = a
  for (const [x, y] of taken) {
    if (y <= from) continue
    if (x >= b) break
    if (x > from) out.push([from, Math.min(x, b)])
    from = Math.max(from, y)
    if (from >= b) break
  }
  if (from < b) out.push([from, b])
  return out.filter(([x, y]) => y - x > 1e-4)
}

/** Join/scene-edge fades of a clip event (behaviour-preserving extraction). */
function joinFades(o: { head: number; tail: number; w0: number; f0: number; frames: number; offF: number; F: number; st: { head: number; tail: number }; sf1: number; at: number }): Fade[] {
  const { head, tail, w0, f0, frames, offF, F, st, sf1, at } = o
  const fades: Fade[] = []
  if (head > 0 && w0 === f0) fades.push({ type: 'in', start: 0, length: head / F })
  if (tail > 0) fades.push({ type: 'out', start: (f0 + frames - tail - w0) / F, length: tail / F })
  if (st.head > 0 && w0 === offF) fades.push({ type: 'in', start: 0, length: st.head / F })
  if (st.tail > 0) fades.push({ type: 'out', start: (sf1 - st.tail) / F - at, length: st.tail / F })
  return fades
}

/** Shared-once: push only the parts of an event not already sounding (behaviour-preserving extraction). */
function pushSharedPieces(
  events: AudioEvent[],
  taken: [number, number][],
  base: AudioEvent,
  span: { at: number; duration: number; rate: number; fades: Fade[] },
  withEnd: (at: number, duration: number, fades: Fade[]) => Fade[]
): void {
  const { at, duration, rate, fades } = span
  subtract(taken, at, at + duration).forEach(([x, y], k) => {
    const shift = x - at
    let src = base.in + shift * rate
    if (base.loop) src %= base.loop
    const f = fades.map((d) => ({ ...d, start: d.start - shift }))
    const kfK = base.kfDb && shift ? volumeKeys({ volume: base.kfDb }, shift) : base.kfDb
    events.push({ ...base, ...(kfK ? { kfDb: kfK } : {}), key: k ? `${base.key}#${k}` : base.key, at: x, in: src, duration: y - x, fades: withEnd(x, y - x, f) })
  })
}

function take(taken: [number, number][], a: number, b: number): void {
  taken.push([a, b])
  taken.sort((p, q) => p[0] - q[0])
  // Merge neighbours so the list stays short.
  for (let i = taken.length - 1; i > 0; i--) {
    if (taken[i][0] <= taken[i - 1][1] + 1e-6) {
      taken[i - 1][1] = Math.max(taken[i - 1][1], taken[i][1])
      taken.splice(i, 1)
    }
  }
}

/** Fades after a J/L cut grew the event by `jIn` before and `jOut` after (`duration` is the picture's length). */
function shiftFadesForJL(fades: Fade[], duration: number, jIn: number, jOut: number): Fade[] {
  return fades.map((f) =>
    f.type === 'in' && f.start === 0
      ? f
      : f.type === 'out' && f.start + f.length >= duration - 1e-6
        ? { ...f, start: f.start + jIn + jOut }
        : { ...f, start: f.start + jIn }
  )
}

interface ToneCtx {
  F: number
  offF: number
  sceneLen: number
  sf0: number
  panelDb: number
  sceneId: string
  panelIndex: number
}

/** CE-generators: bars tone / countdown beeps of one clip (lavfi sine in export; never the RT engine). */
function generatorToneEvents(clip: ClipInstance, c: ToneCtx): AudioEvent[] {
  const { F, offF, sceneLen, sf0, panelDb } = c
  const gen = effectiveGenerator(clip)
  if (!gen || !generatorHasTone(gen) || clip.muteAudio || clip.disabled) return []
  const { f0, play } = clipFrames(clip, F)
  const w0 = Math.max(f0, offF)
  const w1 = Math.min(f0 + play, offF + sceneLen)
  if (w1 <= w0) return []
  const at0 = (sf0 + w0 - offF) / F
  const dur0 = (w1 - w0) / F
  const gain = dbToGain((clip.gain ?? 0) + eqOutputDb(clip.eq) + panelDb)
  if (gain <= 0) return []
  const channel = `panel:${c.panelIndex}`
  const keyBase = `${c.sceneId}:${c.panelIndex}:${clip.id}`
  if (gen.kind === 'bars') {
    return [{ channel, key: `${keyBase}:bars-tone`, path: '', synth: { hz: BARS_TONE_HZ, levelDb: BARS_TONE_DB }, at: at0, in: 0, duration: dur0, loop: null, gain, fades: [] }]
  }
  if (gen.kind !== 'countdown') return []
  // Clip-local beep times (like the digits), cut to the window the scene shows (M7).
  return countdownBeepsInWindow(gen, clip.duration, F, (w0 - f0) / F, dur0).map((b) => ({
    channel,
    key: `${keyBase}:cd-${b.at.toFixed(3)}`,
    path: '',
    synth: { hz: b.hz, levelDb: b.levelDb },
    at: at0 + b.at,
    in: 0,
    duration: b.duration,
    loop: null,
    gain,
    fades: []
  }))
}

/** Every sound event of an arrangement (with effects resolved: `effectiveArrangement`), ordered by start time. */
export function audioEvents(project: Pick<Project, 'audio' | 'render' | 'panels' | 'media' | 'layerMedia'>, a: Arrangement, mediaById?: Map<string, MediaItem>): AudioEvent[] {
  const s = project.render
  const F = s.fps
  const mix = audioMix(s)
  const total = outputDuration(a, F)
  const endFade = Math.min(s.audioFadeOut, total / 2)
  // The Backgrounds solo counts only while its strip is shown (some background plays its sound).
  const anySolo = mix.musicSolo || (!!mix.bgSolo && backgroundSoundOn(s, a)) || project.panels.some((p) => p?.solo)
  const withEnd = (at: number, duration: number, fades: Fade[]): Fade[] =>
    endFade > 0 && at + duration > total - endFade ? [...fades, { type: 'out', start: total - endFade - at, length: endFade }] : fades
  const events: AudioEvent[] = []

  // Video sound.
  if (!mix.panelsMute) {
    const byId = mediaById ?? new Map(project.media.map((m) => [m.id, m]))
    const sj = sceneJoins(a, F, CUT)
    const sceneTrims = trimsOf(sj.joins)
    const laneCache = new Map<object, Joins>()
    const sharedTaken = new Map<string, [number, number][]>()
    const defClip = CUT
    a.scenes.forEach((scene, si) => {
      const { f0: sf0, f1: sf1 } = sceneFrames(scene, F)
      const sceneLen = sf1 - sf0
      const st = sceneTrims(si)
      for (const p of [...scene.panels].sort((x, y) => x.index - y.index)) {
        const cfg = project.panels[p.index]
        if (cfg?.mute || (anySolo && !cfg?.solo)) continue
        const lane = sourcePanel(scene, p)
        let joins = laneCache.get(lane)
        if (!joins) {
          joins = lane.clips.some((c) => {
            const m = c.sourceId ? byId.get(c.sourceId) : undefined
            return m?.kind === 'video'
          })
            ? laneJoins(lane.clips, F, defClip)
            : NO_JOINS
          laneCache.set(lane, joins)
        }
        const trims = trimsOf(joins.joins)
        const offF = Math.round(p.offset * F)
        const panelDb = (cfg?.gain ?? 0) + mix.panelsGain + eqOutputDb(cfg?.eq)
        lane.clips.forEach((clip, ci) => {
          events.push(...generatorToneEvents(clip, { F, offF, sceneLen, sf0, panelDb, sceneId: scene.id, panelIndex: p.index }))
          // Multicam reference audio: the sound reads another source (derived `audioFrom`), picture unchanged.
          const sndId = clip.audioFrom?.sourceId ?? clip.sourceId
          const item = sndId ? byId.get(sndId) : undefined
          if (!item || item.kind !== 'video' || item.hasAudio === false || item.missing) return
          // Reversed and frozen clips are silent, and a clip can leave its sound out (K4).
          if (!clipAudible(clip)) return
          const { f0, frames, play } = clipFrames(clip, F)
          const w0 = Math.max(f0, offF)
          const w1 = Math.min(f0 + play, offF + sceneLen)
          if (w1 <= w0) return
          const gain = dbToGain((clip.gain ?? 0) + eqOutputDb(clip.eq) + panelDb)
          if (gain <= 0) return
          let at = (sf0 + w0 - offF) / F
          let duration = (w1 - w0) / F
          let fades: Fade[] = []
          const { head, tail } = trims(ci)
          fades = joinFades({ head, tail, w0, f0, frames, offF, F, st, sf1, at })
          const rate = clipSpeed(clip)
          let inPoint = (clip.audioFrom ? clip.audioFrom.in : clip.in ?? 0) + ((w0 - f0) / F) * rate
          const natural = item.naturalDuration ?? null
          // J/L cut (CE-jl-cuts): the sound leads / trails the picture. Only when the clip's own edge is
          // the event's edge (not cut by a panel offset or the scene end), within the timeline and the source handles.
          const jl = effectiveJL(clip, natural)
          let jIn = w0 === f0 ? Math.min(jl.audioIn, at) : 0
          let jOut = w1 === f0 + play ? Math.min(jl.audioOut, Math.max(0, total - at - duration)) : 0
          if (natural && natural > 0 && inPoint + duration * rate > natural + 1e-3) jOut = 0
          if (jIn < JL_EPS) jIn = 0
          if (jOut < JL_EPS) jOut = 0
          if (jIn > 0 || jOut > 0) {
            const grown = duration + jIn + jOut
            // Fades: a fade-in at the event's start stays at its (earlier) start; a fade-out that ended at the
            // picture's end moves to the sound's end; anything else keeps its place relative to the picture.
            fades = shiftFadesForJL(fades, duration, jIn, jOut)
            at -= jIn
            inPoint -= jIn * rate
            duration = grown
          }
          const base: AudioEvent = {
            channel: `panel:${p.index}`,
            key: `${scene.id}:${p.index}:${clip.id}`,
            path: item.path,
            at,
            in: natural && natural > 0 ? inPoint % natural : inPoint,
            duration,
            loop: natural && natural > 0 && inPoint + duration * rate > natural + 1e-3 ? natural : null,
            gain,
            fades,
            ...(rate !== 1 ? { rate } : {})
          }
          const eq = chainEq(clip.eq, cfg?.eq)
          if (eq) base.eq = eq
          const gate = cleanClipGate(clip.gate)
          if (gate) base.gate = gate
          // The clip's volume keys run from the clip's start; the event may begin later (panel offset).
          const kfDb = volumeKeys(clip.kf, (w0 - f0) / F - jIn)
          if (kfDb) base.kfDb = kfDb
          if (!mix.sharedOnce) {
            events.push({ ...base, fades: withEnd(at, duration, fades) })
            return
          }
          // The same file already sounding (a mirror, or the same video in another panel) isn't heard twice.
          const taken = sharedTaken.get(item.path) ?? []
          sharedTaken.set(item.path, taken)
          pushSharedPieces(events, taken, base, { at, duration, rate, fades }, withEnd)
          take(taken, at, at + duration)
        })
      }
    })
  }

  // Music (persisted musicHidden matches mute for output; view-only row prefs never land here).
  if (!mix.musicMute && !a.musicHidden && (!anySolo || mix.musicSolo)) {
    const tracks = new Map(project.audio.map((t) => [t.id, t]))
    const clips = musicClips(project, a)
    const tl = musicTimeline(clips, mix.autoCrossfade)
    clips.forEach((c, i) => {
      const track = tracks.get(c.sourceId)
      if (!track || track.missing || track.mute) return
      const at = tl[i].start
      if (at >= total) return
      const duration = Math.min(c.duration, total - at)
      if (duration <= 1e-4) return
      const gain = dbToGain((c.gain ?? 0) + eqOutputDb(c.eq) + (track.gain ?? 0) + eqOutputDb(track.eq) + mix.musicGain)
      if (gain <= 0) return
      const fades: Fade[] = []
      const fadeIn = Math.max(c.fadeIn ?? 0, tl[i].crossfade)
      const fadeOut = Math.max(c.fadeOut ?? 0, tl[i + 1]?.crossfade ?? 0)
      // Equal-power curve only where the crossfade (not a longer own fade) sets the fade (R14 Fit to length).
      const inQ = c.crossfadeShape === 'equalPower' && tl[i].crossfade > 0 && tl[i].crossfade >= (c.fadeIn ?? 0)
      const next = clips[i + 1]
      const outQ = next?.crossfadeShape === 'equalPower' && (tl[i + 1]?.crossfade ?? 0) > 0 && (tl[i + 1]?.crossfade ?? 0) >= (c.fadeOut ?? 0)
      if (fadeIn > 0) fades.push({ type: 'in', start: 0, length: Math.min(fadeIn, c.duration), ...(inQ ? { curve: 'qsin' as const } : {}) })
      if (fadeOut > 0) fades.push({ type: 'out', start: c.duration - Math.min(fadeOut, c.duration), length: Math.min(fadeOut, c.duration), ...(outQ ? { curve: 'qsin' as const } : {}) })
      const eq = chainEq(c.eq, track.eq)
      events.push({
        channel: 'music',
        key: `music:${c.id}`,
        path: track.path,
        at,
        in: c.in,
        duration,
        loop: null,
        gain,
        fades: withEnd(at, duration, fades),
        ...(eq ? { eq } : {}),
        ...(c.kf?.volume?.length ? { kfDb: c.kf.volume } : {})
      })
    })
  }

  // Background videos whose rule plays their sound (muted unless `sound`; another channel's solo silences them).
  if (!mix.bgMute && (!anySolo || mix.bgSolo)) events.push(...backgroundEvents(project, a, withEnd))

  // Overlay videos with their sound switched on (silent by default; any solo silences them).
  if (!anySolo) events.push(...overlayEvents(project, a, withEnd))
  return events.sort((x, y) => x.at - y.at)
}

export { backgroundSoundOn }

/**
 * The sound of background videos (D2 plan §2.2), on one channel 'background'. Only items the export
 * draws (`bgCoversScene`) and whose deciding rule has `sound`; source time as the picture
 * (`bgSourceTime`): loops, silence after a trimmed end and while frozen. Transitions between items
 * fade like clip joins (within each item); scene transitions fade like panel sound. A video that
 * continues across a cut is one event.
 */
function backgroundEvents(project: Pick<Project, 'render' | 'layerMedia'>, a: Arrangement, withEnd: (at: number, d: number, f: Fade[]) => Fade[]): AudioEvent[] {
  const s = project.render
  if (!backgroundSoundOn(s, a)) return []
  const F = s.fps
  const mix = audioMix(s)
  const items = new Map((project.layerMedia ?? []).map((m) => [m.id, m]))
  const projectRule = s.effects?.background
  const groupDb = (mix.bgGain ?? 0) + eqOutputDb(mix.bgEq)
  const eq = activeBands(mix.bgEq)
  const sceneTrims = trimsOf(sceneJoins(a, F, CUT).joins)
  const out: AudioEvent[] = []
  /** Unlooped source seconds where the last event ends, to join a video continuing across a cut. */
  let lastEnd: { e: AudioEvent; src: number; natural: number; end: BgItem['end'] } | null = null
  a.scenes.forEach((scene, si) => {
    const list = scene.bg
    if (!list?.length || !bgCoversScene(scene, F)) return
    const rule = bgRuleOf(scene, projectRule)
    if (!rule?.sound) return
    const gain = dbToGain((rule.gain ?? 0) + groupDb)
    if (gain <= 0) return
    const { f0: sf0, f1: sf1 } = sceneFrames(scene, F)
    const st = sceneTrims(si)
    const trims = trimsOf(bgJoins(list, F))
    list.forEach((it, i) => {
      const m = it.source?.kind === 'media' ? items.get(it.source.sourceId) : undefined
      if (!m || m.kind !== 'video' || m.hasAudio === false || m.missing) return
      const natural = m.naturalDuration ?? 0
      if (natural <= 0) return
      const at = it.f0 / F
      const span = (it.f1 - it.f0) / F
      // Silence once a trimmed or frozen video has ended.
      const duration = it.end === 'loop' ? span : Math.min(span, natural - it.inPoint)
      if (duration <= 1e-4) return
      const fades: Fade[] = []
      const { head, tail } = trims(i)
      if (head > 0) fades.push({ type: 'in', start: 0, length: head / F })
      if (tail > 0 && duration === span) fades.push({ type: 'out', start: span - tail / F, length: tail / F })
      if (st.head > 0 && it.f0 === sf0) fades.push({ type: 'in', start: 0, length: st.head / F })
      if (st.tail > 0 && it.f1 === sf1 && duration === span) fades.push({ type: 'out', start: (sf1 - st.tail - it.f0) / F, length: st.tail / F })
      const prev = lastEnd
      if (
        prev &&
        !fades.some((f) => f.type === 'in') &&
        prev.e.path === m.path &&
        prev.e.gain === gain &&
        prev.end === it.end &&
        Math.abs(prev.e.at + prev.e.duration - at) < 1e-6 &&
        Math.abs(prev.src - it.inPoint) < 1e-6 &&
        !prev.e.fades.some((f) => f.type === 'out')
      ) {
        // The same video playing on across a scene cut: one event, so the preview doesn't restart it.
        const e = prev.e
        e.duration += duration
        e.fades = fades.map((f) => ({ ...f, start: f.start + (at - e.at) }))
        if (it.end === 'loop' && natural > 0 && e.in + e.duration > natural + 1e-3) e.loop = natural
        prev.src = it.inPoint + duration
        prev.end = duration === span ? it.end : 'trim'
        return
      }
      const e: AudioEvent = {
        channel: 'background',
        key: `background:${scene.id}:${it.unit}`,
        path: m.path,
        at,
        in: it.end === 'loop' ? it.inPoint % natural : it.inPoint,
        duration,
        loop: it.end === 'loop' && (it.inPoint % natural) + duration > natural + 1e-3 ? natural : null,
        gain,
        fades,
        ...(eq.length ? { eq } : {})
      }
      out.push(e)
      lastEnd = { e, src: it.inPoint + duration, natural, end: duration === span ? it.end : 'trim' }
    })
  })
  for (const e of out) e.fades = withEnd(e.at, e.duration, e.fades)
  return out
}

function overlayEvents(project: Pick<Project, 'render' | 'layerMedia'>, a: Arrangement, withEnd: (at: number, d: number, f: Fade[]) => Fade[]): AudioEvent[] {
  if (!a.layers?.some((l) => l.sound)) return []
  const F = project.render.fps
  const out: AudioEvent[] = []
  for (const pl of placeLayers({ layerMedia: project.layerMedia, render: project.render, arrangement: a }, a)) {
    const { layer: l, item } = pl
    if (!l.sound || !item || item.kind !== 'video' || item.hasAudio === false) continue
    const gain = dbToGain(l.gain ?? 0)
    const natural = item.naturalDuration ?? 0
    if (gain <= 0 || natural <= 0) continue
    const at = pl.f0 / F
    const inPoint = Math.min(l.in ?? 0, natural)
    const span = (pl.f1 - pl.f0) / F
    const end = l.end ?? 'loop'
    const duration = end === 'loop' ? span : Math.min(span, natural - inPoint)
    if (duration <= 1e-4) continue
    const fades: Fade[] = []
    if (l.fadeIn) fades.push({ type: 'in', start: 0, length: Math.min(l.fadeIn, span) })
    if (l.fadeOut) fades.push({ type: 'out', start: span - Math.min(l.fadeOut, span), length: Math.min(l.fadeOut, span) })
    out.push({
      channel: `overlay:${l.id}`,
      key: `overlay:${l.id}`,
      path: item.path,
      at,
      in: inPoint,
      duration,
      loop: end === 'loop' && inPoint + duration > natural + 1e-3 ? natural : null,
      gain,
      fades: withEnd(at, duration, fades)
    })
  }
  return out
}
