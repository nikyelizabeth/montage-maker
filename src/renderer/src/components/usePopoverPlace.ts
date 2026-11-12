import { useLayoutEffect, useRef, useState } from 'react'
import { anchorInView, clipRect, placePopover, type Box } from '../../../shared/popover'

/** The visible part of the window that `el` can be seen through: the window cut by every clipping (scrolling) ancestor. */
function visibleArea(el: HTMLElement): Box {
  const boxes: Box[] = []
  // A fixed anchor (the context-menu point) is not clipped by the containers it sits in.
  if (getComputedStyle(el).position === 'fixed') return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const cs = getComputedStyle(p)
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
    const r = p.getBoundingClientRect()
    boxes.push({ left: r.left + p.clientLeft, top: r.top + p.clientTop, width: p.clientWidth, height: p.clientHeight })
  }
  return clipRect({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, boxes)
}

/**
 * Fixed-position placement for a popover under (or, if there is no room, above) its anchor. `ref` goes on the popover,
 * `anchor` on the element it hangs from. Re-placed on open, window resize/DPI change, any scroll (capture phase), a change
 * of the popover's size or content, and focus moves.
 * FIX-UX-DAW-D16b-review3 N8/N10: the popover stays attached to its anchor. When the anchor is out of its scroll area's
 * visible part on open, on a content/size change or after a focus move (focus() scrolls containers), the anchor is scrolled
 * back into view (`block: 'nearest'`). A plain user scroll is not fought: the anchor is pinned to the visible edge of
 * its scroll area, so the popover never hangs over controls outside that area.
 */
export function usePopoverPlace<A extends HTMLElement, P extends HTMLElement>(
  open: boolean,
  /** 'right': the popover's right edge lines up with the anchor's (an overflow button at the end of a toolbar). */
  align: 'left' | 'right' = 'left'
): { anchor: React.RefObject<A | null>; ref: React.RefObject<P | null>; style: React.CSSProperties } {
  const anchor = useRef<A>(null)
  const ref = useRef<P>(null)
  const [style, setStyle] = useState<React.CSSProperties>({ position: 'fixed', visibility: 'hidden' })
  useLayoutEffect(() => {
    if (!open) return
    let last = ''
    const place = (reveal: boolean): void => {
      const el = anchor.current
      const p = ref.current
      if (!el || !p) return
      let a: Box = el.getBoundingClientRect()
      let area = visibleArea(el)
      if (!anchorInView(a, area) && reveal) {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        a = el.getBoundingClientRect()
        area = visibleArea(el)
      }
      if (!anchorInView(a, area)) {
        // Pinned to the visible edge of the anchor's scroll area (never above/below it).
        const top = Math.max(area.top, Math.min(a.top, area.top + area.height - a.height))
        const left = Math.max(area.left, Math.min(a.left, area.left + area.width - a.width))
        a = { left, top, width: a.width, height: a.height }
      }
      // Measure the natural height, not one limited by the previous placement; restore the inline value React set.
      const prev = p.style.maxHeight
      p.style.maxHeight = 'none'
      const r = p.getBoundingClientRect()
      p.style.maxHeight = prev
      const at = placePopover({ left: a.left, top: a.top, width: a.width, height: a.height }, { width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight }, align)
      const key = `${at.left}|${at.top}|${at.maxHeight}`
      if (key === last) return
      last = key
      setStyle({ position: 'fixed', left: at.left, top: at.top, bottom: 'auto', right: 'auto', maxHeight: at.maxHeight, overflowY: 'auto', visibility: 'visible' })
    }
    let frame = 0
    let reveal = false
    const schedule = (rev: boolean): void => {
      reveal ||= rev
      if (frame) return
      frame = requestAnimationFrame(() => { frame = 0; const r = reveal; reveal = false; place(r) })
    }
    place(true)
    const onScroll = (): void => schedule(false)
    const onResize = (): void => schedule(false)
    const onFocus = (): void => schedule(true)
    const onContent = (): void => schedule(true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    document.addEventListener('focusin', onFocus, true)
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onContent)
    const changes = typeof MutationObserver === 'undefined' ? null : new MutationObserver(onContent)
    if (ref.current) { sizes?.observe(ref.current); changes?.observe(ref.current, { childList: true, subtree: true }) }
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('focusin', onFocus, true)
      sizes?.disconnect()
      changes?.disconnect()
    }
  }, [open, align])
  return { anchor, ref, style: open ? style : { position: 'fixed', visibility: 'hidden' } }
}
