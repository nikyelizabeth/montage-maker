import { applyDraft, type SetupDraft, type SetupLibraryState, type SetupState } from '../../../shared/setup'
import type { AppSettings } from '../../../shared/types'
import { refreshLibrary } from './library'

const errText = (err: unknown): string => ((err as Error)?.message ?? String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export type SetupWizardPhase = 'edit' | 'applying' | 'password' | 'done'

export type SetupLibraryPlan = {
  create: boolean
  setPassword: boolean
  encryptAll: boolean
  note: string | null
}

export async function finishSetupLibrary(
  done: string[],
  passwordSet: boolean,
  ctx: {
    libState: SetupLibraryState
    plan: SetupLibraryPlan
    lockChanged: boolean
    protects: boolean
    draft: SetupDraft
    setResults: (r: string[]) => void
    setPhase: (p: SetupWizardPhase) => void
  }
): Promise<void> {
  const { libState, plan, lockChanged, protects, draft, setResults, setPhase } = ctx
  try {
    const exists = libState.exists || plan.create
    if (exists && lockChanged && (passwordSet || protects)) {
      await window.api.library.setAutoLock(draft.autoLock)
      done.push('Auto-lock for protected folders saved.')
    }
    if (plan.encryptAll && (passwordSet || !plan.setPassword)) {
      await window.api.library.encrypt()
      done.push('The Library is now fully encrypted (it was empty, so nothing needed copying).')
    }
    refreshLibrary()
  } catch (err) {
    done.push(`The Library part didn't finish: ${errText(err)}. Your settings were saved; finish it on the Library tab.`)
  }
  setResults(done)
  setPhase('done')
}

export async function runSetupWizardApply(ctx: {
  draft: SetupDraft
  before: SetupDraft
  settings: AppSettings
  saved: SetupState
  changes: string[]
  plan: SetupLibraryPlan
  libRoot: string | undefined
  setPhase: (p: SetupWizardPhase) => void
  setError: (e: string | null) => void
  setResults: (r: string[]) => void
  onPatch: (patch: Partial<AppSettings>) => void
  finishLibrary: (done: string[], passwordSet: boolean) => Promise<void>
}): Promise<void> {
  const { draft, before, settings, saved, changes, plan, libRoot, setPhase, setError, setResults, onPatch, finishLibrary } = ctx
  setPhase('applying')
  setError(null)
  const done: string[] = []
  try {
    if (draft.preparation !== before.preparation) await window.api.library.setPolicy(draft.preparation)
    onPatch({ ...applyDraft(settings, draft), setup: { ...saved, status: 'done', step: 0, draft: undefined, finishedAt: new Date().toISOString() } })
    done.push(changes.length ? 'Settings saved.' : 'Nothing needed changing.')
    if (plan.create) {
      await window.api.library.create()
      done.push(`Library created in ${libRoot ?? 'its folder'}. It is empty; nothing was imported.`)
    }
    if (plan.setPassword) {
      setResults(done)
      setPhase('password')
      return
    }
    await finishLibrary(done, false)
  } catch (err) {
    setError(errText(err))
    setPhase('edit')
  }
}
