/**
 * Document workspace operations (DOC-workspace + DOC-script-math-maps + DOC-pdf). Pure apply/undo
 * pairs for the shared command/ops authority — no editor-private persistence. Callers push the
 * named undo label through project history. PDF bake (pdf-lib) is async and applied by the
 * renderer before `documents.setPdf`; ops themselves stay sync.
 */
import {
  addBoardLink,
  addCard,
  moveCard,
  removeBoardLink,
  removeCard,
  reorderCards,
  retitleCard,
  type Board,
  type BoardCard,
  type BoardLink
} from './board'
import { cleanMathBody, mathFingerprint, type MathDocumentBody } from './mathDocument'
import {
  cleanPdfBody,
  pdfFingerprint,
  type PdfAnnotation,
  type PdfDocumentBody,
  type PdfFormFieldValue,
  type PdfVisualSignature
} from './pdfDocument'
import {
  bodyFingerprint,
  boardFingerprint,
  createMathDocumentRecord,
  createMindMapRecord,
  createPdfDocumentRecord,
  createTextDocumentRecord,
  defaultMindMapBoard,
  type ProjectDocumentsBlock
} from './projectDocuments'
import {
  insertChordLinkInText,
  insertSectionLinkInText,
  syncChordArrangementLinks
} from './chords'
import { syncWikiLinks, toggleTaskInText, insertTaskInText } from './graph'
import { cleanScriptBody } from './scriptDocument'
import { cleanTextBody, replaceInText, type TextDocumentBody, type TextFormat } from './textDocument'
import { restoreDocumentVersion, saveDocumentVersion } from './versions'

export type DocumentOp =
  | {
      type: 'documents.create'
      id: string
      name: string
      format: TextFormat
      profileId: string
      protected?: boolean
      /** Optional body text (used when undoing delete so recovery restores content). */
      initialText?: string
    }
  | {
      type: 'documents.createMindMap'
      id: string
      name: string
      profileId: string
      protected?: boolean
      /** Optional board snapshot (undo of delete). */
      board?: Board
    }
  | {
      type: 'documents.createMath'
      id: string
      name: string
      profileId: string
      protected?: boolean
      latex?: string
      displayMode?: boolean
    }
  | {
      type: 'documents.createPdf'
      id: string
      name: string
      profileId: string
      protected?: boolean
      /** Initial PDF body (blank or imported). Required so create is sync. */
      pdf: PdfDocumentBody
    }
  | { type: 'documents.setText'; id: string; text: string; format?: TextFormat }
  | { type: 'documents.setMath'; id: string; latex: string; displayMode?: boolean }
  | { type: 'documents.setPdf'; id: string; pdf: PdfDocumentBody }
  | {
      type: 'documents.pdfAddAnnotation'
      id: string
      annotation: PdfAnnotation
    }
  | {
      type: 'documents.pdfSetFormValue'
      id: string
      name: string
      value: string
    }
  | {
      type: 'documents.pdfAddSignature'
      id: string
      signature: PdfVisualSignature
    }
  | { type: 'documents.rename'; id: string; name: string }
  | { type: 'documents.delete'; id: string }
  | { type: 'documents.replace'; id: string; query: string; replacement: string }
  | { type: 'documents.mindMap.addCard'; id: string; card: BoardCard }
  | { type: 'documents.mindMap.moveCard'; id: string; cardId: string; x: number; y: number; w?: number; h?: number }
  | { type: 'documents.mindMap.removeCard'; id: string; cardId: string }
  | { type: 'documents.mindMap.addLink'; id: string; link: BoardLink }
  | { type: 'documents.mindMap.removeLink'; id: string; linkId: string }
  | { type: 'documents.mindMap.reorder'; id: string; order: string[] }
  | { type: 'documents.mindMap.retitleCard'; id: string; cardId: string; title: string }
  | { type: 'documents.saveVersion'; id: string; at?: number }
  | { type: 'documents.restoreVersion'; id: string; version: number; at?: number }
  | { type: 'documents.syncWikiLinks'; id: string }
  | { type: 'documents.toggleTask'; id: string; taskIndex: number }
  | { type: 'documents.insertTask'; id: string; title: string; atOffset?: number }
  /** SA4 link from this text/script doc to a music-arrangement document (DOC-chord). */
  | { type: 'documents.syncChordLinks'; id: string; arrangementTarget?: string }
  | { type: 'documents.insertSectionLink'; id: string; ms: number; name: string; atOffset?: number }
  | { type: 'documents.insertChordLink'; id: string; ms: number; label: string; atOffset?: number }

export interface DocumentOpResult {
  block: ProjectDocumentsBlock
  /** Short label for project undo (Ctrl+Z). */
  undoLabel: string
  /** Inverse op for redo stacks that store ops. */
  undo: DocumentOp | null
}

type OpOf<T extends DocumentOp['type']> = Extract<DocumentOp, { type: T }>
type OpOutcome = DocumentOpResult | { refused: string }
type CreateOp = OpOf<'documents.create' | 'documents.createMindMap' | 'documents.createMath' | 'documents.createPdf'>
type EditOp = OpOf<'documents.setText' | 'documents.setMath'>
type LifecycleOp = OpOf<'documents.rename' | 'documents.delete' | 'documents.replace'>
type MindMapOp = OpOf<
  | 'documents.mindMap.addCard'
  | 'documents.mindMap.moveCard'
  | 'documents.mindMap.removeCard'
  | 'documents.mindMap.addLink'
  | 'documents.mindMap.removeLink'
  | 'documents.mindMap.reorder'
  | 'documents.mindMap.retitleCard'
>
type LinkOp = OpOf<
  | 'documents.saveVersion'
  | 'documents.restoreVersion'
  | 'documents.syncWikiLinks'
  | 'documents.toggleTask'
  | 'documents.insertTask'
>
type ChordOp = OpOf<'documents.syncChordLinks' | 'documents.insertSectionLink' | 'documents.insertChordLink'>
type PdfEditOp = OpOf<'documents.setPdf' | 'documents.pdfAddAnnotation' | 'documents.pdfSetFormValue' | 'documents.pdfAddSignature'>

/** Dispatcher only: each group handler below owns its own switch (keeps complexity per function low). */
export function applyDocumentOp(block: ProjectDocumentsBlock, op: DocumentOp): OpOutcome {
  switch (op.type) {
    case 'documents.create':
    case 'documents.createMindMap':
    case 'documents.createMath':
    case 'documents.createPdf':
      return applyCreateOp(block, op)
    case 'documents.setText':
    case 'documents.setMath':
      return applyEditOp(block, op)
    case 'documents.setPdf':
    case 'documents.pdfAddAnnotation':
    case 'documents.pdfSetFormValue':
    case 'documents.pdfAddSignature':
      return applyPdfEditOp(block, op)
    case 'documents.rename':
    case 'documents.delete':
    case 'documents.replace':
      return applyLifecycleOp(block, op)
    case 'documents.mindMap.addCard':
    case 'documents.mindMap.moveCard':
    case 'documents.mindMap.removeCard':
    case 'documents.mindMap.addLink':
    case 'documents.mindMap.removeLink':
    case 'documents.mindMap.reorder':
    case 'documents.mindMap.retitleCard':
      return applyMindMapOp(block, op)
    case 'documents.saveVersion':
    case 'documents.restoreVersion':
    case 'documents.syncWikiLinks':
    case 'documents.toggleTask':
    case 'documents.insertTask':
      return applyLinkOp(block, op)
    case 'documents.syncChordLinks':
    case 'documents.insertSectionLink':
    case 'documents.insertChordLink':
      return applyChordOp(block, op)
    default:
      return { refused: 'unknown-op' }
  }
}

function applyCreateOp(block: ProjectDocumentsBlock, op: CreateOp): OpOutcome {
  switch (op.type) {
    case 'documents.create': {
      if (block.set.documents.some((d) => d.id === op.id)) return { refused: 'duplicate-id' }
      const isScript = op.format === 'script'
      const body = isScript
        ? cleanScriptBody({ format: 'script', text: op.initialText ?? '' })
        : cleanTextBody({ format: op.format, text: op.initialText ?? '' })
      const rec = createTextDocumentRecord({
        id: op.id,
        name: op.name.trim() || (isScript ? 'Untitled script' : 'Untitled'),
        profileId: op.profileId,
        contentHash: bodyFingerprint(body),
        protected: op.protected,
        kind: isScript ? 'script-document' : 'text-document'
      })
      const next: ProjectDocumentsBlock = {
        ...block,
        set: { ...block.set, documents: [...block.set.documents, rec] },
        bodies: { ...block.bodies, [op.id]: body }
      }
      return { block: next, undoLabel: `New document “${rec.name}”`, undo: { type: 'documents.delete', id: op.id } }
    }
    case 'documents.createMindMap': {
      if (block.set.documents.some((d) => d.id === op.id)) return { refused: 'duplicate-id' }
      const board = op.board
        ? { ...op.board, id: op.id, profileId: op.profileId, protected: op.protected || undefined }
        : defaultMindMapBoard(op.id, op.profileId, !!op.protected)
      const rec = createMindMapRecord({
        id: op.id,
        name: op.name.trim() || 'Untitled mind map',
        profileId: op.profileId,
        contentHash: boardFingerprint(board),
        protected: op.protected
      })
      const next: ProjectDocumentsBlock = {
        ...block,
        set: { ...block.set, documents: [...block.set.documents, rec] },
        boards: { ...(block.boards ?? {}), [op.id]: board }
      }
      return { block: next, undoLabel: `New mind map “${rec.name}”`, undo: { type: 'documents.delete', id: op.id } }
    }
    case 'documents.createMath': {
      if (block.set.documents.some((d) => d.id === op.id)) return { refused: 'duplicate-id' }
      const math = cleanMathBody({ latex: op.latex ?? '', displayMode: op.displayMode })
      const rec = createMathDocumentRecord({
        id: op.id,
        name: op.name.trim() || 'Untitled equation',
        profileId: op.profileId,
        contentHash: mathFingerprint(math),
        protected: op.protected
      })
      const next: ProjectDocumentsBlock = {
        ...block,
        set: { ...block.set, documents: [...block.set.documents, rec] },
        mathBodies: { ...(block.mathBodies ?? {}), [op.id]: math }
      }
      return { block: next, undoLabel: `New math document “${rec.name}”`, undo: { type: 'documents.delete', id: op.id } }
    }
    case 'documents.createPdf': {
      if (block.set.documents.some((d) => d.id === op.id)) return { refused: 'duplicate-id' }
      const pdf = cleanPdfBody(op.pdf)
      if (!pdf.originalBase64 && !pdf.workingBase64) return { refused: 'pdf-empty' }
      const rec = createPdfDocumentRecord({
        id: op.id,
        name: op.name.trim() || pdf.sourceName || 'Untitled.pdf',
        profileId: op.profileId,
        contentHash: pdfFingerprint(pdf),
        protected: op.protected
      })
      const next: ProjectDocumentsBlock = {
        ...block,
        set: { ...block.set, documents: [...block.set.documents, rec] },
        pdfBodies: { ...(block.pdfBodies ?? {}), [op.id]: pdf }
      }
      return { block: next, undoLabel: `New PDF “${rec.name}”`, undo: { type: 'documents.delete', id: op.id } }
    }
    default:
      return { refused: 'unknown-op' }
  }
}

function applyEditOp(block: ProjectDocumentsBlock, op: EditOp): OpOutcome {
  switch (op.type) {
    case 'documents.setText': {
      const prev = block.bodies[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
        return { refused: 'missing-document' }
      }
      const format = op.format ?? prev.format
      const body =
        doc.kind === 'script-document' || format === 'script'
          ? cleanScriptBody({ format: 'script', text: op.text, attachments: prev.attachments })
          : cleanTextBody({ format, text: op.text, attachments: prev.attachments })
      const next = withBody(block, op.id, body)
      const synced = syncWikiLinks(next, op.id)
      return {
        block: synced.block,
        undoLabel: 'Edit document',
        undo: { type: 'documents.setText', id: op.id, text: prev.text, format: prev.format }
      }
    }
    case 'documents.setMath': {
      const prev = (block.mathBodies ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || doc.kind !== 'math-document') return { refused: 'missing-document' }
      const math = cleanMathBody({
        latex: op.latex,
        displayMode: op.displayMode ?? prev.displayMode
      })
      const next = withMath(block, op.id, math)
      return {
        block: next,
        undoLabel: 'Edit equation',
        undo: { type: 'documents.setMath', id: op.id, latex: prev.latex, displayMode: prev.displayMode }
      }
    }
    default:
      return { refused: 'unknown-op' }
  }
}

function applyPdfEditOp(block: ProjectDocumentsBlock, op: PdfEditOp): OpOutcome {
  switch (op.type) {
    case 'documents.setPdf': {
      const prev = (block.pdfBodies ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || doc.kind !== 'pdf-document') return { refused: 'missing-document' }
      const pdf = cleanPdfBody(op.pdf)
      // Preserve original bytes unless the caller explicitly keeps them (never silently wipe).
      const merged = cleanPdfBody({
        ...pdf,
        originalBase64: pdf.originalBase64 || prev.originalBase64
      })
      const next = withPdf(block, op.id, merged)
      return {
        block: next,
        undoLabel: 'Edit PDF',
        undo: { type: 'documents.setPdf', id: op.id, pdf: prev }
      }
    }
    case 'documents.pdfAddAnnotation': {
      const prev = (block.pdfBodies ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || doc.kind !== 'pdf-document') return { refused: 'missing-document' }
      if (prev.annotations.some((a) => a.id === op.annotation.id)) return { refused: 'duplicate-annotation' }
      const pdf = cleanPdfBody({ ...prev, annotations: [...prev.annotations, op.annotation] })
      if (!pdf.annotations.some((a) => a.id === op.annotation.id)) return { refused: 'invalid-annotation' }
      return {
        block: withPdf(block, op.id, pdf),
        undoLabel: 'Annotate PDF',
        undo: { type: 'documents.setPdf', id: op.id, pdf: prev }
      }
    }
    case 'documents.pdfSetFormValue': {
      const prev = (block.pdfBodies ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || doc.kind !== 'pdf-document') return { refused: 'missing-document' }
      if (!prev.formFillAvailable) return { refused: 'form-fill-unavailable' }
      const idx = prev.formValues.findIndex((f) => f.name === op.name)
      if (idx < 0) return { refused: 'unknown-form-field' }
      const formValues: PdfFormFieldValue[] = prev.formValues.map((f, i) =>
        i === idx ? { name: f.name, value: op.value.slice(0, 4000) } : f
      )
      const pdf = cleanPdfBody({ ...prev, formValues })
      return {
        block: withPdf(block, op.id, pdf),
        undoLabel: 'Fill PDF form field',
        undo: { type: 'documents.setPdf', id: op.id, pdf: prev }
      }
    }
    case 'documents.pdfAddSignature': {
      const prev = (block.pdfBodies ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || doc.kind !== 'pdf-document') return { refused: 'missing-document' }
      if (prev.signatures.some((s) => s.id === op.signature.id)) return { refused: 'duplicate-signature' }
      const pdf = cleanPdfBody({ ...prev, signatures: [...prev.signatures, op.signature] })
      if (!pdf.signatures.some((s) => s.id === op.signature.id)) return { refused: 'invalid-signature' }
      return {
        block: withPdf(block, op.id, pdf),
        undoLabel: 'Add visual signature stamp',
        undo: { type: 'documents.setPdf', id: op.id, pdf: prev }
      }
    }
    default:
      return { refused: 'unknown-op' }
  }
}

function applyLifecycleOp(block: ProjectDocumentsBlock, op: LifecycleOp): OpOutcome {
  switch (op.type) {
    case 'documents.rename': {
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!doc) return { refused: 'missing-document' }
      const name = op.name.trim() || doc.name
      const next: ProjectDocumentsBlock = {
        ...block,
        set: {
          ...block.set,
          documents: block.set.documents.map((d) => (d.id === op.id ? { ...d, name } : d))
        }
      }
      return { block: next, undoLabel: `Rename document`, undo: { type: 'documents.rename', id: op.id, name: doc.name } }
    }
    case 'documents.delete': {
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!doc) return { refused: 'missing-document' }
      const prevBody = block.bodies[op.id]
      const prevBoard = (block.boards ?? {})[op.id]
      const prevMath = (block.mathBodies ?? {})[op.id]
      const prevPdf = (block.pdfBodies ?? {})[op.id]
      const { [op.id]: _removed, ...restBodies } = block.bodies
      const restBoards = { ...(block.boards ?? {}) }
      delete restBoards[op.id]
      const restMath = { ...(block.mathBodies ?? {}) }
      delete restMath[op.id]
      const restPdf = { ...(block.pdfBodies ?? {}) }
      delete restPdf[op.id]
      const restHistory = { ...(block.versionHistory ?? {}) }
      delete restHistory[op.id]
      const next: ProjectDocumentsBlock = {
        ...block,
        set: { ...block.set, documents: block.set.documents.filter((d) => d.id !== op.id) },
        bodies: restBodies,
        boards: Object.keys(restBoards).length ? restBoards : undefined,
        mathBodies: Object.keys(restMath).length ? restMath : undefined,
        pdfBodies: Object.keys(restPdf).length ? restPdf : undefined,
        recoveryDrafts: (block.recoveryDrafts ?? []).filter((d) => d.documentId !== op.id),
        versionHistory: Object.keys(restHistory).length ? restHistory : undefined
      }
      if ((doc.kind === 'text-document' || doc.kind === 'script-document') && prevBody) {
        return {
          block: next,
          undoLabel: `Delete document “${doc.name}”`,
          undo: {
            type: 'documents.create',
            id: doc.id,
            name: doc.name,
            format: prevBody.format,
            profileId: doc.profileId,
            protected: doc.protected,
            initialText: prevBody.text
          }
        }
      }
      if (doc.kind === 'mind-map' && prevBoard) {
        return {
          block: next,
          undoLabel: `Delete mind map “${doc.name}”`,
          undo: {
            type: 'documents.createMindMap',
            id: doc.id,
            name: doc.name,
            profileId: doc.profileId,
            protected: doc.protected,
            board: prevBoard
          }
        }
      }
      if (doc.kind === 'math-document' && prevMath) {
        return {
          block: next,
          undoLabel: `Delete math document “${doc.name}”`,
          undo: {
            type: 'documents.createMath',
            id: doc.id,
            name: doc.name,
            profileId: doc.profileId,
            protected: doc.protected,
            latex: prevMath.latex,
            displayMode: prevMath.displayMode
          }
        }
      }
      if (doc.kind === 'pdf-document' && prevPdf) {
        return {
          block: next,
          undoLabel: `Delete PDF “${doc.name}”`,
          undo: {
            type: 'documents.createPdf',
            id: doc.id,
            name: doc.name,
            profileId: doc.profileId,
            protected: doc.protected,
            pdf: prevPdf
          }
        }
      }
      void prevBoard
      return { block: next, undoLabel: `Delete document “${doc.name}”`, undo: null }
    }
    case 'documents.replace': {
      const prev = block.bodies[op.id]
      if (!prev) return { refused: 'missing-document' }
      const { text, count } = replaceInText(prev.text, op.query, op.replacement)
      if (!count) return { refused: 'no-matches' }
      const body: TextDocumentBody =
        prev.format === 'script' ? cleanScriptBody({ ...prev, text }) : { ...prev, text }
      const next = withBody(block, op.id, body)
      return {
        block: next,
        undoLabel: `Replace in document (${count})`,
        undo: { type: 'documents.setText', id: op.id, text: prev.text, format: prev.format }
      }
    }
    default:
      return { refused: 'unknown-op' }
  }
}

function applyMindMapOp(block: ProjectDocumentsBlock, op: MindMapOp): OpOutcome {
  switch (op.type) {
    case 'documents.mindMap.addCard': {
      const board = (block.boards ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!board || !doc || doc.kind !== 'mind-map') return { refused: 'missing-document' }
      const r = addCard(board, op.card)
      if ('refused' in r) return r
      return {
        block: withBoard(block, op.id, r.board),
        undoLabel: 'Add mind-map node',
        undo: { type: 'documents.mindMap.removeCard', id: op.id, cardId: op.card.id }
      }
    }
    case 'documents.mindMap.moveCard': {
      const board = (block.boards ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!board || !doc || doc.kind !== 'mind-map') return { refused: 'missing-document' }
      const prev = board.cards.find((c) => c.id === op.cardId)
      if (!prev) return { refused: 'missing-card' }
      const r = moveCard(board, op.cardId, { x: op.x, y: op.y, w: op.w, h: op.h })
      if ('refused' in r) return r
      return {
        block: withBoard(block, op.id, r.board),
        undoLabel: 'Move mind-map node',
        undo: {
          type: 'documents.mindMap.moveCard',
          id: op.id,
          cardId: op.cardId,
          x: prev.x,
          y: prev.y,
          w: prev.w,
          h: prev.h
        }
      }
    }
    case 'documents.mindMap.removeCard': {
      const board = (block.boards ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!board || !doc || doc.kind !== 'mind-map') return { refused: 'missing-document' }
      const prev = board.cards.find((c) => c.id === op.cardId)
      if (!prev) return { refused: 'missing-card' }
      // Linked edges drop with the card (board invariant). Undo restores the card only;
      // full edge restore stays Documents depth if needed.
      const r = removeCard(board, op.cardId)
      if ('refused' in r) return r
      return {
        block: withBoard(block, op.id, r.board),
        undoLabel: 'Remove mind-map node',
        undo: { type: 'documents.mindMap.addCard', id: op.id, card: prev }
      }
    }
    case 'documents.mindMap.addLink': {
      const board = (block.boards ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!board || !doc || doc.kind !== 'mind-map') return { refused: 'missing-document' }
      const r = addBoardLink(board, op.link)
      if ('refused' in r) return r
      return {
        block: withBoard(block, op.id, r.board),
        undoLabel: 'Link mind-map nodes',
        undo: { type: 'documents.mindMap.removeLink', id: op.id, linkId: op.link.id }
      }
    }
    case 'documents.mindMap.removeLink': {
      const board = (block.boards ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!board || !doc || doc.kind !== 'mind-map') return { refused: 'missing-document' }
      const prev = board.links.find((l) => l.id === op.linkId)
      if (!prev) return { refused: 'missing-link' }
      const r = removeBoardLink(board, op.linkId)
      if ('refused' in r) return r
      return {
        block: withBoard(block, op.id, r.board),
        undoLabel: 'Unlink mind-map nodes',
        undo: { type: 'documents.mindMap.addLink', id: op.id, link: prev }
      }
    }
    case 'documents.mindMap.reorder': {
      const board = (block.boards ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!board || !doc || doc.kind !== 'mind-map') return { refused: 'missing-document' }
      const r = reorderCards(board, op.order)
      if ('refused' in r) return r
      return {
        block: withBoard(block, op.id, r.board),
        undoLabel: 'Reorder board cards',
        undo: { type: 'documents.mindMap.reorder', id: op.id, order: [...board.order] }
      }
    }
    case 'documents.mindMap.retitleCard': {
      const board = (block.boards ?? {})[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!board || !doc || doc.kind !== 'mind-map') return { refused: 'missing-document' }
      const prev = board.cards.find((c) => c.id === op.cardId)
      if (!prev) return { refused: 'missing-card' }
      const r = retitleCard(board, op.cardId, op.title)
      if ('refused' in r) return r
      return {
        block: withBoard(block, op.id, r.board),
        undoLabel: 'Rename board card',
        undo: { type: 'documents.mindMap.retitleCard', id: op.id, cardId: op.cardId, title: prev.title ?? '' }
      }
    }
    default:
      return { refused: 'unknown-op' }
  }
}

function applyLinkOp(block: ProjectDocumentsBlock, op: LinkOp): OpOutcome {
  switch (op.type) {
    case 'documents.saveVersion': {
      const prev = block.bodies[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc) return { refused: 'missing-document' }
      const next = saveDocumentVersion(block, op.id, op.at)
      if ('refused' in next) return next
      return {
        block: next,
        undoLabel: 'Save document version',
        // Undo restores prior tip body + version fields via setText + a follow-up is thin; full tip undo uses restore of captured tip.
        undo: { type: 'documents.setText', id: op.id, text: prev.text, format: prev.format }
      }
    }
    case 'documents.restoreVersion': {
      const prev = block.bodies[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc) return { refused: 'missing-document' }
      const next = restoreDocumentVersion(block, op.id, op.version, op.at)
      if ('refused' in next) return next
      return {
        block: next,
        undoLabel: `Restore document version ${op.version}`,
        undo: { type: 'documents.setText', id: op.id, text: prev.text, format: prev.format }
      }
    }
    case 'documents.syncWikiLinks': {
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!doc) return { refused: 'missing-document' }
      const r = syncWikiLinks(block, op.id)
      if (r.refused.includes('missing-document')) return { refused: 'missing-document' }
      // Link-graph sync is derived from text; undo of the text edit is the user-facing reverse.
      return { block: r.block, undoLabel: 'Sync document links', undo: null }
    }
    case 'documents.toggleTask': {
      const prev = block.bodies[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
        return { refused: 'missing-document' }
      }
      const patched = toggleTaskInText(prev.text, op.taskIndex)
      if (typeof patched !== 'string') return patched
      const body =
        doc.kind === 'script-document' || prev.format === 'script'
          ? cleanScriptBody({ format: 'script', text: patched, attachments: prev.attachments })
          : cleanTextBody({ format: prev.format, text: patched, attachments: prev.attachments })
      return {
        block: withBody(block, op.id, body),
        undoLabel: 'Toggle document task',
        undo: { type: 'documents.toggleTask', id: op.id, taskIndex: op.taskIndex }
      }
    }
    case 'documents.insertTask': {
      const prev = block.bodies[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
        return { refused: 'missing-document' }
      }
      const patched = insertTaskInText(prev.text, op.title, op.atOffset)
      const body =
        doc.kind === 'script-document' || prev.format === 'script'
          ? cleanScriptBody({ format: 'script', text: patched, attachments: prev.attachments })
          : cleanTextBody({ format: prev.format, text: patched, attachments: prev.attachments })
      return {
        block: withBody(block, op.id, body),
        undoLabel: 'Insert document task',
        undo: { type: 'documents.setText', id: op.id, text: prev.text, format: prev.format }
      }
    }
    default:
      return { refused: 'unknown-op' }
  }
}

function applyChordOp(block: ProjectDocumentsBlock, op: ChordOp): OpOutcome {
  switch (op.type) {
    case 'documents.syncChordLinks': {
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!doc) return { refused: 'missing-document' }
      const r = syncChordArrangementLinks(block, op.id, op.arrangementTarget)
      if (r.refused.includes('missing-document')) return { refused: 'missing-document' }
      if (r.refused.includes('missing-arrangement')) return { refused: 'missing-arrangement' }
      if (r.refused.some((x) => x.startsWith('cycle:'))) return { refused: 'cycle' }
      return { block: r.block, undoLabel: 'Sync chord arrangement link', undo: null }
    }
    case 'documents.insertSectionLink': {
      const prev = block.bodies[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
        return { refused: 'missing-document' }
      }
      const patched = insertSectionLinkInText(prev.text, op.atOffset ?? prev.text.length, op.ms, op.name)
      const body =
        doc.kind === 'script-document' || prev.format === 'script'
          ? cleanScriptBody({ format: 'script', text: patched, attachments: prev.attachments })
          : cleanTextBody({ format: prev.format, text: patched, attachments: prev.attachments })
      const next = withBody(block, op.id, body)
      const synced = syncWikiLinks(next, op.id)
      return {
        block: synced.block,
        undoLabel: 'Insert section link',
        undo: { type: 'documents.setText', id: op.id, text: prev.text, format: prev.format }
      }
    }
    case 'documents.insertChordLink': {
      const prev = block.bodies[op.id]
      const doc = block.set.documents.find((d) => d.id === op.id)
      if (!prev || !doc || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
        return { refused: 'missing-document' }
      }
      const patched = insertChordLinkInText(prev.text, op.atOffset ?? prev.text.length, op.ms, op.label)
      const body =
        doc.kind === 'script-document' || prev.format === 'script'
          ? cleanScriptBody({ format: 'script', text: patched, attachments: prev.attachments })
          : cleanTextBody({ format: prev.format, text: patched, attachments: prev.attachments })
      const next = withBody(block, op.id, body)
      const synced = syncWikiLinks(next, op.id)
      return {
        block: synced.block,
        undoLabel: 'Insert chord link',
        undo: { type: 'documents.setText', id: op.id, text: prev.text, format: prev.format }
      }
    }
    default:
      return { refused: 'unknown-op' }
  }
}

/** Content edits update the hash only; version tips bump via `documents.saveVersion` / restore (DC-9). */
function withBody(block: ProjectDocumentsBlock, id: string, body: TextDocumentBody): ProjectDocumentsBlock {
  const fp = bodyFingerprint(body)
  return {
    ...block,
    bodies: { ...block.bodies, [id]: body },
    set: {
      ...block.set,
      documents: block.set.documents.map((d) => (d.id === id ? { ...d, contentHash: fp } : d))
    }
  }
}

function withMath(block: ProjectDocumentsBlock, id: string, math: MathDocumentBody): ProjectDocumentsBlock {
  const fp = mathFingerprint(math)
  return {
    ...block,
    mathBodies: { ...(block.mathBodies ?? {}), [id]: math },
    set: {
      ...block.set,
      documents: block.set.documents.map((d) => (d.id === id ? { ...d, contentHash: fp } : d))
    }
  }
}

function withBoard(block: ProjectDocumentsBlock, id: string, board: Board): ProjectDocumentsBlock {
  const fp = boardFingerprint(board)
  return {
    ...block,
    boards: { ...(block.boards ?? {}), [id]: board },
    set: {
      ...block.set,
      documents: block.set.documents.map((d) => (d.id === id ? { ...d, contentHash: fp } : d))
    }
  }
}

function withPdf(block: ProjectDocumentsBlock, id: string, pdf: PdfDocumentBody): ProjectDocumentsBlock {
  const fp = pdfFingerprint(pdf)
  return {
    ...block,
    pdfBodies: { ...(block.pdfBodies ?? {}), [id]: pdf },
    set: {
      ...block.set,
      documents: block.set.documents.map((d) => (d.id === id ? { ...d, contentHash: fp } : d))
    }
  }
}
