import { AUTO_LOCK_MINUTES, PREP_POLICIES } from '../../../shared/library'
import { EXPORT_FORMATS, type ExportFormatId } from '../../../shared/exportFormats'
import { MODE_LABELS, QUALITY_LABELS, type OutputQuality, type PerfMode } from '../../../shared/perf'
import {
  fpsChoices,
  MAKE_CHOICES,
  SETUP_STEPS,
  STARTUP_LABELS,
  setupOverview,
  ZOOMS,
  type MakeChoice,
  type MotionPref,
  type SetupDraft,
  type SetupLibraryState
} from '../../../shared/setup'
import type { AppSettings, SecurityState } from '../../../shared/types'
import type { LibrarySnapshot } from '../../../shared/library'
import { TOOLTIP_DELAYS } from '../../../shared/help'
import { FolderRow, HardwareAndBenchmark, LIBRARY_CHOICES, StartMode } from './SetupWizardParts'
import { DisplayNameInput } from './HomePage'
import { cleanAppearance, ACCENTS, ACCENT_COLORS, ACCENT_LABEL, THEME_LABEL, THEME_MODES, SKIN_SURFACES, themePreviewSkins, type AccentName } from '../../../shared/appearance'
import { STUDIO_ACCENT } from '../../../shared/workspaceMode'
import { resolvedTheme } from '../appearance'
import { chooseLibraryDir } from '../store/library'
import { Icon } from './icons'
import { Popover } from '../ui/Popup'
import { FLAGS } from '../../../shared/startup'
import { cleanDisplayName } from '../../../shared/profile'
import { ResolutionPicker } from './ResolutionPicker'
import type { SetupWizardStepContentProps } from './SetupWizardHelpers'

type P = SetupWizardStepContentProps

export function SetupWizardDoneStep({ results }: Pick<P, 'results'>): React.JSX.Element {
  return (
    <>
      <ul>
        {results.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <p className="muted small">Every choice is in the ordinary settings too, and setup can be run again from Settings → Setup….</p>
    </>
  )
}

export function SetupWizardQuickStartMode({ draft, set }: Pick<P, 'draft' | 'set'>): React.JSX.Element {
  return (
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
  )
}

export function SetupWizardMakeStep({
  makes,
  setMakes,
  makeChoices
}: Pick<P, 'makes' | 'setMakes' | 'makeChoices'>): React.JSX.Element {
  return (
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
  )
}

export function SetupWizardProfileMain({
  draft,
  set,
  name,
  setName,
  nameTried,
  security,
  setSecurity2
}: Pick<P, 'draft' | 'set' | 'name' | 'setName' | 'nameTried' | 'security' | 'setSecurity2'>): React.JSX.Element {
  return (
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
  )
}

export function SetupWizardQuickSummary({
  makes,
  draft,
  go
}: Pick<P, 'makes' | 'draft' | 'go'>): React.JSX.Element {
  return (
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
  )
}

export function SetupWizardQuickFolders(p: Pick<P, 'draft' | 'before' | 'set' | 'block' | 'pick' | 'lib' | 'info' | 'refreshLibrary'>): React.JSX.Element {
  const { draft, before, set, block, pick, lib, info, refreshLibrary } = p
  return (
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
                    onClick={() => void chooseLibraryDir()}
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
  )
}

export function SetupWizardProfileProtection(
  p: Pick<P, 'draft' | 'set' | 'security' | 'setSecurity2' | 'libState' | 'plan' | 'protects'>
): React.JSX.Element {
  const { draft, set, security, setSecurity2, libState, plan, protects } = p
  return (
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
  )
}

export function SetupWizardQuickPerformance(p: Pick<P, 'draft' | 'before' | 'set'>): React.JSX.Element {
  const { draft, before, set } = p
  return (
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
  )
}

export function SetupWizardQuickOutputs(p: Pick<P, 'draft' | 'set'>): React.JSX.Element {
  const { draft, set } = p
  return (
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
  )
}

export function SetupWizardLookThemes(p: Pick<P, 'settings' | 'onPatch'>): React.JSX.Element {
  const { settings, onPatch } = p
  return (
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
  )
}

export function SetupWizardLookAdvanced(p: Pick<P, 'draft' | 'set'>): React.JSX.Element {
  const { draft, set } = p
  return (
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
  )
}

export function SetupWizardLandStep(
  p: Pick<P, 'name' | 'profileName' | 'makes' | 'changes' | 'draft' | 'plan' | 'lib' | 'info'>
): React.JSX.Element {
  const { name, profileName, makes, changes, draft, plan, lib, info } = p
  return (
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
  )
}
