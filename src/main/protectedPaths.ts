import { stat } from 'node:fs/promises'
import { isProtectedPath } from '../shared/library'

/**
 * How code that reads media (FFmpeg, ffprobe, sharp, sizes) reaches encrypted Library items
 * (`mmlib:` references). The Library registers the implementation when the app starts; this module
 * has no other dependencies so the low-level readers can use it without import cycles.
 */
export interface LocalFile {
  file: string
  /** Called when the reader is done with the file (a temporary decrypted copy may then be removed). */
  release: () => void
}

export interface ProtectedAccess {
  /** A file FFmpeg can open: a temporary decrypted copy, made only when strict mode allows it. */
  local: (p: string, signal?: AbortSignal) => Promise<LocalFile>
  /** The whole decrypted file in memory (photos for sharp; refused for very large files). */
  buffer: (p: string) => Promise<Buffer>
  /** Plaintext size and the item's date, or null while locked or unknown. */
  stat: (p: string) => Promise<{ size: number; mtimeMs: number } | null>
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

async function plainOrDecrypted(p: string, signal?: AbortSignal): Promise<LocalFile> {
  if (!isProtectedPath(p)) return { file: p, release: noop }
  if (!access) throw new Error('This item is in a protected Library folder that is not available.')
  return access.local(p, signal)
}

/**
 * A file FFmpeg/ffprobe can open. An animated WebP (which they can't decode) is replaced by its
 * converted video: cached for ordinary files, a temporary file next to the decrypted copy for
 * protected ones (released with it, never kept in plain).
 */
export async function localFile(p: string, signal?: AbortSignal): Promise<LocalFile> {
  const l = await plainOrDecrypted(p, signal)
  if (!/\.webp$/i.test(p)) return l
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
export async function localArgs(args: string[], signal?: AbortSignal): Promise<{ args: string[]; release: () => void }> {
  // An input (`-i x.webp`) may be an animated WebP; outputs and filters are never touched.
  const isInput = (i: number): boolean => /\.webp$/i.test(args[i]) && args[i - 1] === '-i'
  if (!args.some(isProtectedPath) && !args.some((_, i) => isInput(i))) return { args, release: noop }
  const held: LocalFile[] = []
  try {
    const out: string[] = []
    for (let i = 0; i < args.length; i++) {
      const a = args[i]
      if (!isProtectedPath(a) && !isInput(i)) {
        out.push(a)
        continue
      }
      const l = await localFile(a, signal)
      held.push(l)
      if (/\.webp$/i.test(a) && !/\.webp$/i.test(l.file)) asVideoInput(out)
      out.push(l.file)
    }
    return { args: out, release: () => held.forEach((l) => l.release()) }
  } catch (err) {
    held.forEach((l) => l.release())
    throw err
  }
}
