import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { overviewBlocks, overviewScrollFor, overviewTimeAt, overviewViewBox, type OverviewBlock } from '../../../shared/timelineVisuals'

/**
 * Shared overview strip (UX-shared-timeline-visuals cp2): a thin full-length "whole edit" bar above a detail timeline.
 * Every clip is a coloured block on its track row, the visible range is a box and the playhead a line. Click or drag
 * to centre the detail view there. Pure view: it reads positions and reports a wanted scroll time through `onScrollTo`.
 */
export interface OverviewStripProps {
  blocks: readonly OverviewBlock[]
  rows: number
  /** Whole edit length in seconds. */
  total: number
  /** Detail view: first visible second and visible width in seconds. */
  scrollSec: number
  viewSec: number
  playheadSec: number
  /** Called with the detail-view start (seconds) that centres the clicked time. */
  onScrollTo: (scrollSec: number) => void
  label?: string
  /** Follow playhead: when set (with onFollowChange) a Follow toggle is shown; the host scrolls the detail view with the playhead. */
  follow?: boolean
  onFollowChange?: (follow: boolean) => void
  /** When set, Zoom out / Zoom in buttons are shown. */
  onZoom?: (dir: 'in' | 'out') => void
}

export function OverviewStrip({ blocks, rows, total, scrollSec, viewSec, playheadSec, onScrollTo, label = 'Whole edit overview', follow, onFollowChange, onZoom }: OverviewStripProps) {
  const el = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(false)
  const rects = overviewBlocks(blocks, total, rows)
  const box = overviewViewBox(scrollSec, viewSec, total)
  const head = total > 0 ? Math.min(100, Math.max(0, (playheadSec / total) * 100)) : 0

  const go = (e: ReactPointerEvent): void => {
    const r = el.current?.getBoundingClientRect()
    if (!r || r.width <= 0) return
    onScrollTo(overviewScrollFor(overviewTimeAt((e.clientX - r.left) / r.width, total), viewSec, total))
  }

  return (
    <>
    {onFollowChange && (
      <button type="button" className="tl-overview-toggle" aria-pressed={!!follow} title="Follow the playhead" onClick={() => onFollowChange(!follow)}>Follow</button>
    )}
    <div
      ref={el}
      className="tl-overview"
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(total)}
      aria-valuenow={Math.round(scrollSec)}
      tabIndex={0}
      title="Whole edit: click or drag to move the view"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setDrag(true)
        go(e)
      }}
      onPointerMove={(e) => drag && go(e)}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}
      onKeyDown={(e) => {
        const step = viewSec / 4
        if (e.key === 'ArrowLeft') onScrollTo(Math.max(0, scrollSec - step))
        else if (e.key === 'ArrowRight') onScrollTo(Math.min(Math.max(0, total - viewSec), scrollSec + step))
        else return
        e.preventDefault()
      }}
    >
      {rects.map((r, i) => (
        <span
          key={i}
          className="tl-overview-block"
          style={{ left: `${r.leftPct}%`, width: `max(1px, ${r.widthPct}%)`, top: `${r.topPct}%`, height: `${r.heightPct}%`, background: `var(--track-${(r.row % 8) + 1})` }}
        />
      ))}
      <span className="tl-overview-view" style={{ left: `${box.leftPct}%`, width: `${box.widthPct}%` }} />
      <span className="tl-overview-head" style={{ left: `${head}%` }} />
    </div>
    {onZoom && (
      <>
        <button type="button" className="tl-overview-toggle" aria-label="Zoom out" title="Zoom out" onClick={() => onZoom('out')}>−</button>
        <button type="button" className="tl-overview-toggle" aria-label="Zoom in" title="Zoom in" onClick={() => onZoom('in')}>+</button>
      </>
    )}
    </>
  )
}
