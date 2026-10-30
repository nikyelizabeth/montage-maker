import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { assignItems } from '../../shared/assign'
import { newSeed, normalizePanels } from '../../shared/project'
import { buildTimeline, shuffle } from '../../shared/timeline'
import type {
  AppSettings,
  AssignMode,
  AudioTrack,
  MediaItem,
  PanelConfig,
  Project,
  RelinkMatch,
  RenderSettings,
  ScanProgress,
  SecurityState
} from '../../shared/types'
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

interface AssignRequest {
  ids: string[]
  title: string
}

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [media, setMedia] = useState<MediaItem[]>([])
  const [audio, setAudio] = useState<AudioTrack[]>([])
  const [panels, setPanels] = useState<PanelConfig[]>(() => normalizePanels([], 1))
  const [seed, setSeed] = useState(newSeed)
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
    setMedia(mark)
    setAudio(mark)
    if (missing.size) setNotice(`${missing.size.toLocaleString()} files are missing. Use “Relink missing…” to find them.`)
  }, [])

  // Settings and the saved library can only be read once the app is unlocked (they may be encrypted).
  useEffect(() => {
    if (!unlocked) return
    if (!settings) void window.api.getSettings().then((s) => s && setSettings(s))
    if (!sessionLoaded) {
      void window.api.getSession().then((s) => {
        if (s && !projectLoaded.current) {
          setMedia(s.media)
          setAudio(s.audio)
          setPanels(s.panels)
          setSeed(s.seed)
          void checkMissing(s.media, s.audio)
        }
        setSessionLoaded(true)
      })
    }
  }, [unlocked, settings, sessionLoaded, checkMissing])

  useEffect(() => {
    if (!unlocked) return
    void window.api.jobs.list().then(setJobs)
    return window.api.jobs.onChanged(setJobs)
  }, [unlocked])

  useEffect(() => {
    if (!sessionLoaded || !unlocked) return
    window.clearTimeout(sessionTimer.current)
    sessionTimer.current = window.setTimeout(() => {
      window.api.setSession({ media, audio, panels, seed }).catch(() => {})
    }, 1000)
    return () => window.clearTimeout(sessionTimer.current)
  }, [media, audio, panels, seed, sessionLoaded, unlocked])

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

  const layout = settings?.render.layout ?? 1
  layoutRef.current = layout
  useEffect(() => {
    setPanels((p) => normalizePanels(p, layout))
    setSelectedPanel((i) => Math.min(i, layout - 1))
  }, [layout])

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => window.api.setSettings(next).catch(() => {}), 400)
  }, [])

  const updateRender = useCallback(
    (patch: Partial<RenderSettings>) => {
      if (settings) updateSettings({ ...settings, render: { ...settings.render, ...patch } })
    },
    [settings, updateSettings]
  )

  const loadProject = useCallback((p: Project) => {
    projectLoaded.current = true
    setMedia(p.media)
    setAudio(p.audio)
    setPanels(p.panels)
    setSeed(p.seed)
    void checkMissing(p.media, p.audio)
    setSettings((prev) => {
      if (!prev) return prev
      const next = { ...prev, render: { ...prev.render, ...p.render } }
      window.api.setSettings(next)
      return next
    })
  }, [checkMissing])

  useEffect(() => window.api.onProjectLoaded(loadProject), [loadProject])

  const updatePanel = useCallback((i: number, patch: Partial<PanelConfig>) => {
    setPanels((p) => p.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  }, [])

  // Scan results arrive in pages; each page is appended in one state update.
  useEffect(() => {
    const offPage = window.api.onScanPage((p) => {
      if (p.scanId !== scanRef.current.id) return
      if (p.media.length) {
        scanRef.current.newIds.push(...p.media.map((m) => m.id))
        setMedia((m) => m.concat(p.media))
      }
      if (p.audio.length) setAudio((a) => a.concat(p.audio))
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
    setMedia(fix)
    setAudio(fix)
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
    setMedia((list) =>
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
  }, [media])

  const applyAssign = (targets: number[], mode: AssignMode): void => {
    if (!assign) return
    setMedia((m) => assignItems(m, new Set(assign.ids), targets, mode))
    setAssign(null)
  }

  const timeline = useMemo(
    () => (settings ? buildTimeline(media, audio, panels, settings.render, seed) : null),
    [media, audio, panels, settings, seed]
  )

  if (!security) return <div className="loading">Loading…</div>
  const locked = !unlocked
  if (!settings || !timeline) return locked ? <LockScreen state={security} /> : <div className="loading">Loading…</div>
  const r = settings.render

  const project: Project = { version: 2, media, audio, render: r, panels, seed }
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
          <button
            onClick={async () => {
              const saved = await window.api.saveProject(project)
              if (saved) setNotice(`Saved ${saved}`)
            }}
          >
            Save project
          </button>
          {security.encrypted && (
            <button
              title="Save a normal project file that can be opened without this app's encryption"
              onClick={async () => {
                const saved = await window.api.saveProject(project, true)
                if (saved) setNotice(`Saved unencrypted copy to ${saved}`)
              }}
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
            onChange={setMedia}
            onImport={importPaths}
            onShuffle={() => setMedia((m) => shuffle(m))}
            onAssign={(ids) => setAssign({ ids, title: `Assign ${ids.length.toLocaleString()} items to panels` })}
            onRelink={(ids) => void startRelink(ids)}
          />
          <AudioPanel audio={audio} onChange={setAudio} onImport={importPaths} />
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
            onReroll={() => setSeed(newSeed())}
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
