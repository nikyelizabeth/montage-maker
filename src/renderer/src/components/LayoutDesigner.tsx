import { useRef, useState } from 'react'
import { Dialog } from '../ui/Dialog'
import { designLayout, designRects, toDesign, validateDesign } from '../../../shared/montage/layouts'
import type { Design, LayoutRef } from '../../../shared/montage/model'
import { MAX_PANELS, type LayoutPreset } from '../../../shared/types'

interface Props {
  initial: LayoutRef
  W: number
  H: number
  presets: LayoutPreset[]
  onPresets: (presets: LayoutPreset[]) => void
  onApply: (layout: LayoutRef) => void
  onClose: () => void
}

type Cell = Design['cells'][number]
const MIN_SHARE = 0.05
const MAX_LINES = 16

const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0)
const normalize = (list: number[]): number[] => list.map((n) => n / (sum(list) || 1))

/** Grid cells (column, row) no panel covers. */
function emptyCells(d: Design): { c: number; r: number }[] {
  const taken = new Set<string>()
  for (const p of d.cells) for (let x = p.c; x < p.c + p.cs; x++) for (let y = p.r; y < p.r + p.rs; y++) taken.add(`${x},${y}`)
  const out: { c: number; r: number }[] = []
  for (let r = 0; r < d.rows.length; r++) for (let c = 0; c < d.cols.length; c++) if (!taken.has(`${c},${r}`)) out.push({ c, r })
  return out
}

/** Adds a column or row at the end (taking an equal share) or removes the last one. */
function resize(d: Design, axis: 'cols' | 'rows', delta: 1 | -1): Design {
  const list = d[axis]
  const n = list.length + delta
  if (n < 1 || n > MAX_LINES) return d
  if (delta > 0) {
    const sizes = [...list.map((v) => (v * list.length) / n), 1 / n]
    const next = { ...d, [axis]: normalize(sizes) }
    // New cells start as panels of their own.
    return { ...next, cells: [...d.cells, ...emptyCells(next).map((e) => ({ ...e, cs: 1, rs: 1 }))] }
  }
  const last = n
  const cells = d.cells
    .map((p): Cell | null => {
      const start = axis === 'cols' ? p.c : p.r
      const span = axis === 'cols' ? p.cs : p.rs
      if (start >= last) return null
      if (start + span > last) return axis === 'cols' ? { ...p, cs: last - start } : { ...p, rs: last - start }
      return p
    })
    .filter((p): p is Cell => !!p)
  return { ...d, [axis]: normalize(list.slice(0, n)), cells }
}

/** Merges panels into their bounding box, unless another panel is in the way (no overlaps). */
function merge(d: Design, picked: number[]): { design: Design; error?: string } {
  if (picked.length < 2) return { design: d }
  const sel = picked.map((i) => d.cells[i])
  const c0 = Math.min(...sel.map((p) => p.c))
  const r0 = Math.min(...sel.map((p) => p.r))
  const c1 = Math.max(...sel.map((p) => p.c + p.cs))
  const r1 = Math.max(...sel.map((p) => p.r + p.rs))
  const blocked = d.cells.some((p, i) => !picked.includes(i) && p.c < c1 && p.c + p.cs > c0 && p.r < r1 && p.r + p.rs > r0)
  if (blocked) return { design: d, error: "Can't merge: another panel is in the way. Select every panel inside the area, or remove the one in the way." }
  const first = Math.min(...picked)
  const cells: Cell[] = []
  d.cells.forEach((p, i) => {
    if (i === first) cells.push({ c: c0, r: r0, cs: c1 - c0, rs: r1 - r0 })
    else if (!picked.includes(i)) cells.push(p)
  })
  return { design: { ...d, cells } }
}

function split(d: Design, picked: number[]): Design {
  const cells: Cell[] = []
  d.cells.forEach((p, i) => {
    if (!picked.includes(i) || (p.cs === 1 && p.rs === 1)) return void cells.push(p)
    for (let y = p.r; y < p.r + p.rs; y++) for (let x = p.c; x < p.c + p.cs; x++) cells.push({ c: x, r: y, cs: 1, rs: 1 })
  })
  return { ...d, cells }
}

export function LayoutDesigner({ initial, W, H, presets, onPresets, onApply, onClose }: Props): React.JSX.Element {
  const [design, setDesign] = useState<Design>(() => toDesign(initial, W, H))
  const [picked, setPicked] = useState<number[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [name, setName] = useState('')
  const stage = useRef<HTMLDivElement>(null)
  const error = validateDesign(design)
  const rects = designRects(design)
  const gaps = emptyCells(design)
  const width = 560
  const height = Math.round((width * H) / W)

  const update = (d: Design): void => {
    setDesign(d)
    setMessage(null)
    setPicked((p) => p.filter((i) => i < d.cells.length))
  }

  const dragDivider = (axis: 'cols' | 'rows', i: number) => (e: React.PointerEvent) => {
    e.preventDefault()
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const box = stage.current!.getBoundingClientRect()
    const start = design[axis]
    const before = sum(start.slice(0, i - 1))
    const pair = start[i - 1] + start[i]
    const move = (ev: PointerEvent): void => {
      const pos = axis === 'cols' ? (ev.clientX - box.left) / box.width : (ev.clientY - box.top) / box.height
      const a = Math.max(MIN_SHARE, Math.min(pair - MIN_SHARE, pos - before))
      const next = [...start]
      next[i - 1] = a
      next[i] = pair - a
      setDesign((d) => ({ ...d, [axis]: next }))
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }

  const nudgeDivider = (axis: 'cols' | 'rows', i: number) => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.05 : 0.01
    const dir = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0
    if (!dir) return
    e.preventDefault()
    const list = [...design[axis]]
    const pair = list[i - 1] + list[i]
    list[i - 1] = Math.max(MIN_SHARE, Math.min(pair - MIN_SHARE, list[i - 1] + dir * step))
    list[i] = pair - list[i - 1]
    setDesign({ ...design, [axis]: list })
  }

  const select = (i: number, add: boolean): void =>
    setPicked((p) => (add ? (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]) : p.length === 1 && p[0] === i ? [] : [i]))

  const move = (dir: -1 | 1): void => {
    if (picked.length !== 1) return
    const i = picked[0]
    const j = i + dir
    if (j < 0 || j >= design.cells.length) return
    const cells = [...design.cells]
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
    setDesign({ ...design, cells })
    setPicked([j])
  }

  const savePreset = (): void => {
    const n = name.trim()
    if (!n || error) return
    onPresets([...presets.filter((p) => p.name !== n), { id: `${Date.now().toString(36)}`, name: n, layout: designLayout(design) }])
    setName('')
    setMessage(`Saved "${n}". It appears in the layout gallery.`)
  }

  const colEdges = design.cols.slice(0, -1).map((_, i) => sum(normalize(design.cols).slice(0, i + 1)))
  const rowEdges = design.rows.slice(0, -1).map((_, i) => sum(normalize(design.rows).slice(0, i + 1)))
  const canSplit = picked.some((i) => design.cells[i] && (design.cells[i].cs > 1 || design.cells[i].rs > 1))

  return (
    <Dialog
      title="Design a layout"
      size="L"
      onClose={onClose}
      actions={
        <>
          <button onClick={onClose} title="Close the designer without changing the layout">
            Cancel
          </button>
          <button
            className="primary"
            disabled={!!error}
            title={error ? 'Fix the problem shown above first' : 'Use this design as the montage layout'}
            onClick={() => onApply(designLayout(design))}
          >
            Use this layout
          </button>
        </>
      }
    >
      <div className="layout-designer">
        <p className="muted small">
          Click panels to select them (Ctrl or Shift for several). Drag the dividers to resize rows and columns, or focus one and use the arrow keys.
        </p>
        <div className="designer-tools">
          <span>Columns</span>
          <button onClick={() => update(resize(design, 'cols', -1))} disabled={design.cols.length <= 1} aria-label="Remove the last column" title={design.cols.length <= 1 ? 'A layout needs at least one column' : 'Remove the rightmost column'}>
            −
          </button>
          <strong>{design.cols.length}</strong>
          <button onClick={() => update(resize(design, 'cols', 1))} disabled={design.cols.length >= MAX_LINES} aria-label="Add a column" title={design.cols.length >= MAX_LINES ? `At most ${MAX_LINES} columns` : 'Add a column on the right'}>
            +
          </button>
          <span>Rows</span>
          <button onClick={() => update(resize(design, 'rows', -1))} disabled={design.rows.length <= 1} aria-label="Remove the last row" title={design.rows.length <= 1 ? 'A layout needs at least one row' : 'Remove the bottom row'}>
            −
          </button>
          <strong>{design.rows.length}</strong>
          <button onClick={() => update(resize(design, 'rows', 1))} disabled={design.rows.length >= MAX_LINES} aria-label="Add a row" title={design.rows.length >= MAX_LINES ? `At most ${MAX_LINES} rows` : 'Add a row at the bottom'}>
            +
          </button>
          <button onClick={() => update({ ...design, cols: normalize(design.cols.map(() => 1)), rows: normalize(design.rows.map(() => 1)) })} title="Make every row and column the same size">
            Even sizes
          </button>
        </div>
        <div className="designer-tools">
          <button
            disabled={picked.length < 2}
            onClick={() => {
              const r = merge(design, picked)
              if (r.error) return setMessage(r.error)
              update(r.design)
              setPicked([Math.min(...picked)])
            }}
            title={picked.length < 2 ? 'Select two or more panels (Ctrl or Shift+click) to merge them' : 'Join the selected panels into one panel spanning their cells'}
          >
            Merge
          </button>
          <button disabled={!canSplit} onClick={() => update(split(design, picked))} title={canSplit ? 'Break the selected panels back into single cells' : 'Select a merged panel to split it'}>
            Split
          </button>
          <button disabled={!picked.length} onClick={() => update({ ...design, cells: design.cells.filter((_, i) => !picked.includes(i)) })} title={picked.length ? 'Remove the selected panels (their space shows the background)' : 'Select panels to remove them'}>
            Remove
          </button>
          <button disabled={!gaps.length} onClick={() => update({ ...design, cells: [...design.cells, ...gaps.map((g) => ({ ...g, cs: 1, rs: 1 }))] })} title={gaps.length ? 'Put a panel in every empty cell' : 'There are no empty cells'}>
            Fill gaps
          </button>
          <button disabled={picked.length !== 1 || picked[0] === 0} onClick={() => move(-1)} title={
            picked.length !== 1
              ? 'Select one panel to renumber it'
              : picked[0] === 0
                ? 'This is already panel 1'
                : 'Give the selected panel a lower number (panel numbers decide which media plays where)'
          }>
            ← Earlier
          </button>
          <button disabled={picked.length !== 1 || picked[0] >= design.cells.length - 1} onClick={() => move(1)} title={
            picked.length !== 1
              ? 'Select one panel to renumber it'
              : picked[0] >= design.cells.length - 1
                ? 'This is already the last panel'
                : 'Give the selected panel a higher number (panel numbers decide which media plays where)'
          }>
            Later →
          </button>
        </div>

        <div className="designer-stage" ref={stage} style={{ width, height }}>
          {gaps.map((g) => {
            const x = sum(normalize(design.cols).slice(0, g.c))
            const y = sum(normalize(design.rows).slice(0, g.r))
            return (
              <button
                key={`g${g.c},${g.r}`}
                className="designer-gap"
                style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${normalize(design.cols)[g.c] * 100}%`, height: `${normalize(design.rows)[g.r] * 100}%` }}
                title="Empty: click to add a panel here"
                onClick={() => update({ ...design, cells: [...design.cells, { c: g.c, r: g.r, cs: 1, rs: 1 }] })}
              >
                +
              </button>
            )
          })}
          {rects.map((r, i) => (
            <button
              key={i}
              className={`designer-panel ${picked.includes(i) ? 'active' : ''}`}
              style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}
              aria-pressed={picked.includes(i)}
              title="Click to select; Ctrl or Shift+click to select several. Delete removes it."
              onClick={(e) => select(i, e.ctrlKey || e.metaKey || e.shiftKey)}
              onKeyDown={(e) => {
                if (e.key === 'Delete') update({ ...design, cells: design.cells.filter((_, k) => k !== i) })
              }}
            >
              P{i + 1}
              <span>
                {Math.round(r.w * W)}×{Math.round(r.h * H)}
              </span>
            </button>
          ))}
          {colEdges.map((x, k) => (
            <div
              key={`c${k}`}
              className="designer-divider vertical"
              style={{ left: `${x * 100}%` }}
              role="separator"
              aria-orientation="vertical"
              aria-label={`Divider after column ${k + 1}`}
              title="Drag, or focus and use the arrow keys, to resize the columns either side"
              tabIndex={0}
              onPointerDown={dragDivider('cols', k + 1)}
              onKeyDown={nudgeDivider('cols', k + 1)}
            />
          ))}
          {rowEdges.map((y, k) => (
            <div
              key={`r${k}`}
              className="designer-divider horizontal"
              style={{ top: `${y * 100}%` }}
              role="separator"
              aria-orientation="horizontal"
              aria-label={`Divider after row ${k + 1}`}
              title="Drag, or focus and use the arrow keys, to resize the rows either side"
              tabIndex={0}
              onPointerDown={dragDivider('rows', k + 1)}
              onKeyDown={nudgeDivider('rows', k + 1)}
            />
          ))}
        </div>

        <p className={error || message?.startsWith("Can't") ? 'hint warn' : 'hint'}>
          {error ?? message ?? `${design.cells.length} panel${design.cells.length === 1 ? '' : 's'} (at most ${MAX_PANELS}).${gaps.length ? ` ${gaps.length} empty cell${gaps.length === 1 ? '' : 's'} will show the background.` : ''}`}
        </p>

        <div className="designer-tools">
          <input
            type="text"
            placeholder="Preset name"
            aria-label="Preset name"
            title="Name for saving this design as a layout preset (up to 40 characters); an existing preset with the same name is replaced"
            value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                savePreset()
              }
            }} />
          <button
            disabled={!name.trim() || !!error}
            title={error ? 'Fix the problem shown above first' : !name.trim() ? 'Type a name first' : 'Save this design so it appears in the layout gallery of every project'}
            onClick={savePreset}
          >
            Save as preset
          </button>
          {presets.length > 0 && (
            <span className="preset-list">
              {presets.map((p) => (
                <span key={p.id} className="chip">
                  <button className="link" onClick={() => update(toDesign(p.layout, W, H))} title="Load this preset into the designer">
                    {p.name}
                  </button>
                  <button className="link" aria-label={`Delete preset ${p.name}`} title="Delete this saved layout (projects already using it keep their layout)" onClick={() => onPresets(presets.filter((x) => x.id !== p.id))}>
                    ×
                  </button>
                </span>
              ))}
            </span>
          )}
        </div>

      </div>
    </Dialog>
  )
}
