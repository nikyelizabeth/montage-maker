/**
 * Math / LaTeX document body (DOC-script-math-maps). Pure clean/validate only —
 * KaTeX rendering lives in mathRender.ts so Node tests and the renderer share one path.
 * DOCX MathML/OMML round-trip stays Documents depth (manager decision).
 */

/** Soft cap so a math doc cannot grow without bound inside the project envelope. */
export const MATH_LATEX_MAX = 20_000

export interface MathDocumentBody {
  /** LaTeX source (user-authored). Never store third-party HTML as authority. */
  latex: string
  /** Prefer display (block) KaTeX rendering when true. */
  displayMode: boolean
}

function cleanLatex(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.replace(/\r\n?/g, '\n')
  return s.length > MATH_LATEX_MAX ? s.slice(0, MATH_LATEX_MAX) : s
}

export function cleanMathBody(raw: unknown): MathDocumentBody {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<MathDocumentBody>
  return {
    latex: cleanLatex(r.latex ?? ''),
    displayMode: r.displayMode !== false
  }
}

export function defaultMathBody(latex = ''): MathDocumentBody {
  return cleanMathBody({ latex, displayMode: true })
}

export function mathFingerprint(body: MathDocumentBody): string {
  return `math|${body.displayMode ? 'd' : 'i'}|${body.latex.length}|${body.latex.slice(0, 64)}`
}
