import { useLayoutEffect, useRef, useState } from 'react'
import { layerFrames, layerItem } from '../../../shared/montage/layers'
import type { Layer } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'
import { selectLayer, setLayer, targetFraction, useLayerSelection } from '../store/layers'

interface Props {
  project: Project
  /** The preview's time (seconds). */
  time: number
  /** The handles cover exactly this (it may be letterboxed inside the stage). */
  canvas: React.RefObject<HTMLCanvasElement | null>
}

type Drag = { kind: 'move' | 'size'; id: number; x0: number; y0: number; start: Layer; w: number; h: number; free: boolean }

let dragIds = 0

/**
 * The selected overlay's box on the preview: drag inside to move it, drag the corner to resize it
 * (Shift: without keeping its proportions). Clicking a layer that is showing selects it.
 */
export function LayerHandles({ project: p, time, canvas }: Props): React.JSX.Element | null {
  const sel = useLayerSelection()
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0 })
  useLayoutEffect(() => {
    const c = canvas.current
    if (!c) return
    const update = (): void => setBox({ left: c.offsetLeft, top: c.offsetTop, width: c.offsetWidth, height: c.offsetHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(c)
    if (c.parentElement) ro.observe(c.parentElement)
    return () => ro.disconnect()
  }, [canvas])
  const layers = p.arrangement.layers ?? []
  const layer = layers.find((l) => l.id === sel && !l.hidden)
  const F = Math.floor(time * p.render.fps + 1e-6)

  const showing = (l: Layer): boolean => {
    const f = layerFrames(l, p.arrangement, p.render.fps, layerItem(p, l))
    return !!f && F >= f.f0 && F < f.f1
  }

  const pick = (e: React.PointerEvent): void => {
    if (e.button !== 0 || !root.current) return
    const r = root.current.getBoundingClientRect()
    const fx = (e.clientX - r.left) / r.width
    const fy = (e.clientY - r.top) / r.height
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i]
      if (l.hidden || !showing(l)) continue
      const t = targetFraction(p, l)
      if (!t) continue
      const x = t.x + l.x * t.w
      const y = t.y + l.y * t.h
      if (fx >= x && fx <= x + l.w * t.w && fy >= y && fy <= y + l.h * t.h) {
        selectLayer(l.id)
        return
      }
    }
  }

  const t = layer ? targetFraction(p, layer) : null
  const begin = (kind: Drag['kind']) => (e: React.PointerEvent): void => {
    if (!layer || layer.locked || e.button !== 0 || !root.current || !t) return
    e.stopPropagation()
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    const r = root.current.getBoundingClientRect()
    drag.current = { kind, id: ++dragIds, x0: e.clientX, y0: e.clientY, start: layer, w: r.width * t.w, h: r.height * t.h, free: e.shiftKey }
  }
  const moveTo = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.x0) / d.w
    const dy = (e.clientY - d.y0) / d.h
    const l = d.start
    if (d.kind === 'move') setLayer(l.id, { x: l.x + dx, y: l.y + dy }, 'Move layer', `drag:${d.id}`)
    else {
      let w = Math.max(0.01, l.w + dx)
      let h = Math.max(0.01, l.h + dy)
      if (!e.shiftKey && l.w > 0 && l.h > 0) {
        const k = Math.max(w / l.w, h / l.h)
        w = l.w * k
        h = l.h * k
      }
      setLayer(l.id, { w, h }, 'Resize layer', `drag:${d.id}`)
    }
  }
  const end = (): void => {
    drag.current = null
  }

  return (
    <div className="layer-handles" ref={root} style={box} onPointerDown={pick}>
      {layer && t && (
        <div
          className={`layer-box ${layer.locked ? 'locked' : ''} ${showing(layer) ? '' : 'off-time'}`}
          style={{
            left: `${(t.x + layer.x * t.w) * 100}%`,
            top: `${(t.y + layer.y * t.h) * 100}%`,
            width: `${layer.w * t.w * 100}%`,
            height: `${layer.h * t.h * 100}%`,
            transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined
          }}
          title={layer.locked ? `${layer.name} (locked)` : `${layer.name}: drag to move, drag the corner to resize (Shift: free)`}
          onPointerDown={begin('move')}
          onPointerMove={moveTo}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {!layer.locked && (
            <span className="layer-corner" aria-hidden onPointerDown={begin('size')} onPointerMove={moveTo} onPointerUp={end} onPointerCancel={end} />
          )}
        </div>
      )}
    </div>
  )
}
