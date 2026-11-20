/**
 * Timeline view state (pure): what a person sets up on the Timeline that is not part of the project — zoom, scroll,
 * hidden panel rows, row height, label column width, density, waveform vertical zoom and which text rows are expanded.
 * Kept per project by the editor and shared with the detached Timeline window (`UiState.timelineView`). Never stored
 * in the project and never read by export. Everything a pop-out sends is untrusted, so `parseTimelineView` is strict
 * and bounded.
 */
import { GROUP_ORDER, isRowDensity, type GroupId, type RowDensity } from './timelineLayout'

/** Vertical waveform zoom (display only; never gain). Bounds match store/waveformMeters. */
export const WAVEFORM_ZOOM_MIN = 1
export const WAVEFORM_ZOOM_MAX = 8
export const WAVEFORM_ZOOM_DEFAULT = 1
export const clampWaveformZoomView = (z: number): number =>
  Number.isFinite(z) ? Math.max(WAVEFORM_ZOOM_MIN, Math.min(WAVEFORM_ZOOM_MAX, Math.round(z * 100) / 100)) : WAVEFORM_ZOOM_DEFAULT

export const LABEL_W_MIN = 46
export const LABEL_W_MAX = 240
export const LABEL_W_DEFAULT = 150
/** Combined Studio default label column; a width the person set (anything but the plain default) wins. */
export const LABEL_W_COMBINED_DEFAULT = 200
export const combinedLabelW = (w: number): number => {
  const c = clampLabelW(w)
  return c === LABEL_W_DEFAULT ? LABEL_W_COMBINED_DEFAULT : c
}
/**
 * @deprecated Use `timelinePanelLabel` from `montage/panelName` (one source for Video + Music Video).
 * Kept as a thin wrapper so older Combined callers keep compiling until they switch.
 */
export const combinedPanelName = (row: number, customName: string | undefined, fallback: string): string =>
  customName && customName.trim() ? fallback : row <= 0 ? 'Main' : row === 1 ? 'B-roll' : `B-roll ${row}`
/** Combined Studio group wording (display only; real group names stay in tooltips). */
export const combinedGroupName = (real: string): string => (real === 'Text' ? 'Titles / Captions' : real)
/** Row-height step bounds (a 1.25 factor per step; fractions come from dragging). */
export const ROW_STEP_MIN = -8
export const ROW_STEP_MAX = 8
/** Caps that keep a hostile or buggy sender from filling memory or storage. */
export const MAX_HIDDEN_ROWS = 256
export const MAX_EXPANDED = 2000
const MAX_ID_LEN = 200
const MAX_ROW = 100_000
const MAX_ZOOM = 1e7
const MAX_SCROLL = 1e9
/** Projects whose view state is kept in local storage before the oldest are dropped. */
export const VIEW_KEEP = 200

export interface TimelineViewState {
  /** Pixels per second, or null for "fit the whole montage". */
  zoom: number | null
  /** Horizontal scroll in pixels. */
  scrollX: number
  /** Panel rows the person hid (ascending, unique). */
  hiddenRows: number[]
  /** Row height step (1.25 factor per step; 0 is the density's own height). */
  rowStep: number
  /** Width of the track label column in pixels. */
  labelW: number
  density: RowDensity
  /** Ids of texts whose appearance/block rows are shown. */
  expanded: string[]
  /** Groups the person folded (view only; never changes export). */
  collapsedGroups: GroupId[]
  /** Storyboard mode: scene tiles (default) or the outline. */
  sbMode: 'tiles' | 'outline'
  /** Outline entries the person opened: a scene id, or `<scene id>|<section>` for its Panels/Text/Backgrounds/Overlays. */
  sbOpen: string[]
  /**
   * Vertical zoom of soundtrack (and other) waveforms drawn on the timeline. Display only — never changes gain
   * or clip audio. 1 = natural; up to 8 enlarges quiet detail (clipped to the clip half-height).
   */
  waveformZoom: number
}

export const defaultTimelineView = (): TimelineViewState => ({
  collapsedGroups: [],
  sbMode: 'tiles',
  sbOpen: [],
  zoom: null,
  scrollX: 0,
  hiddenRows: [],
  rowStep: 0,
  labelW: LABEL_W_DEFAULT,
  density: 'normal',
  expanded: [],
  waveformZoom: WAVEFORM_ZOOM_DEFAULT
})

export const clampLabelW = (w: number): number => (Number.isFinite(w) ? Math.max(LABEL_W_MIN, Math.min(LABEL_W_MAX, Math.round(w))) : LABEL_W_DEFAULT)
export const clampRowStep = (s: number): number => (Number.isFinite(s) ? Math.max(ROW_STEP_MIN, Math.min(ROW_STEP_MAX, Math.round(s * 100) / 100)) : 0)

/** The row step that makes rows `target` px high when `base` px is the density's own height. */
export const stepForHeight = (base: number, target: number): number =>
  base > 0 && target > 0 && Number.isFinite(base) && Number.isFinite(target) ? clampRowStep(Math.log(target / base) / Math.log(1.25)) : 0

const num = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null)

/** Distinct row numbers, ascending, or null when the list is too long or holds anything but small whole numbers. */
function parseHiddenRows(h: unknown): number[] | null {
  if (!Array.isArray(h) || h.length > MAX_HIDDEN_ROWS) return null
  const set = new Set<number>()
  for (const r of h) {
    if (typeof r !== 'number' || !Number.isSafeInteger(r) || r < 0 || r > MAX_ROW) return null
    set.add(r)
  }
  return [...set].sort((a, b) => a - b)
}

/** Distinct short strings in first-seen order, or null when the list is too long or holds anything else. */
function parseIdList(e: unknown): string[] | null {
  if (!Array.isArray(e) || e.length > MAX_EXPANDED) return null
  const set = new Set<string>()
  for (const id of e) {
    if (typeof id !== 'string' || id.length > MAX_ID_LEN) return null
    set.add(id)
  }
  return [...set]
}

/**
 * A complete, well-formed view state from untrusted input, or null when any field is out of range or too large.
 * Missing fields take their defaults so an older sender keeps working.
 */
export function parseTimelineView(value: unknown): TimelineViewState | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const o = value as Record<string, unknown>
  const d = defaultTimelineView()
  if (o['zoom'] !== undefined && o['zoom'] !== null) {
    const z = num(o['zoom'], 1e-6, MAX_ZOOM)
    if (z === null) return null
    d.zoom = z
  }
  if (o['scrollX'] !== undefined) {
    const s = num(o['scrollX'], 0, MAX_SCROLL)
    if (s === null) return null
    d.scrollX = s
  }
  if (o['hiddenRows'] !== undefined) {
    const rows = parseHiddenRows(o['hiddenRows'])
    if (!rows) return null
    d.hiddenRows = rows
  }
  if (o['rowStep'] !== undefined) {
    const s = num(o['rowStep'], ROW_STEP_MIN, ROW_STEP_MAX)
    if (s === null) return null
    d.rowStep = clampRowStep(s)
  }
  if (o['labelW'] !== undefined) {
    const w = num(o['labelW'], LABEL_W_MIN, LABEL_W_MAX)
    if (w === null) return null
    d.labelW = clampLabelW(w)
  }
  if (o['density'] !== undefined) {
    if (!isRowDensity(o['density'])) return null
    d.density = o['density']
  }
  if (o['expanded'] !== undefined) {
    const ids = parseIdList(o['expanded'])
    if (!ids) return null
    d.expanded = ids
  }
  if (o['sbMode'] !== undefined) {
    if (o['sbMode'] !== 'tiles' && o['sbMode'] !== 'outline') return null
    d.sbMode = o['sbMode']
  }
  if (o['sbOpen'] !== undefined) {
    const ids = parseIdList(o['sbOpen'])
    if (!ids) return null
    d.sbOpen = ids
  }
  if (o['collapsedGroups'] !== undefined) {
    const c = o['collapsedGroups']
    if (!Array.isArray(c) || c.length > GROUP_ORDER.length) return null
    const set = new Set<GroupId>()
    for (const id of c) {
      if (typeof id !== 'string' || !GROUP_ORDER.includes(id as GroupId)) return null
      set.add(id as GroupId)
    }
    d.collapsedGroups = GROUP_ORDER.filter((id) => set.has(id))
  }
  if (o['waveformZoom'] !== undefined) {
    const z = num(o['waveformZoom'], WAVEFORM_ZOOM_MIN, WAVEFORM_ZOOM_MAX)
    if (z === null) return null
    d.waveformZoom = clampWaveformZoomView(z)
  }
  return d
}

/** Same state? (Used to skip redundant writes and publishes.) */
export function sameTimelineView(a: TimelineViewState, b: TimelineViewState): boolean {
  return (
    a.zoom === b.zoom &&
    a.scrollX === b.scrollX &&
    a.rowStep === b.rowStep &&
    a.labelW === b.labelW &&
    a.density === b.density &&
    a.waveformZoom === b.waveformZoom &&
    a.sbMode === b.sbMode &&
    a.sbOpen.length === b.sbOpen.length &&
    a.sbOpen.every((r, i) => r === b.sbOpen[i]) &&
    a.hiddenRows.length === b.hiddenRows.length &&
    a.hiddenRows.every((r, i) => r === b.hiddenRows[i]) &&
    a.expanded.length === b.expanded.length &&
    a.expanded.every((r, i) => r === b.expanded[i]) &&
    a.collapsedGroups.length === b.collapsedGroups.length &&
    a.collapsedGroups.every((r, i) => r === b.collapsedGroups[i])
  )
}

/** Keys to forget so at most `keep` projects' view state stays stored: the oldest in `order` (oldest first). */
export function pruneOrder(order: readonly string[], keep = VIEW_KEEP): { order: string[]; drop: string[] } {
  const seen = new Set<string>()
  const uniq: string[] = []
  for (let i = order.length - 1; i >= 0; i--) {
    if (!seen.has(order[i])) {
      seen.add(order[i])
      uniq.unshift(order[i])
    }
  }
  const drop = uniq.length > keep ? uniq.slice(0, uniq.length - keep) : []
  return { order: uniq.slice(drop.length), drop }
}
