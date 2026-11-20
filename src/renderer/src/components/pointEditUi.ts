/**
 * Three/four-point edit UI session (CE-3pt-ui): program marks, drag ghost, and one-undo apply
 * helpers. Pure enough for unit tests; talks to oplayer via applyProjectOps. Does not mutate
 * montage core (CE-3pt-core owns pointEdit.ts).
 */
import { locate, rangeTarget, type ClipRef } from '../../../shared/montage/edit'
import { inferPoints, type PointMarks } from '../../../shared/montage/pointEdit'
import { markedRange, readMarks } from '../../../shared/montage/sourceMarks'
import type { Arrangement } from '../../../shared/montage/model'
import type { MediaItem, Project } from '../../../shared/types'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { applyProjectOps } from '../store/ops'
import { playheadNow } from '../store/keyframeEdits'
import { selectedRefs } from '../store/selection'
import { getSourceMonitorId } from '../store/sourceMonitor'
import * as store from '../store/project'
import { t } from '../store/i18n'

export type PointEditMode = 'insert' | 'overwrite' | 'replace' | 'fitToFill'

export interface ProgramMarks {
  in?: number
  out?: number
}

export interface PointEditGhost {
  mode: PointEditMode
  mediaId: string
  sceneId: string
  panelId: string
  /** Panel index for row highlight. */
  panelIndex: number
  timelineIn: number
  timelineOut: number
  srcIn: number
  srcOut: number
  /** When replace: the clip under the playhead/selection. */
  ref?: ClipRef
}

const POINT_EDIT_MIME = 'application/x-mm-point-edit'

let program: ProgramMarks = {}
let ghost: PointEditGhost | null = null
let armedMode: PointEditMode | null = null
/** Live drag payload (browsers hide getData until drop). */
let currentDrag: { mediaId: string; mode: PointEditMode } | null = null
const listeners = new Set<() => void>()

const bump = (): void => {
  for (const fn of listeners) fn()
}

export const onPointEditUi = (fn: () => void): (() => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const getProgramMarks = (): ProgramMarks => ({ ...program })
export const getPointEditGhost = (): PointEditGhost | null => ghost
export const getArmedPointEditMode = (): PointEditMode | null => armedMode

export function setProgramIn(t: number, fps: number): void {
  const snapped = Math.round(Math.max(0, t) * fps) / fps
  program = { ...program, in: snapped, out: program.out !== undefined && program.out - snapped >= 1 / fps ? program.out : undefined }
  bump()
}

export function setProgramOut(t: number, fps: number): void {
  const snapped = Math.round(Math.max(0, t) * fps) / fps
  program = { ...program, out: snapped, in: program.in !== undefined && snapped - program.in >= 1 / fps ? program.in : undefined }
  bump()
}

export function clearProgramMarks(): void {
  program = {}
  bump()
}

export function armPointEditMode(mode: PointEditMode | null): void {
  armedMode = mode
  if (!mode) ghost = null
  bump()
}

export function setPointEditGhost(next: PointEditGhost | null): void {
  ghost = next
  bump()
}

export function cancelPointEditPreview(): void {
  ghost = null
  armedMode = null
  currentDrag = null
  bump()
}

/** True when a drag carries the source-monitor point-edit payload. */
export const isPointEditDrag = (dt: DataTransfer | null): boolean =>
  !!dt && (dt.types.includes(POINT_EDIT_MIME) || currentDrag !== null)

export function startPointEditDrag(dt: DataTransfer, mediaId: string, mode: PointEditMode): void {
  const payload = { mediaId, mode }
  dt.setData(POINT_EDIT_MIME, JSON.stringify(payload))
  dt.setData('text/plain', mediaId)
  dt.effectAllowed = 'copy'
  currentDrag = payload
  armedMode = mode
  bump()
}

export function endPointEditDrag(): void {
  currentDrag = null
}

export function readPointEditDrag(dt: DataTransfer | null): { mediaId: string; mode: PointEditMode } | null {
  if (currentDrag) return currentDrag
  if (!dt) return null
  try {
    const raw = JSON.parse(dt.getData(POINT_EDIT_MIME) || 'null') as { mediaId?: unknown; mode?: unknown } | null
    if (!raw || typeof raw.mediaId !== 'string') return null
    const mode = raw.mode
    if (mode !== 'insert' && mode !== 'overwrite' && mode !== 'replace' && mode !== 'fitToFill') return null
    return { mediaId: raw.mediaId, mode }
  } catch {
    return null
  }
}

export function resolveTargetPanel(
  a: Arrangement,
  now: number,
  preferredPanelIndex: number | null
): { sceneId: string; panelId: string; panelIndex: number } | null {
  const sel = selectedRefs()[0] ?? null
  if (preferredPanelIndex !== null && preferredPanelIndex >= 0) {
    const scene = a.scenes.find((s) => now >= s.start - 1e-9 && now < s.start + s.duration + 1e-9) ?? a.scenes[0]
    if (!scene) return null
    const cell = scene.panels.find((p) => p.index === preferredPanelIndex)
    const panel = cell && cell.mirrorOf === null ? cell : scene.panels.find((p) => p.mirrorOf === null)
    if (!panel || panel.mirrorOf !== null) return null
    return { sceneId: scene.id, panelId: panel.id, panelIndex: panel.index }
  }
  const where = rangeTarget(a, now, sel)
  if (!where) return null
  const scene = a.scenes.find((s) => s.id === where.scene)
  const panel = scene?.panels.find((p) => p.id === where.panel)
  if (!scene || !panel) return null
  return { sceneId: scene.id, panelId: panel.id, panelIndex: panel.index }
}

/** Builds mark args from source item + program marks + playhead (3-point when Out missing). */
export function marksForEdit(
  item: MediaItem,
  fps: number,
  now: number,
  mode: PointEditMode
): { ok: true; marks: PointMarks; srcIn: number; srcOut: number; timelineIn: number; timelineOut: number } | { ok: false; reason: string } {
  const duration = item.naturalDuration
  const sm = readMarks(item.marks, duration)
  const range = markedRange(sm, duration)
  if (!range && (item.kind === 'video' || item.kind === 'gif')) {
    return { ok: false, reason: 'Mark a source In and Out in the source monitor first.' }
  }
  const srcIn = range?.start ?? 0
  const srcOut = range?.end ?? Math.max(srcIn + 1 / fps, duration && duration > 0 ? duration : srcIn + 1)
  const timelineIn = program.in ?? now
  let timelineOut = program.out
  if (timelineOut === undefined) {
    if (mode === 'fitToFill') return { ok: false, reason: 'Fit to fill needs a program Out (set it on the timeline, or drag a span).' }
    timelineOut = timelineIn + (srcOut - srcIn)
  }
  const inferred = inferPoints({ srcIn, srcOut, timelineIn, timelineOut }, fps)
  if (!inferred.ok) return { ok: false, reason: inferred.reason }
  return {
    ok: true,
    marks: { srcIn, srcOut, timelineIn, timelineOut },
    srcIn: inferred.result.srcIn,
    srcOut: inferred.result.srcOut,
    timelineIn: inferred.result.timelineIn,
    timelineOut: inferred.result.timelineOut
  }
}

export function previewGhostAt(
  project: Project,
  mediaId: string,
  mode: PointEditMode,
  panelIndex: number | null,
  now = playheadNow()
): { ok: true; ghost: PointEditGhost } | { ok: false; reason: string } {
  const item = project.media.find((m) => m.id === mediaId)
  if (!item) return { ok: false, reason: 'That media item is not in the project.' }
  const target = resolveTargetPanel(project.arrangement, now, panelIndex)
  if (!target) return { ok: false, reason: 'The timeline has no panel to edit yet.' }
  if (mode === 'replace') {
    const duration = item.naturalDuration
    const sm = readMarks(item.marks, duration)
    const range = markedRange(sm, duration)
    if (!range) return { ok: false, reason: 'Mark a source In and Out that matches this clip’s length at its speed.' }
    const sel = selectedRefs()[0]
    let ref: ClipRef | null = sel
    if (!ref) {
      const scene = project.arrangement.scenes.find((s) => s.id === target.sceneId)
      const panel = scene?.panels.find((p) => p.id === target.panelId)
      if (!scene || !panel) return { ok: false, reason: 'Select a clip (or park the playhead on one) to replace.' }
      const local = now - scene.start + panel.offset
      const hit = panel.clips.find((c) => local >= c.start - 1e-9 && local < c.start + c.duration - 1e-9)
      if (!hit) return { ok: false, reason: 'Select a clip (or park the playhead on one) to replace.' }
      ref = { scene: target.sceneId, panel: target.panelId, clip: hit.id }
    }
    const located = locate(project.arrangement, ref)
    if (!located) return { ok: false, reason: 'That clip is no longer there.' }
    return {
      ok: true,
      ghost: {
        mode,
        mediaId,
        sceneId: located.scene.id,
        panelId: located.panel.id,
        panelIndex: located.panel.index,
        timelineIn: located.scene.start - located.panel.offset + located.clip.start,
        timelineOut: located.scene.start - located.panel.offset + located.clip.start + located.clip.duration,
        srcIn: range.start,
        srcOut: range.end,
        ref
      }
    }
  }
  const marks = marksForEdit(item, project.render.fps, now, mode)
  if (!marks.ok) return marks
  return {
    ok: true,
    ghost: {
      mode,
      mediaId,
      sceneId: target.sceneId,
      panelId: target.panelId,
      panelIndex: target.panelIndex,
      timelineIn: marks.timelineIn,
      timelineOut: marks.timelineOut,
      srcIn: marks.srcIn,
      srcOut: marks.srcOut
    }
  }
}

const LABEL_KEYS: Record<PointEditMode, string> = {
  insert: 'ce.edit.insert',
  overwrite: 'ce.edit.overwrite',
  replace: 'ce.edit.replace',
  fitToFill: 'ce.edit.fitToFill'
}
const labelOf = (mode: PointEditMode): string => t(LABEL_KEYS[mode])

/** Commits one point edit (one undo step). Clears ghost/arm on success. */
export function commitPointEdit(mode: PointEditMode, mediaId?: string, panelIndex: number | null = null): string | null {
  const p = store.getState().project
  const id = mediaId ?? getSourceMonitorId()
  if (!id) return 'Open a clip in the source monitor first.'
  const preview = previewGhostAt(p, id, mode, panelIndex)
  if (!preview.ok) return preview.reason
  const g = preview.ghost
  const label = t('ce.edit.fromSource', { label: labelOf(mode) })
  let ops: { id: string; op: string; args: Record<string, unknown> }[]
  if (mode === 'replace') {
    if (!g.ref) return 'Select a clip to replace.'
    ops = [{ id: 'o1', op: 'edit.replace', args: { ref: g.ref, mediaId: g.mediaId, srcIn: g.srcIn, srcOut: g.srcOut } }]
  } else if (mode === 'fitToFill') {
    ops = [
      {
        id: 'o1',
        op: 'edit.fitToFill',
        args: {
          sceneId: g.sceneId,
          panelId: g.panelId,
          mediaId: g.mediaId,
          srcIn: g.srcIn,
          srcOut: g.srcOut,
          timelineIn: g.timelineIn,
          timelineOut: g.timelineOut
        }
      }
    ]
  } else {
    const op = mode === 'insert' ? 'edit.insert' : 'edit.overwrite'
    ops = [
      {
        id: 'o1',
        op,
        args: {
          sceneId: g.sceneId,
          panelId: g.panelId,
          mediaId: g.mediaId,
          srcIn: g.srcIn,
          srcOut: g.srcOut,
          timelineIn: g.timelineIn,
          timelineOut: g.timelineOut
        }
      }
    ]
  }
  const r = applyProjectOps({ v: OPS_VERSION, label, ops }, 'user')
  if (!r.ok) return r.error || `Could not ${labelOf(mode).toLowerCase()}.`
  cancelPointEditPreview()
  return null
}

/** Draw the ghost span + lane tint on the timeline canvas (after panel rows). Also paints program In/Out when set. */
export function drawPointEditGhost(
  c: CanvasRenderingContext2D,
  opts: {
    ghost: PointEditGhost
    labelW: number
    rowsTop: number
    rowH: number
    firstRow: number
    rowList: { index: number }[]
    scrollY: number
    xOf: (t: number) => number
    accent: string
    width: number
    /** Full canvas height so program In/Out flags span the timeline body. */
    height?: number
  }
): void {
  const rowIx = opts.rowList.findIndex((r) => r.index === opts.ghost.panelIndex)
  if (rowIx < 0) return
  const y = opts.rowsTop + rowIx * opts.rowH - opts.scrollY
  const x0 = Math.max(opts.labelW, opts.xOf(opts.ghost.timelineIn))
  const x1 = Math.min(opts.width, opts.xOf(opts.ghost.timelineOut))
  if (x1 <= opts.labelW || x0 >= opts.width) return
  c.save()
  c.fillStyle = opts.accent
  c.globalAlpha = 0.12
  c.fillRect(opts.labelW, y, opts.width - opts.labelW, opts.rowH)
  c.globalAlpha = 0.35
  c.fillRect(x0, y + 2, Math.max(2, x1 - x0), opts.rowH - 4)
  c.globalAlpha = 1
  c.strokeStyle = opts.accent
  c.lineWidth = 2
  c.strokeRect(x0 + 0.5, y + 2.5, Math.max(2, x1 - x0) - 1, opts.rowH - 5)
  // Program In/Out (owned here so TimelineView needs no extra call during drag).
  const pm = program
  const flagH = opts.height ?? opts.rowsTop + opts.rowH * Math.max(1, opts.rowList.length)
  const drawFlag = (t: number, label: string): void => {
    const x = opts.xOf(t)
    if (x < opts.labelW || x > opts.width) return
    c.fillStyle = opts.accent
    c.globalAlpha = 0.9
    c.fillRect(x, opts.rowsTop, 2, Math.max(0, flagH - opts.rowsTop))
    c.font = '11px sans-serif'
    c.fillText(label, x + 4, opts.rowsTop + 12)
  }
  if (pm.in !== undefined) drawFlag(pm.in, 'In')
  if (pm.out !== undefined) drawFlag(pm.out, 'Out')
  c.restore()
}

/** Test helper: reset session state between cases. */
export function resetPointEditUiForTests(): void {
  program = {}
  ghost = null
  armedMode = null
  currentDrag = null
  bump()
}
