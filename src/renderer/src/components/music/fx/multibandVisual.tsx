import type { MusicInsert } from '../../../../../shared/audioInserts'
import { mbBandViews, mbLookaheadMs, mbReadout } from './multibandModel'

/**
 * Multiband compressor drawing above its controls: the bands on a log frequency axis (20 Hz..20 kHz) split at the crossovers
 * the engine uses, each band's gain as a level line (0 dB in the middle, +-24 dB at the edges) and its ratio under it. Read
 * only; the controls below edit the values. `meter` is the shared live gain-reduction meter (most reduction of any band).
 */
// about the shape of the .fx-decay box in the effects dialog, so the drawing fills it edge to edge
const W = 460
const H = 80
const x = (f: number): number => (Math.log10(Math.min(20000, Math.max(20, f)) / 20) / 3) * W
const y = (db: number): number => H / 2 - (Math.max(-24, Math.min(24, db)) / 24) * (H / 2 - 14)

export function MultibandVisual({ ins, meter }: { ins: MusicInsert; meter: React.ReactNode }): React.JSX.Element {
  const bands = mbBandViews(ins)
  const la = mbLookaheadMs(ins)
  const path = bands.map((b, i) => `${i ? 'L' : 'M'}${x(b.lo).toFixed(1)},${y(b.gain).toFixed(1)} L${x(b.hi).toFixed(1)},${y(b.gain).toFixed(1)}`).join(' ')
  const desc = `${mbReadout(ins)}${la > 0 ? `; look-ahead ${la} ms` : ''}`
  return (
    <div className="fx-dyn fx-deess" data-testid="fx-multiband">
      <svg className="fx-decay" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Multiband compressor. ${desc}`} data-testid="fx-mb-bands" data-bands={bands.length}>
        <line className="fx-eq-grid" x1={0} x2={W} y1={y(0)} y2={y(0)} />
        {bands.slice(1).map((b) => <line key={b.n} className="fx-dyn-thr" data-testid="fx-mb-crossover" x1={x(b.lo)} x2={x(b.lo)} y1={0} y2={H} />)}
        <path className="fx-eq-line" d={path} />
        {bands.map((b) => (
          <text key={b.n} className="fx-eq-axis" x={(x(b.lo) + x(b.hi)) / 2} y={H - 3} textAnchor="middle">
            {b.ratio <= 1 ? 'off' : `${Number(b.ratio.toFixed(1))}:1`}
          </text>
        ))}
        {la > 0 ? <text className="fx-eq-axis" x={W - 4} y={11} textAnchor="end">look-ahead {la} ms</text> : null}
      </svg>
      {meter}
    </div>
  )
}
