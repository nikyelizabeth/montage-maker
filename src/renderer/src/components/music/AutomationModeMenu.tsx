/**
 * Per-strip automation mode menu (Off / Read / Touch / Latch / Write / Trim).
 * Shared by the mixer strip and the arrangement track header; state lives in store/automationControl.ts.
 */
import { AUTOMATION_MODES } from '../../../../shared/music/automationModes'
import { AUTOMATION_MODE_HINT, AUTOMATION_MODE_LABEL } from '../../../../shared/music/automationControl'
import { setAutomationMode, useAutomationMode } from '../../store/automationControl'
import { Menu } from '../../ui'

export function AutomationModeMenu({ target, name, testId }: { target: string; name: string; testId: string }): React.JSX.Element {
  const mode = useAutomationMode(target)
  return (
    <span className="auto-mode" data-testid={testId} data-mode={mode}>
      <Menu
        label={`Automation mode of ${name}: ${AUTOMATION_MODE_LABEL[mode]}`}
        title={`Automation: ${AUTOMATION_MODE_LABEL[mode]}. ${AUTOMATION_MODE_HINT[mode]}`}
        trigger={<span className="auto-mode-text">{AUTOMATION_MODE_LABEL[mode]}</span>}
        entries={AUTOMATION_MODES.map((m) => ({ id: m, label: AUTOMATION_MODE_LABEL[m], checked: m === mode, run: () => setAutomationMode(target, m) }))}
      />
    </span>
  )
}
