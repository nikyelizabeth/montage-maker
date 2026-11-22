/**
 * Pure helpers extracted from timelineViewPointerDown.ts (ARCH-complexity-renderer-src-components-timelineViewPointerDown-ts).
 * No React/DOM/store — covering tests load this module alone.
 */
import type { AudioMix } from '../../../shared/types'
import { TRACK_COLORS } from '../../../shared/musicUi'

/** Group / section header chrome: add/menu button vs Alt=toggle-all vs plain fold. */
export type GroupHeaderAction = 'add' | 'toggleAll' | 'toggle'

export function groupHeaderAction(editable: boolean, inHdrBtn: boolean, altKey: boolean): GroupHeaderAction {
  if (editable && inHdrBtn) return 'add'
  if (altKey) return 'toggleAll'
  return 'toggle'
}

/** Music-row mute (0) / solo (1) label-column buttons. Lock (2) / sync (3) / hide (4) / colour (5) are not mix patches. */
export function musicMixBtnEdit(
  k: number,
  mix: Partial<Pick<AudioMix, 'musicMute' | 'musicSolo'>> | undefined | null
): { label: string; patch: Partial<AudioMix> } | null {
  if (k === 0) return { label: mix?.musicMute ? 'Unmute the music' : 'Mute the music', patch: { musicMute: !mix?.musicMute } }
  if (k === 1) return { label: mix?.musicSolo ? 'Unsolo the music' : 'Solo the music', patch: { musicSolo: !mix?.musicSolo } }
  return null
}

/** Panel-row mute (0) / solo (1) label-column buttons. Lock (2) / sync (3) / hide (4) / colour (5) use other helpers. */
export function panelSoundBtnEdit(
  k: number,
  row: number,
  cfg: { mute?: boolean; solo?: boolean } | undefined | null
): { patch: object; label: string } | null {
  if (k !== 0 && k !== 1) return null
  if (k === 0) {
    return { patch: { mute: !cfg?.mute || undefined }, label: `${cfg?.mute ? 'Unmute' : 'Mute'} panel ${row + 1}` }
  }
  return { patch: { solo: !cfg?.solo || undefined }, label: `${cfg?.solo ? 'Unsolo' : 'Solo'} panel ${row + 1}` }
}

/** Panel/music lock (2) or sync-lock (3) header buttons (CE-sync-lock). */
export function panelLaneBtnEdit(
  k: number,
  opts: { locked?: boolean; syncLock?: boolean; label: string }
): { kind: 'lock' | 'sync'; next: boolean; undoLabel: string; aria: string } | null {
  if (k === 2) {
    const next = !opts.locked
    return {
      kind: 'lock',
      next,
      undoLabel: next ? `Lock ${opts.label}` : `Unlock ${opts.label}`,
      aria: next ? 'Lock track' : 'Unlock track'
    }
  }
  if (k === 3) {
    const next = !opts.syncLock
    return {
      kind: 'sync',
      next,
      undoLabel: next ? `Sync lock ${opts.label}` : `Clear sync lock on ${opts.label}`,
      aria: next ? 'Sync lock' : 'Clear sync lock'
    }
  }
  return null
}

/** Next named lane colour in the Mixer palette, or '' to clear after the last swatch. */
export function nextLaneColor(current: string | undefined, palette: readonly { hex: string }[] = TRACK_COLORS): string {
  if (!palette.length) return ''
  if (!current) return palette[0].hex
  const i = palette.findIndex((p) => p.hex.toLowerCase() === current.toLowerCase())
  if (i < 0) return palette[0].hex
  if (i >= palette.length - 1) return ''
  return palette[i + 1].hex
}

/** Hide (4) or colour (5) header buttons (TL-track-state-b). */
export function panelTrackBtnEdit(
  k: number,
  opts: { hidden?: boolean; color?: string; label: string; palette?: readonly { hex: string; name: string }[] }
):
  | { kind: 'hide'; next: boolean; undoLabel: string; aria: string }
  | { kind: 'color'; next: string; undoLabel: string; aria: string }
  | null {
  if (k === 4) {
    const next = !opts.hidden
    return {
      kind: 'hide',
      next,
      undoLabel: next ? `Hide ${opts.label}` : `Show ${opts.label}`,
      aria: next ? 'Hide lane' : 'Show lane'
    }
  }
  if (k === 5) {
    const next = nextLaneColor(opts.color, opts.palette ?? TRACK_COLORS)
    const named = next ? (opts.palette ?? TRACK_COLORS).find((p) => p.hex.toLowerCase() === next.toLowerCase())?.name : undefined
    return {
      kind: 'color',
      next,
      undoLabel: next ? `Colour ${opts.label}${named ? ` ${named}` : ''}` : `Clear colour on ${opts.label}`,
      aria: next ? `Lane colour ${named ?? next}` : 'Clear lane colour'
    }
  }
  return null
}

/** Label-column header button index, or -1 when the row has no mute/solo chrome. */
export function panelLabelBtnIndex(row: number, hasBtns: boolean, headerBtnAt: number): number {
  return row >= 0 && hasBtns ? headerBtnAt : -1
}

/**
 * Ruler / empty-music scrub after texts/overlays/music hits.
 * Marker only when the press is in the ruler content (not the label) and a marker is under x.
 */
export type RulerBandKind = 'marker' | 'scrub' | 'none'

export function rulerBandKind(opts: {
  y: number
  rulerH: number
  x: number
  labelW: number
  hasMarker: boolean
  inMusic: boolean
}): RulerBandKind {
  if (opts.y < opts.rulerH && opts.x > opts.labelW && opts.hasMarker) return 'marker'
  if (opts.y < opts.rulerH || (opts.inMusic && opts.x > opts.labelW)) return 'scrub'
  return 'none'
}

/** Bottom-group body: scrub only in the content column (not the label). */
export function bottomGroupBodyScrubs(inHeader: boolean, x: number, labelW: number): boolean {
  return !inHeader && x > labelW
}

/** Add-track row: open the menu only when editable and in the label column. */
export function addRowOpensMenu(editable: boolean, x: number, labelW: number): boolean {
  return editable && x <= labelW
}

/** Panels summary strip: scrub only in the content column. */
export function panelsSummaryScrubs(inSummary: boolean, x: number, labelW: number): boolean {
  return inSummary && x > labelW
}

/**
 * Clip edge under the pointer for trim: start, end, or neither.
 * early/cut edges are not trimmable (same guards as the prior inline check).
 */
export function clipTrimEdge(opts: {
  x: number
  x0: number
  x1: number
  edgePx: number
  early: boolean
  cut: boolean
}): 'start' | 'end' | null {
  const nearStart = Math.abs(opts.x0 - opts.x) <= opts.edgePx && !opts.early
  const nearEnd = Math.abs(opts.x1 - opts.x) <= opts.edgePx && !opts.cut
  if (nearEnd) return 'end'
  if (nearStart) return 'start'
  return null
}

/**
 * J/L sound-edge handle under the pointer: `xIn` / `xOut` are the screen x of the sound's start and end edges
 * (the clip edges when there is no offset). Only in the clip's bottom band; the nearer edge wins.
 */
export function jlEdgeAt(opts: { x: number; xIn: number; xOut: number; edgePx: number; inBand: boolean }): 'in' | 'out' | null {
  if (!opts.inBand) return null
  const dIn = Math.abs(opts.xIn - opts.x)
  const dOut = Math.abs(opts.xOut - opts.x)
  if (dIn > opts.edgePx && dOut > opts.edgePx) return null
  return dOut <= dIn ? 'out' : 'in'
}

/** Alt-only (no ctrl/meta/shift) slip gesture on a clip. */
export function isSlipModifier(altKey: boolean, ctrlKey: boolean, metaKey: boolean, shiftKey: boolean): boolean {
  return altKey && !ctrlKey && !metaKey && !shiftKey
}

/** Additive selection (ctrl/meta/shift). */
export function isAdditiveSelect(ctrlKey: boolean, metaKey: boolean, shiftKey: boolean): boolean {
  return ctrlKey || metaKey || shiftKey
}

/** Next scene-selection id list for a click (toggle in multi, clear when sole selected, else replace). */
export function nextSceneSelection(selected: readonly string[], id: string, additive: boolean): string[] {
  const on = selected.includes(id)
  if (additive) return on ? selected.filter((x) => x !== id) : [...selected, id]
  return on && selected.length === 1 ? [] : [id]
}
