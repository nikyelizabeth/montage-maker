/**
 * Documents PDF editor (DOC-pdf): Chromium blob preview + annotate / form / visual stamp tools.
 * Authority is the PdfDocumentBody in the project envelope; pdf-lib bakes a working copy.
 * Visual stamps are never presented as legal e-sign / certificates.
 */
import { useEffect, useMemo, useState } from 'react'
import { bakePdfBody, base64ToBytes } from '../../../../shared/documents/pdfBake'
import {
  FORM_FILL_UNAVAILABLE,
  VISUAL_SIGNATURE_DISCLAIMER,
  type PdfDocumentBody,
  type PdfMarkColor
} from '../../../../shared/documents/pdfDocument'
import { Button, Select, TextField } from '../../ui'
import {
  addPdfAnnotation,
  addPdfVisualSignature,
  setPdfBody,
  setPdfFormValue
} from '../../store/documentsEdits'

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function PdfEditor({
  documentId,
  body,
  readOnly
}: {
  documentId: string
  body: PdfDocumentBody
  readOnly: boolean
}): React.JSX.Element {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [noteText, setNoteText] = useState('Note')
  const [signLabel, setSignLabel] = useState('Signed')
  const [formDraft, setFormDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(body.formValues.map((f) => [f.name, f.value]))
  )
  const [markColor, setMarkColor] = useState<PdfMarkColor>('yellow')

  useEffect(() => {
    setFormDraft(Object.fromEntries(body.formValues.map((f) => [f.name, f.value])))
  }, [body.formValues])

  const previewUrl = useMemo(() => {
    const b64 = body.workingBase64 || body.originalBase64
    if (!b64) return ''
    try {
      const bytes = base64ToBytes(b64)
      const copy = new Uint8Array(bytes.byteLength)
      copy.set(bytes)
      const blob = new Blob([copy.buffer], { type: 'application/pdf' })
      return URL.createObjectURL(blob)
    } catch {
      return ''
    }
  }, [body.workingBase64, body.originalBase64])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const addHighlight = (): void => {
    if (readOnly) return
    const n = body.annotations.filter((a) => a.kind === 'highlight').length
    const r = addPdfAnnotation(documentId, {
      id: newId('hl'),
      pageIndex: 0,
      kind: 'highlight',
      rect: { x: 0.1, y: 0.12 + n * 0.06, w: 0.45, h: 0.045 },
      color: markColor
    })
    setStatus('refused' in r ? `Could not add highlight (${r.refused}).` : 'Highlight added — Apply to PDF to bake.')
  }

  const addNote = (): void => {
    if (readOnly) return
    const n = body.annotations.filter((a) => a.kind === 'note').length
    const r = addPdfAnnotation(documentId, {
      id: newId('note'),
      pageIndex: 0,
      kind: 'note',
      rect: { x: 0.55, y: 0.12 + n * 0.08, w: 0.35, h: 0.07 },
      text: noteText.trim() || 'Note',
      color: markColor
    })
    setStatus('refused' in r ? `Could not add note (${r.refused}).` : 'Note added — Apply to PDF to bake.')
  }

  const addInk = (): void => {
    if (readOnly) return
    const n = body.annotations.filter((a) => a.kind === 'ink').length
    const y0 = 0.45 + n * 0.05
    const r = addPdfAnnotation(documentId, {
      id: newId('ink'),
      pageIndex: 0,
      kind: 'ink',
      points: [
        { x: 0.12, y: y0 },
        { x: 0.25, y: y0 - 0.02 },
        { x: 0.4, y: y0 + 0.01 },
        { x: 0.55, y: y0 - 0.015 }
      ],
      color: 'blue'
    })
    setStatus('refused' in r ? `Could not add ink (${r.refused}).` : 'Ink stroke added — Apply to PDF to bake.')
  }

  const addSignature = (): void => {
    if (readOnly) return
    const n = body.signatures.length
    const r = addPdfVisualSignature(documentId, {
      id: newId('sig'),
      pageIndex: 0,
      rect: { x: 0.55, y: 0.72 + n * 0.08, w: 0.35, h: 0.1 },
      label: signLabel.trim() || 'Signed',
      ink: [
        { x: 0.58, y: 0.78 + n * 0.08 },
        { x: 0.68, y: 0.76 + n * 0.08 },
        { x: 0.78, y: 0.79 + n * 0.08 },
        { x: 0.85, y: 0.77 + n * 0.08 }
      ],
      placedAt: Date.now()
    })
    setStatus(
      'refused' in r ? `Could not add visual stamp (${r.refused}).` : 'Visual stamp added — Apply to PDF to bake.'
    )
  }

  const saveFormField = (name: string): void => {
    if (readOnly) return
    const r = setPdfFormValue(documentId, name, formDraft[name] ?? '')
    setStatus(
      'refused' in r
        ? r.refused === 'form-fill-unavailable'
          ? FORM_FILL_UNAVAILABLE
          : `Could not set field (${r.refused}).`
        : `Saved “${name}” — Apply to PDF to bake.`
    )
  }

  const applyBake = async (): Promise<void> => {
    if (readOnly || busy) return
    setBusy(true)
    setStatus('Baking annotations into working PDF…')
    try {
      const baked = await bakePdfBody(body)
      if ('refused' in baked) {
        setStatus(`Bake refused: ${baked.refused}`)
        return
      }
      const r = setPdfBody(documentId, baked)
      setStatus(
        'refused' in r
          ? `Could not save baked PDF (${r.refused}).`
          : 'Saved. Original PDF preserved; working copy updated.'
      )
    } catch (e) {
      setStatus(`Bake failed: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="documents-pdf" data-testid="documents-pdf">
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
        <Button
          kind="primary"
          disabled={readOnly || busy}
          data-testid="documents-pdf-apply"
          onClick={() => void applyBake()}
          title="Bake annotations, form values and visual stamps into the working PDF copy"
        >
          Apply to PDF
        </Button>
        <Button disabled={readOnly} data-testid="documents-pdf-highlight" onClick={addHighlight} title="Add a highlight mark">
          Highlight
        </Button>
        <Button disabled={readOnly} data-testid="documents-pdf-note" onClick={addNote} title="Add a note mark">
          Note
        </Button>
        <Button disabled={readOnly} data-testid="documents-pdf-ink" onClick={addInk} title="Add an ink stroke">
          Ink
        </Button>
        <Button
          disabled={readOnly}
          data-testid="documents-pdf-sign"
          onClick={addSignature}
          title={VISUAL_SIGNATURE_DISCLAIMER}
        >
          Visual stamp
        </Button>
        <Select
          label="Colour"
          testId="documents-pdf-color"
          value={markColor}
          disabled={readOnly}
          options={[
            { value: 'yellow', label: 'Yellow' },
            { value: 'pink', label: 'Pink' },
            { value: 'blue', label: 'Blue' },
            { value: 'green', label: 'Green' }
          ]}
          onChange={setMarkColor}
        />
      </div>

      <p className="muted small" data-testid="documents-pdf-sign-disclaimer" role="note">
        {VISUAL_SIGNATURE_DISCLAIMER}
      </p>

      <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <TextField
          label="Note text"
          data-testid="documents-pdf-note-text"
          value={noteText}
          disabled={readOnly}
          onChange={setNoteText}
        />
        <TextField
          label="Stamp label"
          data-testid="documents-pdf-sign-label"
          value={signLabel}
          disabled={readOnly}
          onChange={setSignLabel}
        />
      </div>

      <div
        data-testid="documents-pdf-form"
        style={{ marginBottom: 8, padding: 8, border: '1px solid var(--border)', borderRadius: 4 }}
      >
        <strong>Form fill</strong>
        {body.formFillAvailable ? (
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {body.formValues.map((f) => (
              <li key={f.name} style={{ marginBottom: 6 }}>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <TextField
                    label={f.name}
                    data-testid={`documents-pdf-form-${f.name}`}
                    value={formDraft[f.name] ?? ''}
                    disabled={readOnly}
                    onChange={(v) => setFormDraft((d) => ({ ...d, [f.name]: v }))}
                  />
                  <Button disabled={readOnly} data-testid={`documents-pdf-form-save-${f.name}`} onClick={() => saveFormField(f.name)}>
                    Save field
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small" data-testid="documents-pdf-form-unavailable" style={{ margin: '6px 0 0' }}>
            {body.formFillReason || FORM_FILL_UNAVAILABLE}
          </p>
        )}
      </div>

      <div className="row" style={{ gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 320px', minWidth: 280 }}>
          {previewUrl ? (
            <iframe
              title="PDF preview"
              data-testid="documents-pdf-preview"
              src={previewUrl}
              style={{ width: '100%', height: 420, border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface)' }}
            />
          ) : (
            <p role="status" className="muted">
              No PDF bytes to preview.
            </p>
          )}
        </div>
        <aside
          data-testid="documents-pdf-sidebar"
          style={{ flex: '0 1 240px', border: '1px solid var(--border)', borderRadius: 4, padding: 8 }}
        >
          <p className="muted small" style={{ marginTop: 0 }}>
            {body.pageCount} page{body.pageCount === 1 ? '' : 's'} · {body.annotations.length} mark
            {body.annotations.length === 1 ? '' : 's'} · {body.signatures.length} stamp
            {body.signatures.length === 1 ? '' : 's'}
          </p>
          <p className="muted small">Original bytes preserved. Working copy updates only when you Apply to PDF.</p>
          <ul data-testid="documents-pdf-ann-list" style={{ margin: 0, paddingLeft: 18, fontSize: '0.9rem' }}>
            {body.annotations.map((a) => (
              <li key={a.id} data-testid={`documents-pdf-ann-${a.id}`}>
                {a.kind}
                {a.text ? `: ${a.text.slice(0, 40)}` : ''}
              </li>
            ))}
            {body.signatures.map((s) => (
              <li key={s.id} data-testid={`documents-pdf-sig-${s.id}`}>
                stamp{s.label ? `: ${s.label}` : ''}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {(status || busy) && (
        <p role="status" data-testid="documents-pdf-status" className="muted small">
          {status}
        </p>
      )}
    </div>
  )
}
