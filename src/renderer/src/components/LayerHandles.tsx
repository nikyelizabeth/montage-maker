import { useLayoutEffect, useRef, useState } from 'react'
import { layerFrames, layerItem } from '../../../shared/montage/layers'
import type { Layer, TextScript } from '../../../shared/montage/model'
import { cueAt, SAFE_AREAS, scriptCues } from '../../../shared/montage/text'
import type { Project } from '../../../shared/types'
import { selectLayer, setLayer, targetFraction, useLayerSelection } from '../store/layers'
import { setText, useSafeAreas } from '../store/texts'

interface Props {
  project: Project
  /** The preview's time (seconds). */
  time: number
  /** The handles cover exactly this (it may be letterboxed inside the stage). */
  canvas: React.RefObject<HTMLCanvasElement | null>
}

/** Something with a box on the preview: an overlay layer or a text. */
type Boxed = { kind: 'layer'; item: Layer } | { kind: 'text'; item: TextScript }

type Drag = { kind: 'move' | 'size'; id: number; x0: number; y0: number; start: Boxed; w: number; h: number }

let dragIds = 0

/**
 * The selected overlay's or text's box on the preview: drag inside to move it, drag the corner to
 * resize it (layers keep their proportions unless Shift is held). Clicking something showing
 * selects it (texts first, as they're drawn on top). Optional title- and action-safe guides.
 */
export function LayerHandles({ project: p, time, canvas }: Props): React.JSX.Element | null {
  const sel = useLayerSelection()
  const safe = useSafeAreas()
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
  const texts = p.arrangement.texts ?? []
  const F = Math.floor(time * p.render.fps + 1e-6)

  const showing = (b: Boxed): boolean => {
    if (b.kind === 'text') return !!cueAt(scriptCues(b.item, p.arrangement, p.render.fps), F)
    const f = layerFrames(b.item, p.arrangement, p.render.fps, layerItem(p, b.item))
    return !!f && F >= f.f0 && F < f.f1
  }
  // Top first: texts (last drawn first), then layers.
  const all: Boxed[] = [...[...texts].reverse().map((item): Boxed => ({ kind: 'text', item })), ...[...layers].reverse().map((item): Boxed => ({ kind: 'layer', item }))]
  const selected = all.find((b) => b.item.id === sel && !b.item.hidden) ?? null

  const pick = (e: React.PointerEvent): void => {
    if (e.button !== 0 || !root.current) return
    const r = root.current.getBoundingClientRect()
    const fx = (e.clientX - r.left) / r.width
    const fy = (e.clientY - r.top) / r.height
    for (const b of all) {
      const l = b.item
      if (l.hidden || !showing(b)) continue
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

  const t = selected ? targetFraction(p, selected.item) : null
  const begin = (kind: Drag['kind']) => (e: React.PointerEvent): void => {
    if (!selected || selected.item.locked || e.button !== 0 || !root.current || !t) return
    e.stopPropagation()
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    const r = root.current.getBoundingClientRect()
    drag.current = { kind, id: ++dragIds, x0: e.clientX, y0: e.clientY, start: selected, w: r.width * t.w, h: r.height * t.h }
  }
  const moveTo = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.x0) / d.w
    const dy = (e.clientY - d.y0) / d.h
    const l = d.start.item
    const isText = d.start.kind === 'text'
    const apply = (patch: Partial<Layer & TextScript>, label: string): void => {
      if (isText) setText(l.id, patch, label.replace('layer', 'text'), `drag:${d.id}`)
      else setLayer(l.id, patch, label, `drag:${d.id}`)
    }
    if (d.kind === 'move') apply({ x: l.x + dx, y: l.y + dy }, 'Move layer')
    else {
      let w = Math.max(0.01, l.w + dx)
      let h = Math.max(0.01, l.h + dy)
      if (!isText && !e.shiftKey && l.w > 0 && l.h > 0) {
        const k = Math.max(w / l.w, h / l.h)
        w = l.w * k
        h = l.h * k
      }
      apply({ w, h }, 'Resize layer')
    }
  }
  const end = (): void => {
    drag.current = null
  }

  const item = selected?.item
  const rotation = selected?.kind === 'layer' ? selected.item.rotation : undefined
  return (
    <div className="layer-handles" ref={root} style={box} onPointerDown={pick}>
      {safe && (
        <>
          <div className="safe-area action" style={inset(SAFE_AREAS.action)} title="Action-safe area" />
          <div className="safe-area title" style={inset(SAFE_AREAS.title)} title="Title-safe area" />
        </>
      )}
      {item && t && (
        <div
          className={`layer-box ${selected!.kind === 'text' ? 'text-box' : ''} ${item.locked ? 'locked' : ''} ${showing(selected!) ? '' : 'off-time'}`}
          style={{
            left: `${(t.x + item.x * t.w) * 100}%`,
            top: `${(t.y + item.y * t.h) * 100}%`,
            width: `${item.w * t.w * 100}%`,
            height: `${item.h * t.h * 100}%`,
            transform: rotation ? `rotate(${rotation}deg)` : undefined
          }}
          title={item.locked ? `${item.name} (locked)` : `${item.name}: drag to move, drag the corner to resize${selected!.kind === 'layer' ? ' (Shift: free)' : ''}`}
          onPointerDown={begin('move')}
          onPointerMove={moveTo}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {!item.locked && <span className="layer-corner" aria-hidden onPointerDown={begin('size')} onPointerMove={moveTo} onPointerUp={end} onPointerCancel={end} />}
        </div>
      )}
    </div>
  )
}

const inset = (m: number): React.CSSProperties => ({ left: `${m * 100}%`, top: `${m * 100}%`, right: `${m * 100}%`, bottom: `${m * 100}%` })
