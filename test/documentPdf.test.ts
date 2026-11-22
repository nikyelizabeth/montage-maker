import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { applyDocumentOp } from '../src/shared/documents/ops'
import {
  bakePdfBody,
  createBlankPdfBody,
  createBlankPdfBytes,
  inspectPdfForms
} from '../src/shared/documents/pdfBake'
import {
  FORM_FILL_UNAVAILABLE,
  VISUAL_SIGNATURE_DISCLAIMER,
  assertSafePdfBody,
  cleanPdfBody,
  pdfFingerprint
} from '../src/shared/documents/pdfDocument'
import {
  documentsFeatureUsed,
  emptyProjectDocuments,
  loadProjectDocuments,
  validateProjectDocuments
} from '../src/shared/documents/projectDocuments'
import { DOCUMENT_KINDS } from '../src/shared/documents/model'
import { safeViewerFor } from '../src/shared/documents/viewers'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

const legacy = { id: 'proj', name: 'Demo', profileId: 'p1' }

test('pdf-document is a known DocumentKind', () => {
  assert.ok(DOCUMENT_KINDS.includes('pdf-document'))
})

test('visual signature disclaimer never claims legal e-sign', () => {
  assert.match(VISUAL_SIGNATURE_DISCLAIMER, /Visual stamp only/i)
  assert.doesNotMatch(VISUAL_SIGNATURE_DISCLAIMER, /certificate authority|legally binding|PKI/i)
})

test('blank PDF create + annotate + visual sign + bake preserves original', async () => {
  const blank = await createBlankPdfBody({ name: 'note.pdf' })
  assert.equal(blank.pageCount, 1)
  assert.equal(blank.formFillAvailable, false)
  assert.equal(blank.formFillReason, FORM_FILL_UNAVAILABLE)
  assert.ok(blank.originalBase64.length > 20)
  assert.equal(blank.workingBase64, blank.originalBase64)

  const withAnn = cleanPdfBody({
    ...blank,
    annotations: [
      {
        id: 'h1',
        pageIndex: 0,
        kind: 'highlight',
        rect: { x: 0.1, y: 0.1, w: 0.3, h: 0.05 },
        color: 'yellow'
      },
      {
        id: 'n1',
        pageIndex: 0,
        kind: 'note',
        rect: { x: 0.1, y: 0.2, w: 0.4, h: 0.08 },
        text: 'Check this',
        color: 'pink'
      }
    ],
    signatures: [
      {
        id: 's1',
        pageIndex: 0,
        rect: { x: 0.55, y: 0.75, w: 0.35, h: 0.12 },
        label: 'N.H.',
        placedAt: 1
      }
    ]
  })
  assert.equal(withAnn.annotations.length, 2)
  assert.equal(withAnn.signatures.length, 1)

  const baked = await bakePdfBody(withAnn)
  assert.ok(!('refused' in baked))
  assert.equal(baked.originalBase64, blank.originalBase64)
  assert.notEqual(baked.workingBase64, baked.originalBase64)
  assert.ok(baked.workingBase64.length > 20)
  assert.ok(!('refused' in assertSafePdfBody(baked, true)))
})

test('form fill unavailable is honest; filled fields bake when AcroForm exists', async () => {
  const emptyBytes = await createBlankPdfBytes()
  const emptyInspect = await inspectPdfForms(emptyBytes)
  assert.equal(emptyInspect.formFillAvailable, false)

  const doc = await PDFDocument.create()
  const page = doc.addPage([400, 200])
  const font = await doc.embedFont(StandardFonts.Helvetica)
  page.drawText('Name', { x: 40, y: 140, size: 12, font, color: rgb(0, 0, 0) })
  const form = doc.getForm()
  const field = form.createTextField('applicant.name')
  field.setText('')
  field.addToPage(page, { x: 40, y: 100, width: 200, height: 24 })
  const withForm = await doc.save()

  const inspect = await inspectPdfForms(withForm)
  assert.equal(inspect.formFillAvailable, true)
  assert.ok(inspect.fieldNames.includes('applicant.name'))

  let b64: string
  if (typeof Buffer !== 'undefined') b64 = Buffer.from(withForm).toString('base64')
  else {
    let s = ''
    for (let i = 0; i < withForm.length; i++) s += String.fromCharCode(withForm[i]!)
    b64 = btoa(s)
  }
  const body = cleanPdfBody({
    originalBase64: b64,
    workingBase64: b64,
    pageCount: inspect.pageCount,
    formFillAvailable: true,
    formValues: [{ name: 'applicant.name', value: 'Ada' }],
    annotations: [],
    signatures: []
  })
  const baked = await bakePdfBody(body)
  assert.ok(!('refused' in baked))
  assert.equal(baked.originalBase64, b64)
  assert.notEqual(baked.workingBase64, b64)
})

test('PDF preview iframe posture is honest (blob URL, no sandbox; app window nav denied)', () => {
  const editor = readFileSync('src/renderer/src/components/documents/PdfEditor.tsx', 'utf8')
  assert.match(editor, /data-testid="documents-pdf-preview"/)
  assert.match(editor, /<iframe[\s\S]*?src=\{previewUrl\}/)
  assert.doesNotMatch(editor, /\bsandbox\b/)
  assert.match(editor, /URL\.createObjectURL/)
  assert.match(editor, /revokeObjectURL/)
  assert.match(editor, /type:\s*'application\/pdf'/)
  const guard = readFileSync('src/main/ipcGuard.ts', 'utf8')
  assert.match(guard, /setWindowOpenHandler\(\(\)\s*=>\s*\(\{\s*action:\s*'deny'\s*\}\)\)/)
  assert.match(guard, /will-navigate/)
  assert.match(guard, /will-redirect/)
  const security = readFileSync('docs/SECURITY.md', 'utf8')
  assert.match(security, /Documents and PDF/)
  assert.match(security, /blob:/)
  assert.match(security, /No `sandbox` attribute/)
})

test('protected project: PDF bytes never appear as plaintext in the sealed file', async () => {
  const { Keyring } = await import('../src/main/keyring')
  const { sealProject, openEnvelope } = await import('../src/main/projectFile')
  const k = new Keyring()
  k.setKdf({ N: 1024, r: 8, p: 1 })
  const { record } = await k.create('project', 'project pass 01')
  const key = k.keyFor(record.id)!
  const bytes = await createBlankPdfBytes('Secret PDF 5521')
  assert.equal(Buffer.from(bytes).subarray(0, 5).toString('latin1'), '%PDF-', 'fixture is a PDF')
  const b64 = Buffer.from(bytes).toString('base64')
  const project = { version: 4, media: [], documents: { pdf: { originalBase64: b64, workingBase64: b64 } } }
  const text = JSON.stringify(sealProject(key, record, project))
  assert.ok(!text.includes('%PDF'), 'no plaintext %PDF header')
  assert.ok(!text.includes('JVBERi'), 'no base64 %PDF header')
  assert.ok(!text.includes(b64.slice(0, 40)), 'no base64 body')
  const back = openEnvelope(key, JSON.parse(text)) as typeof project
  assert.equal(back.documents.pdf.workingBase64, b64)
})

test('create / annotate / setPdf / delete PDF documents with undo ops', async () => {
  const pdf = await createBlankPdfBody({ name: 'demo.pdf' })
  let block = emptyProjectDocuments(legacy)
  const created = applyDocumentOp(block, {
    type: 'documents.createPdf',
    id: 'pdf1',
    name: 'demo.pdf',
    profileId: 'p1',
    pdf
  })
  assert.ok(!('refused' in created))
  block = created.block
  assert.equal(block.set.documents[0]?.kind, 'pdf-document')
  assert.equal(documentsFeatureUsed(block), true)
  assert.equal(validateProjectDocuments(block).length, 0)

  const annotated = applyDocumentOp(block, {
    type: 'documents.pdfAddAnnotation',
    id: 'pdf1',
    annotation: {
      id: 'a1',
      pageIndex: 0,
      kind: 'highlight',
      rect: { x: 0.2, y: 0.2, w: 0.2, h: 0.04 },
      color: 'blue'
    }
  })
  assert.ok(!('refused' in annotated))
  block = annotated.block
  assert.equal(block.pdfBodies?.pdf1?.annotations.length, 1)

  const signed = applyDocumentOp(block, {
    type: 'documents.pdfAddSignature',
    id: 'pdf1',
    signature: {
      id: 'sig1',
      pageIndex: 0,
      rect: { x: 0.6, y: 0.8, w: 0.3, h: 0.1 },
      label: 'OK',
      placedAt: 42
    }
  })
  assert.ok(!('refused' in signed))
  block = signed.block

  const formRefuse = applyDocumentOp(block, {
    type: 'documents.pdfSetFormValue',
    id: 'pdf1',
    name: 'nope',
    value: 'x'
  })
  assert.ok('refused' in formRefuse)
  assert.equal(formRefuse.refused, 'form-fill-unavailable')

  const baked = await bakePdfBody(block.pdfBodies!.pdf1!)
  assert.ok(!('refused' in baked))
  const set = applyDocumentOp(block, { type: 'documents.setPdf', id: 'pdf1', pdf: baked })
  assert.ok(!('refused' in set))
  block = set.block
  assert.equal(block.pdfBodies!.pdf1!.originalBase64, pdf.originalBase64)
  assert.notEqual(block.pdfBodies!.pdf1!.workingBase64, pdf.originalBase64)

  const viewer = safeViewerFor({ kind: 'pdf-document', readOnlyProject: false })
  assert.equal(viewer.mode, 'edit-pdf')

  const del = applyDocumentOp(block, { type: 'documents.delete', id: 'pdf1' })
  assert.ok(!('refused' in del))
  assert.equal(del.block.set.documents.length, 0)
  assert.equal(del.block.pdfBodies, undefined)
  const restored = applyDocumentOp(del.block, del.undo!)
  assert.ok(!('refused' in restored))
  assert.equal(restored.block.pdfBodies?.pdf1?.annotations.length, 1)

  const roundTrip = loadProjectDocuments(restored.block, legacy)
  assert.equal(roundTrip.block.pdfBodies?.pdf1?.signatures[0]?.label, 'OK')
  assert.ok(pdfFingerprint(roundTrip.block.pdfBodies!.pdf1!).startsWith('pdf|'))
})
