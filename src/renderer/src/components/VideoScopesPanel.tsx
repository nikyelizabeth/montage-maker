/**
 * COLOUR-C2: dockable Waveform Monitor / Vectorscope / Histogram from the post-colour Preview frame.
 * Display only — never mutates project, export, or writes scope pixels to disk.
 */
import { useEffect, useRef, useState } from 'react'
import {
  buildHistogram,
  buildVectorscope,
  buildWaveform,
  type WaveformMode
} from '../../../shared/colour/scopeSample'
import { useActivePreview, usePreviewState } from '../preview/active'
import {
  setVideoScopesOpen,
  setVideoScopesPauseOnPlay,
  useVideoScopesPauseOnPlay
} from '../store/videoScopesPanel'
import { IconButton } from '../ui/Button'
import { Checkbox } from '../ui/Toggle'
import { SegmentedControl, Tabs } from '../ui/Tabs'

const THROTTLE_MS = 120
const SAMPLE_EDGE = 160

type Tab = 'waveform' | 'vectorscope' | 'histogram'

// Scope traces are measurement data (R/G/B/luma identity), identical in every skin: not theme colours.
const PARADE_TRACES = ['rgba(255,80,80,0.85)', 'rgba(80,220,80,0.85)', 'rgba(80,140,255,0.85)'] // design-check-allow: scope data colour
const LUMA_TRACE = 'rgba(230,230,230,0.9)' // design-check-allow: scope data colour
const VECTOR_DOT = 'rgba(200,220,255,0.95)' // design-check-allow: scope data colour
const SKIN_LINE = 'rgba(255,180,120,0.95)' // design-check-allow: scope data colour (skin-tone reference)
const HIST_R = 'rgba(255,90,90,0.75)' // design-check-allow: scope data colour
const HIST_G = 'rgba(90,220,90,0.75)' // design-check-allow: scope data colour
const HIST_B = 'rgba(90,140,255,0.75)' // design-check-allow: scope data colour
const HIST_LUMA = 'rgba(240,240,240,0.95)' // design-check-allow: scope data colour

// Scopes keep a fixed dark graticule canvas in every skin (broadcast convention) so pale traces stay readable on Light.
const SCOPE_BG = '#1a1a1e' // design-check-allow: scope canvas stays dark in every skin
const SCOPE_GRID = 'rgba(128,128,128,0.4)' // design-check-allow: scope graticule
function panelColour(_ctx: CanvasRenderingContext2D): string {
  return SCOPE_BG
}
function gridColour(_ctx: CanvasRenderingContext2D): string {
  return SCOPE_GRID
}

function drawWaveform(
  ctx: CanvasRenderingContext2D,
  cols: number,
  levels: number,
  bands: number,
  data: Float32Array,
  mode: WaveformMode
): void {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.fillStyle = panelColour(ctx)
  ctx.fillRect(0, 0, w, h)
  let max = 1
  for (let i = 0; i < data.length; i++) max = Math.max(max, data[i]!)
  const bandW = w / bands
  const colours = mode === 'parade' ? PARADE_TRACES : [LUMA_TRACE]
  for (let band = 0; band < bands; band++) {
    const x0 = band * bandW
    for (let col = 0; col < cols; col++) {
      const x = x0 + (col / cols) * bandW
      const cw = Math.max(1, bandW / cols)
      for (let row = 0; row < levels; row++) {
        const v = data[(band * cols + col) * levels + row]! / max
        if (v <= 0.002) continue
        const y = h - ((row + 1) / levels) * h
        ctx.globalAlpha = Math.min(1, 0.15 + v * 0.85)
        ctx.fillStyle = colours[band]!
        ctx.fillRect(x, y, cw, Math.max(1, h / levels))
      }
    }
  }
  ctx.globalAlpha = 1
  ctx.strokeStyle = gridColour(ctx)
  ctx.beginPath()
  for (let i = 1; i < 4; i++) {
    const y = (h * i) / 4
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
  }
  if (mode === 'parade') {
    for (let b = 1; b < 3; b++) {
      ctx.moveTo(b * bandW, 0)
      ctx.lineTo(b * bandW, h)
    }
  }
  ctx.stroke()
}

function drawVectorscope(
  ctx: CanvasRenderingContext2D,
  size: number,
  data: Float32Array,
  skin: { x0: number; y0: number; x1: number; y1: number }
): void {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.fillStyle = panelColour(ctx)
  ctx.fillRect(0, 0, w, h)
  let max = 1
  for (let i = 0; i < data.length; i++) max = Math.max(max, data[i]!)
  const sx = w / size
  const sy = h / size
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = data[y * size + x]! / max
      if (v <= 0.002) continue
      ctx.globalAlpha = Math.min(1, 0.2 + v)
      ctx.fillStyle = VECTOR_DOT
      ctx.fillRect(x * sx, y * sy, Math.max(1, sx), Math.max(1, sy))
    }
  }
  ctx.globalAlpha = 1
  const cx = w / 2
  const cy = h / 2
  ctx.strokeStyle = gridColour(ctx)
  ctx.beginPath()
  ctx.arc(cx, cy, Math.min(cx, cy) * 0.92, 0, Math.PI * 2)
  ctx.moveTo(0, cy)
  ctx.lineTo(w, cy)
  ctx.moveTo(cx, 0)
  ctx.lineTo(cx, h)
  ctx.stroke()
  ctx.strokeStyle = SKIN_LINE
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo((skin.x0 / size) * w, (skin.y0 / size) * h)
  ctx.lineTo((skin.x1 / size) * w, (skin.y1 / size) * h)
  ctx.stroke()
  ctx.lineWidth = 1
}

function drawHistogram(
  ctx: CanvasRenderingContext2D,
  bins: { luma: Uint32Array; r: Uint32Array; g: Uint32Array; b: Uint32Array; bins: number }
): void {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.fillStyle = panelColour(ctx)
  ctx.fillRect(0, 0, w, h)
  let max = 1
  for (const ch of [bins.luma, bins.r, bins.g, bins.b]) {
    for (let i = 0; i < ch.length; i++) max = Math.max(max, ch[i]!)
  }
  const draw = (arr: Uint32Array, colour: string): void => {
    ctx.strokeStyle = colour
    ctx.beginPath()
    for (let i = 0; i < arr.length; i++) {
      const x = (i / (arr.length - 1)) * w
      const y = h - (arr[i]! / max) * h
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  draw(bins.r, HIST_R)
  draw(bins.g, HIST_G)
  draw(bins.b, HIST_B)
  draw(bins.luma, HIST_LUMA)
}

export function VideoScopesPanel({ windowed = false }: { windowed?: boolean } = {}): React.JSX.Element {
  const engine = useActivePreview()
  const st = usePreviewState()
  const pauseOnPlay = useVideoScopesPauseOnPlay()
  const [tab, setTab] = useState<Tab>('waveform')
  const [wfMode, setWfMode] = useState<WaveformMode>('luma')
  const [paused, setPaused] = useState(false)
  const [sampleCount, setSampleCount] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lastSample = useRef(0)
  const frozen = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !windowed) setVideoScopesOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [windowed])

  useEffect(() => {
    const playing = !!st?.playing
    frozen.current = pauseOnPlay && playing
    setPaused(frozen.current)
  }, [st?.playing, pauseOnPlay])

  useEffect(() => {
    let raf = 0
    const tick = (): void => {
      raf = requestAnimationFrame(tick)
      if (!engine || !canvasRef.current) return
      if (frozen.current) return
      const now = performance.now()
      if (now - lastSample.current < THROTTLE_MS) return
      lastSample.current = now
      const sample = engine.sampleScopeRgba(SAMPLE_EDGE)
      if (!sample) return
      const frame = { width: sample.width, height: sample.height, data: sample.data }
      const ctx = canvasRef.current.getContext('2d')
      if (!ctx) return
      if (tab === 'waveform') {
        const wf = buildWaveform(frame, 120, 96, wfMode)
        drawWaveform(ctx, wf.cols, wf.levels, wf.bands, wf.data, wfMode)
      } else if (tab === 'vectorscope') {
        const vs = buildVectorscope(frame, 128)
        drawVectorscope(ctx, vs.size, vs.data, vs.skin)
      } else {
        drawHistogram(ctx, buildHistogram(frame, 256))
      }
      setSampleCount((n) => n + 1)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [engine, tab, wfMode])

  return (
    <aside
      className={`video-scopes-panel${windowed ? ' windowed' : ''}`}
      role="region"
      aria-label="Video scopes"
      data-testid="video-scopes-panel"
      data-samples={sampleCount}
      data-paused={paused ? '1' : '0'}
    >
      <header className="video-scopes-head">
        <h3>Scopes</h3>
        <span className="video-scopes-actions">
          <Checkbox
            className="video-scopes-pause"
            label="Pause on play"
            title="Stop updating scopes while the preview plays (saves CPU; last frame stays)"
            testId="video-scopes-pause-on-play"
            checked={pauseOnPlay}
            onChange={setVideoScopesPauseOnPlay}
          />
          {!windowed && (
            <IconButton label="Close scopes" title="Close scopes (Esc)" data-testid="video-scopes-close" onClick={() => setVideoScopesOpen(false)}>
              ×
            </IconButton>
          )}
        </span>
      </header>
      <p className="muted small video-scopes-hint" data-testid="video-scopes-hint">
        Waveform Monitor · post-colour preview · display only
      </p>
      <div data-testid="video-scopes-tabs">
        <Tabs
          label="Scope type"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'waveform', label: 'Waveform', testId: 'video-scopes-tab-waveform' },
            { id: 'vectorscope', label: 'Vectorscope', testId: 'video-scopes-tab-vectorscope' },
            { id: 'histogram', label: 'Histogram', testId: 'video-scopes-tab-histogram' }
          ]}
        />
      </div>
      {tab === 'waveform' && (
        <div data-testid="video-scopes-wf-mode">
          <SegmentedControl
            label="Waveform mode"
            showLabel={false}
            value={wfMode}
            onChange={setWfMode}
            items={[
              { id: 'luma', label: 'Luma', testId: 'video-scopes-wf-luma' },
              { id: 'parade', label: 'RGB parade', testId: 'video-scopes-wf-parade' }
            ]}
          />
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="video-scopes-canvas"
        width={320}
        height={220}
        data-testid="video-scopes-canvas"
        aria-label={tab === 'waveform' ? 'Waveform monitor' : tab === 'vectorscope' ? 'Vectorscope with skin-tone line' : 'Histogram'}
      />
      {paused && (
        <p className="muted small" data-testid="video-scopes-paused-note" role="status">
          Paused while playing
        </p>
      )}
    </aside>
  )
}
