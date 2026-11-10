import { MAKE_CHOICES, SETUP_STEPS, type MakeChoice, type SetupDraft, type SetupLibraryState, type SetupState } from '../../../shared/setup'
import type { AppSettings, SecurityState } from '../../../shared/types'
import type { LibrarySnapshot } from '../../../shared/library'
import { cleanDisplayName, displayNameProblem } from '../../../shared/profile'

import type { SetupWizardPhase } from '../store/setupWizardActions'
export type { SetupWizardPhase, SetupLibraryPlan } from '../store/setupWizardActions'
export { finishSetupLibrary, runSetupWizardApply } from '../store/setupWizardActions'

/** Shared props for step content + step body components (kept here to avoid a StepContent↔Steps import cycle). */
export type SetupWizardStepContentProps = {
  phase: SetupWizardPhase
  id: string
  draft: SetupDraft
  before: SetupDraft
  set: (patch: Partial<SetupDraft>) => void
  name: string
  setName: (n: string) => void
  nameTried: boolean
  makes: MakeChoice[]
  setMakes: React.Dispatch<React.SetStateAction<MakeChoice[]>>
  makeChoices: (typeof MAKE_CHOICES)[number][]
  security: SecurityState
  setSecurity2: (v: boolean) => void
  lib: LibrarySnapshot | null
  info: { workDir: string; documents: string; libraryDir: string } | null
  plan: { create: boolean; setPassword: boolean; encryptAll: boolean; note: string | null }
  libState: SetupLibraryState
  protects: boolean
  block: Record<string, (b: boolean) => void>
  pick: (title: string, current: string | null, apply: (dir: string) => void) => Promise<void>
  go: (n: number) => Promise<void>
  settings: AppSettings
  onPatch: (patch: Partial<AppSettings>) => void
  results: string[]
  changes: string[]
  profileName: string | null
  refreshLibrary: () => void
}

export async function validateSetupProfileName(
  step: number,
  name: string,
  profileName: string | null,
  onSaveName: (name: string) => Promise<string | null>,
  setNameTried: (v: boolean) => void,
  setError: (e: string | null) => void
): Promise<boolean> {
  if (SETUP_STEPS[step].id !== 'profile') return true
  setNameTried(true)
  if (displayNameProblem(name)) return false
  if (cleanDisplayName(name) === profileName) return true
  const err = await onSaveName(name)
  if (err) setError(err)
  return !err
}

export async function goSetupWizardStep(
  n: number,
  step: number,
  nameOk: () => Promise<boolean>,
  setStep: (n: number) => void,
  save: (patch: Partial<SetupState>) => void
): Promise<void> {
  if (n > step && !(await nameOk())) return
  setStep(n)
  save({ step: n })
}

export function setupWizardDecideLater(
  step: number,
  name: string,
  profileName: string | null,
  onSaveName: (name: string) => Promise<string | null>,
  save: (patch: Partial<SetupState>) => void,
  onClose: () => void
): void {
  if (SETUP_STEPS[step].id === 'profile' && !displayNameProblem(name) && cleanDisplayName(name) !== profileName) void onSaveName(name)
  save({})
  onClose()
}

export function setupWizardSkip(
  saved: SetupState,
  onPatch: (patch: Partial<AppSettings>) => void,
  onNotice: (m: string) => void,
  onClose: () => void
): void {
  onPatch({ setup: { ...saved, status: 'skipped', step: 0, draft: undefined } })
  onNotice('Setup skipped. It is in Settings → Setup… whenever you want it.')
  onClose()
}
