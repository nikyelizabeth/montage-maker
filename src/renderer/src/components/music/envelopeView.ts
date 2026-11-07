import { ENV_MAX_DB, envelopeGainAt, type EnvPoint } from '../../../../shared/music/clipEnvelope'

/**
 * MX-3b: pure mapping between envelope points (clip-relative samples, dB) and pixels on the clip. The vertical axis is dB from
 * VIEW_MIN_DB (bottom) to ENV_MAX_DB (top); anything quieter than VIEW_MIN_DB is drawn on the bottom edge (the stored value is
 * never changed by drawing). The line is sampled from the real rule (linear interpolation of linear gain), so what is drawn
 * is what plays.
 */
export const VIEW_MIN_DB = -48

export interface Size { width: number; height: number }

export function dbToY(db: number, height: number): number {
  const d = Math.min(ENV_MAX_DB, Math.max(VIEW_MIN_DB, db))
  return ((ENV_MAX_DB - d) / (ENV_MAX_DB - VIEW_MIN_DB)) * height
}

export function yToDb(y: number, height: number): number {
  const f = Math.min(1, Math.max(0, y / Math.max(1, height)))
  return ENV_MAX_DB - f * (ENV_MAX_DB - VIEW_MIN_DB)
}

export function sampleToX(at: number, clipLength: number, width: number): number {
  return clipLength <= 0 ? 0 : (at / clipLength) * width
}

export function xToSample(x: number, clipLength: number, width: number): number {
  return Math.round(Math.min(1, Math.max(0, x / Math.max(1, width))) * clipLength)
}

export function pointToPixel(p: EnvPoint, clipLength: number, size: Size): { x: number; y: number } {
  return { x: sampleToX(p.at, clipLength, size.width), y: dbToY(p.db, size.height) }
}

const toDb = (g: number): number => (g <= 0 ? -96 : 20 * Math.log10(g))

/** The drawn line: one vertex per pixel column (at most `maxColumns`), taken from the real gain rule. */
export function envelopeLine(points: readonly EnvPoint[], clipLength: number, size: Size, maxColumns = 400): Array<{ x: number; y: number }> {
  if (points.length === 0 || clipLength <= 0 || size.width <= 0) return []
  const cols = Math.max(2, Math.min(maxColumns, Math.round(size.width)))
  const out: Array<{ x: number; y: number }> = []
  for (let i = 0; i < cols; i++) {
    const k = Math.round((i / (cols - 1)) * (clipLength - 1))
    out.push({ x: (i / (cols - 1)) * size.width, y: dbToY(toDb(envelopeGainAt(points, k)), size.height) })
  }
  return out
}
