import type React from 'react'
import type { ClipRef, MoveTarget } from '../../../shared/montage/edit'
import type { ClipInstance, MusicClip } from '../../../shared/montage/model'
import type { BackgroundRule } from '../../../shared/montage/background'
import type { LayerRow } from '../../../shared/montage/layerTrack'
import type { BgTarget } from '../store/backgrounds'
import type { StretchStart } from '../store/scenes'
import { spanAt } from '../../../shared/sceneCollapse'
import type { CollapsedSpan } from '../../../shared/sceneCollapse'
import type { TextPress, TimelineBlock, TimelineDrag, TimelineModel } from './timelineViewTypes'
import type { Layer, Arrangement } from '../../../shared/montage/model'
import type { TrackEdit } from '../../../shared/montage/textTrack'

const DRAG_PX = 4
const LABEL_SCROLL_PAD = 20

type SnapResult = { t: number; at: number | null }

export type TimelinePointerMoveCtx = {
  LABEL_W: number
  pps: number
  roll: boolean
  spans: readonly CollapsedSpan[]
  model: TimelineModel
  drag: React.MutableRefObject<TimelineDrag | null>
  timeAt: (x: number) => number
  rowAt: (y: number) => number
  snapTime: (t: number, alt: boolean, skip?: TimelineBlock) => SnapResult
  seek: (t: number) => void
  markerLanding: (id: string, t: number) => number
  requestDraw: () => void
  moveTarget: (x: number, y: number) => { target: MoveTarget | null; marker: { row: number; t: number } | null }
  allRefs: (a: Arrangement) => ClipRef[]
  a: Arrangement
  getSelection: () => { keys: ReadonlySet<string>; anchor: string | null }
  setSelection: (keys: Set<string> | Iterable<string>, anchor?: string | null) => void
  trimDrag: (id: string, ref: ClipRef, original: ClipInstance, edge: 'start' | 'end', delta: number) => void
  slipDrag: (id: string, ref: ClipRef, original: ClipInstance, delta: number) => void
  jlDrag: (id: string, ref: ClipRef, original: ClipInstance, side: 'in' | 'out', delta: number) => void
  textEdit: (press: TextPress, delta: number) => TrackEdit | null
  textEditLabel: (press: TextPress) => string
  editTextFields: (id: string, edit: TrackEdit, label: string, coalesce?: string) => void
  ovEdit: (layer: Layer, row: LayerRow, edge: 'start' | 'end' | null, delta: number) => Partial<Layer> | null
  setLayer: (id: string, patch: Partial<Layer>, label: string, coalesce?: string) => void
  moveBoundary: (original: BackgroundRule, unit: string, at: number, frame: number, fps: number) => BackgroundRule | null
  setBackground: (target: BgTarget, label: string, value: { mode: 'override'; value: BackgroundRule }, opts: { coalesce: string }) => void
  stretchSnap: (snap0: Arrangement, id: string, t: number) => SnapResult
  stretchDrag: (start: StretchStart, scene: string, delta: number, roll: boolean) => void
  trimMusicDrag: (id: string, original: MusicClip[], clip: string, edge: 'start' | 'end', delta: number) => void
  firstAfter: (row: TimelineBlock[], t: number) => number
  refKey: (ref: ClipRef) => string
  fps: number
}

function edgeAutoScroll(el: HTMLDivElement, x: number, LABEL_W: number): void {
  if (x < LABEL_W + LABEL_SCROLL_PAD || x > el.clientWidth - LABEL_SCROLL_PAD) el.scrollLeft += x < LABEL_W + LABEL_SCROLL_PAD ? -12 : 12
}

function dragMovePress(ctx: TimelinePointerMoveCtx, d: Extract<TimelineDrag, { kind: 'press' }>, x: number, y: number, el: HTMLDivElement): void {
  if (Math.hypot(x - d.x, y - d.y) < DRAG_PX) return
  const keys = ctx.getSelection().keys
  const refs = keys.has(d.block.key) ? ctx.allRefs(ctx.a).filter((r) => keys.has(ctx.refKey(r))) : [d.block.ref!]
  ctx.drag.current = { kind: 'move', refs, ...ctx.moveTarget(x, y) }
  el.style.cursor = 'grabbing'
}

function dragMoveTrim(ctx: TimelinePointerMoveCtx, d: Extract<TimelineDrag, { kind: 'trim' }>, x: number, alt: boolean): void {
  if (d.join) {
    if (Math.abs(x - d.x) < DRAG_PX) return
    d.join = undefined
  }
  const b = d.block
  const edgeT = d.edge === 'end' ? b.x1 : b.x0
  const s = ctx.snapTime(ctx.timeAt(x), alt, b)
  d.snapAt = s.at
  ctx.trimDrag(d.id, b.ref!, d.original, d.edge, s.t - edgeT)
}

function dragMoveMarquee(ctx: TimelinePointerMoveCtx, d: Extract<TimelineDrag, { kind: 'marquee' }>, x: number, y: number): void {
  d.t1 = ctx.timeAt(x)
  const r = ctx.rowAt(y)
  if (r >= 0) d.r1 = r
  d.moved ||= Math.hypot(x - d.x, y - d.y) >= DRAG_PX
  if (!d.moved) return
  const lo = Math.min(d.t0, d.t1)
  const hi = Math.max(d.t0, d.t1)
  const next = new Set(d.base)
  for (let rr = Math.min(d.r0, d.r1); rr <= Math.max(d.r0, d.r1); rr++) {
    const row = ctx.model.rows[rr]
    for (let i = ctx.firstAfter(row, lo); i < row.length && row[i].x0 < hi; i++) {
      if (row[i].ref && !spanAt(ctx.spans, row[i].x0)) next.add(row[i].key)
    }
  }
  ctx.setSelection(next, ctx.getSelection().anchor)
}

type DragEl = HTMLDivElement

function dragMoveText(ctx: TimelinePointerMoveCtx, el: DragEl, d: Extract<TimelineDrag, { kind: 'text' }>, x: number, alt: boolean): void {
  if (!d.moved && Math.abs(x - d.x) < DRAG_PX) return
  d.moved = true
  const p = d.press
  const box = p.item ?? p.span
  const ref = box ? (p.edge === 'end' ? box.f1 : box.f0) / ctx.fps : 0
  const s = ctx.snapTime(ref + (x - d.x) / ctx.pps, alt)
  d.snapAt = s.at
  const edit = ctx.textEdit(p, s.t - ref)
  if (edit) ctx.editTextFields(p.text.id, edit, ctx.textEditLabel(p), `text-drag:${d.id}`)
  el.style.cursor = p.edge ? 'ew-resize' : 'grabbing'
}

function dragMoveLayer(ctx: TimelinePointerMoveCtx, el: DragEl, d: Extract<TimelineDrag, { kind: 'layer' }>, x: number, alt: boolean): void {
  if (!d.moved && Math.abs(x - d.x) < DRAG_PX) return
  d.moved = true
  const ref = (d.edge === 'end' ? d.row.span!.f1 : d.row.span!.f0) / ctx.fps
  const s = ctx.snapTime(ref + (x - d.x) / ctx.pps, alt)
  d.snapAt = s.at
  const patch = ctx.ovEdit(d.layer, d.row, d.edge, s.t - ref)
  if (patch) ctx.setLayer(d.layer.id, patch, d.edge ? 'Trim overlay' : 'Move overlay', `layer-drag:${d.id}`)
  el.style.cursor = d.edge ? 'ew-resize' : 'grabbing'
}

function dragMoveBgShift(ctx: TimelinePointerMoveCtx, el: DragEl, d: Extract<TimelineDrag, { kind: 'bgshift' }>, x: number, alt: boolean): void {
  if (!d.moved && Math.abs(x - d.x) < DRAG_PX) return
  d.moved = true
  const s = ctx.snapTime(ctx.timeAt(x), alt)
  d.snapAt = s.at
  const next = ctx.moveBoundary(d.original, d.unit, d.at, s.t * ctx.fps, ctx.fps)
  if (next) ctx.setBackground(d.target, 'Move background change', { mode: 'override', value: next }, { coalesce: `bg-shift:${d.id}` })
  el.style.cursor = 'ew-resize'
}

function dragMoveStretch(ctx: TimelinePointerMoveCtx, el: DragEl, d: Extract<TimelineDrag, { kind: 'stretch' }>, x: number, alt: boolean): void {
  if (!d.moved && Math.abs(x - d.x) < DRAG_PX) return
  d.moved = true
  const s0 = d.start.snapshot.scenes.find((s) => s.id === d.scene)
  if (s0) {
    const s = ctx.stretchSnap(d.start.snapshot, d.scene, ctx.timeAt(x))
    d.snapAt = s.at
    ctx.stretchDrag(d.start, d.scene, s.t - s0.start, ctx.roll !== alt)
  }
  el.style.cursor = 'ew-resize'
}

/** Active drag moves for the timeline scroller (extracted for complexity). */
export function applyTimelinePointerDrag(
  ctx: TimelinePointerMoveCtx,
  el: HTMLDivElement,
  d: TimelineDrag,
  x: number,
  y: number,
  e: React.PointerEvent<HTMLDivElement>
): void {
  if (d.kind !== 'scrub') edgeAutoScroll(el, x, ctx.LABEL_W)
  if (d.kind === 'scrub') ctx.seek(ctx.timeAt(x))
  else if (d.kind === 'marker') {
    if (!d.moved && Math.abs(x - d.x) < DRAG_PX) return
    d.moved = true
    d.to = ctx.markerLanding(d.id, ctx.timeAt(x))
    ctx.requestDraw()
  } else if (d.kind === 'press') dragMovePress(ctx, d, x, y, el)
  else if (d.kind === 'move') {
    Object.assign(d, ctx.moveTarget(x, y))
    el.style.cursor = d.target ? 'grabbing' : 'no-drop'
  } else if (d.kind === 'trim') dragMoveTrim(ctx, d, x, e.altKey)
  else if (d.kind === 'slip') {
    if (!d.moved && Math.abs(x - d.x) < DRAG_PX) return
    d.moved = true
    ctx.slipDrag(d.id, d.block.ref!, d.original, (x - d.x) / ctx.pps)
    el.style.cursor = 'ew-resize'
  } else if (d.kind === 'jl') {
    if (!d.moved && Math.abs(x - d.x) < DRAG_PX) return
    d.moved = true
    ctx.jlDrag(d.id, d.block.ref!, d.original, d.side, (x - d.x) / ctx.pps)
    el.style.cursor = 'ew-resize'
  } else if (d.kind === 'text') dragMoveText(ctx, el, d, x, e.altKey)
  else if (d.kind === 'layer') dragMoveLayer(ctx, el, d, x, e.altKey)
  else if (d.kind === 'bgshift') dragMoveBgShift(ctx, el, d, x, e.altKey)
  else if (d.kind === 'stretch') dragMoveStretch(ctx, el, d, x, e.altKey)
  else if (d.kind === 'mtrim') {
    const t = ctx.snapTime(ctx.timeAt(x), e.altKey).t
    ctx.trimMusicDrag(d.id, d.original, d.clip, d.edge, t - d.t0)
  } else if (d.kind === 'marquee') dragMoveMarquee(ctx, d, x, y)
}
