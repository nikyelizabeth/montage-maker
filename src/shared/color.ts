// Video colour description shared by the main process, the Library index and the UI (docs/spec/2026-11-01-hdr-plan.md §1).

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
