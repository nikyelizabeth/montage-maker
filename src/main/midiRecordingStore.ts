/** D3a storage checkpoint. Main/control-thread only; no IPC/UI or capture enablement.
 * Reuses existing MMENC2 primitives. Protected context/packets never reach disk as plaintext.
 * Acknowledgements follow fsync. Recovery returns a verified prefix and never repairs/deletes input.
 */
import { open, mkdir, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import type { BufferKey } from './crypto'
import { cryptoBackend } from './vault/cryptoBackend'
import { encryptChunked, decryptChunked, parseHeader } from './chunked'
import { isMusicId, isSample } from '../shared/music/check'
import { TempoMap, SAMPLE_RATES, type TempoMapData } from '../shared/music/timebase'
import { MIDI_TAKE_PACKET_CAP, validateRecordedMidiPacket, type RecordedMidiPacket, type MidiTakeWindow } from '../shared/music/midiRecording'
import { validMidiDeviceId } from '../shared/midiDevices'

export type MidiJournalProtection = { protected: false } | { protected: true; domain: string; key: () => BufferKey | null }
export interface MidiJournalContext {
  formatVersion: 1; projectToken: string; sampleRate: number; tempo: TempoMapData
  outputStartSample: number; projectStartSample: number
  routes: { inputId: string; trackId: string }[]
  /** Required by production placement; old experiment journals without it remain recoverable, never auto-placed. */
  projectGeneration?: number
  punchWindow?: { startSample: number; endSample: number }
  [unknown: string]: unknown
}
export type MidiJournalRecord =
  | { type: 'begin'; context: MidiJournalContext }
  | { type: 'packets'; packets: RecordedMidiPacket[]; lease?: { inputId: string; id: number } }
  | { type: 'pass'; outputSample: number; projectSample: number; pass: number }
  | { type: 'end'; outputSample: number; reason: MidiTakeWindow['endReason'] }
export interface MidiJournalRecovery {
  id: string; context: MidiJournalContext | null; records: MidiJournalRecord[]
  packetCount: number; verifiedBytes: number; complete: boolean; interrupted: boolean
  endReason: MidiTakeWindow['endReason'] | null; locked: boolean; problem: string | null
}
const MAGIC = Buffer.from('MMMIDI1\n')
const HEADER_BYTES = 41, HASH_BYTES = 32, MAX_BODY_BYTES = 1024 * 1024, MAX_FILE_BYTES = 64 * 1024 * 1024, MAX_RECORDS = 65_536
const ID = /^[0-9a-f]{32}$/
const hash = (data: Buffer): Buffer => createHash('sha256').update(data).digest()
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
function need(ok: unknown, message: string): asserts ok { if (!ok) throw new Error(message) }
/** A usable domain key: 32 raw bytes or a still-live backend handle. */
function validKey(k: BufferKey | null): k is BufferKey {
  return Buffer.isBuffer(k) ? k.length === 32 : !!k && cryptoBackend.isLive(k)
}

/** True while `current` is the same key authority as `held` (equal bytes, or the same live handle). */
function sameAuthority(current: BufferKey | null, held: BufferKey): boolean {
  if (!current) return false
  if (Buffer.isBuffer(held)) return Buffer.isBuffer(current) && current.equals(held)
  return !Buffer.isBuffer(current) && cryptoBackend.isLive(held) && current.h === held.h && current.epoch === held.epoch && current.domainId === held.domainId
}

function checkScope(scope: MidiJournalProtection): void {
  need(scope && typeof scope.protected === 'boolean', 'Invalid MIDI journal protection')
  if (scope.protected) need(ID.test(scope.domain) && typeof scope.key === 'function', 'Invalid MIDI journal key domain')
}
function ownScope(scope: MidiJournalProtection): MidiJournalProtection {
  checkScope(scope)
  return scope.protected ? { protected: true, domain: scope.domain, key: scope.key } : { protected: false }
}
export function validateMidiJournalContext(value: unknown): MidiJournalContext {
  need(object(value) && value.formatVersion === 1 && isMusicId(value.projectToken), 'Unsupported MIDI context or project identity')
  need((SAMPLE_RATES as readonly unknown[]).includes(value.sampleRate) && isSample(value.outputStartSample) && isSample(value.projectStartSample), 'Invalid MIDI context clock')
  need(value.projectGeneration === undefined || (typeof value.projectGeneration === 'number' && Number.isSafeInteger(value.projectGeneration) && value.projectGeneration >= 0), 'Invalid MIDI project generation')
  if (value.punchWindow !== undefined) need(object(value.punchWindow) && isSample(value.punchWindow.startSample) && isSample(value.punchWindow.endSample) && value.punchWindow.endSample > value.punchWindow.startSample, 'Invalid MIDI frozen punch window')
  new TempoMap(value.tempo as TempoMapData, value.sampleRate as number)
  need(Array.isArray(value.routes) && value.routes.length > 0 && value.routes.length <= 32, 'Invalid MIDI input route count')
  const routes = new Set<string>()
  for (const r of value.routes) {
    need(object(r) && validMidiDeviceId(r.inputId) && isMusicId(r.trackId), 'Invalid MIDI input route')
    need(!routes.has(r.inputId), 'MIDI input must have one explicit recording route'); routes.add(r.inputId)
  }
  return value as unknown as MidiJournalContext
}
interface Progress { count: number; lastSample: number; pass: number; ended: boolean; inputs: ReadonlySet<string>; leases: Map<string, number>; lastInputs: Map<string, number> }
function validateRecord(record: unknown, sequence: number, progress: Progress): void {
  need(sequence < MAX_RECORDS, 'MIDI journal exceeds record budget; retain this take')
  need(object(record) && typeof record.type === 'string' && !progress.ended, 'MIDI journal is ended or record is invalid')
  if (sequence === 0) { need(record.type === 'begin', 'MIDI journal needs context first'); validateMidiJournalContext(record.context); return }
  switch (record.type) {
    case 'packets': {
      need(Array.isArray(record.packets) && record.packets.length > 0 && record.packets.length <= 128, 'Invalid MIDI journal packet batch')
      need(progress.count + record.packets.length <= MIDI_TAKE_PACKET_CAP, 'MIDI journal exceeds packet cap')
      if (record.lease !== undefined) {
        need(object(record.lease) && validMidiDeviceId(record.lease.inputId) && Number.isSafeInteger(record.lease.id) && Number(record.lease.id) >= 1 && Number(record.lease.id) <= 2 ** 40, 'Invalid MIDI journal lease identity')
        const previous = progress.leases.get(record.lease.inputId)
        need(previous === undefined || record.lease.id === previous + 1, 'Duplicate or skipped MIDI journal lease; retry acknowledgement without appending again')
      }
      const last = new Map(progress.lastInputs)
      for (const packet of record.packets) {
        validateRecordedMidiPacket(packet)
        need(progress.inputs.has(packet.inputId) && packet.sample >= last.get(packet.inputId)!, 'MIDI journal packet is unrouted or out of order')
        if (record.lease !== undefined) need(packet.inputId === (record.lease as { inputId: string }).inputId, 'MIDI journal lease mixes inputs')
        last.set(packet.inputId, packet.sample)
      }
      break
    }
    case 'pass':
      need(isSample(record.outputSample) && record.outputSample >= progress.lastSample && isSample(record.projectSample) && Number.isSafeInteger(record.pass) && record.pass === progress.pass + 1, 'Invalid MIDI pass boundary')
      break
    case 'end':
      need(isSample(record.outputSample) && record.outputSample >= progress.lastSample && ['stop', 'disconnect', 'overflow', 'recovery', 'pass'].includes(record.reason as string), 'Invalid MIDI journal end')
      break
    default: throw new Error('Unsupported MIDI journal record; original bytes retained')
  }
}
function advance(record: MidiJournalRecord, progress: Progress): void {
  if (record.type === 'begin') {
    progress.lastSample = record.context.outputStartSample; progress.inputs = new Set(record.context.routes.map(r => r.inputId))
    progress.lastInputs = new Map(record.context.routes.map(r => [r.inputId, record.context.outputStartSample]))
  }
  if (record.type === 'packets') {
    progress.count += record.packets.length
    for (const packet of record.packets) { progress.lastSample = Math.max(progress.lastSample, packet.sample); progress.lastInputs.set(packet.inputId, packet.sample) }
    if (record.lease) progress.leases.set(record.lease.inputId, record.lease.id)
  }
  if (record.type === 'pass') {
    progress.lastSample = record.outputSample; progress.pass = record.pass
    for (const input of progress.inputs) progress.lastInputs.set(input, record.outputSample)
  }
  if (record.type === 'end') { progress.lastSample = record.outputSample; progress.ended = true }
}
const initialProgress = (): Progress => ({ count: 0, lastSample: 0, pass: 0, ended: false, inputs: new Set(), leases: new Map(), lastInputs: new Map() })
async function writeAll(file: FileHandle, data: Buffer): Promise<void> {
  let offset = 0
  while (offset < data.length) { const r = await file.write(data, offset, data.length - offset, null); need(r.bytesWritten > 0, 'MIDI journal write made no progress'); offset += r.bytesWritten }
}
async function readAt(file: FileHandle, data: Buffer, position: number): Promise<number> {
  let offset = 0
  while (offset < data.length) {
    const r = await file.read(data, offset, data.length - offset, position + offset)
    if (!r.bytesRead) break
    offset += r.bytesRead
  }
  return offset
}
export function midiJournalPath(root: string, id: string): string { need(ID.test(id), 'Invalid MIDI journal id'); return path.join(root, id + '.mmmidi') }

export class MidiRecordingJournal {
  private sequence = 0
  private previous: string
  private bytes = HEADER_BYTES
  private queue: Promise<void> = Promise.resolve()
  private failed: Error | null = null
  private closed = false
  private closing: Promise<void> | null = null
  private progress = initialProgress()
  private file: FileHandle
  readonly id: string
  private scope: MidiJournalProtection
  private header: Buffer
  private constructor(file: FileHandle, id: string, scope: MidiJournalProtection, header: Buffer) {
    this.file = file; this.id = id; this.scope = scope; this.header = header
    this.previous = hash(header).toString('hex')
  }

  static async create(root: string, id: string, scope: MidiJournalProtection, context: MidiJournalContext): Promise<MidiRecordingJournal> {
    const protection = ownScope(scope)
    validateMidiJournalContext(context)
    const snapshot = JSON.parse(JSON.stringify(context)) as MidiJournalContext
    validateMidiJournalContext(snapshot)
    const filePath = midiJournalPath(root, id)
    await mkdir(root, { recursive: true, mode: 0o700 })
    const file = await open(filePath, 'wx', 0o600)
    const header = Buffer.alloc(HEADER_BYTES); MAGIC.copy(header); header[8] = protection.protected ? 1 : 0
    if (protection.protected) Buffer.from(protection.domain, 'hex').copy(header, 9)
    Buffer.from(id, 'hex').copy(header, 25)
    const journal = new MidiRecordingJournal(file, id, protection, header)
    try { await writeAll(file, header); await file.sync(); await journal.enqueue({ type: 'begin', context: snapshot }); return journal }
    catch (error) { await file.close().catch(() => {}); throw error } // Retain partial bytes; never delete caller recovery data.
  }

  append(record: Exclude<MidiJournalRecord, { type: 'begin' }>): Promise<{ sequence: number; durableBytes: number }> { return this.enqueue(record) }

  private enqueue(record: MidiJournalRecord): Promise<{ sequence: number; durableBytes: number }> {
    try {
      need(!this.closed && !this.failed, 'MIDI journal is closed or failed')
      // Validate before stringify/allocation; then validate a detached snapshot again before reserving state.
      validateRecord(record, this.sequence, this.progress)
      const snapshot = JSON.parse(JSON.stringify(record)) as MidiJournalRecord
      validateRecord(snapshot, this.sequence, this.progress)
      const sequence = this.sequence, headerHash = hash(this.header).toString('hex')
      const plain = Buffer.from(JSON.stringify({ formatVersion: 1, journalId: this.id, headerHash, sequence, previous: this.previous, record: snapshot }))
      let body: Buffer
      try {
        need(plain.length <= MAX_BODY_BYTES - 1024, 'MIDI journal record is too large')
        if (this.scope.protected) {
          const key = this.scope.key()
          need(validKey(key), 'Unlock this MIDI recording protection domain first')
          // Complete encryption synchronously before asynchronous disk work; retain no key in this writer.
          body = encryptChunked(key, Buffer.from(this.scope.domain, 'hex'), plain)
        } else body = Buffer.from(plain)
      } finally { plain.fill(0) }
      need(body.length <= MAX_BODY_BYTES, 'MIDI journal record is too large')
      const checksum = hash(Buffer.concat([this.header, body]))
      const frame = Buffer.alloc(4 + body.length + HASH_BYTES); frame.writeUInt32LE(body.length); body.copy(frame, 4); checksum.copy(frame, 4 + body.length)
      need(this.bytes + frame.length <= MAX_FILE_BYTES, 'MIDI journal exceeds file budget; stop capture and retain this take')
      const durableBytes = this.bytes + frame.length
      this.sequence++; this.previous = checksum.toString('hex'); this.bytes = durableBytes; advance(snapshot, this.progress)
      const work = this.queue.then(async () => {
        if (this.failed) throw this.failed
        try { await writeAll(this.file, frame); await this.file.sync(); return { sequence, durableBytes } }
        catch (error) { this.failed = new Error('MIDI journal write failed; retain raw capture and recover the verified prefix', { cause: error }); throw this.failed }
      })
      this.queue = work.then(() => {}, () => {}) // The returned request still rejects; following writes see failed state.
      return work
    } catch (error) { return Promise.reject(error) }
  }

  close(): Promise<void> {
    if (!this.closing) {
      this.closed = true
      this.closing = this.queue.then(async () => { await this.file.close(); if (this.failed) throw this.failed })
    }
    return this.closing
  }
}

export async function recoverMidiJournal(root: string, id: string, scope: MidiJournalProtection): Promise<MidiJournalRecovery> {
  const protection = ownScope(scope)
  const result: MidiJournalRecovery = { id, context: null, records: [], packetCount: 0, verifiedBytes: 0, complete: false, interrupted: true, endReason: null, locked: false, problem: null }
  const file = await open(midiJournalPath(root, id), 'r')
  let key: BufferKey | null = null
  try {
    const size = (await file.stat()).size
    need(size >= HEADER_BYTES && size <= MAX_FILE_BYTES, 'MIDI journal has an invalid size; original bytes retained')
    const header = Buffer.alloc(HEADER_BYTES)
    need(await readAt(file, header, 0) === HEADER_BYTES && header.subarray(0, 8).equals(MAGIC) && header[8] <= 1 && header.subarray(25).toString('hex') === id, 'Invalid MIDI journal header')
    need(header[8] === (protection.protected ? 1 : 0), 'MIDI journal protection scope does not match')
    need(header.subarray(9, 25).toString('hex') === (protection.protected ? protection.domain : '0'.repeat(32)), 'MIDI journal belongs to another protection domain')
    if (protection.protected) {
      const available = protection.key()
      if (!available) { result.locked = true; result.problem = 'Unlock this MIDI recording protection domain first'; return result }
      need(validKey(available), 'Invalid MIDI recording key')
      key = Buffer.isBuffer(available) ? Buffer.from(available) : available
    }
    const headerHash = hash(header).toString('hex'); let previous = headerHash, at = HEADER_BYTES, sequence = 0
    const progress = initialProgress()
    result.verifiedBytes = HEADER_BYTES
    while (at < size) {
      need(!progress.ended, 'MIDI journal has bytes after its end record')
      const length = Buffer.alloc(4)
      need(await readAt(file, length, at) === 4, 'MIDI journal has an incomplete record header')
      const n = length.readUInt32LE(0)
      need(n > 0 && n <= MAX_BODY_BYTES && at + 4 + n + HASH_BYTES <= size, 'MIDI journal has an incomplete or oversized record')
      const data = Buffer.alloc(n + HASH_BYTES)
      need(await readAt(file, data, at + 4) === data.length, 'MIDI journal has an incomplete record')
      const body = data.subarray(0, n), checksum = hash(Buffer.concat([header, body]))
      need(checksum.equals(data.subarray(n)), 'MIDI journal record checksum failed')
      if (protection.protected) {
        const current = protection.key()
        if (!sameAuthority(current, key!)) { result.locked = true; throw new Error('MIDI recovery authority changed') }
      }
      let plain: Buffer
      if (protection.protected) { need(parseHeader(body).domain.toString('hex') === protection.domain, 'MIDI record key domain mismatch'); plain = decryptChunked(key!, body) }
      else plain = Buffer.from(body)
      let payload: unknown
      try { payload = JSON.parse(plain.toString('utf8')) } finally { plain.fill(0) }
      need(object(payload) && payload.formatVersion === 1 && payload.journalId === id && payload.headerHash === headerHash && payload.sequence === sequence && payload.previous === previous, 'MIDI journal version, identity or sequence failed')
      validateRecord(payload.record, sequence, progress)
      const record = payload.record as MidiJournalRecord
      if (record.type === 'begin') result.context = record.context
      result.records.push(record); advance(record, progress)
      previous = checksum.toString('hex'); sequence++; at += 4 + n + HASH_BYTES; result.verifiedBytes = at
    }
    result.packetCount = progress.count
    result.complete = !!result.context && progress.ended
    const end = result.records[result.records.length - 1]
    result.endReason = end?.type === 'end' ? end.reason : null
    result.interrupted = !result.complete || !['stop', 'pass'].includes(result.endReason ?? '')
    if (!result.context) result.problem = 'MIDI journal context was not durably completed'
    else if (!progress.ended) result.problem = 'MIDI recording was interrupted; verified prefix retained'
  } catch {
    // Do not include untrusted record contents, device ids or project names in diagnostics.
    result.packetCount = result.records.reduce((n, r) => n + (r.type === 'packets' ? r.packets.length : 0), 0)
    result.problem = 'MIDI journal is incomplete, damaged, unsupported or belongs to another scope; verified prefix retained'
    result.complete = false
  } finally {
    try { await file.close() } finally {
      if (protection.protected && key) {
        let current: BufferKey | null = null
        try { current = protection.key() } catch { /* Treat provider failure as revoked authority. */ }
        if (!sameAuthority(current, key) || result.locked) {
          result.context = null; result.records = []; result.packetCount = 0; result.complete = false
          result.endReason = null; result.interrupted = true; result.locked = true
          result.problem = 'Unlock this MIDI recording protection domain first'
        }
      }
      if (Buffer.isBuffer(key)) key.fill(0)
    }
  }
  return result
}
