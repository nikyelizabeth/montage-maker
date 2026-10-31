import { useState } from 'react'
import { partTime, type PartSpan } from '../../../shared/parts'

const ROW = 22
const SHOWN = 8

/** The parts of an equal-part export: file name, start–end and length. Only the rows in view are drawn. */
export function PartList({ spans, names, fps }: { spans: PartSpan[]; names: string[]; fps: number }): React.JSX.Element {
  const [top, setTop] = useState(0)
  const first = Math.max(0, Math.floor(top / ROW) - 2)
  const last = Math.min(spans.length, first + SHOWN + 4)
  return (
    <div className="part-list" style={{ height: Math.min(spans.length, SHOWN) * ROW }} onScroll={(e) => setTop(e.currentTarget.scrollTop)}>
      <div style={{ height: spans.length * ROW, position: 'relative' }}>
        {spans.slice(first, last).map((p) => (
          <div key={p.index} className="part-row" style={{ top: p.index * ROW, height: ROW }}>
            <span className="part-name" title={names[p.index]}>
              {names[p.index] ?? `Part ${p.index + 1}`}
            </span>
            <span className="muted">
              {partTime(p.f0 / fps)} – {partTime(p.f1 / fps)}
            </span>
            <span>
              {partTime((p.f1 - p.f0) / fps)} · {(p.f1 - p.f0).toLocaleString()} frames
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
