import type { Intent } from './intents'
import { isPanel } from './workspace'

/**
 * DAW-CARRY-5: what a detached window may change, decided by the panel it shows. The main process names the panel from
 * its own window registry (never from the payload); the editor checks every intent against this before it runs.
 * Pure: no Electron, no React.
 *
 * - Music panels (Arrangement, Music mixer, Piano roll, Transport) may only write `Project.music`, as one `music`-scoped
 *   step of the single project history, plus Undo/Redo of that history. Never operation batches.
 * - The Browser (pop-out and extra Browser windows) and windows the registry doesn't know change nothing.
 * - DAW-CARRY-5c: the video panels may write only the top-level project keys their own components edit
 *   (`VIDEO_PANEL_ROOTS`, from the patch inventory in planning/reports/DAW-CARRY-5c.md). Jobs and Preview change nothing.
 *   Never `version`, `seed`, `requires`, `writerVersion`, `kinds` or `music` (the editor or Music Studio owns those).
 *   Operation batches only from the Timeline (the D3 path the editor re-plans as source 'view'; no other panel sends them).
 */
export const MUSIC_PANELS: readonly string[] = ['arrangement', 'musicMixer', 'pianoRoll', 'transport']

export const isMusicPanel = (p: unknown): boolean => typeof p === 'string' && MUSIC_PANELS.includes(p)

/** Top-level `Project` keys each video pop-out may patch. A panel missing here may not edit (nor undo/redo). */
export const VIDEO_PANEL_ROOTS: Readonly<Record<string, readonly string[]>> = {
  timeline: ['arrangement', 'media', 'audio', 'render', 'panels', 'layerMedia'],
  properties: ['arrangement', 'media', 'audio', 'render', 'panels', 'layerMedia', 'fonts', 'notes'],
  // Media and Music lists; merging duplicate files rewrites clip sources in the arrangement.
  library: ['media', 'audio', 'arrangement'],
  mixer: ['render', 'panels', 'audio', 'arrangement']
}

/** Video panels that may send operation batches. */
export const VIDEO_PANEL_OPS: readonly string[] = ['timeline']

export type IntentVerdict = { ok: true; scope?: 'music' } | { ok: false }

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)

/** Whether a window showing `panel` (null: not a known pop-out) may run `intent` (already parsed by `parseIntent`). */
export function checkViewIntent(panel: string | null, intent: Intent): IntentVerdict {
  if (typeof panel !== 'string' || (!isPanel(panel) && !isMusicPanel(panel)) || panel === 'browser') return { ok: false }
  // History panel may jump / undo / redo the shared session stack; it never patches the project.
  if (panel === 'history') return intent.kind === 'undo' || intent.kind === 'redo' || intent.kind === 'jump' ? { ok: true } : { ok: false }
  if (isMusicPanel(panel)) {
    if (intent.kind === 'undo' || intent.kind === 'redo' || intent.kind === 'jump') return { ok: true }
    if (intent.kind !== 'edit') return { ok: false }
    for (const p of intent.patches) if (p.path[0] !== 'music') return { ok: false }
    return { ok: true, scope: 'music' }
  }
  if (!has(VIDEO_PANEL_ROOTS, panel)) return { ok: false }
  const roots = VIDEO_PANEL_ROOTS[panel]
  if (intent.kind === 'undo' || intent.kind === 'redo' || intent.kind === 'jump') return { ok: true }
  if (intent.kind === 'ops') return VIDEO_PANEL_OPS.includes(panel) ? { ok: true } : { ok: false }
  for (const p of intent.patches) if (typeof p.path[0] !== 'string' || !roots.includes(p.path[0])) return { ok: false }
  return { ok: true }
}
