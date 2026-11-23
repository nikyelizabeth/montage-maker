import { isProtectedPath } from '../shared/library'
import { COLOR_VERSION, type ColorInfo } from './hdr'
import { isLocked } from './security'
import { readAppJson, writeAppJson } from './storage'

export type CachedKind = 'image' | 'gif' | 'video' | 'audio' | 'model3d'

export interface MetaEntry {
  size: number
  mtime: number
  kind: CachedKind
  duration: number | null
  width: number
  height: number
  orientation: number
  hasAudio: boolean
  hasAlpha: boolean
  /** GIF frame count (entries from older versions have none and are probed once more). */
  frames?: number
  /** The file couldn't be read; kept so corrupt files aren't re-probed on every scan. */
  failed?: boolean
  /** Video codec as FFprobe names it (entries from older versions have none). */
  codec?: string
  /** Video colour description; `colorV` says which version of the detection wrote it (older entries have none and are probed once more). */
  color?: ColorInfo
  colorV?: number
  /** SHA-256 of the file's content, recorded by the duplicate scan; only for plain files (never for protected paths). */
  sha256?: string
}

type Stored = [string, MetaEntry][]

/**
 * Probe results keyed by path. An entry is only used while the file's size and
 * modification time still match, so edited or replaced files are probed again.
 * Saved through storage, so it's encrypted along with other app files.
 */
let entries: Map<string, MetaEntry> | null = null
let loading: Promise<void> | null = null
let dirty = false
let flushTimer: NodeJS.Timeout | undefined

const MAX_ENTRIES = 200_000

async function load(): Promise<void> {
  if (entries) return
  loading ??= (async () => {
    const stored = await readAppJson<Stored>('metacache').catch(() => null)
    entries = new Map(Array.isArray(stored) ? stored : [])
  })().finally(() => (loading = null))
  await loading
}

export async function getMeta(file: string, size: number, mtime: number): Promise<MetaEntry | null> {
  if (isProtectedPath(file)) return null
  await load()
  const e = entries!.get(file)
  return e && e.size === size && e.mtime === mtime ? e : null
}

/** Looks up recorded video codecs without touching the files (for estimates). */
export async function metaCodecs(): Promise<(file: string) => string | undefined> {
  await load()
  const map = entries!
  return (file) => map.get(file)?.codec
}

/** Looks up recorded video colours without touching the files (for estimates). Only entries from the current detection count. */
export async function metaColors(): Promise<(file: string) => ColorInfo | undefined> {
  await load()
  const map = entries!
  return (file) => {
    const e = map.get(file)
    return e?.colorV === COLOR_VERSION ? e.color : undefined
  }
}

/** Details of encrypted Library items are never kept here; they live in the item's encrypted index. */
export async function putMeta(file: string, entry: MetaEntry): Promise<void> {
  if (isProtectedPath(file)) return
  await load()
  entries!.delete(file)
  entries!.set(file, entry)
  if (entries!.size > MAX_ENTRIES) {
    // Map keeps insertion order, so the oldest entries go first.
    const drop = entries!.size - MAX_ENTRIES
    let i = 0
    for (const key of entries!.keys()) {
      if (i++ >= drop) break
      entries!.delete(key)
    }
  }
  dirty = true
  clearTimeout(flushTimer)
  flushTimer = setTimeout(() => void flushMeta(), 2000)
}

/** A content hash recorded for this file, valid while its size and modification time still match. */
export async function getMetaHash(file: string, size: number, mtime: number): Promise<string | undefined> {
  return (await getMeta(file, size, mtime))?.sha256
}

/** Records a content hash on an existing probe entry (does nothing without one, or for protected paths). */
export async function setMetaHash(file: string, size: number, mtime: number, sha256: string): Promise<void> {
  const e = await getMeta(file, size, mtime)
  if (!e) return
  e.sha256 = sha256
  dirty = true
  clearTimeout(flushTimer)
  flushTimer = setTimeout(() => void flushMeta(), 2000)
}

export async function flushMeta(): Promise<void> {
  if (!dirty || !entries || isLocked()) return
  dirty = false
  await writeAppJson('metacache', [...entries], true).catch(() => {
    dirty = true
  })
}

/** Drops the in-memory copy (on lock or wipe) after saving what can be saved. */
export async function forgetMeta(): Promise<void> {
  clearTimeout(flushTimer)
  entries = null
  dirty = false
}
