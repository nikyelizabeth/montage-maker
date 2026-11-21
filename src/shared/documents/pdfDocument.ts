/**
 * PDF document body (DOC-pdf / G9-DOC-1). Pure clean/validate — pdf-lib bake lives in pdfBake.ts.
 * Original bytes are preserved; annotations / form values / visual stamps live in the project
 * envelope (encrypted when the project is protected). Never a cryptographic / PKI signature.
 */

import type { DocumentAttachmentRef } from './textDocument'

/** Soft cap on stored PDF bytes (decoded) so the project envelope cannot grow without bound. */
export const PDF_BYTES_MAX = 2_000_000

/** Shown next to every visual signature control — never claim legal e-sign / CA. */
export const VISUAL_SIGNATURE_DISCLAIMER =
  'Visual stamp only — not a legal electronic signature or certificate.'

/** Honest copy when AcroForm fields are absent. */
export const FORM_FILL_UNAVAILABLE = 'Form fill is not available for this PDF (no fillable fields).'

export type PdfAnnotationKind = 'highlight' | 'note' | 'ink'

/** Named colours only (design tokens / no raw hex in shared authority). */
export type PdfMarkColor = 'yellow' | 'pink' | 'blue' | 'green'

/** Normalised page coords: origin top-left, 0..1 relative to the page box. */
export interface PdfRectNorm {
  x: number
  y: number
  w: number
  h: number
}

export interface PdfPointNorm {
  x: number
  y: number
}

export interface PdfAnnotation {
  id: string
  pageIndex: number
  kind: PdfAnnotationKind
  rect?: PdfRectNorm
  points?: PdfPointNorm[]
  text?: string
  color?: PdfMarkColor
}

export interface PdfVisualSignature {
  id: string
  pageIndex: number
  rect: PdfRectNorm
  /** Ink path (normalised) and/or short label (initials / name). Visual stamp only. */
  ink?: PdfPointNorm[]
  label?: string
  placedAt: number
}

export interface PdfFormFieldValue {
  name: string
  value: string
}

/**
 * PDF body authority. `originalBase64` is never rewritten by annotate/form/sign;
 * `workingBase64` holds the baked copy after Apply. Both ride project encryption when protected.
 */
export interface PdfDocumentBody {
  originalBase64: string
  workingBase64: string
  pageCount: number
  formFillAvailable: boolean
  formFillReason?: string
  annotations: PdfAnnotation[]
  formValues: PdfFormFieldValue[]
  signatures: PdfVisualSignature[]
  sourceName?: string
  /** Optional sealed ref when bytes also live in sealed storage (hash only — never a path). */
  sealedSource?: DocumentAttachmentRef
}

const ID = /^[A-Za-z0-9_-]{1,64}$/
const HASH = /^[0-9a-f]{64}$/
const COLORS: readonly PdfMarkColor[] = ['yellow', 'pink', 'blue', 'green']

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.min(1, Math.max(0, n))
}

function cleanRect(raw: unknown): PdfRectNorm | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Partial<PdfRectNorm>
  if (typeof r.x !== 'number' || typeof r.y !== 'number' || typeof r.w !== 'number' || typeof r.h !== 'number') {
    return undefined
  }
  return { x: clamp01(r.x), y: clamp01(r.y), w: clamp01(r.w), h: clamp01(r.h) }
}

function cleanPoints(raw: unknown): PdfPointNorm[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: PdfPointNorm[] = []
  for (const p of raw.slice(0, 2000)) {
    if (!p || typeof p !== 'object') continue
    const pt = p as Partial<PdfPointNorm>
    if (typeof pt.x !== 'number' || typeof pt.y !== 'number') continue
    out.push({ x: clamp01(pt.x), y: clamp01(pt.y) })
  }
  return out.length ? out : undefined
}

function cleanAnnotation(raw: unknown): PdfAnnotation | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Partial<PdfAnnotation>
  if (typeof a.id !== 'string' || !ID.test(a.id)) return null
  if (typeof a.pageIndex !== 'number' || !Number.isFinite(a.pageIndex) || a.pageIndex < 0) return null
  if (a.kind !== 'highlight' && a.kind !== 'note' && a.kind !== 'ink') return null
  const rect = cleanRect(a.rect)
  const points = cleanPoints(a.points)
  if (a.kind === 'ink' && !points?.length) return null
  if ((a.kind === 'highlight' || a.kind === 'note') && !rect) return null
  const text = typeof a.text === 'string' ? a.text.replace(/\r\n?/g, '\n').slice(0, 4000) : undefined
  const color = typeof a.color === 'string' && (COLORS as readonly string[]).includes(a.color) ? (a.color as PdfMarkColor) : undefined
  return {
    id: a.id,
    pageIndex: Math.floor(a.pageIndex),
    kind: a.kind,
    ...(rect ? { rect } : {}),
    ...(points ? { points } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(color ? { color } : {})
  }
}

function cleanSignature(raw: unknown): PdfVisualSignature | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Partial<PdfVisualSignature>
  if (typeof s.id !== 'string' || !ID.test(s.id)) return null
  if (typeof s.pageIndex !== 'number' || !Number.isFinite(s.pageIndex) || s.pageIndex < 0) return null
  const rect = cleanRect(s.rect)
  if (!rect) return null
  const ink = cleanPoints(s.ink)
  const label = typeof s.label === 'string' ? s.label.trim().slice(0, 80) : undefined
  if (!ink?.length && !label) return null
  const placedAt = typeof s.placedAt === 'number' && Number.isFinite(s.placedAt) ? s.placedAt : 0
  return {
    id: s.id,
    pageIndex: Math.floor(s.pageIndex),
    rect,
    ...(ink ? { ink } : {}),
    ...(label ? { label } : {}),
    placedAt
  }
}

function cleanFormValue(raw: unknown): PdfFormFieldValue | null {
  if (!raw || typeof raw !== 'object') return null
  const f = raw as Partial<PdfFormFieldValue>
  if (typeof f.name !== 'string' || !f.name.trim() || f.name.length > 200) return null
  if (typeof f.value !== 'string') return null
  return { name: f.name.trim(), value: f.value.slice(0, 4000) }
}

function cleanBase64(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.replace(/\s+/g, '')
  // Cap encoded length roughly to PDF_BYTES_MAX * 4/3
  const maxEnc = Math.ceil((PDF_BYTES_MAX * 4) / 3) + 8
  return s.length > maxEnc ? s.slice(0, maxEnc) : s
}

function cleanSealed(raw: unknown): DocumentAttachmentRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const a = raw as Partial<DocumentAttachmentRef>
  if (typeof a.id !== 'string' || !ID.test(a.id)) return undefined
  if (typeof a.name !== 'string' || !a.name.trim() || a.name.length > 260) return undefined
  if (typeof a.sealedHash !== 'string' || !HASH.test(a.sealedHash)) return undefined
  const mime = typeof a.mime === 'string' && a.mime.length <= 128 ? a.mime : undefined
  return mime
    ? { id: a.id, name: a.name.trim(), sealedHash: a.sealedHash, mime }
    : { id: a.id, name: a.name.trim(), sealedHash: a.sealedHash }
}

export function cleanPdfBody(raw: unknown): PdfDocumentBody {
  const r = (!raw || typeof raw !== 'object' ? {} : raw) as Partial<PdfDocumentBody>
  const originalBase64 = cleanBase64(r.originalBase64)
  const workingRaw = cleanBase64(r.workingBase64)
  const workingBase64 = workingRaw || originalBase64
  const pageCount =
    typeof r.pageCount === 'number' && Number.isFinite(r.pageCount) && r.pageCount >= 1
      ? Math.min(500, Math.floor(r.pageCount))
      : 1
  const formFillAvailable = r.formFillAvailable === true
  const formFillReason =
    typeof r.formFillReason === 'string' && r.formFillReason.trim()
      ? r.formFillReason.trim().slice(0, 240)
      : formFillAvailable
        ? undefined
        : FORM_FILL_UNAVAILABLE
  const annotations = Array.isArray(r.annotations)
    ? r.annotations.map(cleanAnnotation).filter((a): a is PdfAnnotation => !!a).slice(0, 500)
    : []
  const formValues = Array.isArray(r.formValues)
    ? r.formValues.map(cleanFormValue).filter((f): f is PdfFormFieldValue => !!f).slice(0, 200)
    : []
  const signatures = Array.isArray(r.signatures)
    ? r.signatures.map(cleanSignature).filter((s): s is PdfVisualSignature => !!s).slice(0, 50)
    : []
  const sourceName =
    typeof r.sourceName === 'string' && r.sourceName.trim() ? r.sourceName.trim().slice(0, 260) : undefined
  const sealedSource = cleanSealed(r.sealedSource)
  return {
    originalBase64,
    workingBase64,
    pageCount,
    formFillAvailable,
    ...(formFillReason ? { formFillReason } : {}),
    annotations,
    formValues,
    signatures,
    ...(sourceName ? { sourceName } : {}),
    ...(sealedSource ? { sealedSource } : {})
  }
}

export function defaultPdfBody(partial?: Partial<PdfDocumentBody>): PdfDocumentBody {
  return cleanPdfBody({
    originalBase64: '',
    workingBase64: '',
    pageCount: 1,
    formFillAvailable: false,
    formFillReason: FORM_FILL_UNAVAILABLE,
    annotations: [],
    formValues: [],
    signatures: [],
    ...partial
  })
}

export function pdfFingerprint(body: PdfDocumentBody): string {
  return [
    'pdf',
    body.pageCount,
    body.originalBase64.length,
    body.workingBase64.length,
    body.annotations.length,
    body.formValues.length,
    body.signatures.length,
    body.formFillAvailable ? 'f' : 'n',
    body.originalBase64.slice(0, 32),
    body.workingBase64.slice(0, 32)
  ].join('|')
}

/** Decoded byte length of a base64 payload (approximate, ignores padding edge cases for the cap). */
export function pdfBase64ByteLength(b64: string): number {
  if (!b64) return 0
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((b64.length * 3) / 4) - pad)
}

/** Protected docs may only keep sealed refs + envelope bytes — refuse plaintext path-shaped names. */
export function assertSafePdfBody(body: PdfDocumentBody, protectedDoc: boolean): { ok: true } | { refused: string } {
  if (pdfBase64ByteLength(body.originalBase64) > PDF_BYTES_MAX) return { refused: 'pdf-too-large' }
  if (pdfBase64ByteLength(body.workingBase64) > PDF_BYTES_MAX) return { refused: 'pdf-too-large' }
  if (body.sealedSource && !HASH.test(body.sealedSource.sealedHash)) return { refused: 'attachment-not-sealed' }
  if (protectedDoc && body.sealedSource && !body.sealedSource.sealedHash) {
    return { refused: 'protected-needs-sealed-attachment' }
  }
  return { ok: true }
}
