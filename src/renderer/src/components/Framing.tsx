import { useEffect, useRef, useState } from 'react'
import { locate, type ClipRef } from '../../../shared/montage/edit'
import { canPan, nudgeShare, panView, shownRect, viewCrop, visibleRegion, widestView, zoomOf, zoomView, ZOOM_STEP } from '../../../shared/montage/framing'
import type { PxRect } from '../../../shared/montage/layouts'
import type { Rect } from '../../../shared/montage/model'
import type { PanelHit } from '../../../shared/montage/previewHit'
import { combineFlips, panelFraming, resolveFit } from '../../../shared/montage/resolve'
import { nudgeKey } from '../../../shared/montage/textSnap'
import { displayTitle } from '../../../shared/titles'
import type { Flip, MediaItem, Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { applyToRefs } from '../store/clipEdits'
import { cancelStep } from '../store/project'

/** One framing session: a clip being panned and zoomed inside its panel (spec §22). */
interface Session {
  /** Undo key: the whole session is one step, and Esc takes it back. */
  key: string
  ref: ClipRef
  itemId: string
  name: string
  panelNo: number
  /** Source size in pixels. */
  sw: number
  sh: number
  /** Cell in output pixels. */
  rect: PxRect
  flip: Flip
  /** Fit (the picture keeps its shape, with bars) or Fill (the panel's shape). */
  fill: boolean
  view: Rect
  /** The widest view of this shape (zoom 1). */
  base: Rect
  /** The output frame the session was opened on; moving the playhead ends it. */
  frame: number
  /** The clip's crop as last written by the session (JSON), to notice changes made elsewhere (Undo). */
  written: string
}

let sessions = 0

const cropJson = (r: Rect | null | undefined): string => JSON.stringify(r ?? null)

/**
 * Framing mode for one clip in the preview: drag pans the picture inside its panel (never past its
 * edges), the mouse wheel or +/- zooms about the pointer, arrows nudge (Shift: 10 output pixels).
 * Enter, Done or a click outside the panel keeps the framing; Esc or Cancel takes it back. The
 * whole session is one undo step and changes only this clip's crop. Locked media can't be framed,
 * and if the media locks while framing, the change is taken back.
 */
export function useFraming(p: Project, frame: number, media: Map<string, MediaItem>, mediaProblem?: (m: MediaItem) => string | null) {
  const [s, setS] = useState<Session | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const sRef = useRef<Session | null>(null)
  sRef.current = s
  const layer = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const [W, H] = p.render.resolution.split('x').map(Number)

  /** Opens framing for clip `i` of a panel hit, or says why it can't. Returns whether it opened. */
  const start = (hit: PanelHit, i: number): boolean => {
    const c = hit.clips[i]
    const at = c ? locate(p.arrangement, c.ref) : null
    const item = c?.sourceId ? media.get(c.sourceId) : undefined
    if (!c || !at || !c.sourceId) {
      setNote('There is no picture here to frame (a black filler or an empty panel).')
      return false
    }
    const problem = item ? (mediaProblem?.(item) ?? (item.missing ? 'Missing' : null)) : 'Missing'
    if (!item || problem) {
      setNote(`This clip's item is ${problem!.toLowerCase()}, so it can't be framed. Unlock or relink it, or replace it.`)
      return false
    }
    if (!(item.width > 0 && item.height > 0)) {
      setNote('This clip\'s picture size isn\'t known yet, so it can\'t be framed. Try again once the preview shows it.')
      return false
    }
    const eng = activePreview()
    if (eng?.getState().playing) eng.pause()
    const f0 = eng ? Math.floor(eng.now() * p.render.fps + 1e-6) : frame
    const f = panelFraming(p.render, p.panels[hit.panel.index])
    const view = visibleRegion(item.width, item.height, at.clip.crop, hit.rect.w, hit.rect.h, f.fit, f.focusX, f.focusY)
    const cropped = at.clip.crop ? { w: item.width * at.clip.crop.w, h: item.height * at.clip.crop.h } : { w: item.width, h: item.height }
    setNote(null)
    setS({
      key: `frame:${++sessions}`,
      ref: c.ref,
      itemId: item.id,
      name: displayTitle(item) || 'this clip',
      panelNo: hit.panel.index + 1,
      sw: item.width,
      sh: item.height,
      rect: hit.rect,
      flip: combineFlips(hit.panel.flip, at.clip.flip ?? 'none'),
      fill: resolveFit(f.fit, cropped.w, cropped.h, hit.rect.w, hit.rect.h) === 'cover',
      view,
      base: widestView(view),
      frame: f0,
      written: cropJson(at.clip.crop)
    })
    requestAnimationFrame(() => layer.current?.focus({ preventScroll: true }))
    return true
  }

  /** Shows a view and writes it as the clip's crop (merged into the session's one undo step). */
  const show = (view: Rect, crop: Rect | null = viewCrop(view)): void => {
    const cur = sRef.current
    if (!cur) return
    const json = cropJson(crop)
    const next = { ...cur, view, written: json }
    sRef.current = next
    setS(next)
    if (json !== cur.written) applyToRefs([cur.ref], { crop }, 'Frame clip', cur.key, true)
  }

  /** Leaves framing mode, keeping the framing or taking the whole session back. */
  const finish = (keep: boolean, why?: string): void => {
    const cur = sRef.current
    if (!cur) return
    sRef.current = null
    setS(null)
    drag.current = null
    if (!keep) cancelStep(cur.key)
    setNote(why ?? null)
  }

  // Changes made elsewhere end the session: Undo or another edit of the crop, the clip gone, the
  // playhead moved, or the media locked or went missing (then the uncommitted framing is taken back).
  useEffect(() => {
    const cur = sRef.current
    if (!cur) return
    const at = locate(p.arrangement, cur.ref)
    const item = media.get(cur.itemId)
    const problem = item ? (mediaProblem?.(item) ?? (item.missing ? 'Missing' : null)) : 'Missing'
    if (problem) finish(false, `Framing was cancelled: this clip's item is ${problem.toLowerCase()} now.`)
    else if (!at || at.clip.sourceId !== cur.itemId) finish(true)
    else if (cropJson(at.clip.crop) !== cur.written) finish(true)
    else {
      const eng = activePreview()
      const now = eng ? Math.floor(eng.now() * p.render.fps + 1e-6) : frame
      if (now !== cur.frame || eng?.getState().playing) finish(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, frame, media, mediaProblem])

  // The wheel zooms about the pointer (a native listener: React's wheel listeners can't stop scrolling).
  useEffect(() => {
    const el = layer.current
    if (!el || !s) return
    const wheel = (e: WheelEvent): void => {
      const cur = sRef.current
      if (!cur || !e.deltaY) return
      e.preventDefault()
      const pt = cellPoint(e.clientX, e.clientY)
      const at = (v: number | undefined): number => Math.min(1, Math.max(0, v ?? 0.5))
      show(zoomView(cur.view, e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, at(pt?.px), at(pt?.py), cur.flip))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.key])

  /**
   * A client point as 0..1 of the cell (`inCell`) and of the drawn picture (`px`, `py`, unclamped),
   * with the picture's size on screen (`pw`, `ph`): under Fit it is smaller than the cell.
   */
  function cellPoint(clientX: number, clientY: number): { inCell: boolean; px: number; py: number; pw: number; ph: number } | null {
    const cur = sRef.current
    const r = layer.current?.getBoundingClientRect()
    if (!cur || !r || !r.width || !r.height) return null
    const kx = r.width / W
    const ky = r.height / H
    const left = r.left + cur.rect.x * kx
    const top = r.top + cur.rect.y * ky
    const cx = (clientX - left) / (cur.rect.w * kx)
    const cy = (clientY - top) / (cur.rect.h * ky)
    const shown = shownRect(cur.view, cur.sw, cur.sh, cur.rect.w, cur.rect.h)
    const pw = shown.w * kx
    const ph = shown.h * ky
    return { inCell: cx >= 0 && cy >= 0 && cx <= 1 && cy <= 1, px: (clientX - left - shown.x * kx) / pw, py: (clientY - top - shown.y * ky) / ph, pw, ph }
  }

  const nothingToPan = (cur: Session): string => `Fit shows the whole picture, so there is nothing to pan. Zoom in first (mouse wheel or +), or choose Fill for panel ${cur.panelNo} in Panel settings.`

  const down = (e: React.PointerEvent): void => {
    e.stopPropagation()
    if (e.button !== 0) return
    const pt = cellPoint(e.clientX, e.clientY)
    if (!pt || !pt.inCell) {
      // A click outside the panel keeps the framing.
      finish(true)
      return
    }
    e.preventDefault()
    layer.current?.focus({ preventScroll: true })
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const move = (e: React.PointerEvent): void => {
    const d = drag.current
    const cur = sRef.current
    if (!d || !cur || d.id !== e.pointerId) return
    const pt = cellPoint(e.clientX, e.clientY)
    if (!pt) return
    const dx = (e.clientX - d.x) / pt.pw
    const dy = (e.clientY - d.y) / pt.ph
    d.x = e.clientX
    d.y = e.clientY
    if (!canPan(cur.view)) {
      if (!cur.fill) setNote(nothingToPan(cur))
      return
    }
    show(panView(cur.view, dx, dy, cur.flip))
  }
  const up = (e: React.PointerEvent): void => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }

  const key = (e: React.KeyboardEvent): void => {
    const cur = sRef.current
    if (!cur) return
    const plain = !e.ctrlKey && !e.altKey && !e.metaKey
    if (e.key === 'Escape') finish(false)
    else if (e.key === 'Enter' && plain) finish(true)
    else if (plain && (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_')) show(zoomView(cur.view, e.key === '+' || e.key === '=' ? ZOOM_STEP : 1 / ZOOM_STEP, 0.5, 0.5, cur.flip))
    else {
      const n = plain ? nudgeKey(e.key, e.shiftKey) : null
      if (!n) return
      if (!canPan(cur.view)) {
        if (!cur.fill) setNote(nothingToPan(cur))
      } else {
        const shown = shownRect(cur.view, cur.sw, cur.sh, cur.rect.w, cur.rect.h)
        const m = nudgeShare(n.dx, n.dy, shown.w, shown.h)
        show(panView(cur.view, m.dx, m.dy, cur.flip))
      }
    }
    e.preventDefault()
    e.stopPropagation()
  }

  /** Back to the panel's own framing: the clip's crop is removed (still part of the session). */
  const reset = (): void => {
    const cur = sRef.current
    const item = cur ? media.get(cur.itemId) : undefined
    if (!cur || !item) return
    const f = panelFraming(p.render, p.panels[cur.panelNo - 1])
    const view = visibleRegion(item.width, item.height, undefined, cur.rect.w, cur.rect.h, f.fit, f.focusX, f.focusY)
    const next = { ...cur, view, base: widestView(view), fill: resolveFit(f.fit, item.width, item.height, cur.rect.w, cur.rect.h) === 'cover' }
    sRef.current = next
    show(view, null)
    layer.current?.focus({ preventScroll: true })
  }

  const pct = (r: PxRect): React.CSSProperties => ({ left: `${(r.x / W) * 100}%`, top: `${(r.y / H) * 100}%`, width: `${(r.w / W) * 100}%`, height: `${(r.h / H) * 100}%` })
  const zoom = s ? zoomOf(s.view, s.base) : 1
  const view = s ? (
    <div
      ref={layer}
      className="framing-layer"
      tabIndex={0}
      role="application"
      aria-label={`Framing ${s.name} (this clip only). Drag to move the picture inside panel ${s.panelNo}, mouse wheel or + and - to zoom, arrow keys to nudge (Shift: 10 pixels). Enter keeps, Esc cancels.`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onKeyDown={key}
      onDoubleClick={(e) => e.stopPropagation()}
      onBlur={(e) => {
        // Focus moving elsewhere in the app keeps the framing; switching to another window doesn't end it.
        if (document.hasFocus() && !e.currentTarget.contains(e.relatedTarget as Node | null)) finish(true)
      }}
    >
      <div className="framing-outline" style={pct(s.rect)} title="Drag to move the picture; wheel or +/- to zoom" aria-hidden />
      <div className="framing-bar" role="toolbar" aria-label="Framing" onPointerDown={(e) => e.stopPropagation()}>
        <span className="small">
          Framing <strong>{s.name}</strong> <span className="muted">(this clip) · {zoom.toFixed(2)}×</span>
        </span>
        <button title="Remove this clip's framing: back to the panel's own Fit or Fill (Esc still cancels the session)" onClick={reset}>
          Reset framing
        </button>
        <button title="Keep the framing (Enter, or click outside the panel)" onClick={() => finish(true)}>
          Done
        </button>
        <button title="Put the framing back as it was (Esc)" onClick={() => finish(false)}>
          Cancel
        </button>
      </div>
      {!s.fill && !canPan(s.view) && (
        <div className="preview-badge framing-hint" role="status">
          {nothingToPan(s)}
        </div>
      )}
    </div>
  ) : null

  return { start, view, active: !!s, note, clearNote: () => setNote(null) }
}
