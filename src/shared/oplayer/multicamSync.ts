import type { MulticamGroup } from '../montage/model'
import { correlateWaveforms, judgeWaveform, matchByStartTime, type SyncSource, type SyncStatus } from '../ingest/sync'
import { setAngleOffset } from './multicam'

/**
 * Multicam sync (MC-sync): aligns the angles of a group to its reference angle and yields per-angle source offsets
 * in the MC-model convention (`MulticamAngle.offset` = seconds of the source that line up with group time 0;
 * positive = the source started recording earlier). Pure and synchronous over plain data: the caller (a job /
 * worker, never the real-time audio thread) supplies mono audio. Reuses the licence-clean in-tree ingest
 * helpers (timecode match + envelope cross-correlation). Machine timecode sync (`timecodeSyncSettings`) is unrelated.
 * Failure is explicit: an angle that cannot be aligned keeps its old offset and reports why; nothing is guessed.
 */

export type AngleSyncMethod = 'reference' | 'timecode' | 'waveform' | 'none'
export type AngleSyncStatus = 'reference' | SyncStatus

export interface AngleSyncResult {
  angleId: string
  method: AngleSyncMethod
  status: AngleSyncStatus
  /** New offset in seconds when status is 'reference' (0) or 'matched'; null otherwise (keep the old one). */
  offset: number | null
  confidence: number
  detail: string
}

export interface GroupSyncReport {
  groupId: string
  referenceAngleId: string | null
  /** 'ok' every angle aligned; 'partial' some did not; 'failed' none could be (or no usable reference). */
  state: 'ok' | 'partial' | 'failed'
  results: AngleSyncResult[]
}

/** Mono audio of one source, decoded off the real-time path by the caller. */
export interface SyncAudio { samples: ArrayLike<number>; sampleRate: number }

export type SyncMeta = Omit<SyncSource, 'id' | 'name'> & { name?: string }

export interface MulticamSyncInput {
  /** Timecode / duration metadata per `MediaItem.id`. */
  sources: ReadonlyMap<string, SyncMeta>
  /** Lazy audio access (waveform fallback); null/absent = no audio. */
  audio?: (sourceId: string) => SyncAudio | null
  /** Waveform search window, seconds (default 30). */
  maxLagSec?: number
  /** Timecode overlap tolerance, seconds (default 0.5). */
  toleranceSec?: number
  /** Envelope decimation for correlation (default 32 samples). */
  step?: number
}

const asSource = (id: string, m: SyncMeta): SyncSource => ({ ...m, id, name: m.name ?? id })

/** Aligns every angle of `group` to its reference angle (the reference-audio angle, else the first). */
export function syncGroup(group: MulticamGroup, input: MulticamSyncInput): GroupSyncReport {
  const ref = group.angles.find((a) => a.id === group.referenceAudioAngleId) ?? group.angles[0]
  if (!ref) return { groupId: group.id, referenceAngleId: null, state: 'failed', results: [] }
  const maxLag = input.maxLagSec ?? 30
  const refMeta = input.sources.get(ref.sourceId)
  const results: AngleSyncResult[] = []
  for (const angle of group.angles) {
    const base = { angleId: angle.id }
    if (angle.id === ref.id) {
      results.push({ ...base, method: 'reference', status: 'reference', offset: 0, confidence: 1, detail: 'Reference angle.' })
      continue
    }
    const meta = input.sources.get(angle.sourceId)
    if (!refMeta || !meta) {
      results.push({ ...base, method: 'none', status: 'missing', offset: null, confidence: 0, detail: 'No media information for this angle or the reference.' })
      continue
    }
    const refSrc = asSource(ref.sourceId, refMeta)
    const angSrc = asSource(angle.sourceId, meta)
    // 1) Source timecode. Only a plain "no timecode" falls through to audio; a mismatch is reported, not overridden.
    const tc = matchByStartTime(refSrc, [angSrc], 'timecode', input.toleranceSec ?? 0.5)
    if (tc.status === 'matched') {
      results.push({ ...base, method: 'timecode', status: 'matched', offset: tc.offsetSec === null ? null : -tc.offsetSec + 0, confidence: tc.confidence, detail: tc.detail })
      continue
    }
    if (tc.status === 'mismatch' || tc.status === 'ambiguous') {
      results.push({ ...base, method: 'timecode', status: tc.status, offset: null, confidence: tc.confidence, detail: tc.detail })
      continue
    }
    // 2) Waveform correlation against the reference audio.
    const ra = input.audio?.(ref.sourceId) ?? null
    const aa = input.audio?.(angle.sourceId) ?? null
    if (!ra || !aa || ra.sampleRate !== aa.sampleRate) {
      results.push({ ...base, method: 'none', status: 'missing', offset: null, confidence: 0, detail: !ra || !aa ? 'No start timecode and no audio to compare.' : 'Audio sample rates differ; cannot correlate.' })
      continue
    }
    const j = judgeWaveform(refSrc, angSrc, correlateWaveforms(ra.samples, aa.samples, ra.sampleRate, maxLag, input.step ?? 32), ra.sampleRate)
    results.push({ ...base, method: 'waveform', status: j.status, offset: j.status === 'matched' ? j.offsetSec : null, confidence: j.confidence, detail: j.detail })
  }
  const others = results.filter((r) => r.status !== 'reference')
  const good = others.filter((r) => r.status === 'matched').length
  const state = good === others.length ? 'ok' : good === 0 ? 'failed' : 'partial'
  return { groupId: group.id, referenceAngleId: ref.id, state, results }
}

/** Writes the aligned offsets onto the group; unresolved angles keep their previous offset. */
export function applySyncReport(groups: MulticamGroup[] | undefined, report: GroupSyncReport): MulticamGroup[] | undefined {
  let next = groups
  for (const r of report.results) {
    if (r.offset === null || !Number.isFinite(r.offset)) continue
    next = setAngleOffset(next, report.groupId, r.angleId, r.offset)
  }
  return next
}
