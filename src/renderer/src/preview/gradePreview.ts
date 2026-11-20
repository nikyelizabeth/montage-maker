/**
 * Session-only grade preview controls (before/after + intensity). Not stored in the project.
 * COLOUR-K5: Inspector Colour section and `clip.toggleColourBeforeAfter` toggle these.
 */

let split = false
let bypass = false
const listeners = new Set<() => void>()

const notify = (): void => {
  for (const fn of listeners) fn()
}

/** When true, preview draws the ungraded picture (before). */
export function gradeBypass(): boolean {
  return bypass
}

/** When true, preview draws ungraded | graded split. */
export function gradeSplitView(): boolean {
  return split
}

export function setGradeBypass(v: boolean): void {
  if (bypass === v) return
  bypass = v
  if (v) split = false
  notify()
}

export function setGradeSplitView(v: boolean): void {
  if (split === v) return
  split = v
  if (v) bypass = false
  notify()
}

export function toggleGradeBeforeAfter(): boolean {
  if (split) {
    setGradeSplitView(false)
    setGradeBypass(true)
  } else if (bypass) {
    setGradeBypass(false)
  } else {
    setGradeSplitView(true)
  }
  return split || bypass
}

export function subscribeGradePreview(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
