/**
 * Image Studio "Local" tab (IMG-masks, dark behind `imageStudio`): local adjustments limited by a selection, painted mask or gradient.
 * A hook holds the tool state; `MaskOverlay` sits over the picture and records brush/eraser strokes and lasso outlines (committed on
 * pointer up); `MasksPanel` is the tab body. All data goes into the quick-edit stack (`local`), so it follows the same save, reset
 * and export path as every other edit. The original file is never touched.
 */
import { useRef, useState } from 'react'
import { Button, Checkbox, Slider } from '../../ui'
import {
  MAX_LOCAL_ADJUSTMENTS, MAX_STROKE_POINTS, MAX_STROKES, defaultLocalAdjustment, simplifyLasso,
  type ImageMaskPart, type LocalAdjustment, type MaskCombine, type PaintStroke
} from '../../../../shared/imageMasks'
import { BRUSH_PRESETS, DEFAULT_BRUSH, pressureOf, smoothPoints, type BrushParams, type BrushPoint } from '../../../../shared/imageBrush'
import type { QuickEditStack } from '../../../../shared/imageQuickEdit'
import type { GradeAdjustments } from '../../../../shared/colour/gradeSpec'

export type MaskTool = 'none' | 'brush' | 'eraser' | 'lasso'
type Kind = 'rect' | 'ellipse' | 'linear' | 'radial'

const ADJ: { key: keyof GradeAdjustments; label: string; max: number; step: number }[] = [
  { key: 'exposure', label: 'Exposure', max: 3, step: 0.1 },
  { key: 'contrast', label: 'Contrast', max: 1, step: 0.01 },
  { key: 'saturation', label: 'Saturation', max: 1, step: 0.01 },
  { key: 'vibrance', label: 'Vibrance', max: 1, step: 0.01 }
]
const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'rect', label: 'Rectangle' }, { kind: 'ellipse', label: 'Ellipse' }, { kind: 'linear', label: 'Linear' }, { kind: 'radial', label: 'Radial' }
]
const COMBINES: { id: MaskCombine; label: string }[] = [{ id: 'add', label: 'Add' }, { id: 'subtract', label: 'Subtract' }, { id: 'intersect', label: 'Intersect' }]

export interface MaskTools {
  list: LocalAdjustment[]
  active: LocalAdjustment | null
  activeId: string | null
  tool: MaskTool
  setTool: (t: MaskTool) => void
  combine: MaskCombine
  setCombine: (c: MaskCombine) => void
  brush: BrushParams
  setBrush: (b: BrushParams) => void
  select: (id: string | null) => void
  add: (kind: Kind) => void
  patch: (p: Partial<LocalAdjustment>) => void
  remove: () => void
  commitPart: (source: ImageMaskPart['source']) => void
  undoStroke: () => void
  updateFirst: (fn: (s: ImageMaskPart['source']) => ImageMaskPart['source']) => void
}

let seq = 0
const nextId = (p: string): string => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`

export function useImageMasks(stack: QuickEditStack, edit: (patch: Partial<QuickEditStack>) => void): MaskTools {
  const list = stack.local ?? []
  const [activeId, setActiveId] = useState<string | null>(null)
  const [tool, setTool] = useState<MaskTool>('none')
  const [combine, setCombine] = useState<MaskCombine>('add')
  const [brush, setBrush] = useState<BrushParams>(DEFAULT_BRUSH)
  const active = list.find((l) => l.id === activeId) ?? null
  const set = (next: LocalAdjustment[]): void => edit({ local: next.length ? next : undefined })
  const put = (l: LocalAdjustment): void => set(list.map((x) => (x.id === l.id ? l : x)))
  return {
    list, active, activeId, tool, setTool, combine, setCombine, brush, setBrush,
    select: (id) => { setActiveId(id); setTool('none') },
    add: (kind) => {
      if (list.length >= MAX_LOCAL_ADJUSTMENTS) return
      const l = { ...defaultLocalAdjustment(kind, nextId('l')), name: `${KINDS.find((k) => k.kind === kind)!.label} ${list.length + 1}`, adjust: { ...defaultLocalAdjustment(kind).adjust, exposure: 0.5 } }
      set([...list, l]); setActiveId(l.id); setTool('none')
    },
    patch: (p) => { if (active) put({ ...active, ...p }) },
    remove: () => { if (active) { set(list.filter((x) => x.id !== active.id)); setActiveId(null); setTool('none') } },
    // A brush/eraser/lasso gesture ends: brush strokes join the active adjustment's paint part (or start a new adjustment).
    commitPart: (source) => {
      const part: ImageMaskPart = { id: nextId('p'), combine: source.kind === 'paint' ? 'add' : combine, source }
      if (!active) {
        if (list.length >= MAX_LOCAL_ADJUSTMENTS) return
        const l: LocalAdjustment = { id: nextId('l'), name: source.kind === 'paint' ? 'Painted' : 'Lasso', parts: [{ ...part, combine: 'add' }], adjust: { ...defaultLocalAdjustment('rect').adjust, exposure: 0.5 } }
        set([...list, l]); setActiveId(l.id); return
      }
      if (source.kind === 'paint') {
        const i = active.parts.findIndex((p) => p.source.kind === 'paint')
        if (i >= 0) {
          const cur = active.parts[i]!.source as { kind: 'paint'; strokes: PaintStroke[] }
          const strokes = [...cur.strokes, ...source.strokes].slice(-MAX_STROKES)
          put({ ...active, parts: active.parts.map((p, j) => (j === i ? { ...p, source: { kind: 'paint', strokes } } : p)) })
          return
        }
      }
      put({ ...active, parts: [...active.parts, part].slice(0, 8) })
    },
    // Named undo for the newest brush/eraser stroke of the selected adjustment (an emptied paint part is dropped).
    undoStroke: () => {
      if (!active) return
      const i = active.parts.findIndex((p) => p.source.kind === 'paint')
      if (i < 0) return
      const strokes = (active.parts[i]!.source as { kind: 'paint'; strokes: PaintStroke[] }).strokes.slice(0, -1)
      put({ ...active, parts: strokes.length ? active.parts.map((p, j) => (j === i ? { ...p, source: { kind: 'paint', strokes } } : p)) : active.parts.filter((_, j) => j !== i) })
    },
    updateFirst: (fn) => { if (active) put({ ...active, parts: active.parts.map((p, i) => (i === 0 ? { ...p, source: fn(p.source) } : p)) }) }
  }
}

/** Pointer capture layer over the picture. Normalised coordinates are relative to the shown (edited) picture. */
export function MaskOverlay({ m }: { m: MaskTools }): React.JSX.Element | null {
  const ref = useRef<HTMLDivElement>(null)
  const [pts, setPts] = useState<BrushPoint[]>([])
  if (m.tool === 'none') return null
  const norm = (e: React.PointerEvent): BrushPoint => {
    const r = ref.current!.getBoundingClientRect()
    const p = m.tool === 'lasso' ? undefined : pressureOf(e.pointerType, e.pressure, m.brush.pressure)
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width))), y: Math.min(1, Math.max(0, (e.clientY - r.top) / Math.max(1, r.height))), ...(p === undefined ? {} : { p }) }
  }
  const end = (): void => {
    if (pts.length >= 1) {
      if (m.tool === 'lasso') {
        if (pts.length >= 3) m.commitPart({ kind: 'shape', shape: { id: nextId('s'), shape: 'polygon', points: simplifyLasso(pts) } })
      } else {
        const b = m.brush
        m.commitPart({ kind: 'paint', strokes: [{
          points: simplifyLasso(smoothPoints(pts, b.smoothing), MAX_STROKE_POINTS) as PaintStroke['points'], radius: b.radius, hardness: b.hardness,
          ...(b.opacity < 1 ? { opacity: b.opacity } : {}), ...(b.flow < 1 ? { flow: b.flow } : {}), ...(b.spacing !== DEFAULT_BRUSH.spacing ? { spacing: b.spacing } : {}),
          ...(m.tool === 'eraser' ? { erase: true } : {})
        }] })
      }
    }
    setPts([])
  }
  return (
    <div
      ref={ref}
      data-testid="mask-overlay"
      className="image-mask-overlay"
      style={{ position: 'absolute', inset: 0, cursor: 'crosshair', touchAction: 'none' }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setPts([norm(e)]) }}
      onPointerMove={(e) => { if (pts.length && pts.length < MAX_STROKE_POINTS * 4) setPts((p) => [...p, norm(e)]) }}
      onPointerUp={end}
      onPointerCancel={() => setPts([])}
    >
      {pts.length > 1 ? (
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" width="100%" height="100%" aria-hidden>
          <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--accent, currentColor)" strokeWidth={m.tool === 'lasso' ? 0.004 : m.brush.radius * 2} strokeOpacity={m.tool === 'lasso' ? 1 : 0.4} strokeLinecap="round" strokeLinejoin="round" vectorEffect={m.tool === 'lasso' ? 'non-scaling-stroke' : undefined} />
        </svg>
      ) : null}
    </div>
  )
}

/**
 * Persistent outline of the selected local adjustment (marching-ants style dashed line, never part of the output): rectangle,
 * ellipse, lasso polygon, radial extent, linear gradient start/end, and the painted strokes' path. Pure display; no pointer events.
 */
export function MaskOutline({ m }: { m: MaskTools }): React.JSX.Element | null {
  const a = m.active
  if (!a) return null
  const line = { fill: 'none', stroke: 'var(--accent, currentColor)', strokeWidth: 1.5, strokeDasharray: '5 4', vectorEffect: 'non-scaling-stroke' as const }
  const els: React.JSX.Element[] = []
  a.parts.forEach((p, i) => {
    const s = p.source
    if (s.kind === 'shape') {
      const sh = s.shape
      if (sh.shape === 'rect') els.push(<rect key={i} x={sh.x ?? 0} y={sh.y ?? 0} width={sh.w ?? 0.6} height={sh.h ?? 0.6} {...line} />)
      else if (sh.shape === 'ellipse') els.push(<ellipse key={i} cx={(sh.x ?? 0) + (sh.w ?? 0.6) / 2} cy={(sh.y ?? 0) + (sh.h ?? 0.6) / 2} rx={(sh.w ?? 0.6) / 2} ry={(sh.h ?? 0.6) / 2} {...line} />)
      else if (sh.shape === 'polygon' && sh.points?.length) els.push(<polygon key={i} points={sh.points.map((q) => `${q.x},${q.y}`).join(' ')} {...line} />)
    } else if (s.kind === 'radial') {
      els.push(<ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...line} />)
    } else if (s.kind === 'linear') {
      els.push(<line key={i} x1={s.x0} y1={s.y0} x2={s.x1} y2={s.y1} {...line} />)
    } else if (s.kind === 'paint') {
      s.strokes.forEach((st, j) => {
        if (st.points.length > 1) els.push(<polyline key={`${i}-${j}`} points={st.points.map((q) => `${q.x},${q.y}`).join(' ')} {...line} strokeDasharray={st.erase ? '2 4' : '5 4'} />)
      })
    }
  })
  if (!els.length) return null
  return (
    <svg data-testid="mask-outline" className="image-mask-outline" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {els}
    </svg>
  )
}

export function MasksPanel({ m }: { m: MaskTools }): React.JSX.Element {
  const a = m.active
  const first = a?.parts[0]?.source
  const full = m.list.length >= MAX_LOCAL_ADJUSTMENTS
  const tools: { id: MaskTool; label: string }[] = [{ id: 'brush', label: 'Brush' }, { id: 'eraser', label: 'Eraser' }, { id: 'lasso', label: 'Lasso' }]
  return (
    <div data-testid="qe-local" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }} role="group" aria-label="New local adjustment">
        {KINDS.map((k) => <Button key={k.kind} onClick={() => m.add(k.kind)} disabled={full} data-testid={`mask-add-${k.kind}`}>{k.label}</Button>)}
      </div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }} role="group" aria-label="Paint and select">
        {tools.map((x) => <Button key={x.id} onClick={() => m.setTool(m.tool === x.id ? 'none' : x.id)} aria-pressed={m.tool === x.id} data-testid={`mask-tool-${x.id}`}>{x.label}</Button>)}
      </div>
      {m.tool !== 'none' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {m.tool === 'lasso' ? (
            <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="How the outline combines">
              {COMBINES.map((c) => <Button key={c.id} onClick={() => m.setCombine(c.id)} aria-pressed={m.combine === c.id} data-testid={`mask-combine-${c.id}`}>{c.label}</Button>)}
            </div>
          ) : (
            <>
              <Slider label="Brush size" value={Math.round(m.brush.radius * 200)} min={1} max={60} reset={8} format={(v) => `${v}%`} onChange={(v) => m.setBrush({ ...m.brush, radius: v / 200 })} />
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }} role="group" aria-label="Brush presets">
                {BRUSH_PRESETS.map((p) => <Button key={p.id} onClick={() => m.setBrush({ ...p.params })} data-testid={`brush-preset-${p.id}`}>{p.name}</Button>)}
              </div>
              <Slider label="Hardness" value={Math.round(m.brush.hardness * 100)} min={0} max={100} reset={50} format={(v) => `${v}%`} onChange={(v) => m.setBrush({ ...m.brush, hardness: v / 100 })} />
              <Slider label="Opacity" value={Math.round(m.brush.opacity * 100)} min={5} max={100} reset={100} format={(v) => `${v}%`} onChange={(v) => m.setBrush({ ...m.brush, opacity: v / 100 })} />
              <Slider label="Flow" value={Math.round(m.brush.flow * 100)} min={5} max={100} reset={100} format={(v) => `${v}%`} onChange={(v) => m.setBrush({ ...m.brush, flow: v / 100 })} />
              <Slider label="Spacing" value={Math.round(m.brush.spacing * 100)} min={5} max={100} reset={25} format={(v) => `${v}%`} onChange={(v) => m.setBrush({ ...m.brush, spacing: v / 100 })} />
              <Slider label="Smoothing" value={Math.round(m.brush.smoothing * 100)} min={0} max={95} reset={20} format={(v) => `${v}%`} onChange={(v) => m.setBrush({ ...m.brush, smoothing: v / 100 })} />
              <Checkbox label="Pen pressure" checked={m.brush.pressure} onChange={(v) => m.setBrush({ ...m.brush, pressure: v })} />
            </>
          )}
          <span className="ui-hint">Drag over the picture{a ? ` to change “${a.name ?? 'this adjustment'}”` : ' to start a new local adjustment'}.</span>
        </div>
      ) : null}
      {m.list.length ? (
        <div role="listbox" aria-label="Local adjustments" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {m.list.map((l) => (
            <Button key={l.id} onClick={() => m.select(l.id === m.activeId ? null : l.id)} aria-pressed={l.id === m.activeId} data-testid="mask-item">{l.name ?? l.id}</Button>
          ))}
        </div>
      ) : <p className="ui-hint" data-testid="mask-empty">Add a shape, or paint with the brush, to adjust only part of the picture.</p>}
      {a ? (
        <div data-testid="mask-editor" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {ADJ.map((x) => (
            <Slider key={x.key} label={x.label} value={a.adjust[x.key]} min={-x.max} max={x.max} step={x.step} reset={0}
              format={(v) => (x.key === 'exposure' ? `${v.toFixed(1)} EV` : `${Math.round(v * 100)}`)}
              onChange={(v) => m.patch({ adjust: { ...a.adjust, [x.key]: v } })} />
          ))}
          {first?.kind === 'shape' && first.shape.shape !== 'polygon' ? (
            <>
              <Slider label="Left" value={Math.round((first.shape.x ?? 0) * 100)} min={0} max={99} reset={20} format={(v) => `${v}%`} onChange={(v) => m.updateFirst((s) => (s.kind === 'shape' ? { kind: 'shape', shape: { ...s.shape, x: v / 100 } } : s))} />
              <Slider label="Top" value={Math.round((first.shape.y ?? 0) * 100)} min={0} max={99} reset={20} format={(v) => `${v}%`} onChange={(v) => m.updateFirst((s) => (s.kind === 'shape' ? { kind: 'shape', shape: { ...s.shape, y: v / 100 } } : s))} />
              <Slider label="Width" value={Math.round((first.shape.w ?? 0.6) * 100)} min={1} max={100} reset={60} format={(v) => `${v}%`} onChange={(v) => m.updateFirst((s) => (s.kind === 'shape' ? { kind: 'shape', shape: { ...s.shape, w: v / 100 } } : s))} />
              <Slider label="Height" value={Math.round((first.shape.h ?? 0.6) * 100)} min={1} max={100} reset={60} format={(v) => `${v}%`} onChange={(v) => m.updateFirst((s) => (s.kind === 'shape' ? { kind: 'shape', shape: { ...s.shape, h: v / 100 } } : s))} />
            </>
          ) : null}
          {first?.kind === 'shape' ? (
            <Slider label="Feather" value={Math.round((first.shape.feather ?? 0) * 100)} min={0} max={50} reset={5} format={(v) => `${v}%`} onChange={(v) => m.updateFirst((s) => (s.kind === 'shape' ? { kind: 'shape', shape: { ...s.shape, feather: v / 100 } } : s))} />
          ) : null}
          {first?.kind === 'radial' ? (
            <Slider label="Feather" value={Math.round(first.feather * 100)} min={0} max={100} reset={50} format={(v) => `${v}%`} onChange={(v) => m.updateFirst((s) => (s.kind === 'radial' ? { ...s, feather: v / 100 } : s))} />
          ) : null}
          {first?.kind === 'linear' ? (
            <Slider label="Length" value={Math.round(Math.hypot(first.x1 - first.x0, first.y1 - first.y0) * 100)} min={5} max={100} reset={60} format={(v) => `${v}%`}
              onChange={(v) => m.updateFirst((s) => (s.kind === 'linear' ? { ...s, x1: s.x0, y1: Math.min(1, s.y0 + v / 100) } : s))} />
          ) : null}
          <Slider label="Strength" value={Math.round((a.opacity ?? 1) * 100)} min={0} max={100} reset={100} format={(v) => `${v}%`} onChange={(v) => m.patch({ opacity: v / 100 })} />
          <Checkbox label="Invert selection" checked={a.invert === true} onChange={(c) => m.patch({ invert: c })} testId="mask-invert" />
          {a.parts.some((p) => p.source.kind === 'paint') ? <Button onClick={m.undoStroke} data-testid="mask-undo-stroke" title="Remove the newest brush or eraser stroke">Undo last brush stroke</Button> : null}
          <Button onClick={m.remove} data-testid="mask-remove">Remove this adjustment</Button>
        </div>
      ) : null}
    </div>
  )
}
