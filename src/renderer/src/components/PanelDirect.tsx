import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { baseOf, dragPanel, editedLayout, rawRects, withRect, type Edges } from '../../../shared/montage/layoutEdit'
import { parseResolution, type PxRect } from '../../../shared/montage/layouts'
import { DIRECT_HANDLES, dragStarted, handleBoxes } from '../../../shared/montage/panelDirect'
import type { Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { cancelStep, getState } from '../store/project'
import { setSceneLayout } from '../store/sceneLayout'

/** Snap distance on screen, in CSS pixels (as layout editing). */
const SNAP_PX = 8

interface Drag {
  id: number
  sceneId: string
  cell: number
  edges: Edges
  x0: number
  y0: number
  /** The picture's box on screen when the press began. */
  box: DOMRect
  start: PxRect[]
  last: PxRect
  key: string
  started: boolean
  wasGenerated: boolean
  /** A press on the body that never became a drag: a plain click (picks what lies there). */
  click?: () => void
}

let drags = 0

/**
 * Handles on the selected panel of the Preview (spec §22 layout editing, made direct): eight handles
 * resize the panel, dragging its body moves it, a plain click still only selects. It reuses the
 * layout editor's maths (`dragPanel`: snapping to the frame, centre, other panels and the twelfths
 * grid; Alt: none), shows the size while dragging, Esc takes the drag back, each drag is one undo
 * step and a built-in layout becomes custom for the scene (with a short note; Reset puts it back).
 * `target` is the selected panel (null: none); `show` is false while playing or in another mode.
 */
export function usePanelDirect(p: Project, target: { sceneId: string; cell: number } | null, show: boolean) {
  const [W, H] = parseResolution(p.render.resolution)
  const [live, setLive] = useState<PxRect | null>(null)
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] })
  const [note, setNote] = useState<string | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const off = useRef<(() => void) | null>(null)
  const noteTimer = useRef<number | null>(null)

  const scene = target ? p.arrangement.scenes.find((s) => s.id === target.sceneId) : undefined
  const rects = useMemo(() => (scene ? rawRects(scene.layout, W, H) : []), [scene, W, H])
  const n = scene ? Math.min(scene.panels.length, rects.length) : 0
  const rect = target && target.cell >= 0 && target.cell < n ? rects[target.cell] : undefined
  const on = show && !!rect

  // The panel's size on screen decides the handle size (small panels get small handles).
  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    const update = (): void => setSize({ w: el.offsetWidth, h: el.offsetHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [on])

  const stop = (): void => {
    off.current?.()
    off.current = null
    drag.current = null
    setLive(null)
    setGuides({ x: [], y: [] })
  }
  // Selection moved, mode changed or unmounted: a drag in progress is let go (what it did stays).
  useEffect(() => {
    if (!on && drag.current) stop()
  }, [on])
  useEffect(
    () => () => {
      stop()
      if (noteTimer.current) window.clearTimeout(noteTimer.current)
    },
    []
  )

  const flash = (msg: string): void => {
    setNote(msg)
    if (noteTimer.current) window.clearTimeout(noteTimer.current)
    noteTimer.current = window.setTimeout(() => setNote(null), 5000)
  }

  const begin = (e: React.PointerEvent, edges: Edges, click?: () => void): void => {
    if (!target || !on || e.button !== 0) return
    const root = (e.currentTarget as HTMLElement).closest<HTMLElement>('.layer-handles')
    const box = root?.getBoundingClientRect()
    const proj = getState().project
    const sc = proj.arrangement.scenes.find((s) => s.id === target.sceneId)
    if (!box || !box.width || !box.height || !sc) return
    const start = rawRects(sc.layout, W, H)
    if (target.cell >= Math.min(sc.panels.length, start.length)) return
    const d: Drag = {
      id: e.pointerId,
      sceneId: sc.id,
      cell: target.cell,
      edges,
      x0: e.clientX,
      y0: e.clientY,
      box,
      start,
      last: start[target.cell],
      key: `pdirect:${++drags}`,
      started: false,
      wasGenerated: !baseOf(sc.layout),
      click
    }
    stop()
    drag.current = d
    const kx = W / box.width
    const ky = H / box.height

    const move = (ev: PointerEvent): void => {
      if (ev.pointerId !== d.id || drag.current !== d) return
      if (!d.started) {
        if (!dragStarted(ev.clientX - d.x0, ev.clientY - d.y0)) return
        d.started = true
        const eng = activePreview()
        if (eng?.getState().playing) eng.pause()
      }
      const cur = getState().project.arrangement.scenes.find((s) => s.id === d.sceneId)
      if (!cur) return
      const res = dragPanel(d.start, d.cell, d.edges, (ev.clientX - d.x0) * kx, (ev.clientY - d.y0) * ky, { W, H, snap: !ev.altKey, tol: SNAP_PX * kx }, Math.min(cur.panels.length, d.start.length))
      setGuides((g) => (g.x.join() === res.guides.x.join() && g.y.join() === res.guides.y.join() ? g : res.guides))
      setLive(res.rect)
      const r = res.rect
      if (r.x === d.last.x && r.y === d.last.y && r.w === d.last.w && r.h === d.last.h) return
      d.last = r
      const resize = !!(d.edges.l || d.edges.r || d.edges.t || d.edges.b)
      const next = withRect(d.start, d.cell, r) ?? d.start
      setSceneLayout(d.sceneId, editedLayout(cur.layout, next, W, H), resize ? 'Resize panel' : 'Move panel', d.key, true)
    }
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== d.id || drag.current !== d) return
      const finished = ev.type === 'pointerup'
      stop()
      if (!d.started) {
        if (finished) d.click?.()
        return
      }
      const s = d.start[d.cell]
      // Dragged back to where it started: no step at all.
      if (d.last.x === s.x && d.last.y === s.y && d.last.w === s.w && d.last.h === s.h) cancelStep(d.key)
      else if (finished && d.wasGenerated) flash('This scene\'s layout is now custom (this scene only). Reset layout in Scene layout puts it back.')
    }
    const key = (ev: KeyboardEvent): void => {
      if (ev.key !== 'Escape' || drag.current !== d) return
      // Esc during a drag puts the panel back and leaves nothing in the history.
      ev.preventDefault()
      ev.stopPropagation()
      stop()
      if (d.started) cancelStep(d.key)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', key, true)
    off.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', key, true)
    }
  }

  /** True when a point (0..1 of the picture) lies on the selected panel, where a press can move it. */
  const bodyAt = (fx: number, fy: number): boolean => {
    if (!on || !rect) return false
    const x = fx * W
    const y = fy * H
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h
  }
  /** A press on the picture over the selected panel: a drag moves it; without a drag `click` runs. Returns true when taken. */
  const bodyDown = (e: React.PointerEvent, click: () => void): boolean => {
    if (e.button !== 0 || !on) return false
    e.preventDefault()
    begin(e, {}, click)
    return !!drag.current
  }

  const pct = (r: PxRect): React.CSSProperties => ({ left: `${(r.x / W) * 100}%`, top: `${(r.y / H) * 100}%`, width: `${(r.w / W) * 100}%`, height: `${(r.h / H) * 100}%` })
  const boxes = size.w && size.h ? handleBoxes(size.w, size.h) : []
  const dragging = !!drag.current && drag.current.started

  const view = (
    <>
      {on && rect && (
        <div ref={frame} className="pdirect-frame" style={pct(rect)} data-pdirect="frame">
          {live && dragging && (
            <span className="layout-size" aria-hidden>
              {live.w.toLocaleString()} × {live.h.toLocaleString()}
            </span>
          )}
          {boxes.map((b) => {
            const h = DIRECT_HANDLES.find((x) => x.id === b.id)!
            return (
              <span
                key={b.id}
                className={`pdirect-handle ${b.id}`}
                data-pdirect-handle={b.id}
                style={{ left: b.x, top: b.y, width: b.w, height: b.h, cursor: h.cursor }}
                title={`Drag the ${h.label} to resize this panel`}
                aria-hidden
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  e.stopPropagation()
                  e.preventDefault()
                  begin(e, h.edges)
                }}
              />
            )
          })}
        </div>
      )}
      {on &&
        guides.x.map((x) => <div key={`x${x}`} className="snap-guide x" style={{ left: `${(x / W) * 100}%` }} aria-hidden />)}
      {on &&
        guides.y.map((y) => <div key={`y${y}`} className="snap-guide y" style={{ top: `${(y / H) * 100}%` }} aria-hidden />)}
      {note && (
        <div className="preview-badge" role="status" onPointerDown={(e) => (e.stopPropagation(), setNote(null))}>
          {note}
        </div>
      )}
    </>
  )

  return { view, bodyAt, bodyDown, active: on }
}
