// Video colour description shared by the main process, the Library index and the UI (docs/spec/2026-11-01-hdr-plan.md §1).
// Nondestructive grades: see ./colour/gradeSpec (GradeSpec). This file stays HDR ColorInfo only.

export { GRADE_SPEC_VERSION } from './colour/gradeSpec'

export type Transfer = 'pq' | 'hlg'

export interface ColorInfo {
  transfer: Transfer | 'sdr'
  /** BT.2020 primaries. */
  wide: boolean
  bits: number
  range: 'tv' | 'pc'
  mastering?: { maxLum: number; minLum: number }
  maxCll?: number
  /** Tagged Dolby Vision (dvh1/dvhe); the base layer's transfer is what is used. */
  dolbyVision?: boolean
  /** Dolby Vision profile 5: no compatible base layer, so the colours can't be converted. */
  dvNoBase?: boolean
}

/** Metadata entries without this `colorV` (written by older builds) are probed again once. */
export const COLOR_VERSION = 1

/** Opt-in HDR export (plan §4.1): the output's transfer and the nits that SDR white (graphics, SDR clips) is placed at. */
export interface HdrSettings {
  transfer: Transfer
  refWhite: number
  /** Run-time only (never saved): HDR10 static metadata the export derives from its sources. */
  meta?: HdrMeta
}

/** HDR10 static metadata written into a PQ file (nits; MaxFALL is the frame-average maximum). */
export interface HdrMeta {
  maxLum: number
  minLum: number
  maxCll: number
  maxFall: number
}

/** BT.2408 reference white. */
export const DEFAULT_REF_WHITE = 203
export const REF_WHITE_MIN = 100
export const REF_WHITE_MAX = 300

/** A valid HDR setting, or null (unset, off or garbage): older projects and presets read as SDR. */
export function cleanHdr(h: unknown): HdrSettings | null {
  if (!h || typeof h !== 'object') return null
  const o = h as { transfer?: unknown; refWhite?: unknown }
  if (o.transfer !== 'hlg' && o.transfer !== 'pq') return null
  const w = Number(o.refWhite)
  const refWhite = Number.isFinite(w) ? Math.round(Math.min(REF_WHITE_MAX, Math.max(REF_WHITE_MIN, w))) : DEFAULT_REF_WHITE
  return { transfer: o.transfer, refWhite }
}
