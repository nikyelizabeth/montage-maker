import { useEffect, useRef, useState } from 'react'
import { ease, KEY_EPS, type Easing, type EasingKind, type KfProp } from '../../../shared/montage/keyframes'
import { useAutoKey, gotoKey, keyState, localAt, PROP_LABELS, setAutoKey, setKeyEasing, toggleKey, type KfSubject } from '../store/keyframeEdits'
import { usePreviewState } from '../preview/active'
import { IconButton } from '../ui'
import { KeyframeGraph } from './KeyframeGraph'
import { EASING_PRESETS, easingName } from './keyframePresets'

export { EASING_PRESETS, easingName } from './keyframePresets'

/** A diamond shape: empty (not animated), half (animated, between keyframes) or filled (on a keyframe). */
export function Diamond({ state, size = 14 }: { state: 'none' | 'between' | 'on'; size?: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden className="kf-diamond-svg">
      <path d="M7 1 L13 7 L7 13 L1 7 Z" fill={state === 'on' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      {state === 'between' && <path d="M7 1 L1 7 L7 13 Z" fill="currentColor" />}
    </svg>
  )
}

/** Easing popover: presets and a small cubic-bezier editor with two draggable handles. */
export function EasingPopover({ x, y, value, onChange, onClose, title }: { x: number; y: number; value: Easing; onChange: (e: Easing, coalesce: boolean) => void; onClose: () => void; title: string }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: x, top: y })
  useEffect(() => {
    const el = ref.current
    if (el) setPos({ left: Math.max(4, Math.min(x, window.innerWidth - el.offsetWidth - 4)), top: Math.max(4, Math.min(y, window.innerHeight - el.offsetHeight - 4)) })
  }, [x, y])
  useEffect(() => {
    const down = (e: PointerEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key)
    }
  }, [onClose])
  const b: [number, number, number, number] = value.k === 'bezier' && value.b ? value.b : presetBezier(value.k)
  const S = 120
  // y range shown: -0.5 .. 1.5 (handles can go beyond 0..1 for overshoot)
  const px = (v: number): number => 10 + v * (S - 20)
  const py = (v: number): number => 10 + (1.25 - v) * ((S - 20) / 1.5)
  const drag = (which: 0 | 1) => (e: React.PointerEvent<SVGCircleElement>): void => {
    e.preventDefault()
    const svg = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent): void => {
      const vx = Math.min(1, Math.max(0, ((m.clientX - svg.left) * (S / svg.width) - 10) / (S - 20)))
      const vy = Math.min(1.25, Math.max(-0.25, 1.25 - ((m.clientY - svg.top) * (S / svg.height) - 10) / ((S - 20) / 1.5)))
      const next: [number, number, number, number] = [...b]
      next[which * 2] = Math.round(vx * 100) / 100
      next[which * 2 + 1] = Math.round(vy * 100) / 100
      onChange({ k: 'bezier', b: next }, true)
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
  const curve = Array.from({ length: 33 }, (_, i) => {
    const u = i / 32
    return `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(ease({ k: 'bezier', b }, u)).toFixed(1)}`
  }).join(' ')
  return (
    <div ref={ref} className="kf-popover" role="dialog" aria-label={`Easing: ${title}`} style={{ left: pos.left, top: pos.top }}>
      <strong className="small">Easing · {title}</strong>
      <div className="kf-presets">
        {EASING_PRESETS.map((p) => (
          <button key={p.e.k} className={value.k === p.e.k ? 'primary' : ''} title={p.tip} onClick={() => onChange(p.e, false)}>
            {p.label}
          </button>
        ))}
      </div>
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} className="kf-bezier" aria-label="Curve editor: drag the two handles">
        <rect x={px(0)} y={py(1)} width={px(1) - px(0)} height={py(0) - py(1)} fill="none" stroke="var(--border)" />
        <line x1={px(0)} y1={py(0)} x2={px(b[0])} y2={py(b[1])} stroke="var(--muted)" />
        <line x1={px(1)} y1={py(1)} x2={px(b[2])} y2={py(b[3])} stroke="var(--muted)" />
        <path d={curve} fill="none" stroke="var(--accent)" strokeWidth="2" />
        <circle cx={px(b[0])} cy={py(b[1])} r="6" fill="var(--accent)" className="kf-handle" onPointerDown={drag(0)}>
          <title>First handle</title>
        </circle>
        <circle cx={px(b[2])} cy={py(b[3])} r="6" fill="var(--accent)" className="kf-handle" onPointerDown={drag(1)}>
          <title>Second handle</title>
        </circle>
      </svg>
      <p className="muted small">{easingName(value)}. Drag the handles to shape the move to the next keyframe.</p>
      <button onClick={onClose}>Done</button>
    </div>
  )
}

/** The control points of a preset (for showing it in the editor; picking one stores the preset itself). */
function presetBezier(k: EasingKind): [number, number, number, number] {
  switch (k) {
    case 'in':
      return [0.42, 0, 1, 1]
    case 'out':
      return [0, 0, 0.58, 1]
    case 'inOut':
      return [0.42, 0, 0.58, 1]
    default:
      return [0.33, 0.33, 0.67, 0.67]
  }
}

/** Easing popover bound to one key of a subject (edits are one undo step each; handle drags merge). */
export function KeyEasingPopover({ s, prop, t, x, y, onClose }: { s: KfSubject; prop: KfProp; t: number; x: number; y: number; onClose: () => void }): React.JSX.Element {
  const key = s.kf?.[prop]?.find((k) => Math.abs(k.t - t) < KEY_EPS)
  return (
    <EasingPopover
      x={x}
      y={y}
      title={`${PROP_LABELS[prop] ?? prop} at ${t.toFixed(2)} s`}
      value={key?.e ?? { k: 'linear' }}
      onChange={(e, merge) => void setKeyEasing(s, prop, t, e, merge ? `kfease:${prop}:${t}` : undefined)}
      onClose={onClose}
    />
  )
}

/**
 * The inspector row for one animatable property: previous/next keyframe arrows, the diamond (adds or removes a key at the
 * playhead) and, when the playhead is on a key, an easing button. Right-click the diamond for the easing too.
 */
export function KeyframeDiamond({ s, prop, onNote }: { s: KfSubject; prop: KfProp; onNote?: (msg: string | null) => void }): React.JSX.Element {
  const preview = usePreviewState()
  const now = preview?.time ?? 0
  const local = localAt(s, now)
  const state = keyState(s, prop, local)
  const label = PROP_LABELS[prop] ?? prop
  const [easeAt, setEase] = useState<{ x: number; y: number } | null>(null)
  const [graphAt, setGraph] = useState<{ x: number; y: number } | null>(null)
  const animated = state !== 'none'
  const keyT = local !== null && state === 'on' ? (s.kf?.[prop]?.find((k) => Math.abs(k.t - local) < KEY_EPS)?.t ?? null) : null
  const openEase = (x: number, y: number): void => {
    if (keyT === null) onNote?.('Move the playhead onto a keyframe to change its easing.')
    else setEase({ x, y })
  }
  const openGraph = (x: number, y: number): void => {
    if (!animated) onNote?.('Add at least one keyframe to open the value graph.')
    else setGraph({ x, y })
  }
  return (
    <span className="kf-ctl">
      {animated && (
        <button className="icon-btn kf-arrow" aria-label={`Previous ${label} keyframe`} title="Previous keyframe" onClick={() => gotoKey(s, prop, -1, now)}>
          ‹
        </button>
      )}
      <button
        className={`icon-btn kf-diamond ${state}`}
        aria-label={`${label} keyframe at the playhead`}
        aria-pressed={state === 'on'}
        title={
          local === null
            ? 'Move the playhead onto the selected item to add a keyframe'
            : state === 'on'
              ? `Remove the ${label} keyframe at the playhead (right-click: easing)`
              : `Add a ${label} keyframe at the playhead${state === 'between' ? ' (the value is animated between keyframes)' : ''}`
        }
        disabled={local === null}
        onClick={() => onNote?.(toggleKey(s, prop, now))}
        onContextMenu={(e) => {
          e.preventDefault()
          openEase(e.clientX, e.clientY)
        }}
      >
        <Diamond state={state} />
      </button>
      {animated && (
        <button className="icon-btn kf-arrow" aria-label={`Next ${label} keyframe`} title="Next keyframe" onClick={() => gotoKey(s, prop, 1, now)}>
          ›
        </button>
      )}
      {keyT !== null && (
        <button
          className="icon-btn kf-ease"
          aria-label={`Easing of the ${label} keyframe`}
          title="Easing of the move from this keyframe to the next"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            openEase(r.left, r.bottom + 4)
          }}
        >
          ∿
        </button>
      )}
      {animated && (
        <IconButton
          className="kf-graph-open"
          label={`Value graph for ${label}`}
          title="Open the value/speed graph for this property"
          data-testid="kf-graph-open"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            openGraph(r.left, r.bottom + 4)
          }}
        >
          ▤
        </IconButton>
      )}
      {easeAt && keyT !== null && <KeyEasingPopover s={s} prop={prop} t={keyT} x={easeAt.x} y={easeAt.y} onClose={() => setEase(null)} />}
      {graphAt && <KeyframeGraph s={s} prop={prop} x={graphAt.x} y={graphAt.y} onClose={() => setGraph(null)} onNote={onNote} />}
    </span>
  )
}

/** The auto-key switch (shown in the lane header and beside the Inspector rows). */
export function AutoKeyToggle(): React.JSX.Element {
  const on = useAutoKey()
  return (
    <label className="check small" title="On: changing an animated value between keyframes adds a keyframe there. Off: use the diamond to add keyframes yourself.">
      <input type="checkbox" checked={on} onChange={(e) => setAutoKey(e.target.checked)} /> Auto-key
    </label>
  )
}
