/**
 * COLOUR-SF12: bake selected clip grade (+ optional user LUT) and save via dialog.
 * Keeps window.api out of ClipInspector (UI-layer ratchet).
 */

import {
  DEFAULT_EXPORT_LUT_SIZE,
  clampExportLutSize,
  exportGradeAsCube,
  type ExportLutSize
} from '../../../shared/colour/cubeExport'
import { gradeOf } from '../../../shared/colour/clipGrade'
import { userLutOf } from '../../../shared/colour/clipUserLut'
import type { ClipInstance } from '../../../shared/montage/model'
import { ensureUserLutCube } from './userLutPreview'

export type { ExportLutSize }

export async function exportSelectedGradeLut(
  clips: ClipInstance[],
  opts: { size?: number; includeUserLut?: boolean } = {}
): Promise<{ ok: true; name: string } | { ok: false; error: string } | null> {
  const clip = clips[0]
  if (!clip) return { ok: false, error: 'Select a clip first.' }
  const grade = gradeOf(clip)
  const ref = userLutOf(clip)
  const include = opts.includeUserLut !== false && Boolean(ref.id)
  let userLut = null
  if (include && ref.id) {
    userLut = await ensureUserLutCube(ref.id)
    if (!userLut) return { ok: false, error: 'Could not read the active user LUT (unlock the Library area if it is protected).' }
  }
  const size = clampExportLutSize(opts.size ?? DEFAULT_EXPORT_LUT_SIZE)
  const text = exportGradeAsCube(grade, {
    size,
    title: 'Montage Mirage grade',
    userLut,
    userLutIntensity: ref.intensity,
    order: ref.order,
    workingSpace: grade.workingSpace
  })
  const suggested = `Montage Mirage grade ${size}.cube`
  const saved = await window.api.colour.exportLut(suggested, text)
  if (!saved) return null
  return saved
}
