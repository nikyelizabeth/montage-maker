import { useState } from 'react'
import { ASSIGN_MODES } from '../../../shared/assign'
import { panelLabel } from '../../../shared/montage/panelName'
import type { AssignMode, PanelConfig } from '../../../shared/types'

interface Props {
  count: number
  layout: number
  panels: PanelConfig[]
  title: string
  onApply: (panels: number[], mode: AssignMode) => void
  onClose: () => void
}

export function AssignDialog({ count, layout, panels, title, onApply, onClose }: Props): React.JSX.Element {
  const choosable = Array.from({ length: layout }, (_, i) => i).filter((i) => panels[i]?.source !== 'mirror')
  const [chosen, setChosen] = useState<number[]>(choosable)
  const [mode, setMode] = useState<AssignMode>('equal')

  const needsPanels = mode !== 'unassign'
  const perPanel =
    mode === 'copy' ? count : chosen.length ? `about ${Math.round(count / chosen.length)}` : 0

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <p className="muted">
          {count} item{count === 1 ? '' : 's'}. Choose which panels they play in.
        </p>

        <div className={`assign-panels ${needsPanels ? '' : 'disabled'}`}>
          {choosable.map((i) => (
            <label key={i} className={`chip ${chosen.includes(i) ? 'on' : ''}`}>
              <input
                type="checkbox"
                disabled={!needsPanels}
                title={needsPanels ? `Let these items play in panel ${i + 1}` : 'Not used with Leave shared'}
                checked={chosen.includes(i)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, i] : chosen.filter((x) => x !== i))}
              />
              {panelLabel(i, panels[i])}
            </label>
          ))}
          <button className="link" disabled={!needsPanels} title={needsPanels ? 'Tick every panel' : 'Not used with Leave shared'} onClick={() => setChosen(choosable)}>
            all
          </button>
          <button className="link" disabled={!needsPanels} title={needsPanels ? 'Untick every panel' : 'Not used with Leave shared'} onClick={() => setChosen([])}>
            none
          </button>
        </div>

        <div className="assign-modes">
          {ASSIGN_MODES.map((m) => (
            <label key={m.id} className={`mode ${mode === m.id ? 'on' : ''}`}>
              <input type="radio" checked={mode === m.id} onChange={() => setMode(m.id)} />
              <div>
                <strong>{m.label}</strong>
                <div className="muted small">{m.hint}</div>
              </div>
            </label>
          ))}
        </div>

        {needsPanels && chosen.length > 0 && (
          <p className="muted">
            {perPanel} item{perPanel === 1 ? '' : 's'} per panel.
          </p>
        )}

        <div className="modal-actions">
          <button title="Close without changing any assignments" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={needsPanels && chosen.length === 0}
            title={needsPanels && chosen.length === 0 ? 'Tick at least one panel first' : 'Change which panels these items play in (Undo brings the old assignments back)'}
            onClick={() => onApply(chosen, mode)}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  )
}
