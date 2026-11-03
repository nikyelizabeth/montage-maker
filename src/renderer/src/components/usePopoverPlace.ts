import { useLayoutEffect, useRef, useState } from 'react'
import { placePopover } from '../../../shared/popover'

/**
 * Fixed-position placement for a popover under (or, if there is no room, above) its anchor. Re-run on open,
 * window resize and DPI change. `ref` goes on the popover, `anchor` on the element it hangs from.
 */
export function usePopoverPlace<A extends HTMLElement, P extends HTMLElement>(
  open: boolean
): { anchor: React.RefObject<A | null>; ref: React.RefObject<P | null>; style: React.CSSProperties } {
  const anchor = useRef<A>(null)
  const ref = useRef<P>(null)
  const [style, setStyle] = useState<React.CSSProperties>({ position: 'fixed', visibility: 'hidden' })
  useLayoutEffect(() => {
    if (!open) return
    const place = (): void => {
      const a = anchor.current?.getBoundingClientRect()
      const p = ref.current
      if (!a || !p) return
      // Measure the natural height, not one limited by the previous placement.
      p.style.maxHeight = 'none'
      const r = p.getBoundingClientRect()
      const at = placePopover({ left: a.left, top: a.top, width: a.width, height: a.height }, { width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight })
      p.style.maxHeight = ''
      setStyle({ position: 'fixed', left: at.left, top: at.top, bottom: 'auto', right: 'auto', maxHeight: at.maxHeight, overflowY: 'auto', visibility: 'visible' })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open])
  return { anchor, ref, style: open ? style : { position: 'fixed', visibility: 'hidden' } }
}
