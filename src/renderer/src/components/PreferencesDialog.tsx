import { useEffect, useId, useState } from 'react'
import { Button, SearchField, Switch } from '../ui'
import { Dialog } from '../ui/Dialog'
import { matchSettingsSections, SETTINGS_SECTIONS } from '../../../shared/settingsSections'
import { AppearanceSettings } from './AppearanceSettings'
import { AccessibilitySettings } from './AccessibilitySettings'
import { OnlineAssistantSettings } from './OnlineAssistantSettings'
import { UpdateSettingsSection } from './UpdateSettingsSection'
import { LabsSettingsSection } from './LabsSettingsSection'
import { PrefsBooleanRow } from './PrefsBooleanRow'
import { consumePrefsJump } from './prefsSectionMemory'
import type { UiPrefs } from '../../../shared/types'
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

/** One-line summary under each Preferences category header (Flexible placement). */
const SECTION_SUMMARY: Record<string, string> = {
  appearance: 'Theme, accent and DAW look',
  accessibility: 'Motion, UI scale and contrast',
  startup: 'How the app and Video Studio open',
  home: 'Home project cards and hover play',
  browser: 'Bookmarks and lock previews',
  workspace: 'Layout, detached windows and toolbar',
  help: 'Tooltips and hover previews',
  projects: 'Recents, autosave and backups',
  security: 'App lock and password-protected projects',
  updates: 'Checks, downloads and install on close',
  labs: 'Experimental private-dev flags',
  background: 'Tray, awake and locked queue',
  finish: 'Notify, open and quit or sleep',
  assistant: 'Optional online AI with your own key'
}

interface Props {
  ui: UiPrefs
  onChange: (ui: UiPrefs) => void
  onRestoreWorkspace: () => void
  background: BackgroundSettings
  onBackground: (b: BackgroundSettings) => void
  /** App encryption is on: the queue cannot carry on while locked. */
  encrypted: boolean
  /** The online assistant switch was saved by main; the App mirrors it in its own copy of the settings so a later save does not undo it. */
  onCloudEnabled: (on: boolean) => void
  /** Rolling project backups to keep (already clamped 1-50). */
  backupKeep: number
  autosaveSeconds: number
  onAutosaveSeconds: (seconds: number) => void
  onBackupKeep: (n: number) => void
  /** Preferences → Security: lock open protected projects when the app locks (default ON). */
  lockOpenProjectsWhenAppLocks: boolean
  onLockOpenProjectsWhenAppLocks: (on: boolean) => void
  onClose: () => void
  /** Open Preferences on this category (overrides a queued jump). */
  jumpSectionId?: string
  /** Optional `data-pref` value to scroll into view after expand. */
  jumpPref?: string
}

/**
 * Collapsible Preferences category. Every open starts collapsed unless jump-to-setting
 * expands one category. Search expands matching sections; clearing search collapses them
 * again (toggles during search are ignored). Session toggles are not remembered across opens.
 */
function Group({
  id,
  show,
  searching,
  startOpen,
  children
}: {
  id: string
  show: string[]
  searching: boolean
  startOpen: boolean
  children: React.ReactNode
}): React.JSX.Element | null {
  const bodyId = useId()
  const [open, setOpen] = useState(startOpen)
  if (!show.includes(id)) return null
  const meta = SETTINGS_SECTIONS.find((s) => s.id === id)
  const title = meta?.title ?? id
  const summary = SECTION_SUMMARY[id] ?? ''
  const expanded = searching || open
  return (
    <section className="prefs-group" data-settings-section={id}>
      <h3 className="prefs-group-head">
        <button /* qa-ui-allow: one source tag for all collapsible category headers */
          type="button"
          className="prefs-group-toggle"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => {
            if (searching) return
            setOpen(!open)
          }}
        >
          <span className="prefs-group-chevron" aria-hidden="true">
            {expanded ? '▾' : '▸'}
          </span>
          <span className="prefs-group-titles">
            <span className="prefs-group-title">{title}</span>
            {summary ? <span className="prefs-group-summary">{summary}</span> : null}
          </span>
        </button>
      </h3>
      {expanded ? (
        <div id={bodyId} className="prefs-group-body" role="region" aria-label={title}>
          {children}
        </div>
      ) : null}
    </section>
  )
}

export function PreferencesDialog({
  ui,
  onChange,
  onRestoreWorkspace,
  background: bg,
  onBackground,
  encrypted,
  onCloudEnabled,
  backupKeep,
  onBackupKeep,
  autosaveSeconds,
  onAutosaveSeconds,
  lockOpenProjectsWhenAppLocks,
  onLockOpenProjectsWhenAppLocks,
  onClose,
  jumpSectionId,
  jumpPref
}: Props): React.JSX.Element {
  const [query, setQuery] = useState('')
  const show = matchSettingsSections(query)
  const searching = query.trim().length > 0
  // Consume a one-shot jump on mount so re-renders do not re-expand after the user collapses.
  const [jump] = useState(() => {
    const queued = consumePrefsJump()
    if (jumpSectionId) return { sectionId: jumpSectionId, pref: jumpPref }
    return queued
  })
  const expandId = jump?.sectionId

  useEffect(() => {
    if (!jump) return
    const run = (): void => {
      const sec = document.querySelector<HTMLElement>(`[data-settings-section="${jump.sectionId}"]`)
      const el = (jump.pref && document.querySelector<HTMLElement>(`[data-pref="${jump.pref}"]`)) || sec
      el?.scrollIntoView({ block: 'nearest' })
    }
    requestAnimationFrame(() => requestAnimationFrame(run))
  }, [jump])

  return (
    <Dialog
      title="Preferences"
      size="L"
      onClose={onClose}
      actions={
        <button onClick={onClose}>Close</button>
      }
    >
        <SearchField label="Search settings" placeholder="Search settings" value={query} onChange={setQuery} />
        {show.length === 0 && <p className="hint" role="status">No setting matches “{query}”. Try a shorter word.</p>}
        {/* Category bodies stay in this A→Z display order (matchSettingsSections). */}
        <div className="prefs-sections">
        <Group id="accessibility" show={show} searching={searching} startOpen={expandId === 'accessibility'}>
          <AccessibilitySettings ui={ui} onChange={onChange} />
        </Group>
        <Group id="appearance" show={show} searching={searching} startOpen={expandId === 'appearance'}>
          <AppearanceSettings ui={ui} onChange={onChange} />
        </Group>
        <Group id="background" show={show} searching={searching} startOpen={expandId === 'background'}>
        <p className="hint">
          What happens while exports, conversions, splits and downloads run and you are not looking. Hiding the app does not lock it. Jobs that use protected files or projects always pause when the app locks; they continue after you unlock.
        </p>
        <label className="field">
          <span>Closing the window while jobs run</span>
          <select
            value={bg.closeBehavior}
            title="Only matters while something is running or waiting. With nothing running, closing the window quits as usual."
            onChange={(e) => onBackground({ ...bg, closeBehavior: e.target.value as BackgroundSettings['closeBehavior'] })}>
            <option value="ask">Ask me</option>
            <option value="background">Keep working in the background (hide to the tray)</option>
            <option value="quit">Quit and stop the jobs (they resume next time)</option>
          </select>
        </label>
        <div className="prefs-cluster">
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
        <PrefsBooleanRow
          label="Keep the computer awake while jobs run"
          checked={bg.keepAwake}
          onChange={(on) => onBackground({ ...bg, keepAwake: on })}
          title="Stops Windows from going to sleep on its own while something is running. The screen may still turn off."
        />
        <label className="field">
          <span>Queue while the app is locked</span>
          <select
            value={bg.queueWhileLocked}
            disabled={encrypted}
            title="After you lock the app, the job already running finishes. This decides whether waiting jobs that need no protected files start by themselves."
            onChange={(e) => onBackground({ ...bg, queueWhileLocked: e.target.value as BackgroundSettings['queueWhileLocked'] })}>
            <option value="finish-current">Finish the current job only</option>
            <option value="continue">Carry on with the waiting jobs</option>
          </select>
        </label>
        {encrypted && <p className="hint">With app encryption on, progress cannot be saved while locked, so the queue always waits.</p>}
        </Group>
        <Group id="browser" show={show} searching={searching} startOpen={expandId === 'browser'}>
        <PrefsBooleanRow
          testId="browser-previews-while-locked-pref"
          label="Show previews while the browser is locked"
          title="When the Browser is locked, show bookmark and Home tile favicons and custom images. Off (default): a neutral placeholder is shown instead. Locked or hidden profiles never show previews."
          checked={ui.showBrowserPreviewsWhileLocked === true}
          onChange={(on) => onChange({ ...ui, showBrowserPreviewsWhileLocked: on || undefined })}
        />
        <p className="hint">Bookmark names stay as you set them either way. This does not unlock the Browser or change its lock.</p>
        </Group>
        <Group id="help" show={show} searching={searching} startOpen={expandId === 'help'}>
        <label className="field">
          <span>Tooltips</span>
          <select
            value={ui.tips && !ui.tips.show ? 'off' : String(ui.tips?.delayMs ?? DEFAULT_TOOLTIPS.delayMs)}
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
          <Button
            title="Show first-use tip cards again the next time each tool appears"
            onClick={() => onChange({ ...ui, firstUse: { dismissed: [] } })}
          >
            Reset first-use tips
          </Button>
          {ui.firstUse?.dismissed?.length ? (
            <span className="muted small">{ui.firstUse.dismissed.length} tip{ui.firstUse.dismissed.length === 1 ? '' : 's'} dismissed</span>
          ) : (
            <span className="muted small">No tips dismissed yet</span>
          )}
        </div>
        <label className="field">
          <span>Hover previews</span>
          <select
            value={ui.hoverPreview ?? 'on'}
            title="Whether a video or GIF card plays a short muted preview when you rest the pointer on it. The ▶ button on the card works either way; reduced motion also turns hover playback off."
            onChange={(e) => onChange({ ...ui, hoverPreview: e.target.value as 'on' | 'off' })}>
            <option value="on">Play when pointing at a card</option>
            <option value="off">Only from the ▶ button</option>
          </select>
        </label>
        </Group>
        <Group id="home" show={show} searching={searching} startOpen={expandId === 'home'}>
        <label className="field">
          <span>Hover play on project cards</span>
          <select
            value={ui.homeHoverPreview ?? 'on'}
            title="After about 0.7 seconds on a Music or Music Video card, play a short preview. Stops when you leave the card. Never plays for locked projects, while recording, or with reduced motion."
            data-pref="home-hover-preview"
            onChange={(e) => onChange({ ...ui, homeHoverPreview: e.target.value as 'on' | 'off' })}
          >
            <option value="on">Play after a short hover</option>
            <option value="off">Off</option>
          </select>
        </label>
        <p className="hint">Only Music and Music Video cards play sound. Video cards stay still. One preview at a time; volume follows the app output at a lower level.</p>
        </Group>
        <Group id="labs" show={show} searching={searching} startOpen={expandId === 'labs'}>
          <LabsSettingsSection />
        </Group>
        <Group id="assistant" show={show} searching={searching} startOpen={expandId === 'assistant'}>
          <OnlineAssistantSettings onEnabled={onCloudEnabled} />
        </Group>
        <Group id="projects" show={show} searching={searching} startOpen={expandId === 'projects'}>
        <div className="field">
          <span>Recent projects</span>
          <button
            disabled={!ui.recent.length}
            title={ui.recent.length ? 'Empties the list of recently opened projects. The project files themselves aren’t touched.' : 'The recent projects list is already empty'}
            onClick={() => onChange({ ...ui, recent: [] })}>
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
            value={autosaveSeconds}
            title="How long after your last edit the recovery copy of the open project is written (5 to 600 seconds, default 60). It is also written when the app locks or closes. Your saved project file is only changed when you save."
            onChange={(e) => {
              const n = Math.floor(Number(e.target.value))
              if (Number.isFinite(n)) onAutosaveSeconds(Math.min(600, Math.max(5, n)))
            }}
          />
        </label>
        <p className="hint">File → Restore from backup… lists them; restoring always makes a new copy and never overwrites your project.</p>
        </Group>
        <Group id="security" show={show} searching={searching} startOpen={expandId === 'security'}>
        <PrefsBooleanRow
          testId="lock-open-projects-when-app-locks-pref"
          label="Lock open projects when the app locks"
          title="When you lock the app, also lock every open password-protected project (same as Lock this project). Off: the toolbar Lock only locks the app."
          checked={lockOpenProjectsWhenAppLocks}
          onChange={onLockOpenProjectsWhenAppLocks}
        />
        <p className="hint">On by default. A tiny padlock next to the project title still locks only that project and returns to Home without locking the app.</p>
        </Group>
        <Group id="startup" show={show} searching={searching} startOpen={expandId === 'startup'}>
        <label className="field">
          <span>When the app opens</span>
          <select
            value={ui.launch?.mode ?? DEFAULT_STARTUP.mode}
            title="Home shows new and recent projects and the tools. Restore carries on with the project you last had open (Home when there is none)."
            data-pref="launch-mode"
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
          <select value={ui.startMode} title="Whether Video Studio starts in Quick or Advanced Mode when the app opens. Projects aren’t affected." onChange={(e) => onChange({ ...ui, startMode: e.target.value as UiPrefs['startMode'] })}>
            <option value="last">The mode I used last</option>
            <option value="quick">Quick Mode</option>
            <option value="advanced">Advanced Mode</option>
          </select>
        </label>
        <label className="field">
          <span>When Montage Mirage starts</span>
          <select
            data-testid="startup-pref"
            value={ui.window?.startup ?? 'last'}
            title="How the main window opens. Takes effect the next time the app starts."
            onChange={(e) => onChange({ ...ui, window: { ...ui.window, startup: e.target.value as StartupMode } })}>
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
        </Group>
        <Group id="updates" show={show} searching={searching} startOpen={expandId === 'updates'}>
          <UpdateSettingsSection />
        </Group>
        <Group id="finish" show={show} searching={searching} startOpen={expandId === 'finish'}>
        <p className="hint">
          Notifications show no file names while the app is locked or the job is protected. Open folder and Open in Library never run for protected outputs or while locked. Quit and sleep always show a countdown with a Cancel button, and only run after every job has finished successfully.
        </p>
        <table className="table small">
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
                  <td><Switch hideLabel label={`Notify for ${KIND_LABEL[k]}`} checked={d.notify} onChange={(v) => set({ notify: v })} title="A Windows notification, only when Montage Mirage is not in front" /></td>
                  <td><Switch hideLabel label={`Sound for ${KIND_LABEL[k]}`} checked={d.sound} onChange={(v) => set({ sound: v })} title="A short beep" /></td>
                  <td><Switch hideLabel label={`Open folder for ${KIND_LABEL[k]}`} checked={d.openFolder} onChange={(v) => set({ openFolder: v })} title="Shows the first finished file in its folder" /></td>
                  <td><Switch hideLabel label={`Open Library for ${KIND_LABEL[k]}`} checked={d.openLibrary} onChange={(v) => set({ openLibrary: v })} title="Switches to the Library when the job added files to it" /></td>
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
          <input type="number" min={COUNTDOWN_MIN} max={COUNTDOWN_MAX} value={bg.countdown} onChange={(e) => onBackground({ ...bg, countdown: Math.min(COUNTDOWN_MAX, Math.max(COUNTDOWN_MIN, Number(e.target.value) || 60)) })} />
        </label>
        </Group>
        <Group id="workspace" show={show} searching={searching} startOpen={expandId === 'workspace'}>
        <div className="field">
          <span>Workspace layout</span>
          <button title="Puts the open sections and region sizes back to their defaults in both modes" onClick={onRestoreWorkspace}>Restore default layout</button>
        </div>
        <p className="hint">
          Restores which sections are open and the sizes of the Advanced Mode regions, for both modes. Projects are not affected.
        </p>
        <PrefsBooleanRow
          testId="autoplace-pref"
          label="Place detached windows automatically"
          title="When a panel opens in its own window, put it where it fits best (another monitor, or beside the main window) without covering it. A window you moved yourself stays where you put it."
          checked={ui.window?.autoPlace !== false}
          onChange={(on) => onChange({ ...ui, window: { ...ui.window, startup: ui.window?.startup ?? 'last', autoPlace: on } })}
        />
        <p className="hint">Window menu → Arrange detached windows places all open ones again; Reset detached window positions brings them back on screen.</p>
        <div className="prefs-cluster">
          <div className="prefs-cluster-label">Montage toolbar</div>
          <div className="prefs-cluster-rows" data-testid="toolbar-prefs">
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
        </Group>
        </div>
    </Dialog>
  )
}
