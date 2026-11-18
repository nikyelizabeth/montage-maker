// DOM-only focus helpers for command-palette actions. Kept free of component imports so App can
// call them without pulling the Music studio (MusicInspector, Mixer) into the startup bundle.

export function focusClipField(testId: 'insp-clip-slip' | 'insp-clip-anchor' | 'insp-clip-gain' | 'insp-clip-fade-in' | 'insp-clip-fade-out'): string | null {
  const el = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
  if (!el) return 'Select one audio clip first. Its Clip fields are in the Inspector.'
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

/** DAW-E9b: "Stretch and pitch…" puts focus on the Stretch field (opening its Inspector group if it was folded). */
export function focusClipStretch(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="insp-clip-stretch-ratio"]')
  if (!el) return 'Select one audio clip first. Stretch & pitch is in its Clip Inspector.'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

/** FIX-DAW-E10: "Pitch correction…" puts focus on the Scale choice (opening its Inspector group if it was folded). */
export function focusClipTune(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="insp-clip-tune-scale"]')
  if (!el) return 'Select one audio clip first. Pitch correction is in its Clip Inspector.'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

export function focusPanLaw(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="mixer-pan-law"]')
  if (!el) return 'Open the Mixer to reach the Pan law choice on the Master strip.'
  const menu = el.closest('details')
  if (menu) menu.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

/** 1.6.14 Labs: Sample pencil… focuses the canvas (opens its Inspector group when folded). */
export function focusSamplePencil(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="sample-pencil-canvas"]')
  if (!el) return 'Enable Sample pencil in Settings → Labs, select one audio clip, then open its Clip Inspector.'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

/** 1.6.14 Labs: Record-safe… focuses the track Record-safe switch. */
export function focusRecordSafe(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="record-safe-lock"]')
  if (!el) return 'Enable Record-safe in Settings → Labs, select one audio track, then open its Track Inspector.'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

/** 1.6.14 Labs: Note repeat… opens Keys tab focus on the Note repeat switch. */
export function focusNoteRepeat(): string | null {
  window.dispatchEvent(new CustomEvent('mm-open-lower', { detail: 'keys' }))
  const el = document.querySelector<HTMLElement>('[data-testid="note-repeat-enabled"]')
  if (!el) return 'Enable Note repeat and 16 levels in Settings → Labs, then open the Keyboard tab.'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

/** 1.6.14 Labs: Automation follows clips… focuses the Track Inspector switch. */
export function focusAutomationFollow(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="automation-follow-switch"]')
  if (!el) return 'Enable Automation follows clips in Settings → Labs, select one audio track, then open its Track Inspector.'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

/** 1.6.14 Labs: Write automation to selection… focuses the Track Inspector write panel. */
export function focusAutomationWriteSelection(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="automation-write-current"]')
  if (!el) return 'Enable Write automation to selection in Settings → Labs, select one audio track, then open its Track Inspector.'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}
