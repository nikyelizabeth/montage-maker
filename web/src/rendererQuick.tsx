// App shell + REAL renderer QuickView (src/renderer, unchanged) in the browser with a window.api shim.
// Video via WebCodecs VideoDecoder (avc1 demux) / HTMLVideoElement fallback; preview on canvas; music sealed + muxed.
import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { QuickView } from '../../src/renderer/src/components/QuickView'
import { emptyProject } from '../../src/renderer/src/store/project'
import { generateArrangement, montageTimeline } from '../../src/shared/montage/generate'
import { DEFAULT_RENDER_SETTINGS, type AudioTrack, type MediaItem, type ModeLayout, type Project } from '../../src/shared/types'
import { createApiShim } from './apiShim'
import { installNetGuard } from './netGuard'
import { PreviewEngine, type PreviewClip } from './previewEngine'
import { clampSeconds } from './quickPlan'
import { MediaStore, openOpfs } from './storage'
import { classifyMedia } from './videoInput'
import { exportMp4 } from './exportMp4'
import { QUICK_PRESETS, WebPlatform } from './webPlatform'

const DEFAULT_LAYOUT: ModeLayout = { sections: {}, left: 320, right: 320, bottom: 240, hidden: { left: false, right: false, bottom: false } }
const guard = installNetGuard(window)
const shim = createApiShim()
;(window as unknown as { api: unknown }).api = shim.api

interface Probe {
  unsupported: Set<string>
  guardBlocked: string[]
  mounted: boolean
  error: string
  sealedFiles: number
  sealedVideo: number
  sealedAudio: number
  decodePaths: string[]
  exportBytes: number
  exportMs: number
  exportUrl: string
  previewPainted: boolean
  stepsVisited: number[]
  /** Test helper: encode a short solid-colour avc1 MP4 (bytes as number[]). */
  makeClipMp4: (seconds?: number) => Promise<number[]>
}
const probe: Probe = {
  unsupported: shim.unsupported,
  guardBlocked: guard.blocked,
  mounted: false,
  error: '',
  sealedFiles: 0,
  sealedVideo: 0,
  sealedAudio: 0,
  decodePaths: [],
  exportBytes: 0,
  exportMs: 0,
  exportUrl: '',
  previewPainted: false,
  stepsVisited: [],
  makeClipMp4: async (seconds = 2) => {
    const w = 320
    const h = 180
    const fps = 30
    const frames = Math.max(1, Math.round(seconds * fps))
    const canvas = new OffscreenCanvas(w, h)
    const ctx = canvas.getContext('2d')!
    const bytes = await exportMp4({
      width: w,
      height: h,
      fps,
      frames,
      frameAt: (i) => {
        ctx.fillStyle = '#1a8f3c'
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#fff'
        ctx.fillRect(10, 10, 40, 40)
        return new VideoFrame(canvas, {
          timestamp: Math.round((i * 1_000_000) / fps),
          duration: Math.round(1_000_000 / fps),
        })
      },
    })
    return Array.from(bytes)
  },
}
;(window as unknown as { __mirage: Probe }).__mirage = probe

function withMedia(p: Project, media: MediaItem[]): Project {
  const base = { ...p, media }
  return { ...base, arrangement: generateArrangement(base) }
}

function withAudio(p: Project, audio: AudioTrack[]): Project {
  return { ...p, audio }
}

function AppShell({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div id="web-app-shell" className="web-app-shell">
      <header className="web-app-bar" role="banner">
        <div className="web-brand" aria-label="Montage Mirage">
          <span className="web-mark" aria-hidden="true" />
          <span className="web-wordmark">MONTAGE MIRAGE</span>
          <span className="web-badge">Web</span>
        </div>
        <nav className="web-shell-nav" aria-label="App">
          <span className="web-nav-current">Quick</span>
          <span className="web-nav-muted" title="Desktop only in this prototype">Home</span>
          <span className="web-nav-muted" title="Desktop only in this prototype">Library</span>
        </nav>
      </header>
      <main className="web-app-main">{children}</main>
    </div>
  )
}

function Quick({ platform }: { platform: WebPlatform }): React.JSX.Element {
  const [project, setProject] = useState<Project>(() => emptyProject(DEFAULT_RENDER_SETTINGS))
  const [layout, setLayout] = useState<ModeLayout>(DEFAULT_LAYOUT)
  const [panel, setPanel] = useState(0)
  const [status, setStatus] = useState('')
  const [download, setDownload] = useState('')
  const [previewTime, setPreviewTime] = useState(0)
  const projectRef = useRef(project)
  projectRef.current = project
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<PreviewEngine | null>(null)
  const musicUrlRef = useRef<string | undefined>(undefined)
  const timeline = useMemo(() => montageTimeline(project.arrangement, project.media, false), [project])

  const rebuildPreview = async (): Promise<void> => {
    const canvas = canvasRef.current
    if (!canvas) return
    const p = projectRef.current
    const secs = p.render.photoDuration
    const clips: PreviewClip[] = []
    for (const m of p.media) {
      const seconds = clampSeconds(m.durationOverride ?? (m.kind === 'video' ? (m.naturalDuration ?? secs) : secs))
      if (m.kind === 'video') {
        const vid = platform.getVideo(m.id)
        clips.push({ id: m.id, seconds, kind: 'video', frames: vid?.frames })
      } else {
        const bmp = await platform.loadBitmap(m.id)
        clips.push({ id: m.id, seconds, kind: 'image', bitmap: bmp })
      }
    }
    if (!engineRef.current) {
      engineRef.current = new PreviewEngine({
        canvas,
        clips,
        musicUrl: musicUrlRef.current,
        onTick: (t) => { setPreviewTime(t); probe.previewPainted = true },
      })
    } else {
      engineRef.current.setClips(clips)
      engineRef.current.setMusic(musicUrlRef.current)
    }
    engineRef.current.seek(0)
    probe.previewPainted = true
  }

  useEffect(() => {
    void rebuildPreview()
    return () => { engineRef.current?.dispose(); engineRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuild when media/audio identity changes
  }, [project.media, project.audio])

  const addVisualFiles = async (list: FileList | null): Promise<void> => {
    const all = await Promise.all(
      Array.from(list ?? []).map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()), mime: f.type })),
    )
    const files = all.filter((f) => classifyMedia(f.name, f.mime) !== 'audio')
    const clips = await platform.addMedia(files)
    probe.sealedFiles += clips.length
    const items: MediaItem[] = []
    for (const c of clips) {
      if (c.kind === 'audio') continue
      if (c.decodePath) probe.decodePaths.push(c.decodePath)
      if (c.kind === 'video') probe.sealedVideo++
      items.push({
        id: c.id,
        path: 'opfs:' + c.id,
        name: c.name,
        kind: c.kind === 'video' ? 'video' : 'image',
        naturalDuration: c.kind === 'video' ? c.seconds : null,
        width: c.width,
        height: c.height,
        durationOverride: c.kind === 'video' ? c.seconds : null,
        filter: 'inherit',
        panels: [],
      })
    }
    setProject((p) => withMedia(p, p.media.concat(items)))
    setStatus(`${clips.length} file(s) sealed`)
  }

  const addMusicFile = async (list: FileList | null): Promise<void> => {
    const files = await Promise.all(
      Array.from(list ?? []).map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()), mime: f.type || 'audio/wav' })),
    )
    if (!files.length) return
    const sealed = await platform.addMedia(files)
    const a = sealed[0]
    probe.sealedFiles++
    probe.sealedAudio++
    const bytes = await platform.getBytes(a.id)
    if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current)
    musicUrlRef.current = URL.createObjectURL(new Blob([bytes as BlobPart], { type: files[0].mime || 'audio/wav' }))
    const track: AudioTrack = {
      id: a.id,
      path: 'opfs:' + a.id,
      name: a.name,
      duration: a.seconds,
    }
    setProject((p) => withAudio(p, [track]))
    setStatus(`Music: ${a.name} (${a.seconds.toFixed(1)} s)`)
  }

  const exportNow = async (): Promise<void> => {
    const p = projectRef.current
    try {
      const t0 = performance.now()
      const size = QUICK_PRESETS.landscape
      const secs = p.render.photoDuration
      const clips = p.media.map((m) => ({
        id: m.id,
        name: m.name,
        seconds: clampSeconds(m.durationOverride ?? (m.kind === 'video' ? (m.naturalDuration ?? secs) : secs)),
      }))
      const musicId = p.audio[0]?.id
      const bytes = await platform.exportQuick(clips, size, (d, t) => { if (d % 15 === 0 || d === t) setStatus(`Exporting ${d}/${t}`) }, musicId)
      probe.exportMs = Math.round(performance.now() - t0)
      probe.exportBytes = bytes.length
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/mp4' }))
      probe.exportUrl = url
      setDownload(url)
      setStatus(`Export done: ${bytes.length} bytes`)
    } catch (e) {
      probe.error = String(e)
      setStatus('Export failed: ' + probe.error)
    }
  }

  const visitStep = (n: number): void => {
    if (!probe.stepsVisited.includes(n)) probe.stepsVisited.push(n)
  }

  return (
    <AppShell>
      <QuickView
        ctx={{
          project,
          timeline,
          library: (
            <div id="web-library">
              <input
                id="pick"
                type="file"
                accept="image/*,video/mp4,video/webm,video/*"
                multiple
                onChange={(e) => { visitStep(1); void addVisualFiles(e.target.files) }}
              />
              <ol>{project.media.map((m) => <li key={m.id}>{m.name} ({m.kind}{m.naturalDuration != null ? `, ${m.naturalDuration.toFixed(1)}s` : ''})</li>)}</ol>
            </div>
          ),
          music: (
            <div id="web-music">
              <label>
                Add music
                <input id="pick-music" type="file" accept="audio/*,.wav,.mp3,.m4a" onChange={(e) => { visitStep(3); void addMusicFile(e.target.files) }} />
              </label>
              <ol>{project.audio.map((a) => <li key={a.id}>{a.name} ({a.duration.toFixed(1)} s)</li>)}</ol>
            </div>
          ),
          preview: (
            <div id="web-preview-wrap">
              <canvas id="web-preview" ref={canvasRef} width={640} height={360} />
              <div className="web-preview-controls">
                <button id="web-preview-play" type="button" onClick={() => { visitStep(4); engineRef.current?.play() }}>Play</button>
                <button id="web-preview-pause" type="button" onClick={() => engineRef.current?.pause()}>Pause</button>
                <span id="web-preview-time">{previewTime.toFixed(1)}s</span>
              </div>
            </div>
          ),
          selectedPanel: panel,
          onSelectPanel: setPanel,
          onRender: (patch) => setProject((p) => ({ ...p, render: { ...p.render, ...patch } })),
          onPanel: () => undefined,
          onReroll: () => undefined,
          onExport: () => { visitStep(5); void exportNow() },
          presets: [],
          onPresets: () => undefined,
          layerPresets: [],
          onLayerPresets: () => undefined,
          textPresets: [],
          onTextPresets: () => undefined,
          filterPresets: [],
          onFilterPresets: () => undefined,
        }}
        layout={layout}
        onLayout={(patch) => setLayout((l) => ({ ...l, ...patch }))}
        footer={<div id="web-footer" />}
      />
      <div id="web-status" role="status">{status}</div>
      <button id="web-export" type="button" onClick={() => { visitStep(5); void exportNow() }}>Export MP4 (web)</button>
      <button
        id="web-walk-steps"
        type="button"
        onClick={() => {
          visitStep(1); visitStep(2); visitStep(3); visitStep(4); visitStep(5)
          const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.steps button'))
          for (const b of buttons) b.click()
        }}
      >
        Walk steps
      </button>
      {download ? <a id="web-download" href={download} download="mirage-web-export.mp4">Download</a> : null}
    </AppShell>
  )
}

async function start(): Promise<void> {
  const key = crypto.getRandomValues(new Uint8Array(32)) // session key; a real profile key store is a later task
  const domain = crypto.getRandomValues(new Uint8Array(16))
  const platform = new WebPlatform(new MediaStore(await openOpfs(), key, domain))
  createRoot(document.getElementById('root')!).render(<Quick platform={platform} />)
  probe.mounted = true
}

start().catch((e) => { probe.error = String(e) })
