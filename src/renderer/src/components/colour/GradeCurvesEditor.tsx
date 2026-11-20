/**
 * Colour inspector tone-curve editor (COLOUR-C1).
 * RGB + R/G/B editable points; hue-vs-saturation deferred (labelled, inactive).
 */
import { useCallback, useRef, useState } from 'react'
import {
  HUE_VS_SAT_DEFERRED,
  cleanToneCurve,
  identityCurves,
  isIdentityCurves,
  type CurvePoint,
  type GradeCurves,
  type ToneCurve
} from '../../../../shared/colour/gradeCurves'
import type { GradeSpec } from '../../../../shared/colour/gradeSpec'
import { Button } from '../../ui/Button'

const W = 200
const H = 72
const PAD = 6

type Channel = keyof GradeCurves

const CHANNELS: { id: Channel; label: string; stroke: string }[] = [
  { id: 'rgb', label: 'RGB', stroke: 'var(--text)' },
  // R/G/B are fixed channel identity colours (data, not theme): same in every skin.
  { id: 'r', label: 'R', stroke: '#e07070' }, // design-check-allow: channel identity colour
  { id: 'g', label: 'G', stroke: '#70c070' }, // design-check-allow: channel identity colour
  { id: 'b', label: 'B', stroke: '#7090e0' } // design-check-allow: channel identity colour
]

function toSvg(p: CurvePoint): { cx: number; cy: number } {
  return { cx: PAD + p.x * (W - 2 * PAD), cy: PAD + (1 - p.y) * (H - 2 * PAD) }
}

function fromSvg(cx: number, cy: number): CurvePoint {
  const x = Math.min(1, Math.max(0, (cx - PAD) / (W - 2 * PAD)))
  const y = Math.min(1, Math.max(0, 1 - (cy - PAD) / (H - 2 * PAD)))
  return { x, y }
}

function pathFor(curve: ToneCurve): string {
  return curve.points
    .map((p, i) => {
      const { cx, cy } = toSvg(p)
      return `${i === 0 ? 'M' : 'L'}${cx.toFixed(1)},${cy.toFixed(1)}`
    })
    .join(' ')
}

export function GradeCurvesEditor({
  grade,
  onChange,
  coalesceKey
}: {
  grade: GradeSpec
  onChange: (next: GradeSpec, label: string, coalesce?: string) => void
  coalesceKey: (name: string) => string
}): React.JSX.Element {
  const [channel, setChannel] = useState<Channel>('rgb')
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ index: number } | null>(null)
  const curves = grade.curves ?? identityCurves()
  const curve = curves[channel]

  const commit = useCallback(
    (nextCurves: GradeCurves, label: string, coalesce?: string) => {
      onChange({ ...grade, curves: nextCurves }, label, coalesce)
    },
    [grade, onChange]
  )

  const setCurve = (next: ToneCurve, label: string, coalesce?: string): void => {
    commit({ ...curves, [channel]: cleanToneCurve(next) }, label, coalesce)
  }

  const clientToLocal = (clientX: number, clientY: number): { cx: number; cy: number } => {
    const svg = svgRef.current
    if (!svg) return { cx: 0, cy: 0 }
    const rect = svg.getBoundingClientRect()
    return { cx: ((clientX - rect.left) / rect.width) * W, cy: ((clientY - rect.top) / rect.height) * H }
  }

  const startDrag = (index: number, e: React.PointerEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    svgRef.current?.setPointerCapture(e.pointerId)
    drag.current = { index }
  }

  const addOrDrag = (e: React.PointerEvent<SVGSVGElement>): void => {
    if (drag.current) return
    const { cx, cy } = clientToLocal(e.clientX, e.clientY)
    const pt = fromSvg(cx, cy)
    if (pt.x <= 0.02 || pt.x >= 0.98) return
    const cleaned = cleanToneCurve({ points: [...curve.points, pt] })
    const idx = cleaned.points.findIndex((p) => Math.abs(p.x - pt.x) < 1e-3)
    drag.current = { index: idx >= 0 ? idx : Math.max(1, cleaned.points.length - 2) }
    e.currentTarget.setPointerCapture(e.pointerId)
    setCurve(cleaned, `Colour curve ${channel}`, coalesceKey(`grade-curve:${channel}`))
  }

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>): void => {
    if (!drag.current) return
    const { cx, cy } = clientToLocal(e.clientX, e.clientY)
    const pt = fromSvg(cx, cy)
    const pts = curve.points.map((p) => ({ ...p }))
    const i = drag.current.index
    if (i <= 0) {
      pts[0] = { x: 0, y: pt.y }
    } else if (i >= pts.length - 1) {
      pts[pts.length - 1] = { x: 1, y: pt.y }
    } else {
      const lo = pts[i - 1]!.x + 0.01
      const hi = pts[i + 1]!.x - 0.01
      pts[i] = { x: Math.min(hi, Math.max(lo, pt.x)), y: pt.y }
    }
    setCurve({ points: pts }, `Colour curve ${channel}`, coalesceKey(`grade-curve:${channel}`))
  }

  const onPointerUp = (): void => {
    drag.current = null
  }

  return (
    <div
      className="inspector-fieldset"
      data-testid="clip-colour-curves"
      style={{ marginTop: 8, minWidth: 0, maxWidth: '100%', overflowX: 'hidden' }}
    >
      {/* Two rows so channel + Reset never force a horizontal scrollbar at 1366 inspector width (FIX-COLOUR-C1 M3). */}
      <div className="row gap" style={{ alignItems: 'center', flexWrap: 'wrap', minWidth: 0, maxWidth: '100%' }}>
        <span className="muted small">Curves</span>
        {CHANNELS.map((c) => (
          <Button
            key={c.id}
            type="button"
            kind="ghost"
            className="small"
            selected={channel === c.id}
            data-testid={`clip-colour-curve-ch-${c.id}`}
            onClick={() => setChannel(c.id)}
          >
            {c.label}
          </Button>
        ))}
      </div>
      <div className="row gap" style={{ alignItems: 'center', flexWrap: 'wrap', minWidth: 0, maxWidth: '100%', marginTop: 4 }}>
        <Button
          type="button"
          kind="ghost"
          className="small"
          data-testid="clip-colour-curve-reset"
          onClick={() =>
            commit({ ...curves, [channel]: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] } }, `Reset curve ${channel}`)
          }
        >
          Reset
        </Button>
        <Button
          type="button"
          kind="ghost"
          className="small"
          data-testid="clip-colour-curves-reset-all"
          onClick={() => commit(identityCurves(), 'Reset colour curves')}
          disabled={isIdentityCurves(curves)}
        >
          Reset all curves
        </Button>
      </div>
      <svg
        ref={svgRef}
        data-testid="clip-colour-curve-svg"
        width="100%"
        viewBox={`0 0 ${W} ${H}`}
        style={{
          display: 'block',
          width: '100%',
          maxWidth: W,
          height: 'auto',
          background: 'var(--panel-2)',
          borderRadius: 4,
          touchAction: 'none'
        }}
        onPointerDown={addOrDrag}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={PAD} stroke="var(--border)" strokeWidth={1} strokeDasharray="3 3" />
        <path d={pathFor(curve)} fill="none" stroke={CHANNELS.find((c) => c.id === channel)?.stroke} strokeWidth={1.5} />
        {curve.points.map((p, i) => {
          const { cx, cy } = toSvg(p)
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={5}
              fill="var(--accent)"
              data-testid={`clip-colour-curve-pt-${i}`}
              onPointerDown={(e) => startDrag(i, e)}
            />
          )
        })}
      </svg>
      <p className="muted small" data-testid="clip-colour-hue-vs-sat-deferred" aria-disabled="true" style={{ opacity: 0.55 }}>
        {HUE_VS_SAT_DEFERRED}
      </p>
    </div>
  )
}
