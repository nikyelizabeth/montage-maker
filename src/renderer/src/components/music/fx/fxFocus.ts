import { insertUnavailable, type MusicInsert } from '../../../../../shared/audioInserts'
import type { MusicSection } from '../../../../../shared/music/model'

/**
 * Which built-in effect the effect commands (Open effect editor, Bypass effect, Save effect preset…, Compare A/B) act on, and
 * the bridge from those commands to the editor that is on screen. View state only, never saved with the project.
 */

/** The effect whose editor the user has open (InsertStrip reports it), or null. `chain` is a track id or "@master". */
let openFx: { chain: string; insertId: string } | null = null

export function setOpenFx(chain: string, insertId: string | null): void {
  if (insertId) openFx = { chain, insertId }
  else if (openFx?.chain === chain) openFx = null
}
export function getOpenFx(): { chain: string; insertId: string } | null {
  return openFx
}

/** Inserts of a chain; null when the chain no longer exists. */
export function chainInserts(section: MusicSection, chain: string): readonly MusicInsert[] | null {
  if (chain === '@master') return section.master.inserts ?? []
  const t = section.tracks.find((x) => x.id === chain)
  return t ? t.inserts ?? [] : null
}

/**
 * The effect a command acts on: the open editor's effect while it still exists and can be edited, else the first editable
 * built-in effect of `fallbackChain` (the selected track, or the first track that plays sound). `insert` is null when that
 * chain has no editable effect (Open then shows the dialog to add one; the other commands do nothing).
 */
export function fxTarget(section: MusicSection, open: { chain: string; insertId: string } | null, fallbackChain: string | null): { chain: string; insert: MusicInsert | null } | null {
  if (open) {
    const ins = chainInserts(section, open.chain)?.find((i) => i.id === open.insertId)
    if (ins && !insertUnavailable(ins)) return { chain: open.chain, insert: ins }
  }
  if (!fallbackChain) return null
  const list = chainInserts(section, fallbackChain)
  if (!list) return null
  return { chain: fallbackChain, insert: list.find((i) => !insertUnavailable(i)) ?? null }
}

/** Editor actions a command can ask for; they need the editor on screen (its preset form, its A/B memory). */
export type FxEditorAction = 'save' | 'ab'
const editors = new Map<string, (a: FxEditorAction) => void>()
let pending: { insertId: string; action: FxEditorAction } | null = null

/** An open editor registers how it runs the actions (keyed by insert id); returns the unregister. */
export function registerFxEditor(insertId: string, run: (a: FxEditorAction) => void): () => void {
  editors.set(insertId, run)
  return () => { if (editors.get(insertId) === run) editors.delete(insertId) }
}
export function fxEditorShown(insertId: string): boolean {
  return editors.has(insertId)
}

/**
 * Runs `action` in the editor of `insertId`. When that editor is not on screen it is remembered and true is returned: the
 * caller opens the editor, which takes the action as it mounts (takeFxAction).
 */
export function requestFxAction(insertId: string, action: FxEditorAction): boolean {
  const run = editors.get(insertId)
  if (run) {
    run(action)
    return false
  }
  pending = { insertId, action }
  return true
}
export function takeFxAction(insertId: string): FxEditorAction | null {
  if (pending?.insertId !== insertId) return null
  const a = pending.action
  pending = null
  return a
}
