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

export async function localFile(p: string, signal?: AbortSignal): Promise<LocalFile> {
  if (!isProtectedPath(p)) return { file: p, release: noop }
  if (!access) throw new Error('This item is in a protected Library folder that is not available.')
  return access.local(p, signal)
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

/** Replaces protected references in an argument list with local files for one process run. */
export async function localArgs(args: string[], signal?: AbortSignal): Promise<{ args: string[]; release: () => void }> {
  if (!args.some(isProtectedPath)) return { args, release: noop }
  const held: LocalFile[] = []
  try {
    const out: string[] = []
    for (const a of args) {
      if (!isProtectedPath(a)) {
        out.push(a)
        continue
      }
      const l = await localFile(a, signal)
      held.push(l)
      out.push(l.file)
    }
    return { args: out, release: () => held.forEach((l) => l.release()) }
  } catch (err) {
    held.forEach((l) => l.release())
    throw err
  }
}
