// ST6b (audio protocol 22): LTC reader / leader requests. The native side (native/audio-service/src/LtcPort.h + Main.cpp
// parseLtcRequest) repeats every range check. Rate ids match native Ltc.h rateFromId.
export const LTC_PROTOCOL = 22

/** Rate ids on the wire: 0 23.976, 1 24, 2 25, 3 29.97 drop-frame, 4 29.97 non-drop, 5 30. */
export const LTC_RATES = [
  { id: 0, label: '23.976', num: 24000, den: 1001, nominal: 24, drop: false },
  { id: 1, label: '24', num: 24, den: 1, nominal: 24, drop: false },
  { id: 2, label: '25', num: 25, den: 1, nominal: 25, drop: false },
  { id: 3, label: '29.97 DF', num: 30000, den: 1001, nominal: 30, drop: true },
  { id: 4, label: '29.97 NDF', num: 30000, den: 1001, nominal: 30, drop: false },
  { id: 5, label: '30', num: 30, den: 1, nominal: 30, drop: false },
] as const
export type LtcRateId = (typeof LTC_RATES)[number]['id']
export const LTC_MAX_OFFSET_FRAMES = 2591999 // < one day at 30 fps; the engine wraps per rate

export const LTC_FIELDS: Record<string, string[]> = {
  ltcSet: ['reader', 'readerChannel', 'leader', 'leaderChannel', 'rate', 'userBits', 'level', 'offsetFrames', 'loopback'],
  ltcPull: [],
}

export type LtcRequest =
  | { type: 'ltcSet'; id: number; reader?: boolean; readerChannel?: number; leader?: boolean; leaderChannel?: number; rate?: LtcRateId; userBits?: number; level?: number; offsetFrames?: number; loopback?: boolean }
  | { type: 'ltcPull'; id: number }

type Bad = { ok: false; error: string }
const bad = (error: string): Bad => ({ ok: false, error })
const whole = (v: unknown, lo: number, hi: number): boolean => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const optWhole = (m: Record<string, unknown>, k: string, lo: number, hi: number): boolean => m[k] === undefined || whole(m[k], lo, hi)
const flag = (v: unknown): boolean => v === undefined || typeof v === 'boolean'

export function validateLtcRequest(m: Record<string, unknown>): Bad | null {
  if (m['type'] === 'ltcPull') return null
  if (!flag(m['reader'])) return bad('bad reader')
  if (!flag(m['leader'])) return bad('bad leader')
  if (!flag(m['loopback'])) return bad('bad loopback')
  if (!optWhole(m, 'readerChannel', 0, 63)) return bad('bad readerChannel')
  if (!optWhole(m, 'leaderChannel', 0, 63)) return bad('bad leaderChannel')
  if (!optWhole(m, 'rate', 0, 5)) return bad('bad rate')
  if (!optWhole(m, 'userBits', 0, 0xffffffff)) return bad('bad userBits')
  if (!optWhole(m, 'offsetFrames', 0, LTC_MAX_OFFSET_FRAMES)) return bad('bad offsetFrames')
  const level = m['level']
  if (level !== undefined && !(typeof level === 'number' && Number.isFinite(level) && level >= 0 && level <= 1)) return bad('level out of range')
  return null
}

export interface LtcFrameWire { tc: [number, number, number, number]; userBits: number; dir: 1 | -1; drop: boolean; parityOk: boolean; hostNs: number; frameSamples: number }
export interface LtcState {
  frames: LtcFrameWire[]
  reader: boolean; readerChannel: number; leader: boolean; leaderChannel: number; loopback: boolean
  rate: LtcRateId; userBits: number; level: number; offsetFrames: number
  decoded: number; dropped: number; errors: number; dropouts: number; leaderRunning: boolean; leaderFrame: number; nowHostNs: number
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Parses an ltcSet / ltcPull reply; null when malformed (the caller treats that as a protocol error). */
export function parseLtcState(v: unknown): LtcState | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  if (!Array.isArray(o['frames'])) return null
  const frames: LtcFrameWire[] = []
  for (const f of o['frames'] as unknown[]) {
    if (typeof f !== 'object' || f === null) return null
    const r = f as Record<string, unknown>
    const tc = r['tc']
    if (!Array.isArray(tc) || tc.length !== 4 || !tc.every((x) => whole(x, 0, 59))) return null
    if (!fin(r['userBits']) || (r['dir'] !== 1 && r['dir'] !== -1) || typeof r['drop'] !== 'boolean' || typeof r['parityOk'] !== 'boolean' || !fin(r['hostNs']) || !fin(r['frameSamples'])) return null
    frames.push({ tc: tc as [number, number, number, number], userBits: r['userBits'], dir: r['dir'], drop: r['drop'], parityOk: r['parityOk'], hostNs: r['hostNs'], frameSamples: r['frameSamples'] })
  }
  for (const k of ['reader', 'leader', 'loopback', 'leaderRunning']) if (typeof o[k] !== 'boolean') return null
  for (const k of ['readerChannel', 'leaderChannel', 'rate', 'userBits', 'level', 'offsetFrames', 'decoded', 'dropped', 'errors', 'dropouts', 'leaderFrame', 'nowHostNs']) if (!fin(o[k])) return null
  if (!whole(o['rate'], 0, 5)) return null
  return {
    frames,
    reader: o['reader'] as boolean, readerChannel: o['readerChannel'] as number, leader: o['leader'] as boolean, leaderChannel: o['leaderChannel'] as number,
    loopback: o['loopback'] as boolean, rate: o['rate'] as LtcRateId, userBits: o['userBits'] as number, level: o['level'] as number, offsetFrames: o['offsetFrames'] as number,
    decoded: o['decoded'] as number, dropped: o['dropped'] as number, errors: o['errors'] as number, dropouts: o['dropouts'] as number,
    leaderRunning: o['leaderRunning'] as boolean, leaderFrame: o['leaderFrame'] as number, nowHostNs: o['nowHostNs'] as number,
  }
}
