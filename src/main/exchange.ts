/**
 * Stem/project exchange package (MU-9): write and read the package folder described in src/shared/exchange.ts.
 *
 * Safety:
 *   - The package is built in a sibling `<dest>.part-<random>` folder and renamed into place only when complete; an existing
 *     destination is never overwritten; a failed write removes the part folder.
 *   - Protected: entries and the manifest are MMENC2 (chunked AES-256-GCM under the area key) and written from memory, so no
 *     plaintext and no track name reaches the disk. A source marked protected without a key is refused (no plain fallback).
 *   - Entries are produced one at a time (`data()` callbacks), so only one stem is in memory at once.
 *   - Read: strict manifest validation, entry paths limited to the format's own folders and re-checked against the package
 *     folder, plain size + SHA-256 verified for every entry (changed, swapped or cut files are refused).
 */
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { decryptChunked, encryptChunked, IntegrityError, isChunkedBuffer, parseHeader, type DomainKey } from './chunked'
import {
  EXCHANGE_FORMAT,
  EXCHANGE_MANIFEST_PLAIN,
  EXCHANGE_MANIFEST_SEALED,
  EXCHANGE_MARKER,
  EXCHANGE_VERSION,
  planEntryFiles,
  validateManifest,
  validateMarker,
  type ExchangeEntry,
  type ExchangeEntryKind,
  type ExchangeExt,
  type ExchangeManifest,
  type ExchangeMarkerFile
} from '../shared/exchange'

export interface ExchangeInputEntry {
  kind: ExchangeEntryKind
  name: string
  ext: ExchangeExt
  /** Produces the plain bytes of this entry (called once, in order). */
  data: () => Promise<Buffer>
}

export interface ExchangeWriteInput {
  title: string
  durationSec?: number
  sampleRate?: number | null
  tempoMap?: ExchangeManifest['tempoMap']
  timeSignature?: ExchangeManifest['timeSignature']
  key?: string | null
  markers?: ExchangeManifest['markers']
  entries: ExchangeInputEntry[]
  /** The source song/project is in a protected area: the package must be encrypted. */
  sourceProtected: boolean
}

/** Area key + 16-byte domain id of the protected area the package is sealed to. */
export interface ExchangeProtection {
  domain: Buffer
  key: DomainKey
}

export class ExchangeError extends Error {}

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex')

async function exists(p: string): Promise<boolean> {
  try {
    await stat(p)
    return true
  } catch {
    return false
  }
}

/** Write a package folder at `dest` (must not exist). Returns the manifest written. */
export async function writeExchangePackage(dest: string, input: ExchangeWriteInput, protection?: ExchangeProtection | null, now = new Date()): Promise<ExchangeManifest> {
  if (input.sourceProtected && !protection) throw new ExchangeError('This song is protected: its exchange package can only be saved encrypted.')
  if (protection && protection.domain.length !== 16) throw new ExchangeError('The protected area id is invalid.')
  if (await exists(dest)) throw new ExchangeError('A file or folder with that name already exists.')
  const sealed = !!protection
  const files = planEntryFiles(input.entries, sealed)
  const part = `${dest}.part-${randomBytes(4).toString('hex')}`
  const entries: ExchangeEntry[] = []
  try {
    await mkdir(part, { recursive: false })
    for (let i = 0; i < input.entries.length; i++) {
      const e = input.entries[i]!
      const file = files[i]!
      const plain = await e.data()
      entries.push({ kind: e.kind, name: e.name, file, ext: e.ext, size: plain.length, sha256: sha256(plain) })
      const out = path.join(part, ...file.split('/'))
      await mkdir(path.dirname(out), { recursive: true })
      await writeFile(out, protection ? encryptChunked(protection.key, protection.domain, plain) : plain, { flag: 'wx' })
    }
    const manifest: ExchangeManifest = {
      format: EXCHANGE_FORMAT,
      version: EXCHANGE_VERSION,
      title: input.title,
      createdAt: now.toISOString(),
      durationSec: input.durationSec ?? 0,
      sampleRate: input.sampleRate ?? null,
      tempoMap: input.tempoMap ?? [],
      timeSignature: input.timeSignature ?? null,
      key: input.key ?? null,
      markers: input.markers ?? [],
      entries
    }
    // Validate what we write with the same rules the reader uses, so a package we make always opens.
    const check = validateManifest(JSON.parse(JSON.stringify(manifest)), sealed)
    if (!check.ok) throw new ExchangeError(check.error)
    const json = Buffer.from(JSON.stringify(manifest, null, 2), 'utf8')
    if (protection) await writeFile(path.join(part, EXCHANGE_MANIFEST_SEALED), encryptChunked(protection.key, protection.domain, json), { flag: 'wx' })
    else await writeFile(path.join(part, EXCHANGE_MANIFEST_PLAIN), json, { flag: 'wx' })
    const marker: ExchangeMarkerFile = { format: EXCHANGE_FORMAT, version: EXCHANGE_VERSION, protected: sealed }
    await writeFile(path.join(part, EXCHANGE_MARKER), JSON.stringify(marker, null, 2), { flag: 'wx' })
    if (await exists(dest)) throw new ExchangeError('A file or folder with that name already exists.')
    await rename(part, dest)
    return manifest
  } catch (err) {
    await rm(part, { recursive: true, force: true }).catch(() => {})
    throw err
  }
}

export interface OpenedExchangePackage {
  manifest: ExchangeManifest
  protected: boolean
  /** 16-byte domain id of a protected package (null for plain). */
  domain: Buffer | null
  /** Plain bytes of one entry, after size + SHA-256 checks. Protected entries are decrypted in memory only. */
  read(entry: ExchangeEntry): Promise<Buffer>
}

const MAX_MANIFEST = 4 * 1024 * 1024

/**
 * Open a package folder. `keyFor(domain)` returns the key of an unlocked protected area, or null (locked or unknown):
 * then a protected package is refused with a message and nothing is decrypted.
 */
export async function openExchangePackage(dir: string, keyFor?: (domain: Buffer) => DomainKey | null): Promise<OpenedExchangePackage> {
  const root = path.resolve(dir)
  let markerRaw: unknown
  try {
    const buf = await readFile(path.join(root, EXCHANGE_MARKER))
    if (buf.length > 64 * 1024) throw new Error('too big')
    markerRaw = JSON.parse(buf.toString('utf8'))
  } catch {
    throw new ExchangeError('This folder is not a Montage Mirage exchange package.')
  }
  const marker = validateMarker(markerRaw)
  if (!marker) throw new ExchangeError('This folder is not a Montage Mirage exchange package.')
  if (marker.version !== EXCHANGE_VERSION) throw new ExchangeError('This exchange package was made by a newer version.')
  const sealed = marker.protected
  let key: DomainKey | null = null
  let domain: Buffer | null = null
  let manifestBuf: Buffer
  const manifestFile = path.join(root, sealed ? EXCHANGE_MANIFEST_SEALED : EXCHANGE_MANIFEST_PLAIN)
  const st = await stat(manifestFile).catch(() => null)
  if (!st || !st.isFile()) throw new ExchangeError('The package manifest is missing.')
  if (st.size > MAX_MANIFEST) throw new ExchangeError('The package manifest is too large.')
  const raw = await readFile(manifestFile)
  if (sealed) {
    if (!isChunkedBuffer(raw)) throw new ExchangeError('The package manifest is damaged.')
    domain = Buffer.from(parseHeader(raw).domain)
    key = keyFor?.(domain) ?? null
    if (!key) throw new ExchangeError('This package is protected. Unlock the protected area it belongs to, then open it again.')
    try {
      manifestBuf = decryptChunked(key, raw)
    } catch (err) {
      if (err instanceof IntegrityError) throw new ExchangeError('The package manifest is damaged or was changed.')
      throw err
    }
  } else {
    manifestBuf = raw
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(manifestBuf.toString('utf8'))
  } catch {
    throw new ExchangeError('The package manifest is damaged.')
  }
  const v = validateManifest(parsed, sealed)
  if (!v.ok) throw new ExchangeError(v.error)
  const manifest = v.manifest
  const listed = new Set(manifest.entries)
  const openKey = key
  const openDomain = domain

  return {
    manifest,
    protected: sealed,
    domain,
    async read(entry) {
      if (!listed.has(entry)) throw new ExchangeError('That file is not part of this package.')
      const file = path.resolve(root, ...entry.file.split('/'))
      if (path.dirname(path.dirname(file)) !== root) throw new ExchangeError('A file path in the package is not allowed.')
      const fst = await stat(file).catch(() => null)
      if (!fst || !fst.isFile()) throw new ExchangeError(`"${entry.name}" is missing from the package.`)
      // L4: the lexical check above does not see junctions / symlinks; the real path must stay inside the package too.
      const [realFile, realRoot] = await Promise.all([realpath(file).catch(() => null), realpath(root).catch(() => null)])
      const same = (a: string, b: string): boolean => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b)
      if (!realFile || !realRoot || !same(path.dirname(path.dirname(realFile)), realRoot)) {
        throw new ExchangeError('A file path in the package is not allowed.')
      }
      const buf = await readFile(realFile)
      let plain: Buffer
      if (sealed) {
        if (!isChunkedBuffer(buf) || !parseHeader(buf).domain.equals(openDomain!)) throw new ExchangeError(`"${entry.name}" is damaged or was changed.`)
        try {
          plain = decryptChunked(openKey!, buf)
        } catch (err) {
          if (err instanceof IntegrityError) throw new ExchangeError(`"${entry.name}" is damaged or was changed.`)
          throw err
        }
      } else {
        plain = buf
      }
      if (plain.length !== entry.size || sha256(plain) !== entry.sha256) throw new ExchangeError(`"${entry.name}" is damaged or was changed.`)
      return plain
    }
  }
}
