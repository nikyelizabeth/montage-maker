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
 * - The video panels keep the D3 behaviour (any project path, operation batches); tightening them is separate work.
 */
export const MUSIC_PANELS: readonly string[] = ['arrangement', 'musicMixer', 'pianoRoll', 'transport']

export const isMusicPanel = (p: unknown): boolean => typeof p === 'string' && MUSIC_PANELS.includes(p)

export type IntentVerdict = { ok: true; scope?: 'music' } | { ok: false }

/** Whether a window showing `panel` (null: not a known pop-out) may run `intent` (already parsed by `parseIntent`). */
export function checkViewIntent(panel: string | null, intent: Intent): IntentVerdict {
  if (typeof panel !== 'string' || (!isPanel(panel) && !isMusicPanel(panel)) || panel === 'browser') return { ok: false }
  if (!isMusicPanel(panel)) return { ok: true }
  if (intent.kind === 'undo' || intent.kind === 'redo') return { ok: true }
  if (intent.kind !== 'edit') return { ok: false }
  for (const p of intent.patches) if (p.path[0] !== 'music') return { ok: false }
  return { ok: true, scope: 'music' }
}
