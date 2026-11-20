/**
 * Library LUT catalog helpers for the Colour inspector (COLOUR-K6).
 * Keeps window.api out of ClipInspector (UI layer ratchet).
 */

import type { LutOrder, UserLutRef } from '../../../shared/colour/userLut'
import { clearUserLutPreviewCache, ensureUserLutCube } from './userLutPreview'

export type LutListEntry = {
  id: string
  title: string
  kind: '1d' | '3d'
  size: number
  encrypted: boolean
  builtin?: string
}

export async function listLibraryLuts(): Promise<LutListEntry[]> {
  try {
    return await window.api.library.lutList()
  } catch {
    return []
  }
}

export type LutImportApply = {
  ref: UserLutRef | null
  error: string | null
}

/** Pick .cube files, import into Library, return the first successful apply ref. */
export async function importAndApplyLut(order: LutOrder = 'grade-then-lut'): Promise<LutImportApply> {
  const paths = await window.api.pickFiles('lut')
  if (!paths.length) return { ref: null, error: null }
  const results = await window.api.library.lutImport(paths)
  clearUserLutPreviewCache()
  const bad = results.find((r) => !r.ok)
  if (bad && !bad.ok) return { ref: null, error: bad.error }
  const ok = results.find((r) => r.ok)
  if (ok && ok.ok) {
    void ensureUserLutCube(ok.entry.id)
    return { ref: { id: ok.entry.id, intensity: 1, order }, error: null }
  }
  return { ref: null, error: 'Import failed.' }
}
