import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { JobSummary } from '../../../shared/jobs'
import { readMusic } from '../../../shared/music/model'
import { BrandLockup } from './BrandMark'
import type { EditorMode, Project } from '../../../shared/types'
import {
  CAPTION_RESERVE_PX,
  headerLayout,
  studioBarLayout,
  toolButtonWidth,
  TOOL_ICON_WIDTH,
  type RightItem,
  type StudioBarStudio
} from '../../../shared/headerLayout'
import type { CommandContext } from '../../../shared/commands'
import type { ToolbarPrefs } from '../../../shared/toolbarModel'
import { runCommand } from '../store/commands'
import type { NavFlags } from '../../../shared/navModel'
import { currentPage } from '../../../shared/pageDestinations'
import { STUDIO_ACCENT, type WorkspaceMode } from '../../../shared/workspaceMode'
import { Menu, type MenuItem } from './Menu'
import { MenuBar, type BarMenu } from './MenuBar'
import { HomeTopBar } from './HomeTopBar'
import { Icon } from './icons'
import { Button } from '../ui/Button'
import { MonitorRecordIndicator } from './music/MonitorRecordIndicator'
import { CaptureRecordIndicator } from './CaptureRecordIndicator'
import { useWindowChrome } from '../store/windowChrome'
import { usePlayerQueue } from '../store/player'
import { useNotesPanel } from '../store/notesPanel'
import { ToolbarEstimate } from './ToolbarEstimate'
import { SplitToolbarEstimate } from './SplitToolbarEstimate'
import { projectSaveStatus, type SaveStatus } from './headerSaveStatus'
import { projectBaseName } from '../../../shared/projectName'
import { resolveHeaderTools } from './headerTools'
import { buildHeaderOverflowMore } from './headerOverflow'
import {
  HeaderAiButton,
  HeaderNotesButton,
  HeaderModeSwitch,
  HeaderMontageStudioBar,
  HeaderMusicStudioBar,
  HeaderPagePill,
  HeaderPlayerStudioBar,
  HeaderStudioBarSlot,
  HeaderStudioTabs,
  HeaderToolRow,
  HeaderWorkspaceStudioBar,
  headerStudioModes
} from './HeaderStudioBars'
import { AccountMenu } from './AccountMenu'
import { NotificationBellButton } from './NotificationCentre'

import type { View } from './viewTypes'
export type { View }

export type { SaveStatus } from './headerSaveStatus'

interface Props {
  view: View
  onView: (v: View) => void
  mode: EditorMode
  onMode: (m: EditorMode) => void
  /** Assistant button: shown only when the profile may use the assistant (AI plan L3). */
  assistantShown?: boolean
  assistantOpen?: boolean
  onAssistant?: () => void
  jobs: JobSummary[]
  projectName: string
  filePath: string | null
  renameTitle: string
  canRename: boolean
  /** Bumped to open the name for editing (File → Rename…). */
  renameAsk: number
  /** Null when renamed; otherwise why not, with a free name to offer. */
  onRename: (name: string) => Promise<{ error: string; suggestion?: string } | null>
  status: SaveStatus
  undoLabel: string | null
  redoLabel: string | null
  /** The top-level menus, already resolved against the command registry (empty menus are dropped here). */
  menus: BarMenu[]
  /** Facts for the command state of the toolbar tools (same context the menus use). */
  commandCtx: CommandContext
  /** Per-profile toolbar preference (tools the user hid). */
  toolbar?: ToolbarPrefs
  /** The window's workspace (Video / Music / Combined Studio) and whether the DAW flag is on (SH-2). */
  studio: WorkspaceMode
  flags: NavFlags
  onExport: () => void
  /** The toolbar estimate was clicked: open the export dialog at the estimate details. */
  onEstimate: () => void
  project: Project
  exportDisabled: boolean
  exportTitle: string
  lockTitle: string
  onLock: () => void
  /**
   * Tiny project-lock (studio bar, left of the title): password-protected + unlocked only.
   * Distinct from the app Lock; locks this project and returns Home.
   */
  showProjectLock?: boolean
  onLockProject?: () => void
  /** The profile's display name (Home's avatar / account menu). */
  userName?: string | null
  /** Guest session: account menu disables Security. */
  guest?: boolean
  /** When false, username click goes to login instead of opening the menu. */
  unlocked?: boolean
}

const ACTIVE = new Set(['running', 'queued', 'paused'])

/** The project name, edited in place: Enter keeps, Esc (or leaving it unchanged) cancels. */
function NameEdit({ name, onRename, onDone }: { name: string; onRename: Props['onRename']; onDone: () => void }): React.JSX.Element {
  const [text, setText] = useState(name)
  const [problem, setProblem] = useState<{ error: string; suggestion?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const keep = async (value: string): Promise<void> => {
    if (busy) return
    const base = projectBaseName(value)
    if (base === name) return onDone()
    setBusy(true)
    const res = await onRename(base).catch((err: Error) => ({ error: err.message }))
    setBusy(false)
    if (res) {
      setProblem(res)
      setText(base)
      input.current?.focus()
    } else onDone()
  }
  return (
    <span className="name-edit">
      <input
        ref={input}
        className="project-name-input"
        aria-label="Project name"
        aria-invalid={!!problem}
        value={text}
        readOnly={busy}
        size={Math.max(8, Math.min(40, text.length + 1))}
        onChange={(e) => {
          const next = e.target.value
          const stripped = projectBaseName(next)
          // Drop a completed trailing project extension as soon as it is typed (never show .montage).
          setText(stripped !== next.trim() ? stripped : next)
          setProblem(null)
        }}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter') {
            e.preventDefault()
            void keep(text)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            onDone()
          }
        }}
        onBlur={(e) => {
          // Clicking the suggestion keeps the editor open; clicking anywhere else cancels.
          if (e.relatedTarget instanceof HTMLElement && e.relatedTarget.closest('.name-edit')) return
          if (!busy) onDone()
        }}
      />
      {problem && (
        <span className="name-problem" role="alert">
          {problem.error}
          {problem.suggestion && (
            <button
              title={`Use “${problem.suggestion}” instead`}
              onClick={() => {
                setText(problem.suggestion!)
                void keep(problem.suggestion!)
              }}
            >
              Use “{problem.suggestion}”
            </button>
          )}
        </span>
      )}
    </span>
  )
}

/**
 * The header (UI plan 2.1): row 1 is the title bar (brand, menu bar, project name and save status, Lock); row 2 holds the workspace
 * tabs and the always-visible controls. What fits where is decided by the pure `headerLayout` from one ResizeObserver on the header.
 * Every interactive element is no-drag (CSS); the menu popups are portalled outside the header.
 */
export function Header(p: Props): React.JSX.Element {
  const bar = useRef<HTMLElement>(null)
  const nameBox = useRef<HTMLDivElement>(null)
  const chrome = useWindowChrome()
  const [width, setWidth] = useState(1280)
  const [nameWidth, setNameWidth] = useState(0)
  const active = p.jobs.filter((j) => ACTIVE.has(j.status)).length
  // Export, Quick/Advanced and the estimate belong to the montage: not offered while the window shows Music Studio's notice.
  const montage = p.view === 'montage' && p.studio !== 'music'
  const musicBarOn = p.view === 'montage' && p.studio === 'music' && p.flags.musicStudio

  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
    // Home renders HomeTopBar instead of this <header>, so the observer must attach when the header first mounts (leaving Home).
  }, [p.view === 'home'])
  // The studio accent (shared shell): tokens for the accent line and wash, written to <html> for the active studio.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset['shellStudio'] = p.studio
    root.style.setProperty('--studio-from', STUDIO_ACCENT[p.studio].from)
    root.style.setProperty('--studio-to', STUDIO_ACCENT[p.studio].to)
  }, [p.studio])

  const [editing, setEditing] = useState(false)
  const asked = useRef(p.renameAsk)
  useEffect(() => {
    if (p.renameAsk === asked.current) return
    asked.current = p.renameAsk
    if (p.canRename) setEditing(true)
  }, [p.renameAsk, p.canRename])
  useEffect(() => {
    if (!p.canRename) setEditing(false)
  }, [p.canRename])

  const { text: statusText, tip: statusTip } = projectSaveStatus(p.status, p.filePath)
  // The name's width changes with the text, measured when the text changes (not on every render).
  useLayoutEffect(() => {
    const w = nameBox.current?.offsetWidth
    if (w && !editing) setNameWidth(w)
  }, [p.projectName, p.status, editing])

  const menus = useMemo(() => p.menus.filter((m) => m.items.length > 0), [p.menus])
  const tools = useMemo(() => resolveHeaderTools(p.view, p.mode, p.toolbar, p.commandCtx), [p.view, p.mode, p.toolbar, p.commandCtx])
  const layout = headerLayout({
    width,
    workspace: p.view === 'montage' && !montage ? 'library' : p.view,
    mode: p.mode,
    menus: menus.length,
    dev: chrome?.channel === 'dev',
    assistant: !!p.assistantShown,
    nameWidth,
    reserveRight: chrome?.integrated ? CAPTION_RESERVE_PX : 0,
    // The Video | Music | Music Video switcher lives in the studio bar (row 2), not in row 1, so it must not push the menu row into the compact button.
    studioSwitch: false,
    tools: tools.map((t) => ({ id: t.def.id, width: toolButtonWidth(t.def.label), compact: TOOL_ICON_WIDTH }))
  })
  // While the name is being edited it stays in the bar even when the window is narrow.
  const showName = layout.showName || editing || ((montage ? p.mode === 'advanced' : musicBarOn) && width >= 900)
  const has = (k: RightItem): boolean => layout.right.includes(k)
  const more = buildHeaderOverflowMore(layout.rightOverflow, p.mode, p.onMode, p.onEstimate, p.assistantOpen, p.onAssistant, layout.toolsOverflow, tools)
  const modes = headerStudioModes(p.flags, p.studio)
  const page = currentPage(p.view)
  const pagePillNull = <HeaderPagePill page={null} studio={p.studio} modes={modes} />
  const pagePillPage = <HeaderPagePill page={page} studio={p.studio} modes={modes} />
  // Menus that do not fit go into one trailing "…" menu (submenus), never the whole row into a single button.
  const barMenus: BarMenu[] =
    layout.menusShown >= menus.length
      ? menus
      : [...menus.slice(0, layout.menusShown), { id: 'overflow', label: '…', items: menus.slice(layout.menusShown).map((m) => ({ label: m.label.replace('&', ''), items: m.items })) }]
  const compactItems: MenuItem[] = menus.map((m) => ({ label: m.label.replace('&', ''), items: m.items }))

  const estimate = montage ? (
    <ToolbarEstimate project={p.project} verb="export" short={width < 1440} onOpen={p.onEstimate} />
  ) : p.view === 'split' ? (
    <SplitToolbarEstimate short={false} />
  ) : null

  // Advanced montage: row 2 is the studio bar (logo, studio tabs, title, estimate, one Export, Quick/Advanced, AI).
  // F2/F3: no Edit|Export page tabs; one primary export via the registry; combined transport sizes from studioBarLayout.
  const studioBarOn = montage && p.mode === 'advanced'
  const nameBlock = showName && (
    <div ref={nameBox} className={`save-status ${p.status}`} title={editing ? undefined : p.filePath ?? 'Not saved to a file yet'}>
      {p.showProjectLock && p.onLockProject && (
        <Button
          kind="ghost"
          className="project-lock-btn"
          data-testid="project-lock-btn"
          title="Lock this project"
          aria-label="Lock this project"
          aria-keyshortcuts="Control+Alt+L"
          onClick={p.onLockProject}
        >
          <Icon name="lock" size={12} />
        </Button>
      )}
      {editing ? (
        <NameEdit name={p.projectName} onRename={p.onRename} onDone={() => setEditing(false)} />
      ) : (
        <button
          className="project-name"
          title={`${p.filePath ?? 'Not saved to a file yet'}\n${p.renameTitle}`}
          aria-keyshortcuts="F2"
          disabled={!p.canRename}
          onClick={() => setEditing(true)}
        >
          {p.projectName}
        </button>
      )}
      <span className="status-text" title={statusTip} role="status">
        {statusText}
      </span>
    </div>
  )
  const barStudio: StudioBarStudio = p.studio === 'music' ? 'music' : p.studio === 'combined' ? 'combined' : 'video'
  // FIX-ARCH-B2 #1: the docked preview shows BAR|BEAT|TICK (and « 1x ») only when the music section has clips — the same
  // condition as PreviewPlayer's tempo map — so the bar fit budgets those song-only centre items.
  const song = useMemo(() => {
    const r = readMusic(p.project?.music)
    const s = r.status === 'ok' ? r.section : null
    return !!s && s.tracks.reduce((n, t) => n + (t.clips?.length ?? 0), 0) + (s.midi?.clips.length ?? 0) > 0
  }, [p.project?.music])
  const barFit = studioBarLayout({
    width,
    studio: musicBarOn ? 'music' : barStudio,
    assistant: !!p.assistantShown,
    nameWidth,
    song,
    // Notes is hidden while the project is locked (`canRename` is false exactly then).
    notes: !!p.canRename
  })
  const notesPanelState = useNotesPanel()
  const barMore: MenuItem[] = [
    ...(!barFit.mode && barStudio !== 'music'
      ? [
          { label: 'Quick', checked: p.mode === 'quick', radio: true, onSelect: () => p.onMode('quick') } as MenuItem,
          { label: 'Advanced', checked: p.mode === 'advanced', radio: true, onSelect: () => p.onMode('advanced') } as MenuItem
        ]
      : []),
    // POLISH-B5: when the song-bar fit moves AI off the bar, keep it reachable from More.
    ...(barFit.overflow.includes('assistant') && p.assistantShown
      ? [{ label: 'AI', checked: !!p.assistantOpen, onSelect: () => p.onAssistant?.() } as MenuItem]
      : []),
    // FIX-NOTES-panel-review: the tight song-loaded Music Video bar moves Notes into More instead of dropping TIMECODE.
    ...(barFit.overflow.includes('notes')
      ? [{ label: 'Notes', checked: notesPanelState.open, onSelect: () => void runCommand('notes.togglePanel') } as MenuItem]
      : []),
    // OWNER-ui-fixes-mixer-studio: Save/Import/Text/Effects/Mixer that do not fit the Advanced bar stay in More.
    ...buildHeaderOverflowMore([], p.mode, p.onMode, p.onEstimate, p.assistantOpen, p.onAssistant, layout.toolsOverflow, tools)
  ]
  const aiButton = <HeaderAiButton shown={!!p.assistantShown} open={p.assistantOpen} onClick={p.onAssistant} />
  // FIX-NOTES-panel-review #1: the Notes button is Primary on the Video, Music and Music Video bars at every width (budgeted
  // by studioBarLayout); it is also reachable from Tools > Notes and Ctrl K. Hidden while the project is locked.
  const notesButton = barFit.notes ? <HeaderNotesButton open={notesPanelState.open} /> : null
  const modeSwitch = <HeaderModeSwitch mode={p.mode} onMode={p.onMode} asButtons />
  const advancedToolRow = (
    <HeaderToolRow row={2} layoutToolsRow={layout.toolsRow} tools={tools} layoutTools={layout.tools} layoutToolLabels={layout.toolLabels} />
  )
  const studioBar = (
    <HeaderMontageStudioBar
      pagePill={pagePillNull}
      studioTabs={<HeaderStudioTabs show={width >= 700} page={null} studio={p.studio} modes={modes} flags={p.flags} />}
      nameBlock={nameBlock}
      studio={p.studio}
      barFit={barFit}
      active={active}
      jobs={p.jobs}
      onView={p.onView}
      project={p.project}
      width={width}
      onEstimate={p.onEstimate}
      exportDisabled={p.exportDisabled}
      exportTitle={p.exportTitle}
      mode={p.mode}
      modeSwitch={modeSwitch}
      barMore={barMore}
      aiButton={aiButton}
      notesButton={notesButton}
      undoLabel={p.undoLabel}
      redoLabel={p.redoLabel}
      toolRow={advancedToolRow}
      layoutToolsLen={layout.tools.length}
    />
  )
  const playerQ = usePlayerQueue()
  const playing = playerQ ? playerQ.items[playerQ.index] : null
  const musicBar = (
    <HeaderMusicStudioBar
      pagePill={pagePillNull}
      studioTabs={<HeaderStudioTabs show page={null} studio={p.studio} modes={modes} flags={p.flags} />}
      nameBlock={nameBlock}
      barFit={barFit}
      active={active}
      jobs={p.jobs}
      onView={p.onView}
      project={p.project}
      width={width}
      aiButton={aiButton}
      notesButton={notesButton}
      undoLabel={p.undoLabel}
      redoLabel={p.redoLabel}
    />
  )
  // OP-2: the Player page always has the player's own bar (empty or playing: same layout, no studio tabs, no project; UIREVIEW
  // D3). The floating player never changes the bar.
  const playerBar = p.view === 'player' ? <HeaderPlayerStudioBar playing={playing} pagePill={pagePillPage} aiButton={aiButton} /> : null
  const workspaceBar = (
    <HeaderWorkspaceStudioBar
      view={p.view}
      pagePill={pagePillPage}
      studioTabs={<HeaderStudioTabs show={width >= 700} page={page} studio={p.studio} modes={modes} flags={p.flags} />}
      nameBlock={nameBlock}
      active={active}
      jobs={p.jobs}
      onView={p.onView}
      layoutToolsRow={layout.toolsRow}
      layoutToolsLen={layout.tools.length}
      toolRow={<HeaderToolRow row={2} layoutToolsRow={layout.toolsRow} tools={tools} layoutTools={layout.tools} layoutToolLabels={layout.toolLabels} />}
      showUndo={p.view === 'montage'}
      undoLabel={p.undoLabel}
      redoLabel={p.redoLabel}
      montage={montage}
      showMode={montage && has('mode')}
      mode={p.mode}
      onMode={p.onMode}
      estimate={has('estimate') ? estimate : null}
      exportDisabled={p.exportDisabled}
      exportTitle={p.exportTitle}
      more={more}
      aiButton={aiButton}
      showAssistant={has('assistant')}
    />
  )

  if (p.view === 'home') {
    return (
      <HomeTopBar
        menus={menus}
        onView={p.onView}
        userName={p.userName}
        guest={p.guest}
        unlocked={p.unlocked}
        dev={chrome?.channel === 'dev'}
        assistantShown={p.assistantShown}
        assistantOpen={p.assistantOpen}
        onAssistant={p.onAssistant}
        lockTitle={p.lockTitle}
        onLock={p.onLock}
      />
    )
  }

  return (
    <header
      className="header"
      ref={bar}
      data-rows={layout.rows}
      onKeyDown={(e) => {
        if (e.key !== 'F2' || e.ctrlKey || e.altKey || e.shiftKey || editing || !p.canRename) return
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
        e.preventDefault()
        setEditing(true)
      }}
    >
      <div className="header-row1">
        <div className="brand" role="img" aria-label="Montage Mirage">
          <BrandLockup size={16} />
          {chrome?.channel === 'dev' && (
            <span className="dev-badge" title="Development build">
              DEV
            </span>
          )}
        </div>
        {layout.menu === 'full' ? <MenuBar menus={barMenus} /> : <Menu label={<Icon name="menu" />} ariaLabel="Menu" title="Menu" items={compactItems} />}
        <div className="header-spacer" />
        <div className="header-spacer" />
        <MonitorRecordIndicator />
        <CaptureRecordIndicator />
        <Button className="lock-btn command-search-btn" data-testid="topbar-search" aria-keyshortcuts="Control+K" title="Search every command, setting and help article (Ctrl+K)" aria-label="Search commands, Ctrl K" onClick={() => void runCommand('search.open')}>
          <Icon name="search" /> <kbd>Ctrl K</kbd>
        </Button>
        <NotificationBellButton />
        <Button
          className="lock-btn help-btn"
          data-testid="topbar-help"
          aria-keyshortcuts="F1"
          title="Help (F1). Point at a control and press F1 or ? for what's this."
          aria-label="Help"
          onClick={() => void runCommand('help.tutorial')}
        >
          ? Help
        </Button>
        <button className="lock-btn" title={p.lockTitle} aria-label="Lock" onClick={p.onLock}>
          <Icon name="lock" /> Lock
        </button>
        <AccountMenu userName={p.userName} guest={p.guest} unlocked={p.unlocked} />
        {chrome?.fullscreen && (
          <button className="exit-fullscreen" title="Leave fullscreen (F11)" onClick={() => void window.api.window.toggleFullscreen()}>
            <Icon name="exitFullscreen" /> Exit fullscreen (F11)
          </button>
        )}
      </div>

      <HeaderStudioBarSlot
        playerBar={playerBar}
        musicBarOn={musicBarOn}
        studioBarOn={studioBarOn}
        musicBar={musicBar}
        studioBar={studioBar}
        workspaceBar={workspaceBar}
      />
    </header>
  )
}
