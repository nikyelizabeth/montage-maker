import { applyPatches } from 'immer'
import { runIntent, type IntentResult } from '../../../shared/intents'
import * as store from './project'
import { runViewOps } from './ops'

/**
 * Editor side of a view's intent (D3.3b): runs through the store's own `edit()`/`undo()`/`redo()`, so it is one
 * undo step, `settle()` and `settlePicks()` run here and views only see the final patches the publisher sends.
 * `rev` is the revision last published.
 */
export function applyIntent(raw: unknown, rev: () => number): IntentResult {
  return runIntent(raw, {
    rev,
    edit: (label, recipe, opts) => store.edit(label, recipe, opts),
    ops: runViewOps,
    undo: store.undo,
    redo: store.redo,
    applyPatches: (d, patches) => void applyPatches(d, patches)
  })
}
