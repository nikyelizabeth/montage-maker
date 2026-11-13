import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MenuItem } from './Menu'
import { Popup, placeMenuPanel } from './Popup'
import { rootZoom } from './usePopoverPlace'
import type { OverlayMenuRequest } from '../../../shared/browserOverlay'

/** Keeps a popup at (x, y) inside the window. */
function usePlaced(x: number, y: number): { ref: React.RefObject<HTMLDivElement | null>; style: React.CSSProperties } {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const place = (): void => {
      const r = ref.current?.getBoundingClientRect()
      if (!r) return
      // x/y, the rect and the window size are window px; the fixed left/top are CSS px under the root zoom.
      const at = placeMenuPanel(0, { left: x, top: y, width: 0, height: 0 }, { width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight }, rootZoom())
      setPos({ left: at.left, top: at.top })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [x, y])
  return { ref, style: pos ? { position: 'fixed', left: pos.left, top: pos.top } : { position: 'fixed', visibility: 'hidden' } }
}

/** TitlePrompt only: outside / Esc. No idle (input dialog — Must-not-touch). */
function useTitlePromptDismiss(ref: React.RefObject<HTMLElement | null>, onClose: () => void): void {
  useEffect(() => {
    const down = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key)
    }
  }, [ref, onClose])
}

/** A right-click menu at a point (window coordinates). */
export function ContextMenu({
  x,
  y,
  items,
  onClose,
  overlayKind = 'context-menu'
}: {
  x: number
  y: number
  items: MenuItem[]
  onClose: () => void
  overlayKind?: OverlayMenuRequest['kind']
}): React.JSX.Element {
  const anchor = useMemo(() => ({ left: x, top: y, width: 0, height: 0 }), [x, y])
  const close = useCallback(() => onClose(), [onClose])
  return <Popup anchor={anchor} items={items} className="context-menu" onClose={close} overlayKind={overlayKind} />
}

interface PromptProps {
  x: number
  y: number
  heading: string
  value: string
  /** Shown when empty: what clearing the title shows instead. */
  placeholder: string
  hint?: string
  onApply: (text: string) => void
  onClose: () => void
}

/** A small box at a point for typing a title: Enter saves, Escape cancels; empty clears it. */
export function TitlePrompt({ x, y, heading, value, placeholder, hint, onApply, onClose }: PromptProps): React.JSX.Element {
  const { ref, style } = usePlaced(x, y)
  const [text, setText] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  useTitlePromptDismiss(ref, onClose)
  useEffect(() => {
    if (style.visibility !== 'hidden') input.current?.select()
  }, [style.visibility])
  const apply = (): void => {
    onApply(text)
    onClose()
  }
  return (
    <div ref={ref} className="title-prompt" style={style} role="dialog" aria-label={heading}>
      <label>
        <span className="small">{heading}</span>
        <input
          ref={input}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') apply()
            else if (e.key === 'Escape') onClose()
          }}
        />
      </label>
      {hint && <p className="muted small">{hint}</p>}
      <div className="row">
        <button onClick={onClose}>Cancel</button>
        <button className="primary" onClick={apply}>
          Save
        </button>
      </div>
    </div>
  )
}
