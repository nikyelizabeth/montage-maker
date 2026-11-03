import { useEffect, useMemo, useRef, useState } from 'react'
import { baseOf, dragPanel, editedLayout, rawRects, withRect, type Edges } from '../../../shared/montage/layoutEdit'
import { layoutLabel, type PxRect } from '../../../shared/montage/layouts'
import type { Project } from '../../../shared/types'
import { scenesAt } from '../../../shared/montage/previewHit'
import { nudgeKey } from '../../../shared/montage/textSnap'
import { activePreview } from '../preview/active'
import { cancelStep, getState } from '../store/project'
import { applyLayoutToAll, resetSceneLayout, scenesSharing, setSceneLayout, useLayoutEditRequest } from '../store/sceneLayout'
import { isHidden } from '../../../shared/montage/panelOpacity'
import { PanelVisibility } from './PanelVisibility'

/** Snap distance on screen, in CSS pixels. */
const SNAP_PX = 8
/** Above this many panels only the selected panel shows its number. */
const NUMBERED = 16

const HANDLES: { id: string; edges: Edges; label: string }[] = [
  { id: 'tl', edges: { t: true, l: true }, label: 'top-left corner' },
  { id: 't', edges: { t: true }, label: 'top edge' },
  { id: 'tr', edges: { t: true, r: true }, label: 'top-right corner' },
  { id: 'r', edges: { r: true }, label: 'right edge' },
  { id: 'br', edges: { b: true, r: true }, label: 'bottom-right corner' },
  { id: 'b', edges: { b: true }, label: 'bottom edge' },
  { id: 'bl', edges: { b: true, l: true }, label: 'bottom-left corner' },
  { id: 'l', edges: { l: true }, label: 'left edge' }
]

interface Drag {
  id: number
  i: number
  edges: Edges
  x0: number
  y0: number
  /** The panels when the drag started (output pixels). */
  start: PxRect[]
  /** The rectangle last written, to skip writes that change nothing. */
  last: PxRect
  key: string
}

let drags = 0

/**
 * Scene-layout editing mode in the preview (spec §22): every panel of one scene shows its
 * rectangle; drag a panel to move it, its edges or corners to resize it (handles on the selected
 * panel only, so 64 panels stay usable). Snaps to the frame's edges and centre, the other panels'
 * edges and an even grid (Alt: no snapping); arrow keys nudge (Shift: 10 pixels), Tab picks the
 * next panel. Esc during a drag takes that drag back; Esc, Enter or Done leaves the mode and keeps
 * the changes. Each drag (or burst of nudges) is one undo step. The handles are part of the page
 * only, never of the picture or the export.
 */
export function useLayoutEdit(p: Project, frame: number) {
  const [sceneId, setSceneId] = useState<string | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] })
  const [note, setNote] = useState<string | null>(null)
  /** The rectangle of the panel being dragged (live size readout). */
  const [live, setLive] = useState<PxRect | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [W, H] = p.render.resolution.split('x').map(Number)
  const fps = p.render.fps
  const scene = sceneId ? p.arrangement.scenes.find((s) => s.id === sceneId) : undefined
  const rects = useMemo(() => (scene ? rawRects(scene.layout, W, H) : []), [scene, W, H])
  const n = scene ? Math.min(scene.panels.length, rects.length) : 0

  const nowFrame = (): number => {
    const eng = activePreview()
    return eng ? Math.floor(eng.now() * fps + 1e-6) : frame
  }

  /** Opens the mode for a scene (or the one at the playhead), or says why it can't. */
  const start = (id: string | null, cell?: number): boolean => {
    const eng = activePreview()
    if (eng?.getState().playing) eng.pause()
    const at = scenesAt(p.arrangement, fps, nowFrame())
    const target = id ? p.arrangement.scenes.find((s) => s.id === id) : p.arrangement.scenes[at[0]?.index ?? -1]
    if (!target) {
      setNote('There is no scene at the playhead to edit.')
      return false
    }
    if (!target.panels.length) {
      setNote('This scene has no panels to arrange. Move the playhead to a scene with panels.')
      return false
    }
    setNote(null)
    setSel(cell !== undefined && cell >= 0 && cell < target.panels.length ? cell : null)
    setSceneId(target.id)
    requestAnimationFrame(() => layer.current?.focus({ preventScroll: true }))
    return true
  }

  /** Leaves the mode; what was changed stays (a drag still held keeps what it did). */
  const finish = (why?: string): void => {
    drag.current = null
    setSceneId(null)
    setSel(null)
    setGuides({ x: [], y: [] })
    setNote(why ?? null)
  }

  // Requests from the Layout section.
  const req = useLayoutEditRequest()
  const seen = useRef(req?.n ?? 0)
  useEffect(() => {
    if (!req || req.n === seen.current) return
    seen.current = req.n
    start(req.sceneId, req.cell)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req])

  // The scene gone, playback started or the playhead moved off the scene: the mode ends (changes kept).
  useEffect(() => {
    if (!sceneId) return
    if (!scene || !scene.panels.length) return finish()
    const eng = activePreview()
    if (eng?.getState().playing) return finish()
    if (!scenesAt(p.arrangement, fps, nowFrame()).some((s) => p.arrangement.scenes[s.index]?.id === sceneId)) finish()
    else if (sel !== null && sel >= n) setSel(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, frame])

  const toOutput = (): { kx: number; ky: number; left: number; top: number } | null => {
    const r = layer.current?.getBoundingClientRect()
    if (!r || !r.width || !r.height) return null
    return { kx: W / r.width, ky: H / r.height, left: r.left, top: r.top }
  }

  const write = (next: PxRect[], key: string, sticky: boolean, label: string): void => {
    if (!scene) return
    setSceneLayout(scene.id, editedLayout(scene.layout, next, W, H), label, key, sticky)
  }

  const down = (e: React.PointerEvent): void => {
    e.stopPropagation()
    if (e.button !== 0 || !scene) return
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-panel]')
    layer.current?.focus({ preventScroll: true })
    if (!el) {
      setSel(null)
      return
    }
    e.preventDefault()
    const i = Number(el.dataset.panel)
    const h = (e.target as HTMLElement).closest<HTMLElement>('[data-edge]')?.dataset.edge
    const edges = HANDLES.find((x) => x.id === h)?.edges ?? {}
    setSel(i)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, i, edges, x0: e.clientX, y0: e.clientY, start: rects, last: rects[i], key: `layout:${++drags}` }
  }

  const move = (e: React.PointerEvent): void => {
    const d = drag.current
    const o = toOutput()
    if (!d || !o || d.id !== e.pointerId) return
    const res = dragPanel(d.start, d.i, d.edges, (e.clientX - d.x0) * o.kx, (e.clientY - d.y0) * o.ky, { W, H, snap: !e.altKey, tol: SNAP_PX * o.kx }, n)
    setGuides((g) => (g.x.join() === res.guides.x.join() && g.y.join() === res.guides.y.join() ? g : res.guides))
    const r = res.rect
    setLive(r)
    if (r.x === d.last.x && r.y === d.last.y && r.w === d.last.w && r.h === d.last.h) return
    d.last = r
    const resize = d.edges.l || d.edges.r || d.edges.t || d.edges.b
    write(withRect(d.start, d.i, r) ?? d.start, d.key, true, resize ? 'Resize panel' : 'Move panel')
  }

  const up = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    setLive(null)
    setGuides({ x: [], y: [] })
    // Dragged back to where it started: no step at all.
    const s = d.start[d.i]
    if (d.last.x === s.x && d.last.y === s.y && d.last.w === s.w && d.last.h === s.h) cancelStep(d.key)
  }

  const key = (e: React.KeyboardEvent): void => {
    // Keys in the panel's opacity and delete controls are theirs (arrows move the slider, not the panel).
    if (!scene || (e.target as HTMLElement).closest('.panel-visibility')) return
    const plain = !e.ctrlKey && !e.altKey && !e.metaKey
    if (e.key === 'Escape') {
      const d = drag.current
      if (d) {
        drag.current = null
        setLive(null)
        setGuides({ x: [], y: [] })
        cancelStep(d.key)
      } else finish()
    } else if (e.key === 'Enter' && plain) finish()
    else if (e.key === 'Tab' && plain && n) setSel((s) => (s === null ? (e.shiftKey ? n - 1 : 0) : (s + (e.shiftKey ? n - 1 : 1)) % n))
    else {
      const k = plain && sel !== null && !drag.current ? nudgeKey(e.key, e.shiftKey) : null
      if (!k) return
      const dx = Math.sign(k.dx) * Math.max(2, Math.round(Math.abs(k.dx) / 2) * 2)
      const dy = Math.sign(k.dy) * Math.max(2, Math.round(Math.abs(k.dy) / 2) * 2)
      // From the stored layout, not this render's: presses can come faster than renders.
      const live = getState().project.arrangement.scenes.find((s) => s.id === scene.id)
      if (!live) return
      const now = rawRects(live.layout, W, H)
      const r = dragPanel(now, sel!, {}, dx, dy, { W, H, snap: false, tol: 0 }, n).rect
      const next = withRect(now, sel!, r)
      if (next) setSceneLayout(scene.id, editedLayout(live.layout, next, W, H), 'Nudge panel', `layout-nudge:${scene.id}:${sel}`, false)
    }
    e.preventDefault()
    e.stopPropagation()
  }

  const pct = (r: PxRect): React.CSSProperties => ({ left: `${(r.x / W) * 100}%`, top: `${(r.y / H) * 100}%`, width: `${(r.w / W) * 100}%`, height: `${(r.h / H) * 100}%` })
  const base = scene ? baseOf(scene.layout) : null
  const origin = scene ? layoutLabel(base ?? scene.layout, W, H) : ''
  const sharing = scene && base ? scenesSharing(scene.id) : []
  const sceneNo = scene ? p.arrangement.scenes.filter((s) => !s.card).findIndex((s) => s.id === scene.id) + 1 : 0
  const many = p.arrangement.scenes.filter((s) => !s.card).length > 1
  const where = scene?.card ? `this ${scene.card.template ?? 'inserted'} scene` : many ? `scene ${sceneNo}` : 'the montage'
  // The bar sits at the bottom, or at the top while the selected panel is in the lower half.
  const picked = sel !== null ? rects[sel] : undefined
  const barTop = !!picked && picked.y + picked.h / 2 > H / 2

  const view = scene ? (
    <div
      ref={layer}
      className="framing-layer layout-edit-layer"
      tabIndex={0}
      role="application"
      aria-label={`Editing the layout of ${where}. Drag a panel to move it, its edges or corners to resize it; Alt turns snapping off. Tab picks a panel, arrow keys nudge it (Shift: 10 pixels). Esc during a drag takes it back; Esc or Enter leaves.`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onKeyDown={key}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {rects.slice(0, n).map((r, i) => (
        <div
          key={i}
          data-panel={i}
          className={`layout-box ${sel === i ? 'sel' : ''} ${isHidden(scene.panels[i]) ? 'hidden-panel' : ''}`}
          style={pct(r)}
          title={`Panel ${scene.panels[i].index + 1}: drag to move${sel === i ? ', drag an edge or corner to resize' : ' (click to show its resize handles)'}`}
        >
          {(sel === i || n <= NUMBERED) && <span className="layout-box-no">{scene.panels[i].index + 1}</span>}
          {sel === i && live && drag.current && (
            <span className="layout-size" aria-hidden>
              {live.w.toLocaleString()} × {live.h.toLocaleString()}
            </span>
          )}
          {sel === i && HANDLES.map((h) => <span key={h.id} className={`layout-handle ${h.id}`} data-edge={h.id} aria-hidden title={`Drag the ${h.label} to resize`} />)}
        </div>
      ))}
      {guides.x.map((x) => (
        <div key={`x${x}`} className="snap-guide x" style={{ left: `${(x / W) * 100}%` }} aria-hidden />
      ))}
      {guides.y.map((y) => (
        <div key={`y${y}`} className="snap-guide y" style={{ top: `${(y / H) * 100}%` }} aria-hidden />
      ))}
      <div
        className={`framing-bar layout-edit-bar ${barTop ? 'top' : ''}`}
        role="toolbar"
        aria-label="Scene layout"
        onPointerDown={(e) => e.stopPropagation()}
        title={base ? `A custom layout for ${where} only, made from ${origin}.` : `Moving or resizing a panel turns ${origin} into a custom layout for ${where} only; other scenes keep ${origin}.`}
      >
        <span className="small">
          Layout of <strong>{where}</strong> <span className="muted">{base ? `· custom from ${origin}, this scene only` : `· ${origin} · a change makes it custom for this scene`}</span>
        </span>
        {sharing.length > 0 && (
          <button
            title={`Give the ${sharing.length.toLocaleString()} other scene(s) that use ${origin} this same arrangement of panels (one undo step). Not done unless you ask.`}
            onClick={() => {
              const k = applyLayoutToAll(scene.id)
              setNote(`This layout now applies to ${(k + 1).toLocaleString()} scenes.`)
              layer.current?.focus({ preventScroll: true })
            }}
          >
            Apply to all {origin} scenes ({sharing.length.toLocaleString()} more)
          </button>
        )}
        <button
          disabled={!base}
          title={base ? `Put the panels back as the ${origin} layout has them (one undo step)` : 'The layout hasn\'t been changed here'}
          onClick={() => {
            resetSceneLayout(scene.id)
            layer.current?.focus({ preventScroll: true })
          }}
        >
          Reset layout
        </button>
        <button title="Leave layout editing; the changes stay (Esc or Enter)" onClick={() => finish()}>
          Done
        </button>
        {sel !== null && scene.panels[sel] && (
          <PanelVisibility
            key={scene.panels[sel].id}
            sceneId={scene.id}
            panelId={scene.panels[sel].id}
            onDeleted={(msg) => {
              setSel(null)
              setNote(msg)
              layer.current?.focus({ preventScroll: true })
            }}
          />
        )}
      </div>
      {note && (
        <div className="preview-badge layout-edit-note" role="status" onPointerDown={(e) => (e.stopPropagation(), setNote(null))}>
          {note}
        </div>
      )}
    </div>
  ) : null

  return { start, view, active: !!scene, note, clearNote: () => setNote(null) }
}
