import { useEffect, useRef, useState } from 'react'
import type { Scene } from '../../../shared/montage/model'
import { onProtectedThumbsForgotten, onThumbRefreshed } from './Thumb'
import { clickSelection, dropIndex, sceneIndexAt, sceneSourceId, visibleRange } from '../../../shared/storyboard'

/** Width of a tile (with its gap) in px. */
const TILE = 124

interface Props {
  scenes: readonly Scene[]
  labels: readonly string[]
  /** Library item id -> file path. */
  paths: ReadonlyMap<string, string>
  selected: readonly string[]
  /** Playhead time in seconds (marks the scene it is in). */
  time: number
  editable: boolean
  /** A cached thumbnail or null/'locked'; asks for a missing one (windowed and throttled by the caller). */
  thumb: (path: string, ready: () => void) => HTMLImageElement | 'locked' | null
  /** Click on a tile: selection only plus moving the playhead; no content change. */
  onPick: (ids: string[], scene: Scene) => void
  onMove: (id: string, to: number) => void
}

const fmt = (s: number): string => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s * 10) / 10}s`)

/** Scene tiles for jumping around and reordering. Only the tiles near the view exist in the DOM. */
export function Storyboard({ scenes, labels, paths, selected, time, editable, thumb, onPick, onMove }: Props): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [scroll, setScroll] = useState({ left: 0, w: 800 })
  const [, bump] = useState(0)
  const [drag, setDrag] = useState<{ id: string; over: number } | null>(null)
  // Protected thumbnails are dropped on lock: redraw at once so no decrypted picture stays in the DOM.
  useEffect(() => {
    const offs = [onProtectedThumbsForgotten(() => bump((n) => n + 1)), onThumbRefreshed(() => bump((n) => n + 1))]
    return () => offs.forEach((f) => f())
  }, [])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = (): void => setScroll({ left: el.scrollLeft, w: el.clientWidth })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const current = sceneIndexAt(scenes, time)
  const [from, to] = visibleRange(scenes.length, TILE, scroll.left, scroll.w)
  const ready = (): void => bump((n) => n + 1)
  const selIdx = scenes.findIndex((s) => s.id === selected[0])
  const move = (delta: number): void => {
    if (selIdx >= 0 && selected.length === 1) onMove(scenes[selIdx].id, selIdx + delta)
  }
  const tiles: React.JSX.Element[] = []
  for (let i = from; i < to; i++) {
    const s = scenes[i]
    const src = sceneSourceId(s)
    const path = src ? paths.get(src) : undefined
    const pic = path ? thumb(path, ready) : null
    const on = selected.includes(s.id)
    tiles.push(
      <div
        key={s.id}
        role="option"
        aria-selected={on}
        tabIndex={-1}
        className={`sb-tile${on ? ' on' : ''}${i === current ? ' now' : ''}${drag?.over === i && drag.id !== s.id ? ' drop' : ''}`}
        style={{ left: i * TILE }}
        draggable={editable}
        title={`${labels[i]}, ${fmt(s.duration)}. Click selects it and moves the playhead${editable ? '; drag to reorder' : ''}`}
        onClick={(e) => onPick(clickSelection(selected, s.id, e.ctrlKey || e.metaKey || e.shiftKey), s)}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', s.id)
          e.dataTransfer.effectAllowed = 'move'
          setDrag({ id: s.id, over: i })
        }}
        onDragOver={(e) => {
          if (!drag) return
          e.preventDefault()
          if (drag.over !== i) setDrag({ ...drag, over: i })
        }}
        onDragEnd={() => setDrag(null)}
        onDrop={(e) => {
          e.preventDefault()
          const el = box.current
          const at = el ? dropIndex(e.clientX - el.getBoundingClientRect().left + el.scrollLeft, TILE, scenes.length) : i
          if (drag) onMove(drag.id, at)
          setDrag(null)
        }}
      >
        <div className="sb-pic">
          {pic && pic !== 'locked' ? <img src={pic.src} alt="" draggable={false} /> : <span>{pic === 'locked' ? '🔒' : s.card ? '▭' : ''}</span>}
        </div>
        <div className="sb-cap">
          <b>{labels[i]}</b> <span className="muted">{fmt(s.duration)}</span>
        </div>
      </div>
    )
  }
  return (
    <div className="sb" role="group" aria-label="Storyboard">
      <div
        ref={box}
        className="sb-strip"
        role="listbox"
        aria-multiselectable
        aria-label={`Scenes, ${scenes.length.toLocaleString()}`}
        onScroll={(e) => setScroll({ left: e.currentTarget.scrollLeft, w: e.currentTarget.clientWidth })}
      >
        <div style={{ width: scenes.length * TILE, height: 1, position: 'relative' }}>{tiles}</div>
      </div>
      {editable && (
        <div className="sb-tools">
          <button disabled={selIdx < 0 || selected.length !== 1 || selIdx === 0} title="Move the selected scene earlier" onClick={() => move(-1)}>
            ◀
          </button>
          <button disabled={selIdx < 0 || selected.length !== 1 || selIdx === scenes.length - 1} title="Move the selected scene later" onClick={() => move(1)}>
            ▶
          </button>
        </div>
      )}
    </div>
  )
}
