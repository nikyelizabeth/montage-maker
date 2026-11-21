/**
 * KaTeX render helper (DOC-script-math-maps). MIT KaTeX only — never MathJax/GPL in product.
 * Callers may put the returned HTML into a trusted container; authority remains the latex string.
 */
import katex from 'katex'
import type { MathDocumentBody } from './mathDocument'

export interface MathRenderResult {
  ok: boolean
  /** KaTeX HTML when ok; escaped fallback text when not. */
  html: string
  error?: string
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Render LaTeX with KaTeX. throwOnError=false so a bad expression never crashes the UI. */
export function renderMathHtml(body: MathDocumentBody): MathRenderResult {
  const latex = body.latex.trim()
  if (!latex) return { ok: true, html: '' }
  try {
    const html = katex.renderToString(latex, {
      throwOnError: false,
      displayMode: body.displayMode,
      output: 'html',
      strict: 'ignore',
      trust: false,
      maxExpand: 1000,
      maxSize: 50
    })
    return { ok: true, html }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'render-failed'
    return { ok: false, html: `<span class="mm-math-error">${escapeHtml(latex)}</span>`, error: msg }
  }
}
