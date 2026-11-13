import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { toCssBox, zoomOf, type Box } from '../../../shared/popover'
import { useMenuDismiss, type MenuDismissReason } from './useMenuDismiss'

type Props = {
  className?: string
  summaryClassName?: string
  /** Accessible name for the summary control. */
  summaryLabel: string
  summaryTitle?: string
  /** Summary contents (default ⋯). */
  summary?: React.ReactNode
  'data-testid'?: string
  children: React.ReactNode
  /** Called after dismiss; focus returns to the summary. */
  onClose?: (reason: MenuDismissReason) => void
}

export type DetailsMenuPlacement = {
  left: number
  top: number
  maxHeight: number
  side: 'below' | 'above'
}

/** Keep the panel fully inside the window (8 px margin). Used by DetailsMenu and its unit test. */
const MARGIN = 8

/**
 * Place a details-menu panel relative to its summary. Prefer below; flip above when that fits better.
 * Prefer left-aligned with the summary; shift left (and clamp) so the panel stays in the viewport.
 * Inputs and outputs are CSS pixels (divide window-px rects by the root UI-scale zoom first).
 */
export function placeDetailsMenuPanel(
  anchor: Box,
  panel: { width: number; height: number },
  viewport: { width: number; height: number }
): DetailsMenuPlacement {
  const vw = Math.max(0, viewport.width)
  const vh = Math.max(0, viewport.height)
  const below = vh - (anchor.top + anchor.height) - MARGIN
  const above = anchor.top - MARGIN
  const fitsBelow = panel.height <= below
  const side: 'below' | 'above' = fitsBelow || below >= above ? 'below' : 'above'
  const room = Math.max(0, side === 'below' ? below : above)
  const h = Math.min(panel.height, room)
  const wanted = anchor.left
  // Flip left when the preferred left edge would hang past the right margin.
  const left = Math.max(MARGIN, Math.min(wanted, vw - panel.width - MARGIN))
  const top = side === 'below' ? anchor.top + anchor.height : anchor.top - h
  return {
    left,
    top: Math.max(MARGIN, Math.min(top, vh - h - MARGIN)),
    maxHeight: room,
    side
  }
}

function rootZoom(): number {
  return zoomOf(globalThis.document?.documentElement.style.zoom)
}

/**
 * `<details>` ⋯ menu with the shared dismiss rules (outside, Esc, blur, scroll, idle, exclusive).
 * Replaces bare `<details className="mx-menu">` that stayed open indefinitely.
 * While open, the panel is portaled to document.body with position:fixed so overflow:hidden / overflow:auto
 * ancestors (mixer strips, music-dock, full Mix scrollport) cannot clip it. Placement respects the root
 * UI-scale zoom (same as shared popovers).
 */
export function DetailsMenu({
  className,
  summaryClassName = 'mx-menu-sum',
  summaryLabel,
  summaryTitle,
  summary = '⋯',
  'data-testid': testId,
  children,
  onClose
}: Props): React.JSX.Element {
  const root = useRef<HTMLDetailsElement>(null)
  const summaryRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({ position: 'fixed', visibility: 'hidden' })

  const close = useCallback(
    (reason: MenuDismissReason): void => {
      const el = root.current
      if (el) el.open = false
      setOpen(false)
      onClose?.(reason)
      if (reason === 'escape' || reason === 'outside' || reason === 'idle' || reason === 'blur' || reason === 'scroll' || reason === 'replaced') {
        summaryRef.current?.focus()
      }
    },
    [onClose]
  )

  // Panel is portaled while open; include it in dismiss "inside" roots so clicks on items do not close.
  const { surfaceProps } = useMenuDismiss({ open, onClose: close, refs: [root, panelRef] })

  useEffect(() => {
    const el = root.current
    if (!el) return
    const onToggle = (): void => setOpen(el.open)
    el.addEventListener('toggle', onToggle)
    return () => el.removeEventListener('toggle', onToggle)
  }, [])

  useLayoutEffect(() => {
    if (!open) {
      setPanelStyle({ position: 'fixed', visibility: 'hidden' })
      return
    }
    const place = (): void => {
      const s = summaryRef.current
      const p = panelRef.current
      if (!s || !p) return
      const prevMax = p.style.maxHeight
      p.style.maxHeight = 'none'
      const r = p.getBoundingClientRect()
      p.style.maxHeight = prevMax
      const z = rootZoom()
      const a = toCssBox(s.getBoundingClientRect(), z)
      // clientWidth/Height exclude the scrollbar gutter (innerWidth can place the panel under it).
      const vw = document.documentElement.clientWidth || window.innerWidth
      const vh = document.documentElement.clientHeight || window.innerHeight
      const at = placeDetailsMenuPanel(
        a,
        { width: r.width / z, height: r.height / z },
        { width: vw / z, height: vh / z }
      )
      setPanelStyle({
        position: 'fixed',
        left: at.left,
        top: at.top,
        right: 'auto',
        bottom: 'auto',
        maxHeight: at.maxHeight,
        overflowY: 'auto',
        zIndex: 1000,
        visibility: 'visible'
      })
    }
    place()
    const onResize = (): void => place()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [open])

  const panel = (
    <div
      ref={panelRef}
      className="mm-details-menu-panel"
      data-testid={testId ? `${testId}-panel` : undefined}
      style={open ? panelStyle : undefined}
      {...(open ? surfaceProps : {})}
    >
      {children}
    </div>
  )

  return (
    <details ref={root} className={className} data-testid={testId} {...(open ? {} : surfaceProps)}>
      <summary ref={summaryRef} className={summaryClassName} aria-label={summaryLabel} title={summaryTitle}>
        {summary}
      </summary>
      {/* Closed: keep children in the tree (details hides them; tests/a11y still find them).
          Open: portal to body so mixer overflow / stacking cannot clip the panel. */}
      {open && typeof document !== 'undefined' ? createPortal(panel, document.body) : children}
    </details>
  )
}
