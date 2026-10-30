import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { assignItems } from '../../shared/assign'
import { newSeed, normalizePanels } from '../../shared/project'
import { buildTimeline, shuffle } from '../../shared/timeline'
import type {
  AppSettings,
  AssignMode,
  AudioTrack,
  ImportResult,
  MediaItem,
  PanelConfig,
  Project,
  RenderSettings,
  SecurityState
} from '../../shared/types'
import { LockScreen } from './components/LockScreen'
import { SecurityDialog } from './components/SecurityDialog'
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
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [rendering, setRendering] = useState(false)
  const [security, setSecurity] = useState<SecurityState | null>(null)
  const [showSecurity, setShowSecurity] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)
  const layoutRef = useRef(1)

  useEffect(() => {
    window.api.getSettings().then(setSettings)
    window.api.security.get().then(setSecurity)
    return window.api.security.onChanged(setSecurity)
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

  const layout = settings?.render.layout ?? 1
  layoutRef.current = layout
  useEffect(() => {
    setPanels((p) => normalizePanels(p, layout))
    setSelectedPanel((i) => Math.min(i, layout - 1))
  }, [layout])

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => window.api.setSettings(next), 400)
  }, [])

  const updateRender = useCallback(
    (patch: Partial<RenderSettings>) => {
      if (settings) updateSettings({ ...settings, render: { ...settings.render, ...patch } })
    },
    [settings, updateSettings]
  )

  const loadProject = useCallback((p: Project) => {
    setMedia(p.media)
    setAudio(p.audio)
    setPanels(p.panels)
    setSeed(p.seed)
    setSettings((prev) => {
      if (!prev) return prev
      const next = { ...prev, render: { ...prev.render, ...p.render } }
      window.api.setSettings(next)
      return next
    })
  }, [])

  useEffect(() => window.api.onProjectLoaded(loadProject), [loadProject])

  const updatePanel = useCallback((i: number, patch: Partial<PanelConfig>) => {
    setPanels((p) => p.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  }, [])

  const importPaths = useCallback(async (paths: string[], recursive = true) => {
    if (paths.length === 0) return
    setBusy('Reading media…')
    try {
      const res: ImportResult = await window.api.importPaths(paths, recursive)
      setMedia((m) => [...m, ...res.media])
      setAudio((a) => [...a, ...res.audio])
      const parts = [`Added ${res.media.length} media and ${res.audio.length} audio files`]
      if (res.skipped.length) parts.push(`skipped ${res.skipped.length} unsupported`)
      setNotice(parts.join(', '))
      if (layoutRef.current > 1 && res.media.length > 0) {
        setAssign({ ids: res.media.map((m) => m.id), title: `Add ${res.media.length} new items to panels` })
      }
    } finally {
      setBusy(null)
    }
  }, [])

  const applyAssign = (targets: number[], mode: AssignMode): void => {
    if (!assign) return
    setMedia((m) => assignItems(m, new Set(assign.ids), targets, mode))
    setAssign(null)
  }

  const timeline = useMemo(
    () => (settings ? buildTimeline(media, audio, panels, settings.render, seed) : null),
    [media, audio, panels, settings, seed]
  )

  if (!settings || !timeline || !security) return <div className="loading">Loading…</div>
  const r = settings.render
  const locked = security.locked && security.mode !== 'off'

  const project: Project = { version: 2, media, audio, render: r, panels, seed }

  const content = (
    <div className="app" inert={locked} aria-hidden={locked}>
      <header className="topbar">
        <div className="brand">Montage Maker</div>
        <div className="topbar-actions">
          <button
            className="lock-btn"
            title={security.mode === 'off' ? 'Set up a PIN or password' : 'Lock now (Ctrl+L)'}
            onClick={lockNow}
          >
            🔒 Lock
          </button>
          <button title="App lock settings" onClick={() => setShowSecurity(true)}>
            Security…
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

      <main className="workspace">
        <section className="left">
          <MediaLibrary
            media={media}
            settings={r}
            busy={busy}
            onChange={setMedia}
            onImport={importPaths}
            onShuffle={() => setMedia((m) => shuffle(m))}
            onAssign={(ids) => setAssign({ ids, title: `Assign ${ids.length} items to panels` })}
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

      <TimelineView timeline={timeline} audio={audio} />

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
      {rendering && <RenderDialog project={project} onClose={() => setRendering(false)} />}
      {showSecurity && <SecurityDialog state={security} onClose={() => setShowSecurity(false)} />}
    </div>
  )

  return (
    <>
      {content}
      {locked && <LockScreen mode={security.mode as 'pin' | 'password'} />}
    </>
  )
}
