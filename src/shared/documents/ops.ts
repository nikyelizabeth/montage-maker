/**
 * Document workspace operations (DOC-workspace + DOC-script-math-maps). Pure apply/undo pairs for
 * the shared command/ops authority — no editor-private persistence. Callers push the named undo
 * label through project history.
 */
import {
  addBoardLink,
  addCard,
  moveCard,
  removeBoardLink,
  removeCard,
  type Board,
  type BoardCard,
  type BoardLink
} from './board'
import { cleanMathBody, mathFingerprint, type MathDocumentBody } from './mathDocument'
import {
  bodyFingerprint,
  boardFingerprint,
  createMathDocumentRecord,
  createMindMapRecord,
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
  | { type: 'documents.setText'; id: string; text: string; format?: TextFormat }
  | { type: 'documents.setMath'; id: string; latex: string; displayMode?: boolean }
  | { type: 'documents.rename'; id: string; name: string }
  | { type: 'documents.delete'; id: string }
  | { type: 'documents.replace'; id: string; query: string; replacement: string }
  | { type: 'documents.mindMap.addCard'; id: string; card: BoardCard }
  | { type: 'documents.mindMap.moveCard'; id: string; cardId: string; x: number; y: number; w?: number; h?: number }
  | { type: 'documents.mindMap.removeCard'; id: string; cardId: string }
  | { type: 'documents.mindMap.addLink'; id: string; link: BoardLink }
  | { type: 'documents.mindMap.removeLink'; id: string; linkId: string }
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

export function applyDocumentOp(block: ProjectDocumentsBlock, op: DocumentOp): DocumentOpResult | { refused: string } {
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
      const { [op.id]: _removed, ...restBodies } = block.bodies
      const restBoards = { ...(block.boards ?? {}) }
      delete restBoards[op.id]
      const restMath = { ...(block.mathBodies ?? {}) }
      delete restMath[op.id]
      const restHistory = { ...(block.versionHistory ?? {}) }
      delete restHistory[op.id]
      const next: ProjectDocumentsBlock = {
        ...block,
        set: { ...block.set, documents: block.set.documents.filter((d) => d.id !== op.id) },
        bodies: restBodies,
        boards: Object.keys(restBoards).length ? restBoards : undefined,
        mathBodies: Object.keys(restMath).length ? restMath : undefined,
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
