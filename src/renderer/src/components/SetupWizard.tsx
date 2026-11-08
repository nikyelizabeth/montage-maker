import { useEffect, useMemo, useState } from 'react'
import { AUTO_LOCK_MINUTES, DEFAULT_AUTO_LOCK, PREP_POLICIES } from '../../../shared/library'
import { EXPORT_FORMATS, type ExportFormatId } from '../../../shared/exportFormats'
import { MODE_LABELS, QUALITY_LABELS, verifiedEncoders, type OutputQuality, type PerfMode, type PerfSnapshot } from '../../../shared/perf'
import {
  applyDraft,
  draftFrom,
  folderNotes,
  folderProblem,
  fpsChoices,
  initialSetup,
  libraryPlan,
  MAKE_CHOICES,
  SETUP_STEPS,
  STARTUP_LABELS,
  setupChanges,
  setupOverview,
  ZOOMS,
  type FolderCheck,
  type LibrarySetup,
  type MakeChoice,
  type MotionPref,
  type SetupDraft,
  type SetupLibraryState,
  type SetupState
} from '../../../shared/setup'
import type { AppSettings, SecurityState, UiPrefs } from '../../../shared/types'
import { refreshLibrary, useLibrary } from '../store/library'
import { Benchmark } from './PerformanceDialog'
import { TOOLTIP_DELAYS } from '../../../shared/help'
import { errText, ProtectSetupDialog } from './ProtectionDialogs'
import { SecurityDialog } from './SecurityDialog'
import { Dialog } from '../ui/Dialog'
import { BrandLockup } from './BrandMark'
import { LoginWatermark } from './LoginParts'
import { Button } from '../ui'
import { ResolutionPicker } from './ResolutionPicker'
import { formatBytes } from './StorageDialog'
import { DisplayNameInput } from './HomePage'
import { cleanAppearance, ACCENTS, ACCENT_COLORS, ACCENT_LABEL, THEME_LABEL, THEME_MODES, SKIN_SURFACES, themePreviewSkins, type AccentName } from '../../../shared/appearance'
import { STUDIO_ACCENT } from '../../../shared/workspaceMode'
import { resolvedTheme } from '../appearance'
import { Icon } from './icons'
import { Popover } from '../ui/Popup'
import { FLAGS } from '../../../shared/startup'
import { cleanDisplayName, displayNameProblem } from '../../../shared/profile'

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

type Phase = 'edit' | 'applying' | 'password' | 'done'

function useFolderCheck(dir: string | null): FolderCheck | null {
  const [check, setCheck] = useState<FolderCheck | null>(null)
  useEffect(() => {
    let live = true
    setCheck(null)
    if (dir) void window.api.setup.checkFolder(dir).then((c) => live && setCheck(c))
    return () => {
      live = false
    }
  }, [dir])
  return check
}

function FolderRow({
  label,
  value,
  fallback,
  use,
  changed,
  onPick,
  onReset,
  onBlocked
}: {
  label: string
  /** null: the default place, described by `fallback`. */
  value: string | null
  fallback: string
  use: 'output' | 'projects'
  changed: boolean
  onPick: () => void
  onReset?: () => void
  onBlocked: (blocked: boolean) => void
}): React.JSX.Element {
  const check = useFolderCheck(value)
  const problem = check ? folderProblem(check) : null
  const blocked = changed && !!problem
  useEffect(() => onBlocked(blocked), [blocked, onBlocked])
  return (
    <div className="setup-folder">
      <div className="row">
        <strong>{label}</strong>
        <button title="Picks another folder. Write access and free space are checked; nothing is saved until you click Apply." onClick={onPick}>
          Choose…
        </button>
        {onReset && value !== null && (
          <button className="link small" title={`Goes back to the default: ${fallback}`} onClick={onReset}>
            use default
          </button>
        )}
      </div>
      <code className="path" title={value ?? fallback}>
        {value ?? fallback}
      </code>
      {problem && <p className={blocked ? 'warn' : 'warn-text small'}>{problem}</p>}
      {check && !problem && check.free != null && <span className="muted small">{formatBytes(check.free)} free on that drive</span>}
      {check && folderNotes(check, use).map((n) => <p key={n} className="muted small">{n}</p>)}
    </div>
  )
}

const MODE_TEXT: Record<UiPrefs['startMode'], string> = { last: 'The mode I used last', quick: 'Quick Mode', advanced: 'Advanced Mode' }
const MODE_TIPS: Record<UiPrefs['startMode'], string> = {
  last: 'Opens in whichever of Quick or Advanced Mode you used last',
  quick: 'Always opens in Quick Mode: add media, pick a layout and length, export',
  advanced: 'Always opens in Advanced Mode, with the timeline, scenes, effects, text and overlays'
}

function StartMode({ value, onChange }: { value: UiPrefs['startMode']; onChange: (v: UiPrefs['startMode']) => void }): React.JSX.Element {
  return (
    <fieldset className="setup-choices">
      <legend>Open the Montage workspace in</legend>
      {(Object.keys(MODE_TEXT) as UiPrefs['startMode'][]).map((m) => (
        <label key={m} className="check" title={MODE_TIPS[m]}>
          <input type="radio" name="setup-start" checked={value === m} onChange={() => onChange(m)} />
          {MODE_TEXT[m]}
        </label>
      ))}
    </fieldset>
  )
}

const LIBRARY_CHOICES: { id: LibrarySetup; label: string; help: string }[] = [
  { id: 'keep', label: 'Decide later', help: 'Nothing changes now. The Library tab has everything below when you want it.' },
  { id: 'plain', label: 'Unencrypted Library', help: 'Media is remembered where it is or copied into the Library folder, unencrypted.' },
  {
    id: 'mixed',
    label: 'Unencrypted, with protected folders',
    help: 'Most of the Library is unencrypted; protected folders keep encrypted copies. You choose which folders are protected.'
  },
  {
    id: 'encrypted',
    label: 'Everything encrypted',
    help: 'Everything in the Library (items, names, tags, folders) is encrypted with one password. While locked, nothing in it can be seen.'
  }
]

/** The existing hardware detection, in brief, and the optional benchmark. */
function HardwareAndBenchmark({ quality }: { quality: OutputQuality }): React.JSX.Element {
  const [snap, setSnap] = useState<PerfSnapshot | null>(null)
  useEffect(() => {
    void window.api.perf.hardware().then(setSnap)
    return window.api.perf.onChanged(setSnap)
  }, [])
  if (!snap) return <p className="muted small">Reading hardware…</p>
  const hw = snap.hardware
  const enc = verifiedEncoders(hw)
  return (
    <>
    <div className="setup-hw small">
      <div>
        {hw.cpuModel} · {hw.logicalCores} threads · {formatBytes(hw.totalRamBytes)} memory
      </div>
      {hw.gpus.map((g) => (
        <div key={g.index}>{g.name}</div>
      ))}
      <div className="muted">
        {hw.state !== 'ready'
          ? 'Testing encoders… (the processor is used until this finishes)'
          : enc.length
            ? `Hardware video encoding that passed its test here: ${enc.map((t) => t.label).join(', ')}.`
            : 'Video is encoded on the processor (no hardware encoder passed its test here).'}
      </div>
    </div>
    <Benchmark hwReady={hw.state === 'ready'} quality={quality} />
    </>
  )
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
  const [phase, setPhase] = useState<Phase>('edit')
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
  const nameOk = async (): Promise<boolean> => {
    if (SETUP_STEPS[step].id !== 'profile') return true
    setNameTried(true)
    if (displayNameProblem(name)) return false
    if (cleanDisplayName(name) === profileName) return true
    const err = await onSaveName(name)
    if (err) setError(err)
    return !err
  }
  const go = async (n: number): Promise<void> => {
    if (n > step && !(await nameOk())) return
    setStep(n)
    save({ step: n })
  }
  const later = (): void => {
    // A usable name typed so far is kept; otherwise the app asks for it after setup closes.
    if (SETUP_STEPS[step].id === 'profile' && !displayNameProblem(name) && cleanDisplayName(name) !== profileName) void onSaveName(name)
    save({})
    onClose()
  }
  const skip = (): void => {
    onPatch({ setup: { ...saved, status: 'skipped', step: 0, draft: undefined } })
    onNotice('Setup skipped. It is in Settings → Setup… whenever you want it.')
    onClose()
  }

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

  /** The Library steps after the shared password (if one was needed) is set. */
  const finishLibrary = async (done: string[], passwordSet: boolean): Promise<void> => {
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

  const apply = async (): Promise<void> => {
    setPhase('applying')
    setError(null)
    const done: string[] = []
    try {
      if (draft.preparation !== before.preparation) await window.api.library.setPolicy(draft.preparation)
      onPatch({ ...applyDraft(settings, draft), setup: { ...saved, status: 'done', step: 0, draft: undefined, finishedAt: new Date().toISOString() } })
      done.push(changes.length ? 'Settings saved.' : 'Nothing needed changing.')
      if (plan.create) {
        await window.api.library.create()
        done.push(`Library created in ${lib?.root ?? 'its folder'}. It is empty; nothing was imported.`)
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

  if (phase === 'password')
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

  const id = SETUP_STEPS[step].id
  const last = step === SETUP_STEPS.length - 1

  const wizardActions =
    phase === 'done' ? (
      <Button
        kind="primary"
        onClick={() => {
          onClose()
          if (draft.openTutorial) onOpenTutorial?.()
        }}
        autoFocus
      >
        Close
      </Button>
    ) : (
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
          <Button kind="primary" disabled={phase !== 'edit' || stepBlocked} title={stepBlocked ? 'Choose usable folders first' : 'Next step. Nothing changes until you finish on the last step.'} onClick={() => void go(step + 1)}>
            Continue
          </Button>
        )}
      </>
    )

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
          {phase === 'done' && (
            <>
              <ul>
                {results.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <p className="muted small">Every choice is in the ordinary settings too, and setup can be run again from Settings → Setup….</p>
            </>
          )}

          {phase !== 'done' && id === 'quick' && <p className="onb-step-title">Quick setup</p>}
          {phase !== 'done' && id === 'look' && <p className="onb-step-title">Pick your look</p>}
          {phase !== 'done' && id === 'profile' && <p className="onb-step-title">Create your profile</p>}

          {phase !== 'done' && id === 'quick' && (
            <details className="onb-adv" data-testid="setup-adv-startmode">
              <summary>Advanced: Quick and Advanced Mode, which to start in</summary>
              <p className="small">
                Montage Mirage has two ways to work. <strong>Quick Mode</strong> makes a montage in a few steps: add media, pick a layout and length, export. <strong>Advanced Mode</strong>{' '}
                adds the timeline, scenes, effects, text and overlays. You can switch at any time with the buttons at the top.
              </p>
              <StartMode value={draft.startMode} onChange={(v) => set({ startMode: v })} />
              <p className="muted small">
                Setup only changes settings. It doesn't import, copy, encrypt or move any files unless a step says so, and nothing changes until you finish on the last step. Skip any
                step; every choice can be changed later in Settings.
              </p>
            </details>
          )}

          {phase !== 'done' && id === 'make' && (
            <fieldset className="setup-choices onb-cards" data-testid="setup-make">
              <legend>What do you want to make? Pick any.</legend>
              {makeChoices.map((c) => (
                <label key={c.id} className={`check onb-card-choice${makes.includes(c.id) ? ' on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={makes.includes(c.id)}
                    onChange={(e) => setMakes((m) => (e.target.checked ? [...m, c.id] : m.length > 1 ? m.filter((x) => x !== c.id) : m))}
                  />
                  <span
                    className="onb-tile-icon"
                    aria-hidden="true"
                    style={{ background: `linear-gradient(135deg, ${STUDIO_ACCENT[c.id].from}, ${STUDIO_ACCENT[c.id].to})` }}>
                    <Icon name={c.id} size={20} />
                  </span>
                  <span className="onb-tile-text">
                    <strong>{c.label}</strong>
                    <span className="muted small">{c.help}</span>
                  </span>
                  <span className="onb-tile-check" aria-hidden="true">
                    ✓
                  </span>
                </label>
              ))}
              <p className="muted small onb-cards-note">You can add or hide studios anytime.</p>
            </fieldset>
          )}

          {phase !== 'done' && id === 'profile' && (
            <div className="onb-profile" data-testid="setup-profile">
              <div className="onb-profile-form">
                <DisplayNameInput value={name} onChange={setName} autoFocus showProblem={nameTried} />
                <label className="check">
                  <input
                    type="checkbox"
                    checked={draft.protectNewProjects}
                    title="When you create a project, you’re asked whether to give it its own password. Existing projects aren’t changed."
                    onChange={(e) => set({ protectNewProjects: e.target.checked })}
                  />
                  Offer a password for each new project
                </label>
              </div>
              <div className="onb-profile-info-col">
                <div className="onb-info-card">
                  <strong>Encrypted on this device</strong>
                  <span className="muted small">
                    App lock: {security.mode === 'off' ? 'no lock' : security.mode === 'pin' ? 'PIN' : 'password'}.{' '}
                    <button className="link small" title="Opens the app lock settings. Changes made there take effect straight away, separately from Finish." onClick={() => setSecurity2(true)}>
                      {security.mode === 'off' ? 'Protect with a PIN or password' : 'Change the app lock'}
                    </button>
                  </span>
                </div>
                <div className="onb-info-card">
                  <strong>Private Browsing</strong>
                  <span className="muted small">Separate from project passwords; stays as it is unless you set it up.</span>
                </div>
                <Popover label="More about profile and privacy" trigger="?">
                  <p className="small">
                    App lock hides the app behind a PIN or password. Private Browsing and project passwords are separate: they stay as they are unless you set them up yourself.
                  </p>
                </Popover>
              </div>
            </div>
          )}

          {phase !== 'done' && id === 'quick' && (
            <ul className="setup-quick" data-testid="setup-quick">
              {makes.includes('video') || makes.includes('combined') ? (
                <li>
                  <strong>Video</strong>
                  <span className="muted small">
                    {' '}
                    {EXPORT_FORMATS.find((f) => f.id === draft.format)?.label}, {draft.fps} fps, {QUALITY_LABELS[draft.quality]}. Exports go to {draft.outputDir}.
                  </span>{' '}
                  <button
                    className="link small"
                    title="Opens the export folder and format settings below"
                    onClick={() => {
                      const d = document.querySelector<HTMLDetailsElement>('[data-testid="setup-adv-folders"]')
                      if (d) {
                        d.open = true
                        d.scrollIntoView({ block: 'nearest' })
                      }
                    }}>
                    Change
                  </button>
                </li>
              ) : null}
              {FLAGS.musicStudio && (makes.includes('music') || makes.includes('combined')) && (
                <li>
                  <strong>Music</strong>
                  <span className="muted small"> The audio device is chosen in the Music studio (Audio device setup) the first time you open it.</span>
                </li>
              )}
              <li>
                <strong>Computer use</strong>
                <span className="muted small"> {MODE_LABELS[draft.perfMode === 'custom' ? 'balanced' : draft.perfMode].label} (see Performance below).</span>
              </li>
              <li>
                <button className="link small" onClick={() => void go(SETUP_STEPS.length - 1)} title="Uses everything as it is and goes to the last step">
                  Skip all
                </button>
              </li>
            </ul>
          )}

          {phase !== 'done' && id === 'quick' && (
            <details className="onb-adv" data-testid="setup-adv-folders">
              <summary>Folders: exports, conversions, projects, Library, favourites</summary>
              <FolderRow
                label="Finished exports"
                value={draft.outputDir}
                fallback=""
                use="output"
                changed={draft.outputDir !== before.outputDir}
                onPick={() => void pick('Folder for finished exports', draft.outputDir, (d) => set({ outputDir: d }))}
                onBlocked={block['output']}
              />
              <FolderRow
                label="Conversions"
                value={draft.convertDir}
                fallback={`Inside the export folder: ${draft.outputDir}\\Converted`}
                use="output"
                changed={draft.convertDir !== before.convertDir}
                onPick={() => void pick('Folder for converted files', draft.convertDir ?? draft.outputDir, (d) => set({ convertDir: d }))}
                onReset={() => set({ convertDir: null })}
                onBlocked={block['convert']}
              />
              <FolderRow
                label="Split / Trim pieces"
                value={draft.splitDir}
                fallback={`Inside the export folder: ${draft.outputDir}\\Split`}
                use="output"
                changed={draft.splitDir !== before.splitDir}
                onPick={() => void pick('Folder for Split / Trim pieces', draft.splitDir ?? draft.outputDir, (d) => set({ splitDir: d }))}
                onReset={() => set({ splitDir: null })}
                onBlocked={block['split']}
              />
              <FolderRow
                label="Projects (where Save and Open start)"
                value={draft.projectsDir}
                fallback={info ? `Documents: ${info.documents}` : 'Documents'}
                use="projects"
                changed={draft.projectsDir !== before.projectsDir}
                onPick={() => void pick('Folder for projects', draft.projectsDir ?? info?.documents ?? null, (d) => set({ projectsDir: d }))}
                onReset={() => set({ projectsDir: null })}
                onBlocked={block['projects']}
              />
              <div className="setup-folder">
                <div className="row">
                  <strong>Library</strong>
                  <button
                    title="Opens the Library in another folder right away (an existing Library there is opened). Nothing is moved."
                    onClick={async () => {
                      const dir = await window.api.library.chooseDir()
                      if (dir) refreshLibrary()
                    }}
                  >
                    Use another folder…
                  </button>
                </div>
                <code className="path">{lib?.root ?? info?.libraryDir ?? ''}</code>
                <span className="muted small">
                  {lib?.exists
                    ? `A Library is here with ${(lib.assets.length).toLocaleString()} visible item${lib.assets.length === 1 ? '' : 's'}.`
                    : 'No Library here yet. It is only created if you choose a Library type on the Protection step, or later on the Library tab.'}
                </span>
                {!!lib?.exists && (
                  <p className="muted small">
                    Choosing another folder only changes which Library is open; nothing is moved. To move this Library with its contents, use “move…” at the bottom of the Library tab: it
                    copies and checks everything and keeps the original.
                  </p>
                )}
              </div>
              <div className="setup-folder">
                <strong>Temporary work files</strong>
                <code className="path">{info?.workDir ?? ''}</code>
                <span className="muted small">Cleaned up automatically. This place can't be changed in this version.</span>
              </div>
              <div className="setup-folder">
                <div className="row">
                  <strong>Favourite source folders (optional)</strong>
                  <button
                    title="Adds a shortcut offered when importing into the Library (up to 20). Nothing in the folder is imported or changed."
                    onClick={() =>
                      void pick('Add a favourite source folder', null, (d) => set({ favorites: [...draft.favorites.filter((f) => f.toLowerCase() !== d.toLowerCase()), d].slice(0, 20) }))
                    }
                  >
                    Add…
                  </button>
                </div>
                <span className="muted small">
                  Shortcuts offered when you import into the Library. Adding one doesn't import, copy, encrypt, move or delete anything in it.
                </span>
                {draft.favorites.map((f) => (
                  <div key={f} className="row">
                    <code className="path">{f}</code>
                    <button className="link small" title="Removes this shortcut only. The folder and its files aren’t touched." onClick={() => set({ favorites: draft.favorites.filter((x) => x !== f) })}>
                      remove
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}

          {phase !== 'done' && id === 'profile' && (
            <details className="onb-adv" data-testid="setup-adv-protection">
              <summary>Advanced: Library protection, project passwords, auto-lock</summary>
              <div className="setup-explain small">
                <p>
                  <strong>App lock</strong> hides the app behind a PIN or password. It can also encrypt the app's own files (settings, autosave, saved lists). It doesn't encrypt your media
                  or project files. Currently: <strong>{security.mode === 'off' ? 'no lock' : security.mode === 'pin' ? 'PIN' : 'password'}</strong>.{' '}
                  <button className="link small" title="Opens the app lock settings. Changes made there take effect straight away, separately from Apply." onClick={() => setSecurity2(true)}>
                    Set up the app lock…
                  </button>
                </p>
                <p>
                  <strong>Project passwords</strong> encrypt one project file, its autosaves, backups and export jobs with a password of its own. Existing projects stay as they are
                  unless you protect them yourself (Montage tab → project menu → Protect with password…).
                </p>
                <p>
                  <strong>Library protection</strong> keeps encrypted copies of media imported into protected folders. The files you import from stay where they are, unencrypted;
                  remove them yourself if you no longer want them.
                </p>
              </div>
              <fieldset className="setup-choices">
                <legend>The Library</legend>
                {LIBRARY_CHOICES.map((c) => (
                  <label key={c.id} className="check" title={c.help}>
                    <input type="radio" name="setup-library" checked={draft.library === c.id} onChange={() => set({ library: c.id })} />
                    <span>
                      {c.label}
                      <span className="muted small"> — {c.help}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              {(draft.library === 'mixed' || draft.library === 'encrypted') && libState.shared === 'none' && (
                <p className="small">
                  After Apply you choose the shared password. It opens every protected folder that uses it, and nothing else: a folder can instead have its own password, which the
                  shared password doesn't open, and project passwords and the app lock stay separate. A recovery key is offered (recommended); without one, a forgotten password
                  means the encrypted files can't be opened again.
                </p>
              )}
              {plan.note && <p className="warn-text small">{plan.note}</p>}
              <label className="check">
                <input
                  type="checkbox"
                  checked={draft.protectNewProjects}
                  title="When you create a project, you’re asked whether to give it its own password. Existing projects aren’t changed."
                  onChange={(e) => set({ protectNewProjects: e.target.checked })} />
                Offer a password for each new project
                <span className="muted small"> — asked when you create one; you can cancel it each time.</span>
              </label>
              {protects && (
                <div className="row">
                  <label className="field small">
                    <span>Lock protected folders when idle for</span>
                    <select
                      value={draft.autoLock.idleMinutes}
                      title="How long the app can go unused before protected folders lock again and need their password. Saved when you click Apply."
                      onChange={(e) => set({ autoLock: { ...draft.autoLock, idleMinutes: Number(e.target.value) } })}>
                      {AUTO_LOCK_MINUTES.map((m) => (
                        <option key={m} value={m}>
                          {m === 0 ? 'Never' : m < 60 ? `${m} min` : `${m / 60} hour${m === 60 ? '' : 's'}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="check small">
                    <input
                      type="checkbox"
                      checked={draft.autoLock.onSleep}
                      title="Locks protected folders when Windows sleeps or the computer is locked, whatever the idle time"
                      onChange={(e) => set({ autoLock: { ...draft.autoLock, onSleep: e.target.checked } })} />
                    Also when the computer sleeps or is locked
                  </label>
                </div>
              )}
              <p className="muted small">
                Setup never turns on erasing data after wrong passwords and doesn't change retry limits. Those stay in Settings → Security → Protection.
              </p>
            </details>
          )}

          {phase !== 'done' && id === 'quick' && (
            <details className="onb-adv" data-testid="setup-adv-performance">
              <summary>Performance and background preparation</summary>
              <HardwareAndBenchmark quality={draft.quality} />
              <fieldset className="setup-choices">
                <legend>How much of the computer jobs may use</legend>
                {(['auto', 'balanced', 'max', ...(before.perfMode === 'custom' ? ['custom'] : [])] as PerfMode[]).map((m) => (
                  <label key={m} className="check" title="How much of the processor, memory and graphics hardware background jobs may use. Never changes export quality.">
                    <input type="radio" name="setup-perf" checked={draft.perfMode === m} onChange={() => set({ perfMode: m })} />
                    <span>
                      {m === 'custom' ? 'Custom (keep my limits)' : MODE_LABELS[m].label}
                      <span className="muted small"> — {m === 'custom' ? 'The limits set in Settings → Performance.' : MODE_LABELS[m].hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <fieldset className="setup-choices">
                <legend>Preparing Library items in the background</legend>
                {PREP_POLICIES.filter((p) => p.id !== 'pause' || before.preparation === 'pause').map((p) => (
                  <label key={p.id} className="check" title="When thumbnails and preview copies of Library items are made in the background. Playback and exports come first.">
                    <input type="radio" name="setup-prep" checked={draft.preparation === p.id} onChange={() => set({ preparation: p.id })} />
                    <span>
                      {p.label}
                      <span className="muted small"> — {p.help}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <p className="muted small">Prepared files are kept in the cache; Settings → Storage and cache shows how much space they use and can clear them.</p>
            </details>
          )}

          {phase !== 'done' && id === 'quick' && (
            <details className="onb-adv" data-testid="setup-adv-outputs">
              <summary>Video defaults: format, size, frame rate, quality</summary>
              <label className="field">
                <span>Video format</span>
                <select value={draft.format} title="Starting video format for new projects and the Export dialog. Each export can still change it." onChange={(e) => set({ format: e.target.value as ExportFormatId })}>
                  {EXPORT_FORMATS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <span className="muted small">{EXPORT_FORMATS.find((f) => f.id === draft.format)?.note}</span>
              </label>
              <div className="row">
                <div className="field">
                  <span>Resolution</span>
                  <ResolutionPicker
                    value={draft.resolution}
                    title="Starting picture size, in pixels, for new projects (16:9, ultrawide, vertical, square or your own). The open project and existing projects keep theirs."
                    onChange={(resolution) => set({ resolution })}
                  />
                </div>
                <label className="field">
                  <span>Frame rate</span>
                  <select value={draft.fps} title="Starting frames per second for new projects. Higher is smoother but slower to export and larger." onChange={(e) => set({ fps: Number(e.target.value) })}>
                    {fpsChoices(draft.startMode === 'advanced', draft.fps).map((f) => (
                      <option key={f} value={f}>
                        {f} fps
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Quality</span>
                  <select value={draft.quality} title="Starting export quality for new projects: higher looks better but makes bigger files" onChange={(e) => set({ quality: e.target.value as OutputQuality })}>
                    {(Object.keys(QUALITY_LABELS) as OutputQuality[]).map((q) => (
                      <option key={q} value={q}>
                        {QUALITY_LABELS[q]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field">
                <span>If an export's file already exists</span>
                <select value={draft.collision} title="Starting choice for new exports when a file of the same name is already in the folder" onChange={(e) => set({ collision: e.target.value as SetupDraft['collision'] })}>
                  <option value="number">Add a number to the new file's name</option>
                  <option value="replace">Replace the existing file</option>
                </select>
              </label>
              <p className="muted small">
                Exports go to {draft.outputDir} (Folders step). These are the starting settings for new projects and the Export dialog; every export can still change them. The open
                project and existing projects keep their own settings.
              </p>
            </details>
          )}

          {phase !== 'done' && id === 'look' && (
            <div data-testid="setup-look" className="onb-look">
              {(() => {
                const ap = cleanAppearance(settings.ui.appearance)
                const setAp = (patch: Partial<typeof ap>): void => onPatch({ ui: { ...settings.ui, appearance: { ...ap, ...patch } } })
                const base = resolvedTheme()
                return (
                  <>
                    <span className="theme-previews" role="radiogroup" aria-label="Theme" data-testid="theme-previews">
                      {THEME_MODES.map((m) => (
                        <button
                          key={m}
                          type="button"
                          role="radio"
                          aria-checked={ap.theme === m}
                          data-theme-preview={m}
                          className={`theme-preview${ap.theme === m ? ' on' : ''}`}
                          title={THEME_LABEL[m]}
                          onClick={() => setAp({ theme: m })}>
                          <span className="theme-preview-swatch">
                            {themePreviewSkins(m).map((s) => (
                              <span key={s} className="theme-preview-half" style={{ background: SKIN_SURFACES[s].bg, borderColor: SKIN_SURFACES[s].border }}>
                                <span className="theme-preview-panel" style={{ background: SKIN_SURFACES[s].panel, borderColor: SKIN_SURFACES[s].border }}>
                                  <span style={{ background: SKIN_SURFACES[s].text }} />
                                  <span style={{ background: SKIN_SURFACES[s].muted }} />
                                </span>
                              </span>
                            ))}
                          </span>
                          <span className="theme-preview-name">{THEME_LABEL[m]}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!!ap.highContrast}
                        data-testid="setup-high-contrast"
                        className={`theme-preview${ap.highContrast ? ' on' : ''}`}
                        title="High contrast: stronger surfaces and borders. Applies on top of the theme."
                        onClick={() => setAp({ highContrast: ap.highContrast ? undefined : true })}>
                        <span className="theme-preview-swatch onb-hc-swatch" aria-hidden="true" />
                        <span className="theme-preview-name">High contrast</span>
                      </button>
                    </span>
                    <span className="accent-swatches" role="radiogroup" aria-label="Accent colour" data-testid="accent-swatches">
                      {ACCENTS.map((n: AccentName) => {
                        const on = !ap.custom && ap.accent === n
                        return (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            aria-label={ACCENT_LABEL[n]}
                            data-accent={n}
                            className={`accent-swatch${on ? ' on' : ''}`}
                            style={{ background: ACCENT_COLORS[base][n].accent }}
                            title={ACCENT_LABEL[n]}
                            onClick={() => {
                              const { custom: _c, ...rest } = ap
                              onPatch({ ui: { ...settings.ui, appearance: { ...rest, accent: n } } })
                            }}
                          />
                        )
                      })}
                    </span>
                  </>
                )
              })()}
            </div>
          )}

          {phase !== 'done' && id === 'look' && (
            <details className="onb-adv">
              <summary>Advanced: window, scale, motion, tooltips, tutorial</summary>
              <label className="field">
                <span>When Montage Mirage starts, the window opens</span>
                <select
                  data-testid="setup-startup"
                  value={draft.startup}
                  title="How the main window opens. A new install opens fullscreen the first time; this decides later starts. Applied when you click Apply."
                  onChange={(e) => set({ startup: e.target.value as SetupDraft['startup'] })}>
                  {(Object.keys(STARTUP_LABELS) as SetupDraft['startup'][]).map((m) => (
                    <option key={m} value={m}>
                      {STARTUP_LABELS[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Interface scale</span>
                <select value={draft.zoom} title="Makes all text and controls larger or smaller. Applied when you click Apply." onChange={(e) => set({ zoom: Number(e.target.value) })}>
                  {ZOOMS.map((z) => (
                    <option key={z} value={z}>
                      {Math.round(z * 100)}%
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Motion</span>
                <select value={draft.motion} title="Whether panels and menus slide and fade. ‘As Windows is set’ follows the Windows Animation effects setting." onChange={(e) => set({ motion: e.target.value as MotionPref })}>
                  <option value="system">As Windows is set (Animation effects)</option>
                  <option value="reduce">Reduced: no sliding or fading</option>
                  <option value="full">Full</option>
                </select>
              </label>
              <label className="field">
                <span>Tooltips</span>
                <select
                  value={String(draft.tips)}
                  title="Short explanations shown when you point at a control or reach it with the keyboard. The ⓘ buttons and the Tutorial work even when tooltips are off."
                  onChange={(e) => set({ tips: e.target.value === 'off' ? 'off' : Number(e.target.value) })}
                >
                  {TOOLTIP_DELAYS.map((t) => (
                    <option key={t.ms} value={t.ms}>
                      Show after a {t.label.toLowerCase()} wait
                    </option>
                  ))}
                  <option value="off">Off</option>
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={draft.openTutorial} title="Opens the Tutorial panel when you close the finished setup" onChange={(e) => set({ openTutorial: e.target.checked })} />
                Open the Tutorial when setup is done
                <span className="muted small"> — topics for every part of the app and short tours of the page you're on. It's always on the Tutorial button at the top.</span>
              </label>
            </details>
          )}

          {phase !== 'done' && id === 'land' && (
            <>
              <p>
                <strong>{cleanDisplayName(name) || profileName || 'You'}</strong>, after Finish you land in the Hub, ready to make{' '}
                {makes.map((m) => MAKE_CHOICES.find((c) => c.id === m)?.label.toLowerCase()).join(', ')}.
              </p>
              <h3>Changes</h3>
              {changes.length ? (
                <ul className="setup-summary">
                  {changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              ) : (
                <p>No changes: everything stays as it is.</p>
              )}
              <h3>Your setup</h3>
              <dl className="setup-overview small">
                {setupOverview(draft).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd className={/[\\/]/.test(v) ? 'path' : undefined}>{v}</dd>
                  </div>
                ))}
              </dl>
              {(plan.create || plan.setPassword || plan.encryptAll) && (
                <>
                  <h3>The Library</h3>
                  <ul className="small">
                    {plan.create && <li>An empty Library is created in {lib?.root ?? info?.libraryDir}.</li>}
                    {plan.setPassword && <li>You're asked for the shared password for protected folders (and offered a recovery key).</li>}
                    {plan.encryptAll && <li>The Library is switched to fully encrypted. It's empty, so nothing is copied.</li>}
                  </ul>
                </>
              )}
              {plan.note && <p className="warn-text small">{plan.note}</p>}
              <p className="muted small">
                Afterwards, items you add to the Library are prepared in the background ({PREP_POLICIES.find((p) => p.id === draft.preparation)?.label}); playback and exports
                come first. Setup doesn't import, copy, encrypt or move any files.
              </p>
            </>
          )}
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
        {(step > 0 || phase === 'done') && <div className="onb-actions">{wizardActions}</div>}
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
