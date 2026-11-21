/**
 * Additive project documents block (DOC-workspace + DOC-script-math-maps + DOC-pdf). Optional on
 * Project; stamped into `requires` as DOCUMENTS_FEATURE so older builds open read-only instead of
 * dropping text/script/mind-map/math/pdf documents. Pure load/validate — persistence goes through
 * the existing project save/autosave/recovery path (no editor-private store). Compatible operation
 * bridge ≠ I07/G-DOCS.
 */
import { emptyBoard, loadBoard, validateBoard, type Board } from './board'
import {
  DOCUMENT_KINDS,
  loadDocumentSet,
  validateDocumentSet,
  type DocumentKind,
  type DocumentRecord,
  type DocumentSet,
  type Issue
} from './model'
import { cleanMathBody, mathFingerprint, type MathDocumentBody } from './mathDocument'
import { cleanPdfBody, pdfFingerprint, type PdfDocumentBody } from './pdfDocument'
import { cleanScriptBody } from './scriptDocument'
import { cleanTextBody, type TextDocumentBody, type TextFormat } from './textDocument'

/** Saved tip snapshot for DC-9 version history (lives in the project envelope). */
export interface DocumentVersionSnapshot {
  version: number
  savedAt: number
  body: TextDocumentBody
  contentHash: string
}

/** Feature id stamped into Project.requires when any Documents workspace body is present. */
export const DOCUMENTS_FEATURE = 'documents-workspace'

export const PROJECT_DOCUMENTS_FORMAT = 1 as const

/** Crash-recovery draft kept inside the project envelope (encrypted with the project when protected). */
export interface DocumentRecoveryDraft {
  documentId: string
  body: TextDocumentBody
  savedAt: number
  /** Content hash of the last clean body this draft diverged from. */
  baseHash: string
}

export interface ProjectDocumentsBlock {
  formatVersion: typeof PROJECT_DOCUMENTS_FORMAT
  set: DocumentSet
  /** Text / script bodies keyed by DocumentRecord id. */
  bodies: Record<string, TextDocumentBody>
  /** Mind-map board bodies (kind `mind-map`). */
  boards?: Record<string, Board>
  /** Math / LaTeX bodies (kind `math-document`). */
  mathBodies?: Record<string, MathDocumentBody>
  /** PDF bodies (kind `pdf-document`) — original + working base64 ride project encryption when protected. */
  pdfBodies?: Record<string, PdfDocumentBody>
  /** In-progress drafts cleared on a clean project save. */
  recoveryDrafts?: DocumentRecoveryDraft[]
  /**
   * Per-document version snapshots (DOC-graph-versions / DC-9). Optional additive field —
   * lives in the project envelope (encrypted when protected). Never a shared plaintext cache.
   */
  versionHistory?: Record<string, DocumentVersionSnapshot[]>
}

export type LoadProjectDocumentsResult = {
  block: ProjectDocumentsBlock
  /** True when the project had no documents block (legacy / empty). */
  migrated: boolean
  issues: Issue[]
}

/**
 * Empty additive block. Legacy projects have no `documents` field at all (unchanged on disk).
 * The workspace starts with zero text documents; the SA4 video-timeline shadow is not invented here
 * until a later wiring stage (keeps DOC-workspace from writing a fake timeline into new blocks).
 */
export function emptyProjectDocuments(_legacy?: { id: string; name: string; profileId?: string }): ProjectDocumentsBlock {
  return { formatVersion: PROJECT_DOCUMENTS_FORMAT, set: { formatVersion: 1, documents: [], frozen: [] }, bodies: {} }
}

/** Reads an optional project.documents value. Never throws. Unknown kinds/bodies are reported, not silently dropped. */
export function loadProjectDocuments(
  raw: unknown,
  legacy: { id: string; name: string; profileId?: string }
): LoadProjectDocumentsResult {
  if (!raw || typeof raw !== 'object') {
    return { block: emptyProjectDocuments(legacy), migrated: true, issues: [] }
  }
  const r = raw as Partial<ProjectDocumentsBlock>
  const formatVersion = PROJECT_DOCUMENTS_FORMAT
  // Missing/invalid set → empty set (not an implicit video timeline) so Documents does not invent studio docs.
  const setLoad =
    r.set && typeof r.set === 'object' && Array.isArray((r.set as DocumentSet).documents)
      ? loadDocumentSet(r.set, legacy)
      : { set: emptyProjectDocuments(legacy).set, migrated: true, issues: [] as Issue[] }
  const bodies: Record<string, TextDocumentBody> = {}
  if (r.bodies && typeof r.bodies === 'object') {
    for (const [id, body] of Object.entries(r.bodies)) {
      if (typeof id !== 'string' || !id) continue
      const cleaned = cleanTextBody(body)
      bodies[id] = cleaned.format === 'script' ? cleanScriptBody(cleaned) : cleaned
    }
  }
  const boards: Record<string, Board> = {}
  if (r.boards && typeof r.boards === 'object') {
    for (const [id, rawBoard] of Object.entries(r.boards)) {
      if (typeof id !== 'string' || !id) continue
      const loaded = loadBoard(rawBoard, { profileId: legacy.profileId ?? 'default', unlocked: true })
      if ('board' in loaded) boards[id] = loaded.board
    }
  }
  const mathBodies: Record<string, MathDocumentBody> = {}
  if (r.mathBodies && typeof r.mathBodies === 'object') {
    for (const [id, body] of Object.entries(r.mathBodies)) {
      if (typeof id === 'string' && id) mathBodies[id] = cleanMathBody(body)
    }
  }
  const pdfBodies: Record<string, PdfDocumentBody> = {}
  if (r.pdfBodies && typeof r.pdfBodies === 'object') {
    for (const [id, body] of Object.entries(r.pdfBodies)) {
      if (typeof id === 'string' && id) pdfBodies[id] = cleanPdfBody(body)
    }
  }
  const recoveryDrafts = Array.isArray(r.recoveryDrafts)
    ? r.recoveryDrafts
        .map((d) => cleanDraft(d))
        .filter((d): d is DocumentRecoveryDraft => !!d)
    : undefined
  const versionHistory = cleanVersionHistory(r.versionHistory)
  const block: ProjectDocumentsBlock = {
    formatVersion,
    set: setLoad.set,
    bodies,
    ...(Object.keys(boards).length ? { boards } : {}),
    ...(Object.keys(mathBodies).length ? { mathBodies } : {}),
    ...(Object.keys(pdfBodies).length ? { pdfBodies } : {}),
    ...(recoveryDrafts?.length ? { recoveryDrafts } : {}),
    ...(versionHistory ? { versionHistory } : {})
  }
  const nonempty =
    Object.keys(bodies).length > 0 ||
    Object.keys(boards).length > 0 ||
    Object.keys(mathBodies).length > 0 ||
    Object.keys(pdfBodies).length > 0
  return {
    block,
    migrated: setLoad.migrated && !nonempty,
    issues: [...setLoad.issues, ...validateProjectDocuments(block)]
  }
}

function cleanDraft(raw: unknown): DocumentRecoveryDraft | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Partial<DocumentRecoveryDraft>
  if (typeof d.documentId !== 'string' || !d.documentId) return null
  if (typeof d.savedAt !== 'number' || !Number.isFinite(d.savedAt)) return null
  if (typeof d.baseHash !== 'string') return null
  return { documentId: d.documentId, body: cleanTextBody(d.body), savedAt: d.savedAt, baseHash: d.baseHash }
}

function cleanVersionHistory(raw: unknown): Record<string, DocumentVersionSnapshot[]> | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: Record<string, DocumentVersionSnapshot[]> = {}
  for (const [id, list] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof id !== 'string' || !id || !Array.isArray(list)) continue
    const snaps = list
      .map((s) => {
        if (!s || typeof s !== 'object') return null
        const v = s as Partial<DocumentVersionSnapshot>
        if (typeof v.version !== 'number' || !Number.isFinite(v.version) || v.version < 1) return null
        if (typeof v.savedAt !== 'number' || !Number.isFinite(v.savedAt)) return null
        if (typeof v.contentHash !== 'string') return null
        return {
          version: v.version,
          savedAt: v.savedAt,
          contentHash: v.contentHash,
          body: cleanTextBody(v.body)
        }
      })
      .filter((s): s is DocumentVersionSnapshot => !!s)
    if (snaps.length) out[id] = snaps
  }
  return Object.keys(out).length ? out : undefined
}

const TEXTUAL_KINDS: readonly DocumentKind[] = ['text-document', 'script-document']

/** Documents whose body/board/math/pdf payload is absent from the block. */
function missingBodyIssues(block: ProjectDocumentsBlock): Issue[] {
  const out: Issue[] = []
  for (const d of block.set.documents) {
    if (TEXTUAL_KINDS.includes(d.kind) && !block.bodies[d.id]) {
      out.push({ code: 'missing-body', detail: d.id })
    }
    if (d.kind === 'mind-map' && !(block.boards ?? {})[d.id]) {
      out.push({ code: 'missing-board', detail: d.id })
    }
    if (d.kind === 'math-document' && !(block.mathBodies ?? {})[d.id]) {
      out.push({ code: 'missing-math', detail: d.id })
    }
    if (d.kind === 'pdf-document' && !(block.pdfBodies ?? {})[d.id]) {
      out.push({ code: 'missing-pdf', detail: d.id })
    }
  }
  return out
}

export function validateProjectDocuments(block: ProjectDocumentsBlock): Issue[] {
  const issues = validateDocumentSet(block.set)
  const ids = new Set(block.set.documents.map((d) => d.id))
  for (const id of Object.keys(block.bodies)) {
    if (!ids.has(id)) issues.push({ code: 'orphan-body', detail: id })
    else {
      const doc = block.set.documents.find((d) => d.id === id)
      if (doc && !TEXTUAL_KINDS.includes(doc.kind)) issues.push({ code: 'body-kind-mismatch', detail: id })
      if (doc?.kind === 'script-document' && block.bodies[id]?.format !== 'script') {
        issues.push({ code: 'script-format-mismatch', detail: id })
      }
    }
  }
  for (const id of Object.keys(block.boards ?? {})) {
    if (!ids.has(id)) issues.push({ code: 'orphan-board', detail: id })
    else {
      const doc = block.set.documents.find((d) => d.id === id)
      if (doc && doc.kind !== 'mind-map') issues.push({ code: 'board-kind-mismatch', detail: id })
      else {
        for (const bi of validateBoard((block.boards as Record<string, Board>)[id])) {
          issues.push({ code: `board-${bi.code}`, detail: `${id}:${bi.detail}` })
        }
      }
    }
  }
  for (const id of Object.keys(block.mathBodies ?? {})) {
    if (!ids.has(id)) issues.push({ code: 'orphan-math', detail: id })
    else {
      const doc = block.set.documents.find((d) => d.id === id)
      if (doc && doc.kind !== 'math-document') issues.push({ code: 'math-kind-mismatch', detail: id })
    }
  }
  for (const id of Object.keys(block.pdfBodies ?? {})) {
    if (!ids.has(id)) issues.push({ code: 'orphan-pdf', detail: id })
    else {
      const doc = block.set.documents.find((d) => d.id === id)
      if (doc && doc.kind !== 'pdf-document') issues.push({ code: 'pdf-kind-mismatch', detail: id })
    }
  }
  issues.push(...missingBodyIssues(block))
  for (const draft of block.recoveryDrafts ?? []) {
    if (!ids.has(draft.documentId)) issues.push({ code: 'orphan-draft', detail: draft.documentId })
  }
  for (const id of Object.keys(block.versionHistory ?? {})) {
    if (!ids.has(id)) issues.push({ code: 'orphan-version-history', detail: id })
  }
  return issues
}

/** Whether this block should stamp DOCUMENTS_FEATURE into requires. */
export function documentsFeatureUsed(block: ProjectDocumentsBlock | undefined | null): boolean {
  if (!block) return false
  if (Object.keys(block.bodies).length > 0) return true
  if (Object.keys(block.boards ?? {}).length > 0) return true
  if (Object.keys(block.mathBodies ?? {}).length > 0) return true
  if (Object.keys(block.pdfBodies ?? {}).length > 0) return true
  return block.set.documents.some(
    (d) =>
      d.kind === 'text-document' ||
      d.kind === 'script-document' ||
      d.kind === 'mind-map' ||
      d.kind === 'math-document' ||
      d.kind === 'pdf-document'
  )
}

export function createTextDocumentRecord(input: {
  id: string
  name: string
  profileId: string
  contentHash: string
  protected?: boolean
  kind?: Extract<DocumentKind, 'text-document' | 'script-document'>
}): DocumentRecord {
  return {
    id: input.id,
    kind: input.kind ?? 'text-document',
    name: input.name,
    version: 1,
    contentHash: input.contentHash,
    profileId: input.profileId,
    ...(input.protected ? { protected: true } : {}),
    links: []
  }
}

export function createMindMapRecord(input: {
  id: string
  name: string
  profileId: string
  contentHash: string
  protected?: boolean
}): DocumentRecord {
  return {
    id: input.id,
    kind: 'mind-map',
    name: input.name,
    version: 1,
    contentHash: input.contentHash,
    profileId: input.profileId,
    ...(input.protected ? { protected: true } : {}),
    links: []
  }
}

export function createMathDocumentRecord(input: {
  id: string
  name: string
  profileId: string
  contentHash: string
  protected?: boolean
}): DocumentRecord {
  return {
    id: input.id,
    kind: 'math-document',
    name: input.name,
    version: 1,
    contentHash: input.contentHash,
    profileId: input.profileId,
    ...(input.protected ? { protected: true } : {}),
    links: []
  }
}

export function createPdfDocumentRecord(input: {
  id: string
  name: string
  profileId: string
  contentHash: string
  protected?: boolean
}): DocumentRecord {
  return {
    id: input.id,
    kind: 'pdf-document',
    name: input.name,
    version: 1,
    contentHash: input.contentHash,
    profileId: input.profileId,
    ...(input.protected ? { protected: true } : {}),
    links: []
  }
}

export function defaultBody(format: TextFormat = 'txt'): TextDocumentBody {
  if (format === 'script') return cleanScriptBody({ format: 'script', text: '' })
  return cleanTextBody({ format, text: '' })
}

export function defaultMindMapBoard(id: string, profileId: string, isProtected = false): Board {
  return emptyBoard(id, profileId, isProtected)
}

/** Simple content hash input for tests/callers without node crypto (injected by caller for real hashes). */
export function bodyFingerprint(body: TextDocumentBody): string {
  const att = (body.attachments ?? []).map((a) => `${a.id}:${a.sealedHash}`).join(',')
  return `${body.format}|${body.text.length}|${body.text.slice(0, 64)}|${att}`
}

export function boardFingerprint(board: Board): string {
  return `board|${board.version}|${board.order.length}|${board.cards.length}|${board.links.length}`
}

export { mathFingerprint, pdfFingerprint }

export function isKnownDocumentKind(kind: string): boolean {
  return (DOCUMENT_KINDS as readonly string[]).includes(kind)
}
