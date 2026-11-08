import { useEffect, useRef, useState } from 'react'
import { areaLines, areaReadout, dragArea, type AreaDragMode } from '../../../shared/montage/bgAreaDrag'
import { areaLabel, normalizeArea, type BgArea } from '../../../shared/montage/bgAreas'
import { layerList, layerName } from '../../../shared/montage/bgLayers'
import { gutterPx, panelRects, parseResolution } from '../../../shared/montage/layouts'
import { sceneFrames } from '../../../shared/montage/resolve'
import { SNAP_PX, type Guide } from '../../../shared/montage/textSnap'
import type { Project } from '../../../shared/types'
import { bgLayerOp } from '../store/bgLayerEdit'
import { endBgAreaEdit, useBgAreaActive, useBgLayerSel } from '../store/backgrounds'
import { cancelStep } from '../store/project'

interface Drag {
  mode: AreaDragMode
  id: number
  x0: number
  y0: number
  w: number
  h: number
  start: BgArea
  moved: boolean
  lines: ReturnType<typeof areaLines>
}

let dragIds = 0

/**
 * The area of the selected background layer on the Preview (G5): drag the label to move it, a corner to
 * resize it. Snaps to the frame, its centre and twelfths, the other areas and the panel cells (Alt: no snapping),
 * shows a live readout, Esc takes the drag back, and one drag is one undo step. Only the label and the corners take
 * the pointer, so clicking panels works as before.
 */
export function BgAreaHandles({ project: p, time }: { project: Project; time: number }): React.JSX.Element | null {
  const active = useBgAreaActive()
  const sel = useBgLayerSel()
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [guides, setGuides] = useState<Guide[]>([])
  const [live, setLive] = useState<BgArea | null>(null)
  const fps = p.render.fps
  const F = Math.floor(time * fps)
  const scene = p.arrangement.scenes.find((s) => {
    const r = sceneFrames(s, fps)
    return F >= r.f0 && F < r.f1
  })
  // The scope whose layers apply here: the scene's own stack when it has one, else the montage's.
  const own = scene?.effects?.background
  const scope = scene && own && own.mode === 'override' ? scene.id : 'project'
  const list = layerList(scope === 'project' ? p.render.effects?.background : own)
  const layer = list[sel]
  const area = normalizeArea(layer?.area)
  const shown = live ?? area

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      const d = drag.current
      if (d) {
        // Esc during a drag takes it back; the next Esc hides the handles.
        drag.current = null
        setGuides([])
        setLive(null)
        if (d.moved) cancelStep(`bgarea:${d.id}`)
        e.stopPropagation()
        return
      }
      endBgAreaEdit()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [active])

  if (!active || !scene || !layer || !area || !shown || layer.enabled === false) return null
  const locked = !!layer.locked
  const [W, H] = parseResolution(p.render.resolution)

  const begin = (mode: AreaDragMode) => (e: React.PointerEvent): void => {
    if (e.button !== 0 || locked || !root.current) return
    e.stopPropagation()
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    const r = root.current.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) return
    const others = list.map((l) => normalizeArea(l.area)).filter((a, i): a is BgArea => !!a && i !== sel)
    const cells = panelRects(scene.layout, W, H, gutterPx(p.render, W, H))
      .slice(0, scene.panels.length)
      .map((c) => ({ x: c.x / W, y: c.y / H, w: c.w / W, h: c.h / H }))
    drag.current = { mode, id: ++dragIds, x0: e.clientX, y0: e.clientY, w: r.width, h: r.height, start: area, moved: false, lines: areaLines(others, cells) }
  }
  const move = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.abs(e.clientX - d.x0) + Math.abs(e.clientY - d.y0) < 3) return
    d.moved = true
    const r = dragArea(d.start, d.mode, (e.clientX - d.x0) / d.w, (e.clientY - d.y0) / d.h, d.lines, { x: SNAP_PX / d.w, y: SNAP_PX / d.h }, e.altKey)
    const next = normalizeArea(r.area) ?? d.start
    setGuides(r.guides)
    setLive(next)
    const err = bgLayerOp('Move background area', { op: 'background.setLayer', args: { scope, index: sel, areaX: next.x, areaY: next.y, areaW: next.w, areaH: next.h } }, `bgarea:${d.id}`)
    if (err) drag.current = null
  }
  const end = (): void => {
    drag.current = null
    setGuides([])
    setLive(null)
  }
  const pct = (v: number): string => `${v * 100}%`
  return (
    <div ref={root} className="bg-area-edit" aria-hidden={false} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div
        className={`bg-area-box${locked ? ' locked' : ''}`}
        style={{ position: 'absolute', left: pct(shown.x), top: pct(shown.y), width: pct(shown.w), height: pct(shown.h), border: '2px dashed #4fc3f7', boxSizing: 'border-box', pointerEvents: 'none' }} /* design-check-allow: fixed-contrast overlay drawn over arbitrary video */
      >
        <span
          className="bg-area-grip"
          role="button"
          aria-label={`${layerName(layer, sel)}: ${areaLabel(shown)}. Drag to move the area`}
          title={locked ? 'The layer is locked' : 'Drag to move this background area (Alt: no snapping, Esc: cancel)'}
          style={{ position: 'absolute', left: 0, top: 0, padding: '1px 6px', background: '#4fc3f7', color: '#000', fontSize: 11, cursor: locked ? 'default' : 'move', pointerEvents: 'auto', whiteSpace: 'nowrap' }} /* design-check-allow: fixed-contrast overlay drawn over arbitrary video */
          onPointerDown={begin('move')}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {layerName(layer, sel)} · {areaLabel(shown)}
          {drag.current?.moved ? ` · ${areaReadout(shown, W, H)}` : ''}
        </span>
        {!locked &&
          (['nw', 'ne', 'sw', 'se'] as const).map((m) => (
            <span
              key={m}
              className={`bg-area-corner ${m}`}
              aria-label={`Resize area (${m})`}
              style={{
                position: 'absolute',
                width: 12,
                height: 12,
                background: '#4fc3f7', // design-check-allow: fixed-contrast overlay drawn over arbitrary video
                border: '1px solid #000', // design-check-allow: fixed-contrast overlay drawn over arbitrary video
                pointerEvents: 'auto',
                cursor: m === 'nw' || m === 'se' ? 'nwse-resize' : 'nesw-resize',
                left: m.endsWith('w') ? -6 : undefined,
                right: m.endsWith('e') ? -6 : undefined,
                top: m.startsWith('n') ? -6 : undefined,
                bottom: m.startsWith('s') ? -6 : undefined
              }}
              onPointerDown={begin(m)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
            />
          ))}
      </div>
      {guides.map((g, i) => (
        <div key={i} style={{ /* design-check-allow: snap-guide colour over arbitrary video */ position: 'absolute', background: '#ff4081', pointerEvents: 'none', ...(g.axis === 'x' ? { left: pct(g.at), top: 0, bottom: 0, width: 1 } : { top: pct(g.at), left: 0, right: 0, height: 1 }) }} />
      ))}
    </div>
  )
}
