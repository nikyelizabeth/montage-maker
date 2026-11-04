import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { JobSummary } from '../../../shared/jobs'
import type { EditorMode, Project } from '../../../shared/types'
import { Menu, type MenuItem } from './Menu'
import { useWindowChrome } from '../store/windowChrome'
import { ToolbarEstimate } from './ToolbarEstimate'
import { SplitToolbarEstimate } from './SplitToolbarEstimate'

export type View = 'montage' | 'library' | 'convert' | 'split' | 'jobs' | 'browser'

const VIEW_LABELS: Record<View, { label: string; title: string }> = {
  montage: { label: 'Montage', title: 'Build a montage' },
  library: { label: 'Library', title: 'Media kept for reuse in any project: folders, collections, favourites and finished exports' },
  convert: { label: 'Convert', title: 'Convert files to MP4 and other formats' },
  split: { label: 'Split / Trim', title: 'Cut a video or sound file into parts, or save From/To extracts' },
  jobs: { label: 'Jobs', title: 'Queued, running and finished jobs' },
  browser: { label: 'Browser', title: 'Browse the web in an isolated window that cannot reach your projects or media' }
}
export type SaveStatus = 'saved' | 'unsaved' | 'saving'

interface Props {
  view: View
  onView: (v: View) => void
  mode: EditorMode
  onMode: (m: EditorMode) => void
  tutorialOpen: boolean
  onTutorial: () => void
  /** Assistant button: shown only when the profile may use the assistant (AI plan L3). */
  assistantShown?: boolean
  assistantOpen?: boolean
  onAssistant?: () => void
  jobs: JobSummary[]
  projectName: string
  filePath: string | null
  renameTitle: string
  canRename: boolean
  /** Bumped to open the name for editing (Project ▾ → Rename…). */
  renameAsk: number
  /** Null when renamed; otherwise why not, with a free name to offer. */
  onRename: (name: string) => Promise<{ error: string; suggestion?: string } | null>
  status: SaveStatus
  undoLabel: string | null
  redoLabel: string | null
  onUndo: () => void
  onRedo: () => void
  projectItems: MenuItem[]
  settingsItems: MenuItem[]
  /** Workspace commands (expand all...), Montage only. */
  viewItems: MenuItem[]
  onExport: () => void
  /** The toolbar estimate was clicked: open the export dialog at the estimate details. */
  onEstimate: () => void
  project: Project
  mixerOpen: boolean
  onMixer: () => void
  exportDisabled: boolean
  exportTitle: string
  lockTitle: string
  onLock: () => void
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

/** Groups that move into the "More" menu when the window is narrow, first to go first ("estimate" shortens instead, before Settings goes). */
const HIDE_ORDER = ['view', 'lock', 'estimate', 'settings', 'undo', 'status', 'tutorial', 'mixer', 'brand'] as const
type Collapsible = (typeof HIDE_ORDER)[number]
const GAP = 8
const MORE_WIDTH = 44

export function TopBar(p: Props): React.JSX.Element {
  const bar = useRef<HTMLElement>(null)
  const chrome = useWindowChrome()
  const widths = useRef<Partial<Record<Collapsible, number>>>({})
  const [hidden, setHidden] = useState<Set<Collapsible>>(new Set())
  const active = p.jobs.filter((j) => ACTIVE.has(j.status)).length
  const montage = p.view === 'montage'
  const hasEstimate = montage || p.view === 'split'

  const fit = useCallback(() => {
    const el = bar.current
    if (!el) return
    for (const n of el.querySelectorAll<HTMLElement>('[data-ov]')) widths.current[n.dataset.ov as Collapsible] = n.offsetWidth
    let fixed = 0
    let count = 0
    for (const n of el.querySelectorAll<HTMLElement>('[data-fixed]')) {
      fixed += n.offsetWidth
      count++
    }
    const style = getComputedStyle(el)
    const avail = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const present = HIDE_ORDER.filter((k) => (k === 'view' || k === 'mixer' ? montage : k === 'estimate' ? hasEstimate : true))
    let need = fixed + present.reduce((n, k) => n + (widths.current[k] ?? 0) + GAP, 0) + count * GAP
    const next = new Set<Collapsible>()
    for (const k of present) {
      if (need + (next.size ? MORE_WIDTH : 0) <= avail) break
      next.add(k)
      need -= (widths.current[k] ?? 0) + GAP
    }
    setHidden((prev) => (prev.size === next.size && [...next].every((k) => prev.has(k)) ? prev : next))
  }, [montage, hasEstimate])

  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [fit])
  // Widths change with labels (job count, status, mode), so measure after every render.
  useLayoutEffect(fit)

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
  // While the name is being edited it stays in the bar even when the window is narrow.
  const show = (k: Collapsible): boolean => !hidden.has(k) || (k === 'status' && editing)

  const more: MenuItem[] = []
  if (hidden.has('status')) more.push({ label: `${p.projectName} · ${statusText}`, title: p.renameTitle, disabled: !p.canRename, onSelect: () => setEditing(true) })
  if (hidden.has('undo')) {
    more.push({ label: p.undoLabel ? `Undo ${p.undoLabel}` : 'Undo', shortcut: 'Ctrl+Z', disabled: !p.undoLabel, onSelect: p.onUndo })
    more.push({ label: p.redoLabel ? `Redo ${p.redoLabel}` : 'Redo', shortcut: 'Ctrl+Y', disabled: !p.redoLabel, onSelect: p.onRedo })
  }
  if (hidden.has('view') && montage) more.push({ label: 'View', items: p.viewItems })
  if (hidden.has('settings')) more.push({ label: 'Settings', items: p.settingsItems })
  if (hidden.has('lock')) more.push({ label: 'Lock', shortcut: 'Ctrl+L', title: p.lockTitle, onSelect: p.onLock })
  if (hidden.has('mixer') && montage) more.push({ label: 'Mixer', title: 'Levels, mute and solo, EQ, loudness and listening volume', onSelect: p.onMixer })
  if (hidden.has('tutorial')) more.push({ label: 'Tutorial', shortcut: 'F1', onSelect: p.onTutorial })

  return (
    <header
      className="topbar"
      ref={bar}
      onKeyDown={(e) => {
        if (e.key !== 'F2' || e.ctrlKey || e.altKey || e.shiftKey || editing || !p.canRename) return
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
        e.preventDefault()
        setEditing(true)
      }}
    >
      {show('brand') && (
        <div className="brand" data-ov="brand">
          Montage Maker
          {chrome?.channel === 'dev' && (
            <span className="dev-badge" title="Development build">
              DEV
            </span>
          )}
        </div>
      )}
      <span data-fixed>
        <Menu label="Project ▾" title="New, open and save projects" items={p.projectItems} />
      </span>
      <nav className="view-tabs" aria-label="Workspace" data-fixed>
        {(['montage', 'library', 'convert', 'split', 'jobs', 'browser'] as View[]).map((v) => (
          <button
            key={v}
            className={p.view === v ? 'active' : ''}
            aria-current={p.view === v ? 'page' : undefined}
            title={VIEW_LABELS[v].title}
            onClick={() => p.onView(v)}
          >
            {VIEW_LABELS[v].label}
            {v === 'jobs' && active > 0 && (
              <span className="jobs-badge" title={`${active} unfinished job${active === 1 ? '' : 's'}, ${Math.round(jobsProgress(p.jobs) * 100)}% done`}>
                <Ring value={jobsProgress(p.jobs)} />
                {active}
              </span>
            )}
          </button>
        ))}
      </nav>
      {montage && (
        <div
          className="mode-switch"
          role="radiogroup"
          aria-label="Editor mode"
          data-fixed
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
      {montage && show('view') && (
        <span data-ov="view">
          <Menu label="View ▾" title="Expand, collapse and reset the workspace" items={p.viewItems} />
        </span>
      )}

      <div className="topbar-spacer" />

      {show('status') && (
        <div className={`save-status ${p.status}`} data-ov="status" title={editing ? undefined : p.filePath ?? 'Not saved to a file yet'}>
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
          <span className="status-text">{statusText}</span>
        </div>
      )}
      {show('undo') && (
        <div className="undo-redo" data-ov="undo">
          <button
            className="icon-btn"
            aria-label={p.undoLabel ? `Undo ${p.undoLabel}` : 'Undo'}
            title={p.undoLabel ? `Undo ${p.undoLabel} (Ctrl+Z)` : 'Nothing to undo'}
            disabled={!p.undoLabel}
            onClick={p.onUndo}
          >
            ↶
          </button>
          <button
            className="icon-btn"
            aria-label={p.redoLabel ? `Redo ${p.redoLabel}` : 'Redo'}
            title={p.redoLabel ? `Redo ${p.redoLabel} (Ctrl+Y)` : 'Nothing to redo'}
            disabled={!p.redoLabel}
            onClick={p.onRedo}
          >
            ↷
          </button>
        </div>
      )}
      {montage && show('mixer') && (
        <button
          className={`mixer-btn${p.mixerOpen ? ' active' : ''}`}
          data-ov="mixer"
          aria-pressed={p.mixerOpen}
          title="Levels, mute and solo, EQ, loudness and listening volume (playback keeps going)"
          onClick={p.onMixer}
        >
          Mixer
        </button>
      )}
      {montage && (
        <span {...(show('estimate') ? { 'data-ov': 'estimate' } : { 'data-fixed': true })}>
          <ToolbarEstimate project={p.project} verb="export" short={!show('estimate')} onOpen={p.onEstimate} />
        </span>
      )}
      {p.view === 'split' && (
        <span {...(show('estimate') ? { 'data-ov': 'estimate' } : { 'data-fixed': true })}>
          <SplitToolbarEstimate short={!show('estimate')} />
        </span>
      )}
      {montage && (
        <button className="export-btn" data-fixed disabled={p.exportDisabled} title={p.exportTitle} onClick={p.onExport}>
          Export
        </button>
      )}
      {show('tutorial') && (
        <button
          className={`tutorial-btn${p.tutorialOpen ? ' active' : ''}`}
          data-ov="tutorial"
          aria-pressed={p.tutorialOpen}
          aria-keyshortcuts="F1"
          title="Topics for every part of the app, a tour of this page and a demo project (F1). Nothing you're doing is interrupted."
          onClick={p.onTutorial}
        >
          <span aria-hidden>?</span> Tutorial
        </button>
      )}
      {p.assistantShown && (
        <button className={`tutorial-btn${p.assistantOpen ? ' active' : ''}`} data-testid="assistant-btn" data-fixed aria-pressed={!!p.assistantOpen} title="Ask the assistant about your project or the app" onClick={p.onAssistant}>
          Assistant
        </button>
      )}
      {show('settings') && (
        <span data-ov="settings">
          <Menu label="Settings ▾" title="Performance, security, storage and preferences" items={p.settingsItems} align="right" />
        </span>
      )}
      {show('lock') && (
        <button className="lock-btn" data-ov="lock" title={p.lockTitle} onClick={p.onLock}>
          🔒 Lock
        </button>
      )}
      {hidden.size > 0 && <Menu label="⋯" ariaLabel="More" title="More" className="more-btn" items={more} align="right" />}
      {chrome?.fullscreen && (
        <button className="exit-fullscreen" data-fixed title="Leave fullscreen (F11)" onClick={() => void window.api.window.toggleFullscreen()}>
          Exit fullscreen
        </button>
      )}
    </header>
  )
}
