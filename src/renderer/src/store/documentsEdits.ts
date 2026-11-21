/**
 * Documents workspace edits (DOC-workspace + DOC-script-math-maps). All mutations go through
 * `store.edit` + `applyDocumentOp` so undo/redo stays in project history — no editor-private persistence.
 */
import type { BoardCard, BoardLink } from '../../../shared/documents/board'
import { applyDocumentOp, type DocumentOp } from '../../../shared/documents/ops'
import {
  clearRecoveryDraft,
  applyRecoveryDraft as applyDraft,
  discardRecoveryDraft,
  upsertRecoveryDraft
} from '../../../shared/documents/recovery'
import {
  DOCUMENTS_FEATURE,
  documentsFeatureUsed,
  emptyProjectDocuments,
  loadProjectDocuments,
  type ProjectDocumentsBlock
} from '../../../shared/documents/projectDocuments'
import type { TextFormat } from '../../../shared/documents/textDocument'
import * as store from './project'

function legacyMeta(): { id: string; name: string; profileId: string } {
  const s = store.getState()
  return {
    id: s.filePath ?? 'project',
    name: s.project.mainSequenceName ?? 'Project',
    profileId: 'default'
  }
}

export function documentsOf(): ProjectDocumentsBlock {
  const raw = store.getState().project.documents
  return loadProjectDocuments(raw, legacyMeta()).block
}

function writeBlock(label: string, next: ProjectDocumentsBlock, coalesce?: string): void {
  store.edit(
    label,
    (d) => {
      if (!documentsFeatureUsed(next) && !(next.recoveryDrafts?.length)) {
        delete d.documents
        if (Array.isArray(d.requires)) {
          d.requires = d.requires.filter((f) => f !== DOCUMENTS_FEATURE)
          if (!d.requires.length) delete d.requires
        }
        return
      }
      d.documents = next
      const req = new Set(d.requires ?? [])
      if (documentsFeatureUsed(next)) req.add(DOCUMENTS_FEATURE)
      else req.delete(DOCUMENTS_FEATURE)
      if (req.size) d.requires = [...req]
      else delete d.requires
    },
    coalesce ? { coalesce } : {}
  )
}

export function runDocumentOp(op: DocumentOp): { ok: true } | { refused: string } {
  const r = applyDocumentOp(documentsOf(), op)
  if ('refused' in r) return r
  writeBlock(r.undoLabel, r.block, op.type === 'documents.setText' ? `documents-text:${op.id}` : undefined)
  return { ok: true }
}

export function newTextDocument(format: TextFormat, name?: string): string {
  const id = `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const defaultName =
    format === 'markdown' ? 'Untitled.md' : format === 'script' ? 'Untitled script' : 'Untitled.txt'
  const r = runDocumentOp({
    type: 'documents.create',
    id,
    name: name ?? defaultName,
    format,
    profileId: legacyMeta().profileId,
    protected: store.getState().protection !== null
  })
  if ('refused' in r) return ''
  return id
}

export function newMindMapDocument(name?: string): string {
  const id = `map-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const r = runDocumentOp({
    type: 'documents.createMindMap',
    id,
    name: name ?? 'Untitled mind map',
    profileId: legacyMeta().profileId,
    protected: store.getState().protection !== null
  })
  if ('refused' in r) return ''
  return id
}

export function newMathDocument(name?: string): string {
  const id = `eq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const r = runDocumentOp({
    type: 'documents.createMath',
    id,
    name: name ?? 'Untitled equation',
    profileId: legacyMeta().profileId,
    protected: store.getState().protection !== null,
    latex: ''
  })
  if ('refused' in r) return ''
  return id
}

export function setDocumentText(id: string, text: string, format?: TextFormat): void {
  void runDocumentOp({ type: 'documents.setText', id, text, format })
}

export function setMathLatex(id: string, latex: string, displayMode?: boolean): void {
  void runDocumentOp({ type: 'documents.setMath', id, latex, displayMode })
}

export function addMindMapCard(id: string, card: BoardCard): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.mindMap.addCard', id, card })
}

export function moveMindMapCard(
  id: string,
  cardId: string,
  pos: { x: number; y: number; w?: number; h?: number }
): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.mindMap.moveCard', id, cardId, ...pos })
}

export function removeMindMapCard(id: string, cardId: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.mindMap.removeCard', id, cardId })
}

export function addMindMapLink(id: string, link: BoardLink): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.mindMap.addLink', id, link })
}

export function removeMindMapLink(id: string, linkId: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.mindMap.removeLink', id, linkId })
}

export function renameDocument(id: string, name: string): void {
  void runDocumentOp({ type: 'documents.rename', id, name })
}

export function deleteDocument(id: string): void {
  void runDocumentOp({ type: 'documents.delete', id })
}

export function replaceInDocument(id: string, query: string, replacement: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.replace', id, query, replacement })
}

/** Plant or refresh a recovery draft (also used by harness). */
export function plantRecoveryDraft(documentId: string, text: string): void {
  const block = documentsOf()
  const body = block.bodies[documentId]
  if (!body) return
  writeBlock('Document draft', upsertRecoveryDraft(block, documentId, { ...body, text }), `documents-draft:${documentId}`)
}

export function recoverDocument(documentId: string): { ok: true } | { refused: string } {
  const r = applyDraft(documentsOf(), documentId)
  if ('refused' in r) return r
  writeBlock('Recover document', r)
  return { ok: true }
}

export function discardDocumentDraft(documentId: string): void {
  writeBlock('Discard document draft', discardRecoveryDraft(documentsOf(), documentId))
}

export function clearAllDocumentDrafts(): void {
  writeBlock('Clear document drafts', clearRecoveryDraft(documentsOf()))
}

export function ensureDocumentsBlock(): ProjectDocumentsBlock {
  const cur = store.getState().project.documents
  if (cur) return documentsOf()
  const empty = emptyProjectDocuments(legacyMeta())
  return empty
}

/** In-app check hook (same pattern as `__mmOps`): plant a recovery draft without UI typing races. */
if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmDocuments?: unknown }).__mmDocuments = {
    of: documentsOf,
    plantDraft: plantRecoveryDraft,
    recover: recoverDocument,
    discardDraft: discardDocumentDraft,
    newText: newTextDocument,
    newMindMap: newMindMapDocument,
    newMath: newMathDocument,
    setText: setDocumentText,
    setMath: setMathLatex,
    addMindMapCard,
    addMindMapLink,
    /** DOC-timing-outline harness: last successful jump target in ms. */
    lastJumpMs: () => (window as unknown as { __mmDocumentsLastJumpMs?: number }).__mmDocumentsLastJumpMs,
    timing: (action: 'toggleOutline' | 'toggleLyrics' | 'jumpTimecode' | 'insertTimecode') => {
      window.dispatchEvent(new CustomEvent('mm-documents-timing', { detail: action }))
    }
  }
}
