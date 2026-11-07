import { TRANSITION_LABELS } from '../../../shared/montage/txmath'
import { FILTER_LABELS, type FilterName, type TransitionKind } from '../../../shared/types'
import { startEffectDrag } from '../store/dragPayload'

/**
 * Filters and transitions as draggable chips. Dropping one on a timeline clip sets it on that clip (or on every selected
 * clip when the target is part of the selection) as one undo step. The cards below stay the way to set rules and scopes.
 */
export function EffectPalette(): React.JSX.Element {
  const filters = (Object.keys(FILTER_LABELS) as FilterName[]).filter((f) => f !== 'none')
  const transitions = Object.keys(TRANSITION_LABELS) as TransitionKind[]
  return (
    <div className="effect-palette" role="group" aria-label="Effects palette">
      <p className="hint small">Drag a filter or transition onto a clip in the timeline.</p>
      <div className="effect-palette-row" aria-label="Filters">
        {filters.map((f) => (
          <span key={f} className="chip" draggable title={`Drag onto a clip: ${FILTER_LABELS[f]}`} onDragStart={(e) => startEffectDrag(e.dataTransfer, { type: 'filter', filter: f })}>
            {FILTER_LABELS[f]}
          </span>
        ))}
      </div>
      <div className="effect-palette-row" aria-label="Transitions">
        {transitions.map((k) => (
          <span key={k} className="chip" draggable title={`Drag onto a clip: ${TRANSITION_LABELS[k]} transition`} onDragStart={(e) => startEffectDrag(e.dataTransfer, { type: 'transition', kind: k })}>
            {TRANSITION_LABELS[k]}
          </span>
        ))}
      </div>
    </div>
  )
}
