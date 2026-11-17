/**
 * Automation follows clips (1.6.14). Labs-gated Inspector switch: when on (the default), moving or duplicating a clip
 * also moves or copies the automation under it on its track. Preference only (not project data); one undo per edit.
 */
import { useSyncExternalStore } from 'react'
import { Switch } from '../../ui/Toggle'
import { InspectorGroup } from '../InspectorGroup'
import {
  AUTOMATION_FOLLOW_LABS_ID,
  isAutomationFollowOn,
  setAutomationFollowOn
} from '../../store/automationFollow'

function subscribe(cb: () => void): () => void {
  window.addEventListener('montage-automation-follow-changed', cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener('montage-automation-follow-changed', cb)
    window.removeEventListener('storage', cb)
  }
}

export function AutomationFollowControls(): React.JSX.Element {
  const on = useSyncExternalStore(subscribe, isAutomationFollowOn, () => true)
  return (
    <InspectorGroup title="Automation follow" hint="Move and duplicate clips with the automation under them" openFor={['audioTrack']}>
      <div className="inspector-fields" data-testid="automation-follow">
        <Switch
          label="Automation follows clips"
          checked={on}
          testId="automation-follow-switch"
          title="When on, moving or duplicating a clip also moves or copies the automation under it on its track (one undo step)"
          onChange={(v) => setAutomationFollowOn(v)}
        />
        <p className="muted" data-testid="automation-follow-hint">
          Default on. Applies while this Labs feature is enabled. Protected projects stay encrypted.
        </p>
      </div>
    </InspectorGroup>
  )
}

export { AUTOMATION_FOLLOW_LABS_ID }
