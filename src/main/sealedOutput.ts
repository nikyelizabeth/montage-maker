/**
 * Sealed FFmpeg output (SEC-encrypted-output-pipe, design NO-PLAINTEXT-ON-DISK 3.2): FFmpeg writes a seek-free
 * container to `pipe:1` and main seals the bytes with `ChunkedWriter` (MMENC2), so a result saved into a protected
 * destination never exists as a plain file, not even as a `.part`. Only `<dst>.part` (already MMENC2) is ever on disk.
 *
 * Classic MP4/MOV need a seekable output (`faststart` and the final moov rewrite are refused on a pipe, see the test), so
 * for a protected destination they are written as fragmented MP4 with an empty moov FIRST (moov before every moof): it
 * is the same kind of file players stream and open, and it is never plain. A true classic MP4 needs the `mmenc:`
 * protocol (3600s3h) or the ephemeral-key scratch (3600s3c).
 */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { open, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ChunkedWriter, MAGIC2, type DomainKey } from './chunked'
import { FFMPEG } from './ffmpeg'
import { deliverKeys, keyStdio, mmencUsable } from './mmencInput'
import { localArgs } from './protectedPaths'

/** Containers FFmpeg can write to a non-seekable output as they are. WAV is not here: streamed, its header has no length (the audio renderer writes WAV itself). */
const SEEK_FREE = new Set(['mkv', 'matroska', 'webm', 'ts', 'mpegts', 'flac', 'mp3', 'ogg', 'opus', 'adts', 'aac', 'mka', 'gif'])
const FRAGMENTED = 'frag_keyframe+empty_moov+default_base_moof'

export type SealedContainer = { fmt: string; args: string[] }

/** `ext` is the output extension without a dot ("mp4", "mkv"...). Null = needs a seekable file (not offered here). */
export function sealedContainer(ext: string): SealedContainer | null {
  const e = ext.toLowerCase().replace(/^\./, '')
  if (e === 'mp4' || e === 'm4v' || e === 'mov' || e === 'm4a') return { fmt: e === 'mov' ? 'mov' : e === 'm4a' ? 'ipod' : 'mp4', args: ['-movflags', FRAGMENTED] }
  if (SEEK_FREE.has(e)) return { fmt: e === 'mkv' || e === 'mka' ? 'matroska' : e === 'ts' ? 'mpegts' : e, args: [] }
  return null
}

/**
 * A protected Library area a job writes its outputs into as sealed files (never plain). Built by the Library side
 * (`library/outputs.ts`), so convert/split/render depend on this shape only and not on the Library.
 */
export interface SealedTarget {
  /** Protection domain, hex. */
  domain: string
  /** The area key while the area is unlocked, else null (a lock mid-run fails the run and leaves nothing). */
  key: () => DomainKey | null
  /** Runs `fn` with a loopback stream URL of an already sealed file (probe, frame count); no plaintext copy is made. */
  readable: <T>(file: string, fn: (url: string) => Promise<T>) => Promise<T>
}

/** True when the output can be sealed as it is written (a streaming container); false = needs a seekable file. */
export const canSeal = (dst: string): boolean => sealedContainer(dst.slice(dst.lastIndexOf('.') + 1)) !== null

/** True when the file starts with the MMENC2 magic (a sealed output waiting in staging). */
export async function isSealedFile(file: string): Promise<boolean> {
  const fh = await open(file, 'r').catch(() => null)
  if (!fh) return false
  try {
    const b = Buffer.alloc(MAGIC2.length)
    const { bytesRead } = await fh.read(b, 0, b.length, 0)
    return bytesRead === b.length && b.equals(MAGIC2)
  } finally {
    await fh.close().catch(() => {})
  }
}

/** Faststart moves the moov atom by rewriting the file, which a pipe cannot do; the sealed MP4 is fragmented, moov first, instead. */
export function withoutFaststart(args: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-movflags' && /^[+-]?faststart$/.test(args[i + 1] ?? '')) {
      i++
      continue
    }
    out.push(args[i])
  }
  return out
}

/** Seals bytes held in memory (a converted picture) into `dst`; nothing plain reaches the disk, and a lock leaves nothing. */
export async function sealBuffer(t: SealedTarget, dst: string, data: Buffer): Promise<void> {
  const key = t.key()
  if (!key) throw new Error(LOCKED)
  const w = await ChunkedWriter.create(key, Buffer.from(t.domain, 'hex'), dst)
  try {
    await w.write(data)
    if (!t.key()) throw new Error(LOCKED)
    await w.finish()
  } catch (err) {
    await w.abort().catch(() => {})
    throw err
  }
}

/** `args` is the whole FFmpeg argument list ending in the output path; the output becomes a sealed file at that path. */
export async function runSealedTo(t: SealedTarget, argsWithOutput: string[], opts: { signal?: AbortSignal; onTime?: (s: number) => void } = {}): Promise<void> {
  const dst = argsWithOutput[argsWithOutput.length - 1]
  const key = t.key()
  if (!key) throw new Error(LOCKED)
  await runFfmpegSealed({ args: withoutFaststart(argsWithOutput.slice(0, -1)), dst, domainKey: key, domain: Buffer.from(t.domain, 'hex'), signal: opts.signal, onTime: opts.onTime, locked: () => !t.key() })
}

/**
 * Routes an export's FFmpeg runs: a file made next to the output (`outDir`: the finished file, versions, parts) is written
 * sealed, everything else (scratch in the work folder or cache) goes to `plain` as before. Not real-time code.
 */
export function sealedRouting(t: SealedTarget, outDir: string, work: string, plain: (args: string[], opts: RunOpts) => Promise<void>) {
  type A = string[]
  const isSealedDst = (f: string): boolean => path.dirname(f) === outDir
  const run = async (args: A, opts: RunOpts = {}): Promise<void> => {
    if (!isSealedDst(args[args.length - 1])) return plain(args, opts)
    const i = args.indexOf('-filter_complex')
    // Windows refuses command lines over 32,767 characters: a long graph goes in a file, as runFfmpeg does.
    if (i < 0 || args.reduce((n, a) => n + a.length + 3, 0) <= 24_000) return runSealedTo(t, args, opts)
    const script = path.join(work, `graph-${randomUUID()}.txt`)
    await writeFile(script, args[i + 1])
    try {
      await runSealedTo(t, [...args.slice(0, i), '-/filter_complex', script, ...args.slice(i + 2)], opts)
    } finally {
      await rm(script, { force: true }).catch(() => {})
    }
  }
  /** Runs `fn` on a file; a sealed one is read through a loopback stream and never decrypted to disk. */
  const read = <T,>(file: string, fn: (f: string) => Promise<T>): Promise<T> => (isSealedDst(file) ? t.readable(file, fn) : fn(file))
  return { isSealedDst, run, read }
}
type RunOpts = { signal?: AbortSignal; onTime?: (s: number) => void }

export interface SealedRun {
  /** FFmpeg arguments WITHOUT the output (inputs, filters, codecs); `-f`, container flags and `pipe:1` are appended. */
  args: string[]
  /** Destination name; its extension picks the container unless `ext` is given. The encrypted file appears under this name only when complete. */
  dst: string
  /** Container extension without a dot, for a destination whose name does not end in it (a cache file `x.mp4.mmenc`). */
  ext?: string
  domainKey: DomainKey
  domain: Buffer
  signal?: AbortSignal
  onTime?: (seconds: number) => void
  /** True once the protected area was locked: the run is failed and nothing is left (FFmpeg exits 0 after a cut-off read). */
  locked?: () => boolean
  /** Test seam: replaces the FFmpeg binary. */
  bin?: string
}

const LOCKED = 'A protected folder was locked while this was running, so it was stopped.'

/** Runs FFmpeg into a sealed file. Resolves when `dst` exists, complete; on any failure or cancel leaves neither `dst` nor `dst.part`. */
export async function runFfmpegSealed(run: SealedRun): Promise<void> {
  const c = sealedContainer(run.ext ?? run.dst.slice(run.dst.lastIndexOf('.') + 1))
  if (!c) throw new Error('This format needs a seekable output file, which a protected destination cannot have without a plain copy. Choose MKV, MP4 or another streaming format.')
  if (run.signal?.aborted) throw new Error('cancelled')
  const bin = run.bin ?? FFMPEG
  const local = await localArgs([...run.args, '-f', c.fmt, ...c.args, 'pipe:1'], run.signal, { mmenc: await mmencUsable(bin) })
  const w = await ChunkedWriter.create(run.domainKey, run.domain, run.dst)
  try {
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(bin, ['-hide_banner', '-y', '-nostdin', '-progress', 'pipe:2', '-nostats', ...local.args], { windowsHide: true, stdio: keyStdio(['ignore', 'pipe', 'pipe'], local.mmenc) })
      deliverKeys(proc, local.mmenc)
      let chain: Promise<void> = Promise.resolve()
      let failed: Error | null = null
      const fail = (err: Error): void => {
        failed ??= err
        proc.kill('SIGKILL')
      }
      proc.stdout!.on('data', (chunk: Buffer) => {
        // Writes stay in order; backpressure keeps at most a few chunks in memory.
        proc.stdout!.pause()
        chain = chain.then(() => w.write(chunk)).then(() => void proc.stdout!.resume(), (e) => fail(e as Error))
      })
      let stderr = ''
      proc.stderr!.on('data', (chunk: Buffer) => {
        const t = chunk.toString()
        stderr = (stderr + t).slice(-8000)
        const m = [...t.matchAll(/out_time_us=(\d+)/g)].pop()
        if (m && run.onTime) run.onTime(Number(m[1]) / 1e6)
      })
      const onAbort = (): void => fail(new Error('cancelled'))
      run.signal?.addEventListener('abort', onAbort, { once: true })
      proc.on('error', (e) => {
        run.signal?.removeEventListener('abort', onAbort)
        reject(e)
      })
      proc.on('close', (code) => {
        run.signal?.removeEventListener('abort', onAbort)
        void chain.then(() => {
          if (failed) return reject(failed)
          if (run.signal?.aborted) return reject(new Error('cancelled'))
          if (code !== 0) {
            const tail = stderr.split(/\r?\n/).filter((l) => !/^[a-z_0-9]+=/.test(l)).slice(-6).join('\n')
            return reject(new Error(`ffmpeg exited with code ${code}\n${tail}`.trim()))
          }
          resolve()
        })
      })
    })
    if (local.revoked() || run.locked?.()) throw new Error(LOCKED)
    await w.finish()
  } catch (err) {
    await w.abort().catch(() => {})
    throw err
  } finally {
    local.release()
  }
}
