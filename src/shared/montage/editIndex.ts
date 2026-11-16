/**
 * Edit index (CE-edit-index): a read-only, derived list of every editable clip on an Arrangement.
 * Stable scene → panel → time order (same as `allRefs`). No persisted index; CSV uses the markers cell writer.
 */
import { panelLabel, timelinePanelLabel } from './panelName'
import { csvCell, markerTime, sortedMarkers, type Marker } from './markers'
import { allRefs, locate, refKey, type ClipRef } from './edit'
import { sceneName } from '../storyboardOutline'
import { displayTitle } from '../titles'
import type { PanelConfig } from '../types'
import type { Arrangement, ClipInstance, Scene, ScenePanel } from './model'

/** One row in the edit index (derived; never stored). Times are program/montage seconds. */
export interface EditIndexRow {
  /** `refKey` — stable selection / list id. */
  id: string
  ref: ClipRef
  sceneId: string
  sceneName: string
  /** 0-based scene position in the arrangement. */
  sceneIndex: number
  laneId: string
  /** Display label for the lane (Main / B-roll / named panel). */
  laneLabel: string
  /** Recipe panel index on the lane. */
  laneIndex: number
  /** Program start (montage seconds). */
  programIn: number
  /** Program end (montage seconds). */
  programOut: number
  duration: number
  sourceId: string | null
  sourceName: string
  /** Effective speed (1 when unset). */
  speed: number
  reverse: boolean
  freeze: boolean
  /** Clip has its own effects / resolved look overrides. */
  hasEffects: boolean
  disabled: boolean
  /** Arrangement markers that overlap this clip's program span. */
  markerCount: number
  markerNames: string[]
}

export type EditIndexSortKey = 'programIn' | 'programOut' | 'duration' | 'scene' | 'lane' | 'source' | 'speed' | 'disabled'

export interface EditIndexInput {
  arrangement: Arrangement
  /** Library items for source titles (optional; falls back to clip title / sourceId). */
  media?: ReadonlyArray<{ id: string; name: string; title?: string } | null | undefined>
  /** Panel configs for lane labels (optional). */
  panels?: readonly PanelConfig[] | null
}

/** Absolute program time of a clip's start on its lane. */
export function clipProgramIn(scene: Scene, panel: ScenePanel, clip: ClipInstance): number {
  return scene.start - panel.offset + clip.start
}

/** Whether the clip carries any local effect override worth showing as a badge. */
export function clipHasEffects(c: ClipInstance): boolean {
  if (c.effects) {
    for (const v of Object.values(c.effects)) if (v != null) return true
  }
  return !!(c.look?.length || c.dynamic || c.transition)
}

/** Markers whose point or range intersects `[from, to)`. */
export function markersOverlapping(list: readonly Marker[] | undefined, from: number, to: number): Marker[] {
  const out: Marker[] = []
  for (const m of sortedMarkers(list)) {
    const end = m.end !== undefined && m.end > m.t ? m.end : m.t
    if (end < from || m.t >= to) continue
    out.push(m)
  }
  return out
}

function mediaById(media: EditIndexInput['media']): Map<string, { id: string; name: string; title?: string }> {
  const map = new Map<string, { id: string; name: string; title?: string }>()
  if (!media) return map
  for (const m of media) if (m?.id) map.set(m.id, m)
  return map
}

/** Derived edit index for one arrangement; skips mirror lanes. Order matches `allRefs`. */
export function buildEditIndex(input: EditIndexInput): EditIndexRow[] {
  const a = input.arrangement
  const media = mediaById(input.media)
  const panels = input.panels ?? []
  let generated = 0
  const scenePos = new Map<string, { index: number; name: string }>()
  for (let i = 0; i < a.scenes.length; i++) {
    const s = a.scenes[i]
    if (!s.card) generated++
    scenePos.set(s.id, { index: i, name: sceneName(s, generated) })
  }
  const rows: EditIndexRow[] = []
  for (const ref of allRefs(a)) {
    const at = locate(a, ref)
    if (!at) continue
    const { scene, panel, clip } = at
    const meta = scenePos.get(scene.id) ?? { index: 0, name: scene.id }
    const programIn = clipProgramIn(scene, panel, clip)
    const programOut = programIn + clip.duration
    const overlapping = markersOverlapping(a.markers, programIn, programOut)
    const source = clip.sourceId ? media.get(clip.sourceId) : undefined
    const sourceName = displayTitle(source ?? null, clip) || (clip.sourceId ?? (clip.sourceId === null ? 'Black' : ''))
    rows.push({
      id: refKey(ref),
      ref,
      sceneId: scene.id,
      sceneName: meta.name,
      sceneIndex: meta.index,
      laneId: panel.id,
      laneLabel: timelinePanelLabel(panel.index, panels[panel.index] ?? null),
      laneIndex: panel.index,
      programIn,
      programOut,
      duration: clip.duration,
      sourceId: clip.sourceId,
      sourceName: sourceName || panelLabel(panel.index, panels[panel.index] ?? null),
      speed: clip.speed ?? 1,
      reverse: !!clip.reverse,
      freeze: !!clip.freeze,
      hasEffects: clipHasEffects(clip),
      disabled: !!clip.disabled,
      markerCount: overlapping.length,
      markerNames: overlapping.map((m) => m.name || 'Marker')
    })
  }
  return rows
}

/** Case-insensitive filter over scene, lane, source, markers, disabled/effects tokens. */
export function filterEditIndex(rows: readonly EditIndexRow[], query: string): EditIndexRow[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...rows]
  return rows.filter((r) => {
    const hay = [
      r.sceneName,
      r.laneLabel,
      r.sourceName,
      r.disabled ? 'disabled off' : '',
      r.hasEffects ? 'effects' : '',
      r.freeze ? 'freeze' : '',
      r.reverse ? 'reverse' : '',
      ...r.markerNames,
      markerTime(r.programIn),
      markerTime(r.programOut)
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
}

function cmp(a: number | string | boolean, b: number | string | boolean): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

/** Stable sort; ties break on original order via `id`. */
export function sortEditIndex(rows: readonly EditIndexRow[], key: EditIndexSortKey, dir: 'asc' | 'desc' = 'asc'): EditIndexRow[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    let d = 0
    switch (key) {
      case 'programIn':
        d = cmp(a.programIn, b.programIn)
        break
      case 'programOut':
        d = cmp(a.programOut, b.programOut)
        break
      case 'duration':
        d = cmp(a.duration, b.duration)
        break
      case 'scene':
        d = cmp(a.sceneIndex, b.sceneIndex) || cmp(a.sceneName, b.sceneName)
        break
      case 'lane':
        d = cmp(a.laneIndex, b.laneIndex) || cmp(a.laneLabel, b.laneLabel)
        break
      case 'source':
        d = cmp(a.sourceName.toLowerCase(), b.sourceName.toLowerCase())
        break
      case 'speed':
        d = cmp(a.speed, b.speed)
        break
      case 'disabled':
        d = cmp(a.disabled, b.disabled)
        break
    }
    if (d !== 0) return d * sign
    return cmp(a.id, b.id)
  })
}

const CSV_HEADER =
  'Scene,Lane,In (s),Out (s),In,Out,Duration (s),Source,Speed,Effects,Disabled,Markers'

/** CSV of the current rows (markers-style escaping + CRLF). */
export function editIndexCsv(rows: readonly EditIndexRow[]): string {
  const lines = [CSV_HEADER]
  for (const r of rows) {
    const speed =
      r.freeze ? 'freeze' : r.reverse ? `-${r.speed}` : String(r.speed)
    lines.push(
      [
        csvCell(r.sceneName),
        csvCell(r.laneLabel),
        r.programIn.toFixed(3),
        r.programOut.toFixed(3),
        markerTime(r.programIn),
        markerTime(r.programOut),
        r.duration.toFixed(3),
        csvCell(r.sourceName),
        speed,
        r.hasEffects ? 'yes' : '',
        r.disabled ? 'yes' : '',
        csvCell(r.markerNames.join('; '))
      ].join(',')
    )
  }
  return lines.join('\r\n') + '\r\n'
}

/** Fixed row height for the virtualised edit-index list (px). */
export const EDIT_INDEX_ROW_H = 28
