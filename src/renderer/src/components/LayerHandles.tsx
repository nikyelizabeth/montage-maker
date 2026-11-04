import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { layerFrames, layerItem } from '../../../shared/montage/layers'
import { drawnRect } from '../../../shared/montage/layoutEdit'
import { parseResolution, type PxRect } from '../../../shared/montage/layouts'
import type { Layer, TextScript, TextStyle } from '../../../shared/montage/model'
import { cueAt, placeTexts, SAFE_AREAS, scriptCues, textScale } from '../../../shared/montage/text'
import type { Frac } from '../../../shared/montage/textPlace'
import { fromFrame, keepInside, limitSize, nudgeKey, SNAP_PX, snapBox, snapLines, toFrame, type Guide, type SnapLines } from '../../../shared/montage/textSnap'
import type { Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { nudgeLayer, selectLayer, setLayer, targetFraction, useLayerSelection } from '../store/layers'
import { cancelStep, getState } from '../store/project'
import { arrangeText, nudgeText, onForgetText, removeText, setBlockText, setText, useSafeAreas, useTextEditRequest } from '../store/texts'
import { fontCss } from '../text/draw'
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
  /** A double-click on the picture at (fx, fy) with no text or overlay over that point (framing mode). */
  onDoublePoint?: (fx: number, fy: number) => void
  /** A right-click at (fx, fy) 0..1 of the picture, or the menu key (-1, -1: the selected panel); `at` is where the menu goes (window pixels). */
  onContext?: (fx: number, fy: number, at: { x: number; y: number }) => void
  /** "Add text" mode: the next click or drag on the picture makes a text instead of selecting. */
  adding?: boolean
  /** A click (b null) or drag from a to b in add-text mode, points 0..1 of the picture. */
  onDraw?: (a: { fx: number; fy: number }, b: { fx: number; fy: number } | null) => void
  /** Esc in add-text mode. */
  onAddingEnd?: () => void
  /**
   * "Draw panel" mode: a drag makes a rectangle (snapped to `rects`, the scene's panels in output pixels) and
   * hands it to `onDraw`; Esc, or `onEnd`, leaves. A click draws nothing.
   */
  panelDraw?: { rects: PxRect[]; onDraw: (r: PxRect) => void; onEnd: () => void }
  /**
   * The selected panel's direct move: `bodyAt` says whether a point (0..1) is on it; `bodyDown` takes a press
   * there (a drag moves the panel; without one `click` runs) and returns true when it did.
   */
  direct?: { bodyAt: (fx: number, fy: number) => boolean; bodyDown: (e: React.PointerEvent, click: () => void) => boolean }
  /** Drawn under the selected box (selected panels' outlines). */
  children?: React.ReactNode
}

/** Something with a box on the preview: an overlay layer or a text. */
type Boxed = { kind: 'layer'; item: Layer } | { kind: 'text'; item: TextScript }

type Drag = {
  kind: 'move' | 'size'
  id: number
  x0: number
  y0: number
  start: Boxed
  w: number
  h: number
  moved: boolean
  /** Alt was held on the press: a click picks underneath; a drag doesn't snap. */
  alt: boolean
  /** The target's frame box and the lines a text snaps to (null for overlays). */
  snap: { t: Frac; lines: SnapLines; tol: { x: number; y: number } } | null
}

/** The words of one block being typed over its box (box 0..1 of the picture). */
interface Editing {
  id: string
  blockId: string
  name: string
  text: string
  box: Frac
  style: TextStyle
}

let dragIds = 0

/** A second press on the selected text within this time is a double-click (opens the editor). */
const DOUBLE_MS = 350
/** A press that moves less than this (CSS pixels) in add-text mode is a click. */
const DRAW_CLICK_PX = 4
/** Snap distance of a drawn panel's edges on screen, in CSS pixels (as the layout editor's). */
const PANEL_SNAP_PX = 8

/**
 * Everything the preview picks from: the selected overlay's or text's box (drag inside to move it,
 * drag the corner to resize it; layers keep their proportions unless Shift is held) and clicks on
 * the picture, which go to `onPoint` with the texts and overlays showing under the point (texts
 * first, as they're drawn on top) to select one of them or the clip underneath. Starting a move
 * or resize pauses playback on the current frame. Optional title- and action-safe guides.
 */
export function LayerHandles({ project: p, time, canvas, onPoint, onKey, onDoublePoint, onContext, adding = false, onDraw, onAddingEnd, panelDraw, direct, children }: Props): React.JSX.Element | null {
  const sel = useLayerSelection()
  const safe = useSafeAreas()
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const pending = useRef<number | null>(null)
  const drawing = useRef<{ x0: number; y0: number; moved: boolean } | null>(null)
  const [band, setBand] = useState<Frac | null>(null)
  const [bandLabel, setBandLabel] = useState<string | null>(null)
  const [guides, setGuides] = useState<Guide[]>([])
  const [editing, setEditingState] = useState<Editing | null>(null)
  const editRef = useRef<Editing | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const [note, setNote] = useState<string | null>(null)
  const noteTimer = useRef<number | null>(null)
  const editReq = useTextEditRequest()
  const handledReq = useRef(editReq?.n ?? 0)
  const setEditing = (e: Editing | null): void => {
    editRef.current = e
    setEditingState(e)
  }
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
    onPoint(fx, fy, coversAt(fx, fy), { altKey })
  }
  /** The texts and overlays showing over (fx, fy), 0..1 of the picture, top first. */
  const coversAt = (fx: number, fy: number): Cover[] => {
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
    return covers
  }
  /** A double-click on the picture: framing mode for the clip there when nothing is drawn over it. */
  const doubleAt = (e: React.MouseEvent): void => {
    if (adding || editRef.current || !onDoublePoint) return
    const a = fracAt(e.clientX, e.clientY)
    if (a && !coversAt(a.fx, a.fy).length) onDoublePoint(a.fx, a.fy)
  }
  /** A client point as 0..1 of the picture (clamped). */
  const fracAt = (clientX: number, clientY: number): { fx: number; fy: number } | null => {
    const r = root.current?.getBoundingClientRect()
    if (!r || !r.width || !r.height) return null
    return { fx: Math.min(1, Math.max(0, (clientX - r.left) / r.width)), fy: Math.min(1, Math.max(0, (clientY - r.top) / r.height)) }
  }

  const flash = (msg: string): void => {
    setNote(msg)
    if (noteTimer.current) window.clearTimeout(noteTimer.current)
    noteTimer.current = window.setTimeout(() => setNote(null), 4000)
  }
  const cancelPending = (): void => {
    if (pending.current) window.clearTimeout(pending.current)
    pending.current = null
  }
  useEffect(
    () => () => {
      cancelPending()
      if (noteTimer.current) window.clearTimeout(noteTimer.current)
    },
    []
  )

  /**
   * Opens the editor over text `id` for the block showing at the playhead (spec §21); playback
   * stops on the current frame. Locked texts and appearances with their own wording say why not.
   */
  const openEditor = (id: string): void => {
    const proj = getState().project
    const t = proj.arrangement.texts?.find((x) => x.id === id)
    if (!t || t.hidden) return
    if (t.locked) {
      flash(`"${t.name}" is locked for editing. Unlock it in the Text panel to change its words.`)
      return
    }
    const eng = activePreview()
    if (eng?.getState().playing) eng.pause()
    const fps = proj.render.fps
    const [PW, PH] = parseResolution(proj.render.resolution)
    const Fnow = Math.floor((eng?.now() ?? time) * fps + 1e-6)
    let block = -1
    let box: Frac | null = null
    for (const pt of placeTexts(proj)) {
      if (pt.script.id !== id) continue
      const c = cueAt(pt.cues, Fnow)
      if (!c) continue
      if (pt.script.blocks[c.block]?.text !== t.blocks[c.block]?.text) {
        flash('This appearance has its own wording. Change it in the Text panel (Repeat list).')
        return
      }
      block = c.block
      box = { x: pt.box.x / PW, y: pt.box.y / PH, w: pt.box.w / PW, h: pt.box.h / PH }
      break
    }
    if (!box && t.blocks.length === 1) {
      // Not on screen at this frame (or empty): a single block can still be typed in its own box.
      const tf = targetFraction(proj, t)
      if (tf) {
        block = 0
        box = { x: tf.x + t.x * tf.w, y: tf.y + t.y * tf.h, w: t.w * tf.w, h: t.h * tf.h }
      }
    }
    if (!box || block < 0) {
      flash('This text isn\'t showing at the playhead. Move the playhead to the block you want to change.')
      return
    }
    const b = t.blocks[block]
    setEditing({ id, blockId: b.id, name: t.name, text: b.text, box, style: t.style })
  }

  /** Closes the editor, keeping the words (one undo step when they changed) or not. */
  const finish = (keep: boolean, refocus: boolean): void => {
    const e = editRef.current
    if (!e) return
    setEditing(null)
    if (keep) setBlockText(e.id, e.blockId, e.text)
    if (refocus) root.current?.focus({ preventScroll: true })
  }

  // A protected project locking: the editor closes and what was typed is dropped, never saved
  // (the blur that follows finds no editor).
  useEffect(
    () =>
      onForgetText(() => {
        editRef.current = null
        setEditingState(null)
      }),
    []
  )

  // A text just made in the preview opens straight away for typing.
  useEffect(() => {
    if (!editReq || editReq.n === handledReq.current) return
    handledReq.current = editReq.n
    openEditor(editReq.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editReq])

  useEffect(() => {
    if (!editing) return
    const a = area.current
    a?.focus({ preventScroll: true })
    a?.select()
    // Only when an editor opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id, editing?.blockId])

  /** "Draw panel": the rectangle a drag from `a` to `b` makes (output pixels), snapped as the layout editor does (Alt: no snapping). */
  const panelBox = (a: { fx: number; fy: number }, b: { fx: number; fy: number }, alt: boolean): PxRect =>
    drawnRect({ x: a.fx * W, y: a.fy * H }, { x: b.fx * W, y: b.fy * H }, panelDraw?.rects ?? [], { W, H, snap: !alt, tol: box.width ? (PANEL_SNAP_PX * W) / box.width : 0 }).rect
  const pick = (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    root.current?.focus({ preventScroll: true })
    if (adding || panelDraw) {
      e.preventDefault()
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      drawing.current = { x0: e.clientX, y0: e.clientY, moved: false }
      return
    }
    // A press on the selected panel (nothing drawn over the point, no Alt): a drag moves it, a click picks as before.
    const a = e.altKey ? null : fracAt(e.clientX, e.clientY)
    if (a && direct?.bodyAt(a.fx, a.fy) && !coversAt(a.fx, a.fy).length) {
      const { clientX, clientY } = e
      if (direct.bodyDown(e, () => pickAt(clientX, clientY, false))) return
    }
    pickAt(e.clientX, e.clientY, e.altKey)
  }
  const drawMove = (e: React.PointerEvent): void => {
    const d = drawing.current
    if (!d) {
      // The move cursor over the selected panel's body.
      const el = root.current
      if (el && direct && !adding && !panelDraw && !(e.buttons & 1)) {
        const a = fracAt(e.clientX, e.clientY)
        const over = !!a && direct.bodyAt(a.fx, a.fy) && !coversAt(a.fx, a.fy).length
        const want = over ? 'move' : ''
        if (el.style.cursor !== want) el.style.cursor = want
      }
      return
    }
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < DRAW_CLICK_PX) return
    d.moved = true
    const a = fracAt(d.x0, d.y0)
    const b = fracAt(e.clientX, e.clientY)
    if (!a || !b) return
    if (panelDraw) {
      const r = panelBox(a, b, e.altKey)
      setBand({ x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H })
      setBandLabel(`${r.w.toLocaleString()} × ${r.h.toLocaleString()}`)
    } else setBand({ x: Math.min(a.fx, b.fx), y: Math.min(a.fy, b.fy), w: Math.abs(a.fx - b.fx), h: Math.abs(a.fy - b.fy) })
  }
  const drawEnd = (e: React.PointerEvent): void => {
    const d = drawing.current
    if (!d) return
    drawing.current = null
    setBand(null)
    setBandLabel(null)
    if (e.type !== 'pointerup') return
    const a = fracAt(d.x0, d.y0)
    if (panelDraw) {
      // A click without a drag draws nothing.
      const b = d.moved ? fracAt(e.clientX, e.clientY) : null
      if (a && b) panelDraw.onDraw(panelBox(a, b, e.altKey))
      return
    }
    if (a) onDraw?.(a, d.moved ? fracAt(e.clientX, e.clientY) : null)
  }

  const key = (e: React.KeyboardEvent): void => {
    if (adding && e.key === 'Escape') {
      e.preventDefault()
      onAddingEnd?.()
      return
    }
    if (panelDraw && e.key === 'Escape') {
      e.preventDefault()
      // Esc during a drag takes that drag back; otherwise it leaves the mode.
      if (drawing.current) {
        drawing.current = null
        setBand(null)
        setBandLabel(null)
      } else panelDraw.onEnd()
      return
    }
    const d = drag.current
    if (d && e.key === 'Escape') {
      // Esc during a move or resize puts the box back where the drag started.
      e.preventDefault()
      drag.current = null
      setGuides([])
      // The drag's own undo step is taken back, leaving nothing in the history.
      if (d.moved && !cancelStep(`drag:${d.id}`)) {
        const { x, y, w, h } = d.start.item
        if (d.start.kind === 'text') setText(d.start.item.id, { x, y, w, h }, 'Move text', `drag:${d.id}`)
        else setLayer(d.start.item.id, { x, y, w, h }, 'Move layer', `drag:${d.id}`)
      }
      return
    }
    if (!adding && selected?.kind === 'layer') {
      // Arrows nudge the selected overlay (1 output pixel, Shift: 10), inside its panel or the frame.
      const s = selected.item
      const n = !e.ctrlKey && !e.altKey && !e.metaKey ? nudgeKey(e.key, e.shiftKey) : null
      if (n) {
        e.preventDefault()
        if (s.locked) flash(`"${s.name}" is locked, so it doesn't move. Unlock it in Overlays.`)
        else nudgeLayer(s.id, n.dx, n.dy)
        return
      }
    }
    if (!adding && selected?.kind === 'text') {
      const s = selected.item
      const plain = !e.ctrlKey && !e.altKey && !e.metaKey
      if (e.key === 'Enter' && plain && !e.shiftKey) {
        e.preventDefault()
        openEditor(s.id)
        return
      }
      // Arrows nudge the selected text (1 output pixel, Shift: 10); with nothing selected they move between panels.
      const n = plain ? nudgeKey(e.key, e.shiftKey) : null
      if (n) {
        e.preventDefault()
        if (s.locked) flash(`"${s.name}" is locked for editing, so it doesn't move. Unlock it in the Text panel.`)
        else nudgeText(s.id, n.dx, n.dy)
        return
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && plain && !e.shiftKey) {
        e.preventDefault()
        if (s.locked) flash(`"${s.name}" is locked for editing. Unlock it in the Text panel to delete it.`)
        else removeText(s.id)
        return
      }
      // Ctrl+] / Ctrl+[ : forward / backward; with Shift to the front / back.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'BracketRight' || e.code === 'BracketLeft')) {
        e.preventDefault()
        if (s.locked) flash(`"${s.name}" is locked for editing. Unlock it in the Text panel to change its order.`)
        else arrangeText(s.id, e.code === 'BracketRight' ? (e.shiftKey ? 'front' : 'up') : e.shiftKey ? 'back' : 'down')
        return
      }
    }
    onKey(e)
    // Esc with nothing else to close lets go of the text, so the arrow keys move between panels again.
    if (e.key === 'Escape' && !e.defaultPrevented && !adding && selected?.kind === 'text') {
      e.preventDefault()
      selectLayer(null)
    }
  }

  /** Keys in the editor stay there (no global shortcuts), except Esc, Ctrl+Enter, and save/lock after keeping the words. */
  const editorKey = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      finish(false, true)
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      e.stopPropagation()
      finish(true, true)
    } else if (e.ctrlKey && !e.altKey && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'l')) finish(true, false)
    else e.stopPropagation()
  }

  const t = selected ? targetFraction(p, selected.item) : null
  const begin = (kind: Drag['kind']) => (e: React.PointerEvent): void => {
    if (!selected || e.button !== 0 || !root.current || !t) return
    // Alt on a box that can't move: select what lies underneath (the picture's own click handler).
    if (e.altKey && selected.item.locked) return
    e.stopPropagation()
    e.preventDefault()
    root.current.focus({ preventScroll: true })
    if (selected.kind === 'text' && kind === 'move' && pending.current && !e.altKey) {
      // The second press of a double-click on the selected text: edit its words.
      cancelPending()
      openEditor(selected.item.id)
      return
    }
    if (selected.item.locked) {
      // A locked box can't move; a click on it still picks what's underneath.
      if (selected.kind === 'text') laterPick(e.clientX, e.clientY)
      else pickAt(e.clientX, e.clientY, false)
      return
    }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    const r = root.current.getBoundingClientRect()
    let snap: Drag['snap'] = null
    if (r.width > 0 && r.height > 0) {
      // What a box snaps to: its target, safe areas (whole-frame boxes) and the other boxes of its
      // kind on screen (texts snap to texts, overlays to overlays).
      const others: Frac[] = []
      for (const b of all) {
        if (b.kind !== selected.kind || b.item.id === selected.item.id || b.item.hidden || !showing(b)) continue
        const ot = targetFraction(p, b.item)
        if (ot) others.push(toFrame(b.item, ot))
      }
      snap = { t, lines: snapLines(t, selected.item.target === 'frame', others), tol: { x: SNAP_PX / r.width, y: SNAP_PX / r.height } }
    }
    drag.current = { kind, id: ++dragIds, x0: e.clientX, y0: e.clientY, start: selected, w: r.width * t.w, h: r.height * t.h, moved: false, alt: e.altKey, snap }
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
    // Boxes snap to centre lines, edges, safe areas and other boxes unless Alt is held (on the press or now).
    const snapped = (b: Frac, mode: 'move' | 'size'): Frac => {
      const s = d.snap
      if (!s || d.alt || e.altKey) {
        if (guides.length) setGuides([])
        return b
      }
      const r = snapBox(toFrame(b, s.t), mode, s.lines, s.tol, 0.01 * Math.min(s.t.w, s.t.h))
      setGuides(r.guides)
      return fromFrame(r.box, s.t)
    }
    if (d.kind === 'move') {
      let b = snapped({ x: l.x + dx, y: l.y + dy, w: l.w, h: l.h }, 'move')
      // An overlay stays inside its panel or the frame (spec §22).
      if (!isText) b = keepInside(b)
      apply({ x: b.x, y: b.y }, 'Move layer')
    } else {
      let w = Math.max(0.01, l.w + dx)
      let h = Math.max(0.01, l.h + dy)
      const keepShape = !isText && !e.shiftKey && l.w > 0 && l.h > 0
      if (keepShape) {
        const k = Math.max(w / l.w, h / l.h)
        w = l.w * k
        h = l.h * k
      }
      const b = snapped({ x: l.x, y: l.y, w, h }, 'size')
      if (keepShape && (b.w !== w || b.h !== h)) {
        // A proportional overlay follows the side that snapped; the other keeps the shape.
        const k = b.w !== w ? b.w / l.w : b.h / l.h
        w = l.w * k
        h = l.h * k
      } else {
        w = Math.max(0.01, b.w)
        h = Math.max(0.01, b.h)
      }
      if (!isText) ({ w, h } = limitSize({ x: l.x, y: l.y, w, h }, keepShape))
      apply({ w, h }, 'Resize layer')
    }
  }
  const end = (e: React.PointerEvent): void => {
    const d = drag.current
    drag.current = null
    setGuides([])
    // A click on the selected box without dragging: the next thing down at that point (for a text,
    // once it's clear the click isn't the first half of a double-click; Alt+click at once).
    if (d && !d.moved && e.type === 'pointerup' && d.kind === 'move') {
      if (d.alt) pickAt(e.clientX, e.clientY, true)
      else if (d.start.kind === 'text') laterPick(e.clientX, e.clientY)
      else pickAt(e.clientX, e.clientY, false)
    }
  }
  function laterPick(x: number, y: number): void {
    cancelPending()
    pending.current = window.setTimeout(() => {
      pending.current = null
      pickAt(x, y, false)
    }, DOUBLE_MS)
  }

  const item = adding || panelDraw || editing ? undefined : selected?.item
  const rotation = selected?.kind === 'layer' ? selected.item.rotation : undefined
  // The editor's type follows the drawn text: output pixels scaled to the picture on screen.
  const shown = W > 0 ? box.width / W : 0
  return (
    <div
      className={`layer-handles ${adding || panelDraw ? 'adding' : ''}`}
      ref={root}
      style={box}
      tabIndex={0}
      role="application"
      aria-label={
        panelDraw
          ? 'Draw panel: drag a rectangle on the picture to make a new panel there in this scene. Alt turns snapping off. Esc leaves.'
          : adding
          ? 'Add text: click for a text box here, or drag to draw its box. Esc leaves.'
          : 'Preview picture. Click a panel to select its clip, or a text or overlay; double-click a panel to frame its clip. Arrow keys move between panels, or nudge a selected text or overlay (Shift: 10 pixels). Enter shows the selection\'s actions or edits a selected text\'s words, Esc closes them, then lets go of a selected text (Esc during a drag puts the box back). With a text selected, Delete removes it and Ctrl+] / Ctrl+[ bring it forward or send it backward (with Shift: to the front or back).'
      }
      title={panelDraw ? 'Drag to draw the new panel (Alt: no snapping, Esc to cancel)' : adding ? 'Click to add a text here, or drag to draw its box (Esc to cancel)' : undefined}
      onPointerDown={pick}
      onPointerMove={drawMove}
      onPointerUp={drawEnd}
      onPointerCancel={drawEnd}
      onKeyDown={key}
      onDoubleClick={doubleAt}
      onContextMenu={(e) => {
        e.preventDefault()
        if (adding || panelDraw || editRef.current || !onContext) return
        // A right-click: the panel under the pointer. The menu key / Shift+F10 (not button 2): the selected panel (-1).
        const f = e.button === 2 ? fracAt(e.clientX, e.clientY) : { fx: -1, fy: -1 }
        const at = e.button === 2 ? { x: e.clientX, y: e.clientY } : (() => {
          const r = root.current?.getBoundingClientRect()
          return { x: (r?.left ?? 0) + (r?.width ?? 0) / 2, y: (r?.top ?? 0) + (r?.height ?? 0) / 2 }
        })()
        if (f) onContext(f.fx, f.fy, at)
      }}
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
          title={
            item.locked
              ? `${item.name} (locked)`
              : selected!.kind === 'layer'
                ? `${item.name}: drag to move, drag the corner to resize (Shift: free). It snaps to centres, edges, safe areas and other overlays (hold Alt not to) and stays inside its ${item.target === 'frame' ? 'frame' : 'panel'}. Arrows: nudge (Shift: 10 px).`
                : `${item.name}: drag to move, drag the corner to resize (it snaps to centres, edges and safe areas; hold Alt not to). Double-click or Enter: edit its words. Arrows: nudge (Shift: 10 px). Delete: remove. Ctrl+] / Ctrl+[: forward / backward.`
          }
          onPointerDown={begin('move')}
          onPointerMove={moveTo}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {!item.locked && <span className="layer-corner" aria-hidden onPointerDown={begin('size')} onPointerMove={moveTo} onPointerUp={end} onPointerCancel={end} />}
        </div>
      )}
      {band && (
        <div className={`draw-band ${panelDraw ? 'panel' : ''}`} style={pctBox(band)} aria-hidden>
          {bandLabel && <span className="draw-band-size">{bandLabel}</span>}
        </div>
      )}
      {guides.map((g, i) => (
        <div key={i} className={`snap-guide ${g.axis}`} style={g.axis === 'x' ? { left: `${g.at * 100}%` } : { top: `${g.at * 100}%` }} aria-hidden />
      ))}
      {editing && (
        <textarea
          ref={area}
          className="text-inplace"
          style={{
            ...pctBox(editing.box),
            font: fontCss(editing.style, textScale(W, H) * shown),
            lineHeight: editing.style.lineHeight,
            color: editing.style.color,
            textAlign: editing.style.align,
            textTransform: editing.style.uppercase ? 'uppercase' : undefined
          }}
          aria-label={`Words of ${editing.name}`}
          title="Type the words. Enter: new line. Ctrl+Enter or click elsewhere: keep. Esc: cancel."
          value={editing.text}
          spellCheck
          onChange={(e) => setEditing({ ...editing, text: e.target.value })}
          onKeyDown={editorKey}
          onBlur={() => finish(true, false)}
          onPointerDown={(e) => e.stopPropagation()}
        />
      )}
      {note && (
        <div className="preview-badge" role="status">
          {note}
        </div>
      )}
    </div>
  )
}

const pctBox = (b: Frac): React.CSSProperties => ({ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` })

const inset = (m: number): React.CSSProperties => ({ left: `${m * 100}%`, top: `${m * 100}%`, right: `${m * 100}%`, bottom: `${m * 100}%` })
