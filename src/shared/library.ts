/**
 * The Library: media kept for reuse across projects, organised in nested folders and collections.
 *
 * Storage is split by protection domain. `library.json` (always unencrypted) holds the mode and, for
 * every protected area, a stub: its neutral label, its key wraps and where it sits. Each domain has
 * its own index (folders, assets, collections, known project uses); the unencrypted one is plain JSON,
 * every other one is encrypted with that domain's key. A locked domain's index is simply not loaded,
 * so nothing inside it can appear in search, favourites, recent items or All media.
 */
export type DomainKind = 'library' | 'folder' | 'project'

export interface KdfParams {
  N: number
  r: number
  p: number
}

/** A domain key encrypted (AES-256-GCM) under a scrypt-derived key; the cost is stored with it. */
export interface DomainWrap {
  kdf: KdfParams
  salt: string
  iv: string
  tag: string
  data: string
}

export interface DomainRecord {
  /** 32 hex characters (16 bytes); also written into every MMENC2 header of the domain. */
  id: string
  kind: DomainKind
  /** Domain whose lock must be open before this one can be unlocked; null for top-level domains. */
  parent: string | null
  wrap: DomainWrap
  /** Opens this domain only. */
  recovery?: DomainWrap
  createdAt: string
  changedAt: string
}

export const LIBRARY_VERSION = 1
export const INDEX_VERSION = 1

/** A: plain storage. B: plain folders plus encrypted folders. C: everything encrypted. */
export type LibraryMode = 'plain' | 'mixed' | 'encrypted'

/**
 * How a folder is protected:
 * - none: unencrypted (only allowed where the parent is unencrypted)
 * - inherit: same protection and key as its parent
 * - shared: encrypted with the Library's shared password
 * - separate: its own password; unlocking a parent never opens it
 */
export type FolderProtection = 'none' | 'inherit' | 'shared' | 'separate'

/** The states shown to people (spec 29). */
export type ProtectionState = 'unencrypted' | 'unlocked' | 'locked' | 'inherited' | 'needsPassword'

export interface DomainStub {
  id: string
  /** Shown while locked: neutral ("Protected folder 2") unless the owner chose to show the real name. */
  label: string
  visibleName: boolean
  record: DomainRecord
  /** Included in a failed-login wipe only when chosen explicitly for this area. */
  wipeOnFailedLogin?: boolean
}

export interface LibraryManifest {
  version: number
  mode: LibraryMode
  createdAt: string
  /** The shared-password domain (folders with 'shared' protection, or the whole Library in mode C). */
  sharedDomain: string | null
  domains: DomainStub[]
  /** Refuse operations that need decrypted temporary copies of protected media. */
  strict: boolean
}

export type AssetKind = 'video' | 'image' | 'audio'

/** Where an asset's bytes are: a file the Library only points at, or a file kept inside the Library. */
export type AssetStorage =
  | { type: 'reference'; path: string }
  | { type: 'object'; object: string; encrypted: boolean }

export type PrepState = 'queued' | 'processing' | 'ready' | 'attention'

export type AssetOrigin = 'import' | 'export' | 'convert' | 'split'

export interface Asset {
  /** Stable for the life of the asset; projects and collections refer to this. */
  id: string
  kind: AssetKind
  storage: AssetStorage
  /** The file name it had when imported (kept even after the Library title changes). */
  originalName: string
  /** Shared default title; a project's own title overrides it. */
  title?: string
  size: number
  mtimeMs: number
  /** Content hash for exact-duplicate checks; kept inside this asset's (possibly encrypted) index. */
  sha256?: string
  folderId: string | null
  favorite: boolean
  tags: string[]
  importedAt: string
  captureDate?: string
  /** Where the capture date came from; 'file' means the file's modified time was used instead. */
  captureSource?: 'metadata' | 'file'
  duration?: number | null
  width?: number
  height?: number
  fps?: number
  prep: PrepState
  prepError?: string
  /** Increments whenever the asset's bytes change (relink, replace); caches are keyed by it. */
  version: number
  missing?: boolean
  origin: AssetOrigin
  /** Machine-made metadata, kept apart from the user's own edits (reserved for future analysis). */
  machine?: MachineMeta[]
}

export interface MachineMeta {
  kind: string
  value: string
  model: string
  modelVersion: string
  confidence: number
  at: string
  rejected?: boolean
}

export interface Folder {
  id: string
  name: string
  parent: string | null
  protection: FolderProtection
  /**
   * The domain holding this folder's contents: null for unencrypted, otherwise a domain id. For a
   * 'separate' folder this is its own domain; the entry in the parent's index is only a stub.
   */
  domain: string | null
  createdAt: string
}

export interface Collection {
  id: string
  name: string
  assetIds: string[]
  createdAt: string
}

/** A project known to use Library assets (recorded when it is saved or opened). */
export interface ProjectRef {
  path: string
  name: string
  assetIds: string[]
  seenAt: string
}

export interface DomainIndex {
  version: number
  /** null for the unencrypted index. */
  domain: string | null
  folders: Folder[]
  assets: Asset[]
  collections: Collection[]
  references: ProjectRef[]
  recent: { assetId: string; at: string }[]
}

export const emptyIndex = (domain: string | null): DomainIndex => ({
  version: INDEX_VERSION,
  domain,
  folders: [],
  assets: [],
  collections: [],
  references: [],
  recent: []
})

export const newManifest = (mode: LibraryMode = 'plain'): LibraryManifest => ({
  version: LIBRARY_VERSION,
  mode,
  createdAt: new Date().toISOString(),
  sharedDomain: null,
  domains: [],
  strict: false
})

/** Encrypted means anything other than 'none' once 'inherit' is resolved. */
export function effectiveProtection(folderId: string | null, folders: Folder[], mode: LibraryMode): Exclude<FolderProtection, 'inherit'> {
  const byId = new Map(folders.map((f) => [f.id, f]))
  let f = folderId ? byId.get(folderId) : undefined
  for (let guard = 0; f && guard < 1000; guard++) {
    if (f.protection !== 'inherit') return f.protection
    f = f.parent ? byId.get(f.parent) : undefined
  }
  return mode === 'encrypted' ? 'shared' : 'none'
}

/** Why a folder can't have this protection, or null when it can. Children can never be weaker. */
export function protectionProblem(parent: Exclude<FolderProtection, 'inherit'>, child: FolderProtection, mode: LibraryMode): string | null {
  if (child === 'inherit') return null
  if (child === 'none' && mode === 'encrypted') return 'Everything in an encrypted Library stays encrypted. Use a separate unencrypted destination instead.'
  if (child === 'none' && parent !== 'none') return 'A folder inside an encrypted folder must be encrypted too.'
  if (child === 'shared' && parent === 'separate') return 'A folder inside a folder with its own password can inherit it or have its own password, not the shared one.'
  return null
}

/** The domain a new folder's contents go to. */
export function domainFor(parentDomain: string | null, protection: FolderProtection, sharedDomain: string | null, ownDomain?: string): string | null {
  switch (protection) {
    case 'inherit':
      return parentDomain
    case 'none':
      return null
    case 'shared':
      return sharedDomain
    case 'separate':
      return ownDomain ?? null
  }
}

/** Label shown for a protected area: its real name only when the owner chose that. */
export const neutralLabel = (n: number): string => `Protected folder ${n}`

export interface LibraryView {
  folders: Folder[]
  assets: Asset[]
  collections: Collection[]
  references: ProjectRef[]
  recent: { assetId: string; at: string }[]
  /** Protected areas that are locked: shown only by their label. */
  locked: { id: string; label: string; folderId: string | null }[]
}

/**
 * Combines the indexes that are open. Stubs for separate folders appear in their parent's index;
 * their contents come only from their own index, so a locked one shows as an empty labelled entry.
 * Collections drop members that aren't visible (locked or deleted).
 */
export function mergeIndexes(open: DomainIndex[], manifest: LibraryManifest, isUnlocked: (domain: string) => boolean): LibraryView {
  const folders = new Map<string, Folder>()
  for (const ix of open) for (const f of ix.folders) if (!folders.has(f.id) || ix.domain === f.domain) folders.set(f.id, f)
  const assets = open.flatMap((ix) => ix.assets)
  const visible = new Set(assets.map((a) => a.id))
  const collections = open.flatMap((ix) => ix.collections).map((c) => ({ ...c, assetIds: c.assetIds.filter((id) => visible.has(id)) }))
  const references = open.flatMap((ix) => ix.references).map((r) => ({ ...r, assetIds: r.assetIds.filter((id) => visible.has(id)) }))
  const recent = open
    .flatMap((ix) => ix.recent)
    .filter((r) => visible.has(r.assetId))
    .sort((a, b) => b.at.localeCompare(a.at))
  const locked = manifest.domains
    .filter((d) => !isUnlocked(d.id))
    .map((d) => ({ id: d.id, label: d.label, folderId: [...folders.values()].find((f) => f.domain === d.id && f.protection !== 'inherit')?.id ?? null }))
  return { folders: [...folders.values()], assets, collections, references, recent, locked }
}

export function protectionState(folder: Folder, folders: Folder[], mode: LibraryMode, isUnlocked: (domain: string) => boolean): ProtectionState {
  const eff = effectiveProtection(folder.id, folders, mode)
  if (eff === 'none') return 'unencrypted'
  if (folder.domain && !isUnlocked(folder.domain)) return eff === 'separate' ? 'needsPassword' : 'locked'
  return folder.protection === 'inherit' ? 'inherited' : 'unlocked'
}

/** The title shown for an asset in the Library; a project's own title wins inside that project. */
export const assetTitle = (a: Pick<Asset, 'title' | 'originalName'>): string => a.title || a.originalName

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Brings an older or partial manifest up to date by adding what's missing; nothing is removed or
 * rewritten. Throws for a version newer than this app understands (so it's never overwritten).
 */
export function migrateManifest(raw: unknown): { manifest: LibraryManifest; changed: boolean } {
  if (!isObj(raw)) throw new Error('The Library file is not readable.')
  const v = typeof raw.version === 'number' ? raw.version : 0
  if (v > LIBRARY_VERSION) throw new Error('This Library was made by a newer version of Montage Maker.')
  const base = newManifest()
  const m = { ...base, ...raw } as LibraryManifest
  if (!['plain', 'mixed', 'encrypted'].includes(m.mode)) m.mode = 'plain'
  if (!Array.isArray(m.domains)) m.domains = []
  if (typeof m.strict !== 'boolean') m.strict = false
  if (m.sharedDomain === undefined) m.sharedDomain = null
  m.version = LIBRARY_VERSION
  return { manifest: m, changed: v !== LIBRARY_VERSION || Object.keys(base).some((k) => !(k in raw)) }
}

export function migrateIndex(raw: unknown, domain: string | null): { index: DomainIndex; changed: boolean } {
  if (!isObj(raw)) throw new Error('A Library index is not readable.')
  const v = typeof raw.version === 'number' ? raw.version : 0
  if (v > INDEX_VERSION) throw new Error('This Library was made by a newer version of Montage Maker.')
  const base = emptyIndex(domain)
  const ix = { ...base, ...raw } as DomainIndex
  let changed = v !== INDEX_VERSION
  for (const k of ['folders', 'assets', 'collections', 'references', 'recent'] as const) {
    if (!Array.isArray(ix[k])) {
      ;(ix as unknown as Record<string, unknown[]>)[k] = []
      changed = true
    }
  }
  const defaults: Partial<Asset> = { favorite: false, tags: [], prep: 'queued', version: 1, origin: 'import' }
  ix.assets = ix.assets.map((a) => {
    const fixed = { ...defaults, ...a } as Asset
    if (Object.keys(fixed).length !== Object.keys(a).length) changed = true
    return fixed
  })
  ix.version = INDEX_VERSION
  return { index: ix, changed }
}
