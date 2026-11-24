import { useEffect, useState } from 'react'
import { Button, SearchField, Switch } from '../ui'
import { Dialog } from '../ui/Dialog'
import {
  matchSettingsSections,
  resolveSettingsSectionId,
  SETTINGS_SECTIONS,
  visibleSettingsSections,
  type SettingsSection
} from '../../../shared/settingsSections'
import { AppearanceSettings } from './AppearanceSettings'
import { AccessibilitySettings } from './AccessibilitySettings'
import { OnlineAssistantSettings } from './OnlineAssistantSettings'
import type { RouteTable } from '../../../shared/assistant/routing'
import { LocalAiControlsSection } from './LocalAiControlsSection'
import { CaptionsSettingsSection } from './CaptionsSettingsSection'
import { UpdateSettingsSection } from './UpdateSettingsSection'
import { LabsSettingsSection } from './LabsSettingsSection'
import { PrefsBooleanRow } from './PrefsBooleanRow'
import { consumePrefsJump } from './prefsSectionMemory'
import { AudioDeviceSetup } from './music/AudioDeviceSetup'
import { StoragePanel } from './StorageDialog'
import { MaintenancePanel, type MaintenancePanelApi } from './MaintenancePanel'
import { SettingsCamerasPanel } from './SettingsCamerasPanel'
import { HardwareSetupWizard, type HardwareWizardStatus, type HardwareWizardStep } from './HardwareSetupWizard'
import { SecurityPanel, type Tab as SecurityTab } from './SecurityDialog'
import { ProfileSettingsPanel } from './HomePage'
import type { Profile } from '../../../shared/profile'
import type { SecurityState, UiPrefs } from '../../../shared/types'
import { COUNTDOWN_MAX, COUNTDOWN_MIN, JOB_KINDS, KIND_LABEL, type BackgroundSettings, type FinishAction } from '../../../shared/background'
import { optionalTools, setToolHidden } from '../../../shared/toolbarModel'
import type { StartupMode } from '../../../shared/windowState'
import { DEFAULT_STARTUP, FLAGS, startupWorkspaces, type StartupPref, type StartupWorkspace } from '../../../shared/startup'
import { DEFAULT_TOOLTIPS, TOOLTIP_DELAYS } from '../../../shared/help'

const WORKSPACE_NAMES: Record<StartupWorkspace, string> = {
  montage: 'Montage',
  music: 'Music Studio',
  library: 'Library',
  convert: 'Convert',
  split: 'Split / Trim',
  jobs: 'Jobs',
  browser: 'Browser'
}

interface Props {
  ui: UiPrefs
  onChange: (ui: UiPrefs) => void
  onRestoreWorkspace: () => void
  background: BackgroundSettings
  onBackground: (b: BackgroundSettings) => void
  encrypted: boolean
  onCloudEnabled: (on: boolean) => void
  /** Per-task AI route table (`ai.routing`); undefined = every task local. */
  aiRouting?: RouteTable
  onAiRouting: (table: RouteTable) => void
  backupKeep: number
  autosaveSeconds: number
  onAutosaveSeconds: (seconds: number) => void
  onBackupKeep: (n: number) => void
  lockOpenProjectsWhenAppLocks: boolean
  onLockOpenProjectsWhenAppLocks: (on: boolean) => void
  onClose: () => void
  jumpSectionId?: string
  jumpPref?: string
  /** Open existing Performance dialog (Video & GPU details). */
  onOpenPerformance?: () => void
  /** Open Shortcuts editor. */
  onOpenShortcuts?: () => void
  /** Live Security state for the inline Privacy & security panel. */
  security?: SecurityState | null
  /** Tab to select after Security re-auth (e.g. Browser / Activity). */
  securityInitialTab?: SecurityTab
  /** Current profile for the inline Profiles panel. */
  profile?: Profile | null
  hasLock?: boolean
  onSaveProfile?: (patch: Partial<Profile>) => Promise<string | null>
  onSignOut?: () => void
  /** Injected maint IPC (shell builds this; keeps PreferencesDialog off the UI-layer allowlist). */
  maintenanceApi?: MaintenancePanelApi
}

function sectionMeta(id: string): SettingsSection | undefined {
  return SETTINGS_SECTIONS.find((s) => s.id === id)
}

function SettingsNavItems({ nav, show, active, query, selectSection }: {
  nav: SettingsSection[]
  show: string[]
  active: string
  query: string
  selectSection: (id: string) => void
}): React.JSX.Element {
  return (
    <>
      {nav.map((s) => {
        const visible = show.includes(s.id)
        if (!visible && query.trim()) return null
        return (
          <li key={s.id}>
            <Button
              type="button"
              kind="ghost"
              className={`settings-nav-item${active === s.id ? ' is-active' : ''}`}
              aria-current={active === s.id ? 'page' : undefined}
              disabled={!visible}
              data-settings-section={s.id}
              selected={active === s.id}
              onClick={() => selectSection(s.id)}
            >
              {s.title}
            </Button>
          </li>
        )
      })}
    </>
  )
}

/**
 * Settings window (SettingsV1): left nav, searchable content, optional hardware wizard rail.
 * Every prior Preferences control stays reachable under the remapped sections.
 */
export function PreferencesDialog({
  ui,
  onChange,
  onRestoreWorkspace,
  background: bg,
  onBackground,
  encrypted,
  onCloudEnabled,
  aiRouting,
  onAiRouting,
  backupKeep,
  onBackupKeep,
  autosaveSeconds,
  onAutosaveSeconds,
  lockOpenProjectsWhenAppLocks,
  onLockOpenProjectsWhenAppLocks,
  onClose,
  jumpSectionId,
  jumpPref,
  onOpenPerformance,
  onOpenShortcuts,
  security,
  securityInitialTab,
  profile,
  hasLock = false,
  onSaveProfile,
  onSignOut,
  maintenanceApi
}: Props): React.JSX.Element {
  const lightingAvailable = false
  const [query, setQuery] = useState('')
  const show = matchSettingsSections(query, { lightingAvailable })
  const nav = visibleSettingsSections({ lightingAvailable })
  const [jump] = useState(() => {
    const queued = consumePrefsJump()
    if (jumpSectionId) return { sectionId: jumpSectionId, pref: jumpPref ?? queued?.pref }
    return queued
  })
  const [active, setActive] = useState(() => resolveSettingsSectionId(jump?.sectionId || 'general'))
  const jumpPrefId = jump?.pref
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardStep, setWizardStep] = useState<HardwareWizardStep>('audio')
  const [wizardStatus, setWizardStatus] = useState<HardwareWizardStatus>({})

  useEffect(() => {
    if (!show.includes(active) && show[0]) setActive(show[0])
  }, [show, active])

  useEffect(() => {
    if (!jumpPrefId) return
    const run = (): void => {
      const el = document.querySelector<HTMLElement>(`[data-pref="${jumpPrefId}"], [data-setting="${jumpPrefId}"], [data-testid="${jumpPrefId}"]`)
      el?.scrollIntoView({ block: 'nearest' })
    }
    requestAnimationFrame(() => requestAnimationFrame(run))
  }, [jumpPrefId, active])

  const meta = sectionMeta(active)
  const selectSection = (id: string): void => {
    setActive(id)
    if (wizardOpen) {
      if (id === 'cameras') setWizardStep('cameras')
      else if (id === 'audio-midi') setWizardStep('audio')
      else setWizardOpen(false)
    }
  }

  const openWizard = (): void => {
    setWizardOpen(true)
    setQuery('')
    setWizardStep(active === 'cameras' ? 'cameras' : 'audio')
    if (active !== 'cameras') setActive('audio-midi')
  }

  const onWizardStep = (step: HardwareWizardStep): void => {
    setQuery('')
    setWizardStep(step)
    if (step === 'audio' || step === 'midi') setActive('audio-midi')
    else if (step === 'cameras') setActive('cameras')
  }

  const reviewingHardware = wizardOpen && wizardStep === 'done'
  const isSectionVisible = (id: string): boolean => !reviewingHardware && active === id && show.includes(id)

  return (
    <Dialog
      title="Settings"
      width={1120}
      className="settings-dialog"
      onClose={onClose}
      headExtra={
        <div className="settings-head-actions">
          <Button type="button" data-setting="run-setup-wizard" data-testid="run-setup-wizard" onClick={openWizard}>
            Run setup wizard
          </Button>
        </div>
      }
      actions={<button onClick={onClose}>Close</button>}
    >
      <div className={`settings-shell${wizardOpen ? ' has-wizard' : ''}`}>
        <nav className="settings-nav" aria-label="Settings sections">
          <SearchField label="Search settings" placeholder="Search settings" value={query} onChange={setQuery} />
          <ul className="settings-nav-list">
            <SettingsNavItems nav={nav} show={show} active={active} query={query} selectSection={selectSection} />
          </ul>
          {show.length === 0 && (
            <p className="hint" role="status">
              No setting matches “{query}”. Try a shorter word.
            </p>
          )}
        </nav>

        <div className="settings-main" data-settings-active={active}>
          {reviewingHardware ? (
            <section className="settings-pane" data-testid="hardware-setup-done">
              <h2>Review hardware setup</h2>
              <p>Device choices are kept as you change them. Finish closes the wizard; it does not test your hardware.</p>
            </section>
          ) : null}
          {meta && !reviewingHardware ? (
            <header className="settings-main-head">
              <h2 className="settings-main-title">{meta.title}</h2>
              <p className="settings-main-summary">{meta.summary}</p>
            </header>
          ) : null}

          {isSectionVisible('general') ? (
            <div className="settings-pane" data-settings-section="general">
              <h3 className="settings-subhead">Startup</h3>
              <label className="field">
                <span>When the app opens</span>
                <select
                  value={ui.launch?.mode ?? DEFAULT_STARTUP.mode}
                  title="Home shows new and recent projects and the tools. Restore carries on with the project you last had open (Home when there is none)."
                  data-pref="launch-mode"
                  data-setting="launch-mode"
                  onChange={(e) => onChange({ ...ui, launch: { workspace: ui.launch?.workspace ?? DEFAULT_STARTUP.workspace, mode: e.target.value as StartupPref['mode'] } })}
                >
                  <option value="restore">Restore my last session</option>
                  <option value="home">Open Home</option>
                  <option value="workspace">Open a preferred workspace</option>
                </select>
              </label>
              {ui.launch?.mode === 'workspace' && (
                <label className="field">
                  <span>Preferred workspace</span>
                  <select
                    value={ui.launch.workspace}
                    data-pref="launch-workspace"
                    data-setting="launch-workspace"
                    onChange={(e) => onChange({ ...ui, launch: { mode: 'workspace', workspace: e.target.value as StartupWorkspace } })}
                  >
                    {startupWorkspaces(FLAGS).map((w) => (
                      <option key={w} value={w}>
                        {WORKSPACE_NAMES[w]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                <span>Open Video Studio in</span>
                <select
                  value={ui.startMode}
                  data-setting="start-mode"
                  title="Whether Video Studio starts in Quick or Advanced Mode when the app opens. Projects aren’t affected."
                  onChange={(e) => onChange({ ...ui, startMode: e.target.value as UiPrefs['startMode'] })}
                >
                  <option value="last">The mode I used last</option>
                  <option value="quick">Quick Mode</option>
                  <option value="advanced">Advanced Mode</option>
                </select>
              </label>
              <label className="field">
                <span>When Montage Mirage starts</span>
                <select
                  data-testid="startup-pref"
                  data-setting="startup-pref"
                  value={ui.window?.startup ?? 'last'}
                  title="How the main window opens. Takes effect the next time the app starts."
                  onChange={(e) => onChange({ ...ui, window: { ...ui.window, startup: e.target.value as StartupMode } })}
                >
                  <option value="last">Open as I left it (fullscreen, maximized or windowed)</option>
                  <option value="fullscreen">Always fullscreen</option>
                  <option value="maximized">Always maximized</option>
                  <option value="windowed">Always windowed</option>
                </select>
              </label>
              <p className="hint">The app never starts fullscreen on its own, so the taskbar stays visible. Leave fullscreen with F11, the Exit button in the header or the View menu.</p>
              <PrefsBooleanRow
                testId="restore-fullscreen-pref"
                label="Restore fullscreen on start"
                title="With “Open as I left it”, reopen fullscreen if you closed the app in fullscreen. Off: it opens maximized instead."
                checked={ui.window?.restoreFullscreen === true}
                onChange={(on) => onChange({ ...ui, window: { ...ui.window, startup: ui.window?.startup ?? 'last', restoreFullscreen: on } })}
              />
              <span className="settings-reach" data-setting="restore-fullscreen-pref" hidden />

              <h3 className="settings-subhead">Home and help</h3>
              <label className="field">
                <span>Hover play on project cards</span>
                <select
                  value={ui.homeHoverPreview ?? 'on'}
                  title="After about 0.7 seconds on a Music or Music Video card, play a short preview. Stops when you leave the card. Never plays for locked projects, while recording, or with reduced motion."
                  data-pref="home-hover-preview"
                  data-setting="home-hover-preview"
                  onChange={(e) => onChange({ ...ui, homeHoverPreview: e.target.value as 'on' | 'off' })}
                >
                  <option value="on">Play after a short hover</option>
                  <option value="off">Off</option>
                </select>
              </label>
              <p className="hint">Only Music and Music Video cards play sound. Video cards stay still. One preview at a time; volume follows the app output at a lower level.</p>
              <label className="field">
                <span>Tooltips</span>
                <select
                  value={ui.tips && !ui.tips.show ? 'off' : String(ui.tips?.delayMs ?? DEFAULT_TOOLTIPS.delayMs)}
                  data-setting="tooltips"
                  title="Short explanations shown when you point at a control or reach it with the keyboard"
                  onChange={(e) =>
                    onChange({
                      ...ui,
                      tips: e.target.value === 'off' ? { show: false, delayMs: ui.tips?.delayMs ?? DEFAULT_TOOLTIPS.delayMs } : { show: true, delayMs: Number(e.target.value) }
                    })
                  }
                >
                  {TOOLTIP_DELAYS.map((t) => (
                    <option key={t.ms} value={t.ms}>
                      Show after a {t.label.toLowerCase()} wait
                    </option>
                  ))}
                  <option value="off">Off</option>
                </select>
              </label>
              <p className="hint">The ⓘ buttons and Help (F1 / ? Help) work even with tooltips off. Point at a control and press F1 or ? for what&apos;s this.</p>
              <div className="row wrap" style={{ gap: 8, marginBottom: 8 }}>
                <Button type="button" data-setting="reset-first-use-tips" title="Show first-use tip cards again the next time each tool appears" onClick={() => onChange({ ...ui, firstUse: { dismissed: [] } })}>
                  Reset first-use tips
                </Button>
                {ui.firstUse?.dismissed?.length ? (
                  <span className="muted small">
                    {ui.firstUse.dismissed.length} tip{ui.firstUse.dismissed.length === 1 ? '' : 's'} dismissed
                  </span>
                ) : (
                  <span className="muted small">No tips dismissed yet</span>
                )}
              </div>
              <label className="field">
                <span>Hover previews</span>
                <select
                  value={ui.hoverPreview ?? 'on'}
                  data-setting="hover-preview"
                  title="Whether a video or GIF card plays a short muted preview when you rest the pointer on it. The ▶ button on the card works either way; reduced motion also turns hover playback off."
                  onChange={(e) => onChange({ ...ui, hoverPreview: e.target.value as 'on' | 'off' })}
                >
                  <option value="on">Play when pointing at a card</option>
                  <option value="off">Only from the ▶ button</option>
                </select>
              </label>
              <PrefsBooleanRow
                testId="hover-snippet-pref"
                label="Audio hover snippet"
                title="Whether an audio card plays a few seconds of the file when you rest the pointer on it. Off by default. It never plays while the transport is playing or recording."
                checked={ui.hoverSnippet === 'on'}
                onChange={(on) => onChange({ ...ui, hoverSnippet: on ? 'on' : 'off' })}
              />
              <PrefsBooleanRow
                testId="browser-previews-while-locked-pref"
                label="Show previews while the browser is locked"
                title="When the Browser is locked, show bookmark and Home tile favicons and custom images. Off (default): a neutral placeholder is shown instead. Locked or hidden profiles never show previews."
                checked={ui.showBrowserPreviewsWhileLocked === true}
                onChange={(on) => onChange({ ...ui, showBrowserPreviewsWhileLocked: on || undefined })}
              />
              <span className="settings-reach" data-setting="browser-previews-while-locked-pref" hidden />
              <p className="hint">Bookmark names stay as you set them either way. This does not unlock the Browser or change its lock.</p>

              <h3 className="settings-subhead">Projects and backups</h3>
              <div className="field">
                <span>Recent projects</span>
                <button
                  data-setting="clear-recent"
                  disabled={!ui.recent.length}
                  title={ui.recent.length ? 'Empties the list of recently opened projects. The project files themselves aren’t touched.' : 'The recent projects list is already empty'}
                  onClick={() => onChange({ ...ui, recent: [] })}
                >
                  Clear list ({ui.recent.length})
                </button>
              </div>
              <label className="field">
                <span>Automatic backups to keep</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  data-pref="backup-keep"
                  data-setting="backup-keep"
                  value={backupKeep}
                  title="How many automatic backups of each project are kept (1 to 50). The newest backup of each of the last 7 days is also kept, within a size limit. Protected projects keep them encrypted."
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value))
                    if (Number.isFinite(n)) onBackupKeep(Math.min(50, Math.max(1, n)))
                  }}
                />
              </label>
              <label className="field">
                <span>Autosave every (seconds)</span>
                <input
                  type="number"
                  min={5}
                  max={600}
                  data-pref="autosave-seconds"
                  data-setting="autosave-seconds"
                  value={autosaveSeconds}
                  title="How long after your last edit the recovery copy of the open project is written (5 to 600 seconds, default 60). It is also written when the app locks or closes. Your saved project file is only changed when you save."
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value))
                    if (Number.isFinite(n)) onAutosaveSeconds(Math.min(600, Math.max(5, n)))
                  }}
                />
              </label>
              <p className="hint">File → Restore from backup… lists them; restoring always makes a new copy and never overwrites your project.</p>

              <h3 className="settings-subhead">Workspace and windows</h3>
              <div className="field">
                <span>Workspace layout</span>
                <button data-setting="restore-layout" title="Puts the open sections and region sizes back to their defaults in both modes" onClick={onRestoreWorkspace}>
                  Restore default layout
                </button>
              </div>
              <p className="hint">Restores which sections are open and the sizes of the Advanced Mode regions, for both modes. Projects are not affected.</p>
              <PrefsBooleanRow
                testId="autoplace-pref"
                label="Place detached windows automatically"
                title="When a panel opens in its own window, put it where it fits best (another monitor, or beside the main window) without covering it. A window you moved yourself stays where you put it."
                checked={ui.window?.autoPlace !== false}
                onChange={(on) => onChange({ ...ui, window: { ...ui.window, startup: ui.window?.startup ?? 'last', autoPlace: on } })}
              />
              <span className="settings-reach" data-setting="autoplace-pref" hidden />
              <p className="hint">Window menu → Arrange detached windows places all open ones again; Reset detached window positions brings them back on screen.</p>
              <div className="prefs-cluster">
                <div className="prefs-cluster-label">Montage toolbar</div>
                <div className="prefs-cluster-rows" data-testid="toolbar-prefs" data-setting="toolbar-prefs">
                  {optionalTools('montage').map((t) => (
                    <PrefsBooleanRow
                      key={t.id}
                      label={`${t.label}${t.defaultIn.length === 1 ? ' (Advanced)' : ''}`}
                      title={t.defaultIn.length === 1 ? `${t.label} is shown in Advanced Mode only` : `Show ${t.label} in the toolbar`}
                      checked={!ui.toolbar?.hidden.includes(t.id)}
                      onChange={(on) => onChange({ ...ui, toolbar: setToolHidden(ui.toolbar, t.id, !on) })}
                    />
                  ))}
                  <button disabled={!ui.toolbar} title="Show every tool again" onClick={() => onChange({ ...ui, toolbar: undefined })}>
                    Reset toolbar
                  </button>
                </div>
              </div>
              <p className="hint">Save is always shown. Quick Mode shows the basic tools; Advanced Mode shows all of those you leave ticked.</p>

              <h3 className="settings-subhead">Background work</h3>
              <p className="hint">
                What happens while exports, conversions, splits and downloads run and you are not looking. Hiding the app does not lock it. Jobs that use protected files or projects always pause when the app locks; they continue after you unlock.
              </p>
              <label className="field">
                <span>Closing the window while jobs run</span>
                <select
                  value={bg.closeBehavior}
                  data-setting="close-behavior"
                  title="Only matters while something is running or waiting. With nothing running, closing the window quits as usual."
                  onChange={(e) => onBackground({ ...bg, closeBehavior: e.target.value as BackgroundSettings['closeBehavior'] })}
                >
                  <option value="ask">Ask me</option>
                  <option value="background">Keep working in the background (hide to the tray)</option>
                  <option value="quit">Quit and stop the jobs (they resume next time)</option>
                </select>
              </label>
              <div className="prefs-cluster" data-setting="hidden-job-types">
                <div className="prefs-cluster-label">May keep running while the app is hidden</div>
                <div className="prefs-cluster-rows">
                  {JOB_KINDS.map((k) => (
                    <PrefsBooleanRow
                      key={k}
                      label={KIND_LABEL[k]}
                      title={`If this is off, Hide app is refused while ${KIND_LABEL[k].toLowerCase()} are running (nothing is paused behind your back).`}
                      checked={bg.hiddenTypes[k]}
                      onChange={(on) => onBackground({ ...bg, hiddenTypes: { ...bg.hiddenTypes, [k]: on } })}
                    />
                  ))}
                </div>
              </div>
              <PrefsBooleanRow
                label="Show the app again when the work ends"
                checked={bg.restoreWhenDone}
                onChange={(on) => onBackground({ ...bg, restoreWhenDone: on })}
                title="A hidden app comes back when nothing is running or waiting any more, so it never sits invisible with nothing to do."
              />
              <span className="settings-reach" data-setting="restore-when-done" hidden />
              <PrefsBooleanRow
                label="Keep the computer awake while jobs run"
                checked={bg.keepAwake}
                onChange={(on) => onBackground({ ...bg, keepAwake: on })}
                title="Stops Windows from going to sleep on its own while something is running. The screen may still turn off."
              />
              <span className="settings-reach" data-setting="keep-awake" hidden />
              <label className="field">
                <span>Queue while the app is locked</span>
                <select
                  value={bg.queueWhileLocked}
                  data-setting="queue-while-locked"
                  disabled={encrypted}
                  title="After you lock the app, the job already running finishes. This decides whether waiting jobs that need no protected files start by themselves."
                  onChange={(e) => onBackground({ ...bg, queueWhileLocked: e.target.value as BackgroundSettings['queueWhileLocked'] })}
                >
                  <option value="finish-current">Finish the current job only</option>
                  <option value="continue">Carry on with the waiting jobs</option>
                </select>
              </label>
              {encrypted && <p className="hint">With app encryption on, progress cannot be saved while locked, so the queue always waits.</p>}

              <h3 className="settings-subhead">When a job finishes</h3>
              <p className="hint">
                Notifications show no file names while the app is locked or the job is protected. Open folder and Open in Library never run for protected outputs or while locked. Quit and sleep always show a countdown with a Cancel button, and only run after every job has finished successfully.
              </p>
              <table className="table small" data-setting="finish-actions">
                <thead>
                  <tr>
                    <th></th>
                    <th>Notify</th>
                    <th>Sound</th>
                    <th>Open folder</th>
                    <th>Open Library</th>
                    <th>Then</th>
                  </tr>
                </thead>
                <tbody>
                  {JOB_KINDS.map((k) => {
                    const d = bg.done[k]
                    const set = (patch: Partial<typeof d>): void => onBackground({ ...bg, done: { ...bg.done, [k]: { ...d, ...patch } } })
                    return (
                      <tr key={k}>
                        <td>{KIND_LABEL[k]}</td>
                        <td>
                          <Switch hideLabel label={`Notify for ${KIND_LABEL[k]}`} checked={d.notify} onChange={(v) => set({ notify: v })} title="A Windows notification, only when Montage Mirage is not in front" />
                        </td>
                        <td>
                          <Switch hideLabel label={`Sound for ${KIND_LABEL[k]}`} checked={d.sound} onChange={(v) => set({ sound: v })} title="A short beep" />
                        </td>
                        <td>
                          <Switch hideLabel label={`Open folder for ${KIND_LABEL[k]}`} checked={d.openFolder} onChange={(v) => set({ openFolder: v })} title="Shows the first finished file in its folder" />
                        </td>
                        <td>
                          <Switch hideLabel label={`Open Library for ${KIND_LABEL[k]}`} checked={d.openLibrary} onChange={(v) => set({ openLibrary: v })} title="Switches to the Library when the job added files to it" />
                        </td>
                        <td>
                          <select aria-label={`When everything has finished, for ${KIND_LABEL[k]}`} value={d.then} onChange={(e) => set({ then: e.target.value as FinishAction })} title="After everything has finished (nothing running, waiting or paused, no failures)">
                            <option value="nothing">Nothing</option>
                            <option value="quit">Quit the app</option>
                            <option value="sleep">Sleep the computer</option>
                          </select>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <label className="field">
                <span>Countdown before quit or sleep (seconds)</span>
                <input
                  type="number"
                  min={COUNTDOWN_MIN}
                  max={COUNTDOWN_MAX}
                  data-setting="finish-countdown"
                  value={bg.countdown}
                  onChange={(e) => onBackground({ ...bg, countdown: Math.min(COUNTDOWN_MAX, Math.max(COUNTDOWN_MIN, Number(e.target.value) || 60)) })}
                />
              </label>
            </div>
          ) : null}

          {isSectionVisible('appearance') ? (
            <div className="settings-pane" data-settings-section="appearance">
              <div data-setting="appearance-panel">
                <AppearanceSettings ui={ui} onChange={onChange} />
              </div>
              <h3 className="settings-subhead">Accessibility</h3>
              <div data-setting="accessibility-panel">
                <AccessibilitySettings ui={ui} onChange={onChange} />
              </div>
            </div>
          ) : null}

          {isSectionVisible('audio-midi') ? (
            <div className="settings-pane" data-settings-section="audio-midi">
              <div data-setting="audio-device-setup" data-testid="settings-audio-device">
                <AudioDeviceSetup midiStep={wizardOpen && wizardStep === 'midi'} />
              </div>
              <span className="settings-reach" data-setting="midi-setup" hidden />
              <span className="settings-reach" data-setting="timecode-sync" hidden />
            </div>
          ) : null}

          {isSectionVisible('video-gpu') ? (
            <div className="settings-pane" data-settings-section="video-gpu">
              <p className="hint">Hardware detection, encoders and the preview/export benchmark live in the Video &amp; GPU panel.</p>
              <Button type="button" kind="primary" data-setting="video-gpu-open" data-testid="video-gpu-open" onClick={() => onOpenPerformance?.()}>
                Open Video &amp; GPU details
              </Button>
            </div>
          ) : null}

          {isSectionVisible('cameras') ? (
            <div className="settings-pane" data-settings-section="cameras">
              <SettingsCamerasPanel
                onSummary={(summary, done) => setWizardStatus((s) => ({ ...s, camerasSummary: summary, camerasDone: done }))}
              />
            </div>
          ) : null}

          {isSectionVisible('storage') ? (
            <div className="settings-pane" data-settings-section="storage">
              <StoragePanel />
            </div>
          ) : null}

          {isSectionVisible('maintenance') ? (
            <div className="settings-pane" data-settings-section="maintenance">
              <MaintenancePanel api={maintenanceApi} />
            </div>
          ) : null}

          {isSectionVisible('shortcuts') ? (
            <div className="settings-pane" data-settings-section="shortcuts">
              <p className="hint">Search, edit, import and export keyboard shortcuts in the editor.</p>
              <Button type="button" kind="primary" data-setting="shortcuts-open" data-testid="shortcuts-open" onClick={() => onOpenShortcuts?.()}>
                Open keyboard shortcuts
              </Button>
            </div>
          ) : null}

          {isSectionVisible('privacy-security') ? (
            <div className="settings-pane" data-settings-section="privacy-security">
              <PrefsBooleanRow
                testId="lock-open-projects-when-app-locks-pref"
                label="Lock open projects when the app locks"
                title="When you lock the app, also lock every open password-protected project (same as Lock this project). Off: the toolbar Lock only locks the app."
                checked={lockOpenProjectsWhenAppLocks}
                onChange={onLockOpenProjectsWhenAppLocks}
              />
              <span className="settings-reach" data-setting="lock-open-projects-when-app-locks-pref" hidden />
              <p className="hint">On by default. A tiny padlock next to the project title still locks only that project and returns to Home without locking the app.</p>
              <h3 className="settings-subhead">Security</h3>
              {/* data-setting keeps the settings catalog stamp; panel mounts only while this section is active so leaving it re-locks. */}
              <div data-setting="security-open" data-testid="security-open">
                {security ? (
                  <SecurityPanel state={security} initialTab={securityInitialTab} />
                ) : (
                  <p className="hint">Security settings are unavailable until the profile is unlocked.</p>
                )}
              </div>
            </div>
          ) : null}

          {isSectionVisible('profiles') ? (
            <div className="settings-pane" data-settings-section="profiles">
              <p className="hint">Your name and how this profile opens. Manage other profiles from the buttons below (hidden profiles never appear in lists).</p>
              <div data-setting="profiles-open" data-testid="profiles-open">
                {profile && onSaveProfile && onSignOut ? (
                  <ProfileSettingsPanel profile={profile} hasLock={hasLock} onSave={onSaveProfile} onSignOut={onSignOut} />
                ) : (
                  <p className="hint">Profile settings are unavailable in this session.</p>
                )}
              </div>
            </div>
          ) : null}

          {isSectionVisible('updates') ? (
            <div className="settings-pane" data-settings-section="updates" data-setting="updates-panel">
              <UpdateSettingsSection />
            </div>
          ) : null}

          {isSectionVisible('advanced') ? (
            <div className="settings-pane" data-settings-section="advanced">
              <div data-setting="labs-panel">
                <LabsSettingsSection />
              </div>
              <h3 className="settings-subhead">Online AI (optional)</h3>
              <div data-setting="assistant-panel">
                <OnlineAssistantSettings onEnabled={onCloudEnabled} routing={aiRouting} onRouting={onAiRouting} />
              </div>
              <h3 className="settings-subhead">Local models</h3>
              <div data-setting="local-models-panel">
                <LocalAiControlsSection />
              </div>
              <h3 className="settings-subhead">Captions</h3>
              <div data-setting="captions-panel">
                <CaptionsSettingsSection />
              </div>
            </div>
          ) : null}
        </div>

        {wizardOpen ? (
          <HardwareSetupWizard
            step={wizardStep}
            status={wizardStatus}
            lightingAvailable={lightingAvailable}
            onStep={onWizardStep}
            onClose={() => setWizardOpen(false)}
          />
        ) : null}
      </div>
    </Dialog>
  )
}
