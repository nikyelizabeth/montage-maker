/**
 * Waveform drawing math (DAW-B7d3d). Pure. Peak data is int16 (Lmin, Lmax, Rmin, Rmax) per block of `blockFrames` project-rate
 * frames (see `audioPeaks.ts`). A clip shows the source range [sourceStart, sourceStart + length) in `width` pixel columns.
 */

export interface Column { min: number; max: number }

/** Visible window: timeline samples [0, windowSamples) from the left edge. Clips entirely outside it are not drawn (SH3). */
export const clipVisible = (start: number, length: number, windowSamples: number): boolean => length > 0 && start < windowSamples && start + length > 0

/**
 * One min/max pair (-1..1, both channels merged) per pixel column. Columns beyond the end of the peak data are 0/0.
 * Cost is proportional to the number of blocks the clip covers, not to the source length.
 */
export function waveformColumns(data: Int16Array, blockFrames: number, sourceStart: number, length: number, width: number): Column[] {
  const out: Column[] = []
  const blocks = Math.floor(data.length / 4)
  if (!(width >= 1) || !(length > 0) || !(blockFrames > 0)) return out
  const w = Math.floor(width)
  for (let x = 0; x < w; x++) {
    const from = Math.floor((sourceStart + (x * length) / w) / blockFrames)
    const to = Math.max(from + 1, Math.ceil((sourceStart + ((x + 1) * length) / w) / blockFrames))
    let lo = 0
    let hi = 0
    for (let b = from; b < to && b < blocks; b++) {
      const i = b * 4
      lo = Math.min(lo, data[i]!, data[i + 2]!)
      hi = Math.max(hi, data[i + 1]!, data[i + 3]!)
    }
    out.push({ min: lo / 32767, max: hi / 32767 })
  }
  return out
}
