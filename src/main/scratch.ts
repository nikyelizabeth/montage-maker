import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ChunkedWriter, EncryptedReader, HEADER_LEN, decryptChunked, encryptChunked, fileKey, parseHeader } from './chunked'
import { deliverKeys, issueMmenc, keyStdio, revokeMmencDomain, type MmencLease } from './mmencInput'
import { ProtectedStreamRegistry } from './protectedStreams'
import { runFfmpegSealedSeekable, type SealedSeekableRun } from './mmencOutput'
import { registerScratchInputs } from './protectedPaths'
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

/** Loopback reader for sealed scratch files (probe, frame count, a transcode input): decrypted on the fly, never to disk. */
const scratchStreams = new ProtectedStreamRegistry(openScratch)

/**
 * Runs `fn` with a loopback URL of a sealed scratch file. Fails when the scratch is destroyed meanwhile
 * (FFmpeg exits 0 after a cut-off HTTP read, so the revocation is checked after `fn`). Control thread only.
 */
export async function scratchReadable<T>(file: string, fn: (url: string) => Promise<T>): Promise<T> {
  const { domain } = ensureKey()
  const lease = await scratchStreams.issue(file, domain.toString('hex'), path.extname(file))
  try {
    const r = await fn(lease.url)
    if (lease.revoked() || !scratchActive()) throw new Error('Scratch space is closed (locked or quitting).')
    return r
  } finally {
    lease.release()
  }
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
  scratchStreams.revokeAll()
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
export async function scratchFfmpegWrite(run: Omit<SealedSeekableRun, 'domain' | 'key'>): Promise<void> {  const { domain } = ensureKey()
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

/** Encoder arguments for the final mix written as a sealed NUT: the same codec options, minus the WAV-only RF64 switch. */
export function sealedAudioArgs(args: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-rf64') i++
    else out.push(args[i])
  }
  return out
}

/**
 * Container of the sealed final mix, or null when it cannot be sealed with a proven equal result. AAC/MP3/Opus carry encoder
 * delay and tail padding in an edit list that a sequential (never seeking back) container cannot hold: a copy into the video
 * then has extra samples (measured: 1920 more for AAC), so those stay a documented exception (docs/SECURITY.md). PCM and FLAC
 * have no delay, so NUT (exact timestamps) gives the same samples as the plain file.
 */
export function sealedAudioExt(codec: 'aac' | 'opus' | 'mp3' | 'pcm' | 'flac'): string | null {
  return codec === 'pcm' || codec === 'flac' ? '.nut' : null
}

/**
 * Lossy codecs (AAC/MP3/Opus): the sealed mix is float PCM (NUT) holding the exact samples the encoder would have received,
 * with only the export's rate/channel choice applied; the compose run does the encoding (`audioEncodeArgs`), so no encoded
 * `audio.*` ever exists as a plain file and the encoder's delay/edit list is written by the final muxer itself.
 */
export function sealedLossyPcmArgs(args: string[]): string[] {
  const out = ['-c:a', 'pcm_f32le']
  for (let i = 0; i < args.length; i++) if (args[i] === '-ar' || args[i] === '-ac') out.push(args[i], args[++i])
  return out
}

/**
 * Whether a lossy mix may be sealed (encoded in the compose) with decoded samples equal to the plain path. Measured
 * (test/renderAudioSealedLossy.test.ts): AAC in mp4/mov and Opus in mkv/webm are equal; AAC copied into Matroska keeps
 * encoder priming (+640 samples), so the sealed result is exact but not equal: that one stays a documented exception.
 */
export function sealedLossyOk(codec: 'aac' | 'opus' | 'mp3' | 'pcm' | 'flac', container: string): boolean {
  return codec === 'opus' || (codec === 'aac' && container !== 'mkv')
}

/** A read lease (key by inherited pipe) for one sealed scratch file. */
async function scratchLease(file: string): Promise<MmencLease> {
  const { domain } = ensureKey()
  const dom = Buffer.from(domain)
  if (!existsSync(file)) throw new Error('The scratch file is gone.')
  const fd = await open(file, 'r')
  const head = Buffer.alloc(HEADER_LEN)
  try {
    await fd.read(head, 0, HEADER_LEN, 0)
  } finally {
    await fd.close()
  }
  const { fileId } = parseHeader(head)
  return issueMmenc({
    file,
    domain: dom.toString('hex'),
    key: () => {
      const k = keyFor(dom)
      if (!k) throw new Error('Scratch space is closed (locked or quitting).')
      return fileKey(k, fileId)
    }
  })
}

// A scratch file named as an FFmpeg `-i` input of any launcher that resolves inputs through `localArgs` is read sealed (`s-*` files in the scratch folder).
registerScratchInputs({
  is: (p) => path.dirname(p) === scratchRoot() && /^s-[0-9a-f]{20}(\.[a-z0-9]+)?$/.test(path.basename(p)),
  lease: scratchLease
})

type ScratchRunOpts ={ signal?: AbortSignal; onTime?: (s: number) => void }

/**
 * Routes an export's FFmpeg runs so that the one intermediate `sealedFile` is written sealed (MMENC2, session key) and read
 * through a loopback stream, never as a plain file; every other run goes to `plain` unchanged. Control thread only.
 * `faststart` is dropped from the muxer flags (a sealed container is fragmented, so it never seeks back).
 */
export function scratchRouting(sealedFile: string, work: string, plain: (args: string[], opts: ScratchRunOpts) => Promise<void>, bin?: string) {
  const isSealedDst = (f: string): boolean => f === sealedFile
  const sealedRun = (args: string[], opts: ScratchRunOpts): Promise<void> => {
    const dst = args[args.length - 1]
    const body: string[] = []
    const rest = args.slice(0, -1)
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '-movflags' && /^[+-]?faststart$/.test(rest[i + 1] ?? '')) i++
      else body.push(rest[i])
    }
    return scratchFfmpegWrite({ args: body, dst, signal: opts.signal, onTime: opts.onTime, bin })
  }
  const run = async (args: string[], opts: ScratchRunOpts = {}): Promise<void> => {
    if (!isSealedDst(args[args.length - 1])) return plain(args, opts)
    const i = args.indexOf('-filter_complex')
    // Windows refuses command lines over 32,767 characters: a long graph goes in a file, as runFfmpeg does. The graph is
    // filter text, not media (it can hold drawtext titles); `work` is the export's job folder, which renderDirs places in the
    // restricted private folder whenever the export reads protected content (privateRender.ts), and it is removed below.
    if (i < 0 || args.reduce((n, a) => n + a.length + 3, 0) <= 24_000) return sealedRun(args, opts)
    const script = path.join(work, `graph-${randomBytes(8).toString('hex')}.txt`)
    await writeFile(script, args[i + 1])
    try {
      await sealedRun([...args.slice(0, i), '-filter_complex_script', script, ...args.slice(i + 2)], opts)
    } finally {
      await rm(script, { force: true }).catch(() => {})
    }
  }
  const read = <T,>(file: string, fn: (f: string) => Promise<T>): Promise<T> => (isSealedDst(file) ? scratchReadable(file, fn) : fn(file))
  return { isSealedDst, run, read }
}

/**
 * Runs `bin` with sealed scratch files as inputs: `args(inputs)` receives, per file in order, the complete
 * input option group (`-protocol_whitelist ... -mmenc_keyfd N -i mmenc:<file>`) to splice into the command. Keys travel through inherited pipes (never argv); the lease lets `destroyScratch` kill the process.
 * Resolves with stdout; throws on a non-zero exit or when the scratch was destroyed meanwhile.
 */
export async function scratchFfmpegRead(run: { files: string[]; args: (inputs: string[][]) => string[]; bin: string; signal?: AbortSignal; onStderr?: (tail: string) => void }): Promise<Buffer> {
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
        run.onStderr?.(stderr)
        resolve(Buffer.concat(out))
      })
    })
  } finally {
    for (const l of leases) l.release()
  }
}

/**
 * Reads sealed scratch files and writes a new sealed scratch file (`dst`), never a plain byte in between.
 * `args(inputs)` gets one input option group per file (see `scratchFfmpegRead`) and returns the arguments up to,
 * not including, the output. Control thread only.
 */
export async function scratchFfmpegTransform(run: { files: string[]; args: (inputs: string[][]) => string[]; dst: string; signal?: AbortSignal; onTime?: (s: number) => void; bin?: string }): Promise<void> {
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
    const groups = leases.map((l, k) => ['-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', String(3 + k), '-i', `mmenc:${l.input.file}`])
    await scratchFfmpegWrite({ args: run.args(groups), dst: run.dst, signal: run.signal, onTime: run.onTime, bin: run.bin, inputLeases: leases })
  } finally {
    for (const l of leases) l.release()
  }
}

/** After a lock the next unlock starts a new session with a new key. */
export function resetScratch(): void {
  closed = false
}
