import { gradeForClipSave, type GradeAdjustments, type GradeSpec } from '../../../shared/colour/gradeSpec'
import { Button } from './Button'

const ADJ_SLIDERS: { id: keyof GradeAdjustments; label: string; min: number; max: number; step: number }[] = [
  { id: 'exposure', label: 'Exposure', min: -5, max: 5, step: 0.05 },
  { id: 'contrast', label: 'Contrast', min: -1, max: 1, step: 0.01 },
  { id: 'saturation', label: 'Saturation', min: -1, max: 1, step: 0.01 },
  { id: 'temperature', label: 'Temperature', min: -1, max: 1, step: 0.01 },
  { id: 'tint', label: 'Tint', min: -1, max: 1, step: 0.01 }
]

/**
 * Bounded Inspector chrome for LAY-adjustment (Layers panel).
 * Lives under ui/ so controls count against the shared library, not one-off allowlist debt.
 */
export function AdjustmentGradeFields({
  grade,
  locked,
  onChange
}: {
  grade: GradeSpec
  locked?: boolean
  onChange: (g: GradeSpec | undefined, label: string, coalesce?: string) => void
}): React.JSX.Element {
  const tip = (text: string): string => (locked ? 'Unlock the layer to change this' : text)
  const setAdj = (id: keyof GradeAdjustments, value: number): void => {
    const next = { ...grade, adjustments: { ...grade.adjustments, [id]: value } }
    onChange(gradeForClipSave(next), `Adjustment ${id}`, `adj-grade:${id}`)
  }
  return (
    <div
      className="inspector-fieldset"
      data-testid="layer-adjustment-grade"
      title="Grades everything beneath this layer (same colour bake as clip Colour). Layers above stay ungraded."
    >
      <div className="row wrap">
        <Button
          type="button"
          disabled={locked}
          data-testid="layer-adjustment-reset"
          title={tip('Clear the grade back to no change')}
          onClick={() => onChange(undefined, 'Reset adjustment grade')}
        >
          Reset grade
        </Button>
      </div>
      {ADJ_SLIDERS.map((s) => (
        <label key={s.id} className="field slider" data-testid={`layer-adjustment-${s.id}`}>
          <span>{s.label}</span>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={grade.adjustments[s.id]}
            disabled={locked}
            title={tip(`${s.label} of the picture beneath`)}
            onChange={(e) => setAdj(s.id, Number(e.target.value))}
            onDoubleClick={() => setAdj(s.id, 0)}
          />
          <span className="value">{grade.adjustments[s.id].toFixed(2)}</span>
        </label>
      ))}
    </div>
  )
}

/** Add-adjustment control for the Layers toolbar (shared library). */
export function AddAdjustmentButton({ onClick }: { onClick: () => void }): React.JSX.Element {
  return (
    <Button
      type="button"
      data-testid="add-adjustment-layer"
      title="Add an adjustment layer that grades everything beneath it (colour only; nondestructive)"
      onClick={onClick}
    >
      Add adjustment…
    </Button>
  )
}
