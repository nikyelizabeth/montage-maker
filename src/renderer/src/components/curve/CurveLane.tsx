import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Easing, EasingKind } from '../../../../shared/montage/keyframes'
import { ContextMenu } from '../ContextMenu'
import type { MenuItem } from '../Menu'
import { Diamond, EASING_PRESETS, EasingPopover, easingName } from '../KeyframeControls'

/**
 * The shared curve lane (SE-5 cp1): rows of points drawn as diamonds on a time scale, with click-to-select (Shift/Ctrl adds),
 * drag to move (snapping), drag on empty space to box-select, right-click for easing presets / custom curve / copy / paste /
 * delete, and Delete / Ctrl+C / Ctrl+V / Ctrl+A on the focused lane. Used by the keyframe lane under the Timeline and by the
 * Music Studio arrangement automation lanes. It owns pointer and selection behaviour only; what a point means (a keyframe, an
 * automation point, tick or sample anchoring) stays with the caller, which gets plain callbacks.
 */
export interface CurvePoint {
  /** Unique within the lane. */
  id: string
  /** Position in the lane's time unit (seconds). */
  t: number
  v: number
  e: Easing
  /** Used in the accessible name of the diamond. */
  rowLabel: string
  /** Row-local centre in px; default is the middle of the row. */
  y?: number
  /** Value with its unit for the tooltip (e.g. "-12.0 dB", "R 100%"); default is the plain value. */
  valueText?: string
}
export interface CurveRow {
  key: string
  points: CurvePoint[]
  /** Drawn under the diamonds (e.g. the curve polyline). */
  backdrop?: ReactNode
}
export interface CurveItem {
  rowKey: string
  id: string
  t: number
}

const SNAP_PX = 7
const BOX_SLOP = 6

/** Selection of a lane: cleared when `resetKey` changes, pruned to the points that still exist. */
export function useCurveSelection(resetKey: string, liveIds: readonly string[]): [Set<string>, (s: Set<string>) => void] {
  const [sel, setSel] = useState<Set<string>>(new Set())
  useEffect(() => setSel(new Set()), [resetKey])
  const liveKey = liveIds.join('\n')
  useEffect(() => {
    setSel((cur) => {
      const live = new Set(liveIds)
      const next = new Set([...cur].filter((x) => live.has(x)))
      return next.size === cur.size ? cur : next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey])
  return [sel, setSel]
}

export interface CurveLaneProps {
  rows: CurveRow[]
  rowH: number
  sel: Set<string>
  setSel: (s: Set<string>) => void
  /** Time -> px inside the lane. */
  x: (t: number) => number
  /** Px per time unit (drag distance -> time). */
  pps: number
  /** Positions the drag may land on, and the allowed delta range; returns the snapped, clamped delta. */
  snap: (rawDelta: number, moving: CurveItem[], snapPx: number) => number
  /** Lane px (from its left edge) of a plain click on empty space: move the playhead there. */
  onSeekPx: (px: number) => void
  onSeekPoint: (t: number) => void
  onMove: (items: CurveItem[], delta: number) => string | null
  onDelete: (items: CurveItem[]) => string | null
  onEasing: (items: CurveItem[], e: Easing, coalesce?: string) => string | null
  onCopy: (items: CurveItem[]) => string | null
  onPaste: () => string | null
  canPaste: boolean
  /** Double-click on empty space of a row (optional): lane px x, y within the row. */
  onAdd?: (rowKey: string, px: number, y: number) => string | null
  onNote: (note: string | null) => void
  noun: 'keyframe' | 'point'
  ariaLabel: string
  /** Key that merges the live easing edits of the custom-curve popover into one undo step. */
  coalesceKey: string
  /**
   * Keep each diamond glyph whole inside the lane's left edge (a point at time 0 would otherwise be half cut). Only the glyph is
   * nudged, by at most half its width; the time mapping, the curve line, dragging and box select keep the exact point time.
   */
  keepInside?: boolean
  style?: React.CSSProperties
  children?: ReactNode
}

export function CurveLane(p: CurveLaneProps): React.JSX.Element {
  const { rows, rowH, sel, setSel, x, pps, noun } = p
  const [drag, setDrag] = useState<{ delta: number } | null>(null)
  const [box, setBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [curve, setCurve] = useState<{ x: number; y: number } | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const all = rows.flatMap((r) => r.points.map((pt) => ({ row: r, pt })))
  const itemOf = (rowKey: string, pt: CurvePoint): CurveItem => ({ rowKey, id: pt.id, t: pt.t })
  const selected = (): CurveItem[] => all.filter((a) => sel.has(a.pt.id)).map((a) => itemOf(a.row.key, a.pt))
  const note = (n: string | null): void => p.onNote(n)

  const onDiamondDown = (e: React.PointerEvent, rowKey: string, pt: CurvePoint): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    let current = sel
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      current = new Set(sel)
      if (current.has(pt.id)) current.delete(pt.id)
      else current.add(pt.id)
      setSel(current)
      return
    }
    if (!sel.has(pt.id)) {
      current = new Set([pt.id])
      setSel(current)
    }
    const moving = all.filter((a) => current.has(a.pt.id)).map((a) => itemOf(a.row.key, a.pt))
    const x0 = e.clientX
    let moved = false
    let last = 0
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent): void => {
      if (!moved && Math.abs(m.clientX - x0) < 3) return
      moved = true
      last = p.snap((m.clientX - x0) / pps, moving, SNAP_PX)
      setDrag({ delta: last })
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      setDrag(null)
      if (moved) note(p.onMove(moving, last))
      else p.onSeekPoint(pt.t)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const onTrackDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const x0 = e.clientX - r.left
    const y0 = e.clientY - r.top
    const additive = e.shiftKey || e.ctrlKey || e.metaKey
    const base = additive ? new Set(sel) : new Set<string>()
    if (!additive) setSel(base)
    el.focus()
    el.setPointerCapture(e.pointerId)
    let moved = false
    const move = (m: PointerEvent): void => {
      const x1 = m.clientX - r.left
      const y1 = m.clientY - r.top
      if (!moved && Math.abs(x1 - x0) < 3 && Math.abs(y1 - y0) < 3) return
      moved = true
      setBox({ x0, y0, x1, y1 })
      const xa = Math.min(x0, x1)
      const xb = Math.max(x0, x1)
      const ya = Math.min(y0, y1)
      const yb = Math.max(y0, y1)
      const next = new Set(base)
      rows.forEach((row, ri) => {
        for (const pt of row.points) {
          const cx = x(pt.t)
          const cy = ri * rowH + (pt.y ?? rowH / 2)
          if (cx >= xa - BOX_SLOP && cx <= xb + BOX_SLOP && cy >= ya - BOX_SLOP && cy <= yb + BOX_SLOP) next.add(pt.id)
        }
      })
      setSel(next)
    }
    const up = (u: PointerEvent): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      setBox(null)
      // A plain click on empty space moves the playhead there.
      if (!moved) p.onSeekPx(u.clientX - r.left)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const openMenu = (e: React.MouseEvent, rowKey: string, pt: CurvePoint): void => {
    e.preventDefault()
    e.stopPropagation()
    const targets = sel.has(pt.id) ? selected() : [{ rowKey, id: pt.id, t: pt.t }]
    if (!sel.has(pt.id)) setSel(new Set([pt.id]))
    const ids = new Set(targets.map((t) => t.id))
    const kinds = new Set(all.filter((a) => ids.has(a.pt.id)).map((a) => a.pt.e.k))
    const n = targets.length
    const items: MenuItem[] = [
      ...EASING_PRESETS.map((pr) => ({
        label: pr.label,
        title: pr.tip,
        radio: true,
        checked: kinds.size === 1 && kinds.has(pr.e.k as EasingKind),
        onSelect: () => note(p.onEasing(targets, pr.e))
      })),
      { label: 'Custom curve…', title: 'Open the curve editor', onSelect: () => setCurve({ x: e.clientX, y: e.clientY }) },
      { label: '', separator: true },
      { label: n > 1 ? `Copy ${n} ${noun}s` : `Copy ${noun}`, shortcut: 'Ctrl+C', onSelect: () => note(p.onCopy(targets)) },
      { label: 'Paste at playhead', shortcut: 'Ctrl+V', disabled: !p.canPaste, onSelect: () => note(p.onPaste()) },
      { label: n > 1 ? `Delete ${n} ${noun}s` : `Delete ${noun}`, shortcut: 'Del', onSelect: () => note(p.onDelete(targets)) }
    ]
    setMenu({ x: e.clientX, y: e.clientY, items })
  }

  const curveKey = (() => {
    const one = selected()[0]
    return one ? all.find((a) => a.pt.id === one.id)?.pt : undefined
  })()

  const onKeyDown = (e: React.KeyboardEvent): void => {
    const mod = e.ctrlKey || e.metaKey
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size) {
      e.preventDefault()
      e.stopPropagation()
      note(p.onDelete(selected()))
    } else if ((e.key === 'c' || e.key === 'C') && mod && sel.size) {
      e.preventDefault()
      e.stopPropagation()
      note(p.onCopy(selected()))
    } else if ((e.key === 'v' || e.key === 'V') && mod && p.canPaste) {
      e.preventDefault()
      e.stopPropagation()
      note(p.onPaste())
    } else if (e.key === 'a' && mod) {
      e.preventDefault()
      e.stopPropagation()
      setSel(new Set(all.map((a) => a.pt.id)))
    }
  }

  const moving = (id: string): number => (drag && sel.has(id) ? drag.delta : 0)

  return (
    <>
      <div
        ref={track}
        className="kf-track"
        tabIndex={0}
        role="application"
        aria-label={p.ariaLabel}
        style={p.style}
        title={p.onAdd ? `Double-click to add a ${noun}` : undefined}
        onPointerDown={onTrackDown}
        onMouseDown={(e) => {
          // No browser text selection from lane gestures: a double-click or a box drag here would otherwise select words in the
          // neighbouring track headers. The lane focuses itself in onTrackDown; diamonds (buttons) keep their single-click focus.
          if (e.detail > 1 || !(e.target as Element).closest('button')) e.preventDefault()
        }}
        onDoubleClick={
          p.onAdd
            ? (e) => {
                window.getSelection()?.removeAllRanges()
                const r = e.currentTarget.getBoundingClientRect()
                const y = e.clientY - r.top
                const ri = Math.min(rows.length - 1, Math.max(0, Math.floor(y / rowH)))
                if (rows[ri]) note(p.onAdd!(rows[ri].key, e.clientX - r.left, y - ri * rowH))
              }
            : undefined
        }
        onKeyDown={onKeyDown}
      >
        {rows.map((row, i) => (
          <div key={row.key} className="kf-row" style={{ top: i * rowH, height: rowH }}>
            {row.backdrop}
            {!row.backdrop &&
              row.points.slice(0, -1).map((k, j) => {
                const next = row.points[j + 1]
                const a = x(k.t + moving(k.id))
                const b = x(next.t + moving(next.id))
                return <div key={j} className={`kf-seg ${k.e.k}`} style={{ left: a, width: Math.max(0, b - a) }} title={`Easing: ${easingName(k.e)}`} />
              })}
            {row.points.map((pt) => (
              <button
                key={pt.id}
                className={`kf-key${sel.has(pt.id) ? ' selected' : ''}`}
                style={{ left: p.keepInside ? Math.max(0, x(pt.t + moving(pt.id)) - 7) : x(pt.t + moving(pt.id)) - 7, ...(pt.y !== undefined ? { top: pt.y - 7 } : {}) }}
                aria-label={`${pt.rowLabel} ${noun} at ${pt.t.toFixed(2)} s, ${easingName(pt.e)}`}
                aria-pressed={sel.has(pt.id)}
                title={`${pt.rowLabel} ${pt.valueText ?? pt.v.toFixed(1)} at ${pt.t.toFixed(2)} s · ${easingName(pt.e)}. Drag to move, right-click for easing and delete.`}
                onPointerDown={(e) => onDiamondDown(e, row.key, pt)}
                onContextMenu={(e) => openMenu(e, row.key, pt)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    p.onSeekPoint(pt.t)
                  }
                }}
              >
                <Diamond state="on" />
              </button>
            ))}
          </div>
        ))}
        {p.children}
        {box && <div className="kf-box" style={{ left: Math.min(box.x0, box.x1), top: Math.min(box.y0, box.y1), width: Math.abs(box.x1 - box.x0), height: Math.abs(box.y1 - box.y0) }} />}
      </div>
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {curve && curveKey && (
        <EasingPopover
          x={curve.x}
          y={curve.y}
          title={`${selected().length} ${noun}${selected().length === 1 ? '' : 's'}`}
          value={curveKey.e}
          onChange={(e, merge) => void p.onEasing(selected(), e, merge ? p.coalesceKey : undefined)}
          onClose={() => setCurve(null)}
        />
      )}
    </>
  )
}
