import type { Arrangement, TextScript } from './model'
import type { TextBlock } from './model'
import { bakeFit, isScheduled, overrideOccurrence, scheduleOccurrences, scriptCues, scriptWindow } from './text'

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

// ---------- Editing from the timeline ----------

/**
 * A change to one text from a drag: top-level fields to set (undefined removes one) and optionally
 * one block's fields, so a drag on a 10,000-block script stores only what moved.
 */
export interface TrackEdit {
  patch: Partial<TextScript>
  block?: { index: number; duration?: number; at?: number }
}

const q = (v: number, fps: number): number => Math.round(v * fps) / fps
const clean = <T extends object>(o: T): T => {
  const out = { ...o } as Record<string, unknown>
  for (const [k, v] of Object.entries(out)) if (v === undefined) delete out[k]
  return out as T
}
/** Moves a range [from, to) by `dt` (not before 0); an open end stays open. */
function shiftRange<T extends { from?: number; to?: number }>(r: T, dt: number, fps: number): T {
  const from = r.from ?? 0
  const d = Math.max(dt, -from)
  return clean({ ...r, from: q(from + d, fps) || undefined, to: r.to !== undefined ? q(r.to + d, fps) : undefined })
}
/** A single block without repeats: its bar is that block, so trimming changes the block's length. */
const singleShot = (t: TextScript): boolean => t.blocks.length === 1 && !t.loop && (t.repeat ?? 1) <= 1

/** Dragging a whole text by `dt` seconds: its start, its fit range or its repeat range. Null: it can't move. */
export function moveText(t: TextScript, fps: number, dt: number): TrackEdit | null {
  if (t.locked) return null
  if (isScheduled(t)) {
    if (t.schedule.mode === 'once' && t.schedule.atScene !== undefined) return null
    return { patch: { schedule: shiftRange(t.schedule, dt, fps) } }
  }
  if (t.fit && t.scene === undefined) return { patch: { fit: shiftRange(t.fit, dt, fps) } }
  return { patch: { start: Math.max(0, q(t.start + dt, fps)) } }
}

/**
 * Dragging an edge of a whole text (`span`: its bar in frames). Plain texts: a single block's
 * length (and start), or where a script is cut off; fitted scripts: the fit range; repeating texts:
 * each appearance's length, or the range of a continuous one. Null: that edge can't be dragged.
 */
export function trimText(t: TextScript, span: { f0: number; f1: number }, a: Arrangement, fps: number, edge: 'start' | 'end', dt: number): TrackEdit | null {
  if (t.locked) return null
  const one = 1 / fps
  const start = span.f0 / fps
  const end = span.f1 / fps
  const toEnd = (v: number): number | undefined => (v >= a.duration - one / 2 ? undefined : v)
  if (isScheduled(t)) {
    const sc = t.schedule
    if (sc.mode === 'continuous' || sc.mode === 'whole') {
      if (edge === 'start') return { patch: { schedule: clean({ ...sc, from: Math.min(end - one, Math.max(0, q(start + dt, fps))) || undefined }) } }
      return { patch: { schedule: clean({ ...sc, to: toEnd(Math.max(start + one, q(end + dt, fps))) }) } }
    }
    if (edge === 'start') return null
    const o = scheduleOccurrences(t, a, fps).find((x) => !x.skipped && x.override?.duration === undefined)
    const len = sc.duration ?? (o ? (o.f1 - o.f0) / fps : one)
    return { patch: { schedule: { ...sc, duration: Math.max(one, q(len + dt, fps)) } } }
  }
  if (t.fit && t.scene === undefined) {
    if (edge === 'start') return { patch: { fit: clean({ ...t.fit, from: Math.min(end - one, Math.max(0, q(start + dt, fps))) || undefined }) } }
    return { patch: { fit: clean({ ...t.fit, to: toEnd(Math.max(start + one, q(end + dt, fps))) }) } }
  }
  const base = start - t.start
  if (edge === 'end') {
    const len = Math.max(one, q(end + dt, fps) - start)
    if (!singleShot(t)) return { patch: { span: q(len, fps) } }
    return { patch: { blocks: [{ ...t.blocks[0], duration: q(len, fps) }], ...(t.span !== undefined ? { span: q(len, fps) } : {}) } }
  }
  if (!singleShot(t)) return null
  const s0 = Math.min(end - one, Math.max(base, q(start + dt, fps)))
  const len = q(end - s0, fps)
  return { patch: { start: q(s0 - base, fps), blocks: [{ ...t.blocks[0], duration: len }], ...(t.span !== undefined ? { span: len } : {}) } }
}

/** Dragging one appearance (shifts only it) or one subtitle block with its own time. Null: it can't move on its own. */
export function moveItem(t: TextScript, item: TrackItem, fps: number, dt: number): TrackEdit | null {
  if (t.locked) return null
  if (item.occ !== undefined) {
    const shift = q((t.schedule?.overrides?.[item.occ]?.shift ?? 0) + dt, fps)
    return { patch: { schedule: overrideOccurrence(t, item.occ, { shift: shift || undefined }).schedule } }
  }
  const b = item.block !== undefined ? t.blocks[item.block] : undefined
  if (!b || b.at === undefined) return null
  return { patch: {}, block: { index: item.block!, at: Math.max(0, q(b.at + dt, fps)) } }
}

/** Dragging an edge of one appearance (its own length and shift) or of one block (its own length). */
export function trimItem(t: TextScript, item: TrackItem, fps: number, edge: 'start' | 'end', dt: number): TrackEdit | null {
  if (t.locked) return null
  const one = 1 / fps
  const len = (item.f1 - item.f0) / fps
  if (item.occ !== undefined) {
    const ov = t.schedule?.overrides?.[item.occ]
    if (edge === 'end') return { patch: { schedule: overrideOccurrence(t, item.occ, { duration: Math.max(one, q(len + dt, fps)) }).schedule } }
    const d = Math.min(dt, len - one)
    const shift = q((ov?.shift ?? 0) + d, fps)
    return { patch: { schedule: overrideOccurrence(t, item.occ, { shift: shift || undefined, duration: q(len - d, fps) }).schedule } }
  }
  const b = item.block !== undefined ? t.blocks[item.block] : undefined
  if (!b) return null
  if (edge === 'end') return { patch: {}, block: { index: item.block!, duration: Math.max(one, q(len + dt, fps)) } }
  if (b.at === undefined) return null
  const at = Math.max(0, q(b.at + Math.min(dt, len - one), fps))
  return { patch: {}, block: { index: item.block!, at, duration: q(len - (at - b.at), fps) } }
}

/** `edit` applied to a copy of `t` (the store applies the same fields to its draft). */
export function applyTrackEdit(t: TextScript, edit: TrackEdit): TextScript {
  const next = { ...t } as Record<string, unknown>
  for (const [k, v] of Object.entries(edit.patch)) {
    if (v === undefined) delete next[k]
    else next[k] = v
  }
  const out = next as unknown as TextScript
  if (edit.block) {
    const { index, ...fields } = edit.block
    out.blocks = out.blocks.map((b, i) => (i === index ? clean({ ...b, ...fields }) : b))
  }
  return out
}

/**
 * Splits a text at output frame `F` into two texts that show exactly as before: the first is cut at
 * `F`, the second starts where its first block did (a block showing at `F` is split into two timed
 * halves). Fitted scripts are given their fitted timing first. Repeating, looping or locked texts,
 * and a split with nothing on one side, give null.
 */
export function splitText(t: TextScript, a: Arrangement, fps: number, F: number, newId: string): [TextScript, TextScript] | null {
  if (t.locked || isScheduled(t) || t.loop || (t.repeat ?? 1) > 1) return null
  const s = t.fit && t.scene === undefined ? bakeFit(t, a, fps) : t
  const win = scriptWindow(s, a, fps)
  if (!win) return null
  const cues = scriptCues(s, a, fps)
  const firstCue = new Map<number, { f0: number; f1: number }>()
  for (const c of cues) if (!firstCue.has(c.block)) firstCue.set(c.block, c)
  const before: TextBlock[] = []
  const after: TextBlock[] = []
  let secondAt: number | null = null
  s.blocks.forEach((b, i) => {
    const c = firstCue.get(i)
    if (!c || c.f0 >= F) {
      // Shown after F (or never): goes on in the second text.
      if (c && secondAt === null) secondAt = c.f0
      after.push(b)
    } else if (c.f1 <= F) before.push(b)
    else {
      before.push({ ...b, duration: (F - c.f0) / fps })
      after.push({ ...b, duration: (c.f1 - F) / fps, ...(b.at !== undefined ? { at: undefined } : {}) })
      secondAt = F
    }
  })
  if (!before.length || !after.length || secondAt === null) return null
  const shift = (secondAt - win.lo) / fps
  const first: TextScript = { ...s, blocks: before, span: (F - win.lo) / fps }
  const second: TextScript = {
    ...s,
    id: newId,
    name: `${s.name} (2)`,
    start: q(s.start + shift, fps),
    blocks: after.map((b) => {
      const { at: _at, ...rest } = b
      return b.at !== undefined ? { ...rest, at: Math.max(0, q(b.at - shift, fps)) } : rest
    })
  }
  if (s.span !== undefined) second.span = q(s.span - shift, fps)
  else delete second.span
  delete second.source
  delete first.source
  return [first, second]
}

/** A copy over the original, with its own id, unlocked so it can be moved at once. */
export function duplicateText(t: TextScript, newId: string): TextScript {
  const { locked: _l, ...rest } = t
  return { ...rest, id: newId, name: `${t.name} copy` }
}
