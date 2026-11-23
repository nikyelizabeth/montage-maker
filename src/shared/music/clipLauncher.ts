/**
 * MX-clip-launcher: session clip launcher (scene x track grid, quantized launch, first-slice follow actions). Pure TypeScript,
 * Electron-free. Stored as the optional sibling `launcher` of the music section (MUSIC_VERSION stays 1; absent = no launcher).
 *
 * Time is the project's `TempoMap` in ticks (ramps included). There is NO launcher clock or BPM of its own.
 * `scheduleLaunch` / `planSession` are control / test / export ONLY: they never run on the audio callback. A live path must read
 * an immutable snapshot of armed data (see `launchPlacements`), never open paths. This slice does not write the arrangement and
 * has no record-to-arrangement (deferred to 1.8.7b). A slot's `clipRef` is an existing clip id of the same track; a dangling id
 * is silence. Unknown follow kinds round-trip and behave as `stop`.
 */
import type { TempoMap } from './timebase'
import { withLauncherClips, type MusicClipInput, type MusicSectionInput } from '../audioGraph'

export const LAUNCHER_CAPS = { scenes: 64, slots: 4096, events: 4096, nameLength: 64 } as const

/** `none` = immediate, `bar` = next bar line, a number = next multiple of that many ticks (480 = beat, 120 = 16th). */
export type LaunchQuant = 'none' | 'bar' | number
export const FOLLOW_KINDS = ['stop', 'nextScene', 'repeat'] as const
export type FollowKind = (typeof FOLLOW_KINDS)[number]
export interface FollowAction { kind: FollowKind | string }
export interface LauncherScene { id: string; name: string }
export interface LauncherSlot { trackId: string; sceneId: string; clipRef: string; follow?: FollowAction }
export interface LauncherData {
  scenes: LauncherScene[]
  slots: LauncherSlot[]
  quant?: LaunchQuant
  [k: string]: unknown
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v)
const okId = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.length <= 64

export const quantProblem = (q: unknown): string | null =>
  q === 'none' || q === 'bar' || (isInt(q) && q >= 1 && q <= 480 * 64) ? null : 'launch quantize must be none, bar or a tick grid of 1..30720'

/** Why a stored launcher is invalid, or null. */
export function launcherProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'launcher must be an object'
  if (!Array.isArray(raw.scenes) || !Array.isArray(raw.slots)) return 'launcher scenes and slots must be lists'
  if (raw.scenes.length > LAUNCHER_CAPS.scenes) return `at most ${LAUNCHER_CAPS.scenes} scenes`
  if (raw.slots.length > LAUNCHER_CAPS.slots) return `at most ${LAUNCHER_CAPS.slots} slots`
  if (raw.quant !== undefined) { const p = quantProblem(raw.quant); if (p) return p }
  const scenes = new Set<string>()
  for (const s of raw.scenes) {
    if (!isObj(s) || !okId(s.id)) return 'scene id missing'
    if (typeof s.name !== 'string' || s.name.length > LAUNCHER_CAPS.nameLength) return `scene name must be text up to ${LAUNCHER_CAPS.nameLength} characters`
    if (scenes.has(s.id)) return 'scene ids must be unique'
    scenes.add(s.id)
  }
  const seen = new Set<string>()
  for (const s of raw.slots) {
    if (!isObj(s) || !okId(s.trackId) || !okId(s.sceneId) || !okId(s.clipRef)) return 'slot needs a track, a scene and a clip'
    if (!scenes.has(s.sceneId)) return 'slot names a scene that does not exist'
    const key = `${s.trackId}\n${s.sceneId}`
    if (seen.has(key)) return 'a track has one slot per scene'
    seen.add(key)
    if (s.follow !== undefined && (!isObj(s.follow) || typeof s.follow.kind !== 'string' || s.follow.kind === '')) return 'follow action needs a kind'
  }
  return null
}

/** The stored launcher when valid, else null (the caller shows "cannot be read" and keeps the bytes). */
export function readLauncher(raw: unknown): LauncherData | null {
  return raw !== undefined && launcherProblem(raw) === null ? (raw as LauncherData) : null
}

export const emptyLauncher = (): LauncherData => ({ scenes: [{ id: 'scene1', name: 'Scene 1' }], slots: [] })

export const slotAt = (l: LauncherData, trackId: string, sceneId: string): LauncherSlot | undefined =>
  l.slots.find((s) => s.trackId === trackId && s.sceneId === sceneId)

/** The next launch edge at or after `nowTick` (a tick exactly on the edge launches now). Deterministic; uses the project tempo map. */
export function quantizeLaunchTick(map: TempoMap, nowTick: number, quant: LaunchQuant): number {
  if (quant === 'none') return nowTick
  const EPS = 1e-6
  if (quant === 'bar') {
    const b = map.ticksToBbt(Math.max(0, nowTick))
    const start = map.bbtToTicks({ bar: b.bar, beat: 1, tick: 0, subTick: 0 })
    if (nowTick - start < EPS) return start
    return map.bbtToTicks({ bar: b.bar + 1, beat: 1, tick: 0, subTick: 0 })
  }
  const q = Math.ceil(nowTick / quant - EPS) * quant
  return Math.max(0, q)
}

export interface LaunchEvent {
  trackId: string
  /** null = a stop (nothing plays from `startTick`). */
  sceneId: string | null
  clipId: string | null
  startTick: number
  /** Exclusive end; cut short when another launch or stop takes the track. */
  endTick: number
  cause: 'launch' | 'follow'
  cut?: boolean
}

export type SessionAction =
  | { atTick: number; kind: 'launchScene'; sceneId: string }
  | { atTick: number; kind: 'launchSlot'; trackId: string; sceneId: string }
  | { atTick: number; kind: 'stopTrack'; trackId: string }
  | { atTick: number; kind: 'stopAll' }

export interface PlanOptions {
  quant?: LaunchQuant
  /** Plan nothing that starts at or after this tick. */
  horizonTick: number
  /** Length of a clip in ticks when started at `startTick` (0/undefined = dangling clip = silence). */
  clipLengthTicks: (trackId: string, clipId: string, startTick: number) => number | undefined
}

interface Req { startTick: number; order: number; sceneId: string | null }

/** One launch (or stop) request quantized onto the tempo map; the cut of what was playing is `planSession`'s job. */
export function scheduleLaunch(map: TempoMap, nowTick: number, quant: LaunchQuant, l: LauncherData, trackId: string, sceneId: string, clipLen: PlanOptions['clipLengthTicks']): LaunchEvent | null {
  const slot = slotAt(l, trackId, sceneId)
  if (!slot) return null
  const startTick = quantizeLaunchTick(map, nowTick, quant)
  const len = clipLen(trackId, slot.clipRef, startTick)
  if (!len || len <= 0) return null
  return { trackId, sceneId, clipId: slot.clipRef, startTick, endTick: startTick + len, cause: 'launch' }
}

/**
 * Every clip run a series of actions produces, in start order per track. Quantized on the tempo map, follow actions applied at the
 * end of each clip, a later launch or stop cuts the run in progress. Bounded by the horizon and LAUNCHER_CAPS.events. Pure.
 */
export function planSession(map: TempoMap, l: LauncherData, actions: readonly SessionAction[], opts: PlanOptions): LaunchEvent[] {
  const quant = opts.quant ?? l.quant ?? 'bar'
  const sceneIdx = new Map(l.scenes.map((s, i) => [s.id, i]))
  const byTrack = new Map<string, Req[]>()
  const push = (trackId: string, r: Req): void => { const a = byTrack.get(trackId) ?? []; a.push(r); byTrack.set(trackId, a) }
  const allTracks = [...new Set(l.slots.map((s) => s.trackId))]
  actions.forEach((a, order) => {
    const startTick = quantizeLaunchTick(map, a.atTick, quant)
    if (a.kind === 'launchScene') {
      for (const s of l.slots) if (s.sceneId === a.sceneId) push(s.trackId, { startTick, order, sceneId: a.sceneId })
    } else if (a.kind === 'launchSlot') {
      if (slotAt(l, a.trackId, a.sceneId)) push(a.trackId, { startTick, order, sceneId: a.sceneId })
    } else if (a.kind === 'stopTrack') push(a.trackId, { startTick, order, sceneId: null })
    else for (const t of allTracks) push(t, { startTick, order, sceneId: null })
  })
  const out: LaunchEvent[] = []
  for (const trackId of [...byTrack.keys()].sort()) {
    const reqs = byTrack.get(trackId)!.sort((x, y) => x.startTick - y.startTick || x.order - y.order)
    for (let i = 0; i < reqs.length; i++) {
      const r = reqs[i]!
      if (r.startTick >= opts.horizonTick) break
      // Requests at the same tick: the last one wins.
      if (reqs[i + 1] && reqs[i + 1]!.startTick === r.startTick) continue
      const nextStart = Math.min(reqs[i + 1]?.startTick ?? Infinity, opts.horizonTick)
      if (r.sceneId === null) { out.push({ trackId, sceneId: null, clipId: null, startTick: r.startTick, endTick: r.startTick, cause: 'launch' }); continue }
      let scene: string = r.sceneId
      let start = r.startTick
      let cause: LaunchEvent['cause'] = 'launch'
      while (start < nextStart && out.length < LAUNCHER_CAPS.events) {
        const slot = slotAt(l, trackId, scene)
        const len = slot ? opts.clipLengthTicks(trackId, slot.clipRef, start) : undefined
        if (!slot || !len || len <= 0) break
        const end = start + len
        const cut = end > nextStart
        out.push({ trackId, sceneId: scene, clipId: slot.clipRef, startTick: start, endTick: cut ? nextStart : end, cause, ...(cut ? { cut: true } : {}) })
        if (cut) break
        const kind = slot.follow?.kind ?? 'stop'
        if (kind === 'repeat') { start = end; cause = 'follow'; continue }
        if (kind === 'nextScene') {
          const next = l.scenes[(sceneIdx.get(scene) ?? -1) + 1]
          if (!next) break
          scene = next.id; start = end; cause = 'follow'; continue
        }
        break // 'stop' and any unknown kind
      }
    }
  }
  return out.sort((a, b) => a.startTick - b.startTick || (a.trackId < b.trackId ? -1 : a.trackId > b.trackId ? 1 : 0))
}

export interface LaunchPlacement { trackId: string; clipId: string; startSample: number; lengthSamples: number }

/**
 * The plan as sample placements on the SAME tempo map (what the offline graph / a live snapshot consumes). A cut run keeps the clip's
 * start and is shortened to the cut; stops produce nothing. No arrangement clip is created or changed.
 */
export function launchPlacements(map: TempoMap, events: readonly LaunchEvent[]): LaunchPlacement[] {
  const out: LaunchPlacement[] = []
  for (const e of events) {
    if (e.clipId === null || e.endTick <= e.startTick) continue
    const startSample = map.ticksToSamples(e.startTick)
    const lengthSamples = map.ticksToSamples(e.endTick) - startSample
    if (lengthSamples > 0) out.push({ trackId: e.trackId, clipId: e.clipId, startSample, lengthSamples })
  }
  return out
}

/**
 * Export / offline-graph entry: the section's graph input plus the clips a series of session actions launches. Clip length and source
 * come from the section's own clips (same track, `clipId`); a dangling `clipRef` is silence. The arrangement is not changed (the input
 * is returned as is when nothing launches). Pure; control / export side only, never the audio callback.
 */
export function withSessionActions(
  section: MusicSectionInput,
  map: TempoMap,
  l: LauncherData,
  actions: readonly SessionAction[],
  opts: { horizonTick: number; quant?: LaunchQuant }
): MusicSectionInput {
  if (actions.length === 0) return section
  const clipOf = (trackId: string, clipId: string): MusicClipInput | undefined => section.tracks.find((t) => t.id === trackId)?.clips.find((c) => c.id === clipId)
  const clipLengthTicks: PlanOptions['clipLengthTicks'] = (trackId, clipId, startTick) => {
    const clip = clipOf(trackId, clipId)
    if (!clip || !(clip.lengthSamples > 0)) return undefined
    return map.samplesToTicks(map.ticksToSamplesExact(startTick) + clip.lengthSamples) - startTick
  }
  const plan = planSession(map, l, actions, { horizonTick: opts.horizonTick, quant: opts.quant, clipLengthTicks })
  return withLauncherClips(section, launchPlacements(map, plan), (t, c) => clipOf(t, c)?.source)
}

/** Clip length (ticks) of a clip of `section` started at `startTick`, for `PlanOptions.clipLengthTicks`. */
export function sectionClipLengthTicks(map: TempoMap, tracks: ReadonlyArray<{ id: string; clips?: ReadonlyArray<{ id: string; length: number }> }>): PlanOptions['clipLengthTicks'] {
  return (trackId, clipId, startTick) => {
    const clip = tracks.find((t) => t.id === trackId)?.clips?.find((c) => c.id === clipId)
    if (!clip || !(clip.length > 0)) return undefined
    const s0 = map.ticksToSamplesExact(startTick)
    return map.samplesToTicks(s0 + clip.length) - startTick
  }
}
