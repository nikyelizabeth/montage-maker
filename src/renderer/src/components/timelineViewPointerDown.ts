import type React from 'react'
import type { ClipRef } from '../../../shared/montage/edit'
import type { MusicClip, Scene, Arrangement } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'
import type { AudioMix } from '../../../shared/types'
import { locate } from '../../../shared/montage/edit'
import { stretchLocked } from '../../../shared/montage/stretch'
import { spanAt } from '../../../shared/sceneCollapse'
import type { CollapsedSpan } from '../../../shared/sceneCollapse'
import type { Marker } from '../../../shared/montage/markers'
import type { StretchStart } from '../store/scenes'
import type { JoinMark, TimelineBlock, TimelineDrag, TimelineModel } from './timelineViewTypes'
import * as store from '../store/project'

const EDGE_PX = 6

export type TimelinePointerDownCtx = {
  editable: boolean
  LABEL_W: number
  showScenes: boolean
  bgHdrY: number
  blade: boolean
  roll: boolean
  zoom: number | null
  pps: number
  duration: number
  a: Arrangement
  model: TimelineModel
  spans: readonly CollapsedSpan[]
  music: { clip: MusicClip; start: number }[]
  selectedScenes: string[]
  onSelectScenes?: (ids: string[]) => void
  inAddRow: (y: number) => boolean
  bottomGroupAt: (y: number) => 'music' | 'overlays' | 'text' | null
  inBottomHeader: (y: number) => boolean
  inHdrBtn: (x: number) => boolean
  inTexts: (y: number) => boolean
  inOverlays: (y: number) => boolean
  inMusic: (y: number) => boolean
  inBg: (y: number) => boolean
  inBgHdr: (y: number) => boolean
  inPanelsHdr: (y: number) => boolean
  inPanelsSummary: (y: number) => boolean
  rulerH: number
  rowAt: (y: number) => number
  timeAt: (x: number) => number
  xOf: (t: number) => number
  joinNear: (x: number, y: number, r: number) => JoinMark | null
  markerAt: (x: number) => Marker | null
  musicAt: (x: number) => { m: { clip: MusicClip; start: number }; edge: 'start' | 'end' | null } | null
  sceneEdgeAt: (x: number) => Scene | null
  headerCtl: (r: number) => { sub: string; btns: boolean }
  headerBtnAt: (x: number) => number
  blockAt: (row: TimelineBlock[] | undefined, t: number) => TimelineBlock | null
  textPointerDown: (e: React.PointerEvent<HTMLDivElement>, x: number, y: number) => void
  ovPointerDown: (e: React.PointerEvent<HTMLDivElement>, x: number, y: number) => void
  bgPointerDown: (e: React.PointerEvent<HTMLDivElement>, x: number, y: number) => void
  addTrackMenu: (at: { x: number; y: number }) => void
  addToGroup: (g: 'music' | 'overlays' | 'text') => void
  toggleGroup: (g: 'music' | 'overlays' | 'text') => void
  toggleBgGroup: () => void
  togglePanels: () => void
  /** Alt+click section header: expand/collapse every video purpose group. */
  toggleAllVideoGroups: () => void
  addPanelFromTimeline: () => void
  bgGroupMenu: (at: { x: number; y: number }) => void
  editMix: (label: string, patch: Partial<AudioMix>, coalesce?: string) => void
  editPanelSound: (row: number, patch: object, label: string) => void
  project: Project
  seek: (t: number) => void
  selectMusic: (id: string | null) => void
  clearSelection: () => void
  setSelection: (keys: Iterable<string> | Set<string>, anchor?: string) => void
  getSelection: () => { keys: ReadonlySet<string>; anchor: string | null }
  splitAt: (t: number, mode?: 'all' | 'selected' | ClipRef) => number
  setPanelNote: (msg: string) => void
  startStretch: (id: string) => StretchStart
  setZoom: (z: number | null) => void
  setRoll: (f: (v: boolean) => boolean) => void
  holdLength: React.MutableRefObject<number>
  drag: React.MutableRefObject<TimelineDrag | null>
  textFocus: React.MutableRefObject<boolean>
  nextDragId: () => string
}

function scrubAt(ctx: TimelinePointerDownCtx, el: HTMLDivElement, pid: number, x: number): void {
  ctx.drag.current = { kind: 'scrub' }
  el.setPointerCapture(pid)
  ctx.seek(ctx.timeAt(x))
}

function pointerDownMusic(ctx: TimelinePointerDownCtx, el: HTMLDivElement, e: React.PointerEvent<HTMLDivElement>, x: number, y: number): boolean {
  if (!ctx.inMusic(y)) return false
  if (x < ctx.LABEL_W && ctx.editable && ctx.LABEL_W >= 120) {
    const k = ctx.headerBtnAt(x)
    const mix = ctx.project.render.audioMix
    if (k === 0) ctx.editMix(mix?.musicMute ? 'Unmute the music' : 'Mute the music', { musicMute: !mix?.musicMute })
    else if (k === 1) ctx.editMix(mix?.musicSolo ? 'Unsolo the music' : 'Solo the music', { musicSolo: !mix?.musicSolo })
    return true
  }
  if (x > ctx.LABEL_W && ctx.editable) {
    const hit = ctx.musicAt(x)
    if (hit) {
      el.setPointerCapture(e.pointerId)
      ctx.selectMusic(hit.m.clip.id)
      ctx.clearSelection()
      if (hit.edge) {
        ctx.holdLength.current = ctx.duration
        ctx.drag.current = {
          kind: 'mtrim',
          id: ctx.nextDragId(),
          clip: hit.m.clip.id,
          edge: hit.edge,
          original: ctx.music.map((m) => m.clip),
          t0: hit.edge === 'start' ? hit.m.start : hit.m.start + hit.m.clip.duration
        }
        return true
      }
      scrubAt(ctx, el, e.pointerId, x)
      return true
    }
    ctx.selectMusic(null)
  }
  return false
}

function pointerDownSceneStrip(
  ctx: TimelinePointerDownCtx,
  el: HTMLDivElement,
  e: React.PointerEvent<HTMLDivElement>,
  x: number,
  y: number
): boolean {
  if (!ctx.showScenes || y >= ctx.bgHdrY) return false
  if (x < ctx.LABEL_W) {
    if (ctx.editable) ctx.setRoll((v) => !v)
    return true
  }
  const t = ctx.timeAt(x)
  const into = ctx.joinNear(x, y, -1)?.scene
  const s = into ? ctx.a.scenes.find((sc) => sc.id === into) : ctx.a.scenes.find((sc) => t >= sc.start && t < sc.start + sc.duration)
  const add = e.ctrlKey || e.metaKey || e.shiftKey
  const click = (): void => {
    if (!s || !ctx.onSelectScenes) return
    const on = ctx.selectedScenes.includes(s.id)
    ctx.onSelectScenes(add ? (on ? ctx.selectedScenes.filter((id) => id !== s.id) : [...ctx.selectedScenes, s.id]) : on && ctx.selectedScenes.length === 1 ? [] : [s.id])
  }
  const edge = ctx.editable ? ctx.sceneEdgeAt(x) : null
  if (edge && !stretchLocked(edge)) {
    el.setPointerCapture(e.pointerId)
    ctx.holdLength.current = ctx.duration
    ctx.drag.current = { kind: 'stretch', start: ctx.startStretch(ctx.nextDragId()), scene: edge.id, x, moved: false, snapAt: null, click, zoom: ctx.zoom }
    ctx.setZoom(ctx.pps)
    return true
  }
  click()
  return true
}

function pointerDownPanelRow(
  ctx: TimelinePointerDownCtx,
  el: HTMLDivElement,
  e: React.PointerEvent<HTMLDivElement>,
  x: number,
  y: number
): void {
  const r = ctx.rowAt(y)
  if (r < 0) return
  ctx.selectMusic(null)
  const t = ctx.timeAt(x)
  const hiddenIn = spanAt(ctx.spans, t)
  if (hiddenIn) {
    el.setPointerCapture(e.pointerId)
    ctx.clearSelection()
    if (ctx.onSelectScenes) {
      const add = e.ctrlKey || e.metaKey || e.shiftKey
      const on = ctx.selectedScenes.includes(hiddenIn.id)
      ctx.onSelectScenes(add ? (on ? ctx.selectedScenes.filter((id) => id !== hiddenIn.id) : [...ctx.selectedScenes, hiddenIn.id]) : [hiddenIn.id])
    }
    ctx.seek(t)
    ctx.drag.current = { kind: 'scrub' }
    return
  }
  const b = ctx.blockAt(ctx.model.rows[r], t)
  if (ctx.blade && ctx.editable && b?.ref) {
    if (!ctx.splitAt(t, b.ref)) ctx.setPanelNote('The blade needs a spot inside the clip, not at its very edge')
    e.preventDefault()
    return
  }
  el.setPointerCapture(e.pointerId)
  if (b && ctx.editable && b.ref) {
    const nearStart = Math.abs(ctx.xOf(b.x0) - x) <= EDGE_PX && !b.early
    const nearEnd = Math.abs(ctx.xOf(b.x1) - x) <= EDGE_PX && !b.cut
    if (nearStart || nearEnd) {
      const original = locate(store.getState().project.arrangement, b.ref)?.clip
      if (original) {
        if (!ctx.getSelection().keys.has(b.key)) ctx.setSelection([b.key], b.key)
        ctx.holdLength.current = ctx.duration
        const join = ctx.joinNear(x, y, r)?.select
        ctx.drag.current = { kind: 'trim', id: ctx.nextDragId(), block: b, edge: nearEnd ? 'end' : 'start', original: { ...original }, snapAt: null, x, join }
        return
      }
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const original = locate(store.getState().project.arrangement, b.ref)?.clip
      if (original) {
        if (!ctx.getSelection().keys.has(b.key)) ctx.setSelection([b.key], b.key)
        ctx.drag.current = { kind: 'slip', id: ctx.nextDragId(), block: b, original: { ...original }, x, moved: false }
        return
      }
    }
    ctx.drag.current = { kind: 'press', block: b, x, y, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }
    if (!ctx.getSelection().keys.has(b.key) && !e.shiftKey && !e.ctrlKey) ctx.setSelection([b.key], b.key)
    return
  }
  if (b && !ctx.editable) {
    ctx.seek(t)
    ctx.drag.current = { kind: 'scrub' }
    return
  }
  if (!ctx.editable) return
  const add = e.ctrlKey || e.metaKey || e.shiftKey
  ctx.drag.current = { kind: 'marquee', t0: t, r0: r, t1: t, r1: r, base: add ? new Set(ctx.getSelection().keys) : new Set(), x, y, moved: false }
}

/** Timeline canvas primary-button press (extracted for complexity). */
export function handleTimelinePointerDown(
  ctx: TimelinePointerDownCtx,
  e: React.PointerEvent<HTMLDivElement>,
  el: HTMLDivElement,
  x: number,
  y: number
): void {
  if (ctx.inAddRow(y)) {
    if (ctx.editable && x <= ctx.LABEL_W) ctx.addTrackMenu({ x: e.clientX, y: e.clientY - 8 })
    return
  }
  const bg = ctx.bottomGroupAt(y)
  if (bg) {
    if (ctx.inBottomHeader(y)) {
      if (ctx.editable && ctx.inHdrBtn(x)) ctx.addToGroup(bg)
      else if (e.altKey) ctx.toggleAllVideoGroups()
      else ctx.toggleGroup(bg)
    } else if (x > ctx.LABEL_W) scrubAt(ctx, el, e.pointerId, x)
    return
  }
  if (ctx.inTexts(y)) return ctx.textPointerDown(e, x, y)
  ctx.textFocus.current = false
  if (ctx.inOverlays(y)) return ctx.ovPointerDown(e, x, y)
  if (pointerDownMusic(ctx, el, e, x, y)) return
  if (y < ctx.rulerH && x > ctx.LABEL_W) {
    const mk = ctx.markerAt(x)
    if (mk) {
      el.setPointerCapture(e.pointerId)
      ctx.drag.current = { kind: 'marker', id: mk.id, from: mk.t, to: mk.t, x, moved: false }
      return
    }
  }
  if (y < ctx.rulerH || (ctx.inMusic(y) && x > ctx.LABEL_W)) {
    scrubAt(ctx, el, e.pointerId, x)
    return
  }
  if (ctx.inBg(y)) return ctx.bgPointerDown(e, x, y)
  if (ctx.inBgHdr(y)) {
    if (ctx.editable && ctx.inHdrBtn(x)) ctx.bgGroupMenu({ x: e.clientX - 150, y: e.clientY + 8 })
    else if (e.altKey) ctx.toggleAllVideoGroups()
    else ctx.toggleBgGroup()
    return
  }
  if (ctx.inPanelsHdr(y)) {
    if (ctx.editable && ctx.inHdrBtn(x)) ctx.addPanelFromTimeline()
    else if (e.altKey) ctx.toggleAllVideoGroups()
    else ctx.togglePanels()
    return
  }
  if (ctx.inPanelsSummary(y) && x > ctx.LABEL_W) {
    scrubAt(ctx, el, e.pointerId, x)
    return
  }
  if (pointerDownSceneStrip(ctx, el, e, x, y)) return
  if (x < ctx.LABEL_W) {
    const lr = ctx.rowAt(y)
    const k = lr >= 0 && ctx.headerCtl(lr).btns ? ctx.headerBtnAt(x) : -1
    if (k >= 0) {
      const cfg = ctx.project.panels[lr]
      if (k === 0) ctx.editPanelSound(lr, { mute: !cfg?.mute || undefined }, `${cfg?.mute ? 'Unmute' : 'Mute'} panel ${lr + 1}`)
      else ctx.editPanelSound(lr, { solo: !cfg?.solo || undefined }, `${cfg?.solo ? 'Unsolo' : 'Solo'} panel ${lr + 1}`)
    }
    return
  }
  pointerDownPanelRow(ctx, el, e, x, y)
}
