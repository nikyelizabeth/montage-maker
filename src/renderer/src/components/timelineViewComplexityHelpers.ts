/** Pure helpers extracted from TimelineView.tsx (ARCH-complexity-renderer-src-components-TimelineView-tsx). */

/** Overview strip preference stored in localStorage (`mm.timelineOverview`). */
export function overviewStorageFlag(on: boolean): '1' | '0' {
  return on ? '1' : '0'
}

/** True when clip keys or a music selection should show the selection tools group. */
export function timelineHasSelection(clipCount: number, musicSelected: boolean): boolean {
  return clipCount > 0 || musicSelected
}

/** Jump popover status text for the current match list. */
export function jumpMatchStatus(matchCount: number): string {
  if (!matchCount) return 'No match'
  const shown = matchCount >= 500 ? '500+' : String(matchCount)
  return `${shown} match${matchCount === 1 ? '' : 'es'}`
}

/** Split / Remove toolbar hints when only music is selected. */
export function timelineMusicOnlyHint(kind: 'split' | 'remove', musicSelected: boolean, clipCount: number): string | null {
  if (!(musicSelected && clipCount === 0)) return null
  return kind === 'split' ? 'split the selected music at the playhead' : 'remove the selected music clip'
}

export type EditKeyDecision =
  | { type: 'none' }
  | { type: 'textSplit' }
  | { type: 'textSkip' }
  | { type: 'textRemove' }
  | { type: 'textMissing' }
  | { type: 'textLocked' }
  | { type: 'bladeAll' }
  | { type: 'bladeMusic' }
  | { type: 'bladeSelected' }
  | { type: 'toggleBlade' }
  | { type: 'addMarker' }
  | { type: 'addKey' }
  | { type: 'removeMusic' }
  | { type: 'split' }
  | { type: 'removeSelected' }
  | { type: 'duplicate' }
  | { type: 'selectAll' }

export type EditKeyOpts = {
  editable: boolean
  k: string
  ctrl: boolean
  shift: boolean
  textFocused: boolean
  hasTextSel: boolean
  hasClipKeys: boolean
  /** Clip selection size; add-key requires exactly one clip (or a music selection). */
  clipKeyCount: number
  hasMusicSelection: boolean
  textExists: boolean
  textLocked: boolean
  focusMatchesTextOcc: boolean
}

/** Text-band S/Delete branch (only when text is focused and no clip keys). */
export function editKeyTextDecision(opts: EditKeyOpts): EditKeyDecision | null {
  const { k, ctrl } = opts
  if (!(opts.textFocused && opts.hasTextSel && !opts.hasClipKeys && (k === 's' || k === 'delete' || k === 'backspace') && !ctrl)) {
    return null
  }
  if (!opts.textExists) return { type: 'textMissing' }
  if (k === 's') return { type: 'textSplit' }
  if (opts.textLocked) return { type: 'textLocked' }
  if (opts.focusMatchesTextOcc) return { type: 'textSkip' }
  return { type: 'textRemove' }
}

/** Clip/music blade, marker, split, remove, duplicate, select-all branch. */
export function editKeyClipDecision(opts: EditKeyOpts): EditKeyDecision {
  const { k, ctrl, shift } = opts
  if (ctrl && (k === 'b' || (k === 'k' && shift))) {
    if (shift) return { type: 'bladeAll' }
    if (opts.hasMusicSelection && !opts.hasClipKeys) return { type: 'bladeMusic' }
    return { type: 'bladeSelected' }
  }
  if (k === 'c' && !ctrl) return { type: 'toggleBlade' }
  if (k === 'm' && !ctrl) return { type: 'addMarker' }
  if (k === 'k' && !ctrl && (opts.clipKeyCount === 1 || opts.hasMusicSelection)) return { type: 'addKey' }
  if ((k === 'delete' || k === 'backspace') && !ctrl && opts.hasMusicSelection && !opts.hasClipKeys) return { type: 'removeMusic' }
  if (k === 's' && !ctrl) return { type: 'split' }
  if ((k === 'delete' || k === 'backspace') && !ctrl) return { type: 'removeSelected' }
  if (k === 'd' && ctrl) return { type: 'duplicate' }
  if (k === 'a' && ctrl) return { type: 'selectAll' }
  return { type: 'none' }
}

/**
 * Pure edit-key decision (S/Delete/Ctrl+D/…); side effects stay in TimelineView.editKey.
 * Mirrors the previous if/else chain order.
 */
export function editKeyDecision(opts: EditKeyOpts): EditKeyDecision {
  if (!opts.editable) return { type: 'none' }
  return editKeyTextDecision(opts) ?? editKeyClipDecision(opts)
}
