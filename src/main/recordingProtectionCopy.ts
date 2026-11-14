import { createHash } from 'node:crypto'
import { lstat, mkdir, open, readFile, rename, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { parseProtectedRecordingRef } from '../shared/protectedAudio'
import { encryptBuffer, decryptBuffer, isEncryptedBuffer } from './crypto'
import { decryptChunked, encryptChunked, parseHeader, type DomainKey } from './chunked'
import { crc32, parseJournal, type TakeJournal } from './recordingStore'
import { writeAtomic } from './atomic'
import { hashFile } from './library/copy'
import { dataDir } from './platform'

const HEADER = 16
const MAX_BODY = 8 * 1024 * 1024
const MAGIC = Buffer.from('MMREC1\0\0', 'latin1')
export interface RecordingOriginal { source: string; ref: string; hash: string }
type State = 'pending' | 'encrypted' | 'verified' | 'switched'
interface Progress { version: 1; domain: string; state: State; journal: TakeJournal; originals: RecordingOriginal[] }
interface Options {
  root: string
  takeId: string
  domain: string
  key: () => DomainKey | null
  registerOriginal: (original: RecordingOriginal) => Promise<void>
  /** Fault injection only; called after each durable state. */
  afterState?: (state: State | 'journal') => void
}

export function protectedRecordingPath(ref: string): { file: string; domain: string } {
  const parsed = parseProtectedRecordingRef(ref)
  if (!parsed) throw new Error('Invalid protected recording reference.')
  return { domain: parsed.domain, file: path.join(dataDir(), 'recordings', parsed.takeId, 'protected', parsed.domain, `t${parsed.track}.mmrec`) }
}
function requireKey(key: () => DomainKey | null): DomainKey {
  const value = key()
  if (!value) throw new Error('Unlock this recording protection domain first.')
  return value
}
async function readExact(file: FileHandle, at: number, length: number): Promise<Buffer> {
  const bytes = Buffer.alloc(length)
  let filled = 0
  while (filled < length) {
    const read = await file.read(bytes, filled, length - filled, at + filled)
    if (!read.bytesRead) throw new Error('The recording was cut off; the original has been kept.')
    filled += read.bytesRead
  }
  return bytes
}
function encodeRecord(body: Buffer): Buffer {
  const record = Buffer.alloc(body.length + 8)
  record.writeUInt32LE(body.length)
  body.copy(record, 4)
  record.writeUInt32LE(crc32(body), body.length + 4)
  return record
}
/** Strict bounded-memory MMREC traversal. The hash reconstructs the original plain record bytes exactly. */
async function visitTrack(file: string, encrypted: boolean, key: () => DomainKey | null, output?: FileHandle): Promise<{ hash: string; channels: number; sampleRate: number; frames: number }> {
  const input = await open(file, 'r')
  try {
    const size = (await input.stat()).size
    const header = await readExact(input, 0, HEADER)
    if (!header.subarray(0, 8).equals(MAGIC)) throw new Error('Invalid recording header; original kept.')
    const channels = header.readUInt32LE(8)
    const sampleRate = header.readUInt32LE(12)
    if (channels < 1 || channels > 8 || sampleRate < 8000 || sampleRate > 192000) throw new Error('Invalid recording format; original kept.')
    const hash = createHash('sha256').update(header)
    if (output) await output.writeFile(header)
    let frames = 0
    for (let at = HEADER; at < size;) {
      const length = (await readExact(input, at, 4)).readUInt32LE()
      if (length < 8 || length > MAX_BODY || at + length + 8 > size) throw new Error('Damaged recording record; original kept.')
      const body = await readExact(input, at + 4, length)
      const check = (await readExact(input, at + length + 4, 4)).readUInt32LE()
      if (crc32(body) !== check || isEncryptedBuffer(body) !== encrypted) throw new Error('Recording checksum/protection mismatch; original kept.')
      const plain = encrypted ? decryptBuffer(requireKey(key), body) : body
      try {
        if (plain.length < 8 || (plain.length - 8) % (channels * 4) || plain.readBigUInt64LE() !== BigInt(frames)) throw new Error('Recording frames are not contiguous; original kept.')
        frames += (plain.length - 8) / (channels * 4)
        hash.update(encodeRecord(plain))
        if (output) await output.writeFile(encodeRecord(encryptBuffer(requireKey(key), plain)))
      } finally { plain.fill(0) }
      at += length + 8
    }
    return { hash: hash.digest('hex'), channels, sampleRate, frames }
  } finally { await input.close() }
}
export async function hashProtectedRecording(file: string, key: () => DomainKey | null): Promise<string> {
  requireKey(key)
  return (await visitTrack(file, true, key)).hash
}
export async function recordingCopySwitched(ref: string, hash: string, key: () => DomainKey | null): Promise<boolean> {
  const parsed = parseProtectedRecordingRef(ref)
  if (!parsed) return false
  const take = path.join(dataDir(), 'recordings', parsed.takeId)
  const raw = await readFile(path.join(take, 'protected', parsed.domain, 'migration.mmenc'))
  if (parseHeader(raw).domain.toString('hex') !== parsed.domain) return false
  const progress = JSON.parse(decryptChunked(requireKey(key), raw).toString('utf8')) as Progress
  const journal = parseJournal(await readFile(path.join(take, 'take.json'), 'utf8'), parsed.takeId)
  return progress.state === 'switched' && progress.domain === parsed.domain && progress.originals.some((original) => original.ref === ref && original.hash === hash) &&
    journal?.protected === true && journal.domain === parsed.domain && journal.trackFiles?.[parsed.track] === `protected/${parsed.domain}/t${parsed.track}.mmrec`
}

/** Copy raw records, verify their exact reconstructed original bytes, then atomically switch the take journal. */
export async function copyProtectedTake(options: Options): Promise<void> {
  const { root, takeId, domain, key, registerOriginal, afterState } = options
  if (!/^[0-9a-f]{32}$/.test(takeId) || !/^[0-9a-f]{32}$/.test(domain)) throw new Error('Invalid recording migration identity.')
  requireKey(key)
  const take = path.join(root, takeId)
  const dir = path.join(take, 'protected', domain)
  const progressFile = path.join(dir, 'migration.mmenc')
  const journalFile = path.join(take, 'take.json')
  let progress: Progress
  const save = async (state: State): Promise<void> => {
    progress.state = state
    await writeAtomic(progressFile, encryptChunked(requireKey(key), Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify(progress))))
    afterState?.(state)
  }
  try {
    const raw = await readFile(progressFile)
    if (parseHeader(raw).domain.toString('hex') !== domain) throw new Error('Recording migration belongs to another domain.')
    progress = JSON.parse(decryptChunked(requireKey(key), raw).toString('utf8')) as Progress
    if (progress.version !== 1 || progress.domain !== domain || !parseJournal(JSON.stringify(progress.journal), takeId) || !Array.isArray(progress.originals)) throw new Error('Invalid recording migration progress.')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    const journal = parseJournal(await readFile(journalFile, 'utf8'), takeId)
    if (!journal) throw new Error('The recording journal needs recovery before protection can continue.')
    if (journal.protected) return
    await mkdir(dir, { recursive: true })
    progress = { version: 1, domain, state: 'pending', journal, originals: [] }
    await save('pending')
  }
  if (progress.state === 'switched') {
    const current = await readFile(journalFile, 'utf8').then((text) => parseJournal(text, takeId), (error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return null; throw error })
    const trackFiles = progress.originals.map((_, track) => `protected/${domain}/t${track}.mmrec`)
    if (current?.protected && current.domain === domain && JSON.stringify(current.trackFiles) === JSON.stringify(trackFiles)) return
    if (current && JSON.stringify(current) !== JSON.stringify(progress.journal)) throw new Error('The take journal changed after migration; every original has been kept.')
    if (progress.originals.length !== progress.journal.channels.length) throw new Error('Recording migration is missing tracks.')
    for (let track = 0; track < progress.originals.length; track++) {
      const original = progress.originals[track]!
      if (await hashProtectedRecording(path.join(dir, `t${track}.mmrec`), key) !== original.hash) throw new Error('Recording verification failed; original kept.')
      try { if (await hashFile(path.join(take, `t${track}.mmrec`)) !== original.hash) throw new Error('Recording original changed after migration.') }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
      await registerOriginal(original)
    }
    await writeAtomic(journalFile, JSON.stringify({ ...progress.journal, protected: true, domain, trackFiles }))
    return
  }
  if (progress.state === 'pending') {
    progress.originals = []
    for (let track = 0; track < progress.journal.channels.length; track++) {
      const source = path.join(take, `t${track}.mmrec`)
      const destination = path.join(dir, `t${track}.mmrec`)
      const info = await lstat(source)
      if (!info.isFile() || info.isSymbolicLink()) throw new Error('Recording original must be a regular file.')
      const temporary = destination + '.part'
      const output = await open(temporary, 'w')
      let copy: Awaited<ReturnType<typeof visitTrack>>
      try {
        copy = await visitTrack(source, false, key, output)
        if (copy.channels !== progress.journal.channels[track] || copy.sampleRate !== progress.journal.sampleRate || (progress.journal.frames && copy.frames !== progress.journal.frames[track])) throw new Error('Recording journal does not match its audio; original kept.')
        await output.sync()
      } finally { await output.close() }
      await rename(temporary, destination)
      progress.originals.push({ source, ref: `mmrecord:${domain}:${takeId}:${track}`, hash: copy.hash })
    }
    await save('encrypted')
  }
  if (progress.state !== 'encrypted' && progress.state !== 'verified') throw new Error('Invalid recording migration state.')
  for (let track = 0; track < progress.originals.length; track++) {
    const original = progress.originals[track]!
    const expectedSource = path.join(take, `t${track}.mmrec`)
    if (original.source !== expectedSource || original.ref !== `mmrecord:${domain}:${takeId}:${track}` || !/^[0-9a-f]{64}$/.test(original.hash)) throw new Error('Invalid recording migration track.')
    if (await hashFile(expectedSource) !== original.hash || await hashProtectedRecording(path.join(dir, `t${track}.mmrec`), key) !== original.hash) throw new Error('Recording verification failed; every original has been kept.')
  }
  if (progress.originals.length !== progress.journal.channels.length) throw new Error('Recording migration is missing tracks.')
  if (progress.state !== 'verified') await save('verified')
  const current = parseJournal(await readFile(journalFile, 'utf8'), takeId)
  const switched = { ...progress.journal, protected: true, domain, trackFiles: progress.originals.map((_, track) => `protected/${domain}/t${track}.mmrec`) }
  if (JSON.stringify(current) !== JSON.stringify(progress.journal) && JSON.stringify(current) !== JSON.stringify(switched)) throw new Error('The take journal changed before protection could switch it.')
  for (const original of progress.originals) await registerOriginal(original)
  requireKey(key)
  await writeAtomic(journalFile, JSON.stringify(switched))
  afterState?.('journal')
  await save('switched')
}
