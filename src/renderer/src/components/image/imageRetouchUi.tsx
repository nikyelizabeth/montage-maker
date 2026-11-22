/**
 * Image Studio "Retouch" tab (IMG-retouch, dark behind `imageStudio`): clone, heal, spot heal, dodge, burn, blur, sharpen, smudge.
 * A hook holds the tool state; `RetouchOverlay` sits over the picture and records a stroke (committed on pointer up; Alt-click or
 * "Set source" picks the clone/heal source); `RetouchPanel` is the tab body. All strokes go into the quick-edit stack (`retouch`) as
 * additive entries, so undo is removing the last one and the original file is never touched.
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { Button, Checkbox, Select, Slider } from '../../ui'
import { DEFAULT_BRUSH, pressureOf, smoothPoints, type BrushPoint } from '../../../../shared/imageBrush'
import { MAX_STROKE_POINTS, simplifyLasso } from '../../../../shared/imageMasks'
import {
  MAX_RETOUCH_OPS, RETOUCH_NEEDS_SOURCE, RETOUCH_RANGES, RETOUCH_TOOLS, RETOUCH_TOOL_LABEL,
  type RetouchOp, type RetouchRange, type RetouchTool
} from '../../../../shared/imageRetouch'
import type { QuickEditStack } from '../../../../shared/imageQuickEdit'

let seq = 0
const nextId = (): string => `rt${Date.now().toString(36)}${(seq++).toString(36)}`
const SOURCE_TIP_SET = 'Paint over the area to cover. Alt-click picks a new source.'
const SOURCE_TIP_UNSET = 'Click the picture where to copy from, then paint.'
const SPOT_TIP = 'Click or paint a spot; the source is found around it.'
const RANGE_LABEL:Record<RetouchRange, string> = { shadows: 'Shadows', midtones: 'Midtones', highlights: 'Highlights' }

export interface RetouchTools {
  list: RetouchOp[]
  tool: RetouchTool | null
  setTool: (t: RetouchTool | null) => void
  radius: number
  setRadius: (v: number) => void
  hardness: number
  setHardness: (v: number) => void
  strength: number
  setStrength: (v: number) => void
  range: RetouchRange
  setRange: (v: RetouchRange) => void
  /** Clone/heal source point (0..1 of the picture), set by Alt-click. */
  sourcePoint: { x: number; y: number } | null
  setSourcePoint: (p: { x: number; y: number } | null) => void
  settingSource: boolean
  setSettingSource: (b: boolean) => void
  commit: (points: BrushPoint[]) => void
  undoLast: () => void
  patch: (id: string, p: Partial<RetouchOp>) => void
  remove: (id: string) => void
}

export function useImageRetouch(stack: QuickEditStack, edit: (patch: Partial<QuickEditStack>) => void): RetouchTools {
  const list = stack.retouch ?? []
  const [tool, setTool] = useState<RetouchTool | null>(null)
  const [radius, setRadius] = useState(0.03)
  const [hardness, setHardness] = useState(0.5)
  const [strength, setStrength] = useState(0.6)
  const [range, setRange] = useState<RetouchRange>('midtones')
  const [sourcePoint, setSourcePoint] = useState<{ x: number; y: number } | null>(null)
  const [settingSource, setSettingSource] = useState(false)
  const set = (next: RetouchOp[]): void => edit({ retouch: next.length ? next : undefined })
  return {
    list, tool, setTool, radius, setRadius, hardness, setHardness, strength, setStrength, range, setRange,
    sourcePoint, setSourcePoint, settingSource, setSettingSource,
    commit: (points) => {
      if (!tool || points.length === 0 || list.length >= MAX_RETOUCH_OPS) return
      const pts = simplifyLasso(smoothPoints(points, DEFAULT_BRUSH.smoothing), MAX_STROKE_POINTS) as RetouchOp['points']
      const op: RetouchOp = { id: nextId(), tool, enabled: true, points: pts, radius, hardness, strength }
      if (RETOUCH_NEEDS_SOURCE.includes(tool)) {
        // Source is the offset from where the stroke starts to the chosen source point.
        if (!sourcePoint) return
        op.source = { dx: sourcePoint.x - pts[0]!.x, dy: sourcePoint.y - pts[0]!.y }
      }
      if (tool === 'dodge' || tool === 'burn') op.range = range
      set([...list, op])
    },
    undoLast: () => set(list.slice(0, -1)),
    patch: (id, p) => set(list.map((o) => (o.id === id ? { ...o, ...p } : o))),
    remove: (id) => set(list.filter((o) => o.id !== id))
  }
}

/** Pointer capture layer over the picture (coordinates are 0..1 of the shown, turned and cropped picture). */
export function RetouchOverlay({ r }: { r: RetouchTools }): React.JSX.Element | null {
  const ref = useRef<HTMLDivElement>(null)
  const [pts, setPts] = useState<BrushPoint[]>([])
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)
  const [box, setBox] = useState({ w: 1, h: 1 })
  const active = !!r.tool
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = (): void => { const b = el.getBoundingClientRect(); setBox({ w: Math.max(1, b.width), h: Math.max(1, b.height) }) }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [active])
  if (!r.tool) return null
  const needsSource = RETOUCH_NEEDS_SOURCE.includes(r.tool)
  const norm = (e: React.PointerEvent): BrushPoint => {
    const b = ref.current!.getBoundingClientRect()
    const p = pressureOf(e.pointerType, e.pressure, true)
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / Math.max(1, b.width))), y: Math.min(1, Math.max(0, (e.clientY - b.top) / Math.max(1, b.height))), ...(p === undefined ? {} : { p }) }
  }
  const down = (e: React.PointerEvent<HTMLDivElement>): void => {
    const p = norm(e)
    if (needsSource && (e.altKey || r.settingSource || !r.sourcePoint)) { r.setSourcePoint({ x: p.x, y: p.y }); r.setSettingSource(false); return }
    e.currentTarget.setPointerCapture(e.pointerId)
    setPts([p])
  }
  const end = (): void => { if (pts.length) r.commit(pts); setPts([]) }
  // Pixel-space drawing: the radius is a fraction of the longer side, so rings stay round on non-square pictures.
  const rpx = r.radius * Math.max(box.w, box.h)
  const px = (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x * box.w, y: p.y * box.h })
  const hv = hover ? px(hover) : null
  const src = needsSource && r.sourcePoint ? px(r.sourcePoint) : null
  return (
    <div
      ref={ref}
      data-testid="retouch-overlay"
      className="image-mask-overlay"
      style={{ position: 'absolute', inset: 0, cursor: 'crosshair', touchAction: 'none' }}
      onPointerDown={down}
      onPointerMove={(e) => {
        setHover(norm(e))
        if (pts.length && pts.length < MAX_STROKE_POINTS * 4) setPts((p) => [...p, norm(e)])
      }}
      onPointerLeave={() => setHover(null)}
      onPointerUp={end}
      onPointerCancel={() => setPts([])}
    >
      <svg viewBox={`0 0 ${box.w} ${box.h}`} width="100%" height="100%" aria-hidden>
        {src ? <circle cx={src.x} cy={src.y} r={rpx} fill="none" stroke="var(--accent, currentColor)" strokeWidth={1.5} strokeDasharray="4 4" data-testid="retouch-source-ring" /> : null}
        {pts.length > 1 ? <polyline points={pts.map((p) => `${p.x * box.w},${p.y * box.h}`).join(' ')} fill="none" stroke="var(--accent, currentColor)" strokeWidth={rpx * 2} strokeOpacity={0.35} strokeLinecap="round" strokeLinejoin="round" /> : null}
        {hv ? (
          <g data-testid="retouch-brush-ring">
            <circle cx={hv.x} cy={hv.y} r={rpx} fill="none" stroke="var(--accent, currentColor)" strokeWidth={1.5} />
            {/* Softer brushes show a smaller dashed core: the solid part ends at radius * hardness. */}
            {r.hardness < 0.95 ? <circle cx={hv.x} cy={hv.y} r={Math.max(0.5, rpx * r.hardness)} fill="none" stroke="var(--accent, currentColor)" strokeWidth={1} strokeOpacity={0.6} strokeDasharray="2 3" /> : null}
          </g>
        ) : null}
      </svg>
    </div>
  )
}

export function RetouchPanel({ r }: { r: RetouchTools }): React.JSX.Element {
  const needsSource = !!r.tool && RETOUCH_NEEDS_SOURCE.includes(r.tool)
  return (
    <div data-testid="qe-retouch" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Select<RetouchTool | 'none'>
        label="Retouch tool"
        value={r.tool ?? 'none'}
        options={[{ value: 'none', label: 'Off' }, ...RETOUCH_TOOLS.map((t) => ({ value: t, label: RETOUCH_TOOL_LABEL[t] }))]}
        onChange={(v) => r.setTool(v === 'none' ? null : v)}
        testId="rt-tool"
        title={r.tool === 'spotHeal' ? SPOT_TIP : undefined}
      />
      {r.tool ? (
        <>
          <Slider label="Size" value={Math.round(r.radius * 1000)} min={2} max={200} reset={30} format={(v) => `${v / 10}%`} onChange={(v) => r.setRadius(v / 1000)} />
          <Slider label="Hardness" value={Math.round(r.hardness * 100)} min={0} max={100} reset={50} format={(v) => `${v}`} onChange={(v) => r.setHardness(v / 100)} />
          <Slider label="Strength" value={Math.round(r.strength * 100)} min={5} max={100} reset={60} format={(v) => `${v}%`} onChange={(v) => r.setStrength(v / 100)} />
          {r.tool === 'dodge' || r.tool === 'burn' ? (
            <Select<RetouchRange> label="Tones" value={r.range} options={RETOUCH_RANGES.map((v) => ({ value: v, label: RANGE_LABEL[v] }))} onChange={r.setRange} testId="rt-range" />
          ) : null}
          {needsSource ? (
            <Button onClick={() => r.setSettingSource(true)} aria-pressed={r.settingSource} data-testid="rt-set-source" title={r.sourcePoint ? SOURCE_TIP_SET : SOURCE_TIP_UNSET}>{r.sourcePoint ? 'Move source point' : 'Set source point'}</Button>
          ) : null}
        </>
      ) : null}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button onClick={r.undoLast} disabled={r.list.length === 0} data-testid="rt-undo">Undo last stroke</Button>
      </div>
      {r.list.map((o, i) => (
        <div key={o.id} data-testid="rt-entry" style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid var(--border, #444)', paddingTop: 6 }}>
          <Checkbox label={`${RETOUCH_TOOL_LABEL[o.tool]} ${i + 1}`} checked={o.enabled} onChange={(v) => r.patch(o.id, { enabled: v })} testId={`rt-enabled-${i}`} />
          <Button onClick={() => r.remove(o.id)} data-testid={`rt-remove-${i}`}>Remove</Button>
        </div>
      ))}
    </div>
  )
}
