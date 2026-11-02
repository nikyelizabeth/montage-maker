import { useLayoutEffect, useRef, useState } from 'react'
import { layerFrames, layerItem } from '../../../shared/montage/layers'
import { parseResolution } from '../../../shared/montage/layouts'
import type { Layer, TextScript } from '../../../shared/montage/model'
import { cueAt, SAFE_AREAS, scriptCues } from '../../../shared/montage/text'
import type { Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { setLayer, targetFraction, useLayerSelection } from '../store/layers'
import { setText, useSafeAreas } from '../store/texts'
import type { Cover } from './PreviewPanels'

interface Props {
  project: Project
  /** The preview's time (seconds). */
  time: number
  /** The handles cover exactly this (it may be letterboxed inside the stage). */
  canvas: React.RefObject<HTMLCanvasElement | null>
  /** A click on the picture at (fx, fy), 0..1, with the texts and overlays covering that point (top first). */
  onPoint: (fx: number, fy: number, covers: Cover[], e: { altKey: boolean }) => void
  onKey: (e: React.KeyboardEvent) => void
  /** Drawn under the selected box (selected panels' outlines). */
  children?: React.ReactNode
}

/** Something with a box on the preview: an overlay layer or a text. */
type Boxed = { kind: 'layer'; item: Layer } | { kind: 'text'; item: TextScript }

type Drag = { kind: 'move' | 'size'; id: number; x0: number; y0: number; start: Boxed; w: number; h: number; moved: boolean }

let dragIds = 0

/**
 * Everything the preview picks from: the selected overlay's or text's box (drag inside to move it,
 * drag the corner to resize it; layers keep their proportions unless Shift is held) and clicks on
 * the picture, which go to `onPoint` with the texts and overlays showing under the point (texts
 * first, as they're drawn on top) to select one of them or the clip underneath. Starting a move
 * or resize pauses playback on the current frame. Optional title- and action-safe guides.
 */
export function LayerHandles({ project: p, time, canvas, onPoint, onKey, children }: Props): React.JSX.Element | null {
  const sel = useLayerSelection()
  const safe = useSafeAreas()
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0 })
  const [W, H] = parseResolution(p.render.resolution)
  useLayoutEffect(() => {
    const c = canvas.current
    if (!c) return
    // The canvas letterboxes the picture (object-fit: contain) when its box has another shape
    // (focus mode, full screen): cover only the picture, so clicks and handles land on it.
    const update = (): void => {
      const k = Math.min(c.offsetWidth / W, c.offsetHeight / H)
      const width = W * k
      const height = H * k
      setBox({ left: c.offsetLeft + (c.offsetWidth - width) / 2, top: c.offsetTop + (c.offsetHeight - height) / 2, width, height })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(c)
    if (c.parentElement) ro.observe(c.parentElement)
    return () => ro.disconnect()
  }, [canvas, W, H])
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

  /** A click at a client point: what covers it, then the panels (`onPoint`). */
  const pickAt = (clientX: number, clientY: number, altKey: boolean): void => {
    if (!root.current) return
    const r = root.current.getBoundingClientRect()
    if (!r.width || !r.height) return
    const fx = (clientX - r.left) / r.width
    const fy = (clientY - r.top) / r.height
    if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return
    const covers: Cover[] = []
    for (const b of all) {
      const l = b.item
      if (l.hidden || !showing(b)) continue
      const t = targetFraction(p, l)
      if (!t) continue
      const x = t.x + l.x * t.w
      const y = t.y + l.y * t.h
      if (fx >= x && fx <= x + l.w * t.w && fy >= y && fy <= y + l.h * t.h) covers.push({ id: l.id, name: l.name, kind: b.kind })
    }
    onPoint(fx, fy, covers, { altKey })
  }
  const pick = (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    root.current?.focus({ preventScroll: true })
    pickAt(e.clientX, e.clientY, e.altKey)
  }

  const t = selected ? targetFraction(p, selected.item) : null
  const begin = (kind: Drag['kind']) => (e: React.PointerEvent): void => {
    // Alt+click selects what lies underneath (the picture's own click handler).
    if (!selected || e.button !== 0 || e.altKey || !root.current || !t) return
    e.stopPropagation()
    e.preventDefault()
    root.current.focus({ preventScroll: true })
    if (selected.item.locked) {
      // A locked box can't move; a click on it still picks what's underneath.
      pickAt(e.clientX, e.clientY, false)
      return
    }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    const r = root.current.getBoundingClientRect()
    drag.current = { kind, id: ++dragIds, x0: e.clientX, y0: e.clientY, start: selected, w: r.width * t.w, h: r.height * t.h, moved: false }
  }
  const moveTo = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d) return
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x0) + Math.abs(e.clientY - d.y0) < 3) return
      // A transform starts: playback stops on the current frame.
      d.moved = true
      const eng = activePreview()
      if (eng?.getState().playing) eng.pause()
    }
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
  const end = (e: React.PointerEvent): void => {
    const d = drag.current
    drag.current = null
    // A click on the selected box without dragging: the next thing down at that point.
    if (d && !d.moved && e.type === 'pointerup' && d.kind === 'move') pickAt(e.clientX, e.clientY, false)
  }

  const item = selected?.item
  const rotation = selected?.kind === 'layer' ? selected.item.rotation : undefined
  return (
    <div
      className="layer-handles"
      ref={root}
      style={box}
      tabIndex={0}
      role="application"
      aria-label="Preview picture. Click a panel to select its clip, or a text or overlay. Arrow keys move between panels, Enter shows the selection's actions, Esc closes them."
      onPointerDown={pick}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
    >
      {safe && (
        <>
          <div className="safe-area action" style={inset(SAFE_AREAS.action)} title="Action-safe area" />
          <div className="safe-area title" style={inset(SAFE_AREAS.title)} title="Title-safe area" />
        </>
      )}
      {children}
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
