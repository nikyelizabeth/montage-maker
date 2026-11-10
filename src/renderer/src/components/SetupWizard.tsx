import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_AUTO_LOCK } from '../../../shared/library'
import { draftFrom, initialSetup, libraryPlan, MAKE_CHOICES, SETUP_STEPS, setupChanges, type MakeChoice, type SetupDraft, type SetupLibraryState, type SetupState } from '../../../shared/setup'
import type { AppSettings, SecurityState } from '../../../shared/types'
import { refreshLibrary, useLibrary } from '../store/library'
import { SecurityDialog } from './SecurityDialog'
import { Dialog } from '../ui/Dialog'
import { BrandLockup } from './BrandMark'
import { LoginWatermark } from './LoginParts'
import { Button } from '../ui'
import { FLAGS } from '../../../shared/startup'
import { SetupWizardActions } from './SetupWizardActions'
import {
  finishSetupLibrary,
  goSetupWizardStep,
  runSetupWizardApply,
  setupWizardDecideLater,
  setupWizardSkip,
  validateSetupProfileName,
  type SetupWizardPhase
} from './SetupWizardHelpers'
import { SetupWizardPasswordPhase } from './SetupWizardPasswordPhase'
import { SetupWizardStepContent } from './SetupWizardStepContent'

interface Props {
  settings: AppSettings
  security: SecurityState
  onPatch: (patch: Partial<AppSettings>) => void
  onClose: () => void
  onNotice: (m: string) => void
  /** Opens the Tutorial panel (after Close, when chosen on the Interface step). */
  onOpenTutorial?: () => void
  /** The display name saved so far (null: none yet). */
  profileName: string | null
  /** Saves the display name; returns an error to show, or null. */
  onSaveName: (name: string) => Promise<string | null>
}

/** First-run setup: choices are only kept until Apply; nothing is imported, encrypted or moved by it. */
export function SetupWizard({ settings, security, onPatch, onClose, onNotice, onOpenTutorial, profileName, onSaveName }: Props): React.JSX.Element {
  const [name, setName] = useState(profileName ?? '')
  const [nameTried, setNameTried] = useState(false)
  const lib = useLibrary()
  const autoLock = lib?.protection.autoLock ?? DEFAULT_AUTO_LOCK
  // What "no change" means: the settings when setup opened.
  const [before] = useState(() => draftFrom(settings, autoLock))
  const saved = settings.setup ?? initialSetup('existing')
  const resume = saved.status === 'started' || saved.status === 'pending'
  const [draft, setDraft] = useState<SetupDraft>(() => (resume && saved.draft ? saved.draft : before))
  const [step, setStep] = useState(() => (resume ? saved.step : 0))
  const [phase, setPhase] = useState<SetupWizardPhase>('edit')
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<string[]>([])
  const [blocked, setBlocked] = useState<Record<string, boolean>>({})
  const [info, setInfo] = useState<{ workDir: string; documents: string; libraryDir: string } | null>(null)
  const [security2, setSecurity2] = useState(false)
  useEffect(() => {
    void window.api.setup.info().then(setInfo)
  }, [])

  const set = (patch: Partial<SetupDraft>): void => setDraft((d) => ({ ...d, ...patch }))
  const block = useMemo(() => {
    const fns: Record<string, (b: boolean) => void> = {}
    for (const k of ['output', 'convert', 'split', 'projects']) fns[k] = (b: boolean) => setBlocked((m) => (m[k] === b ? m : { ...m, [k]: b }))
    return fns
  }, [])
  const stepBlocked = SETUP_STEPS[step].id === 'quick' && Object.values(blocked).some(Boolean)
  const [makes, setMakes] = useState<MakeChoice[]>(['video'])
  const makeChoices = MAKE_CHOICES.filter((c) => c.id === 'video' || FLAGS.musicStudio)

  const save = (patch: Partial<SetupState>): void => onPatch({ setup: { ...saved, status: 'started', step, draft, ...patch } })
  /** The name is required on the first page; it is saved straight away (not with Apply), so it is kept if setup stops. */
  const nameOk = (): Promise<boolean> => validateSetupProfileName(step, name, profileName, onSaveName, setNameTried, setError)
  const go = (n: number): Promise<void> => goSetupWizardStep(n, step, nameOk, setStep, save)
  const later = (): void => setupWizardDecideLater(step, name, profileName, onSaveName, save, onClose)
  const skip = (): void => setupWizardSkip(saved, onPatch, onNotice, onClose)

  const libState: SetupLibraryState = {
    exists: !!lib?.exists,
    items: lib?.assets.length ?? 0,
    mode: lib?.mode ?? 'plain',
    shared: lib?.protection.shared ?? 'none',
    lockedAreas: !!lib?.protection.areas.some((a) => !a.unlocked)
  }
  const plan = libraryPlan(draft.library, libState)
  const changes = setupChanges(before, draft)
  const protects = draft.library === 'mixed' || draft.library === 'encrypted' || (lib?.protection.areas.length ?? 0) > 0
  const lockChanged = draft.autoLock.idleMinutes !== before.autoLock.idleMinutes || draft.autoLock.onSleep !== before.autoLock.onSleep

  const pick = async (title: string, current: string | null, apply: (dir: string) => void): Promise<void> => {
    const dir = await window.api.setup.pickFolder(title, current)
    if (dir) apply(dir)
  }

  const finishLibrary = (done: string[], passwordSet: boolean): Promise<void> =>
    finishSetupLibrary(done, passwordSet, { libState, plan, lockChanged, protects, draft, setResults, setPhase })

  const apply = (): Promise<void> =>
    runSetupWizardApply({
      draft,
      before,
      settings,
      saved,
      changes,
      plan,
      libRoot: lib?.root,
      setPhase,
      setError,
      setResults,
      onPatch,
      finishLibrary
    })

  if (phase === 'password')
    return <SetupWizardPasswordPhase results={results} setResults={setResults} setPhase={setPhase} finishLibrary={finishLibrary} />

  const id = SETUP_STEPS[step].id

  const onFinishClose = (): void => {
    onClose()
    if (draft.openTutorial) onOpenTutorial?.()
  }

  return (
    <>
      <div
        className="onb-screen"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onb-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && phase === 'edit' && !security2) later()
        }}
      >
        <LoginWatermark />
        <div className="onb-card">
        <h1 id="onb-title" className="sr-only">
          {phase === 'done' ? 'Setup finished' : 'Set up Montage Mirage'}
        </h1>
        {phase === 'edit' && step > 0 && (
          <button className="link small onb-skip" title="Closes setup and discards these choices; nothing is changed. Setup stays in Settings → Setup…." onClick={skip}>
            Skip
          </button>
        )}
        {phase !== 'done' && step === 0 && (
          <div className="onb-hero">
            <div className="onb-hero-brand" role="img" aria-label="Montage Mirage">
              <BrandLockup size={72} variant="stacked" />
            </div>
            <p className="onb-tagline">Video, music, live, image and documents in one project.</p>
            <div className="onb-hero-actions">
              <Button kind="primary" disabled={phase !== 'edit'} autoFocus onClick={() => void go(1)}>
                Get started
              </Button>
              <Button disabled={phase !== 'edit'} title="Closes setup and discards these choices; nothing is changed. Setup stays in Settings → Setup…." onClick={skip}>
                Skip setup
              </Button>
            </div>
          </div>
        )}
        <div className="setup-body">
          <SetupWizardStepContent
            phase={phase}
            id={id}
            draft={draft}
            before={before}
            set={set}
            name={name}
            setName={setName}
            nameTried={nameTried}
            makes={makes}
            setMakes={setMakes}
            makeChoices={makeChoices}
            security={security}
            setSecurity2={setSecurity2}
            lib={lib}
            info={info}
            plan={plan}
            libState={libState}
            protects={protects}
            block={block}
            pick={pick}
            go={go}
            settings={settings}
            onPatch={onPatch}
            results={results}
            changes={changes}
            profileName={profileName}
            refreshLibrary={refreshLibrary}
          />
          {error && <p className="warn">{error}</p>}
        </div>
        {phase !== 'done' && (
          <ol className="setup-steps onb-dots" aria-label="Steps">
            {SETUP_STEPS.map((s, i) => (
              <li key={s.id} className={i === step ? 'active' : i < step ? 'past' : ''} aria-current={i === step ? 'step' : undefined}>
                <button
                  className="link small"
                  disabled={phase !== 'edit' || stepBlocked}
                  title={phase !== 'edit' ? 'Not available while setup is applying' : stepBlocked ? 'Choose usable folders first' : `${s.label}. Goes to this step; choices made so far are kept.`}
                  onClick={() => go(i)}
                >
                  <span className="sr-only">{s.label}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {(step > 0 || phase === 'done') && (
          <div className="onb-actions">
            <SetupWizardActions phase={phase} step={step} stepBlocked={stepBlocked} onFinishClose={onFinishClose} go={go} apply={apply} />
          </div>
        )}
        </div>
      </div>
      {security2 && (
        <SecurityDialog
          state={security}
          tabs={['lock', 'recovery', 'encryption']}
          note="Retry limits and erasing data after wrong tries aren't part of setup; they stay on the Protection tab in Settings → Security."
          onClose={() => setSecurity2(false)}
        />
      )}
    </>
  )
}

/** Shown once to people who used the app before setup existed. */
export function SetupIntro({ onSetup, onDismiss }: { onSetup: () => void; onDismiss: () => void }): React.JSX.Element {
  return (
    <Dialog
      title="What's new"
      onClose={onDismiss}
      actions={
        <>
          <button onClick={onDismiss}>Not now</button>
          <button className="primary" onClick={onSetup} autoFocus>
            Open setup
          </button>
        </>
      }
    >
      <>
        <ul>
          <li>
            <strong>Library</strong>: keep media for reuse in any project, with folders, collections, favourites and background preparation.
          </li>
          <li>
            <strong>Protected folders and projects</strong>: encrypted Library folders (one shared password or their own) and projects with a password of their own.
          </li>
          <li>
            <strong>Outputs to the Library</strong>: exports, conversions and Split / Trim pieces can go straight into the Library, encrypted or not.
          </li>
          <li>
            <strong>Backup, restore and move</strong> for the whole Library, checked file by file.
          </li>
        </ul>
        <p className="muted small">
          Nothing has changed in your projects, folders or settings. A short setup can go through folders, protection, performance and defaults; nothing changes until you apply it.
        </p>
        <p className="muted small">Setup is always in Settings → Setup….</p>
      </>
    </Dialog>
  )
}
