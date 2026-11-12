import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { browserPageLive, browserPageRect, hideBrowserOverlayBubble, rectsOverlap, showBrowserOverlayBubble } from '../store/browserChromeOverlay'
import { useMenuDismiss } from '../ui/useMenuDismiss'

interface Props {
  /** What the tip is about; used for the button's accessible name. */
  topic: string
  children: React.ReactNode
}

/**
 * An "i" button with an explanation. Opens on hover or keyboard focus, stays open when clicked,
 * closes with Escape or a click elsewhere, and keeps itself inside the window.
 * Over a live Browser page it uses the chrome overlay layer so the card is not under the page.
 */
export function InfoTip({ topic, children }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const [overlay, setOverlay] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const hoverTimer = useRef<number | undefined>(undefined)
  const id = useId()

  const hide = (): void => {
    setOpen(false)
    setPinned(false)
    setOverlay(false)
    void hideBrowserOverlayBubble()
  }

  const { surfaceProps } = useMenuDismiss({
    open,
    onClose: (reason) => {
      hide()
      if (reason === 'escape' || reason === 'outside' || reason === 'idle') btn.current?.focus()
    },
    refs: [tip, btn]
  })

  useLayoutEffect(() => {
    if (!open || !btn.current || !tip.current) return
    const b = btn.current.getBoundingClientRect()
    const t = tip.current.getBoundingClientRect()
    const left = Math.max(6, Math.min(b.left + b.width / 2 - t.width / 2, window.innerWidth - t.width - 6))
    let top = b.bottom + 6
    if (top + t.height > window.innerHeight - 6) top = Math.max(6, b.top - t.height - 6)
    setPos({ left, top })
    const page = browserPageRect()
    const tipBox = { left, top, right: left + t.width, bottom: top + t.height, width: t.width, height: t.height, x: left, y: top, toJSON: () => ({}) } as DOMRect
    const useOverlay = browserPageLive() && !!page && rectsOverlap(tipBox, page)
    setOverlay(useOverlay)
    if (useOverlay) {
      void showBrowserOverlayBubble({
        kind: 'hover-card',
        x: left,
        y: top,
        width: Math.ceil(t.width) + 4,
        height: Math.ceil(t.height) + 4,
        text: tip.current.innerHTML,
        html: true
      })
    } else {
      void hideBrowserOverlayBubble()
    }
  }, [open])

  useEffect(() => () => void hideBrowserOverlayBubble(), [])

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`info-tip ${pinned ? 'pinned' : ''}`}
        aria-label={`About ${topic}`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onMouseEnter={() => {
          window.clearTimeout(hoverTimer.current)
          hoverTimer.current = window.setTimeout(() => setOpen(true), 250)
        }}
        onMouseLeave={() => {
          window.clearTimeout(hoverTimer.current)
          if (!pinned) hoverTimer.current = window.setTimeout(() => hide(), 200)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => !pinned && hide()}
        onClick={(e) => {
          e.stopPropagation()
          e.preventDefault()
          if (pinned) hide()
          else {
            setPinned(true)
            setOpen(true)
          }
        }}
      >
        i
      </button>
      {open && (
        <div
          ref={tip}
          id={id}
          role="tooltip"
          className="info-pop"
          data-mm-overlay-layer={overlay ? 'browser-chrome-overlay' : undefined}
          style={pos ? { left: pos.left, top: pos.top, ...(overlay ? { visibility: 'hidden' as const } : {}) } : { visibility: 'hidden' }}
          {...surfaceProps}
          onMouseEnter={() => {
            window.clearTimeout(hoverTimer.current)
            surfaceProps.onMouseEnter()
          }}
          onMouseLeave={() => {
            surfaceProps.onMouseLeave()
            if (!pinned) hide()
          }}
        >
          {children}
        </div>
      )}
    </>
  )
}
