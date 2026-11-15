/**
 * Modulation on an arrangement automation lane (EP-2): the curve that actually plays (from `modulationOverlays`, the same
 * `applyModulation` fold the engine is given) drawn read-only over the lane, and a "Modulated by <name>" chip in the lane
 * header. The lane's own points stay editable underneath; the overlay takes no pointer input.
 */
import { compileCurve, snapshotValueAt } from '../../../../shared/music/automationSnapshot'
import { valueToY } from '../../../../shared/music/automationLane'
import { modulatedByText, type ModOverlay } from '../../../../shared/music/modulation'
import './modulation.css'

/** Most overlay vertices per lane (a long song at a close zoom is sampled more coarsely, never per point). */
export const OVERLAY_MAX_POINTS = 8000

/**
 * Polyline vertices (px) of the modulated curve: sampled every 2 px (coarser when the lane is very wide). `sr` in Hz,
 * `pps` = pixels per second, `width`/`height` = the lane in px.
 */
export function overlayLine(o: ModOverlay, sr: number, pps: number, width: number, height: number): { x: number; y: number }[] {
  if (o.curve.points.length === 0 || sr <= 0 || pps <= 0 || width <= 0) return []
  const pts = compileCurve(o.curve)
  if (!pts || pts.length === 0) return []
  const step = Math.max(2, width / OVERLAY_MAX_POINTS)
  const out: { x: number; y: number }[] = []
  for (let x = 0; x < width; x += step) out.push({ x, y: valueToY(o.curve.prop, snapshotValueAt(pts, (x / pps) * sr), height) })
  out.push({ x: width, y: valueToY(o.curve.prop, snapshotValueAt(pts, (width / pps) * sr), height) })
  return out
}

/** SVG content for the lane's backdrop (drawn over the automation line). */
export function ModulationOverlayLine(p: { overlay: ModOverlay; sr: number; pps: number; width: number; height: number }): React.JSX.Element {
  const pts = overlayLine(p.overlay, p.sr, p.pps, p.width, p.height)
  return <polyline className="mod-overlay-line" data-testid="mod-overlay-line" points={pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')} />
}

/** The chip in the lane header. */
export function ModulationChip({ names }: { names: readonly string[] }): React.JSX.Element {
  const text = modulatedByText(names)
  return <span className="mod-chip" data-testid="mod-overlay-chip" title={`${text}. The dashed line is what plays; edit the modulators in Modulation (Ctrl K).`}>{text}</span>
}
