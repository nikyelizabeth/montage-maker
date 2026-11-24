/**
 * Documents workspace edits (DOC-workspace + DOC-script-math-maps + DOC-pdf). All mutations go
 * through `store.edit` + `applyDocumentOp` so undo/redo stays in project history — no editor-private
 * persistence.
 */
import { emptyStoryboard, type BoardCard, type BoardLink } from '../../../shared/documents/board'
import { applyDocumentOp, type DocumentOp } from '../../../shared/documents/ops'
import { createBlankPdfBody } from '../../../shared/documents/pdfBake'
import type { PdfAnnotation, PdfDocumentBody, PdfVisualSignature } from '../../../shared/documents/pdfDocument'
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
import { planMarkerSyncCommand } from '../../../shared/documents/chords'
import { readMusic } from '../../../shared/music/model'
import * as store from './project'
import { musicCommand } from './musicEdits'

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

/** A storyboard board: same `mind-map` document kind, `layout: 'storyboard'` (ordered shot strip). Returns '' on refusal. */
export function newStoryboardDocument(name?: string): string {
  const id = `map-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const profileId = legacyMeta().profileId
  const isProtected = store.getState().protection !== null
  const r = runDocumentOp({
    type: 'documents.createMindMap',
    id,
    name: name ?? 'Untitled storyboard',
    profileId,
    protected: isProtected,
    board: emptyStoryboard(id, profileId, isProtected)
  })
  if ('refused' in r) return ''
  return id
}

export function reorderMindMapCards(id: string, order: string[]): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.mindMap.reorder', id, order })
}

export function retitleMindMapCard(id: string, cardId: string, title: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.mindMap.retitleCard', id, cardId, title })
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

/** Create a blank one-page PDF (async pdf-lib). Returns '' on refusal. */
export async function newPdfDocument(name?: string): Promise<string> {
  const id = `pdf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const pdf = await createBlankPdfBody({ name: name ?? 'Untitled.pdf' })
  const r = runDocumentOp({
    type: 'documents.createPdf',
    id,
    name: name ?? 'Untitled.pdf',
    profileId: legacyMeta().profileId,
    protected: store.getState().protection !== null,
    pdf
  })
  if ('refused' in r) return ''
  return id
}

export function setPdfBody(id: string, pdf: PdfDocumentBody): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.setPdf', id, pdf })
}

export function addPdfAnnotation(id: string, annotation: PdfAnnotation): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.pdfAddAnnotation', id, annotation })
}

export function setPdfFormValue(id: string, name: string, value: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.pdfSetFormValue', id, name, value })
}

export function addPdfVisualSignature(
  id: string,
  signature: PdfVisualSignature
): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.pdfAddSignature', id, signature })
}

export function setDocumentText(id: string, text: string, format?: TextFormat): void {
  void runDocumentOp({ type: 'documents.setText', id, text, format })
}

/**
 * Same text op as `setDocumentText`, but its own undo step under `label` (never merged with typing), e.g. the Notes panel's
 * "Insert current time" (NOTES-lyrics-follow). The label is fixed UI text, never document text.
 */
export function setDocumentTextStep(id: string, text: string, format: TextFormat | undefined, label: string): boolean {
  const r = applyDocumentOp(documentsOf(), { type: 'documents.setText', id, text, format })
  if ('refused' in r) return false
  writeBlock(label, r.block)
  return true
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

export function saveDocumentVersionTip(id: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.saveVersion', id })
}

export function restoreDocumentVersionTip(id: string, version: number): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.restoreVersion', id, version })
}

export function toggleDocumentTask(id: string, taskIndex: number): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.toggleTask', id, taskIndex })
}

export function insertDocumentTask(id: string, title: string, atOffset?: number): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.insertTask', id, title, atOffset })
}

export function syncDocumentWikiLinks(id: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.syncWikiLinks', id })
}

export function syncDocumentChordLinks(id: string, arrangementTarget?: string): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.syncChordLinks', id, arrangementTarget })
}

export function insertDocumentSectionLink(
  id: string,
  ms: number,
  name: string,
  atOffset?: number
): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.insertSectionLink', id, ms, name, atOffset })
}

export function insertDocumentChordLink(
  id: string,
  ms: number,
  label: string,
  atOffset?: number
): { ok: true } | { refused: string } {
  return runDocumentOp({ type: 'documents.insertChordLink', id, ms, label, atOffset })
}

/**
 * Apply planned marker sync from document tokens onto Project.music (edit/undo path only).
 * Uses existing musicCommand — never touches the RT audio thread or Documents IPC from audio.
 */
export function syncDocumentMarkersFromChords(id: string): { ok: true } | { refused: string } {
  const block = documentsOf()
  const body = block.bodies[id]
  if (!body) return { refused: 'missing-document' }
  const music = store.getState().project.music
  const read = readMusic(music)
  if (read.status !== 'ok') return { refused: 'no-music' }
  const plan = planMarkerSyncCommand(read.section, body.text, id)
  if ('refused' in plan) return plan
  const refused = musicCommand(plan)
  return refused ? { refused } : { ok: true }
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
    newPdf: newPdfDocument,
    setText: setDocumentText,
    setMath: setMathLatex,
    setPdf: setPdfBody,
    addPdfAnnotation,
    addPdfSignature: addPdfVisualSignature,
    setPdfFormValue,
    addMindMapCard,
    addMindMapLink,
    /** DOC-timing-outline harness: last successful jump target in ms. */
    lastJumpMs: () => (window as unknown as { __mmDocumentsLastJumpMs?: number }).__mmDocumentsLastJumpMs,
    timing: (action: 'toggleOutline' | 'toggleLyrics' | 'jumpTimecode' | 'insertTimecode') => {
      window.dispatchEvent(new CustomEvent('mm-documents-timing', { detail: action }))
    },
    saveVersion: saveDocumentVersionTip,
    restoreVersion: restoreDocumentVersionTip,
    toggleTask: toggleDocumentTask,
    insertTask: insertDocumentTask,
    syncWikiLinks: syncDocumentWikiLinks,
    graph: (action: 'toggleBacklinks' | 'toggleTasks' | 'toggleVersions' | 'saveVersion' | 'insertTask') => {
      window.dispatchEvent(new CustomEvent('mm-documents-graph', { detail: action }))
    },
    syncChordLinks: syncDocumentChordLinks,
    insertSectionLink: insertDocumentSectionLink,
    insertChordLink: insertDocumentChordLink,
    syncMarkers: syncDocumentMarkersFromChords,
    chord: (action: 'toggleChordTrack' | 'insertSection' | 'insertChord' | 'syncMarkers') => {
      window.dispatchEvent(new CustomEvent('mm-documents-chord', { detail: action }))
    }
  }
}
