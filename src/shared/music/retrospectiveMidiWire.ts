/** Retrospective MIDI record, engine contract (protocol 40): parse `midiRetroRead` replies, place history packets on the
 * output clock, and feed them into the per-track RAM rings of retrospectiveMidi.ts.
 * Threads: control side only (main). The native ring (MidiRetroRing.h) is filled by the MIDI callback, wait-free; reads here are
 * non-destructive, so a capture never changes the native history either. Nothing here touches disk; callers clear on lock,
 * project close and locate. Pure apart from the injected `request`; no Electron, devices or clocks of its own.
 */
import { isMusicId } from './check'
import { RETRO_MAX_AGE_SECONDS, RETRO_RING_PACKETS, RetrospectiveMidiRings } from './retrospectiveMidi'
import { parseMidiClockAnchor, type MidiClockAnchor, type MidiInputTimestamp } from '../midiClock'
import { MAX_SAMPLE } from '../audioGraph'

/** Most packets one `midiRetroRead` reply carries (native page size). */
export const RETRO_READ_PAGE = 256
/** Must equal the native RetroRing capacity in MidiPortInput.h. */
export const RETRO_NATIVE_CAPACITY = RETRO_RING_PACKETS

export interface RetroWirePacket extends MidiInputTimestamp { seq: number; data: number[] }
export interface RetroReadReply {
  enabled: boolean; packets: RetroWirePacket[]
  /** Pass as the next `since`. */ next: number
  /** Next packet number the producer will use. */ end: number
  /** Oldest packet number still held (cleared or overwritten ones are gone). */ oldest: number
  /** Packets in range that were mid-write or overwritten during the read. */ skipped: number
  /** Writes dropped because another writer lapped the slot. */ collisions: number
  capacity: number; nowHostNs: number
}

const whole = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const nonNegative = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** Short channel-voice MIDI only (the native input contract): status 0x80-0xEF, 2 bytes for program/channel pressure, else 3. */
export function validRetroBytes(data: unknown): data is number[] {
  if (!Array.isArray(data) || data.length < 2 || data.length > 3 || !data.every(b => Number.isInteger(b) && b >= 0 && b <= 255)) return false
  const status = data[0] as number
  if (status < 0x80 || status >= 0xf0) return false
  if (data.length !== (((status & 0xe0) === 0xc0) ? 2 : 3)) return false
  return data.slice(1).every(b => (b as number) <= 127)
}

/** Validate a `midiRetroRead` / `midiRetroSet` / `midiRetroClear` reply. Anything malformed is refused whole (null). */
export function parseRetroRead(raw: unknown): RetroReadReply | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  if (typeof r['enabled'] !== 'boolean' || !Array.isArray(r['packets']) || r['packets'].length > RETRO_READ_PAGE) return null
  for (const k of ['next', 'end', 'oldest', 'skipped', 'collisions', 'capacity', 'nowHostNs']) if (!whole(r[k])) return null
  const next = r['next'] as number, end = r['end'] as number, oldest = r['oldest'] as number
  if (oldest > end || next > end || (r['capacity'] as number) < 1) return null
  const packets: RetroWirePacket[] = []
  let prev = -1
  for (const p of r['packets'] as unknown[]) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null
    const q = p as Record<string, unknown>
    if (!whole(q['seq']) || q['seq'] <= prev || q['seq'] >= next || !validRetroBytes(q['data'])) return null
    if (!nonNegative(q['deviceTimeSeconds']) || !nonNegative(q['receivedDeviceTimeSeconds']) || !whole(q['receivedHostNs'])) return null
    prev = q['seq']
    packets.push({ seq: q['seq'], data: [...(q['data'] as number[])], deviceTimeSeconds: q['deviceTimeSeconds'], receivedDeviceTimeSeconds: q['receivedDeviceTimeSeconds'], receivedHostNs: q['receivedHostNs'] })
  }
  return { enabled: r['enabled'] as boolean, packets, next, end, oldest, skipped: r['skipped'] as number, collisions: r['collisions'] as number, capacity: r['capacity'] as number, nowHostNs: r['nowHostNs'] as number }
}

/** Output-clock sample of a history packet. Same mapping as midiInputSample (device-time correction of the receipt time,
 * round to nearest), but the event may be up to RETRO_MAX_AGE_SECONDS old: the anchor itself must still be fresh (10 s).
 * Returns null instead of guessing (stale anchor, inconsistent timestamps, out of range). */
export function retroOutputSample(packet: MidiInputTimestamp, anchor: MidiClockAnchor): number | null {
  if (!parseMidiClockAnchor(anchor) || !anchor.valid || anchor.nowHostNs - anchor.hostTimeNs > 10e9 || !whole(packet.receivedHostNs)) return null
  const { deviceTimeSeconds: device, receivedDeviceTimeSeconds: receipt } = packet
  if (!Number.isFinite(device) || !Number.isFinite(receipt) || device < 0 || receipt < 0 || Math.abs(device - receipt) > 10) return null
  const eventNs = packet.receivedHostNs + Math.round((device - receipt) * 1e9)
  const windowNs = (RETRO_MAX_AGE_SECONDS + 10) * 1e9
  if (!Number.isSafeInteger(eventNs) || eventNs - anchor.hostTimeNs > 10e9 || anchor.hostTimeNs - eventNs > windowNs) return null
  const numerator = BigInt(eventNs - anchor.hostTimeNs) * BigInt(anchor.sampleRate)
  const shifted = numerator + 500000000n
  const rounded = shifted >= 0n ? shifted / 1000000000n : -((-shifted + 999999999n) / 1000000000n)
  const sample = anchor.sample + Number(rounded)
  return Number.isSafeInteger(sample) && sample >= 0 && sample <= MAX_SAMPLE ? sample : null
}

/** One MIDI input feeding one or more tracks' rings (armed or selected tracks only). */
export interface RetroRoute { inputId: string; trackId: string }
type RetroRequest =
  | { type: 'midiRetroSet'; deviceId: string; on: boolean }
  | { type: 'midiRetroRead'; deviceId: string; since: number }
  | { type: 'midiRetroClear'; deviceId: string }
  | { type: 'midiClock' }
/** Injected service call: resolves with the reply result, rejects on an error reply or a lost service. */
export type RetroRequester = (req: RetroRequest) => Promise<unknown>
/** Maps an output-clock sample to a timeline sample (main's transport mapping), or null to drop the packet (e.g. before the
 * last locate). While the transport is stopped any monotonic mapping is fine: capture then places the phrase at the playhead. */
export type RetroTimelineMap = (outputSample: number) => number | null

export interface RetroFeedStats { packets: number; dropped: number; skipped: number; collisions: number; lost: number }

/** Control-side pump from the native history rings into RetrospectiveMidiRings. Serialised; never throws from `poll`
 * on a malformed reply (the reply is counted as lost and the history read again on the next poll). */
export class RetroMidiFeed {
  private readonly request: RetroRequester
  readonly rings: RetrospectiveMidiRings
  private routes: RetroRoute[] = []
  private since = new Map<string, number>()
  private tail: Promise<unknown> = Promise.resolve()
  private value: RetroFeedStats = { packets: 0, dropped: 0, skipped: 0, collisions: 0, lost: 0 }

  constructor(request: RetroRequester, sampleRate: number) {
    this.request = request
    this.rings = new RetrospectiveMidiRings(sampleRate)
  }

  get stats(): RetroFeedStats { return { ...this.value } }
  get inputs(): string[] { return [...this.since.keys()] }

  private serialize<T>(run: () => Promise<T>): Promise<T> {
    const work = this.tail.then(run); this.tail = work.then(() => {}, () => {}); return work
  }

  /** Replace the routed set. Inputs that leave are switched off (their native history is dropped); new inputs start empty. */
  setRoutes(routes: readonly RetroRoute[]): Promise<void> {
    return this.serialize(async () => {
      const clean = routes.filter(r => typeof r.inputId === 'string' && r.inputId.length > 0 && r.inputId.length <= 1024 && isMusicId(r.trackId))
      const wanted = new Set(clean.map(r => r.inputId))
      for (const id of [...this.since.keys()]) if (!wanted.has(id)) {
        this.since.delete(id)
        await this.request({ type: 'midiRetroSet', deviceId: id, on: false }).catch(() => {})
      }
      for (const id of wanted) if (!this.since.has(id)) {
        const reply = parseRetroRead(await this.request({ type: 'midiRetroSet', deviceId: id, on: true }))
        if (!reply?.enabled) throw new Error('MIDI history could not be turned on for an input')
        this.since.set(id, reply.oldest)
      }
      this.routes = clean.map(r => ({ ...r }))
      this.rings.setTracks([...new Set(clean.map(r => r.trackId))])
    })
  }

  /** Read every routed input to its end and push the packets, merged in time order, into the track rings. */
  poll(toTimeline: RetroTimelineMap): Promise<RetroFeedStats> {
    return this.serialize(async () => {
      if (!this.since.size) return this.stats
      const anchor = parseMidiClockAnchor(await this.request({ type: 'midiClock' }))
      const placed: { sample: number; inputId: string; bytes: number[]; order: number }[] = []
      let order = 0
      for (const [inputId, start] of this.since) {
        let since = start
        // Bounded: the native ring holds at most its capacity, so this many pages always reach the end.
        for (let page = 0; page <= Math.ceil(RETRO_NATIVE_CAPACITY / RETRO_READ_PAGE); page++) {
          const reply = parseRetroRead(await this.request({ type: 'midiRetroRead', deviceId: inputId, since }))
          if (!reply) { this.value.lost++; break }
          this.value.skipped += reply.skipped
          this.value.collisions = Math.max(this.value.collisions, reply.collisions)
          for (const p of reply.packets) {
            const output = anchor ? retroOutputSample(p, anchor) : null
            const sample = output === null ? null : toTimeline(output)
            if (sample === null || !Number.isSafeInteger(sample) || sample < 0) { this.value.dropped++; continue }
            placed.push({ sample, inputId, bytes: p.data, order: order++ })
          }
          since = reply.next
          if (reply.next >= reply.end) break
        }
        this.since.set(inputId, since)
      }
      placed.sort((a, b) => a.sample - b.sample || a.order - b.order)
      for (const p of placed) for (const route of this.routes) if (route.inputId === p.inputId) {
        if (this.rings.push(route.trackId, { sample: p.sample, inputId: p.inputId, bytes: p.bytes })) this.value.packets++
        else this.value.dropped++
      }
      return this.stats
    })
  }

  /** Locate, loop wrap: forget all history (native and RAM rings); routes and the history switch stay on. The RAM rings
   * are cleared first and synchronously; rejects if the service could not clear an input (the caller should then turn
   * retrospective capture off with `dispose`, so a phrase never straddles the time jump). */
  clear(): Promise<void> {
    for (const track of new Set(this.routes.map(r => r.trackId))) this.rings.ring(track)?.clear()
    return this.serialize(async () => {
      for (const track of new Set(this.routes.map(r => r.trackId))) this.rings.ring(track)?.clear()
      for (const id of [...this.since.keys()]) {
        const reply = parseRetroRead(await this.request({ type: 'midiRetroClear', deviceId: id }))
        if (!reply) throw new Error('MIDI history clear was not confirmed')
        this.since.set(id, reply.oldest)
      }
    })
  }

  /** Lock, project close, quit: RAM rings are cleared synchronously first, then every native history is switched off. */
  dispose(): Promise<void> {
    this.rings.clearAll()
    const ids = [...this.since.keys()]
    this.since.clear(); this.routes = []
    return this.serialize(async () => {
      for (const id of ids) await this.request({ type: 'midiRetroSet', deviceId: id, on: false }).catch(() => {})
    })
  }
}
