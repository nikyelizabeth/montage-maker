/**
 * Documents math / LaTeX editor (DOC-script-math-maps). Authority is the latex string;
 * KaTeX (MIT) renders a preview only — never MathJax.
 */
import { useMemo } from 'react'
import 'katex/dist/katex.min.css'
import { MATH_LATEX_MAX, type MathDocumentBody } from '../../../../shared/documents/mathDocument'
import { renderMathHtml } from '../../../../shared/documents/mathRender'
import { TextArea } from '../../ui'
import { setMathLatex } from '../../store/documentsEdits'

export function MathEditor({
  documentId,
  body,
  readOnly
}: {
  documentId: string
  body: MathDocumentBody
  readOnly: boolean
}): React.JSX.Element {
  const rendered = useMemo(() => renderMathHtml(body), [body.latex, body.displayMode])

  return (
    <div className="documents-math" data-testid="documents-math">
      <TextArea
        label="LaTeX"
        data-testid="documents-math-latex"
        value={body.latex}
        disabled={readOnly}
        maxLength={MATH_LATEX_MAX}
        rows={6}
        spellCheck={false}
        placeholder="e.g. E = mc^2 or \\frac{a}{b}"
        style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'ui-monospace, Consolas, monospace' }}
        onChange={(v) => setMathLatex(documentId, v, body.displayMode)}
      />
      <div
        data-testid="documents-math-preview"
        className="documents-math-preview"
        style={{
          marginTop: 12,
          padding: 16,
          border: '1px solid var(--border)',
          borderRadius: 4,
          minHeight: 64,
          overflow: 'auto',
          // KaTeX uses currentColor — inherit theme text so dark/HC stay readable.
          color: 'var(--text)',
          background: 'var(--surface)'
        }}
        // KaTeX HTML only (MIT renderer); latex string remains the stored authority.
        dangerouslySetInnerHTML={{ __html: rendered.html || '<span class="muted">(empty)</span>' }}
      />
      {rendered.error && (
        <p role="status" className="muted small" data-testid="documents-math-error">
          {rendered.error}
        </p>
      )}
      <p className="muted small">
        {body.latex.length.toLocaleString()} / {MATH_LATEX_MAX.toLocaleString()}
      </p>
    </div>
  )
}
