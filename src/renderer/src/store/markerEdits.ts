import { produce } from 'immer'
import { nextMarker, previousMarker, type Marker } from '../../../shared/montage/markers'
import { opByName } from '../../../shared/oplayer/defs'
import { applyProjectBatch } from '../../../shared/oplayer/plan'
import type { Batch } from '../../../shared/oplayer/types'
import { activePreview } from '../preview/active'
import { opsContext } from './ops'
import * as store from './project'

/**
 * Timeline markers (K10) edited from the ruler, the M key, the Markers list and the menus. Every change is a
 * `marker.*` operation, checked and applied inside one `store.edit`: one undo step, the assistant can do the same.
 */

export type MarkerCall = { op: 'marker.add' | 'marker.set' | 'marker.remove'; args: Record<string, unknown> }

/** Checks each call against the result of the ones before it, then applies all as one undo step. Returns an error text or null. */
export function markerRun(label: string, calls: MarkerCall[], coalesce?: string): string | null {
  if (!calls.length) return null
  const ctx = opsContext('user')
  let p = store.getState().project
  for (const c of calls) {
    const def = opByName(c.op)
    if (!def?.apply) return 'Unknown operation.'
    const bad = def.check?.(p, c.args as never, ctx) ?? null
    if (bad) return bad
    p = produce(p, (d) => {
      def.apply!(d, c.args as never, ctx)
    })
  }
  const batch: Batch = { v: 1, label, ops: calls.map((c, i) => ({ id: `m${i}`, op: c.op, args: c.args as Batch['ops'][number]['args'] })) }
  store.edit(label, (d) => applyProjectBatch(d, batch, ctx), coalesce ? { coalesce } : {})
  return null
}

export const markersOf = (): Marker[] => store.getState().project.arrangement.markers ?? []

/** The playhead on the montage clock. */
export const playheadNow = (): number => activePreview()?.now() ?? 0

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** M: a marker at the playhead (a second press at the same place does nothing). */
export function addMarkerAt(t: number, extra: { name?: string; color?: string; note?: string; end?: number } = {}): string | null {
  const at = round3(Math.max(0, t))
  if (markersOf().some((m) => Math.abs(m.t - at) < 0.001)) return 'There is already a marker here.'
  return markerRun('Add marker', [{ op: 'marker.add', args: { t: at, ...extra } }])
}

export const setMarker = (id: string, patch: Record<string, unknown>, label = 'Change marker', coalesce?: string): string | null => markerRun(label, [{ op: 'marker.set', args: { id, ...patch } }], coalesce)
export const removeMarker = (id: string): string | null => markerRun('Remove marker', [{ op: 'marker.remove', args: { id } }])
export const moveMarker = (id: string, t: number): string | null => setMarker(id, { t: round3(Math.max(0, t)) }, 'Move marker')

/** Seeks the playhead to the next (1) or previous (-1) marker; false when there is none. */
export function gotoMarker(dir: -1 | 1, now = playheadNow()): boolean {
  const m = dir === 1 ? nextMarker(markersOf(), now) : previousMarker(markersOf(), now)
  if (!m) return false
  activePreview()?.seek(m.t)
  return true
}
