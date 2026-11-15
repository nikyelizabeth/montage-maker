import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ChunkedWriter, EncryptedReader, HEADER_LEN, decryptChunked, encryptChunked, fileKey, parseHeader } from './chunked'
import { deliverKeys, issueMmenc, keyStdio, revokeMmencDomain, type MmencLease } from './mmencInput'
import { runFfmpegSealedSeekable, type SealedSeekableRun } from './mmencOutput'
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
  // Stop FFmpeg processes that hold a scratch key before the key goes (they keep it after open).
  if (sessionDomain) revokeMmencDomain(sessionDomain.toString('hex'))
  sessionKey?.fill(0)
  sessionKey = null
  sessionDomain = null
  const open = [...readers]
  const pending = [...writers]
  await Promise.all([...open.map((r) => r.close()), ...pending.map((w) => w.abort())]).catch(() => {})
  await rm(scratchRoot(), { recursive: true, force: true }).catch(() => {})
}

/**
 * FFmpeg writes a sealed scratch file itself (no plain bytes on disk): `run.dst` gets a fresh MMENC2 file under the
 * session key. The container must be sequentially writable (see `sequentialMuxerArgs`). Control thread only.
 */
export async function scratchFfmpegWrite(run: Omit<SealedSeekableRun, 'domain' | 'key'>): Promise<void> {
  const { domain } = ensureKey()
  const dom = Buffer.from(domain)
  await mkdir(path.dirname(run.dst), { recursive: true })
  // The writer's own lease carries the scratch domain, so `destroyScratch` kills the process through revokeMmencDomain.
  await runFfmpegSealedSeekable({
    ...run,
    domain: dom,
    key: (fileId) => {
      const k = keyFor(dom)
      if (!k) throw new Error('Scratch space is closed (locked or quitting).')
      return fileKey(k, fileId)
    },
    locked: () => run.locked?.() === true || !scratchActive()
  })
}

/**
 * Runs `bin` with sealed scratch files as inputs: `args(inputs)` receives, per file in order, the complete
 * input option group (`-protocol_whitelist ... -mmenc_keyfd N -i mmenc:<file>`) to splice into the command. Keys travel through inherited pipes (never argv); the lease lets `destroyScratch` kill the process.
 * Resolves with stdout; throws on a non-zero exit or when the scratch was destroyed meanwhile.
 */
export async function scratchFfmpegRead(run: { files: string[]; args: (inputs: string[][]) => string[]; bin: string; signal?: AbortSignal }): Promise<Buffer> {
  const { domain } = ensureKey()
  const dom = Buffer.from(domain)
  const leases: MmencLease[] = []
  try {
    for (const file of run.files) {
      if (!existsSync(file)) throw new Error('The scratch file is gone.')
      const fd = await open(file, 'r')
      const head = Buffer.alloc(HEADER_LEN)
      try {
        await fd.read(head, 0, HEADER_LEN, 0)
      } finally {
        await fd.close()
      }
      const { fileId } = parseHeader(head)
      leases.push(
        issueMmenc({
          file,
          domain: dom.toString('hex'),
          key: () => {
            const k = keyFor(dom)
            if (!k) throw new Error('Scratch space is closed (locked or quitting).')
            return fileKey(k, fileId)
          }
        })
      )
    }
    const argv = ['-hide_banner', '-nostdin', ...run.args(leases.map((l, k) => ['-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', String(3 + k), '-i', `mmenc:${l.input.file}`]))]
    return await new Promise<Buffer>((resolve, reject) => {
      const proc = spawn(run.bin, argv, { windowsHide: true, stdio: keyStdio(['ignore', 'pipe', 'pipe'], leases) })
      deliverKeys(proc, leases)
      const out: Buffer[] = []
      let stderr = ''
      proc.stdout!.on('data', (c: Buffer) => out.push(c))
      proc.stderr!.on('data', (c: Buffer) => {
        stderr = (stderr + c.toString()).slice(-8000)
      })
      const onAbort = (): void => void proc.kill('SIGKILL')
      run.signal?.addEventListener('abort', onAbort, { once: true })
      proc.on('error', reject)
      proc.on('close', (code) => {
        run.signal?.removeEventListener('abort', onAbort)
        if (leases.some((l) => l.revoked()) || !scratchActive()) return reject(new Error('Scratch space is closed (locked or quitting).'))
        if (code !== 0) return reject(new Error(`ffmpeg exited with code ${code}\n${stderr.split(/\r?\n/).slice(-6).join('\n')}`.trim()))
        resolve(Buffer.concat(out))
      })
    })
  } finally {
    for (const l of leases) l.release()
  }
}

/** After a lock the next unlock starts a new session with a new key. */
export function resetScratch(): void {
  closed = false
}
