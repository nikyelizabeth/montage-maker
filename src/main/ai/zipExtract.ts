// Safe extraction of a pinned runtime zip (AI plan 2.2). Pure Node, no dependency. The zip is already hash-checked by the
// downloader; these rules protect against a zip that is valid but hostile or changed: only files named in the manifest
// list, flat names, no symlinks / reparse points, no encryption, no ZIP64, bounded sizes, output length must match.
import { createHash } from 'node:crypto'
import { mkdir, open, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { inflateRawSync } from 'node:zlib'

export type ZipErrorCode = 'format' | 'unlisted' | 'name' | 'link' | 'method' | 'size' | 'duplicate' | 'missing'

export class ZipExtractError extends Error {
  readonly code: ZipErrorCode
  constructor(code: ZipErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export const MAX_ZIP_FILE_BYTES = 512 * 1024 ** 2
export const MAX_ZIP_TOTAL_BYTES = 1536 * 1024 ** 2
const MAX_ENTRIES = 200

interface Entry {
  name: string
  method: number
  csize: number
  usize: number
  offset: number
}

/** A name that can be written as one file directly inside the target folder. */
export const isFlatName = (n: string): boolean =>
  n.length > 0 && n.length <= 200 && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(n) && !n.includes('..') && !/[. ]$/.test(n)

function readCentralDirectory(buf: Buffer): Entry[] {
  // End of central directory record: last 22 bytes plus an optional comment (up to 65535 bytes).
  const from = Math.max(0, buf.length - 22 - 65535)
  let eocd = -1
  for (let i = buf.length - 22; i >= from; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new ZipExtractError('format', 'Not a zip file')
  const count = buf.readUInt16LE(eocd + 10)
  const cdSize = buf.readUInt32LE(eocd + 12)
  const cdOffset = buf.readUInt32LE(eocd + 16)
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new ZipExtractError('format', 'ZIP64 archives are not accepted')
  if (count > MAX_ENTRIES) throw new ZipExtractError('format', 'Too many entries')
  if (cdOffset + cdSize > eocd) throw new ZipExtractError('format', 'Bad central directory')
  const out: Entry[] = []
  let p = cdOffset
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new ZipExtractError('format', 'Bad central directory entry')
    const madeBy = buf.readUInt16LE(p + 4)
    const flags = buf.readUInt16LE(p + 8)
    const method = buf.readUInt16LE(p + 10)
    const csize = buf.readUInt32LE(p + 20)
    const usize = buf.readUInt32LE(p + 24)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const external = buf.readUInt32LE(p + 38)
    const offset = buf.readUInt32LE(p + 42)
    if (p + 46 + nameLen + extraLen + commentLen > buf.length) throw new ZipExtractError('format', 'Bad central directory entry')
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    p += 46 + nameLen + extraLen + commentLen
    if (flags & 1) throw new ZipExtractError('method', `Encrypted entry: ${name}`)
    if (method !== 0 && method !== 8) throw new ZipExtractError('method', `Unsupported compression in ${name}`)
    // Symlink: Unix mode in the high 16 bits when made on Unix (host 3); reparse point bit on the DOS attribute byte.
    const unixMode = madeBy >> 8 === 3 ? external >>> 16 : 0
    if ((unixMode & 0xf000) === 0xa000 || (external & 0x400) !== 0) throw new ZipExtractError('link', `Link entries are not accepted: ${name}`)
    if (csize === 0xffffffff || usize === 0xffffffff) throw new ZipExtractError('format', 'ZIP64 sizes are not accepted')
    out.push({ name, method, csize, usize, offset })
  }
  return out
}

export interface ExtractResult {
  /** SHA-256 of every file written, for the re-check just before spawn. */
  hashes: Record<string, string>
}

export interface ExtractOptions {
  /**
   * Optional single directory prefix inside the zip (must end with `/`, e.g. `Release/`). Entries under that
   * prefix are rewritten to the flat basename before the allowlist check; directory-only entries are skipped.
   */
  stripPrefix?: string
}

const STRIP_PREFIX_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*\/$/

/** Normalises a zip entry name to a flat allowlist name, or null to skip (directory marker under stripPrefix). */
export function flatZipName(raw: string, stripPrefix?: string): string | null {
  if (stripPrefix) {
    if (!STRIP_PREFIX_RE.test(stripPrefix)) throw new ZipExtractError('name', `Bad strip prefix: ${stripPrefix.slice(0, 40)}`)
    // Directory markers for the prefix itself (or empty after strip) are ignored.
    if (raw === stripPrefix || raw.endsWith('/')) return null
    if (!raw.startsWith(stripPrefix)) throw new ZipExtractError('name', `Zip entry outside strip prefix: ${raw.slice(0, 80)}`)
    const name = raw.slice(stripPrefix.length)
    if (/[\\/:]/.test(name) || name.startsWith('.') || name.split('/').includes('..') || !name) {
      throw new ZipExtractError('name', `Unsafe name in zip: ${raw.slice(0, 80)}`)
    }
    return name
  }
  if (/[\\/:]/.test(raw) || raw.startsWith('.') || raw.split('/').includes('..')) {
    throw new ZipExtractError('name', `Unsafe name in zip: ${raw.slice(0, 80)}`)
  }
  return raw
}

/**
 * Extracts `zipPath` into `destDir` (replaced). Only the names in `allowed` are accepted: any other entry (folder,
 * `..`, absolute path, drive, backslash, link, a file the manifest does not list) fails the whole extraction before
 * anything is written to `destDir`. Every name in `required` must be present.
 */
export async function extractZip(
  zipPath: string,
  destDir: string,
  allowed: readonly string[],
  required: readonly string[] = [],
  opts: ExtractOptions = {}
): Promise<ExtractResult> {
  const allow = new Set(allowed)
  const buf = await readFile(zipPath)
  const entries = readCentralDirectory(buf)
  const seen = new Set<string>()
  const planned: Array<{ entry: Entry; name: string }> = []
  let total = 0
  for (const e of entries) {
    const name = flatZipName(e.name, opts.stripPrefix)
    if (name === null) continue
    if (!allow.has(name) || !isFlatName(name)) throw new ZipExtractError('unlisted', `The zip contains a file that is not on the list: ${e.name.slice(0, 80)}`)
    if (seen.has(name.toLowerCase())) throw new ZipExtractError('duplicate', `Duplicate name in zip: ${name}`)
    seen.add(name.toLowerCase())
    if (e.usize > MAX_ZIP_FILE_BYTES) throw new ZipExtractError('size', `File too large: ${name}`)
    total += e.usize
    if (total > MAX_ZIP_TOTAL_BYTES) throw new ZipExtractError('size', 'The zip unpacks to too much data')
    planned.push({ entry: e, name })
  }
  for (const r of required) if (!seen.has(r.toLowerCase())) throw new ZipExtractError('missing', `The zip lacks ${r}`)

  // Decode everything in memory first; nothing touches destDir until all entries passed.
  const files: Array<{ name: string; data: Buffer }> = []
  for (const { entry: e, name } of planned) {
    if (e.offset + 30 > buf.length || buf.readUInt32LE(e.offset) !== 0x04034b50) throw new ZipExtractError('format', `Bad local header for ${name}`)
    const start = e.offset + 30 + buf.readUInt16LE(e.offset + 26) + buf.readUInt16LE(e.offset + 28)
    if (start + e.csize > buf.length) throw new ZipExtractError('format', `Truncated data for ${name}`)
    const raw = buf.subarray(start, start + e.csize)
    let data: Buffer
    try {
      data = e.method === 0 ? Buffer.from(raw) : inflateRawSync(raw, { maxOutputLength: Math.max(1, e.usize) })
    } catch {
      throw new ZipExtractError('size', `Could not unpack ${name} (corrupt or larger than declared)`)
    }
    if (data.length !== e.usize) throw new ZipExtractError('size', `Unpacked size differs from the header for ${name}`)
    files.push({ name, data })
  }

  const tmp = `${destDir}.tmp-${process.pid}-${Date.now()}`
  await rm(tmp, { recursive: true, force: true })
  await mkdir(tmp, { recursive: true })
  const hashes: Record<string, string> = {}
  try {
    for (const f of files) {
      await writeFile(path.join(tmp, f.name), f.data, { flag: 'wx' })
      hashes[f.name] = createHash('sha256').update(f.data).digest('hex')
    }
    await rm(destDir, { recursive: true, force: true })
    await rename(tmp, destDir)
  } catch (err) {
    await rm(tmp, { recursive: true, force: true }).catch(() => {})
    throw err
  }
  return { hashes }
}

/** Re-hashes the extracted files against the hashes computed at extraction; any difference, extra file or missing file fails. */
export async function verifyExtracted(destDir: string, hashes: Record<string, string>): Promise<boolean> {
  try {
    const names = await readdir(destDir)
    const want = Object.keys(hashes)
    if (names.length !== want.length || !names.every((n) => want.includes(n))) return false
    for (const n of want) {
      const fh = await open(path.join(destDir, n), 'r')
      try {
        const h = createHash('sha256')
        const b = Buffer.allocUnsafe(1 << 20)
        for (;;) {
          const { bytesRead } = await fh.read(b, 0, b.length, null)
          if (!bytesRead) break
          h.update(b.subarray(0, bytesRead))
        }
        if (h.digest('hex') !== hashes[n]) return false
      } finally {
        await fh.close()
      }
    }
    return true
  } catch {
    return false
  }
}
