/**
 * Offline processes of one audio clip (R12b-offline-processing), the planning side. Pure and Electron-free.
 *
 * Mirrors clipStretch.ts: a processed clip plays a DERIVED music source rendered once from the ORIGINAL range (`offline.base`)
 * through the enabled steps of its history. Changing the history re-renders from the original, never from an earlier render.
 * A source carrying the same `offlineKey` is reused (cache). Playback and export play the same derived file, so they agree.
 * The state, validation and key live in `clipOfflineCore.ts` (imported by model.ts); they are re-exported from here.
 */
import type { MusicClip, MusicCommand, MusicSection, MusicSource, MusicTrack } from './model'
import { clipOfflineProblem, isOfflineNeutral, offlineKey, offlineOutputLength, type ClipOffline } from './clipOfflineCore'
import { historyProblem, MAX_OFFLINE_SAMPLES, type OfflineHistory } from './offlineProcess'

export * from './clipOfflineCore'

/** Longest clip (seconds) that can be processed offline in one step (the render is held in memory). */
export const MAX_OFFLINE_INPUT_SECONDS = 15 * 60

export interface OfflinePlan {
  op: 'offline'
  clipId: string
  trackId: string
  /** What to render: the base range on one neutral track at sample 0. */
  renderSection: MusicSection
  startSample: number
  lengthSamples: number
  name: string
  offline: ClipOffline
  history: OfflineHistory
  outputLength: number
  /** No enabled step remains: the clip goes back to its original audio, nothing is rendered. */
  reset: boolean
  /** A source already rendered for this key: applied without rendering. */
  cached?: MusicSource
}

export type OfflinePlanResult = { ok: true; plan: OfflinePlan } | { ok: false; reason: string }

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason })

/** A source made earlier for exactly this key, if the project still has it. */
export function cachedOffline(section: MusicSection, key: string): MusicSource | undefined {
  return (section.sources ?? []).find((s) => s.offlineKey === key)
}

/** The history a clip currently has (empty when it is not processed). */
export function historyOf(clip: MusicClip): OfflineHistory {
  const o = clip.offline as ClipOffline | undefined
  return o && !clipOfflineProblem(o) ? o.history : []
}

/** The ORIGINAL range a clip plays, or a reason when only a part of an already processed render is left. */
function baseOfClip(clip: MusicClip): { base: ClipOffline['base'] } | { reason: string } {
  const o = clip.offline as ClipOffline | undefined
  if (!o || clipOfflineProblem(o)) return { base: { media: { kind: clip.media.kind, id: clip.media.id }, sourceStart: clip.sourceStart, length: clip.length } }
  const whole = clip.sourceStart === 0 && clip.length === offlineOutputLength(o.base.length, o.history)
  if (!whole) return { reason: 'This is only part of a processed clip. Reset its offline processes first, then process the part.' }
  return { base: { media: { kind: o.base.media.kind, id: o.base.media.id }, sourceStart: o.base.sourceStart, length: o.base.length } }
}

export function planOffline(section: MusicSection, clipId: string, history: OfflineHistory): OfflinePlanResult {
  let track: MusicTrack | undefined
  let clip: MusicClip | undefined
  for (const t of section.tracks) {
    const c = (t.clips ?? []).find((x) => x.id === clipId)
    if (c) { track = t; clip = c; break }
  }
  if (!track || !clip) return fail('Select a clip first.')
  if (track.type !== 'audio') return fail('Only clips on audio tracks can be processed.')
  if (clip.stretch !== undefined) return fail('Reset the stretch of this clip before processing it offline.')
  const bad = historyProblem(history)
  if (bad) return fail(bad.charAt(0).toUpperCase() + bad.slice(1) + '.')
  const b = baseOfClip(clip)
  if ('reason' in b) return fail(b.reason)
  const base = b.base
  const sources = section.sources ?? []
  const original = base.media.kind === 'music' ? sources.find((s) => s.id === base.media.id) : undefined
  if (base.media.kind === 'music' && !original) return fail('The clip uses audio that is not in the project.')
  if (base.length > MAX_OFFLINE_INPUT_SECONDS * section.sampleRate || base.length > MAX_OFFLINE_SAMPLES) return fail(`Clips longer than ${MAX_OFFLINE_INPUT_SECONDS / 60} minutes cannot be processed. Split the clip first.`)
  const steps = history.map((s) => ({ id: s.id, enabled: s.enabled, op: { ...s.op } }))
  const key = offlineKey(original ?? null, base, section.sampleRate, steps)
  const offline: ClipOffline = { base, history: steps, key }
  const outputLength = offlineOutputLength(base.length, steps)
  const reset = isOfflineNeutral(steps)
  const plain: MusicClip = { id: clip.id, media: base.media, sourceStart: base.sourceStart, length: base.length, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }
  const rt: MusicTrack = { id: track.id, type: 'audio', name: track.name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [plain] }
  const { loop: _l, punch: _p, takes: _t, takeLanes: _tl, comps: _c, ...rest } = section
  const renderSection: MusicSection = { ...rest, tracks: [rt], master: { gainDb: 0 }, markers: [] }
  const cached = reset ? undefined : cachedOffline(section, key)
  const label = original?.name ?? clip.id
  return { ok: true, plan: { op: 'offline', clipId: clip.id, trackId: track.id, renderSection, startSample: 0, lengthSamples: base.length, name: `Processed ${label}`.slice(0, 200), offline, history: steps, outputLength, reset, ...(cached ? { cached } : {}) } }
}

/** The ONE command (one undo step) once the processed audio exists (`made`), a cached source is reused, or the history is reset. */
export function offlineCommand(plan: OfflinePlan, made?: MusicSource): MusicCommand | { reason: string } {
  if (plan.reset) {
    const b = plan.offline.base
    return { op: 'setClipOffline', id: plan.clipId, media: b.media, sourceStart: b.sourceStart, length: b.length, offline: null }
  }
  const src = made ?? plan.cached
  if (!src) return { reason: 'The processed audio was not made.' }
  const source: MusicSource = { ...src, offlineKey: plan.offline.key }
  return { op: 'setClipOffline', id: plan.clipId, media: { kind: 'music', id: source.id }, sourceStart: 0, length: plan.outputLength, offline: plan.offline, ...(made ? { source } : {}) }
}
