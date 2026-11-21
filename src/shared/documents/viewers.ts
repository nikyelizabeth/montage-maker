/**
 * Safe read-only viewers (DOC-workspace + DOC-script-math-maps + DOC-pdf). TXT/Markdown/script may
 * edit when the project is writable; mind maps, math and PDF have their own edit modes; unknown
 * kinds stay view-only with an honest refusal (no active HTML/script execution except KaTeX output).
 */
import type { DocumentKind } from './model'
import type { TextFormat } from './textDocument'

export type SafeViewerMode =
  | 'edit-text'
  | 'view-text'
  | 'edit-mind-map'
  | 'view-mind-map'
  | 'edit-math'
  | 'view-math'
  | 'edit-pdf'
  | 'view-pdf'
  | 'unsupported'

export interface SafeViewerInfo {
  mode: SafeViewerMode
  format?: TextFormat
  /** Shown when mode is unsupported. */
  reason?: string
}

/** Decide how to present a document. Never enables arbitrary HTML/script execution. */
export function safeViewerFor(input: {
  kind: DocumentKind
  format?: TextFormat
  readOnlyProject: boolean
}): SafeViewerInfo {
  if (input.kind === 'text-document' || input.kind === 'script-document') {
    const format = input.format ?? (input.kind === 'script-document' ? 'script' : 'txt')
    if (input.readOnlyProject) return { mode: 'view-text', format }
    return { mode: 'edit-text', format }
  }
  if (input.kind === 'mind-map') {
    return { mode: input.readOnlyProject ? 'view-mind-map' : 'edit-mind-map' }
  }
  if (input.kind === 'math-document') {
    return { mode: input.readOnlyProject ? 'view-math' : 'edit-math' }
  }
  if (input.kind === 'pdf-document') {
    return { mode: input.readOnlyProject ? 'view-pdf' : 'edit-pdf' }
  }
  return {
    mode: 'unsupported',
    reason:
      'This document kind opens in its own studio when available. Documents workspace edits text, script, mind maps, math and PDF.'
  }
}

/** Markdown is rendered as escaped plain text in the first slice (no HTML). */
export function markdownPreviewSafe(text: string): string {
  return text.replace(/\r\n?/g, '\n')
}
