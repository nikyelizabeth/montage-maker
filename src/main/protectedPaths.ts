import { stat } from 'node:fs/promises'
import { isProtectedPath } from '../shared/library'
import { MAX_MMENC_INPUTS, type MmencLease } from './mmencInput'

/**
 * How code that reads media (FFmpeg, ffprobe, sharp, sizes) reaches encrypted Library items
 * (`mmlib:` references). The Library registers the implementation when the app starts; this module
 * has no other dependencies so the low-level readers can use it without import cycles.
 */
export interface LocalFile {
  file: string
  /** Called when the reader is done with the file (a temporary decrypted copy may then be removed). */
  release: () => void
  /** Set for a stream URL: true once a lock cut the stream, so the job must fail whatever FFmpeg's exit code says. */
  revoked?: () => boolean
  /** Set when FFmpeg reads the item itself through `mmenc:` (`file` is then unused); the key travels by inherited pipe. */
  mmenc?: MmencLease
}

export interface ProtectedAccess {
  /** A file FFmpeg can open: a temporary decrypted copy, made only when strict mode allows it. */
  local: (p: string, signal?: AbortSignal, opts?: LocalOptions) => Promise<LocalFile>
  /** The whole decrypted file in memory (photos for sharp; refused for very large files). */
  buffer: (p: string) => Promise<Buffer>
  /** Plaintext size and the item's date, or null while locked or unknown. */
  stat: (p: string) => Promise<{ size: number; mtimeMs: number } | null>
}

/** What `local` may be asked for. */
export interface LocalOptions {
  /** The caller can read a loopback stream URL (an FFmpeg/ffprobe input): no plaintext copy is made. */
  stream?: boolean
  /** The caller is an FFmpeg launch that delivers keys by inherited pipe (`mmenc:` input); falls back to a stream when unavailable. */
  mmenc?: boolean
  /** File extension of the item (helps FFmpeg's format probe on a stream URL). */
  ext?: string
}

/** A loopback stream URL handed out by the protected stream registry. */
export const STREAM_URL = /^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{48}(\.[a-z0-9]{1,8})?$/

/** Adds FFmpeg's protocol whitelist when an argument list reads a protected stream (default-deny other protocols). */
export function withStreamOptions(args: string[]): string[] {
  return args.some((a) => STREAM_URL.test(a)) ? ['-protocol_whitelist', 'http,tcp,file,pipe,crypto', ...args] : withLocalWhitelist(args)
}

/** Protocols a local-input FFmpeg launch may open (no network, no devices of its own). */
export const LOCAL_PROTOCOLS = 'file,pipe,crc,subfile,concat'

/**
 * FFmpeg applies `-protocol_whitelist` to the next `-i` only, so it is inserted before every local input.
 * Inputs that are not plain paths (a `scheme://` URL, which would need a network protocol) are left alone.
 */
export function withLocalWhitelist(args: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-i' && i + 1 < args.length && !/^[a-z][a-z0-9+.-]{1,}:\/\//i.test(args[i + 1]) && !args[i + 1].startsWith('mmenc:')) out.push('-protocol_whitelist', LOCAL_PROTOCOLS)
    out.push(args[i])
  }
  return out
}

export class StrictModeError extends Error {
  constructor() {
    super('Strict mode is on for protected folders: this needs a temporary decrypted copy, which strict mode does not allow.')
  }
}

/** A protected item that is locked or gone; the message is meant for people. */
export class UnavailableError extends Error {}

let access: ProtectedAccess | null = null

export function registerProtectedAccess(a: ProtectedAccess): void {
  access = a
}

const noop = (): void => {}

/**
 * Sealed scratch files (MMENC2 under the session key, see scratch.ts) named as an FFmpeg `-i` input are read through `mmenc:`
 * exactly like protected Library items, so every launcher that goes through `localArgs` can take one. scratch.ts registers this.
 */
export interface ScratchInputs {
  is: (p: string) => boolean
  lease: (p: string) => Promise<MmencLease>
}
let scratchInputs: ScratchInputs | null = null
export function registerScratchInputs(s: ScratchInputs): void {
  scratchInputs = s
}

async function plainOrDecrypted(p: string, signal?: AbortSignal, opts?: LocalOptions): Promise<LocalFile> {
  if (!isProtectedPath(p)) return { file: p, release: noop }
  if (!access) throw new Error('This item is in a protected Library folder that is not available.')
  return access.local(p, signal, opts)
}

/**
 * A file FFmpeg/ffprobe can open. An animated WebP (which they can't decode) is replaced by its
 * converted video: cached for ordinary files, a temporary file next to the decrypted copy for
 * protected ones (released with it, never kept in plain).
 */
export async function localFile(p: string, signal?: AbortSignal, opts?: { stream?: boolean; mmenc?: boolean }): Promise<LocalFile> {
  const webp = /\.webp$/i.test(p)
  // An animated WebP is converted from a real file, so it never streams.
  const l = await plainOrDecrypted(p, signal, { stream: !!opts?.stream && !webp, mmenc: !!opts?.mmenc && !webp, ext: /\.[a-z0-9]{1,8}$/i.exec(p)?.[0] })
  if (!webp) return l
  try {
    const { playableWebp } = await import('./animatedWebp')
    const c = await playableWebp(l.file, p, { cache: !isProtectedPath(p), signal })
    if (!c) return l
    return { file: c.file, release: () => { c.release(); l.release() } }
  } catch (err) {
    l.release()
    throw err
  }
}

export async function protectedBuffer(p: string): Promise<Buffer> {
  if (!access) throw new Error('This item is in a protected Library folder that is not available.')
  return access.buffer(p)
}

/** Like `fs.stat` for media: protected items report their plaintext size; null when missing or locked. */
export async function mediaStat(p: string): Promise<{ size: number; mtimeMs: number; isFile: () => boolean } | null> {
  if (isProtectedPath(p)) {
    const s = await access?.stat(p).catch(() => null)
    return s ? { ...s, isFile: () => true } : null
  }
  return stat(p).catch(() => null)
}

/**
 * The input options just before a `-i` that now names a converted video instead of a GIF-like file:
 * `-ignore_loop` belongs to the GIF reader only (1 = play once: dropped; 0 = loop: `-stream_loop -1`).
 */
export function asVideoInput(out: string[]): void {
  for (let j = out.length - 2; j >= 0 && j >= out.length - 14; j--) {
    if (out[j] === '-i') return
    if (out[j] === '-ignore_loop') {
      const loop = out[j + 1] === '0'
      out.splice(j, 2, ...(loop ? ['-stream_loop', '-1'] : []))
      return
    }
  }
}

/** Replaces protected references in an argument list with local files for one process run. */
export async function localArgs(
  args: string[],
  signal?: AbortSignal,
  opts?: { mmenc?: boolean }
): Promise<{ args: string[]; release: () => void; revoked: () => boolean; mmenc: MmencLease[] }> {
  // An input (`-i x.webp`) may be an animated WebP; outputs and filters are never touched.
  const isInput = (i: number): boolean => /\.webp$/i.test(args[i]) && args[i - 1] === '-i'
  const isScratch = (i: number): boolean => !!scratchInputs && args[i - 1] === '-i' && scratchInputs.is(args[i])
  if (!args.some(isProtectedPath) && !args.some((_, i) => isInput(i) || isScratch(i))) return { args: withStreamOptions(args), release: noop, revoked: () => false, mmenc: [] }
  const held: LocalFile[] = []
  const mm: MmencLease[] = []
  try {
    const out: string[] = []
    for (let i = 0; i < args.length; i++) {
      const a = args[i]
      if (isScratch(i)) {
        if (!opts?.mmenc || mm.length >= MAX_MMENC_INPUTS) throw new Error('A sealed scratch input needs the mmenc reader, which this launch cannot use.')
        const lease = await scratchInputs!.lease(a)
        held.push({ file: a, release: () => lease.release(), revoked: () => lease.revoked(), mmenc: lease })
        out.splice(out.length - 1, 0, '-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', String(3 + mm.length))
        mm.push(lease)
        out.push(`mmenc:${a}`)
        continue
      }
      if (!isProtectedPath(a) && !isInput(i)) {
        out.push(a)
        continue
      }
      // Only `-i` inputs can read a stream; any other use of the reference still needs a file.
      const isIn = args[i - 1] === '-i'
      const l = await localFile(a, signal, { stream: isIn, mmenc: isIn && !!opts?.mmenc && mm.length < MAX_MMENC_INPUTS })
      held.push(l)
      if (/\.webp$/i.test(a) && !/\.webp$/i.test(l.file)) asVideoInput(out)
      if (l.mmenc) {
        // Per-input options go just before this input's `-i`; the key pipe is fd 3 + its position.
        out.splice(out.length - 1, 0, '-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', String(3 + mm.length))
        mm.push(l.mmenc)
        out.push(`mmenc:${l.mmenc.input.file}`)
      } else out.push(l.file)
    }
    return {
      args: withStreamOptions(out),
      release: () => held.forEach((l) => l.release()),
      revoked: () => held.some((l) => l.revoked?.()),
      mmenc: mm
    }
  } catch (err) {
    held.forEach((l) => l.release())
    throw err
  }
}
