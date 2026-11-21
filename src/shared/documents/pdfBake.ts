/**
 * pdf-lib (MIT) helpers for DOC-pdf: blank PDF, AcroForm inspect/fill, bake annotations + visual stamps.
 * Crypto / PKI digital signatures are intentionally unsupported (deferred — purchase/cert).
 */
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib'
import {
  FORM_FILL_UNAVAILABLE,
  PDF_BYTES_MAX,
  type PdfAnnotation,
  type PdfDocumentBody,
  type PdfFormFieldValue,
  type PdfMarkColor,
  type PdfPointNorm,
  type PdfRectNorm,
  type PdfVisualSignature,
  cleanPdfBody,
  pdfBase64ByteLength
} from './pdfDocument'

const COLOR_RGB: Record<PdfMarkColor, { r: number; g: number; b: number; a: number }> = {
  yellow: { r: 1, g: 0.92, b: 0.4, a: 0.35 },
  pink: { r: 1, g: 0.6, b: 0.75, a: 0.35 },
  blue: { r: 0.45, g: 0.7, b: 1, a: 0.35 },
  green: { r: 0.45, g: 0.85, b: 0.55, a: 0.35 }
}

function bytesFromBase64(b64: string): Uint8Array {
  if (!b64) return new Uint8Array()
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'))
  }
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function base64FromBytes(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64')
  }
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]!)
  return btoa(s)
}

function pageBox(page: PDFPage): { w: number; h: number } {
  const { width, height } = page.getSize()
  return { w: width, h: height }
}

/** Convert normalised top-left rect to pdf-lib bottom-left rectangle. */
function toPdfRect(page: PDFPage, rect: PdfRectNorm): { x: number; y: number; w: number; h: number } {
  const { w: pw, h: ph } = pageBox(page)
  const w = rect.w * pw
  const h = rect.h * ph
  const x = rect.x * pw
  const y = ph - rect.y * ph - h
  return { x, y, w, h }
}

function toPdfPoint(page: PDFPage, p: PdfPointNorm): { x: number; y: number } {
  const { w: pw, h: ph } = pageBox(page)
  return { x: p.x * pw, y: ph - p.y * ph }
}

/** Create a one-page blank PDF (A4) for New PDF / harness. */
export async function createBlankPdfBytes(title = 'Untitled PDF'): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.addPage([595.28, 841.89])
  doc.setTitle(title)
  const bytes = await doc.save()
  if (bytes.byteLength > PDF_BYTES_MAX) throw new Error('pdf-too-large')
  return bytes
}

export async function createBlankPdfBody(opts?: { name?: string; title?: string }): Promise<PdfDocumentBody> {
  const bytes = await createBlankPdfBytes(opts?.title ?? opts?.name ?? 'Untitled PDF')
  const b64 = base64FromBytes(bytes)
  return cleanPdfBody({
    originalBase64: b64,
    workingBase64: b64,
    pageCount: 1,
    formFillAvailable: false,
    formFillReason: FORM_FILL_UNAVAILABLE,
    annotations: [],
    formValues: [],
    signatures: [],
    sourceName: opts?.name ?? 'Untitled.pdf'
  })
}

export interface PdfFormInspect {
  formFillAvailable: boolean
  formFillReason?: string
  fieldNames: string[]
  pageCount: number
}

/** Inspect AcroForm fields. Never fakes form fill when none exist. */
export async function inspectPdfForms(pdfBytes: Uint8Array): Promise<PdfFormInspect> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: false })
  const pageCount = doc.getPageCount()
  try {
    const form = doc.getForm()
    const fields = form.getFields()
    const fieldNames = fields.map((f) => f.getName()).filter(Boolean)
    if (!fieldNames.length) {
      return { formFillAvailable: false, formFillReason: FORM_FILL_UNAVAILABLE, fieldNames: [], pageCount }
    }
    return { formFillAvailable: true, fieldNames, pageCount }
  } catch {
    return { formFillAvailable: false, formFillReason: FORM_FILL_UNAVAILABLE, fieldNames: [], pageCount }
  }
}

export async function bodyFromPdfBytes(
  pdfBytes: Uint8Array,
  opts?: { sourceName?: string; sealedSource?: PdfDocumentBody['sealedSource'] }
): Promise<PdfDocumentBody | { refused: string }> {
  if (pdfBytes.byteLength > PDF_BYTES_MAX) return { refused: 'pdf-too-large' }
  if (pdfBytes.byteLength < 5) return { refused: 'pdf-empty' }
  const inspect = await inspectPdfForms(pdfBytes)
  const b64 = base64FromBytes(pdfBytes)
  return cleanPdfBody({
    originalBase64: b64,
    workingBase64: b64,
    pageCount: inspect.pageCount,
    formFillAvailable: inspect.formFillAvailable,
    formFillReason: inspect.formFillReason,
    annotations: [],
    formValues: inspect.fieldNames.map((name) => ({ name, value: '' })),
    signatures: [],
    sourceName: opts?.sourceName,
    sealedSource: opts?.sealedSource
  })
}

function drawAnnotation(page: PDFPage, ann: PdfAnnotation, font: PDFFont): void {
  const color = COLOR_RGB[ann.color ?? 'yellow']
  if (ann.kind === 'highlight' && ann.rect) {
    const r = toPdfRect(page, ann.rect)
    page.drawRectangle({
      x: r.x,
      y: r.y,
      width: r.w,
      height: r.h,
      color: rgb(color.r, color.g, color.b),
      opacity: color.a,
      borderWidth: 0
    })
    return
  }
  if (ann.kind === 'note' && ann.rect) {
    const r = toPdfRect(page, ann.rect)
    page.drawRectangle({
      x: r.x,
      y: r.y,
      width: Math.max(12, r.w),
      height: Math.max(12, r.h),
      color: rgb(color.r, color.g, color.b),
      opacity: 0.85,
      borderColor: rgb(0.2, 0.2, 0.2),
      borderWidth: 0.5
    })
    if (ann.text) {
      page.drawText(ann.text.slice(0, 200), {
        x: r.x + 2,
        y: r.y + Math.max(2, r.h - 10),
        size: 8,
        font,
        color: rgb(0.1, 0.1, 0.1),
        maxWidth: Math.max(20, r.w - 4)
      })
    }
    return
  }
  if (ann.kind === 'ink' && ann.points && ann.points.length >= 2) {
    for (let i = 1; i < ann.points.length; i++) {
      const a = toPdfPoint(page, ann.points[i - 1]!)
      const b = toPdfPoint(page, ann.points[i]!)
      page.drawLine({
        start: a,
        end: b,
        thickness: 1.5,
        color: rgb(0.15, 0.15, 0.85),
        opacity: 0.9
      })
    }
  }
}

function drawSignature(page: PDFPage, sig: PdfVisualSignature, font: PDFFont): void {
  const r = toPdfRect(page, sig.rect)
  page.drawRectangle({
    x: r.x,
    y: r.y,
    width: r.w,
    height: r.h,
    borderColor: rgb(0.25, 0.25, 0.25),
    borderWidth: 0.75,
    color: rgb(1, 1, 1),
    opacity: 0.05
  })
  if (sig.ink && sig.ink.length >= 2) {
    for (let i = 1; i < sig.ink.length; i++) {
      const a = toPdfPoint(page, sig.ink[i - 1]!)
      const b = toPdfPoint(page, sig.ink[i]!)
      page.drawLine({
        start: a,
        end: b,
        thickness: 1.75,
        color: rgb(0.05, 0.05, 0.05),
        opacity: 1
      })
    }
  }
  if (sig.label) {
    page.drawText(sig.label.slice(0, 40), {
      x: r.x + 4,
      y: r.y + 4,
      size: Math.min(14, Math.max(8, r.h * 0.35)),
      font,
      color: rgb(0.05, 0.05, 0.05)
    })
  }
}

/**
 * Bake annotations, form values and visual stamps into a working PDF copy.
 * Leaves `originalBase64` unchanged. Does not create cryptographic signatures.
 */
export async function bakePdfBody(body: PdfDocumentBody): Promise<PdfDocumentBody | { refused: string }> {
  const sourceB64 = body.workingBase64 || body.originalBase64
  if (!sourceB64) return { refused: 'pdf-empty' }
  if (pdfBase64ByteLength(sourceB64) > PDF_BYTES_MAX) return { refused: 'pdf-too-large' }
  // Always bake from the preserved original so re-apply stays deterministic.
  const base = body.originalBase64 || sourceB64
  const bytes = bytesFromBase64(base)
  if (!bytes.byteLength) return { refused: 'pdf-empty' }

  let doc: PDFDocument
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false })
  } catch {
    return { refused: 'pdf-unreadable' }
  }

  const font = await doc.embedFont(StandardFonts.Helvetica)
  const pages = doc.getPages()

  if (body.formFillAvailable && body.formValues.length) {
    try {
      const form = doc.getForm()
      for (const fv of body.formValues) {
        try {
          const field = form.getTextField(fv.name)
          field.setText(fv.value)
        } catch {
          // Non-text or missing field — skip honestly; do not invent widgets.
        }
      }
    } catch {
      // Form API unavailable after load — keep annotations/signatures only.
    }
  }

  for (const ann of body.annotations) {
    const page = pages[ann.pageIndex]
    if (!page) continue
    drawAnnotation(page, ann, font)
  }
  for (const sig of body.signatures) {
    const page = pages[sig.pageIndex]
    if (!page) continue
    drawSignature(page, sig, font)
  }

  const out = await doc.save()
  if (out.byteLength > PDF_BYTES_MAX) return { refused: 'pdf-too-large' }
  return cleanPdfBody({
    ...body,
    workingBase64: base64FromBytes(out),
    pageCount: doc.getPageCount(),
    // originalBase64 preserved by spread
    originalBase64: body.originalBase64 || base
  })
}

export function bytesToBase64(bytes: Uint8Array): string {
  return base64FromBytes(bytes)
}

export function base64ToBytes(b64: string): Uint8Array {
  return bytesFromBase64(b64)
}

/** Update one form field value in the body (no bake). Refuses when form fill is unavailable. */
export function setPdfFormValue(
  body: PdfDocumentBody,
  name: string,
  value: string
): PdfDocumentBody | { refused: string } {
  if (!body.formFillAvailable) return { refused: 'form-fill-unavailable' }
  const clean = cleanPdfBody(body)
  const idx = clean.formValues.findIndex((f) => f.name === name)
  if (idx < 0) return { refused: 'unknown-form-field' }
  const formValues = clean.formValues.map((f, i) => (i === idx ? { name: f.name, value: value.slice(0, 4000) } : f))
  return { ...clean, formValues }
}

export function addPdfAnnotation(
  body: PdfDocumentBody,
  ann: PdfAnnotation
): PdfDocumentBody | { refused: string } {
  const clean = cleanPdfBody({ ...body, annotations: [...body.annotations, ann] })
  if (!clean.annotations.some((a) => a.id === ann.id)) return { refused: 'invalid-annotation' }
  return clean
}

export function addPdfVisualSignature(
  body: PdfDocumentBody,
  sig: PdfVisualSignature
): PdfDocumentBody | { refused: string } {
  const clean = cleanPdfBody({ ...body, signatures: [...body.signatures, sig] })
  if (!clean.signatures.some((s) => s.id === sig.id)) return { refused: 'invalid-signature' }
  return clean
}
