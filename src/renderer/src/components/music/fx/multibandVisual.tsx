import type { MusicInsert } from '../../../../../shared/audioInserts'
import { MB_AXIS_TICKS, mbBandViews, mbHz, mbLookaheadMs, mbReadout } from './multibandModel'

/**
 * Multiband compressor drawing above its controls: the bands on a log frequency axis (20 Hz..20 kHz, ticks at 100 Hz, 1 kHz
 * and 10 kHz) split at the crossovers the engine uses (each labelled with its frequency), each band's gain as a level line
 * (0 dB in the middle, +-24 dB at the edges) and its ratio under it. Read only; the controls below edit the values. `meter`
 * is the shared live gain-reduction meter (most reduction of any band); it sits in a fixed-width side column with the
 * look-ahead, so the drawing keeps its width whether or not the meter shows a value.
 */
// about the shape of the .fx-decay box in the effects dialog, so the drawing fills it edge to edge
const W = 460
const H = 96
/** Rows: crossover labels at the top (two rows, alternating, so close crossovers do not overlap), axis labels at the bottom. */
const TOP = [11, 23]
const AXIS_Y = H - 3
const RATIO_Y = H - 17
/** Crossover lines end here: a clear gap above the axis tick labels (font ~9-10 units high, baseline AXIS_Y). */
const AXIS_LINE_END = AXIS_Y - 15
const x = (f: number): number => (Math.log10(Math.min(20000, Math.max(20, f)) / 20) / 3) * W
const y = (db: number): number => H / 2 - (Math.max(-24, Math.min(24, db)) / 24) * (H / 2 - 26)
const tickText = (f: number): string => (f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`)

export function MultibandVisual({ ins, meter }: { ins: MusicInsert; meter: React.ReactNode }): React.JSX.Element {
  const bands = mbBandViews(ins)
  const la = mbLookaheadMs(ins)
  const path = bands.map((b, i) => `${i ? 'L' : 'M'}${x(b.lo).toFixed(1)},${y(b.gain).toFixed(1)} L${x(b.hi).toFixed(1)},${y(b.gain).toFixed(1)}`).join(' ')
  const desc = `${mbReadout(ins)}${la > 0 ? `; look-ahead ${la} ms` : ''}`
  return (
    <div className="fx-dyn fx-deess fx-mb" data-testid="fx-multiband">
      <svg className="fx-decay fx-mb-drawing" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Multiband compressor. ${desc}`} data-testid="fx-mb-bands" data-bands={bands.length}>
        {MB_AXIS_TICKS.map((f) => <line key={f} className="fx-eq-grid" x1={x(f)} x2={x(f)} y1={0} y2={H} />)}
        <line className="fx-eq-grid" x1={0} x2={W} y1={y(0)} y2={y(0)} />
        {MB_AXIS_TICKS.map((f) => (
          <text key={f} className="fx-eq-axis" data-testid="fx-mb-tick" x={x(f) + 3} y={AXIS_Y}>{tickText(f)}</text>
        ))}
        {bands.slice(1).map((b, i) => {
          // a label past the middle of the drawing reads leftwards from its line, so the last one never runs off the edge
          const right = x(b.lo) > W * 0.8
          return (
            <g key={b.n}>
              {/* stops above the axis label row, so a crossover near 100 Hz / 1 kHz / 10 kHz never strikes through the tick text */}
              <line className="fx-dyn-thr" data-testid="fx-mb-crossover" x1={x(b.lo)} x2={x(b.lo)} y1={0} y2={AXIS_LINE_END} />
              <text className="fx-mb-xlabel" data-testid="fx-mb-crossover-label" x={x(b.lo) + (right ? -3 : 3)} y={TOP[i % 2]} textAnchor={right ? 'end' : 'start'}>{mbHz(b.lo)}</text>
            </g>
          )
        })}
        <path className="fx-eq-line" d={path} />
        {bands.map((b) => (
          <text key={b.n} className="fx-eq-axis" x={(x(b.lo) + x(b.hi)) / 2} y={RATIO_Y} textAnchor="middle">
            {b.ratio <= 1 ? 'off' : `${Number(b.ratio.toFixed(1))}:1`}
          </text>
        ))}
      </svg>
      <div className="fx-mb-side" data-testid="fx-mb-side">
        {meter}
        {la > 0 ? <span className="fx-dyn-unit">Look-ahead {la} ms</span> : null}
      </div>
    </div>
  )
}
