import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buildTimeline, shuffle } from '../../shared/timeline'
import type { AppSettings, AudioTrack, ImportResult, MediaItem, RenderSettings } from '../../shared/types'
import { AudioPanel } from './components/AudioPanel'
import { MediaLibrary } from './components/MediaLibrary'
import { RenderDialog } from './components/RenderDialog'
import { SettingsPanel } from './components/SettingsPanel'
import { Summary } from './components/Summary'
import { TimelineView } from './components/TimelineView'

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [media, setMedia] = useState<MediaItem[]>([])
  const [audio, setAudio] = useState<AudioTrack[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [rendering, setRendering] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    window.api.getSettings().then(setSettings)
  }, [])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(t)
  }, [notice])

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
    } finally {
      setBusy(null)
    }
  }, [])

  const timeline = useMemo(
    () => (settings ? buildTimeline(media, audio, settings.render) : null),
    [media, audio, settings]
  )

  if (!settings || !timeline) return <div className="loading">Loading…</div>
  const r = settings.render

  const project = { version: 1 as const, media, audio, render: r }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">Montage Maker</div>
        <div className="topbar-actions">
          <button
            onClick={async () => {
              const p = await window.api.openProject()
              if (!p) return
              setMedia(p.media)
              setAudio(p.audio)
              updateSettings({ ...settings, render: { ...settings.render, ...p.render } })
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
          />
          <AudioPanel audio={audio} onChange={setAudio} onImport={importPaths} />
        </section>

        <aside className="right">
          <Summary timeline={timeline} settings={r} itemCount={media.length} />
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
      {rendering && <RenderDialog project={project} onClose={() => setRendering(false)} />}
    </div>
  )
}
