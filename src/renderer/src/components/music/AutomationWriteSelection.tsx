/**
 * Write automation to a selection (1.6.14). Labs-gated Inspector actions: write current values, snapshot all current
 * parameters, or relative-write the volume lane across the loop (or selected clip). One undo per action.
 */
import { useState } from 'react'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui'
import { InspectorGroup } from '../InspectorGroup'
import {
  AUTOMATION_WRITE_SELECTION_LABS_ID,
  relativeWriteAutomationSelection,
  snapshotAutomationToSelection,
  writeCurrentAutomationToSelection
} from '../../store/automationWriteSelection'

const note = (err: string | null): void => {
  if (err) window.dispatchEvent(new CustomEvent('mm-notice', { detail: err }))
}

export function AutomationWriteSelectionControls(): React.JSX.Element {
  const [delta, setDelta] = useState('3')
  return (
    <InspectorGroup
      title="Write to selection"
      hint="Write or snapshot automation across the loop, or relative-write volume"
      openFor={['audioTrack']}
    >
      <div className="inspector-fields" data-testid="automation-write-selection">
        <p className="muted" data-testid="automation-write-selection-hint">
          Uses the enabled loop range, or the selected clip when the loop is off. Each action is one undo step.
        </p>
        <div className="inspector-actions">
          <Button
            data-testid="automation-write-current"
            title="Write the current volume and pan values flat across the selection"
            onClick={() => note(writeCurrentAutomationToSelection())}
          >
            Write current values
          </Button>
          <Button
            data-testid="automation-write-snapshot"
            kind="ghost"
            title="Snapshot all current parameters of this track into automation across the selection"
            onClick={() => note(snapshotAutomationToSelection())}
          >
            Snapshot parameters
          </Button>
        </div>
        <TextField
          label="Relative volume (dB)"
          value={delta}
          data-testid="automation-write-delta"
          title="dB added to the volume lane across the selection"
          onChange={setDelta}
        />
        <div className="inspector-actions">
          <Button
            data-testid="automation-write-relative"
            kind="ghost"
            title="Add the relative dB to the volume lane across the selection"
            onClick={() => note(relativeWriteAutomationSelection(Number(delta)))}
          >
            Relative-write volume
          </Button>
        </div>
      </div>
    </InspectorGroup>
  )
}

export { AUTOMATION_WRITE_SELECTION_LABS_ID }
