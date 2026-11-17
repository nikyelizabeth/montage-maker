import { spawn } from 'node:child_process'
import { createDecipheriv, randomBytes } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { mkdtemp, open, rename, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { decryptChunked, fileKey, HEADER_LEN, IntegrityError, layout, makeHeader, type Header } from './chunked'
import { readFile } from 'node:fs/promises'
import { FFMPEG } from './ffmpeg'
import { deliverKeys, issueMmenc, keyStdio, mmencUsable, type MmencInput, type MmencLease } from './mmencInput'
import { localArgs } from './protectedPaths'

/**
 * Sealed FFmpeg OUTPUT through the self-built `mmenc:` protocol (scripts/ffmpeg/patches/mmencproto.c, write side).
 * Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3, decision "sequential only" (manager 2026-11-14).
 *
 * FFmpeg appends MMENC2 chunks itself, so a result bound for a protected destination never exists as a plain file
 * and needs no pipe through main. The protocol refuses every backward seek (EIO, fail closed): a muxer that patches
 * earlier bytes would force a rewrite of a sealed chunk, i.e. a reused AES-GCM key + nonce. Callers must therefore
 * pick a muxer setup that never seeks back (`sequentialMuxerArgs`); anything else is refused up front.
 *
 * - The header (fresh file id + nonce prefix) is made here and passed as `-mmenc_header` (it is not secret). The
 *   per-file key travels through one inherited pipe (fd 3), never in argv, the environment or a file.
 * - Output goes to `<dst>.part` (already MMENC2) and is renamed only after FFmpeg exited 0, the header is the one
 *   made here, the size is a valid chunk layout and the final chunk authenticates with the "last" flag
 *   (`authenticateSealedEnd`). Because every nonce carries the chunk index and the last flag, this proves the file
 *   was not cut short; earlier chunks are written once in order (no seek back) and are authenticated on every read.
 *   On any failure, cancel or lock neither `dst` nor `dst.part` is left.
 *
 * Thread: main-process control code only.
 */

/** Containers whose FFmpeg muxer never seeks back when given these options. AVI/GIF/WAV/classic MP4 are NOT here. */
const SEQUENTIAL: Record<string, { fmt: string; args: string[] }> = {
  mp4: { fmt: 'mp4', args: ['-movflags', 'frag_keyframe+empty_moov+default_base_moof'] },
  m4v: { fmt: 'mp4', args: ['-movflags', 'frag_keyframe+empty_moov+default_base_moof'] },
  mov: { fmt: 'mov', args: ['-movflags', 'frag_keyframe+empty_moov+default_base_moof'] },
  // Matroska/WebM: live mode writes no Cues and no size patch-ups.
  mkv: { fmt: 'matroska', args: ['-live', '1'] },
  webm: { fmt: 'webm', args: ['-live', '1'] },
  mka: { fmt: 'matroska', args: ['-live', '1'] },
  // Sequential scratch format for intermediates that would otherwise be AVI/GIF/WAV.
  nut: { fmt: 'nut', args: [] },
  ts: { fmt: 'mpegts', args: [] },
  flac: { fmt: 'flac', args: [] },
  mp3: { fmt: 'mp3', args: ['-write_xing', '0'] },
  ogg: { fmt: 'ogg', args: [] },
  opus: { fmt: 'opus', args: [] }
}

/** Muxer arguments that keep `ext` from seeking back; null when the container cannot be written sequentially. */
export function sequentialMuxerArgs(ext: string): { fmt: string; args: string[] } | null {
  const e = ext.toLowerCase().replace(/^\./, '')
  const m = SEQUENTIAL[e]
  return m ? { fmt: m.fmt, args: [...m.args] } : null
}

/** Arguments that would make a muxer seek back (or a plain output): refused rather than silently stripped. */
const FORBIDDEN = new Set(['faststart', '+faststart'])
export function assertNoSeekBack(args: string[]): void {
  args.forEach((a, i) => {
    if (a === '-movflags' && args[i + 1] && args[i + 1].split(/[+,]/).some((f) => FORBIDDEN.has(f))) {
      throw new Error('faststart rewrites the file start and cannot be written to a sealed output.')
    }
    if (a === '-f' && args[i + 1] === 'pipe') throw new Error('Unexpected output format.')
  })
}

export interface SealedSeekableRun {
  /** FFmpeg arguments up to, not including, the output. */
  args: string[]
  /** Final destination; the file appears here only when complete. */
  dst: string
  domain: Buffer
  /** Per-file key for the new file's id (caller side wipes nothing; this wipes the copy it gets). Throws when the area is locked. */
  key: (fileId: Buffer) => Buffer
  /** Container extension without a dot; defaults to the destination's extension. */
  ext?: string
  signal?: AbortSignal
  onTime?: (seconds: number) => void
  /**
   * Sealed scratch files read as inputs (`scratchFfmpegTransform` builds the groups in `args`, key pipes fd 3..).
   * Cannot be combined with protected Library inputs in the same run (their pipes would take the same fds).
   */
  inputLeases?: MmencLease[]
  /** True once the protected area was locked. */
  locked?: () => boolean
  /** Test seam: replaces the FFmpeg binary. */
  bin?: string
  /** Test seam: arguments placed before FFmpeg's (e.g. a stub script when `bin` is node). */
  binArgs?: string[]
  /** Test seam: chunk size log2 (default 20 = 1 MiB is made by makeHeader). */
  chunkLog2?: number
}

const LOCKED = 'A protected folder was locked while this was running, so it was stopped.'
const INCOMPLETE = 'The protected output was not written completely, so it was not kept.'
const TAG = 16

/**
 * Checks that a sealed `.part` is complete: header equal to the one we issued, a size that is a valid chunk layout,
 * and the final chunk opening with the "last" nonce flag. Nonce layout mirrors chunked.ts `nonce()` (prefix | index
 * u32 BE | last). Throws (fail closed) otherwise. `fileKeyBuf` is the per-file key; the caller wipes it.
 */
export async function authenticateSealedEnd(file: string, header: Header, fileKeyBuf: Buffer): Promise<void> {
  const fh = await open(file, 'r')
  try {
    const size = (await fh.stat()).size
    const lay = layout(size, header.chunkSize)
    if (!lay) throw new IntegrityError(INCOMPLETE)
    const head = Buffer.alloc(HEADER_LEN)
    const hr = await fh.read(head, 0, HEADER_LEN, 0)
    if (hr.bytesRead !== HEADER_LEN || !head.equals(header.raw)) throw new IntegrityError(INCOMPLETE)
    const lastIndex = lay.chunks - 1
    const start = HEADER_LEN + lastIndex * (header.chunkSize + TAG)
    const sealed = Buffer.alloc(size - start)
    const cr = await fh.read(sealed, 0, sealed.length, start)
    if (cr.bytesRead !== sealed.length || sealed.length < TAG) throw new IntegrityError(INCOMPLETE)
    const nonce = Buffer.alloc(12)
    header.prefix.copy(nonce, 0)
    nonce.writeUInt32BE(lastIndex, 7)
    nonce[11] = 1
    const d = createDecipheriv('aes-256-gcm', fileKeyBuf, nonce)
    d.setAAD(header.raw)
    d.setAuthTag(sealed.subarray(sealed.length - TAG))
    try {
      const plain = Buffer.concat([d.update(sealed.subarray(0, sealed.length - TAG)), d.final()])
      plain.fill(0)
    } catch {
      throw new IntegrityError(INCOMPLETE)
    }
  } finally {
    await fh.close()
  }
}

/** Runs FFmpeg writing a sealed file. Resolves when `dst` exists, complete and authenticated; otherwise leaves nothing. */
export async function runFfmpegSealedSeekable(run: SealedSeekableRun): Promise<void> {
  const ext = run.ext ?? run.dst.slice(run.dst.lastIndexOf('.') + 1)
  const c = sequentialMuxerArgs(ext)
  if (!c) throw new Error('This format needs a seekable output file, which a protected destination cannot have without a plain copy. Choose MKV, MP4 or another streaming format.')
  assertNoSeekBack(run.args)
  if (run.signal?.aborted) throw new Error('cancelled')
  const bin = run.bin ?? FFMPEG
  const header = makeHeader(run.domain, run.chunkLog2)
  const part = `${run.dst}.part`
  // Protected inputs (Library items) are resolved as `runFfmpeg` does: key pipes are fd 3.. for the inputs, the output key follows.
  const local = await localArgs(run.args, run.signal, { mmenc: await mmencUsable(bin) })
  const inputLeases = run.inputLeases ?? []
  if (inputLeases.length && local.mmenc.length) {
    local.release()
    throw new Error('A sealed scratch input and a protected Library input cannot be read in the same run.')
  }
  const keyLeases = [...local.mmenc, ...inputLeases]
  const outFd = 3 + keyLeases.length
  const lease = issueMmenc({ file: part, domain: run.domain.toString('hex'), key: () => run.key(header.fileId) } as MmencInput)
  try {
    await new Promise<void>((resolve, reject) => {
      const args = [
        '-hide_banner', '-y', '-nostdin', '-progress', 'pipe:1', '-nostats',
        // A protected input that could not use `mmenc:` is served over loopback HTTP.
        '-protocol_whitelist', local.args.some((a) => a.startsWith('http://127.0.0.1')) ? 'mmenc,file,http,tcp' : 'mmenc,file',
        ...local.args, '-f', c.fmt, ...c.args,
        '-mmenc_keyfd', String(outFd), '-mmenc_header', header.raw.toString('hex'), `mmenc:${part}`
      ]
      const proc = spawn(bin, [...(run.binArgs ?? []), ...args], { windowsHide: true, stdio: [...keyStdio(['ignore', 'pipe', 'pipe'], keyLeases), 'pipe'] })
      deliverKeys(proc, keyLeases)
      let failed: Error | null = null
      const k = proc.stdio[outFd] as NodeJS.WritableStream
      k.on('error', () => undefined)
      let key: Buffer | null = null
      try {
        key = lease.input.key()
        k.end(key)
      } catch (e) {
        k.end()
        failed = e as Error
        proc.kill('SIGKILL')
      } finally {
        key?.fill(0)
      }
      lease.attach(proc)
      let stderr = ''
      proc.stdout!.on('data', (chunk: Buffer) => {
        const m = [...chunk.toString().matchAll(/out_time_us=(\d+)/g)].pop()
        if (m && run.onTime) run.onTime(Number(m[1]) / 1e6)
      })
      proc.stderr!.on('data', (chunk: Buffer) => {
        stderr = (stderr + chunk.toString()).slice(-8000)
      })
      const onAbort = (): void => {
        failed ??= new Error('cancelled')
        proc.kill('SIGKILL')
      }
      run.signal?.addEventListener('abort', onAbort, { once: true })
      proc.on('error', (e) => {
        run.signal?.removeEventListener('abort', onAbort)
        reject(e)
      })
      proc.on('close', (code) => {
        run.signal?.removeEventListener('abort', onAbort)
        if (failed) return reject(failed)
        if (code !== 0) return reject(new Error(`ffmpeg exited with code ${code}\n${stderr.split(/\r?\n/).slice(-6).join('\n')}`.trim()))
        resolve()
      })
    })
    if (lease.revoked() || run.locked?.() || local.revoked() || inputLeases.some((l) => l.revoked())) throw new Error(LOCKED)
    // Exit code 0 is not proof: mmencproto.c's close skips the final chunk after a refused seek and still returns 0
    // (fix pending in the next FFmpeg rebuild), so a muxer that ignores the failed seek leaves a cut file.
    let fk: Buffer | null = null
    try {
      fk = run.key(header.fileId)
      await authenticateSealedEnd(part, header, fk)
    } finally {
      fk?.fill(0)
    }
    await rename(part, run.dst)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    await rm(run.dst, { force: true }).catch(() => {})
    throw err
  } finally {
    lease.release()
    local.release()
  }
}

// ---------------------------------------------------------------------------------------------
// Capability probe: functional, because a binary without the write side answers EROFS.

const probed = new Map<string, Promise<boolean>>()

/** True when this FFmpeg binary can write a sealed MMENC2 file (a tiny NUT file is written, opened and compared). `MM_MMENC=0` turns it off. */
export function mmencWriteUsable(bin: string): Promise<boolean> {
  if (process.env['MM_MMENC'] === '0') return Promise.resolve(false)
  let stamp = 0
  try {
    stamp = existsSync(bin) ? statSync(bin).mtimeMs : 0
  } catch {
    stamp = 0
  }
  const id = `${bin}|${stamp}`
  let p = probed.get(id)
  if (!p) {
    p = probeWrite(bin).catch(() => false)
    probed.set(id, p)
  }
  return p
}

async function probeWrite(bin: string): Promise<boolean> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-wprobe-'))
  try {
    const domainKey = randomBytes(32)
    const dst = path.join(dir, 'w.nut')
    await runFfmpegSealedSeekable({
      bin,
      args: ['-f', 'lavfi', '-i', 'anullsrc=r=8000:cl=mono', '-t', '0.2'],
      dst,
      domain: randomBytes(16),
      key: (fileId) => fileKey(domainKey, fileId),
      chunkLog2: 10 // several small chunks: exercises the chunk boundary and last-chunk logic
    })
    const plain = decryptChunked(domainKey, await readFile(dst))
    return plain.length > 0
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}
