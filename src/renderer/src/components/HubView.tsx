import { useCallback, useEffect, useRef, useState } from 'react'
import { commandById } from '../../../shared/commands'
import { RECENT_EMPTY } from '../../../shared/emptyStates'
import { EmptyState } from './EmptyState'
import { Icon } from './icons'
import { Button, Checkbox, IconButton, Select, Slider } from '../ui'
import { RECENT_KIND_LABEL, type RecentMeta } from '../../../shared/recentMeta'
import {
  clearRecentTypeFilter,
  countRecentByKind,
  filterRecentByTypes,
  isAllRecentTypes,
  recentTypeFilterEmptyTitle,
  recentTypeFilterLabel,
  RECENT_TYPE_KINDS,
  toggleRecentTypeFilter
} from '../../../shared/hubRecentTypeFilter'
import { FLAGS, hubTiles, type HubTile } from '../../../shared/startup'
import { STUDIO_ACCENT, type WorkspaceMode } from '../../../shared/workspaceMode'
import { greetingFor } from '../../../shared/homeGreeting'
import { favouritesFirst } from '../../../shared/hubFavourites'
import { InfoTip } from './InfoTip'
import { pinsFirst } from '../../../shared/hubToolPins'
import { healthFromNextStep } from '../../../shared/projectHealth'
import { resumeActionLabel, resumeStatusLine } from '../../../shared/resumePosition'
import { summarizeWeek, weekSummaryLine } from '../../../shared/weekActivity'
import {
  HOME_BOX_LABEL,
  HOME_PRESETS,
  HOME_SECTION_LABEL,
  HOME_SIDE_BOXES,
  addBookmarkToHome,
  applyHomePreset,
  homeBookmarkLabel,
  homeBookmarkPreviewKey,
  isBoxHidden,
  moveBox,
  moveBookmark,
  moveSection,
  removeBookmarkFromHome,
  reorderBox,
  reorderBookmark,
  reorderSection,
  homeTodayOrder,
  repairHomeLayout,
  resetHomeLayout,
  showBox,
  toggleBoxHidden,
  toggleSectionHidden,
  visibleCreateBoxes,
  visibleSideBoxes,
  visibleToolsBoxes,
  type HomeBookmarkTile,
  type HomeLayout,
  type HomePresetId,
  type HomeSectionId
} from '../../../shared/homeLayout'
import { showBookmarkPreviews } from '../../../shared/browser'
import { ContextMenu } from './ContextMenu'
import type { MenuItem } from './Menu'
import { Popup } from './Popup'
import { canUndoHomeLayout, setHomeLayout, undoHomeLayout, useHomeLayout } from '../store/homeLayout'
import { setHomeCustomizing, useHomeCustomizing } from '../store/homeCustomize'
import { toggleHubFavourite, useHubFavourites } from '../store/hubFavourites'
import { setHubRecentTypeFilter, useHubRecentTypeFilter } from '../store/hubRecentTypeFilter'
import { toggleHubToolPin, useHubToolPins } from '../store/hubToolPins'
import { useResumePosition } from '../store/resumePositions'
import { useWeekEditMs } from '../store/weekEditTime'
import {
  addProjectToHome,
  removeProjectFromHome,
  restoreProjectToHome,
  useHomeHidden,
  useHomeLibraryCandidates,
  useHomeProjectFiles
} from '../store/homeProjects'
import {
  clearAllHomeBackgroundCaches,
  deleteHomeBackgroundCache,
  pickHomeBackground,
  readHomeBackground
} from '../store/homeBackground'
import {
  listBrowserBookmarks,
  openBrowserUrl,
  pickBookmarkCustomImage,
  renameBrowserBookmark,
  renameHomeBookmarkTile,
  resetBookmarkCustomImage,
  useBrowserLocked,
  useHomeBookmarkFavicon,
  type BrowserBookmarkRow
} from '../store/homeBookmarks'
import { HubRecentCard, RecentThumb } from './HubRecentCard'
import { projectNameOf } from '../../../shared/projectName'
import { formatBytes } from './StorageDialog'
import { useTodaySteps, type TodayStepEntry } from '../store/todaySteps'
import { clearHomeStorage, readHomeStorageInfo } from '../store/homeStorage'
import type { StorageInfo, StorageKind } from '../../../shared/types'

export { RecentThumb }

interface Props {
  /** Runs a command from the registry (the same handler the menu uses). */
  onCommand: (id: string) => void
  /** Profile's recent project files (after unlock only; the same list as File → Open recent). */
  recent: readonly string[]
  /** Studio and last-opened time per recent file; missing = Video. */
  recentMeta?: RecentMeta
  /** Cover / still pictures of unprotected (or unlocked) projects. */
  covers: Readonly<Record<string, string>>
  /** Hover-play media paths keyed by project file (music / music video). */
  playUrls?: Readonly<Record<string, string>>
  /** Password-locked projects (plain black card; no preview / hover). */
  lockedFiles?: ReadonlySet<string> | readonly string[]
  /** Open project has its own password (unlocked in this window). */
  openProtected?: boolean
  /** Open project is locked in this window. */
  openLocked?: boolean
  onOpenRecent: (file: string) => void
  /** Shows the project file in Explorer. */
  onRevealRecent: (file: string) => void
  /** Opens a project file from disk and pins it to Home (existing import/open path). */
  onAddFromComputer?: () => void
  /** Inline rename via the existing project.rename path. */
  onRenameRecent: (file: string, name: string) => Promise<{ error: string; suggestion?: string } | null>
  onAddPassword: (file: string) => void
  onChangePassword: (file: string) => void
  onRemovePassword: (file: string) => void
  onLockNow: (file: string) => void
  /** A project is open in the workspace: offers Continue. */
  continueName: string | null
  /** Absolute path of the open project (for resume position lookup). */
  continueFile?: string | null
  /** Saved cover of the open project, when it has one. */
  continueCover?: string | null
  /** Resume into the open project; `atStored` seeks to the last recorded frame/bar when true. */
  onContinue: (atStored?: boolean) => void
  /** The profile's display name for the greeting (null: greeting without a name). */
  userName?: string | null
  /** The real job list: status strip + weekly export counts (finishedAt/type when known). */
  jobs?: readonly { status: string; title?: string; percent?: number | null; finishedAt?: number; type?: string }[]
  /** Cover pictures are still being read: cards without a cover show a skeleton instead of the blank tile. */
  coversLoading?: boolean
  /** Preferences → Home hover play (unset: on). */
  homeHoverPreview?: 'on' | 'off'
  /** Preferences → Browser: show bookmark/Home tile previews while Browser is locked. */
  allowPreviewsWhileLocked?: boolean
  /** QUIET soak: never autoplay Home previews. */
  quiet?: boolean
  /** Live next-step for the open project (null when nothing is open / unsaved). */
  todayLive?: TodayStepEntry | null
  /** Opens a project from a Today row (focus is best-effort after open). */
  onOpenToday?: (row: TodayStepEntry) => void
}

type RecentSort = 'recent' | 'name'
const SORT_LABEL: Record<RecentSort, string> = { recent: 'Recent', name: 'Name' }

/** Tiny SVG data-URL for type rows in the filter menu (MenuItem.picture). */
const TYPE_ICON_PATHS: Record<WorkspaceMode, string> = {
  video: '<path d="M2 4h8v8H2zM10 7l4-2v6l-4-2"/>',
  music: '<path d="M6 12V3l7-1.5V10M6 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM13 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"/>',
  combined: '<path d="M2 3h8v6H2zM5 12V8M5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM14 6v5"/>'
}

/** Stroke matches the menu label (--text); SVG data-URLs cannot use CSS variables. */
function typeIconPic(kind: WorkspaceMode): string {
  const stroke = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || 'currentColor'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${TYPE_ICON_PATHS[kind]}</svg>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

/** Button label: prefer "Type: Video + Music" for two kinds (existing helper says "Type: 2 types"). */
function hubTypeFilterLabel(sel: readonly WorkspaceMode[]): string {
  if (sel.length === 2) {
    const ordered = RECENT_TYPE_KINDS.filter((k) => sel.includes(k))
    return `Type: ${ordered.map((k) => RECENT_KIND_LABEL[k]).join(' + ')}`
  }
  return recentTypeFilterLabel(sel)
}

const baseName = (f: string): string => f.split(/[\\/]/).pop() ?? f
const stem = (f: string): string => (/\.(montage\.)?json$/i.test(baseName(f)) ? projectNameOf(f) : baseName(f).replace(/\.[^.]+$/, ''))

const DRAG_SECTION = 'application/x-mm-home-section'
const DRAG_BOX = 'application/x-mm-home-box'

/** Live clock for the status strip (the minute is enough; no timer faster than that). */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  return now
}

/** Create cards: the studio each "New" tile opens, with its accent (top border) taken from the studio tokens. */
const CREATE_ACCENT: Record<string, WorkspaceMode> = { 'new-music': 'music', 'new-combined': 'combined', 'new-video': 'video' }
const CREATE_CARD: Record<string, { label: string; hint: string }> = {
  'new-music': { label: 'Music', hint: 'Song, beat, mix' },
  'new-combined': { label: 'Music Video', hint: 'Song + video' },
  'new-video': { label: 'Video', hint: 'Montage, edit' }
}

/** Customize mode: presets, drag reorder, hide tray, background, bookmarks. */
function CustomizePanel({
  layout,
  onChange,
  onDone,
  libraryCandidates,
  hidden,
  onRestore,
  onAddFromComputer,
  profile,
  onOpenBookmark
}: {
  layout: HomeLayout
  onChange: (l: HomeLayout, undoable?: boolean) => void
  onDone: () => void
  libraryCandidates: readonly string[]
  hidden: readonly string[]
  onRestore: (file: string) => void
  onAddFromComputer?: () => void
  profile: string | null | undefined
  onOpenBookmark: (url: string) => void
}): React.JSX.Element {
  const [addOpen, setAddOpen] = useState(false)
  const [bmList, setBmList] = useState<BrowserBookmarkRow[] | null>(null)
  const [bgBusy, setBgBusy] = useState(false)
  const [bgError, setBgError] = useState<string | null>(null)
  const stemOf = (f: string): string => stem(f)
  const hiddenSet = new Set(hidden)
  const canUndo = canUndoHomeLayout(profile)

  const hiddenTray: { id: string; label: string; kind: 'section' | 'box' | 'bookmark' }[] = [
    ...layout.hidden.map((id) => ({ id, label: HOME_SECTION_LABEL[id], kind: 'section' as const })),
    ...layout.hiddenBoxes.map((id) => ({
      id,
      label: id.startsWith('bm:')
        ? homeBookmarkLabel(layout.bookmarks.find((b) => b.id === id.slice(3)) ?? { id: id.slice(3), url: '', title: id })
        : HOME_BOX_LABEL[id] ?? id,
      kind: (id.startsWith('bm:') ? 'bookmark' : 'box') as 'box' | 'bookmark'
    }))
  ]

  useEffect(() => {
    if (!addOpen) return
    void listBrowserBookmarks()
      .then(setBmList)
      .catch(() => setBmList([]))
  }, [addOpen])

  const pickBg = async (source: 'computer' | 'library'): Promise<void> => {
    setBgBusy(true)
    setBgError(null)
    try {
      const r = await pickHomeBackground(source)
      if (!r.ok) {
        if (r.error) setBgError(r.error)
        return
      }
      const prevKey = layout.background.cacheKey
      onChange({
        ...layout,
        background: {
          ...layout.background,
          source: r.source,
          cacheKey: r.cacheKey,
          libraryId: undefined
        }
      })
      if (prevKey && prevKey !== r.cacheKey) void deleteHomeBackgroundCache(prevKey).catch(() => {})
    } catch (e) {
      setBgError(e instanceof Error ? e.message : 'Could not set background.')
    } finally {
      setBgBusy(false)
    }
  }

  const resetBg = (): void => {
    const prevKey = layout.background.cacheKey
    onChange({
      ...layout,
      background: { source: 'default', fit: 'fill', dim: 40, blur: 0 }
    })
    if (prevKey) void deleteHomeBackgroundCache(prevKey).catch(() => {})
  }

  const resetAll = (): void => {
    if (!window.confirm('Reset Home layout? Sections, hidden boxes, bookmarks on Home and the background go back to defaults.')) return
    const prevKey = layout.background.cacheKey
    onChange(resetHomeLayout(), false)
    if (prevKey) void deleteHomeBackgroundCache(prevKey).catch(() => {})
    void clearAllHomeBackgroundCaches().catch(() => {})
  }

  return (
    <section className="hub-customize" aria-label="Customize Home" data-hub="customize-panel" style={{ order: -1 }}>
      <div className="hub-section-head">
        <h2>Customize Home</h2>
        <div className="hub-customize-actions">
          <Button data-hub="customize-undo" disabled={!canUndo} title="Undo last move" onClick={() => undoHomeLayout(profile)}>
            Undo
          </Button>
          <Button data-hub="customize-reset" title="Restore default Home layout" onClick={resetAll}>
            Reset Home layout
          </Button>
          <Button data-hub="customize-done" onClick={onDone}>
            Done
          </Button>
        </div>
      </div>
      <div className="hub-sort" role="group" aria-label="Presets">
        <span className="muted small">Preset</span>
        {(Object.keys(HOME_PRESETS) as HomePresetId[]).map((p) => (
          <Button key={p} data-hub-preset={p} onClick={() => onChange(applyHomePreset(layout, p))}>
            {HOME_PRESETS[p].label}
          </Button>
        ))}
      </div>
      <p className="muted small">Drag a category or tile to reorder. Hide with the eye; restore from Hidden. Keyboard: focus a tile, then Ctrl+Arrow.</p>
      <ul className="hub-customize-list">
        {layout.order.map((id, i) => (
          <li
            key={id}
            draggable
            data-hub-section={id}
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_SECTION, id)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG_SECTION)) e.preventDefault()
            }}
            onDrop={(e) => {
              const from = e.dataTransfer.getData(DRAG_SECTION) as HomeSectionId
              if (!from || from === id) return
              e.preventDefault()
              onChange(reorderSection(layout, from, i))
            }}
          >
            <span className="hub-drag-handle" aria-hidden>
              ⋮⋮
            </span>
            <Checkbox
              label={HOME_SECTION_LABEL[id]}
              testId={`hub-show-${id}`}
              checked={!layout.hidden.includes(id)}
              onChange={() => onChange(toggleSectionHidden(layout, id))}
            />
            <Button
              data-hub={`hide-section-${id}`}
              title={layout.hidden.includes(id) ? `Show ${HOME_SECTION_LABEL[id]}` : `Hide ${HOME_SECTION_LABEL[id]}`}
              onClick={() => onChange(toggleSectionHidden(layout, id))}
            >
              {layout.hidden.includes(id) ? 'Show' : 'Hide'}
            </Button>
            <Button disabled={i === 0} title={`Move ${HOME_SECTION_LABEL[id]} up`} onClick={() => onChange(moveSection(layout, id, -1))}>
              ↑
            </Button>
            <Button
              disabled={i === layout.order.length - 1}
              title={`Move ${HOME_SECTION_LABEL[id]} down`}
              onClick={() => onChange(moveSection(layout, id, 1))}
            >
              ↓
            </Button>
          </li>
        ))}
      </ul>

      <div className="hub-customize-boxes" data-hub="customize-boxes">
        <h3>Tiles</h3>
        <div className="hub-customize-box-groups">
          {(
            [
              ['create', layout.createOrder],
              ['tools', layout.toolsOrder]
            ] as const
          ).map(([section, order]) => (
            <div key={section} className="hub-customize-box-group">
              <span className="muted small">{HOME_SECTION_LABEL[section]}</span>
              <ul>
                {order.map((id, i) => (
                  <li
                    key={id}
                    draggable
                    data-hub-box={id}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (!e.ctrlKey) return
                      if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        onChange(moveBox(layout, section, id, -1))
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        onChange(moveBox(layout, section, id, 1))
                      }
                    }}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG_BOX, JSON.stringify({ section, id }))
                      e.dataTransfer.effectAllowed = 'move'
                    }}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes(DRAG_BOX)) e.preventDefault()
                    }}
                    onDrop={(e) => {
                      let payload: { section: 'create' | 'tools'; id: string } | null = null
                      try {
                        payload = JSON.parse(e.dataTransfer.getData(DRAG_BOX)) as { section: 'create' | 'tools'; id: string }
                      } catch {
                        return
                      }
                      if (!payload || payload.section !== section || payload.id === id) return
                      e.preventDefault()
                      onChange(reorderBox(layout, section, payload.id, i))
                    }}
                  >
                    <span className="hub-drag-handle" aria-hidden>
                      ⋮⋮
                    </span>
                    <span className={isBoxHidden(layout, id) ? 'muted' : undefined}>{HOME_BOX_LABEL[id] ?? id}</span>
                    <Button title={isBoxHidden(layout, id) ? 'Show tile' : 'Hide tile'} onClick={() => onChange(toggleBoxHidden(layout, id))}>
                      {isBoxHidden(layout, id) ? 'Show' : 'Hide'}
                    </Button>
                    <Button disabled={i === 0} onClick={() => onChange(moveBox(layout, section, id, -1))}>
                      ↑
                    </Button>
                    <Button disabled={i === order.length - 1} onClick={() => onChange(moveBox(layout, section, id, 1))}>
                      ↓
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="hub-customize-box-group">
            <span className="muted small">Sidebar</span>
            <ul>
              {HOME_SIDE_BOXES.map((id) => (
                <li key={id} data-hub-box={id}>
                  <span className={isBoxHidden(layout, id) ? 'muted' : undefined}>{HOME_BOX_LABEL[id]}</span>
                  <Button title={isBoxHidden(layout, id) ? 'Show' : 'Hide'} onClick={() => onChange(toggleBoxHidden(layout, id))}>
                    {isBoxHidden(layout, id) ? 'Show' : 'Hide'}
                  </Button>
                </li>
              ))}
              <li data-hub-box="continue">
                <span className={isBoxHidden(layout, 'continue') ? 'muted' : undefined}>{HOME_BOX_LABEL.continue}</span>
                <Button title={isBoxHidden(layout, 'continue') ? 'Show' : 'Hide'} onClick={() => onChange(toggleBoxHidden(layout, 'continue'))}>
                  {isBoxHidden(layout, 'continue') ? 'Show' : 'Hide'}
                </Button>
              </li>
              <li data-hub-box="today">
                <span className={isBoxHidden(layout, 'today') ? 'muted' : undefined}>{HOME_BOX_LABEL.today}</span>
                <Button title={isBoxHidden(layout, 'today') ? 'Show' : 'Hide'} onClick={() => onChange(toggleBoxHidden(layout, 'today'))}>
                  {isBoxHidden(layout, 'today') ? 'Show' : 'Hide'}
                </Button>
              </li>
              <li data-hub-box="week">
                <span className={isBoxHidden(layout, 'week') ? 'muted' : undefined}>{HOME_BOX_LABEL.week}</span>
                <Button title={isBoxHidden(layout, 'week') ? 'Show' : 'Hide'} onClick={() => onChange(toggleBoxHidden(layout, 'week'))}>
                  {isBoxHidden(layout, 'week') ? 'Show' : 'Hide'}
                </Button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {hiddenTray.length > 0 && (
        <div className="hub-customize-hidden" data-hub="customize-hidden">
          <h3>Hidden</h3>
          <p className="muted small">Nothing was deleted — show again in one click.</p>
          <ul>
            {hiddenTray.map((item) => (
              <li key={`${item.kind}:${item.id}`}>
                <span>{item.label}</span>
                <Button
                  data-hub="hidden-restore"
                  onClick={() => {
                    if (item.kind === 'section') onChange(toggleSectionHidden(layout, item.id as HomeSectionId))
                    else onChange(showBox(layout, item.id))
                  }}
                >
                  Show
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="hub-customize-bg" data-hub="customize-background">
        <h3>Background</h3>
        <div className="hub-customize-bg-row">
          <Button data-hub="home-bg-computer" disabled={bgBusy} onClick={() => void pickBg('computer')}>
            From computer…
          </Button>
          <Button data-hub="home-bg-library" disabled={bgBusy} onClick={() => void pickBg('library')}>
            From library…
          </Button>
          <Button data-hub="home-bg-reset" disabled={layout.background.source === 'default'} onClick={resetBg}>
            Reset to default
          </Button>
        </div>
        {layout.background.source !== 'default' && (
          <div className="hub-customize-bg-opts">
            <Select
              label="Fit"
              value={layout.background.fit}
              options={[
                { value: 'fill', label: 'Fill' },
                { value: 'fit', label: 'Fit' },
                { value: 'center', label: 'Center' }
              ]}
              onChange={(fit) => onChange({ ...layout, background: { ...layout.background, fit } })}
            />
            <Slider
              label="Dim"
              min={0}
              max={100}
              value={layout.background.dim}
              onChange={(dim) => onChange({ ...layout, background: { ...layout.background, dim } })}
            />
            <Slider
              label="Blur"
              min={0}
              max={40}
              value={layout.background.blur}
              onChange={(blur) => onChange({ ...layout, background: { ...layout.background, blur } })}
            />
          </div>
        )}
        {bgError && (
          <p className="muted small" data-hub="home-bg-error" role="status">
            {bgError}
          </p>
        )}
      </div>

      <div className="hub-customize-projects" data-hub="customize-projects">
        <h3>Projects</h3>
        <p className="muted small">Add a project tile to Home without deleting anything on disk.</p>
        <div className="hub-customize-add">
          <Button data-hub="home-add" onClick={() => setAddOpen((v) => !v)}>
            Add
          </Button>
          {addOpen && (
            <div className="hub-customize-add-menu" role="menu" data-hub="home-add-menu">
              <div className="hub-customize-add-group">
                <span className="muted small">From library</span>
                {libraryCandidates.length === 0 ? (
                  <p className="muted small">No projects in the library yet.</p>
                ) : (
                  <ul className="hub-customize-lib">
                    {libraryCandidates.map((f) => (
                      <li key={f}>
                        <Button
                          data-hub="home-add-lib"
                          title={f}
                          onClick={() => {
                            onRestore(f)
                            setAddOpen(false)
                          }}
                        >
                          {stemOf(f)}
                          {hiddenSet.has(f) ? ' (restore)' : ''}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="hub-customize-add-group">
                <span className="muted small">From bookmarks</span>
                {bmList === null ? (
                  <p className="muted small">Loading…</p>
                ) : bmList.length === 0 ? (
                  <p className="muted small">No bookmarks yet.</p>
                ) : (
                  <ul className="hub-customize-lib" data-hub="home-add-bookmarks">
                    {bmList.map((b) => (
                      <li key={b.id}>
                        <Button
                          data-hub="home-add-bookmark"
                          title={b.url}
                          onClick={() => {
                            onChange(addBookmarkToHome(layout, { id: b.id, url: b.url, title: b.title || b.url }))
                            setAddOpen(false)
                          }}
                        >
                          {b.title || b.url}
                          {layout.bookmarks.some((t) => t.id === b.id) ? ' (on Home)' : ''}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button
                data-hub="home-add-computer"
                onClick={() => {
                  onAddFromComputer?.()
                  setAddOpen(false)
                }}
              >
                From computer…
              </Button>
            </div>
          )}
        </div>
        {layout.bookmarks.length > 0 && (
          <ul className="hub-customize-lib" data-hub="home-bookmark-tiles">
            {layout.bookmarks.map((b, i) => (
              <li
                key={b.id}
                draggable
                tabIndex={0}
                onKeyDown={(e) => {
                  if (!e.ctrlKey) return
                  if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    onChange(moveBookmark(layout, b.id, -1))
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    onChange(moveBookmark(layout, b.id, 1))
                  }
                }}
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_BOX, JSON.stringify({ section: 'bookmarks', id: b.id }))
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes(DRAG_BOX)) e.preventDefault()
                }}
                onDrop={(e) => {
                  let payload: { section: string; id: string } | null = null
                  try {
                    payload = JSON.parse(e.dataTransfer.getData(DRAG_BOX)) as { section: string; id: string }
                  } catch {
                    return
                  }
                  if (!payload || payload.section !== 'bookmarks' || payload.id === b.id) return
                  e.preventDefault()
                  onChange(reorderBookmark(layout, payload.id, i))
                }}
              >
                <Button kind="ghost" onClick={() => onOpenBookmark(b.url)}>
                  {homeBookmarkLabel(b)}
                </Button>
                <Button
                  data-hub="home-bm-remove"
                  title="Remove from Home (keeps the bookmark)"
                  onClick={() => onChange(removeBookmarkFromHome(layout, b.id))}
                >
                  Remove from Home
                </Button>
                <Button disabled={i === 0} onClick={() => onChange(moveBookmark(layout, b.id, -1))}>
                  ↑
                </Button>
                <Button disabled={i === layout.bookmarks.length - 1} onClick={() => onChange(moveBookmark(layout, b.id, 1))}>
                  ↓
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** Time-of-day tint for the Home backdrop (CSS only; no data). */
export function daypartFor(hour: number): 'morning' | 'day' | 'evening' | 'night' {
  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 17) return 'day'
  if (hour >= 17 && hour < 21) return 'evening'
  return 'night'
}

function useHomeBgUrl(cacheKey: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!cacheKey) {
      setUrl(null)
      return
    }
    let cancelled = false
    void readHomeBackground(cacheKey).then((u) => {
      if (!cancelled) setUrl(u)
    })
    return () => {
      cancelled = true
    }
  }, [cacheKey])
  return url
}

/** Letter chip, sealed custom image / favicon, or locked placeholder (never on login/lock). */
function HomeBookmarkFav({ tile, allowPreviews }: { tile: HomeBookmarkTile; allowPreviews: boolean }): React.JSX.Element {
  const previewKey = allowPreviews ? homeBookmarkPreviewKey(tile) : undefined
  const src = useHomeBookmarkFavicon(previewKey)
  const letter = (homeBookmarkLabel(tile).trim()[0] || '?').toUpperCase()
  if (!allowPreviews) {
    return (
      <span className="hub-bookmark-fav hub-bookmark-fav-locked" aria-hidden title="Preview hidden while the Browser is locked">
        ·
      </span>
    )
  }
  if (src) {
    return (
      <img
        className="hub-bookmark-fav"
        src={src}
        alt=""
        /* design-check-allow: favicon bitmap fills the existing letter chip box */
        style={{ objectFit: 'cover', padding: 0 }}
      />
    )
  }
  return (
    <span className="hub-bookmark-fav" aria-hidden>
      {letter}
    </span>
  )
}

const STORAGE_ROWS: { kind: StorageKind; label: string; help: string; seg: string }[] = [
  { kind: 'proxies', label: 'Preview copies', help: 'Small preview copies. Your source media is never deleted.', seg: 'proxies' },
  { kind: 'thumbnails', label: 'Cache', help: 'Thumbnails and Home preview cache. Regenerated when needed.', seg: 'cache' },
  { kind: 'renderCache', label: 'Old renders', help: 'Prepared export clips. Projects and originals stay untouched.', seg: 'renders' }
]

function HubStorageCard({ onCommand }: { onCommand: (id: string) => void }): React.JSX.Element {
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = (): void => {
    void readHomeStorageInfo().then(setInfo)
  }
  useEffect(() => {
    refresh()
  }, [])
  const parts = STORAGE_ROWS.map((r) => ({ ...r, bytes: info?.usage[r.kind]?.bytes ?? 0, files: info?.usage[r.kind]?.files ?? 0 }))
  const total = parts.reduce((n, p) => n + p.bytes, 0)
  const anyFiles = parts.some((p) => p.files > 0)
  const cleanable = total > 0 || anyFiles
  const cleanUp = async (): Promise<void> => {
    const kinds = parts.filter((p) => p.files > 0 || p.bytes > 0)
    if (kinds.length === 0) return
    const list = kinds.map((p) => `• ${p.label}: ${formatBytes(p.bytes)}`).join('\n')
    if (!window.confirm(`Clean up ${formatBytes(total)}?\n\n${list}\n\nThese are remade when needed. Source media and projects are not touched.`)) return
    setBusy(true)
    try {
      for (const p of kinds) await clearHomeStorage(p.kind)
      refresh()
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="hub-side-card" aria-label="Storage" data-hub="side-storage">
      <h2>
        Storage <InfoTip topic="Storage clean-up">Clean-up never deletes source media or project files.</InfoTip>
      </h2>
      {!info ? (
        <p className="muted small">Reading sizes…</p>
      ) : (
        <>
          <div className="hub-storage-bar" role="img" aria-label={`Cleanable storage ${formatBytes(total)}`} data-hub="storage-bar">
            {total > 0 &&
              parts
                .filter((p) => p.bytes > 0)
                .map((p) => (
                  <span key={p.kind} className={`hub-storage-seg seg-${p.seg}`} style={{ flexGrow: p.bytes }} title={`${p.label} ${formatBytes(p.bytes)}`} />
                ))}
          </div>
          <p className="muted small hub-storage-total" data-hub="storage-total">
            {parts.map((p) => (
              <span key={p.kind} className="hub-storage-part">{`${p.label} ${formatBytes(p.bytes)}`}</span>
            ))}
          </p>
          <Button
            kind="primary"
            data-hub="storage-cleanup"
            disabled={busy || !cleanable}
            title={cleanable ? 'Clear preview copies, cache and old renders. Source media is never deleted.' : 'Nothing to clean up'}
            onClick={() => void cleanUp()}
          >
            {busy ? 'Cleaning…' : cleanable ? `Clean up ${formatBytes(total)} safely…` : 'Nothing to clean up'}
          </Button>
        </>
      )}
      <Button data-hub="side-storage-more" title="Open the full Storage dialog" onClick={() => onCommand('storage.open')}>
        Storage details…
      </Button>
    </section>
  )
}

function HubTodayCard({
  rows,
  onOpen,
  order
}: {
  rows: readonly TodayStepEntry[]
  onOpen: (row: TodayStepEntry) => void
  order: number
}): React.JSX.Element {
  return (
    <section className="hub-today-card hub-side-card" aria-label="Today" data-hub="today" style={{ order }}>
      <h2>Today</h2>
      {rows.length === 0 ? (
        <p className="muted small" data-hub="today-empty">
          No next steps yet. Open a project to refresh this list from its real state.
        </p>
      ) : (
        <ul className="hub-today-rows" role="list">
          {rows.map((row) => {
            const health = healthFromNextStep(row.kind, row.label)
            return (
              <li key={row.file}>
                <button
                  type="button"
                  className="hub-today-row"
                  data-hub="today-row"
                  data-kind={row.kind}
                  title={`${row.name}: ${row.label}${row.kind === 'coverage' ? ' (part of the song has no video clip under it)' : ''}. Open this project.`}
                  onClick={() => onOpen(row)}
                >
                  <span className="hub-today-name">{row.name}</span>
                  <span className={`hub-health-badge tone-${health.tone}`} data-hub="health-badge" data-tone={health.tone}>
                    {health.tone === 'ok' ? `✓ ${health.label}` : health.tone === 'warn' ? `⚠ ${health.label}` : health.label}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Home / Project Hub: new and recent projects and the tools that need no project. Light: no media, no thumbnails but saved covers. */
export function HubView({
  onCommand,
  recent,
  recentMeta,
  covers,
  playUrls = {},
  lockedFiles,
  openProtected = false,
  openLocked = false,
  onOpenRecent,
  onRevealRecent,
  onAddFromComputer,
  onRenameRecent,
  onAddPassword,
  onChangePassword,
  onRemovePassword,
  onLockNow,
  continueName,
  continueFile = null,
  continueCover = null,
  onContinue,
  userName,
  jobs = [],
  coversLoading = false,
  homeHoverPreview,
  allowPreviewsWhileLocked = false,
  quiet = false,
  todayLive = null,
  onOpenToday
}: Props): React.JSX.Element {
  const now = useNow()
  const running = jobs.filter((j) => j.status === 'running').length
  const waiting = jobs.filter((j) => j.status === 'queued' || j.status === 'paused').length
  const [sort, setSort] = useState<RecentSort>('recent')
  const [typeMenuOpen, setTypeMenuOpen] = useState(false)
  const typeFilterBtn = useRef<HTMLButtonElement>(null)
  const typeFilterInside = useRef([typeFilterBtn]).current
  const [bmMenu, setBmMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [bmRename, setBmRename] = useState<{ id: string; value: string; fallback: string } | null>(null)
  const browserLocked = useBrowserLocked()
  const allowBmPreviews = showBookmarkPreviews({ browserLocked, allowWhileLocked: allowPreviewsWhileLocked })
  // A tile whose command is not in the registry yet is not shown (no inert buttons).
  const tiles = hubTiles(FLAGS).filter((t) => commandById(t.command))
  const byId = (id: string): HubTile | undefined => tiles.find((t) => t.id === id)
  const open = byId('open')
  const toolsById = Object.fromEntries(tiles.filter((t) => t.group === 'tools').map((t) => [t.id, t])) as Record<string, HubTile>
  const files = useHomeProjectFiles(userName, recent, 8)
  const hidden = useHomeHidden(userName)
  const libraryCandidates = useHomeLibraryCandidates(userName, recent)
  const favs = useHubFavourites(userName)
  const typeFilter = useHubRecentTypeFilter(userName)
  const toolPins = useHubToolPins(userName)
  const [onlyFavs, setOnlyFavs] = useState(false)
  const locked = lockedFiles instanceof Set ? lockedFiles : new Set(lockedFiles ?? [])
  const typeCounts = countRecentByKind(files, recentMeta)
  const sorted = sort === 'name' ? [...files].sort((a, b) => stem(a).localeCompare(stem(b))) : [...files]
  const typed = filterRecentByTypes(sorted, recentMeta, typeFilter)
  const ordered = favouritesFirst(typed, favs)
  const shown = onlyFavs ? ordered.filter((f) => favs.includes(f)) : ordered
  const recentTitle = (f: string): string => (f.split(/[\\/]/).pop() ?? f).replace(/(\.montage)?\.json$/i, '').toLowerCase()
  const parentFolderName = (f: string): string => f.split(/[\\/]/).slice(-2, -1)[0] ?? ''
  const sharedNames = new Set<string>()
  {
    const seen = new Set<string>()
    for (const f of shown) {
      const t = recentTitle(f)
      if (seen.has(t)) sharedNames.add(t)
      seen.add(t)
    }
  }
  const typeFilterActive = !isAllRecentTypes(typeFilter)
  const typeFilterEmpty = typeFilterActive && typed.length === 0
  const typeAnchor = useCallback(() => {
    const r = typeFilterBtn.current?.getBoundingClientRect()
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 }
  }, [])
  const typeMenuItems: MenuItem[] = [
    {
      label: 'All types',
      checked: !typeFilterActive,
      onSelect: () => {
        setHubRecentTypeFilter(userName, clearRecentTypeFilter())
        setTypeMenuOpen(false)
      }
    },
    ...RECENT_TYPE_KINDS.map((k) => ({
      label: `${RECENT_KIND_LABEL[k]} (${typeCounts[k]})`,
      checked: typeFilter.includes(k),
      picture: typeIconPic(k),
      onSelect: () => setHubRecentTypeFilter(userName, toggleRecentTypeFilter(typeFilter, k))
    }))
  ]
  const layout = useHomeLayout(userName)
  const customizing = useHomeCustomizing()
  // Even numbers = sections; the Today card takes the odd slot right after Recent projects.
  const place = (id: HomeSectionId): React.CSSProperties => ({ order: layout.order.indexOf(id) * 2, display: layout.hidden.includes(id) ? 'none' : undefined })
  const greeting = greetingFor(now.getHours())
  const date = now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()
  const clock = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
  const bgUrl = useHomeBgUrl(layout.background.source === 'default' ? undefined : layout.background.cacheKey)
  const sideVisible = new Set(visibleSideBoxes(layout))
  const createIds = visibleCreateBoxes(layout)
  // Library and Jobs open from their right-column cards (one entry point each), so no duplicate tile here.
  const toolIds = pinsFirst(visibleToolsBoxes(layout), toolPins).filter((id) => id !== 'library' && id !== 'jobs')
  const todayRows = useTodaySteps(userName, recent, todayLive)
  const todayByFile = new Map(todayRows.map((r) => [r.file, r]))
  const resumePos = useResumePosition(userName, continueFile)
  const resumeLabel = resumeActionLabel(resumePos)
  const resumeLine = resumeStatusLine(resumePos)
  const editMs = useWeekEditMs(userName)
  const weekLine = weekSummaryLine(
    summarizeWeek({
      now: now.getTime(),
      recentAts: Object.values(recentMeta ?? {}).map((e) => e.at),
      jobs,
      editMs
    })
  )

  const openBookmark = (url: string): void => {
    onCommand('workspace.browser')
    void openBrowserUrl(url)
  }

  const applyLayout = (l: HomeLayout, undoable = true): void => {
    setHomeLayout(userName, repairHomeLayout(l), { undoable })
  }

  const bgStyle: React.CSSProperties | undefined =
    bgUrl && layout.background.source !== 'default'
      ? {
          backgroundImage: `linear-gradient(color-mix(in srgb, black ${layout.background.dim}%, transparent), color-mix(in srgb, black ${layout.background.dim}%, transparent)), url(${bgUrl})`,
          backgroundSize: layout.background.fit === 'fit' ? 'contain' : layout.background.fit === 'center' ? 'auto' : 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          ['--hub-bg-blur' as string]: `${layout.background.blur}px`
        }
      : undefined

  return (
    <main
      className={`hub-view${bgUrl ? ' hub-view--custom-bg' : ''}`}
      aria-label="Home"
      data-daypart={daypartFor(now.getHours())}
      data-hub-bg={layout.background.source}
      style={bgStyle}
    >
      <div className="hub-main">
        <header className="hub-head">
          <div>
            <h1 className="hub-title">{userName ? `${greeting}, ${userName}` : greeting}</h1>
            <p className="muted hub-sub">Pick up where you left off, or start something new.</p>
          </div>
          <div className="hub-head-right">
            {!isBoxHidden(layout, 'week') && weekLine && (
              <div
                className={`hub-week-chip${typeFilterActive ? ' hub-week-chip--all-types' : ''}`}
                aria-label={typeFilterActive ? 'This week across all project types' : 'This week'}
                title={typeFilterActive ? 'Week activity across all types — not limited by the Recent type filter' : undefined}
                data-hub="week"
              >
                <span className="hub-week-kicker">{typeFilterActive ? 'Editing this week · all types' : 'Editing this week'}</span>
                <span className="hub-week-line" data-hub="week-line">
                  {weekLine}
                </span>
              </div>
            )}
            <div className="hub-clock" aria-label="Date and time" data-hub="clock">
              <span className="hub-clock-date">{date}</span>
              <span className="hub-clock-time">{clock}</span>
            </div>
          </div>
        </header>
        {running + waiting > 0 && (
          <section className="hub-jobs-strip" aria-label="Background jobs" data-hub="jobs-strip">
            <span>
              <strong>{running}</strong> running{waiting > 0 ? `, ${waiting} waiting` : ''}
            </span>
            <Button data-hub="jobs-open" title="Go to the Jobs workspace" onClick={() => onCommand('workspace.jobs')}>
              Show jobs
            </Button>
          </section>
        )}
        {customizing && (
          <CustomizePanel
            layout={layout}
            onChange={applyLayout}
            onDone={() => setHomeCustomizing(false)}
            libraryCandidates={libraryCandidates}
            hidden={hidden}
            onRestore={(f) => {
              restoreProjectToHome(userName, f)
              addProjectToHome(userName, f)
            }}
            onAddFromComputer={onAddFromComputer}
            profile={userName}
            onOpenBookmark={openBookmark}
          />
        )}
        {continueName !== null && !isBoxHidden(layout, 'continue') && (
          <section className="hub-continue-card" aria-label="Continue where you left off" style={place('continue')}>
            {continueCover ? <img className="hub-continue-cover" src={continueCover} alt="" /> : <span className="hub-continue-cover hub-continue-strip" aria-hidden />}
            <div className="hub-continue-body">
              <span className="hub-kicker">Continue where you left off</span>
              <strong className="hub-continue-name">{continueName}</strong>
              <span className="muted small" data-hub="continue-status">
                {resumeLine ? `Open in the workspace · ${resumeLine}` : 'The project that is open in the workspace'}
              </span>
              <div className="hub-continue-sections" aria-hidden>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <span key={i} />
                ))}
              </div>
              <div className="hub-continue-actions">
                <Button kind="primary" data-hub="continue" title="Go back to the project that is open" onClick={() => onContinue(false)}>
                  Resume
                </Button>
                {resumeLabel && (
                  <Button data-hub="continue-at" title={resumeLabel} onClick={() => onContinue(true)}>
                    {resumeLabel}
                  </Button>
                )}
              </div>
            </div>
          </section>
        )}
        <section className="hub-section" aria-label="Create" style={place('create')}>
          <h2>Create</h2>
          <div className="hub-create">
            {createIds.map((id) => {
              if (id === 'open') {
                if (!open) return null
                return (
                  <button /* qa-ui-allow: Open project card tile (layout surface) */
                    key={id}
                    className="hub-create-card hub-create-open"
                    data-hub={open.id}
                    title={open.hint}
                    onClick={() => onCommand(open.command)}
                  >
                    <span className="hub-tile-label">Open project…</span>
                    <span className="muted small">A saved project</span>
                  </button>
                )
              }
              const t = byId(id)
              if (!t) return null
              const mode = CREATE_ACCENT[t.id] ?? 'video'
              const info = CREATE_CARD[t.id] ?? { label: t.label, hint: t.hint }
              return (
                <button /* qa-ui-allow: studio card tile (icon + accent border), a layout surface not a plain button */
                  key={t.id}
                  className="hub-create-card"
                  data-hub={t.id}
                  title={t.hint}
                  style={{ '--hub-from': STUDIO_ACCENT[mode].from, '--hub-to': STUDIO_ACCENT[mode].to } as React.CSSProperties}
                  onClick={() => onCommand(t.command)}
                >
                  <span className="hub-create-icon">
                    <Icon name={mode} size={20} />
                  </span>
                  <span className="hub-tile-label">{info.label}</span>
                  <span className="muted small">{info.hint}</span>
                </button>
              )
            })}
          </div>
        </section>
        <section className="hub-section" aria-label="Recent projects" style={place('recent')}>
          <div className="hub-section-head">
            <h2>Recent projects</h2>
            {files.length > 0 && (
              <div className="hub-sort" role="group" aria-label="Sort and filter recent projects">
                {files.length > 1 && (
                  <>
                    <span className="muted small">Sort</span>
                    {(['recent', 'name'] as const).map((s) => (
                      <Button key={s} selected={sort === s} data-hub-sort={s} onClick={() => setSort(s)}>
                        {SORT_LABEL[s]}
                      </Button>
                    ))}
                  </>
                )}
                <Button
                  ref={typeFilterBtn}
                  selected={typeFilterActive || typeMenuOpen}
                  data-hub="recent-type-filter"
                  aria-haspopup="menu"
                  aria-expanded={typeMenuOpen}
                  title="Filter recent projects by type"
                  onClick={() => setTypeMenuOpen((v) => !v)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && !typeMenuOpen) {
                      e.preventDefault()
                      setTypeMenuOpen(true)
                    }
                  }}
                >
                  {hubTypeFilterLabel(typeFilter)}
                </Button>
                <Button selected={onlyFavs} data-hub="favourites-filter" title="Show only favourites" onClick={() => setOnlyFavs((v) => !v)}>
                  ★ Favourites
                </Button>
              </div>
            )}
          </div>
          {files.length === 0 ? (
            <EmptyState model={RECENT_EMPTY} compact handlers={{ new: () => onCommand('file.new'), open: () => onCommand('file.open') }} />
          ) : typeFilterEmpty ? (
            <div className="hub-recent-type-empty" data-hub="recent-type-empty">
              <p className="muted">{recentTypeFilterEmptyTitle(typeFilter)} (Type filter on)</p>
              <Button kind="primary" data-hub="recent-type-show-all" onClick={() => setHubRecentTypeFilter(userName, clearRecentTypeFilter())}>
                Show all types
              </Button>
            </div>
          ) : (
            <ul className="hub-recent">
              {shown.map((f) => {
                const step = todayByFile.get(f)
                const health = step ? healthFromNextStep(step.kind, step.label) : undefined
                const folderHint = sharedNames.has(recentTitle(f)) ? parentFolderName(f) : undefined
                return (
                  <HubRecentCard
                    folderHint={folderHint}
                    key={f}
                    file={f}
                    recentMeta={recentMeta}
                    cover={covers[f]}
                    playUrl={playUrls[f]}
                    locked={locked.has(f)}
                    openFile={continueFile}
                    openProtected={openProtected}
                    openLocked={openLocked}
                    coversLoading={coversLoading}
                    homeHoverPref={homeHoverPreview}
                    quiet={quiet}
                    onOpen={onOpenRecent}
                    onReveal={onRevealRecent}
                    onRemoveFromHome={(file) => removeProjectFromHome(userName, file)}
                    onRename={onRenameRecent}
                    onAddPassword={onAddPassword}
                    onChangePassword={onChangePassword}
                    onRemovePassword={onRemovePassword}
                    onLockNow={onLockNow}
                    favourite={favs.includes(f)}
                    onToggleFavourite={() => toggleHubFavourite(userName, f)}
                    health={health}
                  />
                )
              })}
            </ul>
          )}
          {typeMenuOpen && (
            <Popup
              anchor={typeAnchor}
              items={typeMenuItems}
              ariaLabel="Filter by type"
              className="hub-type-filter-menu"
              onClose={(reason) => {
                // Keep open while toggling Video / Music / Music Video; All types closes itself.
                if (reason === 'select') return
                setTypeMenuOpen(false)
              }}
              insideRefs={typeFilterInside}
            />
          )}
        </section>
        <section className="hub-section" aria-label="Tools" style={place('tools')}>
          <h2>
            Tools{' '}
            <InfoTip topic="Tools">These work without a project. Pin favourites with the star to keep them first.</InfoTip>
          </h2>
          <div className="hub-tiles">
            {toolIds.map((id) => {
              const t = toolsById[id]
              if (!t) return null
              const pinned = toolPins.includes(id)
              return (
                <div key={t.id} className="hub-tile-wrap">
                  <button /* qa-ui-allow: Tools hub tile (layout surface) */
                    className={`hub-tile${pinned ? ' hub-tile-pinned' : ''}`}
                    data-hub={t.id}
                    title={t.hint}
                    onClick={() => onCommand(t.command)}
                  >
                    <span className="hub-tile-label">{t.label}</span>
                    <span className="muted small">{t.hint}</span>
                  </button>
                  <IconButton
                    className={`hub-tool-pin${pinned ? ' on' : ''}`}
                    data-hub="tool-pin"
                    data-tool={t.id}
                    selected={pinned}
                    label={pinned ? `Unpin ${t.label}` : `Pin ${t.label} to Home`}
                    onClick={() => toggleHubToolPin(userName, t.id)}
                  >
                    {pinned ? '★' : '☆'}
                  </IconButton>
                </div>
              )
            })}
          </div>
        </section>
        <section className="hub-section" aria-label="Bookmarks" style={place('bookmarks')} data-hub="bookmarks">
          <h2>Bookmarks</h2>
          {layout.bookmarks.filter((b) => !isBoxHidden(layout, `bm:${b.id}`)).length === 0 ? (
            <p className="muted small">Add bookmarks from Customize → Add → From bookmarks.</p>
          ) : (
            <div className="hub-tiles hub-bookmark-tiles">
              {layout.bookmarks
                .filter((b) => !isBoxHidden(layout, `bm:${b.id}`))
                .map((b: HomeBookmarkTile) =>
                  bmRename?.id === b.id ? (
                    <form
                      key={b.id}
                      className="hub-tile hub-bookmark-tile hub-bookmark-renaming"
                      data-hub="home-bookmark"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const value = bmRename.value
                        const fallback = bmRename.fallback
                        setBmRename(null)
                        void renameBrowserBookmark(b.id, value, fallback).then((r) => {
                          if (r.ok && value.trim() && value.trim() !== r.title) void renameHomeBookmarkTile(b.id, value)
                        })
                      }}
                    >
                      <HomeBookmarkFav tile={b} allowPreviews={allowBmPreviews} />
                      <input /* qa-ui-allow: inline Rename… on Home bookmark tile */
                        autoFocus
                        className="hub-bookmark-rename"
                        aria-label="Rename bookmark"
                        value={bmRename.value}
                        onChange={(e) => setBmRename({ ...bmRename, value: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault()
                            setBmRename(null)
                          }
                        }}
                        onBlur={() => {
                          const value = bmRename.value
                          const fallback = bmRename.fallback
                          setBmRename(null)
                          void renameBrowserBookmark(b.id, value, fallback)
                        }}
                      />
                    </form>
                  ) : (
                    <button /* qa-ui-allow: Home bookmark tile (layout surface) */
                      key={b.id}
                      className="hub-tile hub-bookmark-tile"
                      data-hub="home-bookmark"
                      title={b.url}
                      onClick={() => openBookmark(b.url)}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        setBmMenu({
                          x: e.clientX,
                          y: e.clientY,
                          items: [
                            { label: 'Open', onSelect: () => openBookmark(b.url) },
                            {
                              label: 'Rename…',
                              onSelect: () => setBmRename({ id: b.id, value: homeBookmarkLabel(b), fallback: b.title || b.url })
                            },
                            {
                              label: 'Change image…',
                              items: [
                                { label: 'From library', onSelect: () => void pickBookmarkCustomImage(b.id, 'library') },
                                { label: 'From computer', onSelect: () => void pickBookmarkCustomImage(b.id, 'computer') },
                                { label: 'Reset to site icon', onSelect: () => void resetBookmarkCustomImage(b.id) }
                              ]
                            },
                            {
                              label: 'Remove from Home',
                              onSelect: () => setHomeLayout(userName ?? null, removeBookmarkFromHome(layout, b.id))
                            }
                          ]
                        })
                      }}
                    >
                      <HomeBookmarkFav tile={b} allowPreviews={allowBmPreviews} />
                      <span className="hub-tile-label">{homeBookmarkLabel(b)}</span>
                      <span className="muted small">{b.url}</span>
                    </button>
                  )
                )}
            </div>
          )}
        </section>
        {!isBoxHidden(layout, 'today') && (
          <HubTodayCard
            order={homeTodayOrder(layout)}
            rows={todayRows}
            onOpen={(row) => {
              if (onOpenToday) onOpenToday(row)
              else onOpenRecent(row.file)
            }}
          />
        )}
      </div>
      <aside className="hub-side" aria-label="Home sidebar" data-hub="sidebar">
        {sideVisible.has('side:jobs') && (
          <section className="hub-side-card" aria-label="Jobs">
            <h2>Jobs</h2>
            {running + waiting > 0 ? (
              <ul className="hub-job-rows" data-hub="side-job-rows">
                {jobs
                  .filter((j) => j.status === 'running' || j.status === 'queued' || j.status === 'paused')
                  .slice(0, 3)
                  .map((j, i) => (
                    <li key={i} data-hub="side-job-row">
                      <span className="hub-job-name">{j.title ?? 'Job'}</span>
                      <span className="muted small">{j.status === 'running' && j.percent != null ? `${j.percent}%` : j.status}</span>
                      {j.status === 'running' && j.percent != null && (
                        <div
                          className="progress hub-job-bar"
                          role="progressbar"
                          aria-label={`${j.title ?? 'Job'} progress`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={j.percent}
                        >
                          <div style={{ width: `${j.percent}%` }} />
                        </div>
                      )}
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="muted small">No background jobs</p>
            )}
            <Button data-hub="side-jobs" title="Go to the Jobs workspace" onClick={() => onCommand('workspace.jobs')}>
              Open Jobs
            </Button>
          </section>
        )}
        {sideVisible.has('side:whatsnew') && (
          <section className="hub-side-card" aria-label="What's new">
            <h2>What's new</h2>
            <p className="muted small">See this version and check for updates.</p>
            <Button data-hub="side-whatsnew" title="About this version" onClick={() => onCommand('help.about')}>
              About this version
            </Button>
          </section>
        )}
        {sideVisible.has('side:library') && (
          <section className="hub-side-card" aria-label="Library">
            <h2>Library</h2>
            <p className="muted small">Your imported media and assets.</p>
            <Button data-hub="side-library" title="Open the Library workspace" onClick={() => onCommand('workspace.library')}>
              Open Library
            </Button>
          </section>
        )}
        {sideVisible.has('side:storage') && <HubStorageCard onCommand={onCommand} />}
        <span className="hub-watermark" aria-hidden>
          MONTAGE MIRAGE
        </span>
      </aside>
      {bmMenu && <ContextMenu x={bmMenu.x} y={bmMenu.y} items={bmMenu.items} onClose={() => setBmMenu(null)} />}
    </main>
  )
}
