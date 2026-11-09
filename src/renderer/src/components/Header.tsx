import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { JobSummary } from '../../../shared/jobs'
import { BrandLockup, BrandMark } from './BrandMark'
import type { EditorMode, Project } from '../../../shared/types'
import { headerLayout, toolButtonWidth, TOOL_ICON_WIDTH, type RightItem } from '../../../shared/headerLayout'
import { commandById, commandState, type CommandContext } from '../../../shared/commands'
import { visibleTools, type ToolDef, type ToolbarPrefs } from '../../../shared/toolbarModel'
import { getBinding, hasBinding, runCommand } from '../store/commands'
import { navFor, type NavFlags } from '../../../shared/navModel'
import { availableModes, MODE_LABEL, STUDIO_ACCENT, type WorkspaceMode } from '../../../shared/workspaceMode'
import { Menu, type MenuItem } from './Menu'
import { MenuBar, type BarMenu } from './MenuBar'
import { HomeTopBar } from './HomeTopBar'
import { Icon } from './icons'
import { setMusicViewMode, useMusicViewMode, type MusicViewMode } from './music/musicViewMode'
import { Button } from '../ui/Button'
import { useWindowChrome } from '../store/windowChrome'
import { usePlayerQueue } from '../store/player'
import { displayTitle } from '../../../shared/player'
import { ToolbarEstimate } from './ToolbarEstimate'
import { SplitToolbarEstimate } from './SplitToolbarEstimate'

import type { View } from './viewTypes'
export type { View }

const STUDIO_SHORT: Record<WorkspaceMode, string> = { video: 'Video', music: 'Music', combined: 'Music Video' }
const STUDIO_TITLE: Record<WorkspaceMode, string> = {
  video: 'Video Studio: build montages (Ctrl+Alt+1)',
  music: 'Music Studio (Ctrl+Alt+2)',
  combined: 'Music Video Studio: video and music together (Ctrl+Alt+3)'
}
/** The destinations of the nav registry that are real views of this app. */
const VIEW_IDS: readonly string[] = ['montage', 'library', 'convert', 'split', 'jobs', 'browser']

const VIEW_LABELS: Record<View, { label: string; title: string }> = {
  home: { label: 'Home', title: 'New and recent projects, and the tools that need no project' },
  montage: { label: 'Montage', title: 'Build a montage' },
  library: { label: 'Library', title: 'Media kept for reuse in any project: folders, collections, favourites and finished exports' },
  convert: { label: 'Convert', title: 'Convert files to MP4 and other formats' },
  split: { label: 'Split / Trim', title: 'Cut a video or sound file into parts, or save From/To extracts' },
  jobs: { label: 'Jobs', title: 'Queued, running and finished jobs' },
  browser: { label: 'Browser', title: 'Browse the web in an isolated window that cannot reach your projects or media' }
}
export type SaveStatus = 'saved' | 'unsaved' | 'saving'

/** Room kept at the right of row 1 for the OS caption buttons when the window draws its own title bar. */
const CAPTION_RESERVE = 140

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
  onUndo: () => void
  onRedo: () => void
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
  /** The profile's display name (Home's avatar). */
  userName?: string | null
}

interface ResolvedTool {
  def: ToolDef
  enabled: boolean
  checked: boolean
  title: string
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
    if (value.trim() === name) return onDone()
    setBusy(true)
    const res = await onRename(value).catch((err: Error) => ({ error: err.message }))
    setBusy(false)
    if (res) {
      setProblem(res)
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
          setText(e.target.value)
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

/** Average progress of unfinished jobs, 0..1. */
function jobsProgress(jobs: JobSummary[]): number {
  const active = jobs.filter((j) => ACTIVE.has(j.status))
  if (!active.length) return 0
  const sum = active.reduce((n, j) => {
    if (j.type === 'render') return n + (j.render?.fraction ?? 0)
    return n + (j.total ? (j.done + j.failed + j.skipped) / j.total : 0)
  }, 0)
  return sum / active.length
}

function Ring({ value }: { value: number }): React.JSX.Element {
  const r = 7
  const c = 2 * Math.PI * r
  return (
    <svg className="ring" width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <circle cx="9" cy="9" r={r} className="ring-bg" />
      <circle cx="9" cy="9" r={r} className="ring-fg" strokeDasharray={`${c * Math.min(1, value)} ${c}`} transform="rotate(-90 9 9)" />
    </svg>
  )
}

/**
 * The header (UI plan 2.1): row 1 is the title bar (brand, menu bar, project name and save status, Lock); row 2 holds the workspace
 * tabs and the always-visible controls. What fits where is decided by the pure `headerLayout` from one ResizeObserver on the header.
 * Every interactive element is no-drag (CSS); the menu popups are portalled outside the header.
 */
const MUSIC_PAGES: { id: MusicViewMode; label: string; title: string }[] = [
  { id: 'arrange', label: 'Arrange', title: 'Arrangement, lower panel and mixer' },
  { id: 'mix', label: 'Mix', title: 'Mixer only' },
  { id: 'edit', label: 'Edit', title: 'Arrangement with the piano roll and clip editor' }
]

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

  const statusText = p.status === 'saving' ? 'Saving…' : p.status === 'unsaved' ? 'Unsaved' : 'Saved'
  const statusTip =
    p.status === 'saving'
      ? 'Saving the project…'
      : p.status === 'unsaved'
        ? p.filePath
          ? 'Changes not saved to the file yet. Press Ctrl+S to save. A recovery copy is kept meanwhile.'
          : 'Not saved to a file yet. Press Ctrl+S to choose where. A recovery copy is kept meanwhile.'
        : 'All changes are saved to the project file.'
  // The name's width changes with the text, measured when the text changes (not on every render).
  useLayoutEffect(() => {
    const w = nameBox.current?.offsetWidth
    if (w && !editing) setNameWidth(w)
  }, [p.projectName, p.status, editing])

  const menus = useMemo(() => p.menus.filter((m) => m.items.length > 0), [p.menus])
  // Contextual tools: the model's list for this workspace and mode, minus what the user hid, minus commands with no bound handler or not visible now.
  const tools: ResolvedTool[] = []
  for (const t of visibleTools(p.view, p.mode, p.toolbar)) {
    const c = commandById(t.id)
    if (!c || !hasBinding(t.id)) continue
    const st = commandState(c, p.commandCtx)
    if (!st.visible) continue
    const checked = getBinding(t.id)?.checked?.()
    const title = [c.description, !st.enabled && st.why ? `(${st.why})` : ''].filter(Boolean).join(' ')
    tools.push({ def: t, enabled: st.enabled, checked: !!checked, title })
  }
  const layout = headerLayout({
    width,
    workspace: p.view === 'montage' && !montage ? 'library' : p.view,
    mode: p.mode,
    menus: menus.length,
    dev: chrome?.channel === 'dev',
    assistant: !!p.assistantShown,
    nameWidth,
    reserveRight: chrome?.integrated ? CAPTION_RESERVE : 0,
    // The Video | Music | Music Video switcher lives in the studio bar (row 2), not in row 1, so it must not push the menu row into the compact button.
    studioSwitch: false,
    tools: tools.map((t) => ({ id: t.def.id, width: toolButtonWidth(t.def.label), compact: TOOL_ICON_WIDTH }))
  })
  const toolRow = (row: 2 | 3): React.JSX.Element | null => {
    if (layout.toolsRow !== row || !layout.tools.length) return null
    let prev = ''
    return (
      <div className="header-tools" data-slot="tools" role="toolbar" aria-label="Tools">
        {layout.tools.map((id) => {
          const t = tools.find((x) => x.def.id === id)
          if (!t) return null
          const div = prev && prev !== t.def.group
          prev = t.def.group
          return (
            <Fragment key={id}>
              {div && <span className="tool-div" aria-hidden />}
              <button
                className={`tool-btn${t.checked ? ' active' : ''}`}
                data-tool={id}
                disabled={!t.enabled}
                aria-label={t.def.label}
                aria-pressed={t.checked || undefined}
                title={`${t.def.label}: ${t.title}`}
                onClick={() => void runCommand(id)}
              >
                <Icon name={t.def.icon} />
                {layout.toolLabels && ` ${t.def.label}`}
              </button>
            </Fragment>
          )
        })}
      </div>
    )
  }
  // While the name is being edited it stays in the bar even when the window is narrow.
  const showName = layout.showName || editing || ((montage ? p.mode === 'advanced' : musicBarOn) && width >= 900)
  const has = (k: RightItem): boolean => layout.right.includes(k)

  const more: MenuItem[] = []
  for (const k of layout.rightOverflow) {
    if (k === 'mode') {
      more.push({ label: 'Quick', checked: p.mode === 'quick', radio: true, onSelect: () => p.onMode('quick') })
      more.push({ label: 'Advanced', checked: p.mode === 'advanced', radio: true, onSelect: () => p.onMode('advanced') })
    } else if (k === 'estimate') more.push({ label: 'Export estimate…', onSelect: p.onEstimate })
    else if (k === 'assistant') more.push({ label: 'Assistant', checked: !!p.assistantOpen, onSelect: p.onAssistant })
  }
  for (const id of layout.toolsOverflow) {
    const t = tools.find((x) => x.def.id === id)
    if (t) more.push({ label: t.def.label, disabled: !t.enabled, checked: t.checked || undefined, title: t.title, onSelect: () => void runCommand(id) })
  }
  // Navigation follows the workspace: the destinations that are always there plus this studio's (SH-2).
  // The view being shown always stays in the bar (the notice of a studio that has no content yet is shown in it).
  const nav = navFor({ studio: p.studio, flags: p.flags, pinned: [p.view] })
  const navViews = nav.tabs.filter((id): id is View => VIEW_IDS.includes(id))
  const otherViews = nav.overflow.filter((id): id is View => VIEW_IDS.includes(id))
  const viewItems = (ids: View[]): MenuItem[] =>
    ids.map((v) => ({ label: VIEW_LABELS[v].label, checked: p.view === v, radio: true, title: VIEW_LABELS[v].title, onSelect: () => p.onView(v) }))
  // With the `musicStudio` flag off only Video Studio is offered (docs/spec/2026-11-04-workspace-lifecycle.md).
  const modes = availableModes(p.flags)
  const studioSwitch = (forceTabs = false): React.JSX.Element =>
    !forceTabs || p.studio === 'combined' ? (
      <Menu
        label={p.studio === 'combined' ? <>● Music Video studio ▾</> : <>{STUDIO_SHORT[p.studio]} ▾</>}
        ariaLabel={`${p.studio === 'combined' ? 'Music Video studio' : STUDIO_SHORT[p.studio]} (switch Studio)`}
        title="Switch between Video, Music and Music Video Studio"
        items={modes.map((m) => ({ label: MODE_LABEL[m], checked: p.studio === m, radio: true, title: STUDIO_TITLE[m], onSelect: () => void runCommand(`studio.${m}`) }))}
      />
    ) : (
      <div
        className="mode-switch studio-switch"
        role="radiogroup"
        aria-label="Studio"
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
          e.preventDefault()
          const i = modes.indexOf(p.studio)
          const next = modes[(i + (e.key === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length]
          void runCommand(`studio.${next}`)
          const group = e.currentTarget
          requestAnimationFrame(() => group.querySelector<HTMLElement>(`[data-studio="${next}"]`)?.focus())
        }}
      >
        {modes.map((m) => (
          <button
            key={m}
            role="radio"
            data-studio={m}
            tabIndex={p.studio === m ? 0 : -1}
            aria-checked={p.studio === m}
            className={p.studio === m ? 'active' : ''}
            title={m !== 'video' && !p.flags.musicStudio ? `${MODE_LABEL[m]} arrives in 1.6.5` : STUDIO_TITLE[m]}
            onClick={() => void runCommand(`studio.${m}`)}
          >
            {STUDIO_SHORT[m]}
          </button>
        ))}
      </div>
    )
  // Menus that do not fit go into one trailing "…" menu (submenus), never the whole row into a single button.
  const barMenus: BarMenu[] =
    layout.menusShown >= menus.length
      ? menus
      : [...menus.slice(0, layout.menusShown), { id: 'overflow', label: '…', items: menus.slice(layout.menusShown).map((m) => ({ label: m.label.replace('&', ''), items: m.items })) }]
  const compactItems: MenuItem[] = menus.map((m) => ({ label: m.label.replace('&', ''), items: m.items }))

  const estimate = montage ? (
    <ToolbarEstimate project={p.project} verb="export" short={false} onOpen={p.onEstimate} />
  ) : p.view === 'split' ? (
    <SplitToolbarEstimate short={false} />
  ) : null

  // Advanced montage: row 2 is the studio bar of the VideoEditorV3 board (logo symbol, studio tabs, title, page tabs, Quick/Advanced).
  // Everything the old second row offered stays reachable: workspaces, tools and Undo/Redo through the menus and Ctrl K, Export as a page tab,
  // the estimate, Assistant and (narrow windows) Quick/Advanced through More.
  const studioBarOn = montage && p.mode === 'advanced'
  const nameBlock = showName && (
    <div ref={nameBox} className={`save-status ${p.status}`} title={editing ? undefined : p.filePath ?? 'Not saved to a file yet'}>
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
  const wide = width >= 1100
  const barMore: MenuItem[] = [
    ...(wide
      ? []
      : [
          { label: 'Quick', checked: p.mode === 'quick', radio: true, onSelect: () => p.onMode('quick') } as MenuItem,
          { label: 'Advanced', checked: p.mode === 'advanced', radio: true, onSelect: () => p.onMode('advanced') } as MenuItem
        ]),
    { label: 'Export estimate…', onSelect: p.onEstimate }
  ]
  // The Assistant is its own "AI" button (brand gradient) wherever it is available; nothing is shown when it is not.
  const aiButton = p.assistantShown ? (
    <Button
      kind="ghost"
      className={`ai-btn${p.assistantOpen ? ' active' : ''}`}
      data-testid="assistant-btn"
      aria-label="AI Assistant"
      aria-pressed={!!p.assistantOpen}
      title="Assistant (AI)"
      onClick={p.onAssistant}
    >
      <span className="ai-btn-text" aria-hidden>AI</span>
    </Button>
  ) : null
  const estimateChip = (
    <span className="studio-estimate" data-testid="studio-estimate">
      <ToolbarEstimate project={p.project} verb="export" short={!wide} onOpen={p.onEstimate} />
    </span>
  )
  const studioBar = (
    <div className="studio-bar" data-testid="studio-bar">
      <span className="studio-bar-mark" aria-hidden>
        <BrandMark size={22} />
      </span>
      {studioSwitch(width >= 700)}
      {p.studio !== 'combined' && <div className="header-spacer" />}
      {nameBlock}
      {p.studio === 'combined' && <div className="studio-bar-transport" data-testid="studio-transport-slot" />}
      <div className="header-spacer" />
      {active > 0 && (
        <Button kind="ghost" className="tool-btn jobs-chip" title={`${active} unfinished job${active === 1 ? '' : 's'}, ${Math.round(jobsProgress(p.jobs) * 100)}% done. Open Jobs`} onClick={() => p.onView('jobs')}>
          <Ring value={jobsProgress(p.jobs)} />
          {active}
        </Button>
      )}
      {estimateChip}
      <nav className="page-tabs" aria-label="Page">
        <Button kind="ghost" className="active" aria-current="page" title="Arrange, trim and style the montage" onClick={() => p.onView('montage')}>
          Edit
        </Button>
        <Button kind="ghost" disabled={p.exportDisabled} title={p.exportTitle} data-testid="export-tab" onClick={p.onExport}>
          Export
        </Button>
      </nav>
      {/* Share: no sharing feature exists yet (MISSING, no task yet), so no button. */}
      {p.studio === 'combined' && (
        <Button kind="primary" className="studio-export-btn" disabled={p.exportDisabled} title={p.exportTitle} data-testid="export-video-btn" onClick={p.onExport}>
          Export video
        </Button>
      )}
      {wide && (
        <div
          className="mode-switch"
          role="radiogroup"
          aria-label="Editor mode"
          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
            e.preventDefault()
            const group = e.currentTarget
            const next: EditorMode = p.mode === 'quick' ? 'advanced' : 'quick'
            p.onMode(next)
            requestAnimationFrame(() => group.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus())
          }}
        >
          {(['quick', 'advanced'] as EditorMode[]).map((m) => (
            <Button
              kind="ghost"
              key={m}
              role="radio"
              data-mode={m}
              tabIndex={p.mode === m ? 0 : -1}
              aria-checked={p.mode === m}
              className={p.mode === m ? 'active' : ''}
              title={m === 'quick' ? 'Guided steps with the essentials' : 'Library, preview, properties and timeline side by side'}
              onClick={() => p.onMode(m)}
            >
              {m === 'quick' ? 'Quick' : 'Advanced'}
            </Button>
          ))}
        </div>
      )}
      {aiButton}
      <Menu label={<Icon name="more" />} ariaLabel="More" title="More" className="more-btn" items={barMore} align="right" />
    </div>
  )

  // Music Studio: the same studio bar with Arrange / Mix / Edit as page tabs (the view modes of the workspace).
  // Library, Convert, Jobs, Browser, Save, Import and Assistant stay reachable through the menus, Ctrl K and More.
  const musicMode = useMusicViewMode()
  const playerQ = usePlayerQueue()
  const musicBar = (
    <div className="studio-bar" data-testid="studio-bar" data-studio="music">
      <span className="studio-bar-mark" aria-hidden>
        <BrandMark size={22} />
      </span>
      <Menu
        label={<>● Music studio ▾</>}
        ariaLabel="Music studio (switch Studio, open Library)"
        title="Switch between Video, Music and Music Video Studio"
        className="studio-pill"
        items={[
          ...modes.map((m) => ({ label: MODE_LABEL[m], checked: p.studio === m, radio: true, title: STUDIO_TITLE[m], onSelect: () => void runCommand(`studio.${m}`) }) as MenuItem),
          { label: 'Library', onSelect: () => p.onView('library') } as MenuItem
        ]}
      />
      {studioSwitch(true)}
      <div className="header-spacer" />
      {nameBlock}
      <div className="header-spacer" />
      {active > 0 && (
        <Button kind="ghost" className="tool-btn jobs-chip" title={`${active} unfinished job${active === 1 ? '' : 's'}, ${Math.round(jobsProgress(p.jobs) * 100)}% done. Open Jobs`} onClick={() => p.onView('jobs')}>
          <Ring value={jobsProgress(p.jobs)} />
          {active}
        </Button>
      )}
      <nav className="page-tabs" aria-label="Page">
        {MUSIC_PAGES.map((t) => (
          <Button
            kind="ghost"
            key={t.id}
            className={musicMode === t.id ? 'active' : ''}
            aria-current={musicMode === t.id ? 'page' : undefined}
            data-testid={`music-view-${t.id}`}
            title={t.title}
            onClick={() => setMusicViewMode(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </nav>
      <button type="button" className="studio-search" data-testid="studio-search" aria-keyshortcuts="Control+K" title="Search every command and setting (Ctrl+K)" onClick={() => void runCommand('search.open')}>
        <span>Search</span>
        <kbd>Ctrl K</kbd>
      </button>
      {aiButton}
    </div>
  )

  // The docked Player is its own page (PlayerV3): its studio bar names the playing item and offers Compare, never the Video edit actions.
  const playing = playerQ ? playerQ.items[playerQ.index] : null
  const playerBar = playing && (
    <div className="studio-bar" data-testid="studio-bar" data-page="player">
      <span className="studio-bar-mark" aria-hidden>
        <BrandMark size={22} />
      </span>
      <Menu
        label={<>● Player studio ▾</>}
        ariaLabel="Player studio (switch Studio)"
        title="Switch between Video, Music and Music Video Studio"
        items={modes.map((m) => ({ label: MODE_LABEL[m], checked: p.studio === m, radio: true, title: STUDIO_TITLE[m], onSelect: () => void runCommand(`studio.${m}`) }))}
      />
      <div className="header-spacer" />
      <div className="save-status saved player-bar-title" title={playing.path.startsWith('mmlib:') ? undefined : playing.path}>
        <span className="project-name">{displayTitle(playing.title, playing.kind)}</span>
        <span className="status-text" role="status">Saved</span>
      </div>
      <div className="header-spacer" />
      {playing.kind !== 'audio' && (
        <Button kind="ghost" title="Compare with another queued item, side by side or with a wipe divider (Shift+C). Nothing is added to a project." onClick={() => void runCommand('player.compare')}>
          Compare A/B
        </Button>
      )}
      {/* Share review link: no such feature exists (MISSING, no task yet), so no button. */}
    </div>
  )

  if (p.view === 'home') {
    return (
      <HomeTopBar
        menus={menus}
        onView={p.onView}
        userName={p.userName}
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
        <Button className="lock-btn command-search-btn" data-testid="topbar-search" aria-keyshortcuts="Control+K" title="Search every command and setting (Ctrl+K)" aria-label="Search commands, Ctrl K" onClick={() => void runCommand('search.open')}>
          <Icon name="search" /> <kbd>Ctrl K</kbd>
        </Button>
        <button className="lock-btn" title={p.lockTitle} aria-label="Lock" onClick={p.onLock}>
          <Icon name="lock" /> Lock
        </button>
        {chrome?.fullscreen && (
          <button className="exit-fullscreen" title="Leave fullscreen (F11)" onClick={() => void window.api.window.toggleFullscreen()}>
            <Icon name="exitFullscreen" /> Exit fullscreen (F11)
          </button>
        )}
      </div>

      {playerBar ? (
        playerBar
      ) : musicBarOn ? (
        musicBar
      ) : studioBarOn ? (
        studioBar
      ) : (
      <div className="studio-bar" data-testid="studio-bar" data-page={p.view}>
        <span className="studio-bar-mark" aria-hidden>
          <BrandMark size={22} />
        </span>
        {studioSwitch(width >= 700)}
        <div className="header-spacer" />
        {/* The page title, centred; it is also the page picker (Library, Convert, Split / Trim, Jobs, Browser, Montage). */}
        <Menu
          label={<>{VIEW_LABELS[p.view].label}{active > 0 && ` (${active})`} ▾</>}
          ariaLabel={`Page: ${VIEW_LABELS[p.view].label}${active > 0 ? ` (${active})` : ''} ▾`}
          title="Switch page"
          className="studio-bar-title"
          items={[
            { label: 'Home', checked: false, radio: true, title: VIEW_LABELS.home.title, onSelect: () => p.onView('home') } as MenuItem,
            ...viewItems(navViews),
            { label: 'Player', checked: false, radio: true, title: 'Play videos, sounds and pictures, no project needed', onSelect: () => void runCommand('player.open') } as MenuItem,
            ...(otherViews.length ? [{ separator: true, label: '' } as MenuItem, ...viewItems(otherViews)] : [])
          ]}
        />
        {/* The project name lives in the studio bar only (not in the menu row above), so no page shows it twice. */}
        {nameBlock}
        <div className="header-spacer" />
        {active > 0 && (
          <Button kind="ghost" className="tool-btn jobs-chip" title={`${active} unfinished job${active === 1 ? '' : 's'}, ${Math.round(jobsProgress(p.jobs) * 100)}% done. Open Jobs`} onClick={() => p.onView('jobs')}>
            <Ring value={jobsProgress(p.jobs)} />
            {active}
          </Button>
        )}
        {layout.toolsRow === 2 && layout.tools.length > 0 && <span className="header-divider" aria-hidden />}
        {toolRow(2)}

        <div className="undo-redo">
          <button
            className="icon-btn"
            aria-label={p.undoLabel ? `Undo ${p.undoLabel}` : 'Undo'}
            title={p.undoLabel ? `Undo ${p.undoLabel} (Ctrl+Z)` : 'Nothing to undo'}
            disabled={!p.undoLabel}
            onClick={p.onUndo}
          >
            <Icon name="undo" />
          </button>
          <button
            className="icon-btn"
            aria-label={p.redoLabel ? `Redo ${p.redoLabel}` : 'Redo'}
            title={p.redoLabel ? `Redo ${p.redoLabel} (Ctrl+Y)` : 'Nothing to redo'}
            disabled={!p.redoLabel}
            onClick={p.onRedo}
          >
            <Icon name="redo" />
          </button>
        </div>
        {montage && has('mode') && (
          <div
            className="mode-switch"
            role="radiogroup"
            aria-label="Editor mode"
            onKeyDown={(e) => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
              e.preventDefault()
              const group = e.currentTarget
              const next: EditorMode = p.mode === 'quick' ? 'advanced' : 'quick'
              p.onMode(next)
              requestAnimationFrame(() => group.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus())
            }}
          >
            {(['quick', 'advanced'] as EditorMode[]).map((m) => (
              <button
                key={m}
                role="radio"
                data-mode={m}
                tabIndex={p.mode === m ? 0 : -1}
                aria-checked={p.mode === m}
                className={p.mode === m ? 'active' : ''}
                title={m === 'quick' ? 'Guided steps with the essentials' : 'Library, preview, properties and timeline side by side'}
                onClick={() => p.onMode(m)}
              >
                {m === 'quick' ? 'Quick' : 'Advanced'}
              </button>
            ))}
          </div>
        )}
        {has('estimate') && estimate}
        {montage && (
          <button className="export-btn" disabled={p.exportDisabled} title={p.exportTitle} onClick={p.onExport}>
            Export
          </button>
        )}
        {has('assistant') && aiButton}
        {more.length > 0 && <Menu label={<Icon name="more" />} ariaLabel="More" title="More" className="more-btn" items={more} align="right" />}
      </div>
      )}
    </header>
  )
}
