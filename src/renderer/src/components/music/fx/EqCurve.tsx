import { useRef, useState } from 'react'
import { INSERT_PARAMS, PEQ_BANDS, PEQ_SHAPE_LABELS } from '../../../../../shared/audioInserts'
import { logFreqs, peqBand, peqResponseDb, peqSlope } from '../../../../../shared/music/eqCurve'
import { formatParam } from './insertEditorModel'

/**
 * Response curve of the parametric EQ (insert type parametricEq) with one node per band and a handle per high-/low-pass.
 * Drag a node: frequency (x) and gain (y); wheel or Alt+drag: Q. Keyboard on a focused node: Left/Right frequency, Up/Down
 * gain, PageUp/PageDown Q (Shift = fine), Home = band defaults. A gesture changes the curve locally and commits ONCE when it
 * ends (pointer up, key up, wheel pause), so one undo step. No spectrum: the engine does not provide one.
 */
const W = 400
const H = 160
const LO = 20
const HI = 20000
const DB = 24
const FREQS = logFreqs(161)
const P = INSERT_PARAMS.parametricEq

export const xOf = (f: number): number => (Math.log(Math.min(HI, Math.max(LO, f)) / LO) / Math.log(HI / LO)) * W
export const fOf = (x: number): number => LO * (HI / LO) ** Math.min(1, Math.max(0, x / W))
export const yOf = (db: number): number => H / 2 - (Math.max(-DB, Math.min(DB, db)) / DB) * (H / 2)
export const dbOf = (y: number): number => Math.max(-DB, Math.min(DB, ((H / 2 - y) / (H / 2)) * DB))
const round = (v: number, d: number): number => Number(v.toFixed(d))
const clampTo = (i: number, v: number): number => Math.min(P[i].max, Math.max(P[i].min, v))

type Drag = { kind: 'band' | 'pass'; index: number; startX: number; startY: number; base: Record<number, number>; alt: boolean }

export function EqCurve({ params, rate, owner, onCommit }: { params: readonly number[]; rate: number; owner: string; onCommit: (change: Record<number, number>, label: string) => void }): React.JSX.Element {
  const [local, setLocalState] = useState<Record<number, number> | null>(null)
  const localRef = useRef<Record<number, number> | null>(null)
  const drag = useRef<Drag | null>(null)
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const setLocal = (v: Record<number, number> | null): void => {
    localRef.current = v
    setLocalState(v)
  }
  const view = params.map((v, i) => local?.[i] ?? v)
  const commit = (label: string): void => {
    const l = localRef.current
    setLocal(null)
    if (!l) return
    const change: Record<number, number> = {}
    for (const [k, v] of Object.entries(l)) if (params[Number(k)] !== v) change[Number(k)] = v
    if (Object.keys(change).length) onCommit(change, label)
  }
  const patch = (p: Record<number, number>): void => setLocal({ ...(localRef.current ?? {}), ...p })
  const toSvg = (e: React.PointerEvent | React.WheelEvent): { x: number; y: number } => {
    const r = svg.current?.getBoundingClientRect()
    if (!r || r.width <= 0 || r.height <= 0) return { x: 0, y: 0 }
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
  }

  const path = FREQS.map((f, i) => `${i ? 'L' : 'M'}${xOf(f).toFixed(1)},${yOf(peqResponseDb(view, f, rate)).toFixed(1)}`).join(' ')

  const bandKeys = (b: number, e: React.KeyboardEvent): void => {
    const fi = 4 * b + 1, gi = fi + 1, qi = fi + 2
    const fine = e.shiftKey
    const f = view[fi], g = view[gi], q = view[qi]
    let next: Record<number, number> | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') next = { [fi]: round(clampTo(fi, f * 2 ** ((e.key === 'ArrowRight' ? 1 : -1) / (fine ? 48 : 12))), 2) }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') next = { [gi]: round(clampTo(gi, g + (e.key === 'ArrowUp' ? 1 : -1) * (fine ? 0.1 : 0.5)), 2) }
    else if (e.key === 'PageUp' || e.key === 'PageDown') {
      const k = fine ? 1.02 : 1.12
      next = { [qi]: round(clampTo(qi, e.key === 'PageUp' ? q * k : q / k), 3) }
    }
    else if (e.key === 'Home') next = { [fi]: P[fi].def, [gi]: P[gi].def, [qi]: P[qi].def }
    if (!next) return
    e.preventDefault()
    patch(next)
  }
  const passKeys = (k: 0 | 1, e: React.KeyboardEvent): void => {
    const fi = k === 0 ? 25 : 27
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    patch({ [fi]: round(clampTo(fi, view[fi] * 2 ** ((e.key === 'ArrowRight' ? 1 : -1) / (e.shiftKey ? 48 : 12))), 2) })
  }
  const down = (e: React.PointerEvent, kind: 'band' | 'pass', index: number): void => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const p = toSvg(e)
    drag.current = { kind, index, startX: p.x, startY: p.y, base: kind === 'band' ? { 1: view[4 * index + 1], 2: view[4 * index + 2], 3: view[4 * index + 3] } : { 1: view[index === 0 ? 25 : 27] }, alt: e.altKey }
  }
  const move = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d || e.buttons !== 1) return
    const p = toSvg(e)
    if (d.kind === 'pass') {
      const fi = d.index === 0 ? 25 : 27
      patch({ [fi]: round(clampTo(fi, fOf(xOf(d.base[1]) + p.x - d.startX)), 2) })
      return
    }
    const fi = 4 * d.index + 1
    if (d.alt) patch({ [fi + 2]: round(clampTo(fi + 2, d.base[3] * 2 ** ((d.startY - p.y) / 40)), 3) })
    else patch({ [fi]: round(clampTo(fi, fOf(xOf(d.base[1]) + p.x - d.startX)), 2), [fi + 1]: round(clampTo(fi + 1, dbOf(yOf(d.base[2]) + p.y - d.startY)), 2) })
  }
  const up = (label: string): void => {
    if (!drag.current) return
    drag.current = null
    commit(label)
  }
  const wheel = (b: number, e: React.WheelEvent): void => {
    const qi = 4 * b + 3
    patch({ [qi]: round(clampTo(qi, view[qi] * (e.deltaY < 0 ? 1.08 : 1 / 1.08)), 3) })
    if (wheelTimer.current) clearTimeout(wheelTimer.current)
    wheelTimer.current = setTimeout(() => commit(`Change Band ${b + 1} Q`), 250)
  }

  const nodes = Array.from({ length: PEQ_BANDS }, (_, b) => {
    const band = peqBand(view, b)
    const label = `Band ${b + 1} (${PEQ_SHAPE_LABELS[band.shape]})`
    const text = band.shape === 0 ? 'off' : `${formatParam(P[4 * b + 1], band.freq)}, ${band.shape === 4 ? 'notch' : formatParam(P[4 * b + 2], band.gain)}, Q ${round(band.q, 2)}`
    const y = band.shape === 4 || band.shape === 0 ? yOf(0) : yOf(band.gain)
    return (
      <g key={b} className={`fx-eq-node${band.shape === 0 ? ' off' : ''}`} data-testid="fx-eq-node" data-band={b} role="slider" tabIndex={0} aria-label={`${label} on ${owner}`} aria-valuetext={text}
        aria-valuemin={P[4 * b + 1].min} aria-valuemax={P[4 * b + 1].max} aria-valuenow={round(band.freq, 2)}
        transform={`translate(${xOf(band.freq).toFixed(1)} ${y.toFixed(1)})`}
        onKeyDown={(e) => bandKeys(b, e)} onKeyUp={() => commit(`Change Band ${b + 1}`)} onBlur={() => commit(`Change Band ${b + 1}`)}
        onPointerDown={(e) => down(e, 'band', b)} onPointerMove={move} onPointerUp={() => up(`Change Band ${b + 1}`)} onWheel={(e) => wheel(b, e)}>
        <title>{`${label}: ${text}`}</title>
        <circle r={7} />
        <text y={3.5} textAnchor="middle">{b + 1}</text>
      </g>
    )
  })
  const passes = ([0, 1] as const).map((k) => {
    const fi = k === 0 ? 25 : 27
    const slope = peqSlope(view[fi - 1])
    const name = k === 0 ? 'High-pass' : 'Low-pass'
    const text = `${formatParam(P[fi], view[fi])}, ${slope === 0 ? 'off' : `${slope} dB/oct`}`
    return (
      <g key={k} className={`fx-eq-pass${slope === 0 ? ' off' : ''}`} data-testid="fx-eq-pass" data-pass={k === 0 ? 'hp' : 'lp'} role="slider" tabIndex={0} aria-label={`${name} frequency on ${owner}`} aria-valuetext={text}
        aria-valuemin={P[fi].min} aria-valuemax={P[fi].max} aria-valuenow={round(view[fi], 2)}
        transform={`translate(${xOf(view[fi]).toFixed(1)} ${H - 10})`}
        onKeyDown={(e) => passKeys(k, e)} onKeyUp={() => commit(`Change ${name} frequency`)} onBlur={() => commit(`Change ${name} frequency`)}
        onPointerDown={(e) => down(e, 'pass', k)} onPointerMove={move} onPointerUp={() => up(`Change ${name} frequency`)}>
        <title>{`${name}: ${text}`}</title>
        <path d="M-6,6 L0,-6 L6,6 Z" />
      </g>
    )
  })
  return (
    <svg ref={svg} className="fx-eq" data-testid="fx-eq-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="group" aria-label={`Parametric EQ response on ${owner}`}>
      {[100, 1000, 10000].map((f) => <line key={f} className="fx-eq-grid" x1={xOf(f)} x2={xOf(f)} y1={0} y2={H} />)}
      {[-12, 0, 12].map((d) => <line key={d} className={`fx-eq-grid${d === 0 ? ' zero' : ''}`} x1={0} x2={W} y1={yOf(d)} y2={yOf(d)} />)}
      {[[100, '100'], [1000, '1k'], [10000, '10k']].map(([f, t]) => <text key={t} className="fx-eq-axis" x={xOf(f as number) + 3} y={H - 3}>{t}</text>)}
      <path className="fx-eq-line" data-testid="fx-eq-line" d={path} />
      {passes}
      {nodes}
    </svg>
  )
}
