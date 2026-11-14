/**
 * Automation snapshot on the audio protocol (DAW-E7c cp2, design docs/spec/2026-11-12-automation-native-apply.md section 2).
 * JSON frames are capped at 64 KiB, so a snapshot travels as ordered `setAutomation` parts. Main validates the whole
 * snapshot with `snapshotProblem`, maps it to engine addresses (`toWireLanes`: master -> "@master", plugin slot id -> the
 * service insert position) and splits it (`automationParts`); the service reassembles and validates again (the native code
 * mirrors `AutomationStager`). Pure: no IO.
 */
import { MAX_INSERTS, MAX_INSERT_PARAMS } from '../audioInserts'
import { SNAPSHOT_CAPS, SNAPSHOT_KINDS, buildAutomationSnapshot, isInsertKind, snapshotKindRange, snapshotProblem, type AutomationSnapshot, type SnapshotKind } from './automationSnapshot'
import type { MusicSection } from './model'
import { TempoMap } from './timebase'

export const MASTER_TRACK = '@master'
/** Hosted effect insert positions per chain (service `pluginSlot*` slot 0..3). */
export const MAX_WIRE_POS = 3
export const MAX_AUTOMATION_PARTS = 512
/** Bytes of JSON one part may take (the 64 KiB frame cap `MAX_JSON_BYTES` minus room for the envelope and the request id;
 *  literal here because audioProtocol imports this module). */
export const PART_BYTES = 64 * 1024 - 2048
/** Points of one lane in one part (protocol arrays hold at most 4096 numbers: 1365 triples). */
export const MAX_PART_POINTS = 1365

export interface WireLane {
  /** Index of the lane in the whole snapshot (a lane split over parts repeats it). */
  i: number
  /** Graph track id or "@master". */
  track: string
  kind: SnapshotKind
  /** Service insert position of a plugin lane. */
  pos?: number
  param?: number
  pts: number[]
}
export interface AutomationPart { gen: number; part: number; parts: number; lanes: WireLane[] }

/**
 * Engine addresses for the snapshot's lanes. `posOf(chain, slotId)` = the service insert position of a hosted effect slot,
 * or null when the slot is not running in the service (the lane is then left out: its static value plays).
 */
export function toWireLanes(s: AutomationSnapshot, posOf: (chain: string, slotId: string) => number | null): { lanes: WireLane[]; dropped: number } {
  const lanes: WireLane[] = []
  let dropped = 0
  for (const l of s.lanes) {
    const track = l.track === 'master' ? MASTER_TRACK : l.track
    let pos: number | undefined = l.pos
    if (l.slot !== undefined) {
      const p = posOf(track, l.slot)
      if (p === null || !Number.isInteger(p) || p < 0 || p > MAX_WIRE_POS) { dropped++; continue }
      pos = p
    }
    lanes.push({ i: lanes.length, track, kind: l.kind, ...(pos !== undefined ? { pos } : {}), ...(l.param !== undefined ? { param: l.param } : {}), pts: l.pts })
  }
  return { lanes, dropped }
}

/**
 * Main's view (DAW-E7c cp2): the section's automation as wire lanes. Modes and live overrides are not known in main yet (the
 * mode button and gesture recording UI arrive with DAW-E7d): every lane plays in `read`. Null + reason when the snapshot is
 * unusable (the service then keeps the previous automation).
 */
export function sectionAutomationWire(section: MusicSection, posOf: (chain: string, slotId: string) => number | null): { lanes: WireLane[]; dropped: number } | { error: string } {
  let tempo: TempoMap | undefined
  try { tempo = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) } catch { tempo = undefined }
  const snap = buildAutomationSnapshot(section, { gen: 0, tempo })
  const p = snapshotProblem(snap)
  return p ? { error: p } : toWireLanes(snap, posOf)
}

const headerBytes =(l: WireLane): number => JSON.stringify({ ...l, pts: [] }).length
const POINT_BYTES_MAX = 3 * 24 + 3 // three numbers of at most 24 characters plus commas

/** Splits wire lanes into ordered parts of at most `maxBytes` JSON each (points are cut on whole triples). Null = too many parts. */
export function automationParts(gen: number, lanes: readonly WireLane[], maxBytes = PART_BYTES): AutomationPart[] | null {
  const parts: AutomationPart[] = []
  let cur: WireLane[] = []
  let used = 64 // envelope: type, id, gen, part, parts
  const flush = (): void => { parts.push({ gen, part: parts.length, parts: 0, lanes: cur }); cur = []; used = 64 }
  for (const l of lanes) {
    let at = 0
    const n = l.pts.length / 3
    do {
      const head = headerBytes(l) + 1
      if (used + head + POINT_BYTES_MAX > maxBytes && cur.length > 0) flush()
      // exact size of the triples that fit (numbers stringify the same way in JSON.stringify)
      let bytes = used + head
      let take = 0
      while (at + take < n && take < MAX_PART_POINTS) {
        const k = (at + take) * 3
        const t = String(l.pts[k]).length + String(l.pts[k + 1]).length + String(l.pts[k + 2]).length + 3
        if (bytes + t > maxBytes && take > 0) break
        bytes += t
        take++
      }
      cur.push({ ...l, pts: l.pts.slice(at * 3, (at + take) * 3) })
      used = bytes
      at += take
      if (at < n) flush()
    } while (at < n)
  }
  if (cur.length > 0 || parts.length === 0) flush()
  if (parts.length > MAX_AUTOMATION_PARTS) return null
  for (const p of parts) p.parts = parts.length
  return parts
}

/** Whole-snapshot check of the wire form (the same rules as `snapshotProblem`, plus addresses and no duplicate lane). */
export function wireLanesProblem(lanes: readonly WireLane[]): string | null {
  const asSnapshot = {
    gen: 0,
    lanes: lanes.map((l) => ({
      track: l.track,
      kind: l.kind,
      ...(l.pos !== undefined ? (isInsertKind(l.kind) ? { pos: l.pos } : { slot: `p${l.pos}` }) : {}),
      ...(l.param !== undefined ? { param: l.param } : {}),
      pts: l.pts
    }))
  }
  const p = snapshotProblem(asSnapshot)
  if (p) return p
  const seen = new Set<string>()
  for (const l of lanes) {
    if (l.pos !== undefined && !isInsertKind(l.kind) && (!Number.isInteger(l.pos) || l.pos < 0 || l.pos > MAX_WIRE_POS)) return 'lane position is invalid'
    const key = `${l.track}|${l.kind}|${l.pos ?? ''}|${l.param ?? ''}`
    if (seen.has(key)) return 'duplicate lane'
    seen.add(key)
  }
  return null
}

const isId = (x: unknown): boolean => typeof x === 'string' && x.length > 0 && x.length <= 64
const whole = (x: unknown, lo: number, hi: number): boolean => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi

/** Shape check of the points of ONE wire lane part (each triple: whole sample, value in range, hold flag 0 or 1). */
function partPointsProblem(pts: unknown[], r: { min: number; max: number }): string | null {
  for (let k = 0; k < pts.length; k += 3) {
    const v = pts[k + 1]
    if (!Number.isSafeInteger(pts[k]) || (pts[k] as number) < 0) return 'point samples must be whole and increasing'
    if (typeof v !== 'number' || !Number.isFinite(v) || v < r.min || v > r.max) return 'point value is out of range'
    if (pts[k + 2] !== 0 && pts[k + 2] !== 1) return 'point hold flag is invalid'
  }
  return null
}

/** Shape check of ONE wire lane of a `setAutomation` part. */
function partLaneProblem(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return 'a lane is not an object'
  const l = raw as Record<string, unknown>
  for (const k of Object.keys(l)) if (!['i', 'track', 'kind', 'pos', 'param', 'pts'].includes(k)) return `unknown lane field ${k}`
  if (!whole(l['i'], 0, SNAPSHOT_CAPS.lanes - 1)) return 'lane index is invalid'
  if (!isId(l['track'])) return 'lane track is invalid'
  if (!(SNAPSHOT_KINDS as readonly unknown[]).includes(l['kind'])) return 'lane kind is invalid'
  const insert = isInsertKind(l['kind'])
  const slotted = insert || l['kind'] === 'pluginMix' || l['kind'] === 'pluginParam'
  if (slotted !== (l['pos'] !== undefined) || (l['pos'] !== undefined && !whole(l['pos'], 0, insert ? MAX_INSERTS - 1 : MAX_WIRE_POS))) return 'lane position is invalid'
  const named = l['kind'] === 'pluginParam' || l['kind'] === 'insertParam'
  if (named !== (l['param'] !== undefined) || (l['param'] !== undefined && !whole(l['param'], 0, l['kind'] === 'insertParam' ? MAX_INSERT_PARAMS - 1 : 0xffffffff))) return 'lane param is invalid'
  const pts = l['pts']
  if (!Array.isArray(pts) || pts.length === 0 || pts.length % 3 !== 0 || pts.length / 3 > MAX_PART_POINTS) return 'lane points are invalid'
  return partPointsProblem(pts, snapshotKindRange(l['kind'] as SnapshotKind))
}

/** Shape check of ONE `setAutomation` request part (protocol validation; the whole snapshot is checked on reassembly). */
export function automationPartProblem(m: Record<string, unknown>): string | null {
  if (!Number.isSafeInteger(m['gen']) || (m['gen'] as number) < 0) return 'gen is invalid'
  if (!whole(m['parts'], 1, MAX_AUTOMATION_PARTS) || !whole(m['part'], 0, (m['parts'] as number) - 1)) return 'part is invalid'
  const lanes = m['lanes']
  if (!Array.isArray(lanes) || lanes.length > SNAPSHOT_CAPS.lanes) return 'lanes are missing or too many'
  for (const raw of lanes as unknown[]) {
    const bad = partLaneProblem(raw)
    if (bad) return bad
  }
  return null
}

/**
 * Reference reassembly (the service's staging mirrors it). `add` returns the committed lanes on the last part, 'more' while
 * parts are missing, or an error (the staging is then dropped: the next stream must start at part 0).
 */
export class AutomationStager {
  private gen = -1
  private next = 0
  private lanes: WireLane[] = []
  private points = 0

  add(p: AutomationPart): { lanes: WireLane[] } | 'more' | { error: string } {
    if (p.part === 0) this.reset(p.gen)
    else if (p.gen !== this.gen || p.part !== this.next) return this.fail('automation part out of order')
    for (const l of p.lanes) {
      const last = this.lanes[this.lanes.length - 1]
      if (last && l.i === last.i) {
        if (l.track !== last.track || l.kind !== last.kind || l.pos !== last.pos || l.param !== last.param) return this.fail('lane header changed between parts')
        if (last.pts.length / 3 + l.pts.length / 3 > SNAPSHOT_CAPS.pointsPerLane) return this.fail('lane points are invalid')
        last.pts.push(...l.pts)
      } else {
        if (l.i !== this.lanes.length || this.lanes.length >= SNAPSHOT_CAPS.lanes) return this.fail('lane index is invalid')
        this.lanes.push({ ...l, pts: [...l.pts] })
      }
      this.points += l.pts.length / 3
      if (this.points > SNAPSHOT_CAPS.totalPoints) return this.fail('too many points')
    }
    this.next++
    if (this.next < p.parts) return 'more'
    const done = this.lanes
    this.reset(-1)
    const e = wireLanesProblem(done)
    return e ? { error: e } : { lanes: done }
  }

  private reset(gen: number): void { this.gen = gen; this.next = 0; this.lanes = []; this.points = 0 }
  private fail(error: string): { error: string } { this.reset(-1); return { error } }
}

/** Content key of a wire snapshot (main skips a send whose lanes equal the last sent ones). FNV-1a over the JSON. */
export function wireKey(lanes: readonly WireLane[]): string {
  const s = JSON.stringify(lanes)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0
  return `${s.length}:${h.toString(16)}`
}
