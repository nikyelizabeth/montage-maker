/**
 * IMM-calibration: N-channel speaker calibration model (pure data + arithmetic, no audio, no IPC, no UI).
 *
 * Extends the L/R/Sub monitor speaker map (src/shared/monitorSpeakers.ts, protocol 37) to any speaker layout of the channel-layout
 * registry (src/shared/music/channelLayout.ts): per speaker a device output, a trim (dB) and a distance delay (ms). The existing
 * stereo `SpeakerMaps` stay the persisted truth for stereo; this model is ADDITIVE (`schema: 1`, optional key) and never rewrites
 * them. `fromLegacySpeakerMap` converts one stereo map into a calibration, `toLegacySpeakerMap` converts back when the layout is
 * 2.0/2.1-shaped, so old stereo Main/Alt maps load unchanged.
 *
 * Safety: the test tone is capped here (TEST_TONE_MAX_DBFS) and the engine must clamp again. Nothing here touches drivers, device
 * gain or OS settings; real-interface claims need an OWNER-PRESENT run.
 */
import { getStandardLayout, layoutChannelCount, type SpeakerLayout, type SpeakerRole } from './music/channelLayout'
import {
  SPEAKER_DELAY_MAX_MS, SPEAKER_MAX_OUTPUT, SPEAKER_TRIM_MAX_DB, SPEAKER_TRIM_MIN_DB, type SpeakerMap
} from './monitorSpeakers'

export const CALIBRATION_SCHEMA = 1
/** Most speakers a calibration may carry (largest registry layout is 11.1.8 = 20 channels). */
export const CALIBRATION_MAX_SPEAKERS = 32
/** Pink-noise test burst: never louder than this, whatever the caller asks (dBFS, before the user's monitor gain). */
export const TEST_TONE_MAX_DBFS = -20
export const TEST_TONE_DEFAULT_DBFS = -30
export const TEST_TONE_MIN_DBFS = -60
/** The burst always ends by itself, so a missed stop cannot leave a tone running. */
export const TEST_TONE_MAX_SECONDS = 10

export interface CalibrationSpeaker {
  /** Registry role of this speaker (from the layout). */
  role: SpeakerRole
  /** Device output channel (0-based); -1 = not played. */
  out: number
  trimDb: number
  delayMs: number
}

export interface SpeakerCalibration {
  schema: typeof CALIBRATION_SCHEMA
  /** Registry layout id (`STANDARD_LAYOUTS`), e.g. '5.1'. */
  layoutId: string
  speakers: CalibrationSpeaker[]
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Default calibration of a layout: speaker i plays device output i, 0 dB, 0 ms. Null for an unknown layout id. */
export function defaultCalibration(layoutId: string): SpeakerCalibration | null {
  const layout = getStandardLayout(layoutId)
  if (!layout) return null
  return {
    schema: CALIBRATION_SCHEMA,
    layoutId,
    speakers: speakerRoles(layout).map((role, i) => ({ role, out: i <= SPEAKER_MAX_OUTPUT ? i : -1, trimDb: 0, delayMs: 0 }))
  }
}

function speakerRoles(layout: SpeakerLayout): SpeakerRole[] {
  const roles: SpeakerRole[] = []
  for (const c of layout.channels) if (c.kind === 'speaker') roles.push(c.role)
  return roles
}

/**
 * Parses untrusted persisted/IPC input against the layout registry. Unknown layout -> null. The speaker list is rebuilt from the
 * layout (roles come from the registry, never from the input), numbers are clamped, a bad output index becomes "not played".
 * Missing speakers fall back to their default; extra or unknown entries are dropped.
 */
export function parseCalibration(raw: unknown): SpeakerCalibration | null {
  if (!isObj(raw) || typeof raw['layoutId'] !== 'string') return null
  const base = defaultCalibration(raw['layoutId'])
  if (!base) return null
  const list = Array.isArray(raw['speakers']) ? raw['speakers'].slice(0, CALIBRATION_MAX_SPEAKERS) : []
  const byRole = new Map<string, Record<string, unknown>>()
  for (const s of list) if (isObj(s) && typeof s['role'] === 'string' && !byRole.has(s['role'])) byRole.set(s['role'], s)
  base.speakers = base.speakers.map((d) => {
    const s = byRole.get(d.role)
    if (!s) return d
    const o = s['out'], t = s['trimDb'], dl = s['delayMs']
    return {
      role: d.role,
      out: typeof o === 'number' && Number.isInteger(o) && o >= -1 && o <= SPEAKER_MAX_OUTPUT ? o : d.out,
      trimDb: typeof t === 'number' && Number.isFinite(t) ? clamp(t, SPEAKER_TRIM_MIN_DB, SPEAKER_TRIM_MAX_DB) : 0,
      delayMs: typeof dl === 'number' && Number.isFinite(dl) ? clamp(dl, 0, SPEAKER_DELAY_MAX_MS) : 0
    }
  })
  return base
}

export interface CalibrationIssue {
  code: 'duplicate-output' | 'no-speaker-played'
  /** Roles involved (duplicate-output) or empty. */
  roles: SpeakerRole[]
  /** The shared device output for a duplicate. */
  out?: number
}

/**
 * Validation beyond clamping: two speakers on the same device output is an issue (they would sum), unless `allowShared` lists
 * both roles (explicit opt-in, e.g. a mono sub fed from L and R). A calibration where nothing is played is an issue too.
 */
export function validateCalibration(c: SpeakerCalibration, allowShared: readonly SpeakerRole[] = []): CalibrationIssue[] {
  const issues: CalibrationIssue[] = []
  const byOut = new Map<number, SpeakerRole[]>()
  for (const s of c.speakers) {
    if (s.out < 0) continue
    byOut.set(s.out, [...(byOut.get(s.out) ?? []), s.role])
  }
  if (byOut.size === 0) issues.push({ code: 'no-speaker-played', roles: [] })
  for (const [out, roles] of byOut) {
    if (roles.length > 1 && !roles.every((r) => allowShared.includes(r))) issues.push({ code: 'duplicate-output', roles, out })
  }
  return issues
}

/** Patch of one speaker (by role) from untrusted input; same clamping as `parseCalibration`. Null if the role is not in the layout. */
export function applyCalibrationPatch(c: SpeakerCalibration, role: unknown, patch: unknown): SpeakerCalibration | null {
  if (typeof role !== 'string' || !isObj(patch) || !c.speakers.some((s) => s.role === role)) return null
  return {
    ...c,
    speakers: c.speakers.map((s) => {
      if (s.role !== role) return s
      const o = patch['out'], t = patch['trimDb'], d = patch['delayMs']
      return {
        ...s,
        out: typeof o === 'number' && Number.isInteger(o) && o >= -1 && o <= SPEAKER_MAX_OUTPUT ? o : s.out,
        trimDb: typeof t === 'number' && Number.isFinite(t) ? clamp(t, SPEAKER_TRIM_MIN_DB, SPEAKER_TRIM_MAX_DB) : s.trimDb,
        delayMs: typeof d === 'number' && Number.isFinite(d) ? clamp(d, 0, SPEAKER_DELAY_MAX_MS) : s.delayMs
      }
    })
  }
}

/** Distance-compensation delays: the farthest speaker gets 0 ms, nearer ones wait (metres in, ms out, clamped to the limit). */
export function delaysFromDistances(metres: Record<string, number>, speedOfSound = 343): Record<string, number> {
  const ds = Object.values(metres).filter((m) => Number.isFinite(m) && m >= 0)
  const far = ds.length ? Math.max(...ds) : 0
  const out: Record<string, number> = {}
  for (const [role, m] of Object.entries(metres)) {
    out[role] = Number.isFinite(m) && m >= 0 ? clamp(((far - m) / speedOfSound) * 1000, 0, SPEAKER_DELAY_MAX_MS) : 0
  }
  return out
}

/** Wire form of one calibration: parallel arrays in layout order (outs, linear trims, delays in ms). */
export interface CalibrationWire {
  layoutId: string
  channels: number
  outs: number[]
  trims: number[]
  delays: number[]
}

export function calibrationWire(c: SpeakerCalibration): CalibrationWire {
  const layout = getStandardLayout(c.layoutId)
  return {
    layoutId: c.layoutId,
    channels: layout ? layoutChannelCount(layout) : c.speakers.length,
    outs: c.speakers.map((s) => s.out),
    trims: c.speakers.map((s) => Math.pow(10, clamp(s.trimDb, SPEAKER_TRIM_MIN_DB, SPEAKER_TRIM_MAX_DB) / 20)),
    delays: c.speakers.map((s) => clamp(s.delayMs, 0, SPEAKER_DELAY_MAX_MS))
  }
}

/** Test-tone request from untrusted input: level capped to TEST_TONE_MAX_DBFS, duration to TEST_TONE_MAX_SECONDS, role must exist. */
export interface TestToneRequest { role: SpeakerRole; levelDbfs: number; seconds: number }

export function cleanTestTone(c: SpeakerCalibration, raw: unknown): TestToneRequest | null {
  if (!isObj(raw) || typeof raw['role'] !== 'string') return null
  const sp = c.speakers.find((s) => s.role === raw['role'])
  if (!sp || sp.out < 0) return null
  const lvl = raw['levelDbfs'], sec = raw['seconds']
  return {
    role: sp.role,
    levelDbfs: typeof lvl === 'number' && Number.isFinite(lvl) ? clamp(lvl, TEST_TONE_MIN_DBFS, TEST_TONE_MAX_DBFS) : TEST_TONE_DEFAULT_DBFS,
    seconds: typeof sec === 'number' && Number.isFinite(sec) ? clamp(sec, 0.25, TEST_TONE_MAX_SECONDS) : 2
  }
}

/** Stereo map -> calibration of layout '2.0' (L, R). The Sub and bass management stay in the legacy map (no 2.1 registry layout). */
export function fromLegacySpeakerMap(m: SpeakerMap): SpeakerCalibration {
  return {
    schema: CALIBRATION_SCHEMA,
    layoutId: '2.0',
    speakers: [
      { role: 'L', out: m.left.out, trimDb: m.left.trimDb, delayMs: m.left.delayMs },
      { role: 'R', out: m.right.out, trimDb: m.right.trimDb, delayMs: m.right.delayMs }
    ]
  }
}

/** Inverse for the stereo case: L and R go back into the legacy map; Sub and bass management come from `base` unchanged. */
export function toLegacySpeakerMap(c: SpeakerCalibration, base: SpeakerMap): SpeakerMap {
  const pick = (role: SpeakerRole, fallback: SpeakerMap['left']): SpeakerMap['left'] => {
    const s = c.speakers.find((x) => x.role === role)
    return s ? { out: s.out, trimDb: s.trimDb, delayMs: s.delayMs } : fallback
  }
  return { ...base, left: pick('L', base.left), right: pick('R', base.right) }
}
