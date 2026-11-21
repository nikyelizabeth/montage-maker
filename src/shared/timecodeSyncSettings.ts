/**
 * ST6c cp1: timecode sync settings (per profile, app-wide; never in a project). Additive: a missing or older stored value
 * loads as the defaults (sync Off), unknown keys are dropped. Behaviour contract: docs/spec/timecode-sync.md.
 * Pure: no Electron, no IO. Main validates every value from the window with `validateTimecodeSyncSettings`.
 */
import { LTC_MAX_OFFSET_FRAMES, LTC_RATES, type LtcRateId } from './ltcProtocol'
import { DEFAULT_CHASE, formatTc, frameCountToTc, tcToFrameCount, type ChaseResolve, type ChaseSettings } from './music/timecodeChase'

export type TimecodeSyncSource = 'off' | 'ltc' | 'mtc'

export interface TimecodeSyncSettings {
  /** Follow source. Off by default (video-only projects never start the audio service for sync). */
  source: TimecodeSyncSource
  /** LTC reader: input channel index on the audio device (0-based). */
  ltcInputChannel: number
  /** MTC follower: MIDI input device id (null = none chosen). */
  mtcInputId: string | null
  /** LTC leader: writes LTC on one output channel while the transport plays (the channel is overwritten, never mixed). */
  leader: boolean
  leaderChannel: number
  /** 32 user bits carried in every LTC frame. */
  userBits: number
  /** Leader level, linear peak 0..1 (0.25 ~ -12 dBFS). */
  level: number
  /** MTC leader: quarter frames + full frame on locate to a MIDI output (cp3). */
  mtcLeader: boolean
  mtcOutputId: string | null
  /** ST6a: MIDI Clock leader (Start/Continue/Stop, Song Position, 24 ppqn pulses from the project tempo) to a MIDI output. Off by default. */
  clockLeader: boolean
  clockOutputId: string | null
  /** ST6a: MIDI Clock follower input (tempo/start/stop/SPP from another device). Off by default. */
  clockFollower: boolean
  clockInputId: string | null
  chase: ChaseSettings
}

export const DEFAULT_TIMECODE_SYNC_SETTINGS: TimecodeSyncSettings = {
  source: 'off', ltcInputChannel: 0, mtcInputId: null, leader: false, leaderChannel: 1, userBits: 0, level: 0.25,
  mtcLeader: false, mtcOutputId: null, clockLeader: false, clockOutputId: null, clockFollower: false, clockInputId: null, chase: { ...DEFAULT_CHASE },
}

export const TIMECODE_SYNC_LIMITS = {
  channel: [0, 63], sourceOffsetMs: [-1000, 1000], freewheelFrames: [1, 250], jumpThresholdFrames: [1, 250], lockFrames: [1, 30],
} as const

const MAX_ID = 256
const SOURCES: readonly TimecodeSyncSource[] = ['off', 'ltc', 'mtc']
const RESOLVES: readonly ChaseResolve[] = ['jump', 'varispeed']

const plain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const id = (v: unknown): v is string | null => v === null || (typeof v === 'string' && v.length > 0 && v.length <= MAX_ID)

function validateChase(v: unknown): ChaseSettings | null {
  if (!plain(v)) return null
  const L = TIMECODE_SYNC_LIMITS
  if (!whole(v['rate'], 0, 5)) return null
  if (!whole(v['startOffsetFrames'], 0, LTC_MAX_OFFSET_FRAMES)) return null
  if (!num(v['sourceOffsetMs'], L.sourceOffsetMs[0], L.sourceOffsetMs[1])) return null
  if (!whole(v['freewheelFrames'], L.freewheelFrames[0], L.freewheelFrames[1])) return null
  if (!whole(v['jumpThresholdFrames'], L.jumpThresholdFrames[0], L.jumpThresholdFrames[1])) return null
  if (!RESOLVES.includes(v['resolve'] as ChaseResolve)) return null
  if (!whole(v['lockFrames'], L.lockFrames[0], L.lockFrames[1])) return null
  return {
    rate: v['rate'] as LtcRateId, startOffsetFrames: v['startOffsetFrames'], sourceOffsetMs: v['sourceOffsetMs'], freewheelFrames: v['freewheelFrames'],
    jumpThresholdFrames: v['jumpThresholdFrames'], resolve: v['resolve'] as ChaseResolve, lockFrames: v['lockFrames'],
  }
}

/** Strict: a complete, in-range value (what the window sends) or null. Returns a fresh object with only known keys. */
export function validateTimecodeSyncSettings(v: unknown): TimecodeSyncSettings | null {
  if (!plain(v)) return null
  const [lo, hi] = TIMECODE_SYNC_LIMITS.channel
  if (!SOURCES.includes(v['source'] as TimecodeSyncSource)) return null
  if (!whole(v['ltcInputChannel'], lo, hi) || !whole(v['leaderChannel'], lo, hi)) return null
  if (!id(v['mtcInputId']) || !id(v['mtcOutputId'])) return null
  if (typeof v['leader'] !== 'boolean' || typeof v['mtcLeader'] !== 'boolean') return null
  if (!whole(v['userBits'], 0, 0xffffffff)) return null
  if (!num(v['level'], 0, 1)) return null
  // ST6a fields are additive: absent (an older stored value or window) means Off; present must be valid.
  const clockLeader = v['clockLeader'] ?? false
  const clockOutputId = v['clockOutputId'] ?? null
  const clockFollower = v['clockFollower'] ?? false
  const clockInputId = v['clockInputId'] ?? null
  if (typeof clockLeader !== 'boolean' || !id(clockOutputId) || typeof clockFollower !== 'boolean' || !id(clockInputId)) return null
  const chase = validateChase(v['chase'])
  if (!chase) return null
  return {
    clockLeader, clockOutputId, clockFollower, clockInputId,
    source: v['source'] as TimecodeSyncSource, ltcInputChannel: v['ltcInputChannel'], mtcInputId: v['mtcInputId'], leader: v['leader'],
    leaderChannel: v['leaderChannel'], userBits: v['userBits'], level: v['level'], mtcLeader: v['mtcLeader'], mtcOutputId: v['mtcOutputId'], chase,
  }
}

/**
 * Lenient load of a stored value: missing keys (older versions) take the defaults; an invalid stored value loads as the
 * defaults with a notice (sync Off, never a half-applied setting).
 */
export function loadTimecodeSyncSettings(stored: unknown): { settings: TimecodeSyncSettings; notice?: string } {
  const D = DEFAULT_TIMECODE_SYNC_SETTINGS
  if (stored === null || stored === undefined) return { settings: { ...D, chase: { ...D.chase } } }
  const merged = plain(stored) ? { ...D, ...stored, chase: { ...D.chase, ...(plain(stored['chase']) ? stored['chase'] : {}) } } : null
  const ok = validateTimecodeSyncSettings(merged)
  if (ok) return { settings: ok }
  return { settings: { ...D, chase: { ...D.chase } }, notice: 'Timecode sync settings could not be read and were reset (sync is Off).' }
}

/** "hh:mm:ss:ff" (or ';' before the frames) -> frame count since midnight at `rate`; null when not a valid timecode. */
export function parseTimecodeText(text: string, rate: LtcRateId): number | null {
  const m = /^\s*(\d{1,2})[:.](\d{1,2})[:.](\d{1,2})[:;.](\d{1,2})\s*$/.exec(text)
  if (!m) return null
  const [h, mi, s, f] = [m[1], m[2], m[3], m[4]].map(Number) as [number, number, number, number]
  const r = LTC_RATES[rate]
  if (h > 23 || mi > 59 || s > 59 || f >= r.nominal) return null
  if (r.drop && s === 0 && f < 2 && mi % 10 !== 0) return null // dropped frame numbers do not exist
  return tcToFrameCount([h, mi, s, f], rate)
}

export function formatTimecodeFrames(frames: number, rate: LtcRateId): string {
  return formatTc(frameCountToTc(frames, rate), LTC_RATES[rate].drop)
}

/** Leader level choices (dBFS peak) and their linear value. */
export const LEADER_LEVELS_DB = [-24, -18, -12, -6] as const
export const dbToLevel = (db: number): number => Math.round(10 ** (db / 20) * 10000) / 10000
export const levelToDb = (level: number): number => (level > 0 ? Math.round(20 * Math.log10(level)) : -Infinity)

/** True when anything needs the pumps: a follow source, the LTC leader or the MTC leader. */
export function timecodeSyncActive(s: TimecodeSyncSettings): boolean {
  return s.source !== 'off' || s.leader || s.mtcLeader || s.clockLeader || s.clockFollower
}
