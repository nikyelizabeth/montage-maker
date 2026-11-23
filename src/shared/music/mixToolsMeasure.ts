/**
 * AU-mix-tools measurement adapter, pure: turns the music section plus ALREADY-DECODED cached analysis (`AnalysisData`, by media
 * id) into the `MixTrackMeasure`s the planner needs. It never decodes, reads disk or calls IPC; a track whose clips have no
 * decoded rms is returned with null levels (the planner then leaves it alone). Locked tracks are left out (edits would be refused).
 */
import type { AnalysisData } from './analysis'
import type { MusicSection, MusicTrack } from './model'
import type { MixTrackMeasure } from './mixTools'

export type MixAnalysisLookup = ReadonlyMap<string, Pick<AnalysisData, 'sampleRate' | 'hopSize' | 'rms' | 'bands'>>

const dbToLin = (db: number): number => Math.pow(10, db / 20)
const linToDb = (x: number): number => (x > 1e-9 ? 20 * Math.log10(x) : -120)

/** Levels of one track's clips at unity track gain: loudest hop (with the clip's own gain) and mean level. Null when nothing decoded. */
function trackLevels(
  track: MusicTrack,
  decoded: MixAnalysisLookup
): { peakDb: number | null; rmsDb: number | null; bandsDb?: number[] } {
  let peak = -Infinity
  let sumLin = 0
  let n = 0
  const bandSum: number[] = []
  const bandN: number[] = []
  for (const c of track.clips ?? []) {
    const a = decoded.get(c.media.id)
    if (!a?.rms || a.rms.length === 0 || !(a.hopSize > 0)) continue
    const first = Math.max(0, Math.floor(c.sourceStart / a.hopSize))
    const last = Math.min(a.rms.length - 1, Math.floor((c.sourceStart + c.length) / a.hopSize))
    for (let i = first; i <= last; i++) {
      const v = a.rms[i]
      if (typeof v !== 'number' || !Number.isFinite(v)) continue
      const withClip = v + c.gainDb
      if (withClip > peak) peak = withClip
      sumLin += dbToLin(withClip)
      n++
      a.bands?.forEach((b, bi) => {
        const bv = b[i]
        if (typeof bv === 'number' && Number.isFinite(bv)) {
          bandSum[bi] = (bandSum[bi] ?? 0) + bv
          bandN[bi] = (bandN[bi] ?? 0) + 1
        }
      })
    }
  }
  if (n === 0) return { peakDb: null, rmsDb: null }
  const bandsDb = bandSum.length ? bandSum.map((s, i) => s / (bandN[i] || 1)) : undefined
  return { peakDb: peak, rmsDb: linToDb(sumLin / n), ...(bandsDb ? { bandsDb } : {}) }
}

/** One measure per unlocked audio-bearing track (tracks with no clips are skipped). */
export function measureTracks(section: MusicSection, decoded: MixAnalysisLookup): MixTrackMeasure[] {
  const out: MixTrackMeasure[] = []
  for (const t of section.tracks) {
    if (t.locked || !t.clips || t.clips.length === 0) continue
    const lv = trackLevels(t, decoded)
    out.push({
      trackId: t.id,
      name: t.name,
      gainDb: t.gainDb,
      peakDb: lv.peakDb,
      rmsDb: lv.rmsDb,
      ...(lv.bandsDb ? { bandsDb: lv.bandsDb } : {}),
      ...(t.inserts ? { inserts: t.inserts } : {}),
      muted: t.mute
    })
  }
  return out
}

/** How many tracks could be measured, for an honest "analyse first" message. */
export function measuredCount(measures: readonly MixTrackMeasure[]): number {
  return measures.filter((m) => m.peakDb !== null).length
}
