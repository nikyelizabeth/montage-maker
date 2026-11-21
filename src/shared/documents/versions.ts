/**
 * Per-document version snapshots (DOC-graph-versions / DC-9). Additive optional field on the
 * project documents block — no on-disk migration rewrite (PQ-2 backup only if a later cut rewrites
 * envelopes). Snapshots ride project encryption with protected projects; never a shared plaintext cache.
 * Thin cut: list + restore (no deep time-machine diff UI).
 */
import {
  bodyFingerprint,
  type DocumentVersionSnapshot,
  type ProjectDocumentsBlock
} from './projectDocuments'
import { cleanScriptBody } from './scriptDocument'
import { cleanTextBody } from './textDocument'

export type { DocumentVersionSnapshot }

export function listVersionSnapshots(block: ProjectDocumentsBlock, documentId: string): DocumentVersionSnapshot[] {
  const list = block.versionHistory?.[documentId] ?? []
  return [...list].sort((a, b) => a.version - b.version)
}

function uniqueVersions(nums: number[]): number[] {
  return [...new Set(nums.filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => a - b)
}

function withHistory(
  block: ProjectDocumentsBlock,
  documentId: string,
  snaps: DocumentVersionSnapshot[]
): ProjectDocumentsBlock {
  const versionHistory = { ...(block.versionHistory ?? {}) }
  if (!snaps.length) delete versionHistory[documentId]
  else versionHistory[documentId] = snaps
  const empty = Object.keys(versionHistory).length === 0
  if (empty) {
    const { versionHistory: _v, ...rest } = block
    return rest
  }
  return { ...block, versionHistory }
}

/** Snapshot the current body at the document's current version number (idempotent if already stored). */
export function captureCurrentVersion(
  block: ProjectDocumentsBlock,
  documentId: string,
  now = Date.now()
): ProjectDocumentsBlock | { refused: string } {
  const doc = block.set.documents.find((d) => d.id === documentId)
  const body = block.bodies[documentId]
  if (!doc || !body || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
    return { refused: 'missing-document' }
  }
  const cleaned =
    doc.kind === 'script-document' || body.format === 'script'
      ? cleanScriptBody(body)
      : cleanTextBody(body)
  const contentHash = bodyFingerprint(cleaned)
  const existing = listVersionSnapshots(block, documentId)
  const already = existing.find((s) => s.version === doc.version)
  if (already && already.contentHash === contentHash) return block
  const snap: DocumentVersionSnapshot = { version: doc.version, savedAt: now, body: cleaned, contentHash }
  const snaps = already
    ? existing.map((s) => (s.version === doc.version ? snap : s))
    : [...existing, snap]
  const availableVersions = uniqueVersions([...(doc.availableVersions ?? [doc.version]), doc.version, ...snaps.map((s) => s.version)])
  const nextDocs = block.set.documents.map((d) => (d.id === documentId ? { ...d, availableVersions, contentHash } : d))
  return withHistory({ ...block, set: { ...block.set, documents: nextDocs }, bodies: { ...block.bodies, [documentId]: cleaned } }, documentId, snaps)
}

/**
 * Save a named version tip: capture current body, then bump version so the next edits diverge.
 * Keeps all prior snapshots so pinned links keep resolving.
 */
export function saveDocumentVersion(
  block: ProjectDocumentsBlock,
  documentId: string,
  now = Date.now()
): ProjectDocumentsBlock | { refused: string } {
  const captured = captureCurrentVersion(block, documentId, now)
  if ('refused' in captured) return captured
  const doc = captured.set.documents.find((d) => d.id === documentId)
  if (!doc) return { refused: 'missing-document' }
  const nextVersion = doc.version + 1
  const availableVersions = uniqueVersions([...(doc.availableVersions ?? [doc.version]), doc.version, nextVersion])
  return {
    ...captured,
    set: {
      ...captured.set,
      documents: captured.set.documents.map((d) =>
        d.id === documentId ? { ...d, version: nextVersion, availableVersions } : d
      )
    }
  }
}

/**
 * Restore a prior version's body onto the tip. Never deletes older snapshots (pinned links stay valid).
 * Bumps the document version so undo/history can treat restore as a new tip.
 */
export function restoreDocumentVersion(
  block: ProjectDocumentsBlock,
  documentId: string,
  version: number,
  now = Date.now()
): ProjectDocumentsBlock | { refused: string } {
  const doc = block.set.documents.find((d) => d.id === documentId)
  if (!doc || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
    return { refused: 'missing-document' }
  }
  const snaps = listVersionSnapshots(block, documentId)
  const snap = snaps.find((s) => s.version === version)
  if (!snap) return { refused: 'missing-version' }
  // Capture current tip before overwrite so it remains restorable / pin-able.
  const withTip = captureCurrentVersion(block, documentId, now)
  if ('refused' in withTip) return withTip
  const tipDoc = withTip.set.documents.find((d) => d.id === documentId)!
  const body =
    tipDoc.kind === 'script-document' || snap.body.format === 'script'
      ? cleanScriptBody(snap.body)
      : cleanTextBody(snap.body)
  const contentHash = bodyFingerprint(body)
  const nextVersion = tipDoc.version + 1
  const availableVersions = uniqueVersions([
    ...(tipDoc.availableVersions ?? [tipDoc.version]),
    tipDoc.version,
    nextVersion,
    ...listVersionSnapshots(withTip, documentId).map((s) => s.version),
    version
  ])
  const nextSnaps = listVersionSnapshots(withTip, documentId)
  const restoredSnap: DocumentVersionSnapshot = { version: nextVersion, savedAt: now, body, contentHash }
  const merged = [...nextSnaps.filter((s) => s.version !== nextVersion), restoredSnap]
  return withHistory(
    {
      ...withTip,
      bodies: { ...withTip.bodies, [documentId]: body },
      set: {
        ...withTip.set,
        documents: withTip.set.documents.map((d) =>
          d.id === documentId ? { ...d, version: nextVersion, availableVersions, contentHash } : d
        )
      }
    },
    documentId,
    merged
  )
}

/** True when a pinned version number still has a snapshot or is the live tip. */
export function pinnedVersionAvailable(block: ProjectDocumentsBlock, documentId: string, pinnedVersion: number): boolean {
  const doc = block.set.documents.find((d) => d.id === documentId)
  if (!doc) return false
  const have = doc.availableVersions ?? [doc.version]
  if (!have.includes(pinnedVersion)) return false
  if (doc.version === pinnedVersion) return true
  return listVersionSnapshots(block, documentId).some((s) => s.version === pinnedVersion)
}
