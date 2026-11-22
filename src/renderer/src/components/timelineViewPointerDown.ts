import type React from 'react'
import type { ClipRef } from '../../../shared/montage/edit'
import type { MusicClip, Scene, Arrangement } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'
import type { AudioMix } from '../../../shared/types'
import { locate } from '../../../shared/montage/edit'
import { hasJL, jlOf, jlRefusal } from '../../../shared/montage/jl'
import { stretchLocked } from '../../../shared/montage/stretch'
import { spanAt } from '../../../shared/sceneCollapse'
import type { CollapsedSpan } from '../../../shared/sceneCollapse'
import type { Marker } from '../../../shared/montage/markers'
import type { StretchStart } from '../store/scenes'
import type { JoinMark, TimelineBlock, TimelineDrag, TimelineModel } from './timelineViewTypes'
import * as store from '../store/project'
import {
  addRowOpensMenu,
  bottomGroupBodyScrubs,
  clipTrimEdge,
  groupHeaderAction,
  isAdditiveSelect,
  isSlipModifier,
  jlEdgeAt,
  musicMixBtnEdit,
  nextSceneSelection,
  panelLabelBtnIndex,
  panelLaneBtnEdit,
  panelSoundBtnEdit,
  panelTrackBtnEdit,
  panelsSummaryScrubs,
  rulerBandKind
} from './timelineViewPointerDownHelpers'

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
  /** True when `y` is in the bottom strip of a panel row, where the J/L sound-edge handles live. */
  inJlBand: (y: number) => boolean
  timeAt: (x: number) => number
  xOf: (t: number) => number
  joinNear: (x: number, y: number, r: number) => JoinMark | null
  markerAt: (x: number) => Marker | null
  musicAt: (x: number) => { m: { clip: MusicClip; start: number }; edge: 'start' | 'end' | null } | null
  sceneEdgeAt: (x: number) => Scene | null
  headerCtl: (r: number) => { sub: string; btns: boolean; lockBtns: boolean; trackBtns?: boolean }
  headerBtnAt: (x: number, lockBtns?: boolean, trackBtns?: boolean) => number
  /** Toggle lane lock / sync lock for a panel row or the music lane (CE-sync-lock). */
  editLaneLock?: (target: 'music' | number, kind: 'lock' | 'sync', next: boolean, undoLabel: string) => void
  /** Hide / named colour for a panel row or the music lane (TL-track-state-b). */
  editLaneTrack?: (target: 'music' | number, kind: 'hide' | 'color', value: boolean | string, undoLabel: string) => void
  laneFlagsAt?: (row: number) => { locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string }
  musicLaneFlags?: () => { locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string }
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

function applyGroupHeaderAction(
  action: ReturnType<typeof groupHeaderAction>,
  onAdd: () => void,
  onToggle: () => void,
  onToggleAll: () => void
): void {
  if (action === 'add') onAdd()
  else if (action === 'toggleAll') onToggleAll()
  else onToggle()
}

/** Add-track row or bottom music/overlays/text group. Returns true when handled. */
function pointerDownAddOrBottom(
  ctx: TimelinePointerDownCtx,
  el: HTMLDivElement,
  e: React.PointerEvent<HTMLDivElement>,
  x: number,
  y: number
): boolean {
  if (ctx.inAddRow(y)) {
    if (addRowOpensMenu(ctx.editable, x, ctx.LABEL_W)) ctx.addTrackMenu({ x: e.clientX, y: e.clientY - 8 })
    return true
  }
  const bg = ctx.bottomGroupAt(y)
  if (!bg) return false
  if (ctx.inBottomHeader(y)) {
    applyGroupHeaderAction(
      groupHeaderAction(ctx.editable, ctx.inHdrBtn(x), e.altKey),
      () => ctx.addToGroup(bg),
      () => ctx.toggleGroup(bg),
      () => ctx.toggleAllVideoGroups()
    )
  } else if (bottomGroupBodyScrubs(false, x, ctx.LABEL_W)) {
    scrubAt(ctx, el, e.pointerId, x)
  }
  return true
}

function pointerDownMusic(ctx: TimelinePointerDownCtx, el: HTMLDivElement, e: React.PointerEvent<HTMLDivElement>, x: number, y: number): boolean {
  if (!ctx.inMusic(y)) return false
  if (x < ctx.LABEL_W && ctx.editable && ctx.LABEL_W >= 120) {
    const lockBtns = ctx.LABEL_W >= 150
    const trackBtns = ctx.LABEL_W >= 186
    const k = ctx.headerBtnAt(x, lockBtns, trackBtns)
    const flags = ctx.musicLaneFlags?.() ?? {}
    const lane = panelLaneBtnEdit(k, { ...flags, label: 'Music' })
    if (lane && ctx.editLaneLock) {
      ctx.editLaneLock('music', lane.kind, lane.next, lane.undoLabel)
      return true
    }
    const track = panelTrackBtnEdit(k, { ...flags, label: 'Music' })
    if (track && ctx.editLaneTrack) {
      if (track.kind === 'hide') ctx.editLaneTrack('music', 'hide', track.next, track.undoLabel)
      else ctx.editLaneTrack('music', 'color', track.next, track.undoLabel)
      return true
    }
    const edit = musicMixBtnEdit(k, ctx.project.render.audioMix)
    if (edit) ctx.editMix(edit.label, edit.patch)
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

/** Marker drag or scrub on the ruler / empty music content. */
function pointerDownRulerBand(
  ctx: TimelinePointerDownCtx,
  el: HTMLDivElement,
  e: React.PointerEvent<HTMLDivElement>,
  x: number,
  y: number
): boolean {
  const mk = y < ctx.rulerH && x > ctx.LABEL_W ? ctx.markerAt(x) : null
  const kind = rulerBandKind({
    y,
    rulerH: ctx.rulerH,
    x,
    labelW: ctx.LABEL_W,
    hasMarker: !!mk,
    inMusic: ctx.inMusic(y)
  })
  if (kind === 'marker' && mk) {
    el.setPointerCapture(e.pointerId)
    ctx.drag.current = { kind: 'marker', id: mk.id, from: mk.t, to: mk.t, x, moved: false }
    return true
  }
  if (kind === 'scrub') {
    scrubAt(ctx, el, e.pointerId, x)
    return true
  }
  return false
}

/** Backgrounds band + bg/panels headers + panels summary scrub. */
function pointerDownVideoChrome(
  ctx: TimelinePointerDownCtx,
  el: HTMLDivElement,
  e: React.PointerEvent<HTMLDivElement>,
  x: number,
  y: number
): boolean {
  if (ctx.inBg(y)) {
    ctx.bgPointerDown(e, x, y)
    return true
  }
  if (ctx.inBgHdr(y)) {
    applyGroupHeaderAction(
      groupHeaderAction(ctx.editable, ctx.inHdrBtn(x), e.altKey),
      () => ctx.bgGroupMenu({ x: e.clientX - 150, y: e.clientY + 8 }),
      () => ctx.toggleBgGroup(),
      () => ctx.toggleAllVideoGroups()
    )
    return true
  }
  if (ctx.inPanelsHdr(y)) {
    applyGroupHeaderAction(
      groupHeaderAction(ctx.editable, ctx.inHdrBtn(x), e.altKey),
      () => ctx.addPanelFromTimeline(),
      () => ctx.togglePanels(),
      () => ctx.toggleAllVideoGroups()
    )
    return true
  }
  if (panelsSummaryScrubs(ctx.inPanelsSummary(y), x, ctx.LABEL_W)) {
    scrubAt(ctx, el, e.pointerId, x)
    return true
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
  const add = isAdditiveSelect(e.ctrlKey, e.metaKey, e.shiftKey)
  const click = (): void => {
    if (!s || !ctx.onSelectScenes) return
    ctx.onSelectScenes(nextSceneSelection(ctx.selectedScenes, s.id, add))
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

/** Panel label mute/solo. Returns true when the press was in the label column. */
function pointerDownLabelColumn(
  ctx: TimelinePointerDownCtx,
  e: React.PointerEvent<HTMLDivElement>,
  x: number,
  y: number
): boolean {
  if (x >= ctx.LABEL_W) return false
  const lr = ctx.rowAt(y)
  const hdr = lr >= 0 ? ctx.headerCtl(lr) : { btns: false, lockBtns: false, trackBtns: false, sub: '' }
  const k = panelLabelBtnIndex(lr, hdr.btns, ctx.headerBtnAt(x, hdr.lockBtns, hdr.trackBtns))
  if (lr >= 0) {
    const label = `panel ${lr + 1}`
    const flags = ctx.laneFlagsAt?.(lr) ?? {}
    const lane = panelLaneBtnEdit(k, { ...flags, label })
    if (lane && ctx.editLaneLock) {
      ctx.editLaneLock(lr, lane.kind, lane.next, lane.undoLabel)
      return true
    }
    const track = panelTrackBtnEdit(k, { ...flags, label })
    if (track && ctx.editLaneTrack) {
      if (track.kind === 'hide') ctx.editLaneTrack(lr, 'hide', track.next, track.undoLabel)
      else ctx.editLaneTrack(lr, 'color', track.next, track.undoLabel)
      return true
    }
  }
  const edit = panelSoundBtnEdit(k, lr, ctx.project.panels[lr])
  if (edit) ctx.editPanelSound(lr, edit.patch, edit.label)
  return true
}

/** J/L sound-edge handle under the pointer for a selected clip or one that already has a cut (null: none). */
function jlHandleAt(ctx: TimelinePointerDownCtx, b: TimelineBlock, x: number, y: number): 'in' | 'out' | null {
  const c = b.clip
  const sound = !!b.item && b.item.kind === 'video' && b.item.hasAudio !== false
  if (jlRefusal(c, sound)) return null
  if (!ctx.getSelection().keys.has(b.key) && !hasJL(c)) return null
  const o = jlOf(c)
  return jlEdgeAt({ x, xIn: ctx.xOf(b.x0 - o.audioIn), xOut: ctx.xOf(b.x1 + o.audioOut), edgePx: EDGE_PX, inBand: ctx.inJlBand(y) })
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
      const add = isAdditiveSelect(e.ctrlKey, e.metaKey, e.shiftKey)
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
    const jl = jlHandleAt(ctx, b, x, y)
    if (jl) {
      if (!ctx.getSelection().keys.has(b.key)) ctx.setSelection([b.key], b.key)
      ctx.drag.current = { kind: 'jl', id: ctx.nextDragId(), block: b, side: jl, original: { ...b.clip }, x, moved: false }
      return
    }
    const edge = clipTrimEdge({
      x,
      x0: ctx.xOf(b.x0),
      x1: ctx.xOf(b.x1),
      edgePx: EDGE_PX,
      early: !!b.early,
      cut: !!b.cut
    })
    if (edge) {
      const original = locate(store.getState().project.arrangement, b.ref)?.clip
      if (original) {
        if (!ctx.getSelection().keys.has(b.key)) ctx.setSelection([b.key], b.key)
        ctx.holdLength.current = ctx.duration
        const join = ctx.joinNear(x, y, r)?.select
        ctx.drag.current = { kind: 'trim', id: ctx.nextDragId(), block: b, edge, original: { ...original }, snapAt: null, x, join }
        return
      }
    }
    if (isSlipModifier(e.altKey, e.ctrlKey, e.metaKey, e.shiftKey)) {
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
  const add = isAdditiveSelect(e.ctrlKey, e.metaKey, e.shiftKey)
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
  if (pointerDownAddOrBottom(ctx, el, e, x, y)) return
  if (ctx.inTexts(y)) return ctx.textPointerDown(e, x, y)
  ctx.textFocus.current = false
  if (ctx.inOverlays(y)) return ctx.ovPointerDown(e, x, y)
  if (pointerDownMusic(ctx, el, e, x, y)) return
  if (pointerDownRulerBand(ctx, el, e, x, y)) return
  if (pointerDownVideoChrome(ctx, el, e, x, y)) return
  if (pointerDownSceneStrip(ctx, el, e, x, y)) return
  if (pointerDownLabelColumn(ctx, e, x, y)) return
  pointerDownPanelRow(ctx, el, e, x, y)
}
