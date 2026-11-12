import { ProtectSetupDialog } from './ProtectionDialogs'
import type { SetupWizardPhase } from './SetupWizardHelpers'

export function SetupWizardPasswordPhase({
  results,
  setResults,
  setPhase,
  finishLibrary
}: {
  results: string[]
  setResults: (r: string[]) => void
  setPhase: (p: SetupWizardPhase) => void
  finishLibrary: (done: string[], passwordSet: boolean) => Promise<void>
}): React.JSX.Element {
  return (
    <ProtectSetupDialog
      onCancel={() => {
        const done = [...results, 'The shared password was not set, so no protected folders exist yet. Set it up from the Library tab whenever you like.']
        setResults(done)
        setPhase('done')
      }}
      onDone={() => void finishLibrary([...results, 'Shared password set for protected folders.'], true)}
    />
  )
}
