/**
 * Studio framework: timeline axis contracts (ADR-001 §3, G1 D1(b)). Types only. The B2 slice wraps `store/combinedAxis.ts`
 * behind `AxisStore` with no behaviour change; ruler/snap helpers (`linkAxes`, `rulerTicks`, `snapTo`) are B4 under G3.
 */

export type TimeUnit = 'seconds' | 'samples' | 'ticks'

export interface TimeAxis {
  unit: TimeUnit
  /** Pixels per unit-second equivalent, as today. */
  pps: number
  scrollX: number
  toPx(t: number): number
  fromPx(px: number): number
  zoomAround(anchorPx: number, factor: number): void
  fit(duration: number, widthPx: number): void
}

export interface AxisStore {
  get(): TimeAxis
  subscribe(cb: () => void): () => void
  patch(p: Partial<Pick<TimeAxis, 'pps' | 'scrollX'>>): void
}

export interface Tick {
  at: number
  major: boolean
  label?: string
}

export type TickFormatter = (t: number, major: boolean) => string

export interface SnapProvider {
  candidates(fromT: number, toT: number): readonly number[]
  radiusPx: number
}
