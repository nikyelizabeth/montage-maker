/**
 * Crash-safe recording store (task DAW-C5). Electron-free; main writes here, the audio service never touches the disk.
 *
 * A take is a folder `<root>/<takeId>/` with a small journal `take.json` and one append-only file per track `t<N>.mmrec`:
 *   header   "MMREC1\0\0" + u32 channels + u32 sampleRate                      (16 bytes)
 *   record*  u32 bodyLen + body + u32 crc32(body)                               (each record is flushed to disk with fsync)
 *   body     plain:     u64 firstFrame + float32 LE samples
 *            protected: AES-256-GCM `encryptBuffer(profileKey, <the plain body>)`  (no plaintext reaches the disk at all)
 * A crash (or power failure) can only damage the record being written: recovery keeps every complete, checksummed, contiguous
 * record and nothing else, so the recovered take holds exactly the flushed frames (no repeats, no zero fill). Records are never
 * rewritten. A damaged tail or a damaged journal is reported and the raw files are kept untouched; nothing is merged or deleted
 * unless the user asks (`keep` exports a WAV and marks the take recovered, `discard` removes it).
 *
 * Keys come from the existing keyring only (`Protection.key()`); a protected profile whose key is not available refuses to record
 * (it never falls back to plain files).
 */
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { decryptBuffer, encryptBuffer } from './crypto'
import { ChunkedWriter } from './chunked'
import { wavHeader } from '../shared/audioRender'

export type Protection = { protected: false } | { protected: true; domain: string; key: () => Buffer | null }

export type TakeState = 'recording' | 'stopped' | 'recovered' | 'discarded'

export interface TakeJournal {
  format: 1
  id: string
  createdAt: number
  sampleRate: number
  startPosition: number
  /** Channel count per track. */
  channels: number[]
  protected: boolean
  domain?: string
  state: TakeState
  /** Frames written per track, set when the take was stopped normally. */
  frames?: number[]
}

export interface TrackScan {
  track: number
  channels: number
  sampleRate: number
  /** Frames in complete, verified records. */
  frames: number
  records: number
  /** Bytes after the last good record (a cut-off or damaged tail); 0 when the file ends cleanly. */
  damagedBytes: number
  problem?: string
}

export interface RecoverableTake {
  id: string
  journal: TakeJournal | null
  /** Plain-language problems: damaged journal, damaged tail, locked profile, ... Empty when the take is clean. */
  problems: string[]
  tracks: TrackScan[]
  locked: boolean
}

const MAGIC = Buffer.from('MMREC1\0\0', 'latin1')
const HEADER = 16
const MAX_BODY = 8 * 1024 * 1024
const ID_RE = /^[0-9a-f]{32}$/
const TRACK_RE = /^t(\d{1,2})\.mmrec$/

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
export function crc32(buf: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Strict journal check; null when anything is off. */
export function parseJournal(text: string, id: string): TakeJournal | null {
  let j: unknown
  try {
    j = JSON.parse(text)
  } catch {
    return null
  }
  if (!isPlain(j) || j['format'] !== 1 || j['id'] !== id) return null
  const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
  const ch = j['channels']
  if (!Array.isArray(ch) || ch.length < 1 || ch.length > 32 || !ch.every((c) => int(c, 1, 8))) return null
  if (!int(j['createdAt'], 0, 2 ** 53) || !int(j['sampleRate'], 8000, 192000) || !int(j['startPosition'], 0, 2 ** 53)) return null
  if (typeof j['protected'] !== 'boolean') return null
  if (j['domain'] !== undefined && (typeof j['domain'] !== 'string' || !/^[0-9a-f]{32}$/.test(j['domain']))) return null
  if (j['protected'] && j['domain'] === undefined) return null
  const st = j['state']
  if (st !== 'recording' && st !== 'stopped' && st !== 'recovered' && st !== 'discarded') return null
  const fr = j['frames']
  if (fr !== undefined && (!Array.isArray(fr) || fr.length !== ch.length || !fr.every((f) => int(f, 0, 2 ** 53)))) return null
  return j as unknown as TakeJournal
}

async function writeAtomic(file: string, data: string): Promise<void> {
  const tmp = `${file}.tmp`
  const fh = await open(tmp, 'w')
  try {
    await fh.writeFile(data)
    await fh.sync()
  } finally {
    await fh.close()
  }
  await rename(tmp, file)
}

function record(body: Buffer): Buffer {
  const out = Buffer.alloc(8 + body.length)
  out.writeUInt32LE(body.length, 0)
  body.copy(out, 4)
  out.writeUInt32LE(crc32(body), 4 + body.length)
  return out
}

function plainBody(firstFrame: number, samples: Float32Array): Buffer {
  const b = Buffer.alloc(8 + samples.length * 4)
  b.writeBigUInt64LE(BigInt(firstFrame), 0)
  Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength).copy(b, 8)
  return b
}

export class TakeWriter {
  private readonly files: FileHandle[] = []
  private readonly next: number[]
  private done = false
  private readonly dir: string
  private readonly j: TakeJournal
  private readonly prot: Protection
  private pinned: Buffer | null = null

  constructor(dir: string, j: TakeJournal, prot: Protection, files: FileHandle[]) {
    this.dir = dir
    this.j = j
    this.prot = prot
    this.files = files
    this.next = j.channels.map(() => 0)
  }

  get id(): string {
    return this.j.id
  }

  /** Frames flushed so far for a track. */
  framesWritten(track: number): number {
    return this.next[track] ?? 0
  }

  /**
   * Appends one block (interleaved float32) of `track` and flushes it to disk before resolving. Blocks must arrive in order;
   * a gap or repeat is refused so the file can never hold one.
   */
  async write(track: number, firstFrame: number, samples: Float32Array): Promise<void> {
    if (this.done) throw new Error('The take is already closed.')
    const fh = this.files[track]
    const nc = this.j.channels[track]
    if (!fh || !nc) throw new Error('No such recording track.')
    if (samples.length === 0) return
    if (samples.length % nc !== 0) throw new Error('A block must hold whole frames.')
    if (firstFrame !== this.next[track]) throw new Error('Recorded blocks must arrive in order.')
    let body = plainBody(firstFrame, samples)
    if (this.prot.protected) {
      const key = this.pinned ?? this.prot.key()
      if (!key) throw new Error('The profile is locked; the recording cannot be saved.')
      const sealed = encryptBuffer(key, body)
      body.fill(0)
      body = sealed
    }
    if (body.length > MAX_BODY) throw new Error('A recorded block is too large.')
    const rec = record(body)
    await fh.write(rec)
    await fh.sync()
    this.next[track] = firstFrame + samples.length / nc
  }

  /**
   * Lock/logout: keeps a private copy of the key (the live one is zeroed by the lock) so the audio already captured can still be
   * sealed and flushed. Must be called synchronously before the key goes. The copy is zeroed when the take is closed.
   */
  pinKey(): void {
    if (!this.prot.protected || this.pinned || this.done) return
    const k = this.prot.key()
    if (k) this.pinned = Buffer.from(k)
  }

  private unpin(): void {
    this.pinned?.fill(0)
    this.pinned = null
  }

  /** Normal stop: everything is flushed, the journal says `stopped` with the frame counts. */
  async finish(): Promise<TakeJournal> {
    if (!this.done) {
      this.done = true
      this.unpin()
      for (const f of this.files) await f.close().catch(() => {})
      this.j.state = 'stopped'
      this.j.frames = [...this.next]
      await writeAtomic(path.join(this.dir, 'take.json'), JSON.stringify(this.j))
    }
    return this.j
  }

  /** Closes the files WITHOUT marking the take stopped (a failed take stays recoverable). */
  async abandon(): Promise<void> {
    if (this.done) return
    this.done = true
    this.unpin()
    for (const f of this.files) await f.close().catch(() => {})
  }
}

export class RecordingStore {
  private readonly root: string
  private readonly protection: () => Protection

  constructor(root: string, protection: () => Protection) {
    this.root = root
    this.protection = protection
  }

  private dirOf(id: string): string {
    if (!ID_RE.test(id)) throw new Error('Bad take id.')
    return path.join(this.root, id)
  }

  async begin(o: { sampleRate: number; channels: number[]; startPosition: number }): Promise<TakeWriter> {
    const prot = this.protection()
    if (prot.protected) {
      const k = prot.key()
      if (!k) throw new Error('The profile is locked; unlock it to record.')
      // Presence check only. The keyring hands out its live key: never modify or keep it. Every block asks for it again.
    }
    const id = randomBytes(16).toString('hex')
    const dir = this.dirOf(id)
    await mkdir(dir, { recursive: true })
    const j: TakeJournal = {
      format: 1,
      id,
      createdAt: Date.now(),
      sampleRate: o.sampleRate,
      startPosition: o.startPosition,
      channels: [...o.channels],
      protected: prot.protected,
      ...(prot.protected ? { domain: prot.domain } : {}),
      state: 'recording'
    }
    const files: FileHandle[] = []
    try {
      await writeAtomic(path.join(dir, 'take.json'), JSON.stringify(j))
      for (let t = 0; t < o.channels.length; t++) {
        const fh = await open(path.join(dir, `t${t}.mmrec`), 'wx')
        files.push(fh)
        const head = Buffer.alloc(HEADER)
        MAGIC.copy(head, 0)
        head.writeUInt32LE(o.channels[t]!, 8)
        head.writeUInt32LE(o.sampleRate, 12)
        await fh.write(head)
        await fh.sync()
      }
    } catch (err) {
      for (const f of files) await f.close().catch(() => {})
      await rm(dir, { recursive: true, force: true }).catch(() => {})
      throw err
    }
    return new TakeWriter(dir, j, prot, files)
  }

  /** Reads a track file and calls `onBlock` for every verified record. Never throws for damage: it reports it. */
  private async scanTrack(dir: string, track: number, j: TakeJournal | null, onBlock?: (first: number, samples: Float32Array) => Promise<void> | void): Promise<TrackScan> {
    const file = path.join(dir, `t${track}.mmrec`)
    const data = await readFile(file)
    const res: TrackScan = { track, channels: 0, sampleRate: 0, frames: 0, records: 0, damagedBytes: 0 }
    if (data.length < HEADER || !data.subarray(0, 8).equals(MAGIC)) {
      res.damagedBytes = data.length
      res.problem = 'The recording file header is damaged.'
      return res
    }
    res.channels = data.readUInt32LE(8)
    res.sampleRate = data.readUInt32LE(12)
    if (res.channels < 1 || res.channels > 8) {
      res.damagedBytes = data.length - HEADER
      res.problem = 'The recording file header is damaged.'
      return res
    }
    const prot = j?.protected ?? false
    const key = prot ? this.protectionKey(j) : null
    let pos = HEADER
    for (;;) {
      if (pos === data.length) break
      const bad = (why: string): TrackScan => {
        res.damagedBytes = data.length - pos
        res.problem = why
        return res
      }
      if (pos + 4 > data.length) return bad('The end of the recording was cut off.')
      const len = data.readUInt32LE(pos)
      if (len < 8 || len > MAX_BODY || pos + 8 + len > data.length) return bad('The end of the recording was cut off.')
      const body = data.subarray(pos + 4, pos + 4 + len)
      if (crc32(body) !== data.readUInt32LE(pos + 4 + len)) return bad('A block of the recording is damaged.')
      let plain: Buffer
      if (prot) {
        if (!key) return bad('This recording is in a locked profile.')
        try {
          plain = decryptBuffer(key, Buffer.from(body))
        } catch {
          return bad('A block of the recording could not be decrypted.')
        }
      } else plain = Buffer.from(body)
      if (plain.length < 8 || (plain.length - 8) % (4 * res.channels) !== 0) return bad('A block of the recording is damaged.')
      const first = Number(plain.readBigUInt64LE(0))
      if (first !== res.frames) return bad('A block of the recording is out of order.')
      const n = (plain.length - 8) / 4
      if (onBlock) {
        const f = new Float32Array(n)
        Buffer.from(f.buffer).set(plain.subarray(8))
        await onBlock(first, f)
      }
      plain.fill(0)
      res.frames += n / res.channels
      res.records++
      pos += 8 + len
    }
    return res
  }

  private protectionKey(j: TakeJournal | null): Buffer | null {
    const p = this.protection()
    if (!j?.protected || !p.protected || p.domain !== j.domain) return null
    return p.key()
  }

  private async journalOf(dir: string, id: string): Promise<{ j: TakeJournal | null; problem?: string }> {
    let text: string
    try {
      text = await readFile(path.join(dir, 'take.json'), 'utf8')
    } catch {
      return { j: null, problem: 'The take description is missing.' }
    }
    const j = parseJournal(text, id)
    return j ? { j } : { j: null, problem: 'The take description is damaged.' }
  }

  /** Takes that did not end normally (journal still `recording`, or damaged/missing), oldest first. Reads only; changes nothing. */
  async scan(): Promise<RecoverableTake[]> {
    let ids: string[]
    try {
      ids = (await readdir(this.root)).filter((n) => ID_RE.test(n))
    } catch {
      return []
    }
    const out: RecoverableTake[] = []
    for (const id of ids) {
      const dir = path.join(this.root, id)
      try {
        if (!(await stat(dir)).isDirectory()) continue
        const { j, problem } = await this.journalOf(dir, id)
        if (j && j.state !== 'recording') continue
        const problems: string[] = problem ? [problem] : []
        const names = (await readdir(dir)).map((n) => TRACK_RE.exec(n)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])).sort((a, b) => a - b)
        const tracks: TrackScan[] = []
        let locked = false
        for (const t of names) {
          const s = await this.scanTrack(dir, t, j)
          if (s.problem === 'This recording is in a locked profile.') locked = true
          if (s.problem && s.problem !== 'The end of the recording was cut off.') problems.push(`Track ${t + 1}: ${s.problem}`)
          tracks.push(s)
        }
        if (j?.protected && !locked && tracks.length > 0 && !this.protectionKey(j)) locked = true
        out.push({ id, journal: j, problems, tracks, locked })
      } catch (err) {
        out.push({ id, journal: null, problems: [`The take could not be read: ${(err as Error).message}`], tracks: [], locked: false })
      }
    }
    return out.sort((a, b) => (a.journal?.createdAt ?? 0) - (b.journal?.createdAt ?? 0))
  }

  /** Decoded frames of one track of a take (verified records only). */
  async readTrack(id: string, track: number): Promise<{ channels: number; sampleRate: number; samples: Float32Array } | null> {
    const dir = this.dirOf(id)
    const { j } = await this.journalOf(dir, id)
    const parts: Float32Array[] = []
    const s = await this.scanTrack(dir, track, j, (_f, b) => void parts.push(b))
    if (s.channels === 0 || s.problem === 'This recording is in a locked profile.') return null
    const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
    let o = 0
    for (const p of parts) {
      samples.set(p, o)
      o += p.length
    }
    return { channels: s.channels, sampleRate: s.sampleRate, samples }
  }

  /**
   * The user keeps a recovered take: every track becomes a 32-bit float WAV in `destDir` (`<name>-track<N>.wav`; encrypted with
   * the profile key when the take was protected), the raw files stay where they are, and the journal says `recovered`.
   */
  async keep(id: string, destDir: string, name = 'Recovered take'): Promise<string[]> {
    const dir = this.dirOf(id)
    const { j } = await this.journalOf(dir, id)
    if (j?.protected) {
      const p = this.protection()
      if (!p.protected || p.domain !== j.domain || !p.key()) throw new Error('This recording is in a locked profile.')
    }
    await mkdir(destDir, { recursive: true })
    const files: string[] = []
    const names = (await readdir(dir)).map((n) => TRACK_RE.exec(n)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])).sort((a, b) => a - b)
    for (const t of names) {
      const tr = await this.readTrack(id, t)
      if (!tr || tr.samples.length === 0) continue
      const file = path.join(destDir, `${name.replace(/[\\/:*?"<>|]/g, '_')}-track${t + 1}.wav`)
      const head = wavHeader(tr.channels, tr.sampleRate, 32, tr.samples.length / tr.channels)
      const body = Buffer.from(tr.samples.buffer, tr.samples.byteOffset, tr.samples.byteLength)
      if (j?.protected) {
        const p = this.protection()
        if (!p.protected) throw new Error('This recording is in a locked profile.')
        const key = p.key()
        if (!key) throw new Error('This recording is in a locked profile.')
        const w = await ChunkedWriter.create(key, Buffer.from(p.domain, 'hex'), file)
        try {
          await w.write(head)
          await w.write(body)
          await w.finish()
        } catch (err) {
          await w.abort()
          throw err
        }
      } else {
        const tmp = `${file}.part`
        await writeFile(tmp, Buffer.concat([Buffer.from(head), body]))
        await rename(tmp, file)
      }
      files.push(file)
    }
    // A missing or damaged journal is replaced by one rebuilt from the track headers, so the take is not offered again.
    const first = names.length ? await this.scanTrack(dir, names[0]!, null) : null
    const rebuilt: TakeJournal | null = !j && first && first.channels > 0
      ? { format: 1, id, createdAt: Date.now(), sampleRate: first.sampleRate, startPosition: 0, channels: names.map(() => first.channels), protected: false, state: 'recovered' }
      : null
    if (j) await writeAtomic(path.join(dir, 'take.json'), JSON.stringify({ ...j, state: 'recovered' }))
    else if (rebuilt) await writeAtomic(path.join(dir, 'take.json'), JSON.stringify(rebuilt))
    return files
  }

  /** Explicit user choice only. */
  async discard(id: string): Promise<void> {
    await rm(this.dirOf(id), { recursive: true, force: true })
  }
}
