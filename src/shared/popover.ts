/** Pure placement of a popover next to an anchor, inside the window. Shared by the Timeline menus and the context menu. */

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export interface PopoverPlacement {
  left: number
  top: number
  /** The room left on the chosen side; the popover scrolls past it. */
  maxHeight: number
  side: 'below' | 'above'
}

const MARGIN = 4
/** A popover is never squeezed below this height unless the window itself is smaller. */
const MIN_ROOM = 80

/**
 * Below the anchor by default; flips above only when it does not fit below and there is more room above.
 * Left edge aligned with the anchor, shifted to stay inside; the result is always inside the viewport.
 */
export function placePopover(anchor: Box, pop: { width: number; height: number }, viewport: { width: number; height: number }): PopoverPlacement {
  const vw = Math.max(0, viewport.width)
  const vh = Math.max(0, viewport.height)
  const below = vh - (anchor.top + anchor.height) - MARGIN
  const above = anchor.top - MARGIN
  const fitsBelow = pop.height <= below
  const side: 'below' | 'above' = fitsBelow || below >= above ? 'below' : 'above'
  const room = Math.max(Math.min(MIN_ROOM, vh - 2 * MARGIN), side === 'below' ? below : above)
  const h = Math.min(pop.height, room)
  const left = Math.max(MARGIN, Math.min(anchor.left, vw - pop.width - MARGIN))
  const top = side === 'below' ? anchor.top + anchor.height : anchor.top - h
  return { left, top: Math.max(MARGIN, Math.min(top, vh - h - MARGIN)), maxHeight: room, side }
}
