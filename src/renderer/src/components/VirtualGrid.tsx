import { useEffect, useLayoutEffect, useRef, useState } from 'react'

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
  className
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
  const rows = Math.ceil(items.length / cols)
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan)
  const last = Math.min(rows, Math.ceil((scrollTop + size.height) / rowHeight) + overscan)

  const visible: React.ReactNode[] = []
  for (let r = first; r < last; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      if (i >= items.length) break
      visible.push(
        <div
          key={getKey(items[i])}
          className="vcell"
          style={{
            top: r * rowHeight,
            left: `calc(${(c * 100) / cols}% + ${(c * gap) / cols}px)`,
            width: `calc(${100 / cols}% - ${(gap * (cols - 1)) / cols}px)`,
            height: cardHeight
          }}
        >
          {renderCard(items[i], i)}
        </div>
      )
    }
  }

  return (
    <div
      ref={ref}
      className={`vgrid ${className ?? ''}`}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => setScrollTop(top))
      }}
    >
      <div className="vgrid-inner" style={{ height: Math.max(0, rows * rowHeight - gap) }}>
        {visible}
      </div>
    </div>
  )
}
