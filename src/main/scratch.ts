import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ChunkedWriter, EncryptedReader, decryptChunked, encryptChunked } from './chunked'
import os from 'node:os'

/**
 * Ephemeral encrypted scratch for files derived from protected content that must exist on disk for a
 * moment (an FFmpeg intermediate, a conversion output waiting for its Library copy).
 *
 * One random 256-bit key per session lives only in this module's memory. Every scratch file is MMENC2
 * under a per-file key derived from it, so the bytes on disk are never plaintext, and `destroyScratch`
 * (called on lock and quit) zeroes the key: whatever is left on disk, including blocks an SSD never
 * overwrites, is unreadable at once. Files are still deleted as hygiene. Thread: main process only.
 *
 * Writers/readers hold their own derived file key, so `destroyScratch` also closes every open reader
 * (a key wipe alone would not stop them) and aborts open writers.
 */

let rootOf: () => string = () => path.join(os.tmpdir(), 'montage-scratch')

/** The app points this at its work folder (kept out of this module so it stays free of Electron-side imports). */
export function setScratchRoot(fn: () => string): void {
  rootOf = fn
}

let sessionKey: Buffer | null = null
let sessionDomain: Buffer | null = null
let closed = false

const readers = new Set<EncryptedReader>()
const writers = new Set<ChunkedWriter>()

export const scratchRoot = (): string => rootOf()

function ensureKey(): { key: Buffer; domain: Buffer } {
  if (closed) throw new Error('Scratch space is closed (locked or quitting).')
  if (!sessionKey || !sessionDomain) {
    sessionKey = randomBytes(32)
    sessionDomain = randomBytes(16)
  }
  return { key: sessionKey, domain: sessionDomain }
}

/** True while a scratch key exists (a file written now can be read back). */
export const scratchActive = (): boolean => sessionKey !== null && !closed

const keyFor = (domain: Buffer): Buffer | null => (sessionKey && sessionDomain && !closed && domain.equals(sessionDomain) ? sessionKey : null)

/** A fresh path in the scratch folder; the caller writes it with `scratchWrite`/`scratchWriter` and removes it. */
export async function scratchPath(ext = ''): Promise<string> {
  ensureKey()
  const dir = scratchRoot()
  await mkdir(dir, { recursive: true })
  return path.join(dir, `s-${randomBytes(10).toString('hex')}${ext}`)
}

export async function scratchWrite(file: string, data: Buffer): Promise<void> {
  const { key, domain } = ensureKey()
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(`${file}.part`, encryptChunked(key, domain, data))
  await rename(`${file}.part`, file)
}

/** Streams plaintext into an encrypted scratch file (for a pipe from FFmpeg); `finish()` seals it. */
export async function scratchWriter(file: string): Promise<ChunkedWriter> {
  const { key, domain } = ensureKey()
  await mkdir(path.dirname(file), { recursive: true })
  const w = await ChunkedWriter.create(key, domain, file)
  writers.add(w)
  const finish = w.finish.bind(w)
  const abort = w.abort.bind(w)
  w.finish = async () => {
    writers.delete(w)
    await finish()
  }
  w.abort = async () => {
    writers.delete(w)
    await abort()
  }
  return w
}

export async function scratchRead(file: string): Promise<Buffer> {
  const { key } = ensureKey()
  if (!existsSync(file)) throw new Error('The scratch file is gone.')
  return decryptChunked(key, await readFile(file))
}

/** Range reader over a scratch file (throws once the key is destroyed). */
export async function openScratch(file: string): Promise<EncryptedReader> {
  if (!scratchActive()) throw new Error('Scratch space is closed (locked or quitting).')
  const r = await EncryptedReader.open(file, keyFor)
  readers.add(r)
  const close = r.close.bind(r)
  r.close = async () => {
    readers.delete(r)
    await close()
  }
  return r
}

export async function scratchRemove(file: string): Promise<void> {
  await rm(file, { force: true }).catch(() => {})
  await rm(`${file}.part`, { force: true }).catch(() => {})
}

/**
 * Crypto-erase: closes readers, aborts writers, zeroes the key (synchronously, before any await) and
 * removes the folder. Later scratch calls throw until `resetScratch`.
 */
export async function destroyScratch(): Promise<void> {
  closed = true
  sessionKey?.fill(0)
  sessionKey = null
  sessionDomain = null
  const open = [...readers]
  const pending = [...writers]
  await Promise.all([...open.map((r) => r.close()), ...pending.map((w) => w.abort())]).catch(() => {})
  await rm(scratchRoot(), { recursive: true, force: true }).catch(() => {})
}

/** After a lock the next unlock starts a new session with a new key. */
export function resetScratch(): void {
  closed = false
}
