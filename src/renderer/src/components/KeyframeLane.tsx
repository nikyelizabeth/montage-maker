import { useEffect, useMemo, useRef, useState } from 'react'
import { KEY_EPS, type EasingKind, type KfProp } from '../../../shared/montage/keyframes'
import { usePreviewState, useActivePreview } from '../preview/active'
import { allKeys, copyKeysOf, hasKeyClip, moveKeys, pasteKeysOn, PROP_LABELS, removeKeys, setEasingKeys, useKfSubject } from '../store/keyframeEdits'
import { Playhead } from '../ui'
import { ContextMenu } from './ContextMenu'
import type { MenuItem } from './Menu'
import { AutoKeyToggle, Diamond, EASING_PRESETS, EasingPopover, easingName } from './KeyframeControls'

const ROW = 20
const HEAD = 16
const SNAP_PX = 7
const idOf = (prop: KfProp, t: number): string => `${prop}@${t.toFixed(3)}`

const OPEN_KEY = 'montage.kfLaneOpen'
/** The user's own choice ('1' open, '0' collapsed); null = never chosen, so the lane opens only when the item has keyframes. */
let laneChoice: boolean | null = (() => {
  try {
    const v = localStorage.getItem(OPEN_KEY)
    return v === '1' ? true : v === '0' ? false : null
  } catch {
    return null
  }
})()

/**
 * The keyframe lane under the Timeline (K2): for the selected clip or piece of music, one row per animated property with a
 * diamond per keyframe on the same time scale as the timeline. Click selects (and moves the playhead), drag moves (snapping to
 * the playhead, the item's ends and other keys), drag on empty space box-selects, right-click gives easing and delete.
 */
export function KeyframeLane({ pps, scrollX, labelW }: { pps: number; scrollX: number; labelW: number }): React.JSX.Element | null {
  const s = useKfSubject()
  const engine = useActivePreview()
  const preview = usePreviewState()
  const [choice, setChoice] = useState<boolean | null>(laneChoice)
  const setOpen = (v: boolean): void => {
    laneChoice = v
    try {
      localStorage.setItem(OPEN_KEY, v ? '1' : '0')
    } catch {
      /* the choice is then kept for this session only */
    }
    setChoice(v)
  }
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [drag, setDrag] = useState<{ delta: number } | null>(null)
  const [box, setBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [curve, setCurve] = useState<{ x: number; y: number } | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const subjectId = s ? `${s.kind}:${s.target.id}` : ''
  const keys = useMemo(() => (s ? allKeys(s) : []), [s])
  const rows = useMemo(() => [...new Set(keys.map((k) => k.prop))], [keys])
  // Collapsed to a slim header by default; opens by itself when the item has keyframes, unless the user chose otherwise.
  const open = choice ?? keys.length > 0
  // A different item (or keys that are gone) clears the selection.
  useEffect(() => setSel(new Set()), [subjectId])
  useEffect(() => {
    setSel((cur) => {
      const live = new Set(keys.map((k) => idOf(k.prop, k.key.t)))
      const next = new Set([...cur].filter((x) => live.has(x)))
      return next.size === cur.size ? cur : next
    })
  }, [keys])
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 4000)
    return () => clearTimeout(t)
  }, [note])
  if (!s) return null

  const now = preview?.time ?? 0
  const X = (t: number): number => (s.start + t) * pps - scrollX
  const selected = (): { prop: KfProp; t: number }[] => keys.filter((k) => sel.has(idOf(k.prop, k.key.t))).map((k) => ({ prop: k.prop, t: k.key.t }))
  const del = (): void => {
    const list = selected()
    if (list.length) setNote(removeKeys(s, list))
  }
  const heightOpen = HEAD + Math.max(1, rows.length) * ROW + 4

  const snapDelta = (raw: number, moving: { prop: KfProp; t: number }[]): number => {
    const movingIds = new Set(moving.map((m) => idOf(m.prop, m.t)))
    const targets = [now - s.start, 0, s.duration, ...keys.filter((k) => !movingIds.has(idOf(k.prop, k.key.t))).map((k) => k.key.t)]
    let best = raw
    let bestD = SNAP_PX / pps
    for (const m of moving)
      for (const t of targets) {
        const d = t - (m.t + raw)
        if (Math.abs(d) < bestD) {
          bestD = Math.abs(d)
          best = raw + d
        }
      }
    // Keys stay inside the item.
    const lo = Math.max(...moving.map((m) => -m.t))
    const hi = Math.min(...moving.map((m) => s.duration - m.t))
    return Math.min(hi, Math.max(lo, best))
  }

  const onKeyDownDiamond = (e: React.PointerEvent, prop: KfProp, t: number): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    const id = idOf(prop, t)
    let current = sel
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      current = new Set(sel)
      if (current.has(id)) current.delete(id)
      else current.add(id)
      setSel(current)
      return
    }
    if (!sel.has(id)) {
      current = new Set([id])
      setSel(current)
    }
    const moving = keys.filter((k) => current.has(idOf(k.prop, k.key.t))).map((k) => ({ prop: k.prop, t: k.key.t }))
    const x0 = e.clientX
    let moved = false
    let last = 0
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent): void => {
      if (!moved && Math.abs(m.clientX - x0) < 3) return
      moved = true
      last = snapDelta((m.clientX - x0) / pps, moving)
      setDrag({ delta: last })
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      setDrag(null)
      if (moved) setNote(moveKeys(s, moving, last))
      else engine?.seek(s.start + t)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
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
      for (const k of keys) {
        const cx = X(k.key.t)
        const cy = rows.indexOf(k.prop) * ROW + ROW / 2
        if (cx >= xa - 6 && cx <= xb + 6 && cy >= ya - 6 && cy <= yb + 6) next.add(idOf(k.prop, k.key.t))
      }
      setSel(next)
    }
    const up = (u: PointerEvent): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      setBox(null)
      // A plain click on empty space moves the playhead there.
      if (!moved) engine?.seek(Math.max(0, (u.clientX - r.left + scrollX) / pps))
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const openMenu = (e: React.MouseEvent, prop: KfProp, t: number): void => {
    e.preventDefault()
    e.stopPropagation()
    const id = idOf(prop, t)
    const targets = sel.has(id) ? selected() : [{ prop, t }]
    if (!sel.has(id)) setSel(new Set([id]))
    const firstKey = keys.find((k) => k.prop === prop && Math.abs(k.key.t - t) < KEY_EPS)
    const kinds = new Set(targets.map((x) => keys.find((k) => k.prop === x.prop && Math.abs(k.key.t - x.t) < KEY_EPS)?.key.e.k))
    const items: MenuItem[] = [
      ...EASING_PRESETS.map((p) => ({
        label: p.label,
        title: p.tip,
        radio: true,
        checked: kinds.size === 1 && kinds.has(p.e.k as EasingKind),
        onSelect: () => setNote(setEasingKeys(s, targets, p.e))
      })),
      { label: 'Custom curve…', title: 'Open the curve editor', onSelect: () => setCurve({ x: e.clientX, y: e.clientY }) },
      { label: '', separator: true },
      { label: targets.length > 1 ? `Copy ${targets.length} keyframes` : 'Copy keyframe', shortcut: 'Ctrl+C', onSelect: () => setNote(copyKeysOf(s, targets)) },
      { label: 'Paste at playhead', shortcut: 'Ctrl+V', disabled: !hasKeyClip(), onSelect: () => setNote(pasteKeysOn(s)) },
      { label: targets.length > 1 ? `Delete ${targets.length} keyframes` : 'Delete keyframe', shortcut: 'Del', onSelect: () => setNote(removeKeys(s, targets)) }
    ]
    void firstKey
    setMenu({ x: e.clientX, y: e.clientY, items })
  }

  const curveKey = (() => {
    const list = selected()
    const one = list[0]
    return one ? keys.find((k) => k.prop === one.prop && Math.abs(k.key.t - one.t) < KEY_EPS) : undefined
  })()

  return (
    <div className="kf-lane" style={{ height: open ? heightOpen : HEAD }} data-testid="kf-lane">
      <div className="kf-head" style={{ height: HEAD }}>
        <div className="kf-head-label" style={{ width: labelW }}>
          <button className="icon-btn" aria-expanded={open} aria-label={open ? 'Collapse the keyframe lane' : 'Expand the keyframe lane'} title="Show or hide the keyframes of the selected item" onClick={() => setOpen(!open)}>
            {open ? '▾' : '▸'}
          </button>
          <span className="small" title={`${s.label}: ${keys.length} keyframe${keys.length === 1 ? '' : 's'}`}>
            Keyframes · {s.label.toLowerCase()}
          </span>
        </div>
        <div className="kf-head-info small muted">
          {note ? <span className="kf-note">{note}</span> : keys.length ? `${keys.length} keyframe${keys.length === 1 ? '' : 's'}${sel.size ? `, ${sel.size} selected` : ''}` : 'No keyframes yet. Use the diamond next to Volume in the Inspector.'}
        </div>
        <AutoKeyToggle />
      </div>
      {open && (
        <div className="kf-rows" style={{ height: Math.max(1, rows.length) * ROW }}>
          <div className="kf-labels" style={{ width: labelW }}>
            {rows.map((p) => (
              <div key={p} className="kf-rowlabel small" style={{ height: ROW }}>
                {PROP_LABELS[p] ?? p}
              </div>
            ))}
          </div>
          <div
            ref={track}
            className="kf-track"
            tabIndex={0}
            role="application"
            aria-label="Keyframes of the selected item. Delete removes the selected keyframes."
            style={{ left: labelW }}
            onPointerDown={onTrackDown}
            onKeyDown={(e) => {
              if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size) {
                e.preventDefault()
                e.stopPropagation()
                del()
              } else if ((e.key === 'c' || e.key === 'C') && (e.ctrlKey || e.metaKey) && sel.size) {
                e.preventDefault()
                e.stopPropagation()
                setNote(copyKeysOf(s, selected()))
              } else if ((e.key === 'v' || e.key === 'V') && (e.ctrlKey || e.metaKey) && hasKeyClip()) {
                e.preventDefault()
                e.stopPropagation()
                setNote(pasteKeysOn(s))
              } else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                e.stopPropagation()
                setSel(new Set(keys.map((k) => idOf(k.prop, k.key.t))))
              }
            }}
          >
            {rows.map((p, i) => {
              const list = keys.filter((k) => k.prop === p)
              return (
                <div key={p} className="kf-row" style={{ top: i * ROW, height: ROW }}>
                  {list.slice(0, -1).map((k, j) => {
                    const next = list[j + 1]
                    const moving = (id: string): number => (drag && sel.has(id) ? drag.delta : 0)
                    const a = X(k.key.t + moving(idOf(p, k.key.t)))
                    const b = X(next.key.t + moving(idOf(p, next.key.t)))
                    return <div key={j} className={`kf-seg ${k.key.e.k}`} style={{ left: a, width: Math.max(0, b - a) }} title={`Easing: ${easingName(k.key.e)}`} />
                  })}
                  {list.map((k) => {
                    const id = idOf(p, k.key.t)
                    const x = X(k.key.t + (drag && sel.has(id) ? drag.delta : 0))
                    return (
                      <button
                        key={id}
                        className={`kf-key${sel.has(id) ? ' selected' : ''}`}
                        style={{ left: x - 7 }}
                        aria-label={`${PROP_LABELS[p] ?? p} keyframe at ${k.key.t.toFixed(2)} s, ${easingName(k.key.e)}`}
                        aria-pressed={sel.has(id)}
                        title={`${PROP_LABELS[p] ?? p} ${k.key.v.toFixed(1)} at ${k.key.t.toFixed(2)} s · ${easingName(k.key.e)}. Drag to move, right-click for easing and delete.`}
                        onPointerDown={(e) => onKeyDownDiamond(e, p, k.key.t)}
                        onContextMenu={(e) => openMenu(e, p, k.key.t)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            engine?.seek(s.start + k.key.t)
                          }
                        }}
                      >
                        <Diamond state="on" />
                      </button>
                    )
                  })}
                </div>
              )
            })}
            <Playhead noHead left={now * pps - scrollX} />
            {box && <div className="kf-box" style={{ left: Math.min(box.x0, box.x1), top: Math.min(box.y0, box.y1), width: Math.abs(box.x1 - box.x0), height: Math.abs(box.y1 - box.y0) }} />}
          </div>
        </div>
      )}
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {curve && curveKey && (
        <EasingPopover
          x={curve.x}
          y={curve.y}
          title={`${selected().length} keyframe${selected().length === 1 ? '' : 's'}`}
          value={curveKey.key.e}
          onChange={(e, merge) => void setEasingKeys(s, selected(), e, merge ? `kfease:lane:${subjectId}` : undefined)}
          onClose={() => setCurve(null)}
        />
      )}
    </div>
  )
}
