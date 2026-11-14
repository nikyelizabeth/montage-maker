// R12b-targets-ui-b (MX-9): one-click loudness target presets and the predicted-gain readout.
// Pure logic only. Values come from docs/benchmarks/loudness-targets-sources.md (re-checked 2026-11-13).
// Help text and labels never name third-party products (CURRENT-RULES manager notes); the sources doc keeps the names.
import { normalizeGain } from './montage/audio'

export interface LoudnessPreset {
  id: string
  /** Shown in the UI. Neutral wording, no product names. */
  label: string
  /** Integrated target, LUFS (LKFS for ATSC). Applied as the mix normalization target. */
  lufs: number
  /** Documented true-peak ceiling, dBTP. Not enforced by normalization; the master limiter is the enforcing control. */
  truePeakMax: number
  /** One short line of guidance for the readout. */
  note: string
}

export const LOUDNESS_PRESETS: readonly LoudnessPreset[] = [
  { id: 'spotify', label: 'Music streaming, Normal (-14 LUFS)', lufs: -14, truePeakMax: -1, note: 'Keep peaks below -1 dBTP; -2 dBTP if the master is louder than -14 LUFS.' },
  { id: 'youtube', label: 'Video streaming, working target (-14 LUFS)', lufs: -14, truePeakMax: -1, note: 'The platform publishes no creator LUFS target; -14 is a working master level.' },
  { id: 'apple-music', label: 'Music streaming, working target (-16 LUFS)', lufs: -16, truePeakMax: -1, note: 'Leave at least 1 dB of headroom; the platform publishes no music LUFS figure.' },
  { id: 'podcast', label: 'Podcast (-16 LKFS, +/-1 dB)', lufs: -16, truePeakMax: -1, note: 'Podcast platforms ask for about -16 LKFS with true peak at or below -1 dB FS.' },
  { id: 'ebu-r128', label: 'Broadcast, EBU R 128 (-23 LUFS)', lufs: -23, truePeakMax: -1, note: 'Programme loudness for European broadcast; true peak at or below -1 dBTP.' },
  { id: 'atsc-a85', label: 'US TV, ATSC A/85 default (-24 LKFS)', lufs: -24, truePeakMax: -2, note: 'Default target without metadata; true peak at or below -2 dBTP.' }
]

export function loudnessPreset(id: string): LoudnessPreset | undefined {
  return LOUDNESS_PRESETS.find((p) => p.id === id)
}

export interface LoudnessPrediction {
  /** Gain normalization applies, dB (negative = turned down). Same rule as the export (normalizeGain). */
  gainDb: number
  /** True when the boost is capped at the normalization maximum, so the target can't be reached. */
  capped: boolean
  text: string
}

/** Predicted change for the measured integrated loudness; null when the mix hasn't been measured or is silent. */
export function predictLoudness(measuredLufs: number | null | undefined, preset: LoudnessPreset): LoudnessPrediction | null {
  if (measuredLufs === null || measuredLufs === undefined) return null
  const gainDb = normalizeGain(measuredLufs, preset.lufs)
  const capped = preset.lufs - measuredLufs > 20
  if (Math.abs(gainDb) < 0.5) return { gainDb: 0, capped: false, text: `Already about ${preset.lufs} LUFS; no change.` }
  if (gainDb < 0) return { gainDb, capped: false, text: `About ${-gainDb} dB quieter to reach ${preset.lufs} LUFS.` }
  const text = capped
    ? `About ${gainDb} dB louder, the most normalization will add; ${preset.lufs} LUFS is out of reach.`
    : `About ${gainDb} dB louder to reach ${preset.lufs} LUFS.`
  return { gainDb, capped, text }
}
