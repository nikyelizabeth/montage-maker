/**
 * The Library: media kept for reuse across projects, organised in nested folders and collections.
 *
 * Storage is split by protection domain. `library.json` (always unencrypted) holds the mode and, for
 * every protected area, a stub: its neutral label, its key wraps and where it sits. Each domain has
 * its own index (folders, assets, collections, known project uses); the unencrypted one is plain JSON,
 * every other one is encrypted with that domain's key. A locked domain's index is simply not loaded,
 * so nothing inside it can appear in search, favourites, recent items or All media.
 */
import { COLOR_VERSION, type ColorInfo } from './color'
import { redactedPageAddress } from './redactUrl'
import type { MediaKind } from './types'
import { analysisTerms, type MediaAnalysis } from './mediaIndex'
import type { SmartCollection } from './smart'
import type { GameMetadata } from './gameMetadata'
import { SFX_CAPS, sfxMatchesFilter, type SfxFilter, type SfxProvenance } from './music/sfxSpotting'

export type DomainKind = 'library' | 'folder' | 'project'

export interface ScryptParams {
  N: number
  r: number
  p: number
}

/** Argon2id settings (memory in KiB, passes, lanes), as written by D10 and later. */
export interface Argon2Params {
  alg: 'argon2id'
  v: 19
  m: number
  t: number
  p: number
}

export type KdfParams = ScryptParams | Argon2Params

/** A domain key encrypted (AES-256-GCM) under a password-derived key (Argon2id, or scrypt in wraps made before D10); the cost is stored with it. */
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

/**
 * Names read from Library files end up in paths (`index-<domain>.bin`, `objects/xx/<object>`, staging
 * and cache folders), so they must be exactly what the app writes: a domain id is 32 hex characters
 * (never the app's own all-zero domain), an object name 32 hex characters with an optional short extension.
 */
export const isDomainId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v) && !/^0{32}$/.test(v)
export const isObjectName = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}(\.[a-z0-9]{1,8})?$/.test(v)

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

/** When unlocked protected folders lock by themselves. */
export interface AutoLock {
  /** Minutes without using the app; 0 never. */
  idleMinutes: number
  /** When the computer sleeps or its session is locked. */
  onSleep: boolean
}

export const DEFAULT_AUTO_LOCK: AutoLock = { idleMinutes: 15, onSleep: true }
export const AUTO_LOCK_MINUTES = [0, 5, 15, 30, 60, 120]

export interface LibraryManifest {
  version: number
  mode: LibraryMode
  createdAt: string
  /** The shared-password domain (folders with 'shared' protection, or the whole Library in mode C). */
  sharedDomain: string | null
  domains: DomainStub[]
  /** Refuse operations that need decrypted temporary copies of protected media. */
  strict: boolean
  autoLock: AutoLock
}

export type AssetKind = MediaKind | 'audio'

/** Where an asset's bytes are: a file the Library only points at, or a file kept inside the Library. */
export type AssetStorage =
  | { type: 'reference'; path: string }
  | { type: 'object'; object: string; encrypted: boolean }

export type PrepState = 'queued' | 'processing' | 'ready' | 'attention'

/**
 * How much background preparation the Library does. Basic: file details and thumbnails. Balanced:
 * also sound outlines. Prepare for editing: also preview copies. Pause: nothing until resumed.
 */
export type PrepPolicy = 'basic' | 'balanced' | 'editing' | 'pause'
export type PrepStep = 'meta' | 'thumb' | 'wave' | 'proxy'
export const PREP_VERSION = 1
export const PREP_POLICIES: { id: PrepPolicy; label: string; help: string }[] = [
  { id: 'basic', label: 'Basic', help: 'File details and thumbnails only.' },
  { id: 'balanced', label: 'Balanced', help: 'File details, thumbnails and sound outlines (waveforms).' },
  { id: 'editing', label: 'Prepare for editing', help: 'Also makes the small preview copies the live preview plays, so editing is smooth from the start. Uses more disk space.' },
  { id: 'pause', label: 'Pause', help: 'Nothing is prepared in the background until you choose another setting. Items can still be used.' }
]

export interface Prepared {
  v: number
  steps: PrepStep[]
  /** `size|mtime` of the source when prepared. */
  source: string
  /** The asset's version when prepared (a relink changes it). */
  version: number
}

const PROXY_IMAGE = /\.(heic|heif|tif|tiff)$/i

/** The steps a policy asks for on this asset (Pause asks for none). */
export function stepsFor(policy: PrepPolicy, a: Pick<Asset, 'kind' | 'hasAudio' | 'originalName'>): PrepStep[] {
  if (policy === 'pause') return []
  const steps: PrepStep[] = ['meta']
  if (a.kind !== 'audio') steps.push('thumb')
  if (policy === 'basic') return steps
  if (a.kind === 'audio' || (a.kind === 'video' && a.hasAudio)) steps.push('wave')
  if (policy === 'editing' && (a.kind === 'video' || a.kind === 'gif' || (a.kind === 'image' && PROXY_IMAGE.test(a.originalName)))) steps.push('proxy')
  return steps
}

export const sourceKey = (a: Pick<Asset, 'size' | 'mtimeMs'>): string => `${a.size}|${Math.round(a.mtimeMs)}`

/** Steps still to do under a policy; everything when the pipeline or the source changed since. */
export function stepsNeeded(policy: PrepPolicy, a: Asset): PrepStep[] {
  const want = stepsFor(policy, a)
  const p = a.prepared
  if (!p || p.v !== PREP_VERSION || p.source !== sourceKey(a) || p.version !== a.version) return want
  // Videos prepared before colours were detected read their details once more (no full re-prepare).
  const colorStale = (a.kind === 'video' || a.kind === 'gif') && a.colorV !== COLOR_VERSION
  return want.filter((s) => !p.steps.includes(s) || (s === 'meta' && colorStale))
}

/**
 * Fields that describe the old copy of an item and must not travel to a copy in another area (protect, unprotect,
 * move, copy). `analysis` is one of them: a protected item's analysis exists only in its own encrypted index and a
 * plain item's never carries over from one, so a transfer starts the new item with none and it is analysed again
 * (IDX plan 11.1.2).
 */
export const DERIVED_ON_TRANSFER = ['prepared', 'analysis', 'prepError', 'hashSource', 'missing', 'keepDuplicate', 'moving', 'plainCopy'] as const

export function dropDerived<T extends Asset>(a: T): T {
  for (const k of DERIVED_ON_TRANSFER) delete a[k]
  return a
}

/**
 * Queues assets that need work under a policy and marks finished ones ready. Items that need
 * attention stay so until retried. Returns the domains whose index changed.
 */
export function requeue(indexes: DomainIndex[], policy: PrepPolicy, ids?: Set<string>): (string | null)[] {
  const changed = new Set<string | null>()
  // Paused: what's waiting stays waiting (and is shown as such).
  if (policy === 'pause') return []
  for (const ix of indexes) {
    for (const a of ix.assets) {
      if (ids && !ids.has(a.id)) continue
      if (a.prep === 'attention' && !ids) continue
      const next: PrepState = a.missing ? 'attention' : stepsNeeded(policy, a).length ? 'queued' : 'ready'
      if (next === 'attention' && a.prep !== 'attention') a.prepError = 'The file is missing.'
      if (next !== 'attention') delete a.prepError
      if (a.prep !== next) {
        a.prep = next
        changed.add(ix.domain)
      }
    }
  }
  return [...changed]
}

/** Sizes shared by two or more present assets: the only ones worth hashing for exact duplicates. */
export function duplicateSizes(assets: Asset[]): Set<number> {
  const seen = new Map<number, number>()
  for (const a of assets) if (!a.missing && a.size > 0) seen.set(a.size, (seen.get(a.size) ?? 0) + 1)
  return new Set([...seen].filter(([, n]) => n > 1).map(([s]) => s))
}

export interface DuplicateGroup {
  /** Asset ids with the same size and content hash, kept first. */
  ids: string[]
  size: number
}

/**
 * Exact duplicates among hashed assets: same size and SHA-256 of the content (never of encrypted
 * bytes). Groups everyone has marked "keep" are left out; `scope` limits groups to ones touching it.
 */
export function duplicateGroups(assets: Asset[], scope?: Set<string>): DuplicateGroup[] {
  const by = new Map<string, Asset[]>()
  for (const a of assets) {
    if (!a.sha256 || a.missing) continue
    const k = `${a.size}|${a.sha256}`
    by.set(k, [...(by.get(k) ?? []), a])
  }
  const groups: DuplicateGroup[] = []
  for (const list of by.values()) {
    if (list.length < 2 || list.every((a) => a.keepDuplicate)) continue
    if (scope && !list.some((a) => scope.has(a.id))) continue
    // A copy kept inside the Library first, then the oldest import.
    list.sort((a, b) => Number(b.storage.type === 'object') - Number(a.storage.type === 'object') || a.importedAt.localeCompare(b.importedAt))
    groups.push({ ids: list.map((a) => a.id), size: list[0].size })
  }
  return groups.sort((a, b) => b.size * b.ids.length - a.size * a.ids.length)
}

export type AssetOrigin = 'import' | 'export' | 'convert' | 'split' | 'download'

/** "Finished exports" = real job outputs only; imports and Browser downloads/captures are not exports. */
export function isFinishedExportAsset(a: { origin: AssetOrigin }): boolean {
  return a.origin === 'export' || a.origin === 'convert' || a.origin === 'split'
}

/**
 * Where a downloaded item came from: the page it was on, as an address without credentials, query or
 * fragment and with token-like path segments replaced by "…" (`redactUrl`), plus the page's title. Kept in the item's own index, so a
 * protected folder keeps it encrypted.
 */
export interface AssetSource {
  page: string
  title?: string
  at: string
}

/** A safe provenance record for a page address and title, or null when the address is not a web page. */
export function sourceFromPage(pageUrl: string, pageTitle: string, at = new Date().toISOString()): AssetSource | null {
  const page = redactedPageAddress(pageUrl)
  if (!page) return null
  const title = Array.from(pageTitle, (c) => (c < ' ' || c === '\u007f' ? ' ' : c))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
  return { page, ...(title ? { title } : {}), at }
}

/** The record that goes with an item moved or copied to `toDomain` (null: the unencrypted index). A page address never leaves an encrypted index for an unencrypted one. */
export const sourceAfterTransfer = (source: AssetSource | undefined, toDomain: string | null): AssetSource | undefined => (toDomain ? source : undefined)

/**
 * Whether a download's provenance may be written into the saved job list: only for an unencrypted destination, where the
 * item's own index holds the same sanitised page address anyway. A protected destination keeps it in memory only.
 */
export const persistableSource = (domain: string | null): boolean => domain === null

/** One line for tooltips: "Downloaded from <page> (<title>)". */
export const sourceText = (s: AssetSource | undefined): string => (s ? `Downloaded from ${redactedPageAddress(s.page) ?? s.page}${s.title ? ` (${s.title})` : ''}` : '')

/** Star rating 0–5 (0 = none). Additive IG-2 field; independent of `favorite`. */
export type AssetRating = 0 | 1 | 2 | 3 | 4 | 5
export const ASSET_RATINGS: AssetRating[] = [0, 1, 2, 3, 4, 5]

/** Cull flag. Independent of `MachineMeta.rejected` (AI analysis). Reject ≠ delete. */
export type AssetFlag = 'none' | 'pick' | 'reject'
export const ASSET_FLAGS: AssetFlag[] = ['none', 'pick', 'reject']

/** Colour label on a Library item (UI says “colour”; id is camelCase). */
export type AssetColorLabel = 'none' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple'
export const ASSET_COLOR_LABELS: AssetColorLabel[] = ['none', 'red', 'orange', 'yellow', 'green', 'blue', 'purple']

/** Filter: which cull flag rows to show (`noReject` hides rejects without deleting). */
export type AssetFlagFilter = 'all' | 'pick' | 'reject' | 'unflagged' | 'noReject'

export function normalizeRating(n: unknown): AssetRating {
  const v = typeof n === 'number' ? n : Number(n)
  if (!Number.isFinite(v)) return 0
  const i = Math.max(0, Math.min(5, Math.round(v)))
  return i as AssetRating
}

export function normalizeFlag(v: unknown): AssetFlag {
  return v === 'pick' || v === 'reject' || v === 'none' ? v : 'none'
}

export function normalizeColorLabel(v: unknown): AssetColorLabel {
  return typeof v === 'string' && (ASSET_COLOR_LABELS as string[]).includes(v) ? (v as AssetColorLabel) : 'none'
}

export function assetRating(a: Pick<Asset, 'rating'>): AssetRating {
  return normalizeRating(a.rating ?? 0)
}

export function assetFlag(a: Pick<Asset, 'flag'>): AssetFlag {
  return normalizeFlag(a.flag ?? 'none')
}

export function assetColorLabel(a: Pick<Asset, 'colorLabel'>): AssetColorLabel {
  return normalizeColorLabel(a.colorLabel ?? 'none')
}

/** Merge cull fields when consolidating exact duplicates (pick > reject > none; max stars; keep a colour if either has one). */
export function mergeCullFields(keep: Asset, other: Asset): void {
  keep.rating = Math.max(assetRating(keep), assetRating(other)) as AssetRating
  const kf = assetFlag(keep)
  const of = assetFlag(other)
  keep.flag = kf === 'pick' || of === 'pick' ? 'pick' : kf === 'reject' || of === 'reject' ? 'reject' : 'none'
  const kc = assetColorLabel(keep)
  const oc = assetColorLabel(other)
  keep.colorLabel = kc !== 'none' ? kc : oc
}

/** Library compare layout (IG-2). No AI “best shot”. */
export type LibraryCompareMode = 'off' | '2up' | '4up'

/**
 * Items shown in the 2-up / 4-up compare pane: selection order first, then fill from the
 * current list order until the slot count is reached. `off` returns [].
 */
export function compareCullSlots<A extends { id: string }>(mode: LibraryCompareMode, selected: A[], list: A[]): A[] {
  const n = mode === '2up' ? 2 : mode === '4up' ? 4 : 0
  if (!n) return []
  const out: A[] = []
  const seen = new Set<string>()
  for (const a of selected) {
    if (seen.has(a.id)) continue
    out.push(a)
    seen.add(a.id)
    if (out.length >= n) return out
  }
  for (const a of list) {
    if (seen.has(a.id)) continue
    out.push(a)
    seen.add(a.id)
    if (out.length >= n) break
  }
  return out
}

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
  /**
   * Star rating 0–5 (IG-2). Absent or 0 = none. Lives in the domain index (encrypted when the domain is).
   * Independent of `favorite` and of AI `MachineMeta.rejected`. Additive — older indexes omit it.
   */
  rating?: AssetRating
  /** Pick / reject / none (IG-2). Absent = none. Reject hides via filters; it never deletes the file. */
  flag?: AssetFlag
  /** Colour label (IG-2). Absent = none. Additive — older indexes omit it. */
  colorLabel?: AssetColorLabel
  tags: string[]
  importedAt: string
  captureDate?: string
  /** Where the capture date came from; 'file' means the file's modified time was used instead. */
  captureSource?: 'metadata' | 'file'
  duration?: number | null
  width?: number
  height?: number
  fps?: number
  orientation?: number
  hasAudio?: boolean
  prep: PrepState
  prepError?: string
  /** Preparation steps done, for which pipeline version and which state of the source file. */
  prepared?: Prepared
  /** The source state (`size|mtime`) `sha256` was computed from; a reference that changed is hashed again. */
  hashSource?: string
  /** The user said these exact duplicates are meant to be kept; they're no longer listed as duplicates. */
  keepDuplicate?: boolean
  codec?: string
  /** Camera reel name and start timecode from the file's metadata (IN-proxies-c). Additive; absent when not stated. */
  reel?: string
  tcStart?: string
  /** Video colour description and the detection version that wrote it (missing: read again by the meta step). */
  color?: ColorInfo
  colorV?: number
  /** Increments whenever the asset's bytes change (relink, replace); caches are keyed by it. */
  version: number
  missing?: boolean
  origin: AssetOrigin
  /** For downloads: the page they came from (see `AssetSource`). */
  source?: AssetSource
  /** Machine-made metadata, kept apart from the user's own edits (reserved for future analysis). */
  machine?: MachineMeta[]
  /** Local media analysis (shots, brightness, loudness, silence); lives only inside this item's own index and never reaches the window (it gets `terms`). */
  analysis?: MediaAnalysis
  /** Made unencrypted from an encrypted item (moved or copied out of a protected area); shown as such. */
  plainCopy?: boolean
  /**
   * Set while the item is being moved here from another area (null = the unencrypted index). Until it's
   * cleared the old entry may still exist there; this entry wins and the move is finished on opening.
   */
  moving?: { from: string | null }
  /**
   * Optional game-audio metadata (ARCH-game-metadata-hooks). Absent unless used; stored in the
   * domain index like other asset fields (encrypted when the domain is). See `gameMetadata.ts`.
   */
  game?: GameMetadata
  /** SFX provenance (POST-SFX): licence + attribution. Absent = unknown, so the sound cannot be spotted. Additive. */
  sfx?: SfxProvenance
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
  /** Only in what the window gets: the area whose index stores the collection (null = unencrypted). */
  domain?: string | null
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
  /** Saved smart-collection definitions (AI plan S2). Only the root area's index holds them; members are never stored. */
  smartCollections?: SmartCollection[]
  /**
   * Entries found with a domain id or object name the app never writes (a damaged or tampered file).
   * They are kept here as they were, so nothing is lost, but nothing uses them.
   */
  unavailable?: { folders?: unknown[]; assets?: unknown[] }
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
  strict: false,
  autoLock: { ...DEFAULT_AUTO_LOCK }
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
  /** Protected areas that are locked: shown only by their label. `parent` is the area it sits inside, if any. */
  locked: { id: string; label: string; folderId: string | null; parent: string | null }[]
}

/**
 * Combines the indexes that are open. Stubs for separate folders appear in their parent's index;
 * their contents come only from their own index, so a locked one shows as an empty labelled entry.
 * Collections drop members that aren't visible (locked or deleted).
 */
export function mergeIndexes(open: DomainIndex[], manifest: LibraryManifest, isUnlocked: (domain: string) => boolean): LibraryView {
  const folders = new Map<string, Folder>()
  for (const ix of open) for (const f of ix.folders) if (!folders.has(f.id) || ix.domain === f.domain) folders.set(f.id, f)
  // An interrupted move can leave an item in two indexes; the entry it was moving to wins.
  const byId = new Map<string, Asset>()
  for (const a of open.flatMap((ix) => ix.assets)) if (!byId.has(a.id) || a.moving) byId.set(a.id, a)
  const assets = [...byId.values()]
  const visible = new Set(assets.map((a) => a.id))
  const collections = open.flatMap((ix) => ix.collections).map((c) => ({ ...c, assetIds: c.assetIds.filter((id) => visible.has(id)) }))
  const references = open.flatMap((ix) => ix.references).map((r) => ({ ...r, assetIds: r.assetIds.filter((id) => visible.has(id)) }))
  const recent = open
    .flatMap((ix) => ix.recent)
    .filter((r) => visible.has(r.assetId))
    .sort((a, b) => b.at.localeCompare(a.at))
  const locked = manifest.domains
    .filter((d) => !isUnlocked(d.id))
    .map((d) => ({
      id: d.id,
      label: d.label,
      folderId: [...folders.values()].find((f) => f.domain === d.id && f.protection !== 'inherit')?.id ?? null,
      parent: d.record.parent
    }))
  return { folders: [...folders.values()], assets, collections, references, recent, locked }
}

export const PROTECTION_STATE_LABEL: Record<ProtectionState, string> = {
  unencrypted: 'Unencrypted',
  unlocked: 'Encrypted — unlocked',
  locked: 'Encrypted — locked',
  inherited: 'Inherited',
  needsPassword: 'Separate password required'
}

/** The first "Protected folder", "Protected folder 2", … not in `used` (labels say nothing about contents). */
export function nextProtectedLabel(used: Iterable<string>): string {
  const taken = new Set(used)
  if (!taken.has('Protected folder')) return 'Protected folder'
  for (let n = 2; ; n++) if (!taken.has(neutralLabel(n))) return neutralLabel(n)
}

/** Protected areas inside `id` (any depth), from their records' parents. */
export function areasInside(id: string, domains: Pick<DomainStub, 'id' | 'record'>[]): string[] {
  const out: string[] = []
  const walk = (p: string): void => {
    for (const d of domains) {
      if (d.record.parent === p && !out.includes(d.id)) {
        out.push(d.id)
        walk(d.id)
      }
    }
  }
  walk(id)
  return out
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
  const al = m.autoLock as Partial<AutoLock> | undefined
  m.autoLock = {
    idleMinutes: typeof al?.idleMinutes === 'number' && AUTO_LOCK_MINUTES.includes(al.idleMinutes) ? al.idleMinutes : DEFAULT_AUTO_LOCK.idleMinutes,
    onSleep: typeof al?.onSleep === 'boolean' ? al.onSleep : DEFAULT_AUTO_LOCK.onSleep
  }
  const fixedAutoLock = al?.idleMinutes !== m.autoLock.idleMinutes || al?.onSleep !== m.autoLock.onSleep
  const bad = manifestProblem(m)
  if (bad) throw new Error(`The Library file is damaged (${bad}).`)
  m.version = LIBRARY_VERSION
  return { manifest: m, changed: v !== LIBRARY_VERSION || fixedAutoLock || Object.keys(base).some((k) => !(k in raw)) }
}

/** Why a manifest's domain ids can't be trusted, or null when they are all well formed. */
export function manifestProblem(m: Pick<LibraryManifest, 'sharedDomain' | 'domains'>): string | null {
  if (m.sharedDomain !== null && !isDomainId(m.sharedDomain)) return 'shared area id'
  for (const d of m.domains as unknown[]) {
    const stub = d as Partial<DomainStub> | null
    if (!isObj(stub) || !isDomainId(stub.id)) return 'area id'
    const r = stub.record as Partial<DomainRecord> | undefined
    if (r !== undefined && (!isObj(r) || r.id !== stub.id || r.kind === 'project' || (r.parent != null && !isDomainId(r.parent)))) return 'area record'
  }
  return null
}

const folderUsable = (f: unknown): boolean => isObj(f) && (f.domain === null || f.domain === undefined || isDomainId(f.domain))

const assetUsable = (a: unknown): boolean => {
  if (!isObj(a)) return false
  const st = a.storage as Partial<AssetStorage> | undefined
  if (isObj(st) && st.type === 'object' && !isObjectName((st as { object?: unknown }).object)) return false
  const mv = a.moving as { from?: unknown } | undefined
  return !isObj(mv) || mv.from === null || mv.from === undefined || isDomainId(mv.from)
}

/** Entries of a raw index whose domain ids or object names the app would never write. */
export function indexProblems(raw: unknown): { folders: unknown[]; assets: unknown[] } {
  const r = isObj(raw) ? raw : {}
  return {
    folders: Array.isArray(r.folders) ? r.folders.filter((f) => !folderUsable(f)) : [],
    assets: Array.isArray(r.assets) ? r.assets.filter((a) => !assetUsable(a)) : []
  }
}

export function migrateIndex(raw: unknown, domain: string | null): { index: DomainIndex; changed: boolean } {
  if (!isObj(raw)) throw new Error('A Library index is not readable.')
  const v = typeof raw.version === 'number' ? raw.version : 0
  if (v > INDEX_VERSION) throw new Error('This Library was made by a newer version of Montage Maker.')
  const base = emptyIndex(domain)
  const ix = { ...base, ...raw } as DomainIndex
  let changed = v !== INDEX_VERSION
  // The index belongs to the area it was read for, whatever it says.
  if (ix.domain !== domain) {
    ix.domain = domain
    changed = true
  }
  for (const k of ['folders', 'assets', 'collections', 'references', 'recent'] as const) {
    if (!Array.isArray(ix[k])) {
      ;(ix as unknown as Record<string, unknown[]>)[k] = []
      changed = true
    }
  }
  const bad = indexProblems(ix)
  if (bad.folders.length || bad.assets.length) {
    const prev = isObj(ix.unavailable) ? ix.unavailable : {}
    ix.unavailable = {
      folders: [...(Array.isArray(prev.folders) ? prev.folders : []), ...bad.folders],
      assets: [...(Array.isArray(prev.assets) ? prev.assets : []), ...bad.assets]
    }
    ix.folders = ix.folders.filter(folderUsable)
    ix.assets = ix.assets.filter(assetUsable)
  }
  // Cull fields (rating / flag / colorLabel) stay optional: omit them rather than rewriting every older index.
  const defaults: Partial<Asset> = { favorite: false, tags: [], prep: 'queued', version: 1, origin: 'import' }
  ix.assets = ix.assets.map((a) => {
    const fixed = { ...defaults, ...a } as Asset
    if (Object.keys(fixed).length !== Object.keys(a).length) changed = true
    // Work interrupted by a crash or quit starts again.
    if (fixed.prep === 'processing') {
      fixed.prep = 'queued'
      changed = true
    }
    return fixed
  })
  ix.version = INDEX_VERSION
  return { index: ix, changed }
}

// ---------------------------------------------------------------------------------------------
// Editing. Operations work on the open indexes; anything in a locked index is simply not found.

export type LibraryOp =
  | { op: 'createFolder'; name: string; parent: string | null }
  | { op: 'renameFolder'; id: string; name: string }
  | { op: 'moveFolder'; id: string; parent: string | null }
  | { op: 'deleteFolder'; id: string }
  | { op: 'setTitle'; ids: string[]; title: string }
  | { op: 'setFavorite'; ids: string[]; favorite: boolean }
  | { op: 'setRating'; ids: string[]; rating: AssetRating }
  | { op: 'setFlag'; ids: string[]; flag: AssetFlag }
  | { op: 'setColorLabel'; ids: string[]; colorLabel: AssetColorLabel }
  /** Edits (or, with an empty page, removes) where a download came from; the address is cleaned like any other source. */
  | { op: 'setSource'; ids: string[]; page: string; title: string }
  /** POST-SFXb: records (or, with an empty licence, clears) the licence + attribution of a sound effect (`Asset.sfx`). */
  | { op: 'setSfx'; ids: string[]; license: string; attribution?: string; sourceUrl?: string }
  | { op: 'addTags'; ids: string[]; tags: string[] }
  | { op: 'removeTags'; ids: string[]; tags: string[] }
  | { op: 'moveAssets'; ids: string[]; folderId: string | null }
  | { op: 'createCollection'; name: string; assetIds: string[] }
  | { op: 'renameCollection'; id: string; name: string }
  | { op: 'deleteCollection'; id: string }
  | { op: 'addToCollection'; id: string; assetIds: string[] }
  | { op: 'removeFromCollection'; id: string; assetIds: string[] }
  | { op: 'remove'; ids: string[] }
  | { op: 'touch'; ids: string[] }
  /** Keeps one of a set of exact duplicates and takes the others out, moving their organisation to it. */
  | { op: 'consolidate'; keep: string; remove: string[] }
  | { op: 'keepDuplicates'; ids: string[]; keep: boolean }

export interface OpResult {
  /** Domains whose index changed (null = the unencrypted one). */
  changed: (string | null)[]
  /** Assets taken out of the Library (the caller decides what happens to files kept inside it). */
  removed: Asset[]
  created?: string
  error?: string
}

const MAX_RECENT = 200
const cleanName = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 200)
const cleanTag = (s: string): string => s.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 60)

/** The domain whose index holds a folder's contents (where new things inside it go); undefined when locked or gone. */
export function contentDomain(folderId: string | null, indexes: DomainIndex[], root: string | null = null): string | null | undefined {
  if (!folderId) return root
  for (const ix of indexes) {
    const f = ix.folders.find((x) => x.id === folderId && (x.domain === ix.domain || x.protection === 'inherit'))
    if (f) return f.domain
  }
  return undefined
}

const CROSS_DOMAIN = 'That folder is protected differently. Moving there changes how the files are stored, which is a separate step (Move to… with a protection change).'

function removeAssets(indexes: DomainIndex[], ids: string[], changed: Set<string | null>, removed: Asset[]): void {
  const want = new Set(ids)
  for (const ix of indexes) {
    const keep = ix.assets.filter((a) => !want.has(a.id))
    if (keep.length !== ix.assets.length) {
      removed.push(...ix.assets.filter((a) => want.has(a.id)))
      ix.assets = keep
      changed.add(ix.domain)
    }
  }
  const gone = new Set(removed.map((a) => a.id))
  for (const ix of indexes) {
    let touched = false
    for (const c of ix.collections) {
      const next = c.assetIds.filter((id) => !gone.has(id))
      if (next.length !== c.assetIds.length) {
        c.assetIds = next
        touched = true
      }
    }
    const recent = ix.recent.filter((r) => !gone.has(r.assetId))
    if (recent.length !== ix.recent.length) {
      ix.recent = recent
      touched = true
    }
    if (touched) changed.add(ix.domain)
  }
}

type CullFieldOp =Extract<LibraryOp, { op: 'setFavorite' | 'setRating' | 'setFlag' | 'setColorLabel' }>

function applyCullField(a: Asset, op: CullFieldOp): void {
  if (op.op === 'setFavorite') a.favorite = op.favorite
  else if (op.op === 'setRating') a.rating = normalizeRating(op.rating)
  else if (op.op === 'setFlag') a.flag = normalizeFlag(op.flag)
  else a.colorLabel = normalizeColorLabel(op.colorLabel)
}

/**
 * `root` is the area holding what isn't in any folder: null, or the shared area of an encrypted
 * Library (mode C), where nothing is stored unencrypted.
 */
export function applyOp(indexes: DomainIndex[], op: LibraryOp, newId: () => string, now = new Date().toISOString(), root: string | null = null): OpResult {
  const changed = new Set<string | null>()
  const removed: Asset[] = []
  const res = (extra: Partial<OpResult> = {}): OpResult => ({ changed: [...changed], removed, ...extra })
  const ixOf = (domain: string | null): DomainIndex | undefined => indexes.find((ix) => ix.domain === domain)
  const assetsById = (ids: string[]): { ix: DomainIndex; a: Asset }[] => {
    const want = new Set(ids)
    return indexes.flatMap((ix) => ix.assets.filter((a) => want.has(a.id)).map((a) => ({ ix, a })))
  }
  const folderEntries = (id: string): { ix: DomainIndex; f: Folder }[] =>
    indexes.flatMap((ix) => ix.folders.filter((f) => f.id === id).map((f) => ({ ix, f })))

  switch (op.op) {
    case 'createFolder': {
      const name = cleanName(op.name)
      if (!name) return res({ error: 'Give the folder a name.' })
      const parent = op.parent ?? null
      const domain = contentDomain(parent, indexes, root)
      const ix = domain === undefined ? undefined : ixOf(domain)
      if (!ix) return res({ error: parent ? 'That folder is locked or no longer exists.' : 'Unlock the Library first.' })
      const id = newId()
      ix.folders.push({ id, name, parent, protection: parent ? 'inherit' : ix.domain ? 'shared' : 'none', domain: ix.domain, createdAt: now })
      changed.add(ix.domain)
      return res({ created: id })
    }
    case 'renameFolder': {
      const name = cleanName(op.name)
      if (!name) return res({ error: 'Give the folder a name.' })
      // A protected folder's entry outside its own area keeps its neutral label.
      for (const { ix, f } of folderEntries(op.id)) {
        if (ix.domain !== f.domain) continue
        f.name = name
        changed.add(ix.domain)
      }
      return changed.size ? res() : res({ error: 'That folder is locked or no longer exists.' })
    }
    case 'moveFolder': {
      const entries = folderEntries(op.id)
      const parent = op.parent ?? null
      const err = moveFolderError(indexes, entries, op.id, parent, root)
      if (err) return res({ error: err })
      for (const { ix, f } of entries) {
        f.parent = parent
        changed.add(ix.domain)
      }
      return res()
    }
    case 'deleteFolder': {
      const entries = folderEntries(op.id)
      const err = deleteFolderError(indexes, entries, op.id)
      if (err) return res({ error: err })
      for (const { ix } of entries) {
        ix.folders = ix.folders.filter((f) => f.id !== op.id)
        changed.add(ix.domain)
      }
      return res()
    }
    case 'setTitle':
    case 'setSource':
    case 'setSfx':
      return applyMetaEdit(assetsById(op.ids), op, now, changed, res)
    case 'setFavorite':
    case 'setRating':
    case 'setFlag':
    case 'setColorLabel':
      for (const { ix, a } of assetsById(op.ids)) {
        applyCullField(a, op)
        changed.add(ix.domain)
      }
      return res()
    case 'addTags':
    case 'removeTags': {
      const tags = op.tags.map(cleanTag).filter(Boolean)
      for (const { ix, a } of assetsById(op.ids)) {
        a.tags = op.op === 'addTags' ? [...new Set([...a.tags, ...tags])] : a.tags.filter((t) => !tags.includes(t))
        changed.add(ix.domain)
      }
      return res()
    }
    case 'moveAssets': {
      const target = contentDomain(op.folderId, indexes, root)
      if (target === undefined) return res({ error: 'That folder is locked or no longer exists.' })
      const found = assetsById(op.ids)
      if (found.some(({ ix }) => ix.domain !== target)) return res({ error: CROSS_DOMAIN })
      for (const { ix, a } of found) {
        a.folderId = op.folderId
        changed.add(ix.domain)
      }
      return res()
    }
    case 'createCollection': {
      const name = cleanName(op.name)
      if (!name) return res({ error: 'Give the collection a name.' })
      const ix = ixOf(root)
      if (!ix) return res({ error: root ? 'Unlock the Library first.' : 'The Library is not open.' })
      const id = newId()
      ix.collections.push({ id, name, assetIds: [...new Set(op.assetIds)], createdAt: now })
      changed.add(ix.domain)
      return res({ created: id })
    }
    case 'renameCollection':
    case 'deleteCollection':
    case 'addToCollection':
    case 'removeFromCollection':
      return applyCollectionEdit(indexes, op, changed, res)
    case 'remove':
      removeAssets(indexes, op.ids, changed, removed)
      return res()
    case 'touch':
      for (const { ix, a } of assetsById(op.ids)) {
        ix.recent = [{ assetId: a.id, at: now }, ...ix.recent.filter((r) => r.assetId !== a.id)].slice(0, MAX_RECENT)
        changed.add(ix.domain)
      }
      return res()
    case 'keepDuplicates':
      for (const { ix, a } of assetsById(op.ids)) {
        if (op.keep) a.keepDuplicate = true
        else delete a.keepDuplicate
        changed.add(ix.domain)
      }
      return res()
    case 'consolidate': {
      const [kept] = assetsById([op.keep])
      const others = assetsById(op.remove.filter((id) => id !== op.keep))
      const err = consolidateError(kept, others, op.remove.filter((id) => id !== op.keep))
      if (err) return res({ error: err })
      const gone = mergeDuplicatesInto(kept, others)
      changed.add(kept.ix.domain)
      return applyOpInto(indexes, { op: 'remove', ids: [...gone] }, newId, now, changed, removed, root)
    }
  }
}

type AssetEntry = { ix: DomainIndex; a: Asset }
type FolderEntry = { ix: DomainIndex; f: Folder }

type MetaEditOp = Extract<LibraryOp, { op: 'setTitle' | 'setSource' | 'setSfx' }>
const NO_ITEM = 'That item is locked or no longer in the Library. Unlock its folder first.'
const cleanLine = (s: unknown, max: number): string =>
  String(s ?? '').replace(new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]', 'g'), ' ').replace(/\s+/g, ' ').trim().slice(0, max)

/** Sets, changes or clears the title, web source or sound-effect licence of the matching assets. */
function applyMetaEdit(found: AssetEntry[], op: MetaEditOp, now: string, changed: Set<string | null>, res: (extra?: Partial<OpResult>) => OpResult): OpResult {
  let write: (a: Asset) => void
  if (op.op === 'setTitle') {
    const title = cleanName(op.title)
    write = (a) => {
      if (title && title !== a.originalName) a.title = title
      else delete a.title
    }
  } else if (op.op === 'setSource') {
    if (!found.length) return res({ error: NO_ITEM })
    const page = String(op.page ?? '').trim()
    const next = page ? sourceFromPage(page, String(op.title ?? ''), now) : null
    if (page && !next) return res({ error: 'Type a web address that starts with http:// or https://, or leave it empty to remove the source.' })
    write = (a) => {
      if (next) a.source = { ...next, at: a.source?.at ?? next.at }
      else delete a.source
    }
  } else {
    if (!found.length) return res({ error: NO_ITEM })
    const license = cleanLine(op.license, 40).toLowerCase()
    const attribution = cleanLine(op.attribution, SFX_CAPS.attribution)
    const sourceUrl = cleanLine(op.sourceUrl, SFX_CAPS.url)
    write = (a) => {
      if (license) a.sfx = { license, ...(attribution ? { attribution } : {}), ...(sourceUrl ? { sourceUrl } : {}) }
      else delete a.sfx
    }
  }
  for (const { ix, a } of found) {
    write(a)
    changed.add(ix.domain)
  }
  return res()
}

/** Why a folder move is refused, or null when it may go ahead. */
function moveFolderError(indexes: DomainIndex[], entries: FolderEntry[], id: string, parent: string | null, root: string | null): string | null {
  if (!entries.length) return 'That folder is locked or no longer exists.'
  const all = indexes.flatMap((ix) => ix.folders)
  for (let p = parent; p; p = all.find((f) => f.id === p)?.parent ?? null) {
    if (p === id) return 'A folder cannot go inside itself.'
  }
  const home = entries.find(({ ix, f }) => f.protection === 'inherit' || f.domain !== ix.domain) ?? entries[0]
  return contentDomain(parent, indexes, root) !== home.ix.domain ? CROSS_DOMAIN : null
}

/** Why a folder delete is refused, or null when it may go ahead. */
function deleteFolderError(indexes: DomainIndex[], entries: FolderEntry[], id: string): string | null {
  if (!entries.length) return 'That folder is locked or no longer exists.'
  if (entries.some(({ f }) => f.domain && f.protection !== 'inherit' && f.protection !== 'none'))
    return 'Remove protection from this folder first (or keep it): protected folders are removed with their protection settings.'
  const busy = indexes.some((ix) => ix.assets.some((a) => a.folderId === id) || ix.folders.some((f) => f.parent === id))
  return busy ? 'The folder is not empty. Move or remove what is inside it first.' : null
}

/** Why a duplicate merge is refused, or null when it may go ahead. */
function consolidateError(kept: AssetEntry | undefined, others: AssetEntry[], removeIds: string[]): string | null {
  if (!kept || others.length !== new Set(removeIds).size) return 'Some of these items are locked or no longer exist.'
  if (others.some(({ ix }) => ix !== kept.ix)) return 'Items in different protection areas are never merged. Move them into the same area first.'
  if (others.some(({ a }) => !a.sha256 || a.sha256 !== kept.a.sha256 || a.size !== kept.a.size)) return 'Only exact duplicates can be merged.'
  return null
}

/** Folds the duplicates' favourites, cull fields, tags and title into `kept` and repoints collections; returns the ids to remove. */
function mergeDuplicatesInto(kept: AssetEntry, others: AssetEntry[]): Set<string> {
  const k = kept.a
  const gone = new Set(others.map(({ a }) => a.id))
  for (const { a } of others) {
    k.favorite ||= a.favorite
    mergeCullFields(k, a)
    k.tags = [...new Set([...k.tags, ...a.tags])]
    if (!k.title && a.title) k.title = a.title
  }
  delete k.keepDuplicate
  for (const c of kept.ix.collections) if (c.assetIds.some((id) => gone.has(id))) c.assetIds = [...new Set(c.assetIds.map((id) => (gone.has(id) ? k.id : id)))]
  return gone
}

type CollectionEditOp = Extract<LibraryOp, { op: 'renameCollection' | 'deleteCollection' | 'addToCollection' | 'removeFromCollection' }>

function applyCollectionEdit(indexes: DomainIndex[], op: CollectionEditOp, changed: Set<string | null>, res: (extra?: Partial<OpResult>) => OpResult): OpResult {
  for (const ix of indexes) {
    const c = ix.collections.find((x) => x.id === op.id)
    if (!c) continue
    if (op.op === 'renameCollection') {
      const name = cleanName(op.name)
      if (!name) return res({ error: 'Give the collection a name.' })
      c.name = name
    } else if (op.op === 'deleteCollection') ix.collections = ix.collections.filter((x) => x.id !== op.id)
    else if (op.op === 'addToCollection') c.assetIds = [...new Set([...c.assetIds, ...op.assetIds])]
    else c.assetIds = c.assetIds.filter((id) => !op.assetIds.includes(id))
    changed.add(ix.domain)
  }
  return changed.size ? res() : res({ error: 'That collection is locked or no longer exists.' })
}

function applyOpInto(indexes: DomainIndex[], op: LibraryOp, newId: () => string, now: string, changed: Set<string | null>, removed: Asset[], root: string | null): OpResult {
  const r = applyOp(indexes, op, newId, now, root)
  for (const d of r.changed) changed.add(d)
  removed.push(...r.removed)
  return { ...r, changed: [...changed], removed }
}

/**
 * Records which Library assets a project uses. Each index keeps only the uses of its own assets,
 * so a protected area's uses stay inside its encrypted index.
 */
export function recordUse(
  indexes: DomainIndex[],
  project: { path: string; name: string; assetIds: string[]; protectedOnly?: boolean },
  now = new Date().toISOString()
): (string | null)[] {
  const changed: (string | null)[] = []
  const key = project.path.toLowerCase()
  const want = new Set(project.assetIds)
  for (const ix of indexes) {
    // An encrypted project's path and name never go into an unencrypted index.
    const mine = project.protectedOnly && ix.domain === null ? [] : ix.assets.filter((a) => want.has(a.id)).map((a) => a.id)
    const at = ix.references.findIndex((r) => r.path.toLowerCase() === key)
    if (!mine.length) {
      if (at >= 0) {
        ix.references.splice(at, 1)
        changed.push(ix.domain)
      }
      continue
    }
    const prev = at >= 0 ? ix.references[at] : null
    if (prev && prev.name === project.name && prev.assetIds.length === mine.length && prev.assetIds.every((id) => want.has(id))) continue
    const ref: ProjectRef = { path: project.path, name: project.name, assetIds: mine, seenAt: now }
    if (at >= 0) ix.references[at] = ref
    else ix.references.push(ref)
    changed.push(ix.domain)
  }
  return changed
}

/**
 * A project file was renamed: its recorded uses follow it (path and name) in every open index.
 * Areas that are locked keep the old entry until the project is next saved or opened with them open.
 */
export function renameUse(indexes: DomainIndex[], from: string, to: string, name: string): (string | null)[] {
  const changed: (string | null)[] = []
  const key = from.toLowerCase()
  const toKey = to.toLowerCase()
  for (const ix of indexes) {
    const at = ix.references.findIndex((r) => r.path.toLowerCase() === key)
    if (at < 0) continue
    const ref = { ...ix.references[at], path: to, name }
    ix.references = ix.references.filter((r, i) => i !== at && r.path.toLowerCase() !== toKey)
    ix.references.push(ref)
    changed.push(ix.domain)
  }
  return changed
}

/** Known projects using any of these assets. */
export function usesOf(view: Pick<LibraryView, 'references'>, ids: string[]): ProjectRef[] {
  const want = new Set(ids)
  const byPath = new Map<string, ProjectRef>()
  for (const r of view.references) {
    const hits = r.assetIds.filter((id) => want.has(id))
    if (!hits.length) continue
    const k = r.path.toLowerCase()
    const prev = byPath.get(k)
    byPath.set(k, prev ? { ...prev, assetIds: [...new Set([...prev.assetIds, ...hits])] } : { ...r, assetIds: hits })
  }
  return [...byPath.values()]
}

// ---------------------------------------------------------------------------------------------
// Moving between protection areas (spec 21) and the whole-Library encryption mode (spec 19 C).

export type AreaKind = 'unencrypted' | 'shared' | 'separate'
export const AREA_KIND_LABEL: Record<AreaKind, string> = {
  unencrypted: 'unencrypted',
  shared: 'encrypted with the shared password',
  separate: 'encrypted with its own password'
}
const AREA_RANK: Record<AreaKind, number> = { unencrypted: 0, shared: 1, separate: 2 }

export const areaKind = (domain: string | null, sharedDomain: string | null): AreaKind => (!domain ? 'unencrypted' : domain === sharedDomain ? 'shared' : 'separate')

/** How an item's bytes reach another area: only its folder changes, or a verified new copy is made. */
export type TransferAction = 'folder' | 'encrypt' | 'reencrypt' | 'decrypt' | 'copy'

export function transferAction(a: Pick<Asset, 'storage'>, from: string | null, to: string | null, kind: 'move' | 'copy'): TransferAction {
  if (kind === 'move' && from === to) return 'folder'
  const encrypted = a.storage.type === 'object' && a.storage.encrypted
  if (to) return encrypted ? 'reencrypt' : 'encrypt'
  return encrypted ? 'decrypt' : 'copy'
}

export interface TransferPlan {
  kind: 'move' | 'copy'
  count: number
  /** Items that only change folder (already in the destination's area). */
  sameArea: number
  /** Bytes to write. */
  bytes: number
  /** Free space needed on the Library's drive: originals are kept until every copy is verified. */
  need: number
  free: number | null
  from: AreaKind[]
  to: AreaKind
  /** Files outside the Library that get encrypted copies (the originals stay where they are, unencrypted). */
  references: number
  /** Encrypted items that become unencrypted copies. */
  plainCopies: number
  /** Protection gets weaker for some items: encrypted to unencrypted, or from their own password to the shared one. */
  weaker: boolean
  /** Some items go from one password to another. */
  otherPassword: boolean
  /** Items whose files are missing (they can't be copied). */
  missing: number
  /** Not enough free space. */
  short: boolean
}

export interface TransferProgress {
  done: number
  total: number
  items: number
  of: number
}

export interface TransferResult {
  moved: number
  copied: number
  /** Only their folder changed. */
  refiled: number
  failed: number
  stopped: boolean
  /** Encrypting the whole Library: everything moved and the mode changed. */
  done?: boolean
}

/** What encrypting the whole Library involves. */
export interface ModePlan {
  /** The shared password exists and is unlocked. */
  ready: boolean
  /** Items still in the unencrypted index. */
  items: number
  /** Of those, files outside the Library (they get encrypted copies; the originals stay as they are). */
  references: number
  /** Of those, unencrypted copies inside the Library (set aside with removed items once their encrypted copy is verified). */
  plainCopies: number
  missing: number
  bytes: number
  need: number
  free: number | null
  short: boolean
  folders: number
  collections: number
  /** Folders with their own password (they keep it). */
  separate: number
}

export const SPACE_MARGIN = 64 * 1024 * 1024

export function planTransferOf(
  items: { a: Asset; domain: string | null }[],
  to: string | null,
  kind: 'move' | 'copy',
  sharedDomain: string | null,
  free: number | null
): TransferPlan {
  const toKind = areaKind(to, sharedDomain)
  const from = new Set<AreaKind>()
  const p = { bytes: 0, sameArea: 0, references: 0, plainCopies: 0, missing: 0, weaker: false, otherPassword: false }
  for (const { a, domain } of items) {
    const k = areaKind(domain, sharedDomain)
    from.add(k)
    const act = transferAction(a, domain, to, kind)
    if (act === 'folder') {
      p.sameArea++
      continue
    }
    if (a.missing) p.missing++
    p.bytes += a.size
    if (a.storage.type === 'reference' && to) p.references++
    if (act === 'decrypt') p.plainCopies++
    if (AREA_RANK[toKind] < AREA_RANK[k]) p.weaker = true
    if (domain && to && domain !== to) p.otherPassword = true
  }
  const need = p.bytes ? Math.ceil(p.bytes * 1.01) + SPACE_MARGIN : 0
  return { kind, count: items.length, ...p, need, free, from: [...from], to: toKind, short: free !== null && need > free }
}

/**
 * The unencrypted index's folders, collections, uses and recent items go into the shared area (mode
 * C): unencrypted folders become encrypted with the shared password (top level) or inherit it;
 * neutral stubs of shared folders are dropped (their real entries are already there); stubs of folders
 * with their own password move as they are. Items are moved beforehand, one verified copy at a time.
 */
export function organizeForEncrypted(plain: DomainIndex, shared: DomainIndex, sharedId: string): void {
  const have = new Set(shared.folders.map((f) => f.id))
  for (const f of plain.folders) {
    if (f.domain === sharedId || have.has(f.id)) continue
    shared.folders.push(f.domain === null ? { ...f, domain: sharedId, protection: f.parent ? 'inherit' : 'shared' } : f)
  }
  const cols = new Set(shared.collections.map((c) => c.id))
  shared.collections.push(...plain.collections.filter((c) => !cols.has(c.id)))
  for (const r of plain.references) {
    const prev = shared.references.find((x) => x.path.toLowerCase() === r.path.toLowerCase())
    if (prev) prev.assetIds = [...new Set([...prev.assetIds, ...r.assetIds])]
    else shared.references.push(r)
  }
  const recent = new Map([...shared.recent, ...plain.recent].sort((a, b) => b.at.localeCompare(a.at)).map((r) => [r.assetId, r]))
  shared.recent = [...recent.values()].slice(0, MAX_RECENT)
  plain.folders = []
  plain.collections = []
  plain.references = []
  plain.recent = []
}

/**
 * Back from mode C to mixed folders, without decrypting anything: items not in a folder go into a new
 * folder encrypted with the shared password (in a mixed Library the top level is unencrypted), top-level
 * shared folders get neutral stubs in the unencrypted index, and stubs of folders with their own password
 * move there.
 */
export function organizeForMixed(shared: DomainIndex, plain: DomainIndex, sharedId: string, newLabel: () => string, newId: () => string, now = new Date().toISOString()): void {
  // Older records may lack `folderId` / `parent` altogether.
  const loose = shared.assets.filter((a) => !a.folderId)
  if (loose.length) {
    const id = newId()
    shared.folders.push({ id, name: 'Encrypted Library items', parent: null, protection: 'shared', domain: sharedId, createdAt: now })
    for (const a of loose) a.folderId = id
  }
  for (const f of [...shared.folders]) {
    if (f.parent || plain.folders.some((x) => x.id === f.id)) continue
    if (f.domain === sharedId) plain.folders.push({ ...f, name: newLabel() })
    else {
      plain.folders.push(f)
      shared.folders = shared.folders.filter((x) => x !== f)
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Browsing.

/** What the renderer gets for an asset: where to read it (null while its area is locked or its copy is encrypted). */
export interface AssetView extends Omit<Asset, 'analysis'> {
  /** Search words derived from the analysis (never the analysis itself). */
  terms?: string
  analysed?: boolean
  /**
   * NF-3: sanitized shot-boundary times (seconds) from scene-detect / tier-1 scenes.
   * Never the full MediaAnalysis — only cut times for apply → subclips/markers.
   */
  sceneCuts?: number[]
  /** The file on disk (a reference or an unencrypted copy); null for encrypted copies. */
  path: string | null
  /** What projects, the preview and jobs read: the file, or a protected reference for encrypted copies. */
  src: string
  domain: string | null
}

/**
 * Projects refer to encrypted Library items as `mmlib:<asset id><ext>`: no name, no location, and
 * never a temporary decrypted path. The main process resolves it while the item's area is unlocked.
 */
export const PROTECTED_PREFIX = 'mmlib:'
export const isProtectedPath = (p: string | null | undefined): boolean => !!p && p.startsWith(PROTECTED_PREFIX)
/** Shown for an encrypted item while its area is locked (or in a project file). */
export const PROTECTED_NAME = 'Protected item'

export const extOfName = (name: string): string => {
  const m = /\.[a-z0-9]{1,8}$/i.exec(name)
  return m ? m[0].toLowerCase() : ''
}

export const protectedPath = (a: Pick<Asset, 'id' | 'originalName'>): string => `${PROTECTED_PREFIX}${a.id}${extOfName(a.originalName)}`

/** The asset id in a protected reference (null for ordinary paths). */
export function protectedId(p: string): string | null {
  if (!isProtectedPath(p)) return null
  const m = /^mmlib:([0-9a-f-]{36})(\.[a-z0-9]{1,8})?$/i.exec(p)
  return m ? m[1].toLowerCase() : null
}

export const protectedDisplayName = (p: string): string => `${PROTECTED_NAME}${/\.[a-z0-9]{1,8}$/i.exec(p)?.[0] ?? ''}`

/** What "Collect external sources" did. */
export interface CollectResult {
  /** Original path → protected reference, for every file that is now in the folder. */
  refs: Record<string, string>
  copied: number
  /** Exact copies already in that protected area, used instead of a second copy. */
  reused: number
  failed: string[]
  stopped: boolean
}

/**
 * Points a project's items at their collected protected copies (one undoable edit). Names become
 * neutral like every protected item's; trims, panels and other settings stay as they were.
 */
export function pointAtCollected<T extends { path: string; name: string; assetId?: string }>(items: T[], refs: Record<string, string>): T[] {
  return items.map((m) => {
    const ref = refs[m.path]
    return ref ? { ...m, path: ref, name: protectedDisplayName(ref), assetId: protectedId(ref) ?? undefined } : m
  })
}

/** A whole-Library backup, restore or move in progress (files and bytes copied and checked). */
export interface CopyProgress {
  files: number
  of: number
  done: number
  total: number
}

/** What a chosen backup holds, and anything wrong with it (nothing is changed by checking). */
export interface BackupCheck {
  dir: string
  createdAt: string
  mode: LibraryMode
  areas: number
  files: number
  bytes: number
  problems: string[]
}

/** The state of protected folders, as the Library tab shows it (never a password or key). */
export interface ProtectionStatus {
  /** No shared password yet, or the shared-password folders are locked / unlocked. */
  shared: 'none' | 'locked' | 'unlocked'
  sharedRecovery: boolean
  strict: boolean
  /** Files whose encrypted import was interrupted (shown only while their area is unlocked). */
  interrupted: string[]
  /** Temporary decrypted copies that exist right now. */
  staged: number
  /** Every protected area (the shared password and each folder with its own), by neutral label. */
  areas: ProtectedArea[]
  /** A lock was asked for and is waiting for a job or import to let go of its files. */
  closing: boolean
  /** Jobs paused because an area they read was locked. */
  waitingJobs: number
  autoLock: AutoLock
}

export interface ProtectedArea {
  id: string
  label: string
  kind: 'shared' | 'separate'
  unlocked: boolean
  recovery: boolean
  /** The area this one sits inside (unlock that first). */
  parent: string | null
  /** The folder that opens it, when visible. */
  folderId: string | null
}

export interface LibrarySnapshot {
  exists: boolean
  root: string
  /** Remembered Library folder is gone (unplugged drive / renamed). False on first-run when no Library was ever created (folder absence is expected). */
  rootMissing?: boolean
  mode: LibraryMode
  strict: boolean
  folders: Folder[]
  assets: AssetView[]
  collections: Collection[]
  /** Saved smart-collection definitions (from the root area; empty while that area is locked). */
  smartCollections: SmartCollection[]
  references: ProjectRef[]
  recent: { assetId: string; at: string }[]
  locked: LibraryView['locked']
  /** Bytes free on the Library's drive, and bytes used by files kept inside the Library. */
  free: number | null
  stored: number
  /** Files taken out of the Library that are kept until emptied. */
  removedCount: number
  prep: PrepStatus
  protection: ProtectionStatus
}

export interface PrepStatus {
  policy: PrepPolicy
  /** Why background preparation is waiting, if it is. */
  paused: 'job' | 'bench' | 'playing' | null
  /** Local media analysis is on. */
  indexing: boolean
  /** Items in protected folders are analysed too (into their own encrypted index, while unlocked). */
  indexProtected: boolean
  /** Smart indexing (AI plan): the search model reads each item too, for search by meaning and suggestions. */
  smart: boolean
}

export interface ImportProgress {
  id: number
  phase: 'scanning' | 'copying' | 'done'
  found: number
  added: number
  /** Already in the Library (the same file referenced before). */
  already: number
  /** Skipped because the exact same content is already in that area. */
  duplicates: number
  failed: number
  /** Not photos, GIFs, videos or sound, or unreadable. */
  skipped: number
  bytesDone: number
  bytesTotal: number
  cancelled: boolean
  /** Files that could not be imported (for Retry), at most 200; sent with the final report only. */
  failedPaths: string[]
  /** "Import and remove the original": originals removed after a verified copy, and originals kept (verify or removal failed). */
  originalsRemoved?: number
  originalsKept?: number
  error?: string
}

export type LibraryPlace =
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'recent' }
  | { type: 'exports' }
  | { type: 'unfiled' }
  | { type: 'folder'; id: string; deep: boolean }
  | { type: 'collection'; id: string }
  /** A saved smart collection; its members are worked out by the main process and filtered by the window. */
  | { type: 'smart'; id: string }

export type LibrarySort = 'title' | 'name' | 'imported' | 'captured' | 'modified' | 'type' | 'duration' | 'dimensions' | 'size' | 'prep' | 'favorite' | 'rating' | 'recent'

/** Direction a sort key starts in when chosen: text keys ascending, dates/sizes/lengths/recency descending. */
export function defaultLibraryDesc(key: LibrarySort): boolean {
  return !(key === 'title' || key === 'name' || key === 'type')
}

/** How the list is split into headed groups (view only; never changes an item). */
export type LibraryGroupBy = 'none' | 'month' | 'type' | 'folder' | 'favorites' | 'tag'
export const LIBRARY_GROUPS: LibraryGroupBy[] = ['none', 'month', 'type', 'folder', 'favorites', 'tag']

export interface LibraryQuery {
  place: LibraryPlace
  words: string
  kinds: AssetKind[]
  favorites: boolean
  /** Minimum star rating (0 = any). Items with `rating >= ratingMin` pass. */
  ratingMin: AssetRating
  /** Cull-flag filter. `noReject` hides rejects without deleting files. */
  flag: AssetFlagFilter
  /** Colour-label filter; `null` = any. */
  colorLabel: AssetColorLabel | null
  tag: string | null
  status: 'all' | 'pending' | 'attention' | 'missing' | 'duplicates'
  protection: 'all' | 'plain' | 'protected'
  /** SFX licence filter (POST-SFX); absent = any. Additive, so DEFAULT_QUERY is unchanged. */
  sfx?: SfxFilter
  sort: LibrarySort
  desc: boolean
}

export const DEFAULT_QUERY: LibraryQuery = {
  place: { type: 'all' },
  words: '',
  kinds: [],
  favorites: false,
  ratingMin: 0,
  flag: 'all',
  colorLabel: null,
  tag: null,
  status: 'all',
  protection: 'all',
  sort: 'imported',
  desc: true
}

const PREP_ORDER: Record<PrepState, number> = { attention: 0, queued: 1, processing: 2, ready: 3 }

/** The date shown for "captured": the capture date, or the file date when there is none (labelled). */
export const captureOf = (a: Asset): string => a.captureDate ?? new Date(a.mtimeMs).toISOString()

function descendants(folders: Folder[], id: string): Set<string> {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const f of folders) {
      if (f.parent && out.has(f.parent) && !out.has(f.id)) {
        out.add(f.id)
        grew = true
      }
    }
  }
  return out
}

export function queryAssets<A extends Asset>(view: { assets: A[]; folders: Folder[]; collections: Collection[]; recent: { assetId: string; at: string }[] }, q: LibraryQuery): A[] {
  let list = view.assets
  const p = q.place
  if (p.type === 'favorites') list = list.filter((a) => a.favorite)
  else if (p.type === 'exports') list = list.filter(isFinishedExportAsset)
  else if (p.type === 'unfiled') list = list.filter((a) => !a.folderId)
  else if (p.type === 'folder') {
    const inside = p.deep ? descendants(view.folders, p.id) : new Set([p.id])
    list = list.filter((a) => a.folderId && inside.has(a.folderId))
  } else if (p.type === 'collection') {
    const ids = new Set(view.collections.find((c) => c.id === p.id)?.assetIds ?? [])
    list = list.filter((a) => ids.has(a.id))
  } else if (p.type === 'recent') {
    const order = new Map(view.recent.map((r, i) => [r.assetId, i]))
    list = list.filter((a) => order.has(a.id)).sort((x, y) => order.get(x.id)! - order.get(y.id)!)
  }
  const words = q.words.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length) list = list.filter((a) => words.every((w) => `${a.title ?? ''}\n${a.originalName}\n${a.tags.join(' ')}\n${a.source ? `${a.source.page} ${a.source.title ?? ''}` : ''}
${'terms' in a ? ((a as { terms?: string }).terms ?? '') : analysisTerms(a.analysis)}`.toLowerCase().includes(w)))
  if (q.kinds.length) list = list.filter((a) => q.kinds.includes(a.kind))
  if (q.favorites) list = list.filter((a) => a.favorite)
  if (q.ratingMin > 0) list = list.filter((a) => assetRating(a) >= q.ratingMin)
  if (q.flag === 'pick') list = list.filter((a) => assetFlag(a) === 'pick')
  else if (q.flag === 'reject') list = list.filter((a) => assetFlag(a) === 'reject')
  else if (q.flag === 'unflagged') list = list.filter((a) => assetFlag(a) === 'none')
  else if (q.flag === 'noReject') list = list.filter((a) => assetFlag(a) !== 'reject')
  if (q.colorLabel) list = list.filter((a) => assetColorLabel(a) === q.colorLabel)
  if (q.tag) list = list.filter((a) => a.tags.includes(q.tag!))
  if (q.status === 'pending') list = list.filter((a) => a.prep === 'queued' || a.prep === 'processing')
  else if (q.status === 'attention') list = list.filter((a) => a.prep === 'attention')
  else if (q.status === 'missing') list = list.filter((a) => a.missing)
  else if (q.status === 'duplicates') {
    const dup = new Set(duplicateGroups(view.assets).flatMap((g) => g.ids))
    list = list.filter((a) => dup.has(a.id))
  }
  if (q.protection !== 'all') {
    const isProt = (a: Asset): boolean => (a.storage.type === 'object' && a.storage.encrypted) || ('domain' in a && !!(a as unknown as AssetView).domain)
    list = list.filter((a) => isProt(a) === (q.protection === 'protected'))
  }
  if (q.sfx && q.sfx !== 'any') list = list.filter((a) => sfxMatchesFilter(a.sfx, q.sfx))
  if (p.type === 'recent') return list
  return sortAssets(list, q.sort, q.desc, view.recent)
}

export function sortAssets<A extends Asset>(list: A[], sort: LibrarySort, desc: boolean, recent?: { assetId: string; at: string }[]): A[] {
  const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  // Most recently used = rank 0 in the Library's `recent` list; never-used items rank after all used ones.
  const rank = new Map((recent ?? []).map((r, i) => [r.assetId, i]))
  const lastUsed = (a: A): number => -(rank.get(a.id) ?? Number.MAX_SAFE_INTEGER)
  const key: (a: A, b: A) => number = {
    title: (a: A, b: A) => coll.compare(assetTitle(a), assetTitle(b)),
    name: (a: A, b: A) => coll.compare(a.originalName, b.originalName),
    imported: (a: A, b: A) => a.importedAt.localeCompare(b.importedAt),
    captured: (a: A, b: A) => captureOf(a).localeCompare(captureOf(b)),
    modified: (a: A, b: A) => a.mtimeMs - b.mtimeMs,
    type: (a: A, b: A) => a.kind.localeCompare(b.kind),
    duration: (a: A, b: A) => (a.duration ?? 0) - (b.duration ?? 0),
    dimensions: (a: A, b: A) => (a.width ?? 0) * (a.height ?? 0) - (b.width ?? 0) * (b.height ?? 0),
    size: (a: A, b: A) => a.size - b.size,
    prep: (a: A, b: A) => PREP_ORDER[a.prep] - PREP_ORDER[b.prep],
    favorite: (a: A, b: A) => Number(!!a.favorite) - Number(!!b.favorite),
    rating: (a: A, b: A) => assetRating(a) - assetRating(b),
    recent: (a: A, b: A) => lastUsed(a) - lastUsed(b)
  }[sort]
  const dir = desc ? -1 : 1
  return [...list].sort((a, b) => key(a, b) * dir || coll.compare(a.originalName, b.originalName) || a.id.localeCompare(b.id))
}

/** Splits a sorted list into month groups by the date being sorted on (capture date for other sorts). */
export function groupByMonth<A extends Asset>(list: A[], sort: LibrarySort): { label: string; items: A[] }[] {
  const dateOf = (a: A): string => (sort === 'imported' ? a.importedAt : sort === 'modified' ? new Date(a.mtimeMs).toISOString() : captureOf(a))
  const groups: { label: string; items: A[] }[] = []
  for (const a of list) {
    const d = new Date(dateOf(a))
    const label = Number.isNaN(d.getTime()) ? 'No date' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'long' })
    const last = groups[groups.length - 1]
    if (last?.label === label) last.items.push(a)
    else groups.push({ label, items: [a] })
  }
  return groups
}

const KIND_GROUP: Record<AssetKind, string> = { video: 'Videos', image: 'Photos', gif: 'GIFs', audio: 'Sounds', model3d: '3D models' }

/**
 * Splits a list (already sorted) into headed groups for type, folder, favourites and tag; the order inside a group is the list's.
 * Each item is in exactly one group (an item with several tags goes under its first tag alphabetically).
 * Fixed-order groups first (type: videos, photos, GIFs, sounds; favourites first), named groups alphabetically, "none" groups last.
 */
export function groupAssets<A extends Asset>(list: A[], by: Exclude<LibraryGroupBy, 'none' | 'month'>, folders: Folder[]): { label: string; items: A[] }[] {
  const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  const buckets = new Map<string, { label: string; rank: number; items: A[] }>()
  for (const a of list) {
    let key: string
    let label: string
    let rank = 1
    if (by === 'type') {
      key = a.kind
      label = KIND_GROUP[a.kind]
      rank = ['video', 'image', 'gif', 'audio'].indexOf(a.kind)
    } else if (by === 'favorites') {
      key = a.favorite ? 'fav' : 'other'
      label = a.favorite ? 'Favourites' : 'Other items'
      rank = a.favorite ? 0 : 1
    } else if (by === 'folder') {
      const path = folderPath(folders, a.folderId ?? null)
      key = path.length ? (a.folderId as string) : ''
      label = path.length ? path.map((f) => f.name).join(' / ') : 'Not in a folder'
      rank = path.length ? 0 : 1
    } else {
      const first = [...a.tags].sort((x, y) => coll.compare(x, y))[0]
      key = first ?? ''
      label = first ?? 'Untagged'
      rank = first ? 0 : 1
    }
    const b = buckets.get(key)
    if (b) b.items.push(a)
    else buckets.set(key, { label, rank, items: [a] })
  }
  const fixed = by === 'type' || by === 'favorites'
  return [...buckets.values()].sort((x, y) => (fixed ? x.rank - y.rank : x.rank - y.rank || coll.compare(x.label, y.label))).map(({ label, items }) => ({ label, items }))
}

/** Folder path from the top, for breadcrumbs and pickers. */
export function folderPath(folders: Folder[], id: string | null): Folder[] {
  const out: Folder[] = []
  const byId = new Map(folders.map((f) => [f.id, f]))
  for (let f = id ? byId.get(id) : undefined, guard = 0; f && guard < 1000; f = f.parent ? byId.get(f.parent) : undefined, guard++) out.unshift(f)
  return out
}
