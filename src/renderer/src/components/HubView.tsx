import { useEffect, useState } from 'react'
import { commandById } from '../../../shared/commands'
import { RECENT_EMPTY } from '../../../shared/emptyStates'
import { EmptyState } from './EmptyState'
import { Icon } from './icons'
import { Button, Checkbox } from '../ui'
import type { RecentMeta } from '../../../shared/recentMeta'
import { FLAGS, hubTiles, type HubTile } from '../../../shared/startup'
import { STUDIO_ACCENT, type WorkspaceMode } from '../../../shared/workspaceMode'
import { greetingFor } from '../../../shared/homeGreeting'
import { favouritesFirst } from '../../../shared/hubFavourites'
import { HOME_PRESETS, HOME_SECTION_LABEL, moveSection, repairHomeLayout, toggleSectionHidden, type HomeLayout, type HomePresetId, type HomeSectionId } from '../../../shared/homeLayout'
import { setHomeLayout, useHomeLayout } from '../store/homeLayout'
import { setHomeCustomizing, useHomeCustomizing } from '../store/homeCustomize'
import { toggleHubFavourite, useHubFavourites } from '../store/hubFavourites'
import {
  addProjectToHome,
  removeProjectFromHome,
  restoreProjectToHome,
  useHomeHidden,
  useHomeLibraryCandidates,
  useHomeProjectFiles
} from '../store/homeProjects'
import { HubRecentCard, RecentThumb } from './HubRecentCard'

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
  onOpenRecent: (file: string) => void
  /** Shows the project file in Explorer. */
  onRevealRecent: (file: string) => void
  /** Opens a project file from disk and pins it to Home (existing import/open path). */
  onAddFromComputer?: () => void
  /** A project is open in the workspace: offers Continue. */
  continueName: string | null
  /** Saved cover of the open project, when it has one. */
  continueCover?: string | null
  onContinue: () => void
  /** The profile's display name for the greeting (null: greeting without a name). */
  userName?: string | null
  /** The real job list (only the status is read): drives the "jobs running" strip. */
  jobs?: readonly { status: string; title?: string; percent?: number | null }[]
  /** Cover pictures are still being read: cards without a cover show a skeleton instead of the blank tile. */
  coversLoading?: boolean
  /** Preferences → Home hover play (unset: on). */
  homeHoverPreview?: 'on' | 'off'
  /** QUIET soak: never autoplay Home previews. */
  quiet?: boolean
}

type RecentSort = 'recent' | 'name' | 'type'
const SORT_LABEL: Record<RecentSort, string> = { recent: 'Recent', name: 'Name', type: 'Type' }

const baseName = (f: string): string => f.split(/[\\/]/).pop() ?? f
const extOf = (f: string): string => baseName(f).split('.').pop()?.toLowerCase() ?? ''
const stem = (f: string): string => baseName(f).replace(/\.montage\.json$/i, '').replace(/\.[^.]+$/, '')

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
const CREATE_ORDER = ['new-music', 'new-combined', 'new-video']

/** Customize mode: presets, move up/down and show/hide per section. Hidden sections stay reachable through menus and Ctrl K. */
function CustomizePanel({
  layout,
  onChange,
  onDone,
  libraryCandidates,
  hidden,
  onRestore,
  onAddFromComputer
}: {
  layout: HomeLayout
  onChange: (l: HomeLayout) => void
  onDone: () => void
  libraryCandidates: readonly string[]
  hidden: readonly string[]
  onRestore: (file: string) => void
  onAddFromComputer?: () => void
}): React.JSX.Element {
  const [addOpen, setAddOpen] = useState(false)
  const stem = (f: string): string => (f.split(/[\\/]/).pop() ?? f).replace(/\.montage\.json$/i, '').replace(/\.[^.]+$/, '')
  const hiddenSet = new Set(hidden)
  return (
    <section className="hub-customize" aria-label="Customize Home" data-hub="customize-panel" style={{ order: -1 }}>
      <div className="hub-section-head">
        <h2>Customize Home</h2>
        <Button data-hub="customize-done" onClick={onDone}>Done</Button>
      </div>
      <div className="hub-sort" role="group" aria-label="Presets">
        <span className="muted small">Preset</span>
        {(Object.keys(HOME_PRESETS) as HomePresetId[]).map((p) => (
          <Button key={p} data-hub-preset={p} onClick={() => onChange(repairHomeLayout(HOME_PRESETS[p].layout))}>{HOME_PRESETS[p].label}</Button>
        ))}
      </div>
      <ul className="hub-customize-list">
        {layout.order.map((id, i) => (
          <li key={id}>
            <Checkbox label={HOME_SECTION_LABEL[id]} testId={`hub-show-${id}`} checked={!layout.hidden.includes(id)} onChange={() => onChange(toggleSectionHidden(layout, id))} />
            <Button disabled={i === 0} title={`Move ${HOME_SECTION_LABEL[id]} up`} onClick={() => onChange(moveSection(layout, id, -1))}>↑</Button>
            <Button disabled={i === layout.order.length - 1} title={`Move ${HOME_SECTION_LABEL[id]} down`} onClick={() => onChange(moveSection(layout, id, 1))}>↓</Button>
          </li>
        ))}
      </ul>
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
                          {stem(f)}
                          {hiddenSet.has(f) ? ' (restore)' : ''}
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

/** Home / Project Hub: new and recent projects and the tools that need no project. Light: no media, no thumbnails but saved covers. */
export function HubView({
  onCommand,
  recent,
  recentMeta,
  covers,
  playUrls = {},
  lockedFiles,
  onOpenRecent,
  onRevealRecent,
  onAddFromComputer,
  continueName,
  continueCover = null,
  onContinue,
  userName,
  jobs = [],
  coversLoading = false,
  homeHoverPreview,
  quiet = false
}: Props): React.JSX.Element {
  const now = useNow()
  const running = jobs.filter((j) => j.status === 'running').length
  const waiting = jobs.filter((j) => j.status === 'queued' || j.status === 'paused').length
  const [sort, setSort] = useState<RecentSort>('recent')
  // A tile whose command is not in the registry yet is not shown (no inert buttons).
  const tiles = hubTiles(FLAGS).filter((t) => commandById(t.command))
  const byId = (id: string): HubTile | undefined => tiles.find((t) => t.id === id)
  const create = CREATE_ORDER.map(byId).filter((t): t is HubTile => !!t)
  const open = byId('open')
  const tools = tiles.filter((t) => t.group === 'tools')
  const files = useHomeProjectFiles(userName, recent, 8)
  const hidden = useHomeHidden(userName)
  const libraryCandidates = useHomeLibraryCandidates(userName, recent)
  const favs = useHubFavourites(userName)
  const [onlyFavs, setOnlyFavs] = useState(false)
  const locked = lockedFiles instanceof Set ? lockedFiles : new Set(lockedFiles ?? [])
  const sorted = sort === 'name' ? [...files].sort((a, b) => stem(a).localeCompare(stem(b))) : sort === 'type' ? [...files].sort((a, b) => extOf(a).localeCompare(extOf(b)) || stem(a).localeCompare(stem(b))) : [...files]
  const ordered = favouritesFirst(sorted, favs)
  const shown = onlyFavs ? ordered.filter((f) => favs.includes(f)) : ordered
  const layout = useHomeLayout(userName)
  const customizing = useHomeCustomizing()
  const place = (id: HomeSectionId): React.CSSProperties => ({ order: layout.order.indexOf(id), display: layout.hidden.includes(id) ? 'none' : undefined })
  const greeting = greetingFor(now.getHours())
  const date = now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()
  const clock = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
  return (
    <main className="hub-view" aria-label="Home" data-daypart={daypartFor(now.getHours())}>
      <div className="hub-main">
      <header className="hub-head">
        <div>
          <h1 className="hub-title">{userName ? `${greeting}, ${userName}` : greeting}</h1>
          <p className="muted hub-sub">Pick up where you left off, or start something new.</p>
        </div>
        <div className="hub-head-right">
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
          onChange={(l) => setHomeLayout(userName, l)}
          onDone={() => setHomeCustomizing(false)}
          libraryCandidates={libraryCandidates}
          hidden={hidden}
          onRestore={(f) => {
            restoreProjectToHome(userName, f)
            addProjectToHome(userName, f)
          }}
          onAddFromComputer={onAddFromComputer}
        />
      )}
      {continueName !== null && (
        <section className="hub-continue-card" aria-label="Continue where you left off" style={place('continue')}>
          {continueCover ? <img className="hub-continue-cover" src={continueCover} alt="" /> : <span className="hub-continue-cover hub-continue-strip" aria-hidden />}
          <div className="hub-continue-body">
            <span className="hub-kicker">Continue where you left off</span>
            <strong className="hub-continue-name">{continueName}</strong>
            <span className="muted small">The project that is open in the workspace</span>
            <div className="hub-continue-sections" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} />)}
            </div>
            <div className="hub-continue-actions">
              <Button kind="primary" data-hub="continue" title="Go back to the project that is open" onClick={onContinue}>
                Resume
              </Button>
            </div>
          </div>
        </section>
      )}
      <section className="hub-section" aria-label="Create" style={place('create')}>
        <h2>Create</h2>
        <div className="hub-create">
          {create.map((t) => {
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
                <span className="hub-create-icon"><Icon name={mode} size={20} /></span>
                <span className="hub-tile-label">{info.label}</span>
                <span className="muted small">{info.hint}</span>
              </button>
            )
          })}
          {open && (
            <button className="hub-create-card hub-create-open" data-hub={open.id} title={open.hint} onClick={() => onCommand(open.command)}>
              <span className="hub-tile-label">Open project…</span>
              <span className="muted small">A saved project</span>
            </button>
          )}
        </div>
      </section>
      <section className="hub-section" aria-label="Recent projects" style={place('recent')}>
        <div className="hub-section-head">
          <h2>Recent projects</h2>
          {files.length > 1 && (
            <div className="hub-sort" role="group" aria-label="Sort recent projects">
              <span className="muted small">Sort</span>
              {(['recent', 'name', 'type'] as const).map((s) => (
                <Button key={s} selected={sort === s} data-hub-sort={s} onClick={() => setSort(s)}>
                  {SORT_LABEL[s]}
                </Button>
              ))}
              <Button selected={onlyFavs} data-hub="favourites-filter" title="Show only favourites" onClick={() => setOnlyFavs((v) => !v)}>
                ★ Favourites
              </Button>
            </div>
          )}
        </div>
        {files.length === 0 ? (
          <EmptyState model={RECENT_EMPTY} compact handlers={{ new: () => onCommand('file.new'), open: () => onCommand('file.open') }} />
        ) : (
          <ul className="hub-recent">
            {shown.map((f) => (
              <HubRecentCard
                key={f}
                file={f}
                recentMeta={recentMeta}
                cover={covers[f]}
                playUrl={playUrls[f]}
                locked={locked.has(f)}
                coversLoading={coversLoading}
                homeHoverPref={homeHoverPreview}
                quiet={quiet}
                onOpen={onOpenRecent}
                onReveal={onRevealRecent}
                onRemoveFromHome={(file) => removeProjectFromHome(userName, file)}
                favourite={favs.includes(f)}
                onToggleFavourite={() => toggleHubFavourite(userName, f)}
              />
            ))}
          </ul>
        )}
      </section>
      <section className="hub-section" aria-label="Tools" style={place('tools')}>
        <h2>Tools</h2>
        <p className="muted small">These work without a project.</p>
        <div className="hub-tiles">
          {tools.map((t) => (
            <button key={t.id} className="hub-tile" data-hub={t.id} title={t.hint} onClick={() => onCommand(t.command)}>
              <span className="hub-tile-label">{t.label}</span>
              <span className="muted small">{t.hint}</span>
            </button>
          ))}
        </div>
      </section>
      </div>
      <aside className="hub-side" aria-label="Home sidebar" data-hub="sidebar">
        <section className="hub-side-card" aria-label="Jobs">
          <h2>Jobs</h2>
          {running + waiting > 0 ? (
            <ul className="hub-job-rows" data-hub="side-job-rows">
              {jobs.filter((j) => j.status === 'running' || j.status === 'queued' || j.status === 'paused').slice(0, 3).map((j, i) => (
                <li key={i} data-hub="side-job-row">
                  <span className="hub-job-name">{j.title ?? 'Job'}</span>
                  <span className="muted small">{j.status === 'running' && j.percent != null ? `${j.percent}%` : j.status}</span>
                  {j.status === 'running' && j.percent != null && (
                    <div className="progress hub-job-bar" role="progressbar" aria-label={`${j.title ?? 'Job'} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={j.percent}>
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
        <section className="hub-side-card" aria-label="What's new">
          <h2>What's new</h2>
          <p className="muted small">See this version and check for updates.</p>
          <Button data-hub="side-whatsnew" title="About this version" onClick={() => onCommand('help.about')}>
            About this version
          </Button>
        </section>
        <section className="hub-side-card" aria-label="Library">
          <h2>Library</h2>
          <p className="muted small">Your imported media and assets.</p>
          <Button data-hub="side-library" title="Open the Library workspace" onClick={() => onCommand('workspace.library')}>
            Open Library
          </Button>
        </section>
        <span className="hub-watermark" aria-hidden>MONTAGE MIRAGE</span>
      </aside>
    </main>
  )
}
