import { SETUP_STEPS } from '../../../shared/setup'
import { Button } from '../ui'
import type { SetupWizardPhase } from './SetupWizardHelpers'

export function SetupWizardActions({
  phase,
  step,
  stepBlocked,
  onFinishClose,
  go,
  apply
}: {
  phase: SetupWizardPhase
  step: number
  stepBlocked: boolean
  /** Called when the user closes after setup is done (may open tutorial). */
  onFinishClose: () => void
  go: (n: number) => Promise<void>
  apply: () => Promise<void>
}): React.JSX.Element {
  const last = step === SETUP_STEPS.length - 1
  if (phase === 'done') {
    return (
      <Button kind="primary" onClick={onFinishClose} autoFocus>
        Close
      </Button>
    )
  }
  return (
    <>
      <span className="spacer" />
      {step > 0 && (
        <Button disabled={phase !== 'edit'} onClick={() => go(step - 1)}>
          Back
        </Button>
      )}
      {last ? (
        <Button
          kind="primary"
          disabled={phase !== 'edit'}
          title={phase !== 'edit' ? 'Applying your choices…' : 'Saves the choices listed and does the Library steps shown. No files are imported, copied or moved.'}
          onClick={() => void apply()}
        >
          {phase === 'applying' ? 'Applying…' : 'Finish → Hub'}
        </Button>
      ) : (
        <Button
          kind="primary"
          disabled={phase !== 'edit' || stepBlocked}
          title={stepBlocked ? 'Choose usable folders first' : 'Next step. Nothing changes until you finish on the last step.'}
          onClick={() => void go(step + 1)}
        >
          Continue
        </Button>
      )}
    </>
  )
}
