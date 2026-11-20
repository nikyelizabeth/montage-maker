/**
 * MX-1: per-track meter reports from the native audio service (post-fader and pre-fader peak and RMS per channel since the
 * previous report, measured on whole blocks by the audio thread). This module only validates and reduces them; nothing here touches the audio path.
 */
import { peakHold, type PeakHold } from './musicUi'
import { sanitizeInsertGr, sanitizePluginGr } from './audioProtocol'

/** Linear peak and RMS per channel (0..MAX_LEVEL, 1 = 0 dBFS). */
export interface ChannelLevels { peakL: number; peakR: number; rmsL: number; rmsR: number }

/**
 * `gr`: MX5a gain reduction (dB, <= 0) per insert position; absent when no insert reports any. `pre`: the same levels taken
 * just before the fader (live while muted or at -inf); absent when the service does not meter pre-fader.
 */
export interface TrackMeter extends ChannelLevels { id: string; gr?: number[]; pgr?: (number | null)[]; pre?: ChannelLevels }

const MAX_TRACKS = 256
const MAX_LEVEL = 1000 // linear; far above any real level, only to bound garbage

const lvl = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(MAX_LEVEL, Math.max(0, x)) : 0)
const PRE_KEYS = ['prePeakL', 'prePeakR', 'preRmsL', 'preRmsR'] as const

const LEVEL_KEYS = ['peakL', 'peakR', 'rmsL', 'rmsR'] as const
const isNum = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x)

/**
 * Pre-fader levels only when all four fields are numbers: a partial record means an older or broken report, not silence.
 * Reads the service's flat fields (prePeakL...) or an already sanitized `pre` object (main sanitizes, then the renderer and the
 * mixer pop-out relay sanitize the same data again).
 */
function preLevels(o: Record<string, unknown>): ChannelLevels | undefined {
  if (PRE_KEYS.every((k) => isNum(o[k]))) return { peakL: lvl(o['prePeakL']), peakR: lvl(o['prePeakR']), rmsL: lvl(o['preRmsL']), rmsR: lvl(o['preRmsR']) }
  const p = o['pre']
  if (!p || typeof p !== 'object' || Array.isArray(p)) return undefined
  const q = p as Record<string, unknown>
  if (!LEVEL_KEYS.every((k) => isNum(q[k]))) return undefined
  return { peakL: lvl(q['peakL']), peakR: lvl(q['peakR']), rmsL: lvl(q['rmsL']), rmsR: lvl(q['rmsR']) }
}

/** Whether a report shows the service meters pre-fader (any track carries the pre fields). */
export const reportsPreFader = (tracks: readonly TrackMeter[]): boolean => tracks.some((t) => t.pre !== undefined)

/** Validates the `tracks` array of a meters event. Anything malformed is dropped, never thrown. */
export function sanitizeTrackMeters(raw: unknown): TrackMeter[] {
  if (!Array.isArray(raw)) return []
  const out: TrackMeter[] = []
  for (const r of raw.slice(0, MAX_TRACKS)) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    if (typeof o['id'] !== 'string' || o['id'].length === 0 || o['id'].length > 128) continue
    const gr = sanitizeInsertGr(o['gr'])
    const pgr = sanitizePluginGr(o['pgr'])
    const pre = preLevels(o)
    out.push({ id: o['id'], peakL: lvl(o['peakL']), peakR: lvl(o['peakR']), rmsL: lvl(o['rmsL']), rmsR: lvl(o['rmsR']), ...(gr ? { gr } : {}), ...(pgr ? { pgr } : {}), ...(pre ? { pre } : {}) })
  }
  return out
}

export const linToDb = (v: number): number => (v > 0.00001 ? 20 * Math.log10(v) : -Infinity)

/**
 * What a strip shows for one track. `clip` stays set until the user resets it (a click on the clip indicator). `clips` counts
 * the clip events (each time the track starts clipping again) and `maxDb` is the highest peak since the reset: neither decays.
 */
export interface StripLevel {
  peakDbL: number
  peakDbR: number
  rmsDb: number
  hold: PeakHold
  clip: boolean
  clips: number
  maxDb: number
  /** Whether the latest report was at or above full scale (an edge detector for `clips`). */
  over: boolean
  /** MX5a: the deepest gain reduction (dB, <= 0) among the track's inserts in the latest report; 0 = none. */
  grDb: number
  /** Pre-fader peak (dBFS) per channel and RMS (dBFS, louder channel) of the latest report; null when the service sent none. */
  pre: { peakDbL: number; peakDbR: number; rmsDb: number } | null
}

export const SILENT_LEVEL: StripLevel = { peakDbL: -Infinity, peakDbR: -Infinity, rmsDb: -Infinity, hold: { db: -Infinity, at: 0 }, clip: false, clips: 0, maxDb: -Infinity, over: false, grDb: 0, pre: null }

/** Next strip state from a report (or from silence when the track sent none). The peak is the report's true sample peak. */
export function nextStripLevel(prev: StripLevel, m: TrackMeter | null, now: number): StripLevel {
  const peakDbL = m ? linToDb(m.peakL) : -Infinity
  const peakDbR = m ? linToDb(m.peakR) : -Infinity
  const rmsDb = m ? linToDb(Math.max(m.rmsL, m.rmsR)) : -Infinity
  const top = Math.max(peakDbL, peakDbR)
  const over = m !== null && Math.max(m.peakL, m.peakR) >= 1
  return {
    peakDbL,
    peakDbR,
    rmsDb,
    hold: peakHold(prev.hold, top, now),
    clip: prev.clip || over,
    clips: prev.clips + (over && !prev.over ? 1 : 0),
    maxDb: Math.max(prev.maxDb, top),
    over,
    grDb: Math.min(0, ...(m?.gr ?? []), ...(m?.pgr ?? []).filter((v): v is number => v !== null)), // MX5d: deepest of built-in and plugin-reported
    pre: m?.pre ? { peakDbL: linToDb(m.pre.peakL), peakDbR: linToDb(m.pre.peakR), rmsDb: linToDb(Math.max(m.pre.rmsL, m.pre.rmsR)) } : null
  }
}

/** Clicking the clip indicator clears the latch, the clip count, the max-peak readout and the peak hold. */
export function resetStripLevel(prev: StripLevel): StripLevel {
  return { ...prev, clip: false, clips: 0, maxDb: -Infinity, hold: { db: -Infinity, at: 0 } }
}
