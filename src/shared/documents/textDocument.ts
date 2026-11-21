/**
 * Text-document body helpers for the Documents workspace (DOC-workspace).
 * Pure: no I/O. Bodies are stored in the additive project documents block; protected profiles
 * keep the whole project envelope encrypted (existing project save path) — never plaintext on disk.
 * Cap matches `NOTES_MAX` in montage/notes.ts (keep in sync; do not import notes — avoids a cycle).
 */

/** Same cap as project notes so adopting notes into a text document never grows past the existing limit. */
export const TEXT_DOCUMENT_MAX = 200_000

function cleanText(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.replace(/\r\n?/g, '\n')
  return s.length > TEXT_DOCUMENT_MAX ? s.slice(0, TEXT_DOCUMENT_MAX) : s
}

/** `script` = Documents screenplay mode (DC-1); video captions stay on ScriptDialog. */
export type TextFormat = 'txt' | 'markdown' | 'script'

/** Attachment bytes live in sealed storage; the document only keeps a content-addressed ref. */
export interface DocumentAttachmentRef {
  id: string
  name: string
  /** sha256 hex of sealed blob; never a filesystem path or inline bytes for protected docs. */
  sealedHash: string
  mime?: string
}

export interface TextDocumentBody {
  format: TextFormat
  text: string
  attachments?: DocumentAttachmentRef[]
}

const HASH = /^[0-9a-f]{64}$/
const ATT_ID = /^[A-Za-z0-9_-]{1,64}$/

export function isTextFormat(v: unknown): v is TextFormat {
  return v === 'txt' || v === 'markdown' || v === 'script'
}

/** Normalises format + text (notes cleaner) and drops invalid attachment refs. */
export function cleanTextBody(raw: unknown): TextDocumentBody {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<TextDocumentBody>
  const format: TextFormat = isTextFormat(r.format) ? r.format : 'txt'
  const text = cleanText(r.text ?? '')
  const attachments = Array.isArray(r.attachments) ? r.attachments.map(cleanAttachment).filter((a): a is DocumentAttachmentRef => !!a) : undefined
  return attachments?.length ? { format, text, attachments } : { format, text }
}

function cleanAttachment(raw: unknown): DocumentAttachmentRef | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Partial<DocumentAttachmentRef>
  if (typeof a.id !== 'string' || !ATT_ID.test(a.id)) return null
  if (typeof a.name !== 'string' || !a.name.trim() || a.name.length > 260) return null
  if (typeof a.sealedHash !== 'string' || !HASH.test(a.sealedHash)) return null
  const mime = typeof a.mime === 'string' && a.mime.length <= 128 ? a.mime : undefined
  return mime ? { id: a.id, name: a.name.trim(), sealedHash: a.sealedHash, mime } : { id: a.id, name: a.name.trim(), sealedHash: a.sealedHash }
}

/** Adopt project notes into a markdown text body (Documents may own notes later; notes string stays until migrated). */
export function notesToTextBody(notes: string): TextDocumentBody {
  return cleanTextBody({ format: 'markdown', text: notes })
}

export interface FindHit {
  index: number
  length: number
}

/** Case-insensitive find; empty query → no hits. */
export function findInText(text: string, query: string): FindHit[] {
  const q = query
  if (!q) return []
  const hay = text.toLowerCase()
  const needle = q.toLowerCase()
  const out: FindHit[] = []
  let from = 0
  while (from <= hay.length) {
    const i = hay.indexOf(needle, from)
    if (i < 0) break
    out.push({ index: i, length: q.length })
    from = i + Math.max(1, q.length)
  }
  return out
}

/** Replace all case-insensitive matches; returns new text and count. Caps at TEXT_DOCUMENT_MAX. */
export function replaceInText(text: string, query: string, replacement: string): { text: string; count: number } {
  if (!query) return { text, count: 0 }
  const hits = findInText(text, query)
  if (!hits.length) return { text, count: 0 }
  let out = ''
  let cursor = 0
  for (const h of hits) {
    out += text.slice(cursor, h.index)
    out += replacement
    cursor = h.index + h.length
  }
  out += text.slice(cursor)
  if (out.length > TEXT_DOCUMENT_MAX) out = out.slice(0, TEXT_DOCUMENT_MAX)
  return { text: out, count: hits.length }
}

/**
 * Protected documents may only reference sealed attachments (hash present). Plaintext path/data refs are refused.
 * Call when attaching to a protected DocumentRecord.
 */
export function assertSafeAttachments(body: TextDocumentBody, protectedDoc: boolean): { ok: true } | { refused: string } {
  for (const a of body.attachments ?? []) {
    if (!HASH.test(a.sealedHash)) return { refused: 'attachment-not-sealed' }
  }
  if (protectedDoc && (body.attachments ?? []).some((a) => !a.sealedHash)) return { refused: 'protected-needs-sealed-attachment' }
  return { ok: true }
}
