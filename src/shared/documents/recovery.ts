/**
 * Document autosave drafts + crash recovery (DOC-workspace). Drafts live inside the project
 * documents block so protected projects keep them encrypted with the rest of the file.
 * Cleared on a clean save. Mirrors project session recovery ideas without a second store.
 */
import { bodyFingerprint, type DocumentRecoveryDraft, type ProjectDocumentsBlock } from './projectDocuments'
import { cleanTextBody, type TextDocumentBody } from './textDocument'

/** True when a draft is newer than the saved body fingerprint. */
export function draftIsNewer(draft: DocumentRecoveryDraft, saved: TextDocumentBody | undefined): boolean {
  if (!saved) return true
  return draft.baseHash === bodyFingerprint(saved) && bodyFingerprint(draft.body) !== draft.baseHash
}

/** Upsert a recovery draft for the active document (call from autosave debounce). */
export function upsertRecoveryDraft(
  block: ProjectDocumentsBlock,
  documentId: string,
  body: TextDocumentBody,
  now = Date.now()
): ProjectDocumentsBlock {
  const saved = block.bodies[documentId]
  if (!saved) return block
  const baseHash = bodyFingerprint(saved)
  const draftBody = cleanTextBody(body)
  if (bodyFingerprint(draftBody) === baseHash) {
    return clearRecoveryDraft(block, documentId)
  }
  const draft: DocumentRecoveryDraft = { documentId, body: draftBody, savedAt: now, baseHash }
  const others = (block.recoveryDrafts ?? []).filter((d) => d.documentId !== documentId)
  return { ...block, recoveryDrafts: [...others, draft] }
}

export function clearRecoveryDraft(block: ProjectDocumentsBlock, documentId?: string): ProjectDocumentsBlock {
  if (!block.recoveryDrafts?.length) return block
  if (!documentId) {
    const { recoveryDrafts: _r, ...rest } = block
    return rest
  }
  const recoveryDrafts = block.recoveryDrafts.filter((d) => d.documentId !== documentId)
  if (!recoveryDrafts.length) {
    const { recoveryDrafts: _r, ...rest } = block
    return rest
  }
  return { ...block, recoveryDrafts }
}

export interface RecoverOffer {
  documentId: string
  draft: DocumentRecoveryDraft
  savedName: string
}

/** Drafts that still apply after reopen (same base hash as saved body). */
export function recoveryOffers(block: ProjectDocumentsBlock): RecoverOffer[] {
  const out: RecoverOffer[] = []
  for (const draft of block.recoveryDrafts ?? []) {
    const doc = block.set.documents.find((d) => d.id === draft.documentId)
    const saved = block.bodies[draft.documentId]
    if (!doc || !draftIsNewer(draft, saved)) continue
    out.push({ documentId: draft.documentId, draft, savedName: doc.name })
  }
  return out
}

/** Apply a draft onto the saved body (user chose Recover). Clears that draft. */
export function applyRecoveryDraft(block: ProjectDocumentsBlock, documentId: string): ProjectDocumentsBlock | { refused: string } {
  const draft = (block.recoveryDrafts ?? []).find((d) => d.documentId === documentId)
  const saved = block.bodies[documentId]
  if (!draft || !saved) return { refused: 'missing-draft' }
  if (!draftIsNewer(draft, saved)) return { refused: 'draft-stale' }
  const body = cleanTextBody(draft.body)
  const fp = bodyFingerprint(body)
  const next: ProjectDocumentsBlock = {
    ...block,
    bodies: { ...block.bodies, [documentId]: body },
    set: {
      ...block.set,
      documents: block.set.documents.map((d) =>
        d.id === documentId ? { ...d, contentHash: fp, version: d.version + 1 } : d
      )
    }
  }
  return clearRecoveryDraft(next, documentId)
}

/** Discard a draft without applying it. */
export function discardRecoveryDraft(block: ProjectDocumentsBlock, documentId: string): ProjectDocumentsBlock {
  return clearRecoveryDraft(block, documentId)
}
