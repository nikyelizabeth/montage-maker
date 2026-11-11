import { applyPatches } from 'immer'
import { parseIntent, runIntent, type IntentResult } from '../../../shared/intents'
import { checkViewIntent } from '../../../shared/viewIntentPolicy'
import * as store from './project'
import { runViewOps } from './ops'

/**
 * Editor side of a view's intent (D3.3b): runs through the store's own `edit()`/`undo()`/`redo()`, so it is one
 * undo step, `settle()` and `settlePicks()` run here and views only see the final patches the publisher sends.
 * `rev` is the revision last published. `panel` is what main says the sending window shows (DAW-CARRY-5): an intent
 * that panel may not send is refused before anything runs, and a music panel's edit is a `music`-scoped step.
 */
export function applyIntent(raw: unknown, rev: () => number, panel: string | null): IntentResult {
  const parsed = parseIntent(raw)
  if (!parsed) return { ok: false, reason: 'invalid' }
  const verdict = checkViewIntent(panel, parsed)
  if (!verdict.ok) return { ok: false, reason: 'invalid' }
  const scope = verdict.scope
  return runIntent(raw, {
    rev,
    edit: (label, recipe, opts) => store.edit(label, recipe, { ...opts, ...(scope ? { scope } : {}) }),
    ops: runViewOps,
    undo: store.undo,
    redo: store.redo,
    jumpTo: (stepId) => void store.jumpTo(stepId),
    applyPatches: (d, patches) => void applyPatches(d, patches)
  })
}
