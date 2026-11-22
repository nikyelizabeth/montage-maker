import { useEffect, useMemo, useRef, useState } from 'react'
import type { ClipInstance } from '../../../shared/montage/model'
import { activeRamp, cleanRamp, RAMP_MAX_KEYS, SPEED_MAX, SPEED_MIN, type SpeedKey } from '../../../shared/montage/speed'
import { applyRamp } from '../store/clipEdits'
import { Button } from '../ui/Button'
import { addKeyInGap, moveKey, RAMP_PRESETS, rampOutcome, removeKeyAt, startKeys } from './speedRampMath'

const W = 260
const H = 84
// Key time / speed: number and unit stay on one row (the shared two-column .field grid wrapped the unit under the number).
const FIELD: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 4, flex: '1 1 0', minWidth: 0, margin: '2px 0' }
const PAD = { l: 26, r: 8, t: 8, b: 16 }
const fmt = (n: number): string => `${+n.toFixed(2)}`

/**
 * Speed curve (SF-1 ramp) for ONE video clip: edit a draft curve (presets, drag the handles, type exact times and
 * speeds), see what it does to the clip's length and sound, then Apply as a single undo step. Reset drops the draft.
 * The clip keeps its normal Speed controls; a ramp replaces the constant speed while it is set.
 */
export function SpeedRampEditor({ clip, ripple, onNote }: { clip: ClipInstance; ripple: boolean; onNote: (n: string | null) => void }): React.JSX.Element {
  const play = clip.duration - clip.hold
  const committed = activeRamp(clip)
  const committedKey = JSON.stringify(committed ?? null)
  const [draft, setDraft] = useState<SpeedKey[]>(() => startKeys(clip, play))
  const [sel, setSel] = useState(0)
  const svg = useRef<SVGSVGElement>(null)
  // A different clip, or the ramp changed from outside (undo, redo, another control): start again from what the clip has.
  useEffect(() => {
    setDraft(startKeys(clip, clip.duration - clip.hold))
    setSel(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip.id, committedKey])
  const out = useMemo(() => rampOutcome(clip, play, draft, ripple), [clip, play, draft, ripple])
  const dirty = JSON.stringify(draft) !== JSON.stringify(startKeys(clip, play))
  const span = Math.max(play, draft[draft.length - 1].t, 0.1)
  const px = (t: number): number => PAD.l + (t / span) * (W - PAD.l - PAD.r)
  const py = (s: number): number => PAD.t + (1 - s / SPEED_MAX) * (H - PAD.t - PAD.b)
  const fromPointer = (e: { clientX: number; clientY: number }): { t: number; speed: number } => {
    const r = svg.current!.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    const y = ((e.clientY - r.top) / r.height) * H
    return { t: ((x - PAD.l) / (W - PAD.l - PAD.r)) * span, speed: (1 - (y - PAD.t) / (H - PAD.t - PAD.b)) * SPEED_MAX }
  }
  const drag = (i: number) => (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    e.preventDefault()
    setSel(i)
    const el = e.currentTarget as Element
    el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent): void => {
      const p = fromPointer(m)
      setDraft((d) => moveKey(d, i, p.t, p.speed))
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move as EventListener)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move as EventListener)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  const onKey = (i: number) => (e: React.KeyboardEvent): void => {
    const k = draft[i]
    const dt = e.shiftKey ? 0.5 : 0.05
    const ds = e.shiftKey ? 0.5 : 0.05
    let next: SpeedKey[] | null = null
    if (e.key === 'ArrowLeft') next = moveKey(draft, i, k.t - dt, k.speed)
    else if (e.key === 'ArrowRight') next = moveKey(draft, i, k.t + dt, k.speed)
    else if (e.key === 'ArrowUp') next = moveKey(draft, i, k.t, k.speed + ds)
    else if (e.key === 'ArrowDown') next = moveKey(draft, i, k.t, k.speed - ds)
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      next = removeKeyAt(draft, i)
      setSel(Math.max(0, i - 1))
    }
    if (!next) return
    e.preventDefault()
    setDraft(next)
  }
  const apply = (): void => {
    const keys = cleanRamp(draft)
    if (!keys) return
    const r = applyRamp('selected', keys, ripple, 'Speed ramp')
    onNote(r.skipped ? 'This clip can’t take a speed ramp (a freeze frame, or a reversed clip that would use more than 20 s of video).' : null)
  }
  const clear = (): void => {
    applyRamp('selected', null, ripple, 'Clear speed ramp')
    onNote(null)
  }
  const line = draft.map((k) => `${px(k.t)},${py(k.speed)}`).join(' ')
  const unit = ripple ? 'The clip' : 'The clip keeps its length and'
  return (
    <div className="speed-ramp" data-testid="speed-ramp-editor" role="group" aria-label="Speed curve">
      <div className="row" role="group" aria-label="Speed curve presets" style={{ flexWrap: 'wrap' }}>
        {RAMP_PRESETS.map((p) => (
          <button key={p.id} type="button" title={p.title} data-testid={`ramp-preset-${p.id}`} onClick={() => { setDraft(p.keys(play)); setSel(0) }}>
            {p.label}
          </button>
        ))}
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Speed over the clip's play time" data-testid="speed-ramp-graph" style={{ touchAction: 'none' }}>
        {[0, 1, 2, 4].map((s) => (
          <g key={s}>
            <line x1={PAD.l} x2={W - PAD.r} y1={py(s)} y2={py(s)} stroke="var(--border)" strokeWidth={s === 1 ? 1 : 0.5} strokeDasharray={s === 1 ? undefined : '2 3'} />
            <text x={PAD.l - 4} y={py(s) + 3} textAnchor="end" fontSize={8} fill="var(--muted)">{s}×</text>
          </g>
        ))}
        <text x={PAD.l} y={H - 3} fontSize={8} fill="var(--muted)">0 s</text>
        <text x={W - PAD.r} y={H - 3} fontSize={8} textAnchor="end" fill="var(--muted)">{fmt(span)} s</text>
        <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={1.5} />
        {draft.map((k, i) => (
          <circle
            key={i}
            cx={px(k.t)}
            cy={py(k.speed)}
            r={i === sel ? 5 : 4}
            tabIndex={0}
            role="slider"
            aria-label={`Key ${i + 1}: ${fmt(k.t)} s, ${fmt(k.speed)}×`}
            aria-valuenow={k.speed}
            aria-valuemin={SPEED_MIN}
            aria-valuemax={SPEED_MAX}
            data-testid={`ramp-key-${i}`}
            fill={i === sel ? 'var(--accent)' : 'var(--panel)'}
            stroke="var(--accent)"
            strokeWidth={1.5}
            style={{ cursor: 'grab' }}
            onPointerDown={drag(i)}
            onFocus={() => setSel(i)}
            onKeyDown={onKey(i)}
          />
        ))}
      </svg>
      <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }} data-testid="ramp-key-fields">
        <label style={FIELD}>
          <span style={{ whiteSpace: 'nowrap' }}>Key {sel + 1}</span>
          <input type="number" style={{ flex: '1 1 0', minWidth: 0, width: '100%' }} min={0} step={0.1}disabled={sel === 0} value={fmt(draft[sel]?.t ?? 0)} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setDraft((d) => moveKey(d, sel, v, d[sel].speed)) }} data-testid="ramp-key-time" />
          <span className="value" style={{ whiteSpace: 'nowrap' }}>s</span>
        </label>
        <label style={FIELD}>
          <span style={{ whiteSpace: 'nowrap' }}>speed</span>
          <input type="number" style={{ flex: '1 1 0', minWidth: 0, width: '100%' }} min={SPEED_MIN}max={SPEED_MAX} step={0.05} value={fmt(draft[sel]?.speed ?? 1)} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setDraft((d) => moveKey(d, sel, d[sel].t, v)) }} data-testid="ramp-key-speed" />
          <span className="value" style={{ whiteSpace: 'nowrap' }}>×</span>
        </label>
      </div>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <Button type="button" disabled={draft.length >= RAMP_MAX_KEYS} onClick={() => setDraft((d) => addKeyInGap(d) ?? d)} title="Adds a key in the widest gap">Add key</Button>
        <Button type="button" disabled={draft.length <= 2 || sel === 0 || sel === draft.length - 1} onClick={() => { setDraft((d) => removeKeyAt(d, sel)); setSel((s) => Math.max(0, s - 1)) }} title="Removes the selected key (the first and last stay)">Remove key</Button>
        <Button type="button" disabled={!dirty} onClick={() => setDraft(startKeys(clip, play))} title="Drops the changes and goes back to what the clip has now" data-testid="ramp-reset">Reset</Button>
      </div>
      <div style={{ position: 'sticky', bottom: 0, background: 'var(--panel)', paddingTop: 2, zIndex: 1 }} data-testid="ramp-footer">
      <p className="muted small" style={{ margin: '2px 0 4px' }} data-testid="ramp-outcome" aria-live="polite">
        {out.valid
          ? ripple
            ? `${unit} becomes ${fmt(out.playAfter)} s long (now ${fmt(out.playBefore)} s), playing the same ${fmt(out.sourceBefore)} s of video. Sound is off while a clip is ramped.`
            : `${unit} uses ${fmt(out.sourceAfter)} s of video instead of ${fmt(out.sourceBefore)} s. Sound is off while a clip is ramped.`
          : 'Needs at least two keys with two different speeds.'}
      </p>
      <div className="row">
        <Button type="button" kind="primary" disabled={!out.valid || !dirty} onClick={apply} data-testid="ramp-apply" title="Applies the curve as one undo step">Apply speed curve</Button>
        <Button type="button" disabled={!committed} onClick={clear} data-testid="ramp-clear" title="Goes back to the constant speed">Remove ramp</Button>
      </div>
      </div>
    </div>
  )
}
