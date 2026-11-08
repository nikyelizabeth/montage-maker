import { useEffect, useRef, useState } from 'react'
import type { FilterStep } from '../../../shared/montage/effects'
import type { OverlayLook } from '../../../shared/montage/model'
import { drawPreset, presetPhase } from '../../../shared/montage/overlayPresets'
import { isShaped, txParams } from '../../../shared/montage/txmath'
import type { Transition } from '../../../shared/types'
import { cssFilter } from '../preview/compositor'
import { COMPOSITE } from '../preview/engine'
import { filterGL } from '../preview/filtergl'
import { transitionGL } from '../preview/transitiongl'

const W = 240
const H = 135
/** Export size the sample stands for (filters and shapes scale with the picture). */
const PIC_W = 1920
const PIC_H = 1080

type Sample = { kind: 'filter'; steps: FilterStep[] } | { kind: 'transition'; t: Transition } | { kind: 'overlay'; looks: OverlayLook[] }

const pictures: HTMLCanvasElement[] = []

/** Two made-up test pictures (colours, skin tones, a grey ramp, edges), drawn once. */
function picture(i: 0 | 1): HTMLCanvasElement {
  if (pictures[i]) return pictures[i]
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  if (i === 0) {
    const sky = g.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#3b6fd8') // design-check-allow: generated sample picture
    sky.addColorStop(0.65, '#f2a65a') // design-check-allow: generated sample picture
    g.fillStyle = sky
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#ffe9a8' // design-check-allow: generated sample picture
    g.beginPath()
    g.arc(W * 0.72, H * 0.42, 18, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#2f7a3a' // design-check-allow: generated sample picture
    g.fillRect(0, H * 0.68, W, H * 0.32)
    g.fillStyle = '#d9a184' // design-check-allow: generated sample picture
    g.beginPath()
    g.arc(W * 0.25, H * 0.5, 22, 0, Math.PI * 2)
    g.fill()
    ;['#e33', '#3c3', '#33e', '#fd3'].forEach((col, k) => { // design-check-allow: generated sample picture
      g.fillStyle = col
      g.fillRect(8 + k * 22, H - 26, 18, 18)
    })
    for (let k = 0; k < 8; k++) {
      const v = Math.round((k / 7) * 255)
      g.fillStyle = `rgb(${v},${v},${v})` // design-check-allow: generated grey ramp
      g.fillRect(W - 8 - (8 - k) * 12, H - 26, 12, 18)
    }
  } else {
    const bg = g.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#5b2a86') // design-check-allow: generated sample picture
    bg.addColorStop(1, '#1fa39a') // design-check-allow: generated sample picture
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(255,255,255,0.85)' // design-check-allow: generated sample picture
    g.lineWidth = 3
    for (let r = 12; r < 90; r += 16) {
      g.beginPath()
      g.arc(W * 0.5, H * 0.5, r, 0, Math.PI * 2)
      g.stroke()
    }
    g.fillStyle = '#fff' // design-check-allow: generated sample picture
    g.font = 'bold 40px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('B', W * 0.5, H * 0.52)
  }
  pictures[i] = c
  return c
}

function drawFilter(g: CanvasRenderingContext2D, steps: FilterStep[]): void {
  const a = picture(0)
  g.drawImage(a, 0, 0)
  const gl = filterGL()
  const r = gl?.run(a, W, H, { x: 0, y: 0, w: W, h: H }, W, H, steps, PIC_W, PIC_H)
  if (r) g.drawImage(r.canvas, r.x + W / 2, r.y, W / 2, H, W / 2, 0, W / 2, H)
  else {
    g.save()
    g.beginPath()
    g.rect(W / 2, 0, W / 2, H)
    g.clip()
    g.filter = cssFilter(steps)
    g.drawImage(a, 0, 0)
    g.restore()
  }
  g.fillStyle = 'rgba(255,255,255,0.9)' // design-check-allow: divider drawn on sample picture
  g.fillRect(W / 2 - 0.5, 0, 1, H)
  g.font = '10px sans-serif'
  g.fillText('Before', 4, 12)
  g.fillText('After', W / 2 + 4, 12)
}

function drawTransition(g: CanvasRenderingContext2D, t: Transition, p: number): void {
  const a = picture(0)
  const b = picture(1)
  if (t.kind === 'cut') g.drawImage(p < 0.5 ? a : b, 0, 0)
  else if (t.kind === 'dissolve') {
    g.drawImage(a, 0, 0)
    g.globalAlpha = p
    g.drawImage(b, 0, 0)
    g.globalAlpha = 1
  } else if (t.kind === 'fade') {
    g.drawImage(p < 0.5 ? a : b, 0, 0)
    g.globalAlpha = p < 0.5 ? p * 2 : (1 - p) * 2
    g.fillStyle = t.color ?? '#000000' // design-check-allow: default fade colour of saved transition data
    g.fillRect(0, 0, W, H)
    g.globalAlpha = 1
  } else if (isShaped(t.kind)) {
    const full = { x: 0, y: 0, w: W, h: H }
    const r = transitionGL()?.run(a, W, H, full, b, W, H, full, W, H, { kind: t.kind, params: txParams(t), p, w: PIC_W, h: PIC_H, flip: 'none' })
    if (r) g.drawImage(r.canvas, r.x, r.y, W, H, 0, 0, W, H)
    else {
      g.drawImage(a, 0, 0)
      g.globalAlpha = p
      g.drawImage(b, 0, 0)
      g.globalAlpha = 1
    }
  }
}

function drawOverlays(g: CanvasRenderingContext2D, layer: CanvasRenderingContext2D, looks: OverlayLook[], frame: number): void {
  g.drawImage(picture(0), 0, 0)
  for (const l of looks) {
    layer.clearRect(0, 0, W, H)
    drawPreset(layer, l.preset, W, H, presetPhase(l.preset, frame, 30))
    g.globalCompositeOperation = COMPOSITE[l.blend ?? 'normal']
    g.globalAlpha = Math.min(1, Math.max(0, l.opacity ?? 1))
    g.drawImage(layer.canvas, 0, 0)
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 1
  }
}

/**
 * A small sample of an effect on made-up test pictures, drawn only when asked for. Transitions
 * and animated overlays play in a loop while the sample is open; nothing plays by itself.
 */
export function EffectSample({ sample, label = 'Sample' }: { sample: Sample; label?: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const key = JSON.stringify(sample)

  useEffect(() => {
    if (!open) return
    const g = canvas.current?.getContext('2d')
    if (!g) return
    if (sample.kind === 'filter') {
      drawFilter(g, sample.steps)
      return
    }
    const layerCanvas = document.createElement('canvas')
    layerCanvas.width = W
    layerCanvas.height = H
    const layer = layerCanvas.getContext('2d')!
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number): void => {
      raf = requestAnimationFrame(tick)
      const s = (now - t0) / 1000
      g.clearRect(0, 0, W, H)
      if (sample.kind === 'transition') {
        // Half a second on each picture, then the transition at its real length.
        const d = Math.max(0.1, sample.t.duration || 0.5)
        const at = s % (d + 1)
        drawTransition(g, sample.t, Math.min(1, Math.max(0, (at - 0.5) / d)))
      } else drawOverlays(g, layer, sample.looks, Math.floor(s * 30))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key])

  return (
    <span className="effect-sample">
      <button type="button" className="small" aria-expanded={open} title="Show this effect on a test picture (made up, not your media)" onClick={() => setOpen(!open)}>
        {open ? 'Hide sample' : label}
      </button>
      {open && <canvas ref={canvas} width={W} height={H} className="effect-sample-canvas" aria-label="Effect sample on a test picture" />}
    </span>
  )
}
