import { Fragment } from 'react'
import type { JobSummary } from '../../../shared/jobs'
import { BrandMark } from './BrandMark'
import type { EditorMode, Project } from '../../../shared/types'
import { studioBarActions, type StudioBarAction, type StudioBarLayout } from '../../../shared/headerLayout'
import { studioDescriptor } from '../../../shared/studioRegistry'
import { runCommand } from '../store/commands'
import type { NavFlags } from '../../../shared/navModel'
import { commandCompactLabel } from '../../../shared/commands'
import { pageDestinationsFor, pillDotColour, studioTabStates, type PageDestination, type PageId } from '../../../shared/pageDestinations'
import { useLiveStudioFlag } from '../store/liveStudioFlag'
import { useImageStudioFlag } from '../store/imageStudioFlag'
import { availableModes, MODE_LABEL, type WorkspaceMode } from '../../../shared/workspaceMode'
import { Menu, type MenuItem } from './Menu'
import { Icon } from './icons'
import { setMusicViewMode, useMusicViewMode, type MusicViewMode } from './music/musicViewMode'
import { Button } from '../ui/Button'
import { displayTitle } from '../../../shared/player'
import { ToolbarEstimate } from './ToolbarEstimate'
import { MusicToolbarEstimate } from './music/MusicToolbarEstimate'
import { HeaderJobsChip } from './headerJobs'
import type { ResolvedTool } from './headerTools'
import type { PlayerItem } from '../../../shared/player'
import type { View } from './viewTypes'
import { VariationSwitcher } from './VariationsHost'
import { BranchSwitcher } from './BranchesHost'

const STUDIO_SHORT: Record<WorkspaceMode, string> = {
  video: commandCompactLabel('studio.video') ?? 'Video',
  music: commandCompactLabel('studio.music') ?? 'Music',
  combined: commandCompactLabel('studio.combined') ?? 'Music Video'
}
const STUDIO_TITLE: Record<WorkspaceMode, string> = {
  video: 'Video Studio: build montages (Ctrl+Alt+1)',
  music: 'Music Studio (Ctrl+Alt+2)',
  combined: 'Music Video Studio: video and music together (Ctrl+Alt+3)'
}

const MUSIC_PAGES: { id: MusicViewMode; label: string; title: string }[] = [
  { id: 'arrange', label: 'Arrange', title: 'Arrangement, lower panel and mixer' },
  { id: 'mix', label: 'Mix', title: 'Mixer only' },
  { id: 'edit', label: 'Editor', title: 'Arrangement with the piano roll and clip editor' }
]

export function HeaderToolRow({
  row,
  layoutToolsRow,
  tools,
  layoutTools,
  layoutToolLabels
}: {
  row: 2 | 3
  layoutToolsRow: number
  tools: ResolvedTool[]
  layoutTools: string[]
  layoutToolLabels: boolean
}): React.JSX.Element | null {
  if (layoutToolsRow !== row || !layoutTools.length) return null
  let prev = ''
  return (
    <div className="header-tools" data-slot="tools" role="toolbar" aria-label="Tools">
      {layoutTools.map((id) => {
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
              aria-label={commandCompactLabel(id) ?? t.def.label}
              aria-pressed={t.checked || undefined}
              title={`${commandCompactLabel(id) ?? t.def.label}: ${t.title}`}
              onClick={() => void runCommand(id)}
            >
              <Icon name={t.def.icon} />
              {layoutToolLabels && ` ${commandCompactLabel(id) ?? t.def.label}`}
            </button>
          </Fragment>
        )
      })}
    </div>
  )
}

function pagePillItems(page: PageId | null, studio: WorkspaceMode, modes: WorkspaceMode[], pages: readonly PageDestination[]): MenuItem[] {
  return [
    ...modes.map((m) => ({ label: MODE_LABEL[m], checked: !page && studio === m, radio: true, title: STUDIO_TITLE[m], onSelect: () => void runCommand(`studio.${m}`) }) as MenuItem),
    { separator: true, label: '' } as MenuItem,
    ...pages.map((d) => ({ label: d.label, checked: page === d.id, radio: true, title: d.title, onSelect: () => void runCommand(d.command) }) as MenuItem)
  ]
}

export function HeaderPagePill({ page, studio, modes }: { page: PageId | null; studio: WorkspaceMode; modes: WorkspaceMode[] }): React.JSX.Element {
  const pages = pageDestinationsFor({ liveStudio: useLiveStudioFlag(), imageStudio: useImageStudioFlag() })
  const name = page ? (pages.find((d) => d.id === page)?.label ?? 'Page') : `${STUDIO_SHORT[studio]} studio`
  return (
    <Menu
      label={
        <>
          <span className="studio-pill-dot" aria-hidden style={{ color: pillDotColour(studio, page) }}>●</span> {name} ▾
        </>
      }
      ariaLabel={`Page: ${name} (switch studio or page)`}
      title="Switch studio or page"
      className="studio-pill"
      items={pagePillItems(page, studio, modes, pages)}
    />
  )
}

export function HeaderStudioTabs({
  show,
  page,
  studio,
  modes,
  flags
}: {
  show: boolean
  page: PageId | null
  studio: WorkspaceMode
  modes: WorkspaceMode[]
  flags: NavFlags
}): React.JSX.Element | null {
  if (!show) return null
  return (
    <div
      className="mode-switch studio-switch"
      role="radiogroup"
      aria-label="Studio"
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
        e.preventDefault()
        const i = modes.indexOf(studio)
        const next = modes[(i + (e.key === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length]
        void runCommand(`studio.${next}`)
        const group = e.currentTarget
        requestAnimationFrame(() => group.querySelector<HTMLElement>(`[data-studio="${next}"]`)?.focus())
      }}
    >
      {studioTabStates(modes, studio, page).map((t) => (
        <button
          key={t.id}
          role="radio"
          data-studio={t.id}
          tabIndex={t.tabStop ? 0 : -1}
          aria-checked={t.checked}
          className={t.checked ? 'active' : t.projectStudio ? 'project-studio' : ''}
          title={
            (t.id !== 'video' && !flags.musicStudio ? `${MODE_LABEL[t.id]} arrives in 1.6.5` : STUDIO_TITLE[t.id]) +
            (t.projectStudio ? ' (studio of the open project)' : '')
          }
          onClick={() => void runCommand(`studio.${t.id}`)}
        >
          {STUDIO_SHORT[t.id]}
        </button>
      ))}
    </div>
  )
}

export function HeaderModeSwitch({ mode, onMode, asButtons }: { mode: EditorMode; onMode: (m: EditorMode) => void; asButtons?: boolean }): React.JSX.Element {
  return (
    <div
      className="mode-switch"
      role="radiogroup"
      aria-label="Editor mode"
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
        e.preventDefault()
        const group = e.currentTarget
        const next: EditorMode = mode === 'quick' ? 'advanced' : 'quick'
        onMode(next)
        requestAnimationFrame(() => group.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus())
      }}
    >
      {(['quick', 'advanced'] as EditorMode[]).map((m) =>
        asButtons ? (
          <Button
            kind="ghost"
            key={m}
            role="radio"
            data-mode={m}
            tabIndex={mode === m ? 0 : -1}
            aria-checked={mode === m}
            className={mode === m ? 'active' : ''}
            title={m === 'quick' ? 'Guided steps with the essentials' : 'Library, preview, properties and timeline side by side'}
            onClick={() => onMode(m)}
          >
            {m === 'quick' ? 'Quick' : 'Advanced'}
          </Button>
        ) : (
          <button
            key={m}
            role="radio"
            data-mode={m}
            tabIndex={mode === m ? 0 : -1}
            aria-checked={mode === m}
            className={mode === m ? 'active' : ''}
            title={m === 'quick' ? 'Guided steps with the essentials' : 'Library, preview, properties and timeline side by side'}
            onClick={() => onMode(m)}
          >
            {m === 'quick' ? 'Quick' : 'Advanced'}
          </button>
        )
      )}
    </div>
  )
}

type AiButtonProps = { shown: boolean; open?: boolean; onClick?: () => void }

export function HeaderAiButton({ shown, open, onClick }: AiButtonProps): React.JSX.Element | null {
  if (!shown) return null
  return (
    <Button
      kind="ghost"
      className={`ai-btn${open ? ' active' : ''}`}
      data-testid="assistant-btn"
      aria-label="Open AI"
      aria-pressed={!!open}
      title="AI"
      onClick={onClick}
    >
      <span className="ai-btn-text" aria-hidden>AI</span>
    </Button>
  )
}

/** NOTES-panel: the one beginner Notes button (Primary) on the Video, Music and Music Video bars; runs `notes.togglePanel`. */
export function HeaderNotesButton({ open }: { open: boolean }): React.JSX.Element {
  return (
    <Button
      kind="primary"
      className="notes-btn"
      selected={open}
      data-testid="notes-btn"
      title={open ? 'Close Notes' : 'Notes and lyrics for this project'}
      onClick={() => void runCommand('notes.togglePanel')}
    >
      Notes
    </Button>
  )
}

/** U1: draw the action cluster in the one shared order (switch, estimate, Export, More, AI) on every studio bar. */
function renderStudioBarActions(shown: Partial<Record<StudioBarAction, boolean>>, nodes: Partial<Record<StudioBarAction, React.ReactNode>>): React.JSX.Element {
  return (
    <>
      {studioBarActions(shown).map((a) => (
        <Fragment key={a}>{nodes[a]}</Fragment>
      ))}
    </>
  )
}

/** F9: visible Undo/Redo next to the project name on studio bars; clicks go through the registry. */
export function HeaderUndoRedo(p: { undoLabel: string | null; redoLabel: string | null }): React.JSX.Element {
  return (
    <div className="undo-redo" data-testid="header-undo-redo">
      <button
        className="icon-btn"
        data-testid="header-undo"
        aria-label={p.undoLabel ? `Undo ${p.undoLabel}` : 'Undo'}
        title={p.undoLabel ? `Undo ${p.undoLabel} (Ctrl+Z)` : 'Nothing to undo'}
        disabled={!p.undoLabel}
        onClick={() => void runCommand('edit.undo')}
      >
        <Icon name="undo" />
      </button>
      <button
        className="icon-btn"
        data-testid="header-redo"
        aria-label={p.redoLabel ? `Redo ${p.redoLabel}` : 'Redo'}
        title={p.redoLabel ? `Redo ${p.redoLabel} (Ctrl+Y)` : 'Nothing to redo'}
        disabled={!p.redoLabel}
        onClick={() => void runCommand('edit.redo')}
      >
        <Icon name="redo" />
      </button>
    </div>
  )
}

export function HeaderMontageStudioBar(p: {
  pagePill: React.ReactNode
  studioTabs: React.ReactNode
  nameBlock: React.ReactNode
  studio: WorkspaceMode
  barFit: StudioBarLayout
  active: number
  jobs: JobSummary[]
  onView: (v: View) => void
  project: Project
  width: number
  onEstimate: () => void
  exportDisabled: boolean
  exportTitle: string
  mode: EditorMode
  modeSwitch: React.ReactNode
  barMore: MenuItem[]
  aiButton: React.ReactNode
  notesButton?: React.ReactNode
  undoLabel?: string | null
  redoLabel?: string | null
  /** OWNER-ui-fixes-mixer-studio: same Save/Import/Text/Effects/Mixer cluster as Quick (shared HeaderToolRow). */
  toolRow?: React.ReactNode
  layoutToolsLen?: number
}): React.JSX.Element {
  // B2 (ADR-001): a studio with a registered descriptor (Music Video) declares its bar slots; Video has none yet (G2) and
  // keeps today's bar: spacer before the name, no centre transport, Export = file.export.
  const slots = studioDescriptor(p.studio)?.bar
  const centreTransport = slots?.centre.kind === 'transport'
  const exportCommand = slots?.actions[0] ?? 'file.export'
  return (
    <div className="studio-bar" data-testid="studio-bar">
      <span className="studio-bar-mark" aria-hidden>
        <BrandMark size={22} />
      </span>
      {p.pagePill}
      {p.studioTabs}
      {!centreTransport && <div className="header-spacer" />}
      {p.nameBlock}
      {p.undoLabel !== undefined && <HeaderUndoRedo undoLabel={p.undoLabel} redoLabel={p.redoLabel ?? null} />}
      <VariationSwitcher />
      <BranchSwitcher />
      {centreTransport && p.barFit.transport !== 'none' && (
        <div className="studio-bar-transport" data-testid="studio-transport-slot" data-transport={p.barFit.transport} data-timecode={p.barFit.timecode ? 'on' : 'off'} data-bars={p.barFit.bars === false ? 'off' : 'on'} />
      )}
      <div className="header-spacer" />
      <HeaderJobsChip active={p.active} jobs={p.jobs} onJobs={() => p.onView('jobs')} />
      {p.toolRow && (p.layoutToolsLen ?? 0) > 0 ? <span className="header-divider" aria-hidden /> : null}
      {p.toolRow}
      {renderStudioBarActions(
        { mode: p.barFit.mode, estimate: p.barFit.estimate, notes: !!p.notesButton, export: p.barFit.exportBtn, more: p.barMore.length > 0, assistant: p.barFit.assistant },
        {
          notes: p.notesButton,
          mode: p.modeSwitch,
          estimate: (
            <span className="studio-estimate" data-testid="studio-estimate">
              <ToolbarEstimate
                project={p.project}
                verb="export"
                // Song-loaded Music Video: short chip through 1440 so TIMECODE fits with Export/More/AI (POLISH-B5).
                short={p.width < 1440 || (p.barFit.bars !== undefined && p.width <= 1440)}
                onOpen={p.onEstimate}
              />
            </span>
          ),
          export: (
            <Button kind="primary" className="studio-export-btn" disabled={p.exportDisabled} title={p.exportTitle} data-testid="export-video-btn" onClick={() => void runCommand(exportCommand)}>
              {commandCompactLabel(exportCommand) ?? 'Export video'}
            </Button>
          ),
          more: <Menu label="More ▾" ariaLabel="More" title="More" className="more-btn" items={p.barMore} align="right" />,
          assistant: p.aiButton
        }
      )}
    </div>
  )
}

export function HeaderMusicStudioBar(p: {
  pagePill: React.ReactNode
  studioTabs: React.ReactNode
  nameBlock: React.ReactNode
  barFit: StudioBarLayout
  active: number
  jobs: JobSummary[]
  onView: (v: View) => void
  project: Project
  width: number
  aiButton: React.ReactNode
  notesButton?: React.ReactNode
  undoLabel?: string | null
  redoLabel?: string | null
}): React.JSX.Element {
  const musicMode = useMusicViewMode()
  return (
    <div className="studio-bar" data-testid="studio-bar" data-studio="music">
      <span className="studio-bar-mark" aria-hidden>
        <BrandMark size={22} />
      </span>
      {p.pagePill}
      {p.studioTabs}
      <div className="header-spacer" />
      {p.nameBlock}
      {p.undoLabel !== undefined && <HeaderUndoRedo undoLabel={p.undoLabel} redoLabel={p.redoLabel ?? null} />}
      <div className="header-spacer" />
      <HeaderJobsChip active={p.active} jobs={p.jobs} onJobs={() => p.onView('jobs')} />
      {p.barFit.estimate && (
        <span className="studio-estimate" data-testid="studio-estimate">
          <MusicToolbarEstimate music={p.project.music} short={p.width < 1440} onOpen={() => void runCommand('music.exportWav')} />
        </span>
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
      {p.notesButton}
      {p.barFit.exportBtn && (
        <Button kind="primary" className="studio-export-btn" data-testid="export-mix-btn" title="Mix the arrangement to an audio file" onClick={() => void runCommand('music.exportWav')}>
          Export mix
        </Button>
      )}
      {p.barFit.assistant && p.aiButton}
    </div>
  )
}

/**
 * The Player page's bar (PlayerV3; UIREVIEW D3): pill, the playing item's title centred, Compare A/B and AI on the right. The
 * same bar whether something plays or not; no studio tabs, project name or undo (the Player changes no project).
 */
export function HeaderPlayerStudioBar({ playing, pagePill, aiButton }: { playing: PlayerItem | null; pagePill: React.ReactNode; aiButton?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="studio-bar" data-testid="studio-bar" data-page="player" data-state={playing ? 'playing' : 'empty'}>
      <span className="studio-bar-mark" aria-hidden>
        <BrandMark size={22} />
      </span>
      {pagePill}
      <div className="header-spacer" />
      {playing ? (
        <div className="save-status saved player-bar-title" title={playing.path.startsWith('mmlib:') ? undefined : playing.path}>
          <span className="project-name">{displayTitle(playing.title, playing.kind)}</span>
        </div>
      ) : (
        <div className="save-status player-bar-title">
          <span className="project-name">Media Player</span>
        </div>
      )}
      <div className="header-spacer" />
      {playing && playing.kind !== 'audio' && (
        <Button kind="ghost" title="Compare with another queued item, side by side or with a wipe divider (Shift+C). Nothing is added to a project." onClick={() => void runCommand('player.compare')}>
          Compare A/B
        </Button>
      )}
      {aiButton}
    </div>
  )
}

export function HeaderWorkspaceStudioBar(p: {
  view: View
  pagePill: React.ReactNode
  studioTabs: React.ReactNode
  nameBlock: React.ReactNode
  active: number
  jobs: JobSummary[]
  onView: (v: View) => void
  layoutToolsRow: number
  layoutToolsLen: number
  toolRow: React.ReactNode
  /** F9: only Video Quick (montage) shows Undo/Redo here; page bars hide them. Omitted = shown (until Header.tsx passes it). */
  showUndo?: boolean
  undoLabel: string | null
  redoLabel: string | null
  onUndo?: () => void
  onRedo?: () => void
  montage: boolean
  showMode: boolean
  mode: EditorMode
  onMode: (m: EditorMode) => void
  estimate: React.ReactNode
  exportDisabled: boolean
  exportTitle: string
  more: MenuItem[]
  aiButton: React.ReactNode
  showAssistant: boolean
}): React.JSX.Element {
  return (
    <div className="studio-bar" data-testid="studio-bar" data-page={p.view}>
      <span className="studio-bar-mark" aria-hidden>
        <BrandMark size={22} />
      </span>
      {p.pagePill}
      {p.studioTabs}
      <div className="header-spacer" />
      {p.nameBlock}
      {p.showUndo !== false && <HeaderUndoRedo undoLabel={p.undoLabel} redoLabel={p.redoLabel} />}
      <div className="header-spacer" />
      <HeaderJobsChip active={p.active} jobs={p.jobs} onJobs={() => p.onView('jobs')} />
      {p.layoutToolsRow === 2 && p.layoutToolsLen > 0 && <span className="header-divider" aria-hidden />}
      {p.toolRow}
      {renderStudioBarActions(
        { mode: p.showMode, estimate: !!p.estimate, export: p.montage, more: p.more.length > 0, assistant: p.showAssistant },
        {
          mode: <HeaderModeSwitch mode={p.mode} onMode={p.onMode} />,
          estimate: p.estimate,
          export: (
            <button className="export-btn" data-testid="export-video-btn" disabled={p.exportDisabled} title={p.exportTitle} onClick={() => void runCommand('file.export')}>
              {commandCompactLabel('file.export') ?? 'Export video'}
            </button>
          ),
          more: <Menu label="More ▾" ariaLabel="More" title="More" className="more-btn" items={p.more} align="right" />,
          assistant: p.aiButton
        }
      )}
    </div>
  )
}

export function HeaderStudioBarSlot({
  playerBar,
  musicBarOn,
  studioBarOn,
  musicBar,
  studioBar,
  workspaceBar
}: {
  playerBar: React.ReactNode
  musicBarOn: boolean
  studioBarOn: boolean
  musicBar: React.ReactNode
  studioBar: React.ReactNode
  workspaceBar: React.ReactNode
}): React.ReactNode {
  if (playerBar) return playerBar
  if (musicBarOn) return musicBar
  if (studioBarOn) return studioBar
  return workspaceBar
}

export function headerStudioModes(flags: NavFlags, studio: WorkspaceMode): WorkspaceMode[] {
  return availableModes(flags)
}
