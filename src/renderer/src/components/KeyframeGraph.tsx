import { useEffect, useMemo, useRef, useState } from 'react'
import {
  clampKfValue,
  easingFromHandles,
  KEY_EPS,
  KF_PROPS,
  sampleSpeed,
  sampleValueGraph,
  segmentHandles,
  type GraphHandle,
  type Keyframe,
  type KfProp
} from '../../../shared/montage/keyframes'
import { usePreviewState } from '../preview/active'
import {
  PROP_LABELS,
  relocateKeys,
  removeKeys,
  setEasingKeys,
  setKeyEasing,
  type KfSubject
} from '../store/keyframeEdits'
import { Button } from '../ui'
import { EASING_PRESETS, easingName } from './keyframePresets'
import { snapTimeDelta } from './keyframeGraphMath'
import './KeyframeGraph.css'

export { snapTimeDelta } from './keyframeGraphMath'

/** View mode: value graph (editable Y) or speed (read-only Y; time/easing still edit). */
export type GraphMode = 'value' | 'speed'

const PAD = { l: 36, r: 12, t: 12, b: 24 }
const W = 400
const H = 220
const SNAP_PX = 8

export interface KeyframeGraphProps {
  s: KfSubject
  prop: KfProp
  x: number
  y: number
  onClose: () => void
  onNote?: (msg: string | null) => void
}

type SelId = string
const idOf = (t: number): SelId => t.toFixed(3)

function fitRange(keys: readonly Keyframe[], prop: KfProp, mode: GraphMode): { t0: number; t1: number; v0: number; v1: number } {
  const span = Math.max(0.5, ...keys.map((k) => k.t), 0.5)
  const t0 = 0
  const t1 = Math.max(span * 1.05, 0.5)
  if (mode === 'speed') {
    const samples = Array.from({ length: 33 }, (_, i) => sampleSpeed(keys, (t1 * i) / 32))
    const lo = Math.min(0, ...samples)
    const hi = Math.max(0, ...samples)
    const pad = Math.max(0.1, (hi - lo) * 0.15)
    return { t0, t1, v0: lo - pad, v1: hi + pad || 1 }
  }
  const { min, max } = KF_PROPS[prop]
  if (!keys.length) return { t0, t1, v0: min, v1: max }
  const vals = keys.map((k) => k.v)
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const pad = Math.max((max - min) * 0.05, (hi - lo) * 0.2, 0.05)
  return { t0, t1, v0: Math.max(min, lo - pad), v1: Math.min(max, hi + pad) }
}

/**
 * Per-property value/speed graph editor (SF-2). Extends KeyframeControls — one K1 model, no second stack.
 * Image/Live can pass any `KfSubject` later; this panel does not invent studio screens.
 */
export function KeyframeGraph({ s, prop, x, y, onClose, onNote }: KeyframeGraphProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: x, top: y })
  const [mode, setMode] = useState<GraphMode>('value')
  const [sel, setSel] = useState<Set<SelId>>(new Set())
  const [view, setView] = useState(() => fitRange(s.kf?.[prop] ?? [], prop, 'value'))
  const [box, setBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const preview = usePreviewState()
  const keys = s.kf?.[prop] ?? []
  const label = PROP_LABELS[prop] ?? prop
  const localNow = (preview?.time ?? 0) - s.start

  useEffect(() => {
    const el = ref.current
    if (el) {
      setPos({
        left: Math.max(4, Math.min(x, window.innerWidth - el.offsetWidth - 4)),
        top: Math.max(4, Math.min(y, window.innerHeight - el.offsetHeight - 4))
      })
    }
  }, [x, y])

  useEffect(() => {
    const down = (e: PointerEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setSel(new Set(keys.map((k) => idOf(k.t))))
        return
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size) {
        e.preventDefault()
        const items = keys.filter((k) => sel.has(idOf(k.t))).map((k) => ({ prop, t: k.t }))
        const err = removeKeys(s, items)
        onNote?.(err ?? `Removed ${items.length} keyframe${items.length === 1 ? '' : 's'}`)
        setSel(new Set())
      }
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key)
    }
  }, [onClose, keys, sel, s, prop, onNote])

  const plotW = W - PAD.l - PAD.r
  const plotH = H - PAD.t - PAD.b
  const xOf = (t: number): number => PAD.l + ((t - view.t0) / Math.max(view.t1 - view.t0, 1e-9)) * plotW
  const yOf = (v: number): number => PAD.t + (1 - (v - view.v0) / Math.max(view.v1 - view.v0, 1e-9)) * plotH
  const tOf = (px: number): number => view.t0 + ((px - PAD.l) / plotW) * (view.t1 - view.t0)
  const vOf = (py: number): number => view.v0 + (1 - (py - PAD.t) / plotH) * (view.v1 - view.v0)
  const pps = plotW / Math.max(view.t1 - view.t0, 1e-9)

  const curve = useMemo(() => {
    if (mode === 'value') {
      return sampleValueGraph(keys, view.t0, view.t1, 64, keys[0]?.v ?? 0)
    }
    const n = 64
    const out: { t: number; v: number }[] = []
    for (let i = 0; i <= n; i++) {
      const t = view.t0 + ((view.t1 - view.t0) * i) / n
      out.push({ t, v: sampleSpeed(keys, t) })
    }
    return out
  }, [keys, view, mode])

  const pathD = curve.map((p, i) => `${i ? 'L' : 'M'}${xOf(p.t).toFixed(1)} ${yOf(p.v).toFixed(1)}`).join(' ')

  const selectedKeys = keys.filter((k) => sel.has(idOf(k.t)))
  const primary = selectedKeys.length === 1 ? selectedKeys[0] : null
  const nextOf = (k: Keyframe): Keyframe | null => {
    const i = keys.findIndex((x) => Math.abs(x.t - k.t) < KEY_EPS)
    return i >= 0 && i < keys.length - 1 ? keys[i + 1] : null
  }
  const handles =
    mode === 'value' && primary
      ? (() => {
          const b = nextOf(primary)
          return b ? segmentHandles(primary, b) : null
        })()
      : null

  const fit = (): void => setView(fitRange(keys, prop, mode))
  const zoom = (factor: number): void => {
    const midT = (view.t0 + view.t1) / 2
    const midV = (view.v0 + view.v1) / 2
    const ht = ((view.t1 - view.t0) * factor) / 2
    const hv = ((view.v1 - view.v0) * factor) / 2
    setView({ t0: midT - ht, t1: midT + ht, v0: midV - hv, v1: midV + hv })
  }

  const onKeyPointer = (e: React.PointerEvent, k: Keyframe): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    let current = sel
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      current = new Set(sel)
      if (current.has(idOf(k.t))) current.delete(idOf(k.t))
      else current.add(idOf(k.t))
      setSel(current)
      return
    }
    if (!sel.has(idOf(k.t))) {
      current = new Set([idOf(k.t)])
      setSel(current)
    }
    const orig = keys.filter((x) => current.has(idOf(x.t))).map((x) => ({ t: x.t, v: x.v }))
    if (!orig.length) return
    const startX = e.clientX
    const startY = e.clientY
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const others = keys.filter((x) => !current.has(idOf(x.t))).map((x) => x.t)
    const targets = [0, s.duration, localNow, ...others]
    const lo = Math.max(...orig.map((m) => -m.t))
    const hi = Math.min(...orig.map((m) => s.duration - m.t))
    let lastTo = orig.map((x) => x.t)
    const move = (ev: Event): void => {
      const m = ev as PointerEvent
      const svg = (el as SVGCircleElement).ownerSVGElement
      const scaleX = svg ? svg.viewBox.baseVal.width / svg.getBoundingClientRect().width : 1
      const scaleY = svg ? svg.viewBox.baseVal.height / svg.getBoundingClientRect().height : 1
      const dtx = ((m.clientX - startX) * scaleX) / pps
      const snapped = snapTimeDelta(
        dtx,
        orig.map((x) => x.t),
        targets,
        pps,
        SNAP_PX,
        lo,
        hi
      )
      const dv =
        mode === 'value'
          ? -((m.clientY - startY) * scaleY) / (plotH / Math.max(view.v1 - view.v0, 1e-9))
          : 0
      // Apply from original times (coalesced undo) — lastTo tracks live positions after prior coalesce merges.
      const moves = orig.map((x, i) => ({
        prop,
        t: lastTo[i],
        to: x.t + snapped,
        value: mode === 'value' ? clampKfValue(prop, x.v + dv) : undefined
      }))
      const err = relocateKeys(s, moves, `kfgraph:${prop}`)
      if (!err) lastTo = orig.map((x) => x.t + snapped)
      else onNote?.(err)
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      setSel(new Set(lastTo.map(idOf)))
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const dragHandle = (which: 'out' | 'inn') => (e: React.PointerEvent): void => {
    if (!primary || !handles) return
    const b = nextOf(primary)
    if (!b) return
    e.stopPropagation()
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    let outH: GraphHandle = { ...handles.out }
    let inH: GraphHandle = { ...handles.inn }
    const move = (ev: Event): void => {
      const m = ev as PointerEvent
      const svg = (el as SVGCircleElement).ownerSVGElement
      if (!svg) return
      const r = svg.getBoundingClientRect()
      const sx = ((m.clientX - r.left) / r.width) * W
      const sy = ((m.clientY - r.top) / r.height) * H
      const ht = { t: tOf(sx), v: vOf(sy) }
      if (which === 'out') outH = ht
      else inH = ht
      const easing = easingFromHandles(primary, b, outH, inH)
      void setKeyEasing(s, prop, primary.t, easing, `kfgraph-h:${prop}:${primary.t}`)
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const onBgDown = (e: React.PointerEvent<SVGSVGElement>): void => {
    if (e.button !== 0 || (e.target as Element).closest('.kf-graph-key, .kf-graph-handle')) return
    const svg = e.currentTarget.getBoundingClientRect()
    const sx = ((e.clientX - svg.left) / svg.width) * W
    const sy = ((e.clientY - svg.top) / svg.height) * H
    setSel(new Set())
    setBox({ x0: sx, y0: sy, x1: sx, y1: sy })
    const move = (m: PointerEvent): void => {
      const x1 = ((m.clientX - svg.left) / svg.width) * W
      const y1 = ((m.clientY - svg.top) / svg.height) * H
      setBox({ x0: sx, y0: sy, x1, y1 })
    }
    const up = (m: PointerEvent): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      const x1 = ((m.clientX - svg.left) / svg.width) * W
      const y1 = ((m.clientY - svg.top) / svg.height) * H
      const left = Math.min(sx, x1)
      const right = Math.max(sx, x1)
      const top = Math.min(sy, y1)
      const bottom = Math.max(sy, y1)
      if (right - left > 4 || bottom - top > 4) {
        const next = new Set<SelId>()
        for (const k of keys) {
          const px = xOf(k.t)
          const py = yOf(mode === 'value' ? k.v : sampleSpeed(keys, k.t))
          if (px >= left && px <= right && py >= top && py <= bottom) next.add(idOf(k.t))
        }
        setSel(next)
      }
      setBox(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const applyPreset = (easing: (typeof EASING_PRESETS)[number]['e']): void => {
    const targets = selectedKeys.length ? selectedKeys : primary ? [primary] : []
    if (!targets.length) {
      onNote?.('Select a keyframe to change its easing.')
      return
    }
    void setEasingKeys(
      s,
      targets.map((k) => ({ prop, t: k.t })),
      easing
    )
  }

  return (
    <div
      ref={ref}
      className="kf-graph"
      role="dialog"
      aria-label={`Value graph: ${label}`}
      data-testid="kf-graph"
      data-mode={mode}
      style={{ left: pos.left, top: pos.top }}
    >
      <strong className="small">
        {label} · {mode === 'value' ? 'Value graph' : 'Speed graph'}
      </strong>
      <div className="kf-graph-toolbar" role="toolbar" aria-label="Graph tools">
        <Button kind="ghost" className="kf-graph-mode" selected={mode === 'value'} onClick={() => { setMode('value'); setView(fitRange(keys, prop, 'value')) }}>
          Value
        </Button>
        <Button kind="ghost" className="kf-graph-mode" selected={mode === 'speed'} onClick={() => { setMode('speed'); setView(fitRange(keys, prop, 'speed')) }}>
          Speed
        </Button>
        <Button kind="ghost" onClick={fit} title="Fit keys in view">
          Fit
        </Button>
        <Button kind="ghost" onClick={() => zoom(0.7)} title="Zoom in" aria-label="Zoom in">
          +
        </Button>
        <Button kind="ghost" onClick={() => zoom(1.4)} title="Zoom out" aria-label="Zoom out">
          −
        </Button>
        <span className="muted small">
          {sel.size ? `${sel.size} selected` : 'Click · Shift multi · box-select'}
        </span>
      </div>
      <div className="kf-graph-canvas-wrap">
        <svg
          className="kf-graph-canvas"
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          aria-label={`${label} ${mode} graph: drag keyframes${mode === 'value' ? ' and handles' : ''}`}
          onPointerDown={onBgDown}
        >
          <line className="kf-graph-grid" x1={PAD.l} y1={yOf(0)} x2={W - PAD.r} y2={yOf(0)} />
          <line className="kf-graph-grid" x1={xOf(0)} y1={PAD.t} x2={xOf(0)} y2={H - PAD.b} />
          {localNow >= view.t0 && localNow <= view.t1 && (
            <line className="kf-graph-playhead" x1={xOf(localNow)} y1={PAD.t} x2={xOf(localNow)} y2={H - PAD.b} />
          )}
          <path className="kf-graph-curve" d={pathD} />
          {handles && primary && nextOf(primary) && (
            <>
              <line x1={xOf(primary.t)} y1={yOf(primary.v)} x2={xOf(handles.out.t)} y2={yOf(handles.out.v)} stroke="var(--muted)" />
              <line
                x1={xOf(nextOf(primary)!.t)}
                y1={yOf(nextOf(primary)!.v)}
                x2={xOf(handles.inn.t)}
                y2={yOf(handles.inn.v)}
                stroke="var(--muted)"
              />
              <circle className="kf-graph-handle" cx={xOf(handles.out.t)} cy={yOf(handles.out.v)} r={5} onPointerDown={dragHandle('out')}>
                <title>Outgoing handle</title>
              </circle>
              <circle className="kf-graph-handle" cx={xOf(handles.inn.t)} cy={yOf(handles.inn.v)} r={5} onPointerDown={dragHandle('inn')}>
                <title>Incoming handle</title>
              </circle>
            </>
          )}
          {keys.map((k) => {
            const vy = mode === 'value' ? k.v : sampleSpeed(keys, k.t)
            const selected = sel.has(idOf(k.t))
            return (
              <circle
                key={idOf(k.t)}
                className={`kf-graph-key${selected ? ' selected' : ''}`}
                cx={xOf(k.t)}
                cy={yOf(vy)}
                r={6}
                role="button"
                tabIndex={0}
                aria-label={`${label} keyframe at ${k.t.toFixed(2)} s, value ${k.v}`}
                aria-pressed={selected}
                onPointerDown={(e) => onKeyPointer(e, k)}
              />
            )
          })}
          {box && (
            <rect
              className="kf-graph-box"
              x={Math.min(box.x0, box.x1)}
              y={Math.min(box.y0, box.y1)}
              width={Math.abs(box.x1 - box.x0)}
              height={Math.abs(box.y1 - box.y0)}
            />
          )}
        </svg>
      </div>
      <div className="kf-graph-presets" role="group" aria-label="Easing presets">
        {EASING_PRESETS.map((p) => (
          <Button key={p.e.k} kind={primary?.e.k === p.e.k ? 'primary' : 'secondary'} title={p.tip} onClick={() => applyPreset(p.e)}>
            {p.label}
          </Button>
        ))}
      </div>
      <p className="muted small kf-graph-hint">
        {mode === 'speed'
          ? 'Speed is derived (units/s). Switch to Value to edit heights; Undo/Redo use Edit menu.'
          : primary
            ? `${easingName(primary.e)}. Drag handles to shape the move to the next keyframe.`
            : 'Select a keyframe to edit easing handles. Delete removes the selection.'}
      </p>
      <div className="kf-graph-footer">
        <span className="muted small">{keys.length} keyframe{keys.length === 1 ? '' : 's'}</span>
        <Button kind="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  )
}
