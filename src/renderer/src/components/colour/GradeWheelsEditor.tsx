/**
 * Lift / gamma / gain colour wheels + master sliders (COLOUR-C1).
 * No vendor brand names in labels.
 */
import { useRef } from 'react'
import type { GradeSpec } from '../../../../shared/colour/gradeSpec'
import {
  identityWheels,
  isIdentityWheels,
  type GradeWheels,
  type WheelChannels
} from '../../../../shared/colour/gradeWheels'
import { Button } from '../../ui/Button'
import { Slider } from '../../ui/Fields'

/** Compact pads: three equal columns must fit ~260px inspector width without H-scroll (FIX-COLOUR-C1 M1/M3). */
const SIZE = 52
const R = 20

type WheelId = keyof GradeWheels

const WHEELS: { id: WheelId; label: string }[] = [
  { id: 'lift', label: 'Lift' },
  { id: 'gamma', label: 'Gamma' },
  { id: 'gain', label: 'Gain' }
]

/** Map wheel offset (−1..1 RGB) to SVG position inside the circle. */
function thumbPos(ch: WheelChannels): { cx: number; cy: number } {
  // r → +x warm/red, b → −x cool, g → −y (up is magenta-ish via -g... keep simple: x=r-b, y=g)
  const x = (ch.r - ch.b) * 0.5
  const y = ch.g
  const len = Math.hypot(x, y)
  const scale = len > 1 ? 1 / len : 1
  return { cx: SIZE / 2 + x * scale * R, cy: SIZE / 2 - y * scale * R }
}

function fromPos(cx: number, cy: number): Pick<WheelChannels, 'r' | 'g' | 'b'> {
  let x = (cx - SIZE / 2) / R
  let y = -((cy - SIZE / 2) / R)
  const len = Math.hypot(x, y)
  if (len > 1) {
    x /= len
    y /= len
  }
  // Inverse of thumbPos approximation: x ≈ (r-b)/2, y ≈ g, keep luminance-ish neutral
  const g = Math.max(-1, Math.min(1, y))
  const r = Math.max(-1, Math.min(1, x))
  const b = Math.max(-1, Math.min(1, -x))
  return { r, g, b }
}

function WheelPad({
  id,
  channels,
  onDrag,
  onReset
}: {
  id: WheelId
  channels: WheelChannels
  onDrag: (next: WheelChannels, coalesce: boolean) => void
  onReset: () => void
}): React.JSX.Element {
  const svgRef = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)
  const { cx, cy } = thumbPos(channels)

  const move = (clientX: number, clientY: number, coalesce: boolean): void => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const px = ((clientX - rect.left) / rect.width) * SIZE
    const py = ((clientY - rect.top) / rect.height) * SIZE
    const rgb = fromPos(px, py)
    onDrag({ ...channels, ...rgb }, coalesce)
  }

  return (
    <div
      data-testid={`clip-colour-wheel-${id}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        flex: '1 1 0',
        width: 0,
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden'
      }}
    >
      <span className="muted small">{WHEELS.find((w) => w.id === id)?.label}</span>
      <svg
        ref={svgRef}
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        data-testid={`clip-colour-wheel-${id}-pad`}
        style={{
          borderRadius: '50%',
          background: 'conic-gradient(from 0deg, #e66, #ee6, #6e6, #6ee, #66e, #e6e, #e66)', // design-check-allow: hue wheel is colour data, same in every skin
          touchAction: 'none',
          cursor: 'crosshair',
          flex: 'none'
        }}
        onDoubleClick={onReset}
        onPointerDown={(e) => {
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e.clientX, e.clientY, true)
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return
          move(e.clientX, e.clientY, true)
        }}
        onPointerUp={() => {
          dragging.current = false
        }}
      >
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="var(--panel)" fillOpacity={0.35} stroke="var(--border)" />
        <circle cx={cx} cy={cy} r={6} fill="var(--text)" stroke="var(--panel)" strokeWidth={1} data-testid={`clip-colour-wheel-${id}-thumb`} />
      </svg>
      {/* Master via shared Slider (qa-ui allowlist); clip width so three pads fit ~260px. */}
      <div data-testid={`clip-colour-wheel-${id}-master`} style={{ width: '100%', minWidth: 0, maxWidth: '100%', overflow: 'hidden' }}>
        <Slider
          className="grade-wheel-master"
          label="Master"
          min={-1}
          max={1}
          step={0.01}
          value={channels.master}
          reset={0}
          format={(v) => v.toFixed(2)}
          onChange={(v) => onDrag({ ...channels, master: v }, true)}
        />
      </div>
    </div>
  )
}

export function GradeWheelsEditor({
  grade,
  onChange,
  coalesceKey
}: {
  grade: GradeSpec
  onChange: (next: GradeSpec, label: string, coalesce?: string) => void
  coalesceKey: (name: string) => string
}): React.JSX.Element {
  const wheels = grade.wheels ?? identityWheels()
  const setWheel = (id: WheelId, ch: WheelChannels, coalesce: boolean): void => {
    const next = { ...wheels, [id]: ch }
    onChange({ ...grade, wheels: next }, `Colour ${id}`, coalesce ? coalesceKey(`grade-wheel:${id}`) : undefined)
  }

  return (
    <div
      className="inspector-fieldset"
      data-testid="clip-colour-wheels"
      style={{ marginTop: 8, minWidth: 0, maxWidth: '100%', overflowX: 'hidden' }}
    >
      <div
        className="row gap"
        style={{ alignItems: 'center', flexWrap: 'wrap', minWidth: 0, maxWidth: '100%', overflow: 'hidden' }}
      >
        <span className="muted small">Colour wheels</span>
        <Button
          type="button"
          kind="ghost"
          className="small"
          data-testid="clip-colour-wheels-reset"
          disabled={isIdentityWheels(wheels)}
          onClick={() => onChange({ ...grade, wheels: identityWheels() }, 'Reset colour wheels')}
        >
          Reset wheels
        </Button>
      </div>
      <div
        data-testid="clip-colour-wheels-row"
        style={{
          display: 'flex',
          flexWrap: 'nowrap',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 6,
          minWidth: 0,
          maxWidth: '100%',
          width: '100%',
          overflow: 'hidden',
          boxSizing: 'border-box'
        }}
      >
        {WHEELS.map((w) => (
          <WheelPad
            key={w.id}
            id={w.id}
            channels={wheels[w.id]}
            onDrag={(ch, coalesce) => setWheel(w.id, ch, coalesce)}
            onReset={() => setWheel(w.id, { r: 0, g: 0, b: 0, master: 0 }, false)}
          />
        ))}
      </div>
    </div>
  )
}
