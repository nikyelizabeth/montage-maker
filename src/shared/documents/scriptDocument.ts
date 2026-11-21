/**
 * Screenplay / script document helpers (DOC-script-math-maps, DC-1 first slice).
 * Pure classification + scene list for Documents workspace — does not replace video ScriptDialog
 * or caption tooling. Fountain-style line rules are implemented here without third-party SDKs.
 * Optional reuse of montage/text.splitScript for dialogue block previews stays call-site only.
 */

import { cleanTextBody, TEXT_DOCUMENT_MAX, type TextDocumentBody } from './textDocument'

export type ScriptElementKind =
  | 'scene-heading'
  | 'action'
  | 'character'
  | 'dialogue'
  | 'parenthetical'
  | 'transition'
  | 'empty'

export interface ScriptElement {
  kind: ScriptElementKind
  text: string
}

const SCENE = /^(INT\.|EXT\.|EST\.|I\/E\.|INT\/EXT\.|SCENE\s)/i
const TRANSITION = /^(FADE (IN|OUT)|CUT TO|DISSOLVE TO|SMASH CUT TO|MATCH CUT TO|WIPE TO)[:.]?$/i
const TRANSITION_END = /\sTO:$/i
const PAREN = /^\(.*\)$/
const ALL_CAPS = /^[A-Z0-9 .'\-()]+$/

/** True when a non-empty line looks like a character cue (ALL CAPS, not a scene/transition). */
function looksLikeCharacter(line: string): boolean {
  const t = line.trim()
  if (!t || t.length > 40) return false
  if (SCENE.test(t) || TRANSITION.test(t) || TRANSITION_END.test(t)) return false
  if (PAREN.test(t)) return false
  return ALL_CAPS.test(t) && /[A-Z]/.test(t)
}

/**
 * Classify one screenplay line given the previous element kind (Fountain-style heuristics).
 * Blank → empty; INT./EXT. → scene-heading; TO: → transition; (… ) after character → parenthetical;
 * ALL CAPS short → character; after character/parenthetical → dialogue; else action.
 */
export function classifyScriptLine(line: string, prev: ScriptElementKind = 'empty'): ScriptElementKind {
  const raw = line.replace(/\r\n?/g, '\n')
  if (!raw.trim()) return 'empty'
  const t = raw.trim()
  if (SCENE.test(t)) return 'scene-heading'
  if (TRANSITION.test(t) || (TRANSITION_END.test(t) && t === t.toUpperCase())) return 'transition'
  if (PAREN.test(t) && (prev === 'character' || prev === 'dialogue' || prev === 'parenthetical')) return 'parenthetical'
  if (looksLikeCharacter(t) && prev !== 'character' && prev !== 'parenthetical') return 'character'
  if (prev === 'character' || prev === 'parenthetical' || prev === 'dialogue') {
    if (looksLikeCharacter(t)) return 'character'
    return 'dialogue'
  }
  return 'action'
}

/** Parse full script text into ordered elements (one per line). Caps at TEXT_DOCUMENT_MAX. */
export function parseScriptElements(text: string): ScriptElement[] {
  const src = text.replace(/\r\n?/g, '\n')
  const clipped = src.length > TEXT_DOCUMENT_MAX ? src.slice(0, TEXT_DOCUMENT_MAX) : src
  const lines = clipped.split('\n')
  const out: ScriptElement[] = []
  let prev: ScriptElementKind = 'empty'
  for (const line of lines) {
    const kind = classifyScriptLine(line, prev)
    out.push({ kind, text: line })
    if (kind !== 'empty') prev = kind
  }
  return out
}

/** Scene headings in order (trimmed), for a Documents scene list. */
export function scriptSceneList(text: string): string[] {
  return parseScriptElements(text)
    .filter((e) => e.kind === 'scene-heading')
    .map((e) => e.text.trim())
}

/** Typical next element after the user presses Enter (screenplay auto-format hint). */
export function suggestNextKind(prev: ScriptElementKind): ScriptElementKind {
  switch (prev) {
    case 'scene-heading':
      return 'action'
    case 'character':
      return 'dialogue'
    case 'parenthetical':
      return 'dialogue'
    case 'dialogue':
      return 'action'
    case 'transition':
      return 'scene-heading'
    case 'action':
      return 'action'
    default:
      return 'scene-heading'
  }
}

/** Script body shares the text-document envelope with format `script`. */
export function cleanScriptBody(raw: unknown): TextDocumentBody {
  const body = cleanTextBody(raw)
  return { ...body, format: 'script' }
}

export function defaultScriptBody(text = ''): TextDocumentBody {
  return cleanScriptBody({ format: 'script', text })
}
