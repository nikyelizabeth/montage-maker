import { useRef } from 'react'

interface Props {
  /** `vertical` divides columns (drag left/right); `horizontal` divides rows. */
  orientation: 'vertical' | 'horizontal'
  label: string
  value: number
  min: number
  max: number
  /** The sized region is after the splitter (right or bottom), so dragging towards it shrinks it. */
  after?: boolean
  onChange: (v: number) => void
  /** Called once a drag or key press is finished, to save the size. */
  onCommit: (v: number) => void
  onReset: () => void
}

/** Drag handle between two regions. Arrow keys resize, Home/End go to the limits, double-click resets. */
export function Splitter({ orientation, label, value, min, max, after, onChange, onCommit, onReset }: Props): React.JSX.Element {
  const drag = useRef<{ start: number; from: number; last: number } | null>(null)
  const clamp = (v: number): number => Math.round(Math.max(min, Math.min(max, v)))
  const axis = (e: React.PointerEvent): number => (orientation === 'vertical' ? e.clientX : e.clientY)

  return (
    <div
      className={`splitter ${orientation}`}
      role="separator"
      aria-orientation={orientation}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title={`${label}: drag to resize, double-click to reset`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { start: axis(e), from: value, last: value }
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        const delta = axis(e) - drag.current.start
        const v = clamp(drag.current.from + (after ? -delta : delta))
        drag.current.last = v
        onChange(v)
      }}
      onPointerUp={() => {
        if (drag.current) onCommit(drag.current.last)
        drag.current = null
      }}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        const grow = orientation === 'vertical' ? (after ? 'ArrowLeft' : 'ArrowRight') : after ? 'ArrowUp' : 'ArrowDown'
        const shrink = orientation === 'vertical' ? (after ? 'ArrowRight' : 'ArrowLeft') : after ? 'ArrowDown' : 'ArrowUp'
        const step = e.shiftKey ? 64 : 16
        let v: number | null = null
        if (e.key === grow) v = clamp(value + step)
        else if (e.key === shrink) v = clamp(value - step)
        else if (e.key === 'Home') v = min
        else if (e.key === 'End') v = max
        if (v === null) return
        e.preventDefault()
        onChange(v)
        onCommit(v)
      }}
    />
  )
}
