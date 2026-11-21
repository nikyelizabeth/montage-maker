import { useLayoutEffect, useRef, useState } from 'react'
import { anchorInView, clipRect, placePopover, toCssBox, zoomOf, type Box } from '../../../shared/popover'

/** The visible part of the window that `el` can be seen through: the window cut by every clipping (scrolling) ancestor. */
function visibleArea(el: HTMLElement): Box {
  const boxes: Box[] = []
  // A fixed anchor (the context-menu point) is not clipped by the containers it sits in.
  if (getComputedStyle(el).position === 'fixed') return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const cs = getComputedStyle(p)
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
    const r = p.getBoundingClientRect()
    // clientWidth/clientLeft are layout lengths; the rect is in window px. Scale by the rect/layout ratio so the
    // padding box is in the rect's units whatever zoom applies.
    const sx = p.offsetWidth > 0 ? r.width / p.offsetWidth : 1
    const sy = p.offsetHeight > 0 ? r.height / p.offsetHeight : 1
    boxes.push({ left: r.left + p.clientLeft * sx, top: r.top + p.clientTop * sy, width: p.clientWidth * sx, height: p.clientHeight * sy })
  }
  return clipRect({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, boxes)
}

/** The root's UI-scale zoom (appearance.ts sets `document.documentElement.style.zoom`). */
export function rootZoom(): number {
  return zoomOf(globalThis.document?.documentElement.style.zoom)
}

/** A point in window pixels (clientX/clientY, rect corners) as CSS pixels for a fixed `left`/`top` under the root zoom. */
export function cssPoint(x: number, y: number): { x: number; y: number } {
  const z = rootZoom()
  return { x: x / z, y: y / z }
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
  align: 'left' | 'right' = 'left',
  /** Preferred side; 'above' opens above the anchor when it fits (falls back below). Default 'below'. */
  prefer: 'below' | 'above' = 'below'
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
      // Lifting the limit for a moment clamps the popover's own scroll to 0 (FIX-R14: the More popover jumped back to the
      // top on every scroll, since a scroll inside it re-runs this placement): keep and restore it.
      const prev = p.style.maxHeight
      const scrolled = p.scrollTop
      p.style.maxHeight = 'none'
      const r = p.getBoundingClientRect()
      p.style.maxHeight = prev
      if (scrolled) p.scrollTop = scrolled
      // Rects and the window size are window px; the fixed left/top/max-height written below are CSS px under the root zoom.
      const z = rootZoom()
      const ca = toCssBox(a, z)
      const at = placePopover({ left: ca.left, top: ca.top, width: ca.width, height: ca.height }, { width: r.width / z, height: r.height / z }, { width: window.innerWidth / z, height: window.innerHeight / z }, align, prefer)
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
  }, [open, align, prefer])
  return { anchor, ref, style: open ? style : { position: 'fixed', visibility: 'hidden' } }
}
