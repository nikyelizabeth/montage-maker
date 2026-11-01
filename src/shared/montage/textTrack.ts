import type { Arrangement, TextScript } from './model'
import { isScheduled, scheduleOccurrences, scriptCues } from './text'

/**
 * The timeline's text tracks (spec §19): one row per text, top first, and for an expanded text a
 * second row with its appearances (repeating texts) or blocks (scripts). Everything is worked out
 * from the texts' rules on the fly; nothing is copied into the project.
 */

/** Something drawn in a text row, in output frames [f0, f1). */
export interface TrackItem {
  f0: number
  f1: number
  /** Appearance id of a repeating text. */
  occ?: string
  /** Block index (0-based) of a script's showing. */
  block?: number
  /** A skipped appearance: listed (hatched), never shown. */
  skipped?: boolean
  /** An appearance with its own changes. */
  changed?: boolean
}

export interface TrackRow {
  text: string
  /** The expanded row under a text: its appearances or blocks, each editable on its own. */
  sub: boolean
  /** The whole text as one bar (main rows), or null when it never shows. */
  span: { f0: number; f1: number } | null
  /** Appearances (repeating texts) or block showings (others), sorted by start. */
  items: TrackItem[]
  /** What actually shows, sorted by start: a panel text is cut where a scene lacks its panel. */
  shows: TrackItem[]
  /** Longest item, so a visible range can be found when items overlap. */
  maxLen: number
}

/** A text can be expanded when it repeats or has more than one block. */
export const expandable = (t: TextScript): boolean => isScheduled(t) || t.blocks.length > 1

function itemsOf(t: TextScript, a: Arrangement, fps: number): TrackItem[] {
  if (isScheduled(t))
    return scheduleOccurrences(t, a, fps).map((o) => ({
      f0: o.f0,
      f1: o.f1,
      occ: o.id,
      ...(o.skipped ? { skipped: true } : {}),
      ...(o.override && Object.keys(o.override).some((k) => k !== 'skip') ? { changed: true } : {})
    }))
  return scriptCues(t, a, fps).map((c) => ({ f0: c.f0, f1: c.f1, block: c.block }))
}

/** Rows of the text band: texts top first (the last in the list draws on top), each followed by its expanded row. */
export function trackRows(a: Arrangement, fps: number, expanded: ReadonlySet<string>): TrackRow[] {
  const out: TrackRow[] = []
  const texts = a.texts ?? []
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i]
    const items = itemsOf(t, a, fps)
    const shows = isScheduled(t) ? scriptCues(t, a, fps).map((c) => ({ f0: c.f0, f1: c.f1, block: c.block })) : items
    let f0 = Number.POSITIVE_INFINITY
    let f1 = 0
    let maxLen = 0
    for (const it of items) {
      if (it.f0 < f0) f0 = it.f0
      if (it.f1 > f1) f1 = it.f1
      if (it.f1 - it.f0 > maxLen) maxLen = it.f1 - it.f0
    }
    const span = items.length ? { f0, f1 } : null
    out.push({ text: t.id, sub: false, span, items, shows, maxLen })
    if (expanded.has(t.id) && expandable(t)) out.push({ text: t.id, sub: true, span, items, shows, maxLen })
  }
  return out
}

/** First index whose item starts at or after frame `f`. */
function lowerBound(items: TrackItem[], f: number): number {
  let lo = 0
  let hi = items.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (items[m].f0 < f) lo = m + 1
    else hi = m
  }
  return lo
}

/** Indices [from, to) of the items that may be visible between frames `f0` and `f1`. */
export function visibleItems(row: TrackRow, f0: number, f1: number): [number, number] {
  return [lowerBound(row.items, f0 - row.maxLen), lowerBound(row.items, f1)]
}

/** Indices [from, to) of the showings between frames `f0` and `f1` (they never overlap). */
export function visibleShows(row: TrackRow, f0: number, f1: number): [number, number] {
  return [Math.max(0, lowerBound(row.shows, f0) - 1), lowerBound(row.shows, f1)]
}

/** Index of the item at frame `f` (the latest starting one where they overlap), or -1. */
export function itemAt(row: TrackRow, f: number): number {
  const items = row.items
  for (let i = lowerBound(items, f + 1) - 1; i >= 0 && items[i].f0 > f - row.maxLen - 1; i--) if (items[i].f1 > f) return i
  return -1
}

/** Index of the item whose edge is within `tol` frames of `f` ('start' or 'end'), preferring the closest, or null. */
export function edgeAt(row: TrackRow, f: number, tol: number): { index: number; edge: 'start' | 'end' } | null {
  const [from, to] = visibleItems(row, f - tol, f + tol + 1)
  let best: { index: number; edge: 'start' | 'end' } | null = null
  let dist = tol
  for (let i = from; i < to; i++) {
    const it = row.items[i]
    const ds = Math.abs(it.f0 - f)
    const de = Math.abs(it.f1 - f)
    if (de <= dist) {
      dist = de
      best = { index: i, edge: 'end' }
    }
    if (ds < dist) {
      dist = ds
      best = { index: i, edge: 'start' }
    }
  }
  return best
}
