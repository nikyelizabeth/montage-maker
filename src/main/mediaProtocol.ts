import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'

const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg'
}

const body = (file: string, start: number, end: number): ReadableStream =>
  Readable.toWeb(createReadStream(file, { start, end })) as unknown as ReadableStream

const headersFor = (name: string, decrypted = false): Record<string, string> => ({
  'content-type': TYPES[path.extname(name).toLowerCase()] ?? 'application/octet-stream',
  'accept-ranges': 'bytes',
  // The page loads media with crossOrigin so Web Audio and canvas reads work; only this app can use the scheme.
  'access-control-allow-origin': '*',
  // Decrypted bytes are never put in Chromium's disk cache.
  ...(decrypted ? { 'cache-control': 'no-store' } : {})
})

/** The byte range asked for: null for the whole file, 'bad' when it can't be satisfied. */
function rangeOf(req: Request, size: number): { start: number; end: number } | null | 'bad' {
  const range = req.headers.get('range')
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null
  if (!m || (!m[1] && !m[2])) return null
  let start: number
  let end: number
  if (!m[1]) {
    start = Math.max(0, size - Number(m[2]))
    end = size - 1
  } else {
    start = Number(m[1])
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
  }
  return start >= size || start > end ? 'bad' : { start, end }
}

function respond(req: Request, size: number, name: string, body: (start: number, end: number) => ReadableStream, onUnused?: () => void): Response {
  const headers = headersFor(name, !!onUnused)
  const r = rangeOf(req, size)
  if (r === 'bad') {
    onUnused?.()
    return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${size}` } })
  }
  if (!r) {
    if (size === 0) {
      onUnused?.()
      return new Response(null, { status: 200, headers: { ...headers, 'content-length': '0' } })
    }
    return new Response(body(0, size - 1), { status: 200, headers: { ...headers, 'content-length': String(size) } })
  }
  return new Response(body(r.start, r.end), {
    status: 206,
    headers: { ...headers, 'content-range': `bytes ${r.start}-${r.end}/${size}`, 'content-length': String(r.end - r.start + 1) }
  })
}

/** Headers for a whole decrypted file served at once (an app-encrypted thumbnail): never cached. */
export const decryptedHeaders = (contentType: string): Record<string, string> => ({ 'content-type': contentType, 'cache-control': 'no-store' })

/**
 * Whether `file` is inside one of `roots` (not a root itself), after resolving `.` and `..`; Windows
 * paths compare without regard to case. Used so the media protocol decrypts `.mmenc` files only where
 * the Library keeps its encrypted derived files, never one placed anywhere else on disk.
 */
export function isInsideAny(file: string, roots: string[]): boolean {
  const norm = (x: string): string => (process.platform === 'win32' ? path.resolve(x).toLowerCase() : path.resolve(x))
  const f = norm(file)
  return roots.some((r) => {
    const rel = path.relative(norm(r), f)
    return !!rel && rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel)
  })
}

/** Serves a local file with HTTP range support, so video and audio elements can seek without reading it all. */
export async function serveFile(req: Request, file: string): Promise<Response> {
  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) return new Response(null, { status: 404 })
  return respond(req, info.size, file, (start, end) => body(file, start, end))
}

export interface RangeReader {
  size: number
  read(start: number, end: number): Promise<Buffer>
  close(): Promise<void>
}

const PIECE = 1 << 20

/**
 * Serves an encrypted file the same way, decrypting only the chunks each piece of the requested range
 * needs (never the whole file). `name` gives the media type. The reader is closed when the response
 * ends or the player stops reading.
 */
export function serveReader(req: Request, reader: RangeReader, name: string): Response {
  let closed = false
  const close = (): void => {
    if (closed) return
    closed = true
    void reader.close()
  }
  return respond(
    req,
    reader.size,
    name,
    (start, end) => {
      let at = start
      return new ReadableStream({
        type: 'bytes',
        async pull(ctrl) {
          if (at > end) {
            close()
            ctrl.close()
            return
          }
          const to = Math.min(end, at + PIECE - 1)
          try {
            const data = await reader.read(at, to)
            at = to + 1
            ctrl.enqueue(new Uint8Array(data))
          } catch (err) {
            close()
            ctrl.error(err)
          }
        },
        cancel: close
      })
    },
    close
  )
}
