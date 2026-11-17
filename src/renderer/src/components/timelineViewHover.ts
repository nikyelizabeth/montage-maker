import { formatTime } from '../../../shared/timeline'
import { isHidden } from '../../../shared/montage/panelOpacity'
import { speedBadge } from '../../../shared/montage/speed'
import { STRETCH_FILLS, stretchLocked } from '../../../shared/montage/stretch'
import { stretchFillOf } from '../store/scenes'
import { FILTER_LABELS } from '../../../shared/types'
import { titleTip } from '../../../shared/titles'
import { markerTime } from '../../../shared/montage/markers'
import type { Marker } from '../../../shared/montage/markers'
import type { Project } from '../../../shared/types'
import type { Arrangement, Scene } from '../../../shared/montage/model'
import { panelLabel } from '../../../shared/montage/panelName'
import type { JoinMark, TimelineBlock, TimelineModel } from './timelineViewTypes'
import type { CollapsedSpan } from '../../../shared/sceneCollapse'
import type { MusicClip } from '../../../shared/montage/model'

const EDGE_PX = 6

export type HoverZoneFns = {
  inTexts: (y: number) => boolean
  inOverlays: (y: number) => boolean
  inBg: (y: number) => boolean
  inBgHdr: (y: number) => boolean
  inPanelsHdr: (y: number) => boolean
  inPanelsSummary: (y: number) => boolean
  inMusic: (y: number) => boolean
  inBottomHeader: (y: number) => boolean
  bottomGroupAt: (y: number) => 'music' | 'overlays' | 'text' | null
  textHover: (x: number, y: number) => { cursor: string; tip: string }
  ovHover: (x: number, y: number) => { cursor: string; tip: string }
  bgHover: (x: number, y: number) => { cursor: string; tip: string }
  rowAt: (y: number) => number
  joinNear: (x: number, y: number, r: number) => JoinMark | null
  markerAt: (x: number) => Marker | null
  musicAt: (x: number) => { m: { clip: MusicClip; start: number; crossfade: number }; edge: 'start' | 'end' | null } | null
  sceneEdgeAt: (x: number) => Scene | null
  headerCtl: (r: number) => { sub: string; btns: boolean; lockBtns?: boolean; trackBtns?: boolean }
  headerBtnAt: (x: number, lockBtns?: boolean, trackBtns?: boolean) => number
  laneFlagsAt?: (row: number) => { locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string }
  musicLaneFlags?: () => { locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string }
  timeAt: (x: number) => number
  xOf: (t: number) => number
}

export type TimelineHoverCtx = HoverZoneFns & {
  rulerH: number
  LABEL_W: number
  linkAxis: boolean
  editable: boolean
  showScenes: boolean
  bgHdrY: number
  bgOpen: boolean
  panelsOpen: boolean
  roll: boolean
  project: Project
  a: Arrangement
  model: TimelineModel
  spans: readonly CollapsedSpan[]
  selectedScenes?: string[]
  onSelectScenes?: (ids: string[]) => void
}

function hoverRuler(ctx: TimelineHoverCtx, x: number, y: number): { cursor: string; tip: string } | null {
  if (y >= ctx.rulerH) return null
  const mk = x > ctx.LABEL_W ? ctx.markerAt(x) : null
  return {
    cursor: mk ? 'grab' : 'col-resize',
    tip: mk
      ? `Marker${mk.name ? ` “${mk.name}”` : ''} at ${markerTime(mk.t)}${mk.note ? ` · ${mk.note}` : ''}. Click to jump${ctx.editable ? ', drag to move, right-click to edit' : ''}.`
      : 'Click or drag to move the playhead'
  }
}

function hoverBottomGroupHeader(ctx: TimelineHoverCtx, x: number, y: number): { cursor: string; tip: string } | null {
  if (!ctx.linkAxis || x > ctx.LABEL_W || !ctx.inBottomHeader(y)) return null
  const g = ctx.bottomGroupAt(y)
  return {
    cursor: 'pointer',
    tip:
      g === 'text'
        ? 'Text group (shown as Titles / Captions in Music Video). Click to fold or unfold it.'
        : g === 'overlays'
          ? 'Overlays group. Click to fold or unfold it.'
          : 'Music group. Click to fold or unfold it.'
  }
}

function hoverMusicRow(ctx: TimelineHoverCtx, x: number, y: number): { cursor: string; tip: string } | null {
  if (!ctx.inMusic(y)) return null
  const mix = ctx.project.render.audioMix
  if (x < ctx.LABEL_W) {
    const lockBtns = ctx.LABEL_W >= 150
    const trackBtns = ctx.LABEL_W >= 186
    const k = ctx.editable && ctx.LABEL_W >= 120 ? ctx.headerBtnAt(x, lockBtns, trackBtns) : -1
    const cursor = k >= 0 ? 'pointer' : 'default'
    const flags = ctx.musicLaneFlags?.() ?? {}
    if (k === 0) return { cursor, tip: mix?.musicMute ? 'Muted: click to unmute the music (same as the Mixer).' : 'Mute the music (same as the Mixer).' }
    if (k === 1) return { cursor, tip: mix?.musicSolo ? 'Soloed: click to unsolo the music.' : 'Solo the music: only soloed tracks are heard (same as the Mixer).' }
    if (k === 2) return { cursor, tip: flags.locked ? 'Lock track on: click to unlock the music lane.' : 'Lock track: music lane refuses inserts, trims, moves and deletes.' }
    if (k === 3) return { cursor, tip: flags.syncLock ? 'Sync lock on: music shifts with other sync-locked lanes.' : 'Sync lock: shift music with other sync-locked lanes on insert and extract.' }
    if (k === 4) return { cursor, tip: flags.hidden ? 'Hidden: click to show the music in Preview and export.' : 'Hide: silence the music in Preview and export (content kept).' }
    if (k === 5) return { cursor, tip: flags.color ? `Colour ${flags.color}: click to cycle or clear.` : 'Colour: click to set a named header colour (display only).' }
    return { cursor, tip: 'Music: the soundtrack under the montage.' }
  }
  const hit = ctx.musicAt(x)
  const track = hit && ctx.project.audio.find((t) => t.id === hit.m.clip.sourceId)
  const cursor = ctx.editable && hit?.edge ? 'ew-resize' : 'col-resize'
  const tip = hit
    ? [
        track ? titleTip(track, hit.m.clip) : 'Missing track',
        `${formatTime(hit.m.start)} · ${hit.m.clip.duration.toFixed(2)}s from ${formatTime(hit.m.clip.in)} in the track`,
        hit.m.crossfade > 0 ? `Crossfades in over ${hit.m.crossfade.toFixed(2)}s` : '',
        ctx.editable ? 'Click to select · drag an edge to trim · S splits · Delete removes · right-click to rename' : 'Right-click to rename'
      ]
        .filter(Boolean)
        .join('\n')
    : 'Click or drag to move the playhead'
  return { cursor, tip }
}

function hoverSceneStrip(ctx: TimelineHoverCtx, x: number, y: number): { cursor: string; tip: string } | null {
  if (!ctx.showScenes || y >= ctx.bgHdrY) return null
  if (x < ctx.LABEL_W) {
    return {
      cursor: ctx.editable ? 'pointer' : 'default',
      tip: ctx.editable
        ? `Dragging a scene's end ${ctx.roll ? 'rolls: the next scene gets shorter or longer, nothing else moves' : 'ripples: everything after it moves'}. Click to switch to ${ctx.roll ? 'ripple' : 'roll'}; hold Alt while dragging for ${ctx.roll ? 'ripple' : 'roll'}.`
        : 'Scenes'
    }
  }
  const s = ctx.editable ? ctx.sceneEdgeAt(x) : null
  if (!s) return null
  return {
    cursor: stretchLocked(s) ? 'not-allowed' : 'ew-resize',
    tip: stretchLocked(s)
      ? 'This scene belongs to the app and keeps its length.'
      : `Drag to make this scene longer or shorter (${ctx.roll ? 'roll: the next scene gives up or takes the time' : 'ripple: later scenes, texts and overlays move; music stays'}; Alt: ${ctx.roll ? 'ripple' : 'roll'}). When it gets longer, clips cut off at its end show again, then: ${STRETCH_FILLS.find((f) => f.value === stretchFillOf(ctx.a))!.label.toLowerCase()} (right-click to change).`
  }
}

function tipForBlock(ctx: TimelineHoverCtx, b: TimelineBlock, x: number): { cursor: string; tip: string } {
  const near =
    ctx.editable &&
    b.ref &&
    ((!b.early && Math.abs(ctx.xOf(b.x0) - x) <= EDGE_PX) || (!b.cut && Math.abs(ctx.xOf(b.x1) - x) <= EDGE_PX))
  const cursor = near ? 'ew-resize' : ctx.editable && b.ref ? 'grab' : 'default'
  const c = b.clip
  const tip = [
    b.item ? titleTip(b.item, c) : 'Black',
    `${formatTime(b.x0)} · ${(b.x1 - b.x0).toFixed(2)}s${c.hold > 0 ? ` (frozen ${c.hold.toFixed(2)}s)` : ''}${speedBadge(c) ? ` · ${speedBadge(c)}` : ''}`,
    c.look?.length ? `Filter: ${c.look.map((f) => FILTER_LABELS[f.name]).join(' + ')}` : '',
    c.dynamic ? `Flashing filters (${c.dynamic.options.length} looks)` : '',
    c.flip ? `Flipped (${c.flip})` : '',
    c.crop ? 'Cropped' : '',
    b.cut ? 'Cut off at the end of its scene' : '',
    b.opacity === undefined ? '' : isHidden(b) ? 'Panel hidden in this scene (opacity 0%; its sound still plays)' : `Panel opacity ${Math.round(b.opacity * 100)}% in this scene`,
    b.ref ? '' : 'Mirrors another panel: edit that panel instead'
  ]
    .filter(Boolean)
    .join('\n')
  return { cursor, tip }
}

function spanAt(spans: readonly CollapsedSpan[], t: number): CollapsedSpan | null {
  for (const s of spans) if (t >= s.from && t < s.to) return s
  return null
}

function blockAtRow(model: TimelineModel, row: TimelineBlock[] | undefined, t: number): TimelineBlock | null {
  if (!row) return null
  let lo = 0
  let hi = row.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (row[mid].x1 <= t) lo = mid + 1
    else hi = mid
  }
  const i = lo
  return i < row.length && row[i].x0 <= t ? row[i] : null
}

function hoverPanelLane(ctx: TimelineHoverCtx, x: number, y: number, r: number, join: JoinMark | null): { cursor: string; tip: string } {
  if (r >= 0 && x <= ctx.LABEL_W) {
    const cfg = ctx.project.panels[r]
    const hdr = ctx.headerCtl(r)
    const k = hdr.btns ? ctx.headerBtnAt(x, !!hdr.lockBtns, !!hdr.trackBtns) : -1
    const cursor = ctx.editable ? 'pointer' : 'default'
    const flags = ctx.laneFlagsAt?.(r) ?? {}
    if (k === 0)
      return {
        cursor,
        tip: cfg?.mute
          ? 'Muted: click to unmute this panel (sound and picture in Preview/export).'
          : 'Mute this panel: silence and omit its picture in Preview and export (same as the Mixer).'
      }
    if (k === 1)
      return {
        cursor,
        tip: cfg?.solo
          ? 'Soloed: click to unsolo this panel.'
          : 'Solo this panel: only soloed panels are heard and drawn (same as the Mixer).'
      }
    if (k === 2) return { cursor, tip: flags.locked ? `Lock track on: click to unlock ${panelLabel(r, cfg)}.` : `Lock track: ${panelLabel(r, cfg)} refuses inserts, trims, moves and deletes.` }
    if (k === 3) return { cursor, tip: flags.syncLock ? 'Sync lock on: this lane shifts with other sync-locked lanes.' : 'Sync lock: shift this lane with other sync-locked lanes on insert and extract.' }
    if (k === 4)
      return {
        cursor,
        tip: flags.hidden
          ? `Hidden: click to show ${panelLabel(r, cfg)} in Preview and export.`
          : `Hide: omit ${panelLabel(r, cfg)}’s picture from Preview and export (content kept).`
      }
    if (k === 5) return { cursor, tip: flags.color ? `Colour ${flags.color}: click to cycle or clear.` : 'Colour: click to set a named header colour (display only).' }
    return { cursor, tip: `${panelLabel(r, cfg)}${ctx.editable ? '. Double-click to rename · right-click for the panel menu.' : ''}` }
  }
  if (join) {
    return {
      cursor: 'default',
      tip: [join.label, ctx.editable && join.select ? 'Click to edit this transition: it is the "Transition in" of the clip after it. Drag to trim.' : '', join.scene && ctx.onSelectScenes ? 'Click to select the scene it leads into.' : '']
        .filter(Boolean)
        .join('\n')
    }
  }
  if (r < 0 || x <= ctx.LABEL_W) return { cursor: 'default', tip: '' }
  const t = ctx.timeAt(x)
  const hid = spanAt(ctx.spans, t)
  const b = hid ? null : blockAtRow(ctx.model, ctx.model.rows[r], t)
  const over = ctx.model.overs.find((o) => o.row === r && Math.abs(ctx.xOf(o.at) - x) <= 8)
  let cursor = 'default'
  let tip = ''
  if (over) {
    tip = `This panel runs past the end of its scene; the rest is cut off${over.hidden ? ` (${over.hidden} more clip${over.hidden === 1 ? '' : 's'} not shown)` : ''}. Remove or trim clips, or move them to another scene.`
  }
  if (b && !over) {
    const hit = tipForBlock(ctx, b, x)
    cursor = hit.cursor
    tip = hit.tip
  } else if (ctx.model.shorts.some((s) => s.row === r && t >= s.from && t <= s.to)) {
    tip = 'This panel has run out of clips here and shows the background'
  }
  return { cursor, tip }
}

/** Resolve timeline hover cursor and title from pointer position. */
export function resolveTimelineHover(ctx: TimelineHoverCtx, x: number, y: number): { cursor: string; tip: string } {
  const r = ctx.rowAt(y)
  const join = x > ctx.LABEL_W ? ctx.joinNear(x, y, r) : null
  const ruler = hoverRuler(ctx, x, y)
  if (ruler) return ruler
  const bottomHdr = hoverBottomGroupHeader(ctx, x, y)
  if (bottomHdr) return bottomHdr
  if (ctx.inTexts(y)) return ctx.textHover(x, y)
  if (ctx.inOverlays(y)) return ctx.ovHover(x, y)
  if (ctx.inBg(y)) return ctx.bgHover(x, y)
  if (ctx.inBgHdr(y)) {
    return {
      cursor: 'pointer',
      tip: `Backgrounds: the layers behind the panels, top layer first. Click to ${ctx.bgOpen ? 'fold them into one strip' : 'unfold them'} (view only)${ctx.editable ? ' · ⋯ adds layers, expands, resets' : ''}.`
    }
  }
  if (ctx.inPanelsHdr(y)) {
    return {
      cursor: 'pointer',
      tip: `Panels: the picture tracks. Click to ${ctx.panelsOpen ? 'fold them into a summary' : 'unfold them'} (view only; the export does not change).`
    }
  }
  if (ctx.inPanelsSummary(y) && x > ctx.LABEL_W) return { cursor: 'col-resize', tip: 'Folded panels: the coloured spans show where any panel has a clip. Click to move the playhead.' }
  const music = hoverMusicRow(ctx, x, y)
  if (music) return music
  const scene = hoverSceneStrip(ctx, x, y)
  if (scene) return scene
  return hoverPanelLane(ctx, x, y, r, join)
}
