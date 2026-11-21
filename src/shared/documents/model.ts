/**
 * Document and asset-link model (SA4). Spec: docs/spec/2026-11-05-document-link-model.md.
 * Pure types and validators. DOC-workspace adds `text-document` and wires an additive project block
 * (see projectDocuments.ts); preview/export timelines are unchanged. Compatible bridge ≠ I07/G-DOCS.
 */

export type DocumentKind =
  | 'video-timeline'
  | 'music-arrangement'
  | 'image-document'
  | 'live-scene-collection'
  | 'preset-template'
  | 'text-document'
  /** Screenplay / script mode in Documents (DC-1); not the video ScriptDialog / caption track. */
  | 'script-document'
  /** First-class mind-map board body (DO-8 / SA4); not a third-party embed. */
  | 'mind-map'
  /** LaTeX equation document; render with KaTeX (MIT). */
  | 'math-document'
  /** PDF annotate / form-fill / visual stamp (DOC-pdf); pdf-lib MIT — no PKI crypto sign. */
  | 'pdf-document'

export const DOCUMENT_KINDS: readonly DocumentKind[] = [
  'video-timeline',
  'music-arrangement',
  'image-document',
  'live-scene-collection',
  'preset-template',
  'text-document',
  'script-document',
  'mind-map',
  'math-document',
  'pdf-document'
]

/** live follows the target's current state; pinned follows one saved version; frozen uses a rendered asset; override replaces the link locally. */
export type LinkMode = 'live' | 'pinned' | 'frozen' | 'override'

export const LINK_MODES: readonly LinkMode[] = ['live', 'pinned', 'frozen', 'override']

/** Derived assets (AI upscale, interpolation, restoration, tiled caches) are linked to their source, never overwrite it. */
export interface DerivedInfo {
  kind: 'upscale' | 'interpolate' | 'restore' | 'tiled-cache' | 'proxy' | 'render'
  /** Content hash of the source asset the result was made from. */
  sourceHash: string
  modelId?: string
  modelVersion?: string
  /** Settings as used; part of the cache key. */
  settings?: Record<string, string | number | boolean>
  /** AI results are always reversible: the original stays and the link can be switched back. */
  reversible: true
}

export interface AssetLink {
  id: string
  /** Document that owns the link. */
  from: string
  /** Target document id. */
  to: string
  mode: LinkMode
  /** Required for pinned. */
  pinnedVersion?: number
  /** Required for frozen: content hash of the rendered asset. */
  frozenHash?: string
  /** Required for override: the link id being overridden in the owner's document. */
  overrides?: string
  derived?: DerivedInfo
}

export interface DocumentRecord {
  id: string
  kind: DocumentKind
  name: string
  /** Increases at each saved version; pinned links point at one. */
  version: number
  /** Versions that can still be loaded. */
  availableVersions?: number[]
  contentHash: string
  profileId: string
  /** Lives in protected storage (SECURITY.md); links into it need protected owners of the same profile. */
  protected?: boolean
  /** Presets/templates marked shareable can be linked from other profiles (copied, not live). */
  shared?: boolean
  links: AssetLink[]
}

/** Frozen render assets known to the project, by content hash. */
export interface FrozenAsset {
  hash: string
  path: string
  protected?: boolean
  profileId: string
}

export interface DocumentSet {
  /** Format version of this block; legacy projects have no block at all. */
  formatVersion: 1
  documents: DocumentRecord[]
  frozen: FrozenAsset[]
}

export type LinkStatus =
  | 'ok'
  | 'missing-document'
  | 'missing-version'
  | 'missing-frozen-asset'
  | 'profile-denied'
  | 'protected-denied'
  | 'invalid'

export interface Issue {
  code: string
  detail: string
}

const byId = (set: DocumentSet): Map<string, DocumentRecord> => new Map(set.documents.map((d) => [d.id, d]))

/** Edges that make one document depend on another for evaluation. Frozen and override links read a fixed asset or local data. */
export function dependencyEdges(link: AssetLink): boolean {
  return link.mode === 'live' || link.mode === 'pinned'
}

/** Legacy projects (no document block) load as one implicit video timeline, so they open unchanged. */
export function legacyDocumentSet(project: { id: string; name: string; profileId?: string; contentHash?: string }): DocumentSet {
  return {
    formatVersion: 1,
    documents: [{ id: project.id, kind: 'video-timeline', name: project.name, version: 1, contentHash: project.contentHash ?? '', profileId: project.profileId ?? 'default', links: [] }],
    frozen: []
  }
}

/** Reads a stored value as a document set; undefined or missing block means a legacy project. Never throws. */
export function loadDocumentSet(raw: unknown, legacy: { id: string; name: string; profileId?: string }): { set: DocumentSet; migrated: boolean; issues: Issue[] } {
  const r = raw as Partial<DocumentSet> | undefined | null
  if (!r || typeof r !== 'object' || !Array.isArray(r.documents)) {
    return { set: legacyDocumentSet(legacy), migrated: true, issues: [] }
  }
  const set: DocumentSet = { formatVersion: 1, documents: r.documents, frozen: Array.isArray(r.frozen) ? r.frozen : [] }
  return { set, migrated: false, issues: validateDocumentSet(set) }
}

/** Would adding from -> to create a dependency cycle? Only live and pinned links count. */
export function wouldCreateCycle(set: DocumentSet, from: string, to: string, mode: LinkMode = 'live'): boolean {
  if (mode === 'frozen' || mode === 'override') return false
  if (from === to) return true
  const docs = byId(set)
  const seen = new Set<string>()
  const stack = [to]
  while (stack.length) {
    const id = stack.pop() as string
    if (id === from) return true
    if (seen.has(id)) continue
    seen.add(id)
    for (const l of docs.get(id)?.links ?? []) if (dependencyEdges(l)) stack.push(l.to)
  }
  return false
}

/** Cycles already present (for files edited outside the app). Returns one id path per cycle found. */
export function findCycles(set: DocumentSet): string[][] {
  const docs = byId(set)
  const state = new Map<string, 1 | 2>()
  const cycles: string[][] = []
  const path: string[] = []
  const visit = (id: string): void => {
    state.set(id, 1)
    path.push(id)
    for (const l of docs.get(id)?.links ?? []) {
      if (!dependencyEdges(l)) continue
      const s = state.get(l.to)
      if (s === 1) cycles.push([...path.slice(path.indexOf(l.to)), l.to])
      else if (!s && docs.has(l.to)) visit(l.to)
    }
    path.pop()
    state.set(id, 2)
  }
  for (const d of set.documents) if (!state.has(d.id)) visit(d.id)
  return cycles
}

/** Links are checked in this order: shape, target, profile, protected storage, version/asset. */
export function linkStatus(set: DocumentSet, link: AssetLink): LinkStatus {
  if (link.mode === 'pinned' && typeof link.pinnedVersion !== 'number') return 'invalid'
  if (link.mode === 'frozen' && !link.frozenHash) return 'invalid'
  if (link.mode === 'override' && !link.overrides) return 'invalid'
  const docs = byId(set)
  const owner = docs.get(link.from)
  const target = docs.get(link.to)
  if (!owner) return 'invalid'
  if (link.mode === 'frozen') {
    const asset = set.frozen.find((f) => f.hash === link.frozenHash)
    if (!asset) return 'missing-frozen-asset'
    if (asset.profileId !== owner.profileId) return 'profile-denied'
    if (asset.protected && !owner.protected) return 'protected-denied'
    return 'ok'
  }
  if (!target) return 'missing-document'
  if (target.profileId !== owner.profileId && !(target.shared && target.kind === 'preset-template')) return 'profile-denied'
  if (target.protected && !owner.protected) return 'protected-denied'
  if (link.mode === 'pinned') {
    const have = target.availableVersions ?? [target.version]
    if (!have.includes(link.pinnedVersion as number)) return 'missing-version'
  }
  return 'ok'
}

/** Full check of a set: ids, links, statuses, cycles. Empty list means valid. */
export function validateDocumentSet(set: DocumentSet): Issue[] {
  const issues: Issue[] = []
  const ids = new Set<string>()
  const linkIds = new Set<string>()
  for (const d of set.documents) {
    if (ids.has(d.id)) issues.push({ code: 'duplicate-document', detail: d.id })
    ids.add(d.id)
    if (!DOCUMENT_KINDS.includes(d.kind)) issues.push({ code: 'unknown-kind', detail: `${d.id}: ${d.kind}` })
  }
  for (const d of set.documents) {
    for (const l of d.links) {
      if (linkIds.has(l.id)) issues.push({ code: 'duplicate-link', detail: l.id })
      linkIds.add(l.id)
      if (l.from !== d.id) issues.push({ code: 'link-owner-mismatch', detail: l.id })
      if (!LINK_MODES.includes(l.mode)) issues.push({ code: 'unknown-mode', detail: `${l.id}: ${l.mode}` })
      if (l.mode === 'override' && !d.links.some((o) => o.id === l.overrides)) issues.push({ code: 'override-target-missing', detail: l.id })
      const s = linkStatus(set, l)
      if (s !== 'ok') issues.push({ code: s, detail: l.id })
    }
  }
  for (const c of findCycles(set)) issues.push({ code: 'cycle', detail: c.join(' -> ') })
  return issues
}

/** Adds a link after checking it. Returns the new set or the reason it was refused; the input is not modified. */
export function addLink(set: DocumentSet, link: AssetLink): { set: DocumentSet } | { refused: string } {
  if (wouldCreateCycle(set, link.from, link.to, link.mode)) return { refused: 'cycle' }
  const next: DocumentSet = { ...set, documents: set.documents.map((d) => (d.id === link.from ? { ...d, links: [...d.links, link] } : d)) }
  const s = linkStatus(next, link)
  return s === 'ok' ? { set: next } : { refused: s }
}

/**
 * Content-hash cache key. Live links include the target's current key, pinned links the pinned version and hash is
 * taken from the target as stored, frozen links the frozen hash, override links nothing (local data is in contentHash).
 * `hash` is injected so this stays free of node/crypto imports. Cycles must be refused first.
 */
export function cacheKey(set: DocumentSet, id: string, hash: (s: string) => string, depth = 0): string {
  const d = byId(set).get(id)
  if (!d) return hash(`missing:${id}`)
  if (depth > 64) return hash(`deep:${id}`)
  const parts = [`k=${d.kind}`, `c=${d.contentHash}`]
  for (const l of [...d.links].sort((a, b) => a.id.localeCompare(b.id))) {
    if (l.mode === 'live') parts.push(`L${l.id}=${cacheKey(set, l.to, hash, depth + 1)}`)
    else if (l.mode === 'pinned') parts.push(`P${l.id}=${l.to}@${l.pinnedVersion}`)
    else if (l.mode === 'frozen') parts.push(`F${l.id}=${l.frozenHash}`)
    else parts.push(`O${l.id}`)
    if (l.derived) parts.push(`D${l.id}=${l.derived.kind}:${l.derived.sourceHash}:${l.derived.modelId ?? ''}:${l.derived.modelVersion ?? ''}:${JSON.stringify(sorted(l.derived.settings))}`)
  }
  return hash(parts.join('|'))
}

function sorted(o: Record<string, string | number | boolean> | undefined): [string, string | number | boolean][] {
  return Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b))
}

export type EditKind = 'content' | 'link-add' | 'link-remove' | 'link-mode' | 'target-content'

/**
 * Undo boundary: which document's undo stack records an edit. Edits to a linked target are made in the target
 * (its own stack); changing a link is the owner's edit. Undo never crosses documents.
 */
export function undoOwner(edit: { kind: EditKind; owner: string; target?: string }): string {
  return edit.kind === 'target-content' ? (edit.target ?? edit.owner) : edit.owner
}

/** Documents whose cached output is stale after `changed` is edited (live dependants, transitively). */
export function staleDependants(set: DocumentSet, changed: string): string[] {
  const out = new Set<string>()
  const stack = [changed]
  while (stack.length) {
    const id = stack.pop() as string
    for (const d of set.documents) {
      if (out.has(d.id)) continue
      if (d.links.some((l) => l.mode === 'live' && l.to === id)) {
        out.add(d.id)
        stack.push(d.id)
      }
    }
  }
  return [...out]
}

/** Standalone single-document file: same record shape, one document, frozen/pinned links carried as hashes. */
export function extractStandalone(set: DocumentSet, id: string): DocumentSet | undefined {
  const d = byId(set).get(id)
  if (!d) return undefined
  // Live and pinned links to other documents cannot be resolved outside the project; they become missing until relinked.
  return { formatVersion: 1, documents: [d], frozen: set.frozen.filter((f) => d.links.some((l) => l.frozenHash === f.hash)) }
}

export interface PackageManifest {
  documents: string[]
  /** Hashes the package must carry: frozen renders and derived sources. */
  assetHashes: string[]
  /** Protected documents are packaged only when the user chooses an encrypted package. */
  protectedDocuments: string[]
}

export function packageManifest(set: DocumentSet, root: string): PackageManifest {
  const docs = byId(set)
  const seen = new Set<string>()
  const hashes = new Set<string>()
  const stack = [root]
  while (stack.length) {
    const id = stack.pop() as string
    const d = docs.get(id)
    if (!d || seen.has(id)) continue
    seen.add(id)
    for (const l of d.links) {
      if (l.frozenHash) hashes.add(l.frozenHash)
      if (l.derived) hashes.add(l.derived.sourceHash)
      if (l.mode !== 'frozen' && l.mode !== 'override') stack.push(l.to)
    }
  }
  return { documents: [...seen], assetHashes: [...hashes].sort(), protectedDocuments: [...seen].filter((i) => docs.get(i)?.protected) }
}

/** Relink by hash: a missing asset hash matched against candidate files whose hash was computed by the caller. */
export function relinkByHash(missingHash: string, candidates: { path: string; hash: string }[]): { path: string } | undefined {
  const hit = candidates.find((c) => c.hash === missingHash)
  return hit ? { path: hit.path } : undefined
}
