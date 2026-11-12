import { useEffect, useRef } from 'react'
import type { MenuDismissReason } from '../../../shared/menuDismiss'
import { attachMenuDismiss } from './menuDismissAttach'

export type { MenuDismissReason }

export type UseMenuDismissOptions = {
  open: boolean
  onClose: (reason: MenuDismissReason) => void
  /** Menu surface + trigger elements that count as "inside". */
  refs: Array<React.RefObject<HTMLElement | null>>
  /** Idle auto-close (default true). Set false for input dialogs. */
  idle?: boolean
  /** Close when another exclusive menu opens (default true). */
  exclusive?: boolean
}

/**
 * Shared dismiss for menus, popovers, dropdowns and hover cards:
 * outside click/tap, Esc, window blur, underlying scroll, exclusive open, idle (8 s).
 */
export function useMenuDismiss({ open, onClose, refs, idle, exclusive }: UseMenuDismissOptions): {
  /** Spread onto the menu surface so hover/focus pauses idle and interaction resets it. */
  surfaceProps: {
    onMouseEnter: () => void
    onMouseLeave: () => void
    onFocusCapture: () => void
    onBlurCapture: (e: React.FocusEvent) => void
    onPointerDownCapture: () => void
    onKeyDownCapture: () => void
  }
} {
  const handle = useRef<ReturnType<typeof attachMenuDismiss> | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const refsRef = useRef(refs)
  refsRef.current = refs

  useEffect(() => {
    if (!open) return
    const h = attachMenuDismiss({
      roots: () => refsRef.current.map((r) => r.current),
      onClose: (reason) => onCloseRef.current(reason),
      idle,
      exclusive
    })
    handle.current = h
    return () => {
      h.dispose()
      handle.current = null
    }
  }, [open, idle, exclusive])

  return {
    surfaceProps: {
      onMouseEnter: () => handle.current?.setPaused(true),
      onMouseLeave: () => handle.current?.setPaused(false),
      onFocusCapture: () => handle.current?.setPaused(true),
      onBlurCapture: (e) => {
        const next = e.relatedTarget as Node | null
        const stillInside = refsRef.current.some((r) => r.current && next && r.current.contains(next))
        if (!stillInside) handle.current?.setPaused(false)
      },
      onPointerDownCapture: () => handle.current?.bump(),
      onKeyDownCapture: () => handle.current?.bump()
    }
  }
}
