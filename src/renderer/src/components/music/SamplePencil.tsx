/**
 * Sample pencil (1.6.14): redraw samples at maximum arrangement zoom.
 * One Apply = one undo (offline sample-pencil step). Labs-gated.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MusicClip } from '../../../../shared/music/model'
import { MAX_PPS } from '../../../../shared/music/arrangementView'
import { SAMPLE_PENCIL_MIN_PPS, samplePencilZoomReady } from '../../../../shared/music/samplePencil'
import { Button } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'
import { InspectorGroup } from '../InspectorGroup'
import { clearSamplePencil, commitSamplePencilStroke, strokesOfClip, useArrangementPps } from '../../store/samplePencil'

const CANVAS_W = 320
const CANVAS_H = 96
/** Samples shown in the local pencil window (independent of arrangement zoom). */
const WINDOW_SAMPLES = 128

type ChannelMode = 'all' | '0' | '1'

function canvasThemeColors(el: HTMLElement): { bg: string; border: string; accent: string } {
  const cs = getComputedStyle(el)
  const read = (name: string): string => cs.getPropertyValue(name).trim()
  return {
    bg: read('--panel-2') || read('--panel'),
    border: read('--border'),
    accent: read('--accent'),
  }
}

function drawWave(
  ctx: CanvasRenderingContext2D,
  draft: Float32Array,
  w: number,
  h: number,
  colors: { bg: string; border: string; accent: string }
): void {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = colors.bg
  ctx.fillRect(0, 0, w, h)
  const mid = h / 2
  ctx.strokeStyle = colors.border
  ctx.beginPath()
  ctx.moveTo(0, mid)
  ctx.lineTo(w, mid)
  ctx.stroke()
  const n = draft.length
  if (n < 1) return
  ctx.strokeStyle = colors.accent
  ctx.beginPath()
  for (let i = 0; i < n; i++) {
    const x = (i / Math.max(1, n - 1)) * (w - 1)
    const y = mid - draft[i]! * (mid - 4)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
}

export function SamplePencilControls({ clip }: { clip: MusicClip }): React.JSX.Element {
  const pps = useArrangementPps()
  const zoomOk = samplePencilZoomReady(pps)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawing = useRef(false)
  const [draft, setDraft] = useState(() => {
    // Synthetic click in the middle so the first draw has something to flatten.
    const d = new Float32Array(WINDOW_SAMPLES)
    d[Math.floor(WINDOW_SAMPLES / 2)] = 0.9
    d[Math.floor(WINDOW_SAMPLES / 2) + 1] = -0.7
    return d
  })
  const [windowStart, setWindowStart] = useState(0)
  const [channel, setChannel] = useState<ChannelMode>('all')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const pointsRef = useRef<{ sample: number; value: number }[]>([])
  const strokeCount = strokesOfClip(clip.id).length

  const paint = useCallback(() => {
    const el = canvasRef.current
    if (!el) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    drawWave(ctx, draft, CANVAS_W, CANVAS_H, canvasThemeColors(el))
  }, [draft])

  useEffect(() => {
    paint()
  }, [paint])

  const sampleAt = (clientX: number, clientY: number): { sample: number; value: number } | null => {
    const el = canvasRef.current
    if (!el) return null
    const r = el.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    const y = Math.min(1, Math.max(0, (clientY - r.top) / r.height))
    const i = Math.min(WINDOW_SAMPLES - 1, Math.max(0, Math.round(x * (WINDOW_SAMPLES - 1))))
    const value = Math.min(1, Math.max(-1, 1 - 2 * y))
    return { sample: windowStart + i, value }
  }

  const onPointer = (e: React.PointerEvent, start: boolean): void => {
    if (!zoomOk || busy) return
    if (start) {
      drawing.current = true
      pointsRef.current = []
      elSetPointer(e)
    }
    if (!drawing.current) return
    const p = sampleAt(e.clientX, e.clientY)
    if (!p) return
    pointsRef.current.push(p)
    const local = p.sample - windowStart
    if (local >= 0 && local < draft.length) {
      const next = draft.slice()
      next[local] = p.value
      setDraft(next)
    }
  }

  const elSetPointer = (e: React.PointerEvent): void => {
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const endDraw = (): void => {
    drawing.current = false
  }

  const apply = async (): Promise<void> => {
    if (!zoomOk) {
      setProblem(`Zoom the arrangement to maximum (${SAMPLE_PENCIL_MIN_PPS} px/s) before applying.`)
      return
    }
    const pts = pointsRef.current.length > 0
      ? pointsRef.current
      : Array.from(draft).map((value, i) => ({ sample: windowStart + i, value }))
    setBusy(true)
    setProblem('')
    setMessage('')
    const ch = channel === 'all' ? -1 : Number(channel)
    const r = await commitSamplePencilStroke(clip.id, pts, ch)
    setBusy(false)
    pointsRef.current = []
    if (!r.ok) {
      setProblem(r.problem)
      return
    }
    setMessage(r.message)
  }

  const clear = async (): Promise<void> => {
    setBusy(true)
    setProblem('')
    setMessage('')
    const r = await clearSamplePencil(clip.id)
    setBusy(false)
    if (!r.ok) {
      setProblem(r.problem)
      return
    }
    setMessage(r.message)
  }

  return (
    <InspectorGroup title="Sample pencil" hint="Redraw samples at maximum zoom to remove a click" openFor={['audioClip']}>
      <div className="inspector-fields" data-testid="sample-pencil">
        <p className="muted" data-testid="sample-pencil-zoom">
          {zoomOk
            ? 'Arrangement is at maximum zoom — draw samples, then Apply.'
            : `Zoom the arrangement to maximum (${MAX_PPS} px/s) to draw samples. Current ${Math.round(pps)} px/s.`}
        </p>
        <Select
          label="Channel"
          value={channel}
          testId="sample-pencil-channel"
          disabled={busy}
          options={[
            { value: 'all', label: 'All channels' },
            { value: '0', label: 'Channel 1' },
            { value: '1', label: 'Channel 2' }
          ]}
          onChange={(v) => setChannel(v as ChannelMode)}
        />
        <TextField
          label="Window start (samples)"
          type="number"
          min={0}
          step={1}
          data-testid="sample-pencil-window"
          value={String(windowStart)}
          disabled={busy}
          onChange={(t) => setWindowStart(Math.max(0, Math.floor(Number(t) || 0)))}
        />
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          data-testid="sample-pencil-canvas"
          aria-label="Sample pencil drawing"
          style={{ width: '100%', maxWidth: CANVAS_W, touchAction: 'none', cursor: zoomOk ? 'crosshair' : 'not-allowed', borderRadius: 4 }}
          onPointerDown={(e) => onPointer(e, true)}
          onPointerMove={(e) => onPointer(e, false)}
          onPointerUp={endDraw}
          onPointerCancel={endDraw}
        />
        <div className="inspector-actions">
          <Button data-testid="sample-pencil-apply" disabled={busy || !zoomOk} onClick={() => void apply()}>
            Apply stroke
          </Button>
          <Button data-testid="sample-pencil-clear" disabled={busy || strokeCount === 0} kind="ghost" onClick={() => void clear()}>
            Clear pencil
          </Button>
        </div>
        <p className="muted" data-testid="sample-pencil-status">
          {strokeCount} stored stroke{strokeCount === 1 ? '' : 's'}
          {message ? ` · ${message}` : ''}
        </p>
        {problem && (
          <p role="alert" className="muted" data-testid="sample-pencil-problem">
            {problem}
          </p>
        )}
      </div>
    </InspectorGroup>
  )
}
