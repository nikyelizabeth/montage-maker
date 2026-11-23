import { useEffect, useRef } from 'react'
import {
  clampFloat,
  keyStep,
  moveFloat,
  resizeFloat,
  type FloatRect
} from '../../../shared/music/mixerTools'

/** Props to spread on the element that drags/moves the panel (its header). */
export type FloatHandleProps = {
  className: string
  tabIndex: number
  title: string
  'data-testid': string
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void
  onDoubleClick: (e: React.MouseEvent<HTMLElement>) => void
}

const win = (): { w: number; h: number } => ({ w: window.innerWidth, h: window.innerHeight })

/**
 * Movable + resizable panel kept inside the app window (pointer drag by header, arrow keys on the
 * header, bottom-right grip, re-clamped when the window changes). Geometry lives in shared/music/mixerTools.
 * `rect` undefined = default CSS spot; the first interaction measures it and reports a rect.
 */
export function FloatingPanel({
  rect,
  onChange,
  onReset,
  className,
  testId,
  label,
  children
}: {
  rect: FloatRect | undefined
  onChange: (r: FloatRect) => void
  onReset: () => void
  className: string
  testId: string
  label: string
  children: (handle: FloatHandleProps) => React.ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLElement>(null)
  const current = (): FloatRect => {
    if (rect) {
      const { w, h } = win()
      return clampFloat(rect, w, h)
    }
    const b = ref.current!.getBoundingClientRect()
    return { x: b.left, y: b.top, w: b.width, h: b.height }
  }

  useEffect(() => {
    if (!rect) return
    const refit = (): void => {
      const { w, h } = win()
      const c = clampFloat(rect, w, h)
      if (JSON.stringify(c) !== JSON.stringify(rect)) onChange(c)
    }
    refit()
    window.addEventListener('resize', refit)
    return () => window.removeEventListener('resize', refit)
  }, [rect, onChange])

  const drag = (e: React.PointerEvent<HTMLElement>, mode: 'move' | 'size'): void => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, a, input, select')) return
    e.preventDefault()
    const start = current()
    const sx = e.clientX
    const sy = e.clientY
    const onMove = (m: PointerEvent): void => {
      const { w, h } = win()
      const dx = m.clientX - sx
      const dy = m.clientY - sy
      onChange(mode === 'move' ? moveFloat(start, dx, dy, w, h) : resizeFloat(start, dx, dy, w, h))
    }
    const end = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const arrows: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
  }
  const key = (e: React.KeyboardEvent<HTMLElement>, mode: 'move' | 'size'): void => {
    const d = arrows[e.key]
    if (!d || e.target !== e.currentTarget) return
    e.preventDefault()
    const s = keyStep(e.shiftKey)
    const { w, h } = win()
    onChange((mode === 'move' ? moveFloat : resizeFloat)(current(), d[0] * s, d[1] * s, w, h))
  }

  const handle: FloatHandleProps = {
    className: 'float-handle',
    tabIndex: 0,
    title: 'Drag to move (arrow keys move, Shift = bigger steps, double-click resets)',
    'data-testid': `${testId}-handle`,
    onPointerDown: (e) => drag(e, 'move'),
    onKeyDown: (e) => key(e, 'move'),
    onDoubleClick: (e) => {
      if (!(e.target as HTMLElement).closest('button')) onReset()
    }
  }

  const style = rect
    ? (() => {
        const c = clampFloat(rect, window.innerWidth, window.innerHeight)
        return { left: c.x, top: c.y, width: c.w, height: c.h, right: 'auto', bottom: 'auto' }
      })()
    : undefined

  return (
    <aside ref={ref} className={className} data-testid={testId} data-mode="undocked" role="dialog" aria-label={label} style={style}>
      {children(handle)}
      <div
        className="float-grip"
        data-testid={`${testId}-grip`}
        role="separator"
        aria-label="Resize panel (arrow keys)"
        tabIndex={0}
        onPointerDown={(e) => drag(e, 'size')}
        onKeyDown={(e) => key(e, 'size')}
      />
    </aside>
  )
}
