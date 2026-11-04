import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

interface Props<T> {
  items: T[]
  minCardWidth: number
  cardHeight: number
  gap?: number
  /** Extra rows rendered above and below the viewport. */
  overscan?: number
  getKey: (item: T) => string
  renderCard: (item: T, index: number) => React.ReactNode
  className?: string
  style?: React.CSSProperties
  /** Items that take a whole row of their own (e.g. group headings), `fullRowHeight` tall. */
  fullRow?: (item: T) => boolean
  fullRowHeight?: number
  /** Scrolls the item with this key into view when `n` changes ("Show in Library"). */
  reveal?: { key: string; n: number } | null
}

interface Row {
  start: number
  end: number
  top: number
  height: number
  full: boolean
}

/** A grid that only mounts the rows in (or near) view, so thousands of cards stay cheap. */
export function VirtualGrid<T>({
  items,
  minCardWidth,
  cardHeight,
  gap = 10,
  overscan = 3,
  getKey,
  renderCard,
  className,
  style,
  fullRow,
  fullRowHeight = 28,
  reveal
}: Props<T>): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [scrollTop, setScrollTop] = useState(0)
  const frame = useRef(0)

  useLayoutEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    ro.observe(el)
    setSize({ width: el.clientWidth, height: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const cols = Math.max(1, Math.floor((size.width - 4 + gap) / (minCardWidth + gap)))
  const rowHeight = cardHeight + gap

  // Without full rows every row is the same height, so rows are found by arithmetic.
  const rows = useMemo<Row[] | null>(() => {
    if (!fullRow) return null
    const out: Row[] = []
    let top = 0
    let i = 0
    while (i < items.length) {
      if (fullRow(items[i])) {
        out.push({ start: i, end: i + 1, top, height: fullRowHeight + gap, full: true })
        top += fullRowHeight + gap
        i++
        continue
      }
      let end = i
      while (end < items.length && end - i < cols && !fullRow(items[end])) end++
      out.push({ start: i, end, top, height: rowHeight, full: false })
      top += rowHeight
      i = end
    }
    return out
  }, [items, fullRow, fullRowHeight, cols, rowHeight, gap])

  const visible: React.ReactNode[] = []
  const cell = (i: number, top: number, c: number, full: boolean): void => {
    visible.push(
      <div
        key={getKey(items[i])}
        className={`vcell${full ? ' vcell-full' : ''}`}
        style={
          full
            ? { top, left: 0, width: '100%', height: fullRowHeight }
            : {
                top,
                left: `calc(${(c * 100) / cols}% + ${(c * gap) / cols}px)`,
                width: `calc(${100 / cols}% - ${(gap * (cols - 1)) / cols}px)`,
                height: cardHeight
              }
        }
      >
        {renderCard(items[i], i)}
      </div>
    )
  }

  // Bring a requested item into view (centred), once the grid has a size.
  const shownReveal = useRef(0)
  useEffect(() => {
    if (!reveal || reveal.n === shownReveal.current || !size.height) return
    const i = items.findIndex((x) => getKey(x) === reveal.key)
    if (i < 0) return
    shownReveal.current = reveal.n
    const top = rows ? (rows.find((r) => i >= r.start && i < r.end)?.top ?? 0) : Math.floor(i / cols) * rowHeight
    ref.current?.scrollTo({ top: Math.max(0, top - Math.max(0, (size.height - cardHeight) / 2)) })
  }, [reveal, items, size.height, rows, cols, rowHeight, cardHeight, getKey])

  let total: number
  if (rows) {
    total = rows.length ? rows[rows.length - 1].top + rows[rows.length - 1].height : 0
    let lo = 0
    let hi = rows.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (rows[mid].top + rows[mid].height <= scrollTop) lo = mid + 1
      else hi = mid
    }
    const first = Math.max(0, lo - overscan)
    for (let r = first; r < rows.length && rows[r].top < scrollTop + size.height + overscan * rowHeight; r++) {
      const row = rows[r]
      for (let i = row.start; i < row.end; i++) cell(i, row.top, i - row.start, row.full)
    }
  } else {
    const count = Math.ceil(items.length / cols)
    total = count * rowHeight
    const first = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan)
    const last = Math.min(count, Math.ceil((scrollTop + size.height) / rowHeight) + overscan)
    for (let r = first; r < last; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c
        if (i >= items.length) break
        cell(i, r * rowHeight, c, false)
      }
    }
  }

  return (
    <div
      ref={ref}
      className={`vgrid ${className ?? ''}`}
      style={style}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => setScrollTop(top))
      }}
    >
      <div className="vgrid-inner" style={{ height: Math.max(0, total - gap) }}>
        {visible}
      </div>
    </div>
  )
}
