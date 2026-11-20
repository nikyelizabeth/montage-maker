/**
 * Library LUT catalog (COLOUR-K6).
 * Validated `.cube` text under `<library>/luts/`; encrypt when an unlocked protected area exists
 * (same protection boundary as Library objects). Built-ins are code-generated (never third-party files).
 */

import { createHash, randomBytes } from 'node:crypto'
import { access, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { builtinLuts, type BuiltinLutId } from '../../shared/colour/builtinLuts'
import {
  CUBE_MAX_BYTES,
  cubeToText,
  expand1dTo3d,
  parseCube,
  type CubeKind,
  type ParsedCube
} from '../../shared/colour/cubeParse'
import { decryptChunked, encryptChunked, type DomainKey } from '../chunked'
import { keyring } from '../keyring'
import { libraryDir, currentLibrary } from './service'

export interface LutListEntry {
  id: string
  title: string
  kind: CubeKind
  size: number
  sha256: string
  builtin?: BuiltinLutId
  encrypted: boolean
}

interface LutIndex {
  version: 1
  entries: Array<LutListEntry & { object?: string; domain?: string }>
}

const INDEX = 'index.json'

function lutsRoot(): string {
  return path.join(libraryDir(), 'luts')
}

function objectsDir(): string {
  return path.join(lutsRoot(), 'objects')
}

async function readIndex(): Promise<LutIndex> {
  try {
    const raw = JSON.parse(await readFile(path.join(lutsRoot(), INDEX), 'utf8')) as LutIndex
    if (raw?.version === 1 && Array.isArray(raw.entries)) return raw
  } catch {
    /* empty */
  }
  return { version: 1, entries: [] }
}

async function writeIndex(ix: LutIndex): Promise<void> {
  await mkdir(lutsRoot(), { recursive: true })
  await writeFile(path.join(lutsRoot(), INDEX), JSON.stringify(ix, null, 2), 'utf8')
}

/** Prefer the first unlocked Library protected-area key; else null → store plain. */
async function unlockDomain(): Promise<{ domain: string; key: DomainKey } | null> {
  const s = await currentLibrary()
  if (!s) return null
  for (const ix of s.openIndexes()) {
    if (!ix.domain) continue
    const key = keyring.handleFor(ix.domain, 'area')
    if (key) return { domain: ix.domain, key }
  }
  return null
}

function shaOf(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function builtinEntries(): LutListEntry[] {
  return builtinLuts().map((b) => ({
    id: `builtin:${b.id}`,
    title: b.title,
    kind: b.cube.kind,
    size: b.cube.size,
    sha256: shaOf(b.text),
    builtin: b.id,
    encrypted: false
  }))
}

/** List built-ins + imported Library LUTs. */
export async function listLuts(): Promise<LutListEntry[]> {
  const ix = await readIndex()
  const imported = ix.entries.map(({ object: _o, domain: _d, ...e }) => e)
  return [...builtinEntries(), ...imported]
}

export type LutImportResult =
  | { ok: true; entry: LutListEntry }
  | { ok: false; error: string; code?: string }

/** Import a `.cube` path into the Library LUT catalog (validate first). */
export async function importLutFile(filePath: string): Promise<LutImportResult> {
  let text: string
  try {
    // REVIEW-1.6.19: refuse oversize files before reading them whole into memory.
    if ((await stat(filePath)).size > CUBE_MAX_BYTES) {
      return { ok: false, error: 'The LUT file is too large.', code: 'too_large' }
    }
    const buf = await readFile(filePath)
    text = buf.toString('utf8')
  } catch {
    return { ok: false, error: 'Could not read the LUT file.', code: 'read' }
  }
  let cube: ParsedCube
  try {
    cube = parseCube(text)
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? String((e as { code: string }).code) : 'parse'
    // REVIEW-1.6.19 L2: never echo file text (an unknown keyword is file content).
    const msg =
      code === 'unknown_keyword'
        ? 'The .cube file has an unsupported keyword.'
        : code === 'bad_size'
          ? 'The .cube file has an invalid LUT size.'
          : e instanceof Error ? e.message : 'Invalid .cube file.'
    return { ok: false, error: msg, code }
  }
  const normalized = cubeToText(cube)
  const sha256 = shaOf(normalized)
  const ix = await readIndex()
  const dup = ix.entries.find((e) => e.sha256 === sha256)
  if (dup) {
    const { object: _o, domain: _d, ...entry } = dup
    return { ok: true, entry }
  }

  const id = randomBytes(16).toString('hex')
  const object = `${id.slice(0, 2)}/${id}.cube`
  await mkdir(path.dirname(path.join(objectsDir(), object)), { recursive: true })
  const abs = path.join(objectsDir(), object)
  const unlocked = await unlockDomain()
  let encrypted = false
  let domain: string | undefined
  if (unlocked) {
    const sealed = encryptChunked(unlocked.key, Buffer.from(unlocked.domain, 'hex'), Buffer.from(normalized, 'utf8'))
    await writeFile(abs, sealed)
    encrypted = true
    domain = unlocked.domain
  } else {
    await writeFile(abs, normalized, 'utf8')
  }

  const entry: LutListEntry & { object: string; domain?: string } = {
    id: `mmlut:${id}`,
    title: cube.title || path.basename(filePath, path.extname(filePath)),
    kind: cube.kind,
    size: cube.size,
    sha256,
    encrypted,
    object,
    domain
  }
  ix.entries.push(entry)
  await writeIndex(ix)
  const { object: _o, domain: _d, ...publicEntry } = entry
  return { ok: true, entry: publicEntry }
}

export async function removeLut(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (id.startsWith('builtin:')) return { ok: false, error: 'Built-in LUTs cannot be removed.' }
  const ix = await readIndex()
  const i = ix.entries.findIndex((e) => e.id === id)
  if (i < 0) return { ok: false, error: 'LUT not found.' }
  const [gone] = ix.entries.splice(i, 1)
  await writeIndex(ix)
  if (gone?.object) {
    await rm(path.join(objectsDir(), gone.object), { force: true }).catch(() => {})
  }
  return { ok: true }
}

/** Load parsed cube for preview (builtins + imported). */
export async function loadLutCube(id: string): Promise<ParsedCube | null> {
  if (id.startsWith('builtin:')) {
    const bid = id.slice('builtin:'.length) as BuiltinLutId
    const hit = builtinLuts().find((b) => b.id === bid)
    return hit ? hit.cube : null
  }
  const ix = await readIndex()
  const e = ix.entries.find((x) => x.id === id)
  if (!e?.object) return null
  const abs = path.join(objectsDir(), e.object)
  try {
    let text: string
    if (e.encrypted) {
      if (!e.domain) return null
      const key = keyring.handleFor(e.domain, 'area')
      if (!key) throw new Error('This LUT is in a locked protected folder. Unlock it in the Library first.')
      const buf = decryptChunked(key, await readFile(abs))
      text = buf.toString('utf8')
    } else {
      text = await readFile(abs, 'utf8')
    }
    return parseCube(text)
  } catch {
    return null
  }
}

/**
 * Absolute path to a .cube for FFmpeg `lut3d` (writes into render cache when needed).
 * Intensity is baked into the lattice for preview/export parity. Empty string when missing.
 */
export async function ensureUserLutCube(
  cacheDir: string,
  id: string,
  intensity: number
): Promise<{ file: string; dispose?: () => Promise<void> }> {
  const none = { file: '' }
  if (!id || intensity <= 0) return none
  const cube = await loadLutCube(id)
  if (!cube) return none
  const c3 = expand1dTo3d(cube)
  const t = Math.max(0, Math.min(1, intensity))
  const key = `ul:${id}:${t.toFixed(4)}:${c3.size}`
  // A LUT held in a protected Library area never reaches the shared cache: its plain copy lives in a
  // per-render staging folder that the caller removes with `dispose` right after the encode.
  const isProtected = !id.startsWith('builtin:') && (await readIndex()).entries.some((e) => e.id === id && e.encrypted)
  const dir = isProtected ? await mkdtemp(path.join(tmpdir(), 'mm-lut-')) : path.join(cacheDir, 'user-luts')
  await mkdir(dir, { recursive: true })
  const name = `u-${createHash('sha1').update(key).digest('hex').slice(0, 16)}.cube`
  const file = path.join(dir, name)
  const dispose = isProtected ? async (): Promise<void> => void (await rm(dir, { recursive: true, force: true }).catch(() => {})) : undefined
  if (!isProtected) {
    try {
      await access(file)
      return { file }
    } catch {
      /* write */
    }
  }
  // Bake intensity: lerp identity → LUT
  const s = c3.size
  const max = s - 1
  const data = new Float32Array(c3.data.length)
  let p = 0
  for (let bi = 0; bi < s; bi++) {
    const b = bi / max
    for (let gi = 0; gi < s; gi++) {
      const g = gi / max
      for (let ri = 0; ri < s; ri++) {
        const r = ri / max
        const lr = c3.data[p]!
        const lg = c3.data[p + 1]!
        const lb = c3.data[p + 2]!
        data[p] = r + (lr - r) * t
        data[p + 1] = g + (lg - g) * t
        data[p + 2] = b + (lb - b) * t
        p += 3
      }
    }
  }
  const text = cubeToText({
    title: c3.title || 'User LUT',
    kind: '3d',
    size: s,
    domainMin: [0, 0, 0],
    domainMax: [1, 1, 1],
    data
  })
  try {
    await writeFile(file, text, 'utf8')
  } catch (err) {
    await dispose?.()
    throw err
  }
  return dispose ? { file, dispose } : { file }
}
