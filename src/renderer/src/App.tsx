import { castDraft } from 'immer'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { assignItems } from '../../shared/assign'
import { sceneTimeline } from '../../shared/montage/generate'
import { shuffle } from '../../shared/timeline'
import type {
  AppSettings,
  AssignMode,
  AudioTrack,
  MediaItem,
  OpenedProject,
  PanelConfig,
  RelinkMatch,
  RenderSettings,
  ScanProgress,
  SecurityState
} from '../../shared/types'
import * as store from './store/project'
import { classifyPath } from '../../shared/filter'
import type { JobSummary } from '../../shared/jobs'
import { ConvertView } from './components/ConvertView'
import { JobsPanel } from './components/JobsPanel'
import { RelinkDialog } from './components/RelinkDialog'
import { LockScreen } from './components/LockScreen'
import { SecurityDialog } from './components/SecurityDialog'
import { PerformanceDialog } from './components/PerformanceDialog'
import { AssignDialog } from './components/AssignDialog'
import { AudioPanel } from './components/AudioPanel'
import { MediaLibrary } from './components/MediaLibrary'
import { PanelsPanel } from './components/PanelsPanel'
import { RenderDialog } from './components/RenderDialog'
import { SettingsPanel } from './components/SettingsPanel'
import { Summary } from './components/Summary'
import { TimelineView } from './components/TimelineView'

/** Undo labels for settings changes. */
const SETTING_LABELS: Record<string, string> = {
  photoDuration: 'photo length',
  gifUseNatural: 'GIF length',
  gifDuration: 'GIF length',
  gifMinDuration: 'GIF minimum length',
  videoUseNatural: 'video length',
  videoDuration: 'video length',
  layout: 'layout',
  panelTiming: 'panel timing',
  unevenMode: 'uneven panels',
  videoEnd: 'video end',
  lengthMode: 'video length mode',
  loopAudio: 'music loop',
  audioFadeOut: 'music fade-out',
  filterMode: 'filter',
  alternateFilters: 'alternating filters',
  resolution: 'resolution',
  fps: 'frame rate',
  fitMode: 'framing',
  shuffleEachRender: 'batch shuffle',
  batchCount: 'number of videos',
  quality: 'quality'
}

interface AssignRequest {
  ids: string[]
  title: string
}

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const doc = store.useProjectState()
  const project = doc.project
  const { media, audio, panels } = project
  const [selectedPanel, setSelectedPanel] = useState(0)
  const [assign, setAssign] = useState<AssignRequest | null>(null)
  const [scan, setScan] = useState<ScanProgress | null>(null)
  const scanRef = useRef<{ id: number; newIds: string[] }>({ id: 0, newIds: [] })
  const [relinkMatches, setRelinkMatches] = useState<RelinkMatch[] | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [rendering, setRendering] = useState(false)
  const [view, setView] = useState<'montage' | 'convert' | 'jobs'>('montage')
  const [jobs, setJobs] = useState<JobSummary[]>([])
  const [security, setSecurity] = useState<SecurityState | null>(null)
  const [showSecurity, setShowSecurity] = useState(false)
  const [showPerf, setShowPerf] = useState(false)
  const [sessionLoaded, setSessionLoaded] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)
  const sessionTimer = useRef<number | undefined>(undefined)
  const projectLoaded = useRef(false)
  const layoutRef = useRef(1)
  const settingsRef = useRef<AppSettings | null>(null)
  settingsRef.current = settings

  useEffect(() => {
    window.api.security.get().then(setSecurity)
    return window.api.security.onChanged(setSecurity)
  }, [])

  const unlocked = !!security && (security.mode === 'off' || (!security.locked && !security.needsNewSecret))

  /** Flags library items whose files are gone (checked in batches in the main process). */
  const checkMissing = useCallback(async (m: MediaItem[], a: AudioTrack[]) => {
    const missing = new Set(await window.api.findMissing([...m.map((x) => x.path), ...a.map((x) => x.path)]))
    const mark = <T extends { path: string; missing?: boolean }>(list: T[]): T[] => {
      let changed = false
      const next = list.map((x) => {
        const gone = missing.has(x.path)
        if (!!x.missing === gone) return x
        changed = true
        return { ...x, missing: gone || undefined }
      })
      return changed ? next : list
    }
    store.edit(
      'Check for missing files',
      (d) => {
        d.media = castDraft(mark(store.getState().project.media))
        d.audio = castDraft(mark(store.getState().project.audio))
      },
      { record: false, silent: true }
    )
    if (missing.size) setNotice(`${missing.size.toLocaleString()} files are missing. Use “Relink missing…” to find them.`)
  }, [])

  // Settings and the saved library can only be read once the app is unlocked (they may be encrypted).
  useEffect(() => {
    if (!unlocked) return
    if (!settings) {
      void window.api.getSettings().then((s) => s && setSettings(s))
      return
    }
    if (!sessionLoaded) {
      setSessionLoaded(true)
      void window.api.getSession().then((s) => {
        if (projectLoaded.current) return
        if (s) {
          store.load(s.project, s.filePath, s.dirty)
          void checkMissing(s.project.media, s.project.audio)
        } else store.load(store.emptyProject(settings.render), null)
      })
    }
  }, [unlocked, settings, sessionLoaded, checkMissing])

  useEffect(() => {
    if (!unlocked) return
    void window.api.jobs.list().then(setJobs)
    return window.api.jobs.onChanged(setJobs)
  }, [unlocked])

  useEffect(() => {
    if (!doc.ready || !unlocked) return
    window.clearTimeout(sessionTimer.current)
    sessionTimer.current = window.setTimeout(() => {
      const s = store.getState()
      window.api.setSession({ version: 3, project: s.project, filePath: s.filePath, dirty: s.dirty }).catch(() => {})
    }, 1000)
    return () => window.clearTimeout(sessionTimer.current)
  }, [doc.revision, doc.ready, unlocked])

  // The project's render settings become the defaults for the next new project.
  useEffect(() => {
    const s = settingsRef.current
    if (!doc.ready || !s || s.render === project.render) return
    setSettings({ ...s, render: project.render })
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => window.api.setSettings({ ...s, render: project.render }).catch(() => {}), 400)
  }, [project.render, doc.ready])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      // Text fields keep their own undo.
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) store.undo()
      else if (k === 'y' || (k === 'z' && e.shiftKey)) store.redo()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    let last = 0
    const ping = (): void => {
      const now = Date.now()
      if (now - last < 5000) return
      last = now
      void window.api.security.activity()
    }
    const events = ['mousemove', 'mousedown', 'keydown', 'wheel'] as const
    events.forEach((e) => window.addEventListener(e, ping, { passive: true }))
    return () => events.forEach((e) => window.removeEventListener(e, ping))
  }, [])

  const lockNow = useCallback(() => {
    if (security?.mode === 'off') setShowSecurity(true)
    else void window.api.security.lock()
  }, [security?.mode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey && e.key.toLowerCase() === 'l' && !security?.locked) {
        e.preventDefault()
        lockNow()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lockNow, security?.locked])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(t)
  }, [notice])

  const layout = project.render.layout
  layoutRef.current = layout
  useEffect(() => {
    setSelectedPanel((i) => Math.min(i, layout - 1))
  }, [layout])

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => window.api.setSettings(next).catch(() => {}), 400)
  }, [])

  const updateRender = useCallback((patch: Partial<RenderSettings>) => {
    const keys = Object.keys(patch)
    store.edit(`Change ${keys.length === 1 ? (SETTING_LABELS[keys[0]] ?? keys[0]) : 'settings'}`, (d) => Object.assign(d.render, patch), {
      coalesce: `render:${keys.join(',')}`
    })
  }, [])

  const loadProject = useCallback(
    ({ project: p, filePath }: OpenedProject) => {
      projectLoaded.current = true
      store.load(p, filePath)
      void checkMissing(p.media, p.audio)
    },
    [checkMissing]
  )

  useEffect(() => window.api.onProjectLoaded(loadProject), [loadProject])

  const updatePanel = useCallback((i: number, patch: Partial<PanelConfig>) => {
    store.edit(`Change panel ${i + 1}`, (d) => Object.assign(d.panels[i], patch), { coalesce: `panel:${i}:${Object.keys(patch).join(',')}` })
  }, [])

  const setMedia = useCallback((label: string, fn: (list: MediaItem[]) => MediaItem[], opts?: store.EditOptions) => {
    const next = fn(store.getState().project.media)
    store.edit(label, (d) => void (d.media = castDraft(next)), opts)
  }, [])
  const setAudio = useCallback((label: string, next: AudioTrack[]) => {
    store.edit(label, (d) => void (d.audio = castDraft(next)))
  }, [])

  // Scan results arrive in pages; each page is appended in one state update.
  useEffect(() => {
    const offPage = window.api.onScanPage((p) => {
      if (p.scanId !== scanRef.current.id) return
      if (p.media.length) scanRef.current.newIds.push(...p.media.map((m) => m.id))
      if (p.media.length || p.audio.length) {
        // All pages of one scan are one undo step.
        store.edit(
          'Add files',
          (d) => {
            if (p.media.length) d.media = castDraft(store.getState().project.media.concat(p.media))
            if (p.audio.length) d.audio = castDraft(store.getState().project.audio.concat(p.audio))
          },
          { coalesce: `scan:${p.scanId}`, sticky: true }
        )
      }
    })
    const offProgress = window.api.onScanProgress((p) => p.scanId === scanRef.current.id && setScan(p))
    const offDone = window.api.onScanDone((s) => {
      if (s.scanId !== scanRef.current.id) return
      const ids = scanRef.current.newIds
      scanRef.current = { id: 0, newIds: [] }
      setScan(null)
      const parts = [`${s.cancelled ? 'Stopped. ' : ''}Added ${s.added.toLocaleString()} media and ${s.audio.toLocaleString()} audio files`]
      if (s.skippedCount) parts.push(`skipped ${s.skippedCount.toLocaleString()} unsupported or unreadable`)
      setNotice(parts.join(', '))
      if (layoutRef.current > 1 && ids.length > 0) {
        setAssign({ ids, title: `Add ${ids.length.toLocaleString()} new items to panels` })
      }
    })
    return () => {
      offPage()
      offProgress()
      offDone()
    }
  }, [])

  const importPaths = useCallback(async (paths: string[], recursive = true) => {
    if (paths.length === 0) return
    if (scanRef.current.id) await window.api.cancelScan(scanRef.current.id)
    scanRef.current = { id: -1, newIds: [] }
    const id = await window.api.startScan(paths, recursive)
    scanRef.current = { id, newIds: [] }
    setScan({ scanId: id, found: 0, probed: 0, cached: 0, added: 0, skipped: 0, failed: 0, done: false, elapsed: 0 })
  }, [])

  const startRelink = useCallback(async (ids: string[]) => {
    const wanted = new Set(ids)
    const items = [...media, ...audio].filter((m) => wanted.has(m.id) || (m.missing && !ids.length))
    const matches = await window.api.relink(items.map((m) => ({ id: m.id, path: m.path, size: m.size })))
    if (matches) setRelinkMatches(matches)
  }, [media, audio])

  const applyRelink = (matches: RelinkMatch[]): void => {
    const to = new Map(matches.filter((m) => m.to).map((m) => [m.id, m.to!]))
    const fix = <T extends { id: string; path: string; name: string; missing?: boolean }>(list: T[]): T[] =>
      list.map((x) => {
        const p = to.get(x.id)
        return p ? { ...x, path: p, name: p.split(/[\\/]/).pop()!, missing: undefined } : x
      })
    const cur = store.getState().project
    store.edit('Relink files', (d) => {
      d.media = castDraft(fix(cur.media))
      d.audio = castDraft(fix(cur.audio))
    })
    setRelinkMatches(null)
    setNotice(`Relinked ${to.size.toLocaleString()} files.`)
  }

  const addJobOutputs = useCallback(
    async (id: string) => {
      const outs = await window.api.jobs.outputs(id)
      if (!outs.length) return
      const known = new Set(media.map((m) => m.path.toLowerCase()))
      const fresh = outs.map((o) => o.out).filter((p) => !known.has(p.toLowerCase()))
      if (!fresh.length) return setNotice('Those files are already in the library.')
      await importPaths(fresh, false)
    },
    [media, importPaths]
  )

  /** Points library items at their converted copies; ids, panels, order and timing stay the same. */
  const useJobOutputs = useCallback(async (id: string) => {
    const outs = await window.api.jobs.outputs(id)
    const to = new Map<string, string>(outs.filter((o) => classifyPath(o.out)).map((o) => [o.src, o.out]))
    const count = media.filter((m) => to.has(m.path)).length
    if (!count) return setNotice('None of these converted files replace photos, GIFs or videos in the library.')
    setMedia('Use converted files', (list) =>
      list.map((m) => {
        const out = to.get(m.path)
        const kind = out ? classifyPath(out) : null
        if (!out || !kind) return m
        return {
          ...m,
          path: out,
          name: out.split(/[\\/]/).pop()!,
          kind,
          naturalDuration: kind === 'image' ? null : m.naturalDuration,
          size: undefined,
          mtime: undefined,
          orientation: undefined,
          missing: undefined
        }
      })
    )
    setNotice(`${count.toLocaleString()} library items now use the converted files. The originals are untouched.`)
  }, [media, setMedia])

  const applyAssign = (targets: number[], mode: AssignMode): void => {
    if (!assign) return
    setMedia('Assign to panels', (m) => assignItems(m, new Set(assign.ids), targets, mode))
    setAssign(null)
  }

  const timeline = useMemo(() => sceneTimeline(project.arrangement, media), [project.arrangement, media])

  const saveProject = async (plain: boolean): Promise<void> => {
    const s = store.getState()
    const saved = await window.api.saveProject(s.project, { plain, filePath: plain ? null : s.filePath })
    if (!saved) return
    if (!plain) store.markSaved(saved)
    setNotice(plain ? `Saved unencrypted copy to ${saved}` : `Saved ${saved}`)
  }

  if (!security) return <div className="loading">Loading…</div>
  const locked = !unlocked
  if (!settings || !doc.ready) return locked ? <LockScreen state={security} /> : <div className="loading">Loading…</div>
  const r = project.render

  const activeJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued' || j.status === 'paused').length

  const content = (
    <div className="app" inert={locked} aria-hidden={locked}>
      <header className="topbar">
        <div className="brand">Montage Maker</div>
        <nav className="view-tabs">
          <button className={view === 'montage' ? 'active' : ''} onClick={() => setView('montage')}>
            Montage
          </button>
          <button className={view === 'convert' ? 'active' : ''} onClick={() => setView('convert')}>
            Convert
          </button>
          <button className={view === 'jobs' ? 'active' : ''} onClick={() => setView('jobs')}>
            Jobs{activeJobs ? ` (${activeJobs})` : ''}
          </button>
        </nav>
        <div className="topbar-actions">
          <button
            className="lock-btn"
            title={security.mode === 'off' ? 'Set up a PIN or password' : 'Lock now (Ctrl+L)'}
            onClick={lockNow}
          >
            🔒 Lock
          </button>
          <button title="Lock, recovery, retry limit and encryption" onClick={() => setShowSecurity(true)}>
            Security…
          </button>
          <button title="Hardware, encoders and how much of the computer jobs may use" onClick={() => setShowPerf(true)}>
            Performance…
          </button>
          <button
            onClick={async () => {
              const p = await window.api.openProject()
              if (p) loadProject(p)
            }}
          >
            Open project
          </button>
          <button title={doc.filePath ?? undefined} onClick={() => void saveProject(false)}>
            Save project{doc.dirty ? ' •' : ''}
          </button>
          <button
            onClick={async () => {
              const saved = await window.api.saveProject(store.getState().project)
              if (saved) {
                store.markSaved(saved)
                setNotice(`Saved ${saved}`)
              }
            }}
          >
            Save as…
          </button>
          {security.encrypted && (
            <button
              title="Save a normal project file that can be opened without this app's encryption"
              onClick={() => void saveProject(true)}
            >
              Save unencrypted copy
            </button>
          )}
          <div className="output-dir" title={settings.outputDir}>
            <span className="muted">Saves to</span> {settings.outputDir}
          </div>
          <button
            onClick={async () => {
              const dir = await window.api.chooseOutputDir()
              if (dir) setSettings({ ...settings, outputDir: dir })
            }}
          >
            Change…
          </button>
        </div>
      </header>

      {view === 'convert' && (
        <ConvertView
          media={media}
          settings={settings}
          scan={scan}
          onSettings={updateSettings}
          onImport={importPaths}
          onCancelScan={() => scanRef.current.id > 0 && void window.api.cancelScan(scanRef.current.id)}
          onQueued={(msg) => {
            setNotice(msg)
            setView('jobs')
          }}
        />
      )}
      {view === 'jobs' && (
        <JobsPanel
          jobs={jobs}
          performance={settings.performance}
          onPerformance={(p) => updateSettings({ ...settings, performance: p })}
          onOpenPerformance={() => setShowPerf(true)}
          onAddOutputs={(id) => void addJobOutputs(id)}
          onUseOutputs={(id) => void useJobOutputs(id)}
        />
      )}
      {view === 'montage' && (
      <main className="workspace">
        <section className="left">
          <MediaLibrary
            media={media}
            settings={r}
            scan={scan}
            onCancelScan={() => scanRef.current.id > 0 && void window.api.cancelScan(scanRef.current.id)}
            onChange={(fn) => setMedia('Edit library', fn)}
            onImport={importPaths}
            onShuffle={() => setMedia('Shuffle library', (m) => shuffle(m))}
            onAssign={(ids) => setAssign({ ids, title: `Assign ${ids.length.toLocaleString()} items to panels` })}
            onRelink={(ids) => void startRelink(ids)}
          />
          <AudioPanel audio={audio} onChange={(next) => setAudio('Edit music', next)} onImport={importPaths} />
        </section>

        <aside className="right">
          <Summary timeline={timeline} settings={r} itemCount={media.length} />
          <PanelsPanel
            settings={r}
            panels={panels}
            timeline={timeline}
            selected={Math.min(selectedPanel, layout - 1)}
            onSelect={setSelectedPanel}
            onSettings={updateRender}
            onPanel={updatePanel}
            onReroll={() => store.regenerate('Reshuffle panels', true)}
          />
          <SettingsPanel settings={r} onChange={updateRender} />
          <button
            className="render-btn"
            disabled={media.length === 0 || rendering}
            onClick={() => setRendering(true)}
          >
            {r.batchCount > 1 ? `Render ${r.batchCount} videos` : 'Render MP4'}
          </button>
        </aside>
      </main>
      )}

      {view === 'montage' && <TimelineView timeline={timeline} audio={audio} />}

      {notice && (
        <div className="toast" onClick={() => setNotice(null)}>
          {notice}
        </div>
      )}
      {assign && (
        <AssignDialog
          count={assign.ids.length}
          layout={layout}
          panels={panels}
          title={assign.title}
          onApply={applyAssign}
          onClose={() => setAssign(null)}
        />
      )}
      {relinkMatches && (
        <RelinkDialog matches={relinkMatches} onApply={applyRelink} onClose={() => setRelinkMatches(null)} />
      )}
      {rendering && (
        <RenderDialog
          project={project}
          jobs={jobs}
          onRelink={(paths) => {
            const wanted = new Set(paths)
            void startRelink([...media, ...audio].filter((m) => wanted.has(m.path)).map((m) => m.id))
          }}
          onClose={() => setRendering(false)}
        />
      )}
      {showSecurity && <SecurityDialog state={security} onClose={() => setShowSecurity(false)} />}
      {showPerf && (
        <PerformanceDialog
          settings={settings.performance}
          activeJobs={activeJobs}
          quality={r.quality}
          onChange={(p) => updateSettings({ ...settings, performance: p })}
          onClose={() => setShowPerf(false)}
        />
      )}
    </div>
  )

  return (
    <>
      {content}
      {locked && <LockScreen state={security} />}
    </>
  )
}
