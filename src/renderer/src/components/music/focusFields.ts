// DOM-only focus helpers for command-palette actions. Kept free of component imports so App can
// call them without pulling the Music studio (MusicInspector, Mixer) into the startup bundle.

export function focusClipField(testId: 'insp-clip-slip' | 'insp-clip-gain' | 'insp-clip-fade-in' | 'insp-clip-fade-out'): string | null {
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
